import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { REQUEST_ROW_COLUMNS } from "@/lib/requests";
import { BackLink } from "@/components/BackLink";
import { LiveRequestList } from "@/components/LiveRequestList";
import { buttonVariants } from "@/components/ui/button";

export default async function ClientRequestsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUserAndProfile();
  if (!user) redirect("/login");

  const [{ data: project }, { data: requests }] = await Promise.all([
    supabase.from("projects").select("id, name").eq("id", id).maybeSingle(),
    supabase
      .from("change_requests")
      .select(REQUEST_ROW_COLUMNS)
      .eq("project_id", id)
      .order("created_at", { ascending: false }),
  ]);
  if (!project) notFound();

  return (
    <div className="space-y-6">
      <BackLink href={`/project/${id}`}>Back to my project</BackLink>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Your requests</h1>
        <p className="text-base text-muted-foreground">
          Everything you have asked for on {project.name}, newest first.
        </p>
      </div>
      <Link
        href={`/project/${id}/requests/new`}
        className={buttonVariants({ className: "min-h-12 w-full gap-2 text-base" })}
      >
        <Plus className="size-5" />
        Request a change
      </Link>
      <LiveRequestList
        projectId={id}
        initialRequests={requests ?? []}
        emptyText="No requests yet. Have an idea? Tap Request a change."
      />
    </div>
  );
}
