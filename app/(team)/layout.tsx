import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserAndProfile, getHomePathForUser } from "@/lib/auth";
import { SignOutButton } from "@/components/SignOutButton";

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
    <div className="flex min-h-screen flex-col bg-muted/20">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="text-lg font-semibold tracking-tight"
            >
              Client Change Hub
            </Link>
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
              Team
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {displayName}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {children}
      </main>
    </div>
  );
}

export default function TeamLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-6">
          <p className="text-base text-muted-foreground">Loading team dashboard...</p>
        </div>
      }
    >
      <TeamAuthGate>{children}</TeamAuthGate>
    </Suspense>
  );
}

