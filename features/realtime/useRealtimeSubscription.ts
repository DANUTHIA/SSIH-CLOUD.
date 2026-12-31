"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "../../app/lib/supabase";
import type { RealtimePostgresChangesPayload } from "@supabase/realtime-js";

type RealtimeEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

interface RealtimeSubscriptionOptions<T extends Record<string, unknown>> {
  table: string;
  event?: RealtimeEvent;
  filter?: string;
  onInsert?: (payload: { new: T }) => void;
  onUpdate?: (payload: { new: T; old: Partial<T> }) => void;
  onDelete?: (payload: { old: Partial<T> }) => void;
  onError?: (error: Error) => void;
  enabled?: boolean;
}

export function useRealtimeSubscription<T extends Record<string, unknown> = Record<string, unknown>>(
  options: RealtimeSubscriptionOptions<T>
) {
  const { table, event = "*", filter, onInsert, onUpdate, onDelete, onError, enabled = true } = options;
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Use refs for callbacks to avoid re-subscription on callback changes
  const callbacksRef = useRef({ onInsert, onUpdate, onDelete, onError });
  callbacksRef.current = { onInsert, onUpdate, onDelete, onError };

  const handlePayload = useCallback((payload: RealtimePostgresChangesPayload<T>) => {
    const { onInsert: cbInsert, onUpdate: cbUpdate, onDelete: cbDelete } = callbacksRef.current;
    switch (payload.eventType) {
      case "INSERT":
        cbInsert?.({ new: payload.new });
        break;
      case "UPDATE":
        cbUpdate?.({ new: payload.new, old: payload.old });
        break;
      case "DELETE":
        cbDelete?.({ old: payload.old });
        break;
    }
  }, []);

  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>["channel"]> | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client || !enabled) return;

    const channelName = `realtime:${table}:${event}:${filter || "all"}`;
    const channel = client.channel(channelName, {
      config: {
        broadcast: { self: false },
        presence: { key: "" },
      },
    });

    channelRef.current = channel;

    channel
      .on<T>(
        "postgres_changes",
        {
          event,
          schema: "public",
          table,
          filter,
        },
        handlePayload
      )
      .subscribe((status, err) => {
        if (status === "SUBSCRIBED") {
          setIsConnected((prev) => prev === true ? prev : true);
          setError((prev) => prev === null ? prev : null);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setIsConnected((prev) => prev === false ? prev : false);
          const error = new Error(`Realtime subscription ${status.toLowerCase()}: ${err?.message ?? "No additional details were provided."}`);
          setError((prev) => prev?.message === error.message ? prev : error);
          callbacksRef.current.onError?.(error);
        }
      });

    return () => {
      if (channelRef.current) {
        void client.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      setIsConnected(false);
    };
  }, [table, event, filter, enabled, handlePayload]);

  return { isConnected, error };
}

export function useRealtimeMessages<T extends Record<string, unknown>>(threadId: string | null, onNewMessage: (message: T) => void) {
  return useRealtimeSubscription<T>({
    table: "messages",
    event: "INSERT",
    filter: threadId ? `thread_id=eq.${threadId}` : undefined,
    onInsert: ({ new: message }) => onNewMessage(message),
    enabled: !!threadId,
  });
}

export function useRealtimeNotifications<T extends Record<string, unknown>>(userId: string | null, onNewNotification: (notification: T) => void) {
  return useRealtimeSubscription<T>({
    table: "notifications",
    event: "INSERT",
    filter: `user_id=eq.${userId}`,
    onInsert: ({ new: notification }) => onNewNotification(notification),
    enabled: !!userId,
  });
}

export function useRealtimeAccessRequests<T extends Record<string, unknown>>(userId: string | null, onRequestUpdate: (request: Partial<T> & { eventType: string }) => void) {
  return useRealtimeSubscription<T>({
    table: "dataset_access_requests",
    event: "*",
    filter: `requester_id=eq.${userId}`,
    onInsert: ({ new: request }) => onRequestUpdate({ ...request, eventType: "INSERT" }),
    onUpdate: ({ new: request }) => onRequestUpdate({ ...request, eventType: "UPDATE" }),
    onDelete: ({ old: request }) => onRequestUpdate({ ...request, eventType: "DELETE" }),
    enabled: !!userId,
  });
}

export function useRealtimeDatasetChanges<T extends Record<string, unknown>>(onDatasetChange: (dataset: Partial<T> & { eventType: string }) => void) {
  return useRealtimeSubscription<T>({
    table: "platform_datasets",
    event: "*",
    onInsert: ({ new: dataset }) => onDatasetChange({ ...dataset, eventType: "INSERT" }),
    onUpdate: ({ new: dataset }) => onDatasetChange({ ...dataset, eventType: "UPDATE" }),
    onDelete: ({ old: dataset }) => onDatasetChange({ ...dataset, eventType: "DELETE" }),
  });
}