import { notFound, redirect } from "next/navigation";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { BackLink } from "@/components/BackLink";
import { NewRequestForm } from "@/components/client/NewRequestForm";

export default async function NewRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUserAndProfile();
  if (!user) redirect("/login");

  const { data: project } = await supabase
    .from("projects")
    .select("id, name")
    .eq("id", id)
    .maybeSingle();
  if (!project) notFound();

  return (
    <div className="space-y-6">
      <BackLink href={`/project/${id}`}>Back to my project</BackLink>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Request a change</h1>
        <p className="text-base text-muted-foreground">
          Say it in your own words. We&apos;ll turn it into a clear request and show it to you before
          anything is sent.
        </p>
      </div>
      <NewRequestForm projectId={project.id} />
    </div>
  );
}
