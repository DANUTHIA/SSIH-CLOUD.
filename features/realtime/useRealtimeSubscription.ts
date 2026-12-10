"use client";

import { useEffect, useState, useCallback } from "react";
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

  const handlePayload = useCallback((payload: RealtimePostgresChangesPayload<T>) => {
    switch (payload.eventType) {
      case "INSERT":
        onInsert?.({ new: payload.new });
        break;
      case "UPDATE":
        onUpdate?.({ new: payload.new, old: payload.old });
        break;
      case "DELETE":
        onDelete?.({ old: payload.old });
        break;
    }
  }, [onInsert, onUpdate, onDelete]);

  useEffect(() => {
    const client = supabase;
    if (!client || !enabled) return;

    const channelName = `realtime:${table}:${event}:${filter || "all"}:${Date.now()}`;
    const channel = client.channel(channelName, {
      config: {
        broadcast: { self: false },
        presence: { key: "" },
      },
    });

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
          setIsConnected(true);
          setError(null);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setIsConnected(false);
          const error = new Error(`Realtime subscription ${status.toLowerCase()}: ${err?.message ?? "No additional details were provided."}`);
          setError(error);
          onError?.(error);
        }
      });

    return () => {
      void client.removeChannel(channel);
      setIsConnected(false);
    };
  }, [table, event, filter, enabled, handlePayload, onError]);

  return { isConnected, error };
}

export function useRealtimeMessages<T extends Record<string, unknown>>(userId: string | null, onNewMessage: (message: T) => void) {
  return useRealtimeSubscription<T>({
    table: "messages",
    event: "INSERT",
    filter: `recipient_id=eq.${userId}`,
    onInsert: ({ new: message }) => onNewMessage(message),
    enabled: !!userId,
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