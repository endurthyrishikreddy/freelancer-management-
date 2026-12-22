import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-12">
      <div className="mb-6 text-center">
        <p className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
          Client Change Hub
        </p>
      </div>
      <Suspense
        fallback={
          <div className="h-72 w-full max-w-md animate-pulse rounded-xl border bg-card" />
        }
      >
        <LoginForm />
      </Suspense>
    </main>
  );
}

