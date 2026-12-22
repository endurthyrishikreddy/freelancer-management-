import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserAndProfile, getHomePathForUser } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { ShellLoading } from "@/components/PageLoading";

async function TeamAuthGate({ children }: { children: ReactNode }) {
  const { user, profile } = await getCurrentUserAndProfile();

  if (!user) {
    redirect("/login");
  }

  if (profile?.role !== "team") {
    const clientHome = await getHomePathForUser(user.id, profile?.role);
    redirect(clientHome);
  }

  const displayName = profile.full_name || user.email || "Team";

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader homeHref="/dashboard" displayName={displayName} audience="team" width="wide" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </div>
  );
}

export default function TeamLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellLoading width="wide" />}>
      <TeamAuthGate>{children}</TeamAuthGate>
    </Suspense>
  );
}
