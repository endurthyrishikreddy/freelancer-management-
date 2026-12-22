import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarDays, FolderKanban } from "lucide-react";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { formatPlainDate } from "@/lib/format";
import { REQUEST_ROW_COLUMNS } from "@/lib/requests";
import { CreateProjectForm } from "@/components/team/CreateProjectForm";
import { TeamRequestInbox } from "@/components/LiveRequestList";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function TeamDashboardPage() {
  const { supabase, user } = await getCurrentUserAndProfile();

  if (!user) {
    redirect("/login");
  }

  const [{ data: projects }, { data: clients }, { data: requests }] = await Promise.all([
    supabase
      .from("projects")
      .select(
        "id, name, description, start_date, target_date, client_id, milestones(id, title, status)",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "client")
      .order("created_at", { ascending: true }),
    supabase
      .from("change_requests")
      .select(REQUEST_ROW_COLUMNS)
      .neq("status", "draft")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const projectNames = Object.fromEntries(
    (projects ?? []).map((p) => [p.id, p.name]),
  );

  const clientNameById = new Map(
    (clients ?? []).map((client) => [client.id, client.full_name ?? "Client"]),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Team Dashboard
          </h1>
          <p className="text-base text-muted-foreground">
            Review change requests, manage projects, finish dates and milestones.
          </p>
        </div>
        <CreateProjectForm clients={clients ?? []} />
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Change requests</h2>
        <TeamRequestInbox initialRequests={requests ?? []} projectNames={projectNames} />
      </section>

      <h2 className="text-xl font-semibold">Projects</h2>

      {!projects || projects.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <FolderKanban className="h-5 w-5 text-muted-foreground" />
              No projects yet
            </CardTitle>
            <CardDescription className="text-base">
              Use &ldquo;New project&rdquo; above once your client has signed in
              for the first time, or run the seed SQL to add a sample project.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const projectMilestones = project.milestones ?? [];
            const doneCount = projectMilestones.filter(
              (m) => m.status === "done",
            ).length;
            const activeMilestone = projectMilestones.find(
              (m) => m.status === "in_progress",
            );

            return (
              <Card key={project.id} className="flex flex-col justify-between">
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-xl">{project.name}</CardTitle>
                    <Badge variant="secondary">
                      {doneCount}/{projectMilestones.length} done
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Client: {clientNameById.get(project.client_id) ?? "Client"}
                  </p>
                  {project.description ? (
                    <CardDescription className="text-sm">
                      {project.description}
                    </CardDescription>
                  ) : null}
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <p className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4" />
                      Target finish: {formatPlainDate(project.target_date)}
                    </p>
                    {activeMilestone ? (
                      <p>
                        Working on now:{" "}
                        <span className="font-medium text-foreground">
                          {activeMilestone.title}
                        </span>
                      </p>
                    ) : null}
                  </div>
                  <Link
                    href={`/dashboard/projects/${project.id}`}
                    className={buttonVariants({
                      className: "min-h-11 w-full justify-between text-sm",
                    })}
                  >
                    Manage project &amp; milestones
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
