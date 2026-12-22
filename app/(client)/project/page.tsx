import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function ClientProjectIndexPage() {
  const { supabase, user } = await getCurrentUserAndProfile();

  if (!user) {
    redirect("/login");
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("client_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (project) {
    redirect(`/project/${project.id}`);
  }

  return (
    <Card className="mx-auto mt-8 max-w-lg">
      <CardHeader>
        <CardTitle className="text-xl">Your project is being set up</CardTitle>
        <CardDescription className="text-base">
          You are signed in as{" "}
          <span className="font-medium text-foreground">{user.email}</span>,
          but your project hasn&apos;t been linked yet.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-base text-muted-foreground">
          Your team will connect your project shortly. Once they do, you&apos;ll
          see your progress timeline and be able to send change requests here.
        </p>
        <Link
          href="/project"
          className={buttonVariants({
            variant: "outline",
            className: "min-h-11 text-base",
          })}
        >
          Check again
        </Link>
      </CardContent>
    </Card>
  );
}
