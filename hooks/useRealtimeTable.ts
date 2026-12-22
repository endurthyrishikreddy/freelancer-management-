"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

export type RealtimeEvent<T> = {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new: T;
  old: Partial<T>;
};

type Options<T> = {
  table: "change_requests" | "comments" | "change_log" | "milestones" | "meeting_requests";
  /** postgres_changes filter, e.g. `project_id=eq.<uuid>`. RLS still applies on top. */
  filter?: string;
  onChange: (event: RealtimeEvent<T>) => void;
  /** Called when the channel re-subscribes after a drop, to refetch once and close any gap. */
  onReconnect?: () => void;
  enabled?: boolean;
};

/**
 * Subscribe to Postgres changes on one table. The channel is always removed on unmount,
 * so React strict mode's double-mount does not leave duplicate subscriptions.
 */
export function useRealtimeTable<T>({
  table,
  filter,
  onChange,
  onReconnect,
  enabled = true,
}: Options<T>) {
  const onChangeRef = useRef(onChange);
  const onReconnectRef = useRef(onReconnect);

  useEffect(() => {
    onChangeRef.current = onChange;
    onReconnectRef.current = onReconnect;
  });

  useEffect(() => {
    if (!enabled) return;

    const supabase = createClient();
    let subscribedBefore = false;
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const channelName = `${table}:${filter ?? "all"}:${Math.random().toString(36).slice(2)}`;

    // The browser client loads the session from cookies lazily. Hand the user's JWT to
    // Realtime *before* joining, otherwise the channel joins as anon and RLS silently
    // drops every event.
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      await supabase.realtime.setAuth(data.session?.access_token ?? null);
      if (cancelled) return;

      channel = supabase
        .channel(channelName)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table, ...(filter ? { filter } : {}) },
          (payload) => {
            onChangeRef.current({
              eventType: payload.eventType,
              new: payload.new as T,
              old: payload.old as Partial<T>,
            });
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            if (subscribedBefore) onReconnectRef.current?.();
            subscribedBefore = true;
          }
        });
    })();

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [table, filter, enabled]);
}
