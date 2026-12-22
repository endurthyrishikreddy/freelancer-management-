import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarDays, Plus, Sparkles } from "lucide-react";
import { LiveRequestList } from "@/components/LiveRequestList";
import { REQUEST_ROW_COLUMNS } from "@/lib/requests";
import { ProjectLiveRefresher } from "@/components/ProjectLiveRefresher";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { formatPlainDate } from "@/lib/format";
import { MilestoneTimeline } from "@/components/MilestoneTimeline";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function ClientProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUserAndProfile();

  if (!user) {
    redirect("/login");
  }

  const [{ data: project }, { data: milestones }, { data: requests }] = await Promise.all([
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
  ]);

  if (!project) {
    notFound();
  }

  const allMilestones = milestones ?? [];
  const workingNow = allMilestones.filter((m) => m.status === "in_progress");
  const doneCount = allMilestones.filter((m) => m.status === "done").length;
  const upNextCount = allMilestones.filter((m) => m.status === "todo").length;

  return (
    <div className="space-y-6">
      <Link
        href={`/project/${id}/requests/new`}
        className={buttonVariants({ className: "min-h-14 w-full gap-2 text-lg" })}
      >
        <Plus className="size-5" />
        Request a change
      </Link>

      <Card>
        <CardHeader className="space-y-2">
          <CardTitle className="text-2xl">{project.name}</CardTitle>
          {project.description ? (
            <CardDescription className="text-base leading-relaxed">
              {project.description}
            </CardDescription>
          ) : null}
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-4">
            <CalendarDays className="h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">Target finish date</p>
              <p className="text-base font-semibold text-foreground">
                {formatPlainDate(project.target_date)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-4">
            <Sparkles className="h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">Progress summary</p>
              <p className="text-base font-semibold text-foreground">
                {doneCount} done · {workingNow.length} working on ·{" "}
                {upNextCount} up next
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-blue-200 bg-blue-50/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Working on now</CardTitle>
        </CardHeader>
        <CardContent>
          {workingNow.length > 0 ? (
            <ul className="space-y-2">
              {workingNow.map((item) => (
                <li key={item.id} className="text-base">
                  <span className="font-semibold text-foreground">
                    {item.title}
                  </span>
                  {item.details ? (
                    <span className="text-muted-foreground">
                      {" "}
                      — {item.details}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : allMilestones.length > 0 && doneCount === allMilestones.length ? (
            <p className="text-base text-muted-foreground">
              All planned steps are finished!
            </p>
          ) : (
            <p className="text-base text-muted-foreground">
              Your team is getting ready to start the next step.
            </p>
          )}
        </CardContent>
      </Card>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">Your requests</h2>
          <div className="flex gap-4 text-base">
            <Link href={`/project/${id}/requests`} className="min-h-11 content-center font-medium text-primary underline-offset-4 hover:underline">
              See all
            </Link>
            <Link href={`/project/${id}/change-log`} className="min-h-11 content-center font-medium text-primary underline-offset-4 hover:underline">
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
    </div>
  );
}
