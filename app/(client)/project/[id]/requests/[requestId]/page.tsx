import { notFound, redirect } from "next/navigation";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { readStringArray } from "@/lib/ai/schemas";
import { signedUrlsFor } from "@/lib/storage";
import { BackLink } from "@/components/BackLink";
import { CommentThread } from "@/components/CommentThread";
import { DecisionCard } from "@/components/DecisionCard";
import { LiveRequestWatcher } from "@/components/LiveRequestWatcher";
import { OriginalInputCard, RequestSummaryCard } from "@/components/RequestDetails";
import { RequestStatusBadge } from "@/components/RequestStatusBadge";
import { ConfirmRequestForm } from "@/components/client/ConfirmRequestForm";
import { DecisionResponseButtons, WithdrawButton } from "@/components/client/RequestActions";

const STATUS_HELP: Record<string, string> = {
  submitted: "Your team will look at this soon. You'll get an email when there's an answer.",
  in_review: "Your team is checking what this involves.",
  decided: "Please read your team's answer below, then tap Accept or Let's discuss.",
  accepted: "This is now part of your project.",
  withdrawn: "You cancelled this request.",
};

export default async function ClientRequestPage({
  params,
}: {
  params: Promise<{ id: string; requestId: string }>;
}) {
  const { id, requestId } = await params;
  const { supabase, user } = await getCurrentUserAndProfile();
  if (!user) redirect("/login");

  const [{ data: request }, { data: project }, { data: attachments }, { data: comments }] =
    await Promise.all([
      supabase
        .from("change_requests")
        .select("*")
        .eq("id", requestId)
        .eq("project_id", id)
        .maybeSingle(),
      supabase.from("projects").select("id, target_date").eq("id", id).maybeSingle(),
      supabase.from("attachments").select("path").eq("request_id", requestId),
      supabase
        .from("comments")
        .select("id, author_id, body, created_at")
        .eq("request_id", requestId)
        .order("created_at"),
    ]);

  if (!request || !project) notFound();

  const { voiceUrl, imageUrls } = await signedUrlsFor(
    supabase,
    request.voice_path,
    (attachments ?? []).map((a) => a.path),
  );

  if (request.status === "draft") {
    const fallbackText = [request.original_text, request.transcript].filter(Boolean).join("\n\n");
    return (
      <div className="space-y-6">
        <BackLink href={`/project/${id}`}>Back to my project</BackLink>
        <ConfirmRequestForm
          projectId={id}
          requestId={request.id}
          aiUnderstood={Boolean(request.ai_summary && request.ai_summary !== fallbackText)}
          initial={{
            title: request.title ?? "",
            summary: request.ai_summary ?? fallbackText,
            what: request.ai_what ?? "",
            why: request.ai_why ?? "",
          }}
          questions={readStringArray(request.ai_questions)}
        />
        <OriginalInputCard request={request} voiceUrl={voiceUrl} imageUrls={imageUrls} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <LiveRequestWatcher requestId={request.id} initialStatus={request.status} audience="client" />
      <BackLink href={`/project/${id}/requests`}>All my requests</BackLink>

      <div className="space-y-2 rounded-xl border bg-card p-4">
        <RequestStatusBadge status={request.status} />
        <p className="text-base text-muted-foreground">{STATUS_HELP[request.status]}</p>
      </div>

      {request.decision && (request.status === "decided" || request.status === "accepted" || request.status === "in_review") ? (
        <div className="space-y-3">
          {request.status === "in_review" ? (
            <p className="text-sm text-muted-foreground">
              Previous answer (you asked to discuss it):
            </p>
          ) : null}
          <DecisionCard request={request} projectTargetDate={project.target_date} />
          {request.status === "decided" ? (
            <DecisionResponseButtons projectId={id} requestId={request.id} />
          ) : null}
        </div>
      ) : null}

      <RequestSummaryCard request={request} />
      <OriginalInputCard request={request} voiceUrl={voiceUrl} imageUrls={imageUrls} />

      {request.status === "submitted" ? (
        <WithdrawButton projectId={id} requestId={request.id} />
      ) : null}

      {request.status !== "withdrawn" ? (
        <CommentThread
          requestId={request.id}
          viewerId={user.id}
          viewerRole="client"
          initialComments={comments ?? []}
        />
      ) : null}
    </div>
  );
}
