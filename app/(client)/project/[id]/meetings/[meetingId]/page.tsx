import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { TIME_PREFERENCE_LABELS, type TimePreference } from "@/lib/meetings";
import { requestDisplayTitle } from "@/lib/requests";
import { BackLink } from "@/components/BackLink";
import { LocalTime } from "@/components/meetings/LocalTime";
import { MeetingStatusBadge, UrgentBadge } from "@/components/meetings/MeetingStatusBadge";
import { ClientMeetingPanel } from "@/components/meetings/ClientMeetingPanel";
import { MeetingsLiveRefresher } from "@/components/meetings/MeetingsLiveRefresher";

export default async function ClientMeetingPage({
  params,
}: {
  params: Promise<{ id: string; meetingId: string }>;
}) {
  const { id, meetingId } = await params;
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login");

  const [{ data: meeting }, { data: slots }] = await Promise.all([
    supabase
      .from("meeting_requests")
      .select(
        "id, project_id, topic, urgent, time_preference, status, respond_by, client_note, meeting_link, confirmed_slot_id, outcome_notes, cancelled_by, cancel_reason, created_by, created_at, change_requests(id, title, ai_summary, original_text)",
      )
      .eq("id", meetingId)
      .eq("project_id", id)
      .maybeSingle(),
    supabase
      .from("meeting_slots")
      .select("id, start_at, duration_minutes")
      .eq("meeting_id", meetingId)
      .order("start_at", { ascending: true }),
  ]);

  if (!meeting) notFound();

  const linked = meeting.change_requests;
  const showUrgent = meeting.urgent && (meeting.status === "requested" || meeting.status === "times_offered");

  return (
    <div className="stagger space-y-6">
      <BackLink href={`/project/${id}/meetings`}>All meetings</BackLink>

      <header className="space-y-3">
        <p className="eyebrow">Meeting request</p>
        <h1 className="display-title text-3xl sm:text-4xl">{meeting.topic}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <MeetingStatusBadge status={meeting.status} />
          {showUrgent ? <UrgentBadge /> : null}
        </div>
        <p className="text-sm text-muted-foreground">
          Asked <LocalTime iso={meeting.created_at} dateOnly /> ·{" "}
          {TIME_PREFERENCE_LABELS[meeting.time_preference as TimePreference] ?? "Any time"}
          {linked ? (
            <>
              {" "}· About{" "}
              <Link
                href={`/project/${id}/requests/${linked.id}`}
                className="font-semibold text-accent-foreground underline-offset-4 hover:underline"
              >
                {requestDisplayTitle(linked)}
              </Link>
            </>
          ) : null}
        </p>
      </header>

      <ClientMeetingPanel
        projectId={id}
        meeting={{
          id: meeting.id,
          status: meeting.status,
          urgent: meeting.urgent,
          respond_by: meeting.respond_by,
          meeting_link: meeting.meeting_link,
          client_note: meeting.client_note,
          confirmed_slot_id: meeting.confirmed_slot_id,
        }}
        slots={slots ?? []}
      />

      {meeting.status === "done" && meeting.outcome_notes ? (
        <section className="rounded-2xl border border-moss/30 bg-moss-soft/60 p-5 sm:p-6">
          <p className="eyebrow text-moss">After the meeting</p>
          <h2 className="mt-1 font-heading text-2xl font-medium">What we agreed</h2>
          <p className="mt-3 text-base leading-relaxed whitespace-pre-wrap">{meeting.outcome_notes}</p>
        </section>
      ) : null}

      {meeting.status === "cancelled" ? (
        <section className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6">
          <h2 className="font-heading text-xl font-medium">
            {meeting.cancelled_by === meeting.created_by
              ? "You cancelled this meeting"
              : "Your team cancelled this meeting"}
          </h2>
          {meeting.cancel_reason ? (
            <p className="mt-2 text-base text-muted-foreground">&ldquo;{meeting.cancel_reason}&rdquo;</p>
          ) : null}
          <Link
            href={`/project/${id}/meetings/new`}
            className="mt-4 inline-flex min-h-10 items-center font-semibold text-accent-foreground underline-offset-4 hover:underline"
          >
            Ask for a new meeting
          </Link>
        </section>
      ) : null}

      <MeetingsLiveRefresher audience="client" filter={`id=eq.${meeting.id}`} />
    </div>
  );
}
