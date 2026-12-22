import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">We couldn&apos;t find that page</h1>
      <p className="text-base text-muted-foreground">
        It may have been moved, or you may not have access to it.
      </p>
      <Link href="/" className={buttonVariants({ className: "min-h-11 text-base" })}>
        Go to my home page
      </Link>
    </main>
  );
}
