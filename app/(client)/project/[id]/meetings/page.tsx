import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronRight, Plus } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { BackLink } from "@/components/BackLink";
import { buttonVariants } from "@/components/ui/button";
import { LocalTime } from "@/components/meetings/LocalTime";
import { MeetingStatusBadge, UrgentBadge } from "@/components/meetings/MeetingStatusBadge";
import { MeetingsLiveRefresher } from "@/components/meetings/MeetingsLiveRefresher";

export default async function ClientMeetingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login");

  const [{ data: project }, { data: meetings }] = await Promise.all([
    supabase.from("projects").select("id, name").eq("id", id).maybeSingle(),
    supabase
      .from("meeting_requests")
      .select(
        "id, topic, status, urgent, created_at, slot:meeting_slots!meeting_requests_confirmed_slot_id_fkey(start_at, duration_minutes)",
      )
      .eq("project_id", id)
      .order("created_at", { ascending: false }),
  ]);
  if (!project) notFound();

  const all = meetings ?? [];
  const upcoming = all.filter((m) => ["requested", "times_offered", "confirmed"].includes(m.status));
  const past = all.filter((m) => m.status === "done" || m.status === "cancelled");

  const renderList = (list: typeof all, empty: string) =>
    list.length === 0 ? (
      <p className="rounded-2xl border border-dashed border-input bg-card/60 p-8 text-center text-base text-muted-foreground">
        {empty}
      </p>
    ) : (
      <ul className="space-y-2.5">
        {list.map((m) => (
          <li key={m.id}>
            <Link
              href={`/project/${id}/meetings/${m.id}`}
              className="group flex min-h-16 items-center gap-3 rounded-2xl border border-border/80 bg-card p-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-14px_oklch(0.3_0.03_60/0.35)]"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="truncate text-base font-semibold">{m.topic}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <MeetingStatusBadge status={m.status} />
                  {m.urgent && (m.status === "requested" || m.status === "times_offered") ? <UrgentBadge /> : null}
                  <span className="font-mono text-xs text-muted-foreground">
                    {m.slot && (m.status === "confirmed" || m.status === "done") ? (
                      <LocalTime iso={m.slot.start_at} />
                    ) : (
                      <>
                        Asked <LocalTime iso={m.created_at} dateOnly />
                      </>
                    )}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="stagger space-y-8">
      <BackLink href={`/project/${id}`}>Back to my project</BackLink>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="eyebrow">Meetings</p>
          <h1 className="display-title text-4xl">Talk to your team</h1>
          <p className="max-w-xl text-base text-muted-foreground">
            Most things can be sorted in writing. When it&apos;s easier to talk, ask for a meeting and
            your team will offer some times.
          </p>
        </div>
        <Link
          href={`/project/${id}/meetings/new`}
          className={buttonVariants({ variant: "clay", size: "lg" })}
        >
          <Plus className="size-4" />
          Ask for a meeting
        </Link>
      </header>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl font-medium">Upcoming</h2>
        {renderList(upcoming, "No meetings planned. Need to talk? Tap Ask for a meeting.")}
      </section>
      <section className="space-y-3">
        <h2 className="font-heading text-2xl font-medium">Past</h2>
        {renderList(past, "No past meetings yet.")}
      </section>

      <MeetingsLiveRefresher audience="client" filter={`project_id=eq.${id}`} />
    </div>
  );
}
