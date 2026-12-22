import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { requestDisplayTitle } from "@/lib/requests";
import { BackLink } from "@/components/BackLink";
import { MeetingRequestForm } from "@/components/meetings/MeetingRequestForm";

export default async function NewMeetingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login");

  const [{ data: project }, { data: requests }] = await Promise.all([
    supabase.from("projects").select("id, name").eq("id", id).maybeSingle(),
    supabase
      .from("change_requests")
      .select("id, title, ai_summary, original_text")
      .eq("project_id", id)
      .not("status", "in", "(draft,withdrawn)")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  if (!project) notFound();

  return (
    <div className="stagger space-y-6">
      <BackLink href={`/project/${id}/meetings`}>Back to meetings</BackLink>
      <div className="space-y-2">
        <p className="eyebrow">New meeting</p>
        <h1 className="display-title text-4xl">Ask for a meeting</h1>
        <p className="text-base text-muted-foreground">
          Tell us what you&apos;d like to talk about. Your team will offer up to three times, and you
          pick the one that suits you.
        </p>
      </div>
      <MeetingRequestForm
        projectId={project.id}
        requests={(requests ?? []).map((r) => ({ id: r.id, title: requestDisplayTitle(r) }))}
      />
    </div>
  );
}
