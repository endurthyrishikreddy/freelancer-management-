"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRealtimeTable } from "@/hooks/useRealtimeTable";
import { useToast } from "@/components/Toaster";
import { RequestStatusBadge } from "@/components/RequestStatusBadge";
import { formatPlainDate, REQUEST_STATUS_LABELS, type RequestStatus } from "@/lib/format";
import { REQUEST_ROW_COLUMNS, requestDisplayTitle, type RequestRow } from "@/lib/requests";

const displayTitle = requestDisplayTitle;

function upsert(list: RequestRow[], row: RequestRow) {
  const others = list.filter((r) => r.id !== row.id);
  return [row, ...others].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function pickRow(raw: Record<string, unknown>): RequestRow {
  return {
    id: String(raw.id),
    project_id: String(raw.project_id),
    title: (raw.title as string | null) ?? null,
    ai_summary: (raw.ai_summary as string | null) ?? null,
    original_text: (raw.original_text as string | null) ?? null,
    status: raw.status as RequestStatus,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

/** Client view: the project's requests, kept live. */
export function LiveRequestList({
  projectId,
  initialRequests,
  limit,
  emptyText,
}: {
  projectId: string;
  initialRequests: RequestRow[];
  limit?: number;
  emptyText: string;
}) {
  const { toast } = useToast();
  const [requests, setRequests] = useState(initialRequests);
  const statusById = useRef(new Map(initialRequests.map((r) => [r.id, r.status])));

  const refetch = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("change_requests")
      .select(REQUEST_ROW_COLUMNS)
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });
    if (data) {
      statusById.current = new Map(data.map((r) => [r.id, r.status]));
      setRequests(data);
    }
  }, [projectId]);

  useRealtimeTable<Record<string, unknown>>({
    table: "change_requests",
    filter: `project_id=eq.${projectId}`,
    onChange: (event) => {
      if (event.eventType === "DELETE") return;
      const row = pickRow(event.new);
      const previous = statusById.current.get(row.id);
      statusById.current.set(row.id, row.status);
      // Announce only the team's moves: starting to check, and publishing a decision.
      const teamMove =
        (previous === "submitted" && row.status === "in_review") || row.status === "decided";
      if (previous && previous !== row.status && teamMove) {
        toast(`"${displayTitle(row)}" is now: ${REQUEST_STATUS_LABELS[row.status]}`);
      }
      setRequests((list) => upsert(list, row));
    },
    onReconnect: () => void refetch(),
  });

  const visible = limit ? requests.slice(0, limit) : requests;

  if (visible.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-input bg-card/60 p-8 text-center text-base text-muted-foreground">
        {emptyText}
      </p>
    );
  }

  return (
    <ul className="space-y-2.5">
      {visible.map((r) => (
        <li key={r.id}>
          <Link
            href={`/project/${projectId}/requests/${r.id}`}
            className={`group flex min-h-16 items-center gap-3 rounded-2xl border p-4 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-input hover:shadow-[0_10px_24px_-14px_oklch(0.3_0.03_60/0.35)] active:translate-y-0 ${
              r.status === "decided" ? "border-clay/35 bg-clay-soft/60" : "border-border/80 bg-card"
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="truncate text-base font-semibold">{displayTitle(r)}</p>
              <div className="flex flex-wrap items-center gap-2">
                <RequestStatusBadge status={r.status} />
                <span className="font-mono text-xs text-muted-foreground">{formatPlainDate(r.created_at)}</span>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const INBOX_GROUPS: {
  title: string;
  statuses: RequestStatus[];
  emptyText: string;
  dot: string;
}[] = [
  { title: "New", statuses: ["submitted"], emptyText: "No new requests.", dot: "bg-saffron" },
  { title: "In review", statuses: ["in_review"], emptyText: "Nothing in review.", dot: "bg-tide" },
  { title: "Waiting for client", statuses: ["decided"], emptyText: "No decisions waiting.", dot: "bg-clay" },
  { title: "Recently closed", statuses: ["accepted", "withdrawn"], emptyText: "Nothing closed yet.", dot: "bg-moss" },
];

/** Team dashboard: every request across projects, grouped by status, kept live. */
export function TeamRequestInbox({
  initialRequests,
  projectNames,
}: {
  initialRequests: RequestRow[];
  projectNames: Record<string, string>;
}) {
  const { toast } = useToast();
  const [requests, setRequests] = useState(initialRequests);
  const statusById = useRef(new Map(initialRequests.map((r) => [r.id, r.status])));

  const refetch = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("change_requests")
      .select(REQUEST_ROW_COLUMNS)
      .neq("status", "draft")
      .order("created_at", { ascending: false })
      .limit(200);
    if (data) {
      statusById.current = new Map(data.map((r) => [r.id, r.status]));
      setRequests(data);
    }
  }, []);

  useRealtimeTable<Record<string, unknown>>({
    table: "change_requests",
    onChange: (event) => {
      if (event.eventType === "DELETE") return;
      const row = pickRow(event.new);
      if (row.status === "draft") return;
      const previous = statusById.current.get(row.id);
      statusById.current.set(row.id, row.status);
      if (row.status === "submitted" && previous !== "submitted") {
        toast(`New request: ${displayTitle(row)}`);
      } else if (previous === "decided" && row.status === "accepted") {
        toast(`Client accepted: ${displayTitle(row)}`);
      } else if (previous === "decided" && row.status === "in_review") {
        toast(`Client wants to discuss: ${displayTitle(row)}`);
      } else if (row.status === "withdrawn" && previous && previous !== "withdrawn") {
        toast(`Client cancelled: ${displayTitle(row)}`);
      }
      setRequests((list) => upsert(list, row));
    },
    onReconnect: () => void refetch(),
  });

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {INBOX_GROUPS.map((group) => {
        const items = requests
          .filter((r) => group.statuses.includes(r.status))
          .slice(0, group.title === "Recently closed" ? 8 : 50);
        return (
          <section
            key={group.title}
            className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-secondary/40 p-3"
          >
            <h3 className="flex items-center justify-between px-1 pt-1 font-sans text-sm font-semibold">
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className={`size-2 rounded-full ${group.dot}`} />
                {group.title}
              </span>
              <span className="rounded-full bg-card px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
                {items.length}
              </span>
            </h3>
            {items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-input px-3 py-6 text-center text-sm text-muted-foreground">
                {group.emptyText}
              </p>
            ) : (
              <ul className="space-y-2">
                {items.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/dashboard/requests/${r.id}`}
                      className={`block rounded-xl border bg-card p-3 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_20px_-14px_oklch(0.3_0.03_60/0.4)] ${
                        r.status === "submitted" ? "border-saffron/40 font-semibold" : "border-border/80"
                      }`}
                    >
                      <p className="line-clamp-2 text-sm">{displayTitle(r)}</p>
                      <p className="mt-1 text-xs font-normal text-muted-foreground">
                        {projectNames[r.project_id] ?? "Project"} · {formatPlainDate(r.created_at)}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
