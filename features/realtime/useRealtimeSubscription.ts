"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "../../app/lib/supabase";
import type { SupabaseChannel } from "@supabase/supabase-js";

type RealtimeEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

interface RealtimeSubscriptionOptions<T> {
  table: string;
  event?: RealtimeEvent;
  filter?: string;
  onInsert?: (payload: { new: T }) => void;
  onUpdate?: (payload: { new: T; old: T }) => void;
  onDelete?: (payload: { old: T }) => void;
  onError?: (error: Error) => void;
  enabled?: boolean;
}

export function useRealtimeSubscription<T = Record<string, unknown>>(
  options: RealtimeSubscriptionOptions<T>
) {
  const { table, event = "*", filter, onInsert, onUpdate, onDelete, onError, enabled = true } = options;
  const channelRef = useRef<SupabaseChannel | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const handlePayload = useCallback((payload: { eventType: string; new: T; old: T }) => {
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
    if (!supabase || !enabled) return;

    const channelName = `realtime:${table}:${event}:${filter || "all"}:${Date.now()}`;
    const channel = supabase.channel(channelName, {
      config: {
        broadcast: { self: false },
        presence: { key: "" },
      },
    });

    let subscription: ReturnType<typeof channel.on> | null = null;

    const setupSubscription = () => {
      subscription = channel
        .on(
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
            if (err) {
              const error = new Error(`Realtime subscription error: ${err.message}`);
              setError(error);
              onError?.(error);
            }
          }
        });
    };

    setupSubscription();

    return () => {
      if (subscription) {
        channel.unsubscribe();
      }
      supabase.removeChannel(channel);
      setIsConnected(false);
    };
  }, [supabase, table, event, filter, enabled, handlePayload, onError]);

  return { isConnected, error };
}

export function useRealtimeMessages(userId: string | null, onNewMessage: (message: any) => void) {
  return useRealtimeSubscription({
    table: "messages",
    event: "INSERT",
    filter: `recipient_id=eq.${userId}`,
    onInsert: ({ new: message }) => onNewMessage(message),
    enabled: !!userId,
  });
}

export function useRealtimeNotifications(userId: string | null, onNewNotification: (notification: any) => void) {
  return useRealtimeSubscription({
    table: "notifications",
    event: "INSERT",
    filter: `user_id=eq.${userId}`,
    onInsert: ({ new: notification }) => onNewNotification(notification),
    enabled: !!userId,
  });
}

export function useRealtimeAccessRequests(userId: string | null, onRequestUpdate: (request: any) => void) {
  return useRealtimeSubscription({
    table: "dataset_access_requests",
    event: "*",
    filter: `requester_id=eq.${userId}`,
    onInsert: ({ new: request }) => onRequestUpdate({ ...request, eventType: "INSERT" }),
    onUpdate: ({ new: request }) => onRequestUpdate({ ...request, eventType: "UPDATE" }),
    onDelete: ({ old: request }) => onRequestUpdate({ ...request, eventType: "DELETE" }),
    enabled: !!userId,
  });
}

export function useRealtimeDatasetChanges(onDatasetChange: (dataset: any) => void) {
  return useRealtimeSubscription({
    table: "platform_datasets",
    event: "*",
    onInsert: ({ new: dataset }) => onDatasetChange({ ...dataset, eventType: "INSERT" }),
    onUpdate: ({ new: dataset }) => onDatasetChange({ ...dataset, eventType: "UPDATE" }),
    onDelete: ({ old: dataset }) => onDatasetChange({ ...dataset, eventType: "DELETE" }),
  });
}