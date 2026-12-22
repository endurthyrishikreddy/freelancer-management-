"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="text-base text-muted-foreground">
        Sorry, we couldn&apos;t load this page. Please try again. If it keeps happening, let your team
        know.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={reset} className="min-h-11 text-base">
          Try again
        </Button>
        <Link href="/" className={buttonVariants({ variant: "outline", className: "min-h-11 text-base" })}>
          Go to my home page
        </Link>
      </div>
    </main>
  );
}
