import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { readFeasibilityDraft } from "@/lib/ai/schemas";
import { formatDateTime, formatPlainDate } from "@/lib/format";
import { signedUrlsFor } from "@/lib/storage";
import { BackLink } from "@/components/BackLink";
import { CommentThread } from "@/components/CommentThread";
import { DecisionCard } from "@/components/DecisionCard";
import { LiveRequestWatcher } from "@/components/LiveRequestWatcher";
import { OriginalInputCard, RequestSummaryCard } from "@/components/RequestDetails";
import { RequestStatusBadge } from "@/components/RequestStatusBadge";
import { MarkInReviewOnOpen, ReviewWorkspace } from "@/components/team/ReviewPanel";

export default async function TeamRequestReviewPage({
  params,
}: {
  params: Promise<{ requestId: string }>;
}) {
  const { requestId } = await params;
  const { supabase, user } = await getCurrentUserAndProfile();
  if (!user) redirect("/login");

  const [{ data: request }, { data: notes }, { data: attachments }, { data: comments }] =
    await Promise.all([
      supabase.from("change_requests").select("*").eq("id", requestId).maybeSingle(),
      supabase
        .from("team_notes")
        .select("feasibility_draft, internal_note")
        .eq("request_id", requestId)
        .maybeSingle(),
      supabase.from("attachments").select("path").eq("request_id", requestId),
      supabase
        .from("comments")
        .select("id, author_id, body, created_at")
        .eq("request_id", requestId)
        .order("created_at"),
    ]);

  if (!request) notFound();

  const [{ data: project }, { data: profiles }, files] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, target_date, client_id")
      .eq("id", request.project_id)
      .maybeSingle(),
    supabase.from("profiles").select("id, full_name, role"),
    signedUrlsFor(supabase, request.voice_path, (attachments ?? []).map((a) => a.path)),
  ]);

  if (!project) notFound();

  const authorNames = Object.fromEntries(
    (profiles ?? []).map((p) => [
      p.id,
      `${p.full_name || (p.role === "team" ? "Team" : "Client")}${p.role === "client" ? " (client)" : ""}`,
    ]),
  );
  const clientName = authorNames[project.client_id] ?? "Client";

  const previousDecision = request.decision
    ? {
        decision: request.decision,
        reason: request.decision_reason ?? "",
        estimatedDays: String(request.estimated_days ?? ""),
        timelineImpactDays: String(request.timeline_impact_days ?? 0),
        costImpact: request.cost_impact != null ? String(request.cost_impact) : "",
      }
    : null;

  return (
    <div className="space-y-6">
      <MarkInReviewOnOpen requestId={request.id} status={request.status} />
      <LiveRequestWatcher requestId={request.id} initialStatus={request.status} audience="team" />

      <div className="space-y-2">
        <BackLink href="/dashboard">Back to dashboard</BackLink>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {request.title || "Untitled request"}
          </h1>
          <RequestStatusBadge status={request.status} audience="team" />
        </div>
        <p className="text-sm text-muted-foreground">
          <Link href={`/dashboard/projects/${project.id}`} className="underline-offset-4 hover:underline">
            {project.name}
          </Link>{" "}
          · {clientName} · sent {formatDateTime(request.created_at)} · finish date{" "}
          {formatPlainDate(project.target_date)}
        </p>
      </div>

      {request.status === "draft" ? (
        <p className="rounded-lg bg-muted p-4 text-sm">
          The client hasn&apos;t sent this yet. It is still a draft.
        </p>
      ) : null}
      {request.status === "withdrawn" ? (
        <p className="rounded-lg bg-muted p-4 text-sm">The client cancelled this request.</p>
      ) : null}
      {request.status === "in_review" && request.decision ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          The client asked to discuss the previous decision. Read the conversation, then publish an
          updated decision.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <RequestSummaryCard request={request} />
          <OriginalInputCard
            request={request}
            voiceUrl={files.voiceUrl}
            imageUrls={files.imageUrls}
            title="Original from the client"
          />
          {request.decision && (request.status === "decided" || request.status === "accepted") ? (
            <DecisionCard request={request} projectTargetDate={project.target_date} />
          ) : null}
          {request.status !== "draft" ? (
            <CommentThread
              requestId={request.id}
              viewerId={user.id}
              viewerRole="team"
              initialComments={comments ?? []}
              authorNames={authorNames}
              emptyText="No messages yet. The client sees everything written here."
            />
          ) : null}
        </div>

        <ReviewWorkspace
          requestId={request.id}
          status={request.status}
          projectTargetDate={project.target_date}
          initialDraft={readFeasibilityDraft(notes?.feasibility_draft)}
          initialNote={notes?.internal_note ?? ""}
          previousDecision={previousDecision}
        />
      </div>
    </div>
  );
}
