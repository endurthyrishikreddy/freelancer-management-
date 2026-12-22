import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { formatPlainDate } from "@/lib/format";
import { REQUEST_ROW_COLUMNS, requestDisplayTitle } from "@/lib/requests";
import { ChangeLogList } from "@/components/ChangeLogList";
import { MilestoneTimeline } from "@/components/MilestoneTimeline";
import { ProjectLiveRefresher } from "@/components/ProjectLiveRefresher";
import { RequestStatusBadge } from "@/components/RequestStatusBadge";
import { MilestoneManager } from "@/components/team/MilestoneManager";
import { ProjectDetailsForm } from "@/components/team/ProjectDetailsForm";

export default async function TeamProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: project }, { data: milestones }, { data: requests }, { data: changeLog }] =
    await Promise.all([
      supabase.from("projects").select("*").eq("id", id).maybeSingle(),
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
        .neq("status", "draft")
        .order("created_at", { ascending: false }),
      supabase
        .from("change_log")
        .select("id, request_id, summary, timeline_impact_days, cost_impact, created_at")
        .eq("project_id", id)
        .order("created_at", { ascending: false }),
    ]);

  if (!project) {
    notFound();
  }

  const { data: clientProfile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", project.client_id)
    .maybeSingle();

  const allMilestones = milestones ?? [];
  const allRequests = requests ?? [];

  return (
    <div className="stagger space-y-6">
      <div className="space-y-2">
        <Link
          href="/dashboard"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to all projects
        </Link>
        <div>
          <h1 className="display-title text-4xl">
            {project.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Client: {clientProfile?.full_name || "Client"}
          </p>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl font-medium">Change requests</h2>
        {allRequests.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            No requests from the client yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {allRequests.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/dashboard/requests/${r.id}`}
                  className="flex items-center gap-3 rounded-lg border bg-card p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{requestDisplayTitle(r)}</p>
                    <p className="text-xs text-muted-foreground">{formatPlainDate(r.created_at)}</p>
                  </div>
                  <RequestStatusBadge status={r.status} audience="team" />
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ProjectDetailsForm project={project} />

      <MilestoneManager projectId={project.id} milestones={allMilestones} />

      <section className="space-y-3">
        <h2 className="font-heading text-2xl font-medium">Change log</h2>
        <ChangeLogList
          entries={changeLog ?? []}
          targetDate={project.target_date}
          requestHref={(requestId) => `/dashboard/requests/${requestId}`}
        />
      </section>

      <div className="space-y-2">
        <h2 className="font-heading text-2xl font-medium">Client timeline preview</h2>
        <MilestoneTimeline milestones={allMilestones} />
      </div>

      <ProjectLiveRefresher projectId={project.id} announce={false} />
    </div>
  );
}
