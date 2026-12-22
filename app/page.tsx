import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserAndProfile, getHomePathForUser } from "@/lib/auth";

async function RoleRedirect() {
  const { user, profile } = await getCurrentUserAndProfile();

  if (!user) {
    return redirect("/login");
  }

  const destination = await getHomePathForUser(user.id, profile?.role);
  return redirect(destination);
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center p-6">
          <p className="text-base text-muted-foreground">Opening your workspace...</p>
        </main>
      }
    >
      <RoleRedirect />
    </Suspense>
  );
}
