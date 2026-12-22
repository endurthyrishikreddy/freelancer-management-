import { notFound, redirect } from "next/navigation";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { BackLink } from "@/components/BackLink";
import { ChangeLogList } from "@/components/ChangeLogList";
import { ProjectLiveRefresher } from "@/components/ProjectLiveRefresher";

export default async function ClientChangeLogPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUserAndProfile();
  if (!user) redirect("/login");

  const [{ data: project }, { data: entries }] = await Promise.all([
    supabase.from("projects").select("id, name, target_date").eq("id", id).maybeSingle(),
    supabase
      .from("change_log")
      .select("id, request_id, summary, timeline_impact_days, cost_impact, created_at")
      .eq("project_id", id)
      .order("created_at", { ascending: false }),
  ]);
  if (!project) notFound();

  return (
    <div className="space-y-6">
      <BackLink href={`/project/${id}`}>Back to my project</BackLink>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Change log</h1>
        <p className="text-base text-muted-foreground">
          Every change you accepted, and how it moved your finish date.
        </p>
      </div>
      <ChangeLogList
        entries={entries ?? []}
        targetDate={project.target_date}
        requestHref={(requestId) => `/project/${id}/requests/${requestId}`}
      />
      <ProjectLiveRefresher projectId={id} />
    </div>
  );
}
