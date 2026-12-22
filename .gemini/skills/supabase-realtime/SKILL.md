---
name: supabase-realtime
description: Use when adding live updates (status changes, new comments, new requests) with Supabase Realtime postgres_changes.
---

# Supabase Realtime

Tables already in the publication: change_requests, comments, change_log, milestones. RLS applies, so users only receive rows they may read.

## Hook pattern (hooks/useProjectRealtime.ts)
```ts
"use client";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export function useRealtimeTable<T>(opts: {
  table: string;
  projectId?: string;
  onChange: (payload: { eventType: "INSERT" | "UPDATE" | "DELETE"; new: T; old: Partial<T> }) => void;
  onReconnect?: () => void;
}) {
  const { table, projectId, onChange, onReconnect } = opts;
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`${table}-${projectId ?? "all"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table, ...(projectId ? { filter: `project_id=eq.${projectId}` } : {}) },
        (p) => onChange(p as any)
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") onReconnect?.();   // refetch once to close any gap
      });
    return () => { supabase.removeChannel(channel); };   // ALWAYS clean up
  }, [table, projectId]);
}
```

## Notes
- `comments` has no `project_id` column. Subscribe without a filter (RLS still protects), or filter by `request_id` on the request detail page.
- Update local state from the payload. Do not call router.refresh() on every event.
- Show a small toast on meaningful changes: "Your request is now: Decision ready".
- Realtime is for freshness, not the source of truth. Initial data always comes from a normal query.
- Optionally use Broadcast or Presence later for "team is typing" or "team is online". Not needed for v1.

## Checklist
- No duplicate subscriptions (React strict mode mounts twice in dev: cleanup must work)
- Unsubscribed on unmount
- Works after laptop sleep or network drop (refetch on SUBSCRIBED)
