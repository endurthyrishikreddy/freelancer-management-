import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { ShellLoading } from "@/components/PageLoading";

async function ClientAuthGate({ children }: { children: ReactNode }) {
  const { user, profile } = await getCurrentUserAndProfile();

  if (!user) {
    redirect("/login");
  }

  if (profile?.role === "team") {
    redirect("/dashboard");
  }

  const displayName = profile?.full_name || user.email || "Client";

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader homeHref="/" displayName={displayName} audience="client" width="narrow" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </div>
  );
}

export default function ClientLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellLoading width="narrow" />}>
      <ClientAuthGate>{children}</ClientAuthGate>
    </Suspense>
  );
}
