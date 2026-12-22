import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarDays, FolderKanban } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { formatPlainDate } from "@/lib/format";
import { REQUEST_ROW_COLUMNS } from "@/lib/requests";
import { CreateProjectForm } from "@/components/team/CreateProjectForm";
import { TeamRequestInbox } from "@/components/LiveRequestList";
import { buttonVariants } from "@/components/ui/button";
import { TeamMeetingBoard } from "@/components/meetings/TeamMeetingBoard";
import { MeetingsLiveRefresher } from "@/components/meetings/MeetingsLiveRefresher";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function TeamDashboardPage() {
  const { supabase, user } = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: projects }, { data: clients }, { data: requests }, { data: meetingRows }] = await Promise.all([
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
    supabase
      .from("meeting_requests")
      .select(
        "id, project_id, topic, status, urgent, respond_by, created_at, slot:meeting_slots!meeting_requests_confirmed_slot_id_fkey(start_at)",
      )
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const now = new Date();
  const meetings = (meetingRows ?? []).map((m) => ({
    ...m,
    confirmed_start: m.slot?.start_at ?? null,
  }));
  const meetingsNeedingTimes = meetings.filter((m) => m.status === "requested");
  const urgentWaiting = meetingsNeedingTimes.some((m) => m.urgent);

  const projectNames = Object.fromEntries(
    (projects ?? []).map((p) => [p.id, p.name]),
  );

  const countBy = (status: string) =>
    (requests ?? []).filter((r) => r.status === status).length;

  const clientNameById = new Map(
    (clients ?? []).map((client) => [client.id, client.full_name ?? "Client"]),
  );

  return (
    <div className="stagger space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="space-y-2">
          <p className="eyebrow">Team workspace</p>
          <h1 className="display-title text-4xl sm:text-5xl">
            Good to see you<span className="text-clay">.</span>
          </h1>
          <p className="max-w-xl text-base text-muted-foreground">
            Review change requests, manage projects, finish dates and milestones.
          </p>
        </div>
        <CreateProjectForm clients={clients ?? []} />
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "New requests", value: countBy("submitted"), tone: "text-saffron" },
          { label: "In review", value: countBy("in_review"), tone: "text-tide" },
          { label: "Waiting on client", value: countBy("decided"), tone: "text-clay" },
          {
            label: "Meetings needing times",
            value: meetingsNeedingTimes.length,
            tone: urgentWaiting ? "text-destructive" : "text-foreground",
          },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5">
            <dt className="eyebrow">{stat.label}</dt>
            <dd className={`mt-1 font-heading text-4xl font-medium ${stat.tone}`}>{stat.value}</dd>
          </div>
        ))}
      </dl>

      <section className="space-y-4">
        <h2 className="font-heading text-2xl font-medium">Meetings</h2>
        <TeamMeetingBoard meetings={meetings} projectNames={projectNames} now={now} />
        <MeetingsLiveRefresher audience="team" />
      </section>

      <section className="space-y-4">
        <h2 className="font-heading text-2xl font-medium">Change requests</h2>
        <TeamRequestInbox initialRequests={requests ?? []} projectNames={projectNames} />
      </section>

      <section className="space-y-4">
      <h2 className="font-heading text-2xl font-medium">Projects</h2>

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
                    <span className="rounded-full bg-moss-soft px-2.5 py-0.5 font-mono text-xs font-medium text-moss">
                      {doneCount}/{projectMilestones.length} done
                    </span>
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
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-moss"
                      style={{
                        width: `${projectMilestones.length ? Math.round((doneCount / projectMilestones.length) * 100) : 0}%`,
                      }}
                    />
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
      </section>
    </div>
  );
}
