import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarCheck, Clock } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { isJoinUrl, isOverdue, TIME_PREFERENCE_LABELS, type TimePreference } from "@/lib/meetings";
import { requestDisplayTitle } from "@/lib/requests";
import { BackLink } from "@/components/BackLink";
import { LocalTime } from "@/components/meetings/LocalTime";
import { MeetingStatusBadge, UrgentBadge } from "@/components/meetings/MeetingStatusBadge";
import { MeetingsLiveRefresher } from "@/components/meetings/MeetingsLiveRefresher";
import { OfferTimesForm } from "@/components/meetings/OfferTimesForm";
import { TeamMeetingControls } from "@/components/meetings/TeamMeetingControls";

export default async function TeamMeetingPage({
  params,
}: {
  params: Promise<{ meetingId: string }>;
}) {
  const { meetingId } = await params;
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login");

  const [{ data: meeting }, { data: slots }] = await Promise.all([
    supabase
      .from("meeting_requests")
      .select(
        "id, project_id, created_by, topic, urgent, time_preference, status, respond_by, client_note, meeting_link, confirmed_slot_id, outcome_notes, cancelled_by, cancel_reason, created_at, projects(name), change_requests(id, title, ai_summary, original_text)",
      )
      .eq("id", meetingId)
      .maybeSingle(),
    supabase
      .from("meeting_slots")
      .select("id, start_at, duration_minutes")
      .eq("meeting_id", meetingId)
      .order("start_at", { ascending: true }),
  ]);
  if (!meeting) notFound();

  const { data: client } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", meeting.created_by)
    .maybeSingle();

  const now = new Date();
  const confirmedSlot = (slots ?? []).find((s) => s.id === meeting.confirmed_slot_id) ?? null;
  const hasStarted = confirmedSlot ? new Date(confirmedSlot.start_at).getTime() <= now.getTime() : false;
  const showUrgent = meeting.urgent && (meeting.status === "requested" || meeting.status === "times_offered");
  const overdue = isOverdue({ ...meeting, confirmed_start: confirmedSlot?.start_at ?? null }, now);
  const linked = meeting.change_requests;

  return (
    <div className="stagger space-y-6">
      <BackLink href="/dashboard">Back to dashboard</BackLink>

      <header className="space-y-3">
        <p className="eyebrow">Meeting request · {meeting.projects?.name ?? "Project"}</p>
        <h1 className="display-title text-3xl sm:text-4xl">{meeting.topic}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <MeetingStatusBadge status={meeting.status} audience="team" />
          {showUrgent ? <UrgentBadge overdue={overdue} /> : null}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <section className="space-y-4 rounded-2xl border border-border/80 bg-card p-5 sm:p-6">
          <dl className="grid gap-4 text-base sm:grid-cols-2">
            <div>
              <dt className="eyebrow">Client</dt>
              <dd className="mt-1">{client?.full_name ?? "Client"}</dd>
            </div>
            <div>
              <dt className="eyebrow">Prefers</dt>
              <dd className="mt-1">
                {TIME_PREFERENCE_LABELS[meeting.time_preference as TimePreference] ?? "Any time"}
              </dd>
            </div>
            <div>
              <dt className="eyebrow">Asked</dt>
              <dd className="mt-1">
                <LocalTime iso={meeting.created_at} withZone />
              </dd>
            </div>
            {meeting.urgent && meeting.respond_by && meeting.status === "requested" ? (
              <div>
                <dt className="eyebrow text-destructive">Promised times by</dt>
                <dd className={overdue ? "mt-1 font-semibold text-destructive" : "mt-1 font-semibold"}>
                  <LocalTime iso={meeting.respond_by} withZone />
                </dd>
              </div>
            ) : null}
            {linked ? (
              <div className="sm:col-span-2">
                <dt className="eyebrow">About request</dt>
                <dd className="mt-1">
                  <Link
                    href={`/dashboard/requests/${linked.id}`}
                    className="font-semibold text-accent-foreground underline-offset-4 hover:underline"
                  >
                    {requestDisplayTitle(linked)}
                  </Link>
                </dd>
              </div>
            ) : null}
          </dl>

          {meeting.client_note ? (
            <div className="rounded-xl border border-saffron/30 bg-saffron-soft/70 p-4">
              <p className="eyebrow text-saffron">Client&apos;s note</p>
              <p className="mt-1 text-base">&ldquo;{meeting.client_note}&rdquo;</p>
            </div>
          ) : null}

          {meeting.status === "cancelled" ? (
            <div className="rounded-xl border border-border/80 bg-muted/60 p-4">
              <p className="eyebrow">
                Cancelled by {meeting.cancelled_by === meeting.created_by ? "the client" : "the team"}
              </p>
              {meeting.cancel_reason ? <p className="mt-1 text-base">&ldquo;{meeting.cancel_reason}&rdquo;</p> : null}
            </div>
          ) : null}

          {meeting.status === "done" && meeting.outcome_notes ? (
            <div className="rounded-xl border border-moss/30 bg-moss-soft/60 p-4">
              <p className="eyebrow text-moss">What we agreed (client can see this)</p>
              <p className="mt-1 text-base whitespace-pre-wrap">{meeting.outcome_notes}</p>
            </div>
          ) : null}
        </section>

        <section className="space-y-5 rounded-2xl border border-border/80 bg-card p-5 sm:p-6">
          {meeting.status === "requested" ? (
            <OfferTimesForm meetingId={meeting.id} initialLink={meeting.meeting_link} />
          ) : null}

          {meeting.status === "times_offered" ? (
            <div className="space-y-3">
              <h2 className="font-heading text-2xl font-medium">Times offered</h2>
              <p className="text-sm text-muted-foreground">Waiting for the client to pick one.</p>
              <ul className="space-y-2">
                {(slots ?? []).map((slot) => (
                  <li key={slot.id} className="flex items-center gap-3 rounded-xl border border-border/80 p-3">
                    <Clock className="size-4 text-muted-foreground" />
                    <LocalTime iso={slot.start_at} withZone className="font-semibold" />
                    <span className="text-sm text-muted-foreground">· {slot.duration_minutes} min</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {confirmedSlot && (meeting.status === "confirmed" || meeting.status === "done") ? (
            <div className="flex items-start gap-4 rounded-xl border border-tide/25 bg-tide-soft/70 p-4">
              <CalendarCheck className="mt-1 size-5 shrink-0 text-tide" />
              <div className="space-y-1">
                <p className="eyebrow text-tide">{meeting.status === "done" ? "Held" : "Confirmed"}</p>
                <p className="font-heading text-2xl font-medium">
                  <LocalTime iso={confirmedSlot.start_at} withZone />
                </p>
                <p className="text-sm text-muted-foreground">{confirmedSlot.duration_minutes} minutes</p>
                <a
                  href={`/api/meetings/${meeting.id}/ics`}
                  className="inline-flex min-h-10 items-center text-sm font-semibold text-accent-foreground underline-offset-4 hover:underline"
                >
                  Add to calendar
                </a>
              </div>
            </div>
          ) : null}

          {meeting.meeting_link && meeting.status !== "requested" ? (
            <p className="text-sm break-all">
              <span className="eyebrow mr-2">Link</span>
              {isJoinUrl(meeting.meeting_link) ? (
                <a
                  href={meeting.meeting_link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-accent-foreground underline-offset-4 hover:underline"
                >
                  {meeting.meeting_link}
                </a>
              ) : (
                meeting.meeting_link
              )}
            </p>
          ) : null}

          <TeamMeetingControls
            meetingId={meeting.id}
            status={meeting.status}
            meetingLink={meeting.meeting_link}
            hasStarted={hasStarted}
          />
        </section>
      </div>

      <MeetingsLiveRefresher audience="team" filter={`id=eq.${meeting.id}`} />
    </div>
  );
}
