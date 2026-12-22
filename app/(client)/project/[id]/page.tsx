import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarDays, Plus } from "lucide-react";
import { LiveRequestList } from "@/components/LiveRequestList";
import { REQUEST_ROW_COLUMNS } from "@/lib/requests";
import { ProjectLiveRefresher } from "@/components/ProjectLiveRefresher";
import { buttonVariants } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth";
import { formatPlainDate } from "@/lib/format";
import { MilestoneTimeline } from "@/components/MilestoneTimeline";
import { MeetingSummaryCard } from "@/components/meetings/MeetingSummaryCard";
import { MeetingsLiveRefresher } from "@/components/meetings/MeetingsLiveRefresher";
import { pickHighlightMeeting } from "@/lib/meetings";

export default async function ClientProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: project }, { data: milestones }, { data: requests }, { data: meetings }] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, description, start_date, target_date")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("milestones")
      .select("*")
      .eq("project_id", id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("change_requests")
      .select(REQUEST_ROW_COLUMNS)
      .eq("project_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("meeting_requests")
      .select(
        "id, topic, status, urgent, respond_by, created_at, slot:meeting_slots!meeting_requests_confirmed_slot_id_fkey(start_at)",
      )
      .eq("project_id", id)
      .in("status", ["requested", "times_offered", "confirmed"])
      .order("created_at", { ascending: false }),
  ]);

  if (!project) {
    notFound();
  }

  const allMilestones = milestones ?? [];
  const workingNow = allMilestones.filter((m) => m.status === "in_progress");
  const doneCount = allMilestones.filter((m) => m.status === "done").length;
  const upNextCount = allMilestones.filter((m) => m.status === "todo").length;

  const highlight = pickHighlightMeeting(
    (meetings ?? []).map((m) => ({ ...m, confirmed_start: m.slot?.start_at ?? null })),
    new Date(),
  );

  const totalSteps = allMilestones.length;
  const progressPercent = totalSteps > 0 ? Math.round((doneCount / totalSteps) * 100) : 0;

  return (
    <div className="stagger space-y-8">
      <header className="space-y-5">
        <div className="space-y-3">
          <p className="eyebrow">Your project</p>
          <h1 className="display-title text-4xl sm:text-5xl">{project.name}</h1>
          {project.description ? (
            <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">
              {project.description}
            </p>
          ) : null}
        </div>

        <div className="grid overflow-hidden rounded-2xl border border-border/80 bg-card sm:grid-cols-[1fr_1.4fr]">
          <div className="flex items-center gap-4 border-b border-border/70 p-5 sm:border-r sm:border-b-0">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-clay-soft text-accent-foreground">
              <CalendarDays className="size-5" />
            </span>
            <div>
              <p className="eyebrow">Target finish</p>
              <p className="font-heading text-2xl font-medium">
                {formatPlainDate(project.target_date)}
              </p>
            </div>
          </div>
          <div className="space-y-3 p-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="eyebrow">Progress</p>
              <p className="font-mono text-sm text-muted-foreground">
                <span className="font-heading text-2xl font-medium text-foreground">
                  {progressPercent}%
                </span>{" "}
                · {doneCount} of {totalSteps} steps
              </p>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-secondary"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Project progress"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-moss to-[color-mix(in_oklch,var(--moss),white_25%)] transition-[width] duration-700"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {workingNow.length} in progress · {upNextCount} up next
            </p>
          </div>
        </div>

        <Link
          href={`/project/${id}/requests/new`}
          className={buttonVariants({
            variant: "clay",
            size: "lg",
            className: "group min-h-14 w-full gap-2.5 text-lg",
          })}
        >
          <Plus className="size-5 transition-transform duration-200 group-hover:rotate-90" />
          Request a change
        </Link>
      </header>

      <section className="relative overflow-hidden rounded-2xl border border-tide/20 bg-tide-soft/70 p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-tide/50" />
            <span className="relative inline-flex size-2.5 rounded-full bg-tide" />
          </span>
          <h2 className="font-heading text-xl font-medium">Working on now</h2>
        </div>
        {workingNow.length > 0 ? (
          <ul className="space-y-2">
            {workingNow.map((item) => (
              <li key={item.id} className="text-base">
                <span className="font-semibold text-foreground">{item.title}</span>
                {item.details ? (
                  <span className="text-muted-foreground"> — {item.details}</span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : allMilestones.length > 0 && doneCount === allMilestones.length ? (
          <p className="text-base text-muted-foreground">All planned steps are finished!</p>
        ) : (
          <p className="text-base text-muted-foreground">
            Your team is getting ready to start the next step.
          </p>
        )}
      </section>

      <MeetingSummaryCard projectId={id} meeting={highlight} />

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-2xl font-medium">Your requests</h2>
          <div className="flex gap-1 text-sm">
            <Link href={`/project/${id}/requests`} className="min-h-10 content-center rounded-full px-3 font-semibold text-accent-foreground transition-colors hover:bg-accent">
              See all
            </Link>
            <Link href={`/project/${id}/change-log`} className="min-h-10 content-center rounded-full px-3 font-semibold text-accent-foreground transition-colors hover:bg-accent">
              Change log
            </Link>
          </div>
        </div>
        <LiveRequestList
          projectId={id}
          initialRequests={(requests ?? []).filter((r) => r.status !== "withdrawn")}
          limit={5}
          emptyText="No requests yet. Have an idea? Tap Request a change."
        />
      </section>

      <MilestoneTimeline milestones={allMilestones} />
      <ProjectLiveRefresher projectId={id} />
      <MeetingsLiveRefresher audience="client" filter={`project_id=eq.${id}`} />
    </div>
  );
}
