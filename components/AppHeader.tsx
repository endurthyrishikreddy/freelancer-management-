import Link from "next/link";
import { cn } from "cn";
import { SignOutButton } from "@/components/SignOutButton";

export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex size-9 items-center justify-center rounded-[0.7rem] bg-primary text-primary-foreground shadow-[0_2px_8px_-2px_oklch(0.25_0.04_258/0.5)]",
        className,
      )}
    >
      <span className="font-heading text-lg leading-none font-semibold italic">c</span>
      <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-clay ring-2 ring-background" />
    </span>
  );
}

export function AppHeader({
  homeHref,
  displayName,
  audience,
  width,
}: {
  homeHref: string;
  displayName: string;
  audience: "client" | "team";
  width: "narrow" | "wide";
}) {
  const initial = displayName.trim().charAt(0).toUpperCase() || "?";

  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div
        className={`mx-auto flex items-center justify-between gap-4 px-4 py-3 sm:px-6 ${
          width === "wide" ? "max-w-6xl" : "max-w-3xl"
        }`}
      >
        <Link href={homeHref} className="group flex items-center gap-3">
          <BrandMark className="transition-transform duration-200 group-hover:-rotate-6" />
          <span className="flex flex-col leading-tight">
            <span className="font-heading text-[1.05rem] font-semibold tracking-tight">
              Change Hub
            </span>
            <span className="eyebrow text-[0.62rem]">
              {audience === "team" ? "Team workspace" : "Your project"}
            </span>
          </span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden items-center gap-2 rounded-full border border-border/80 bg-card py-1 pr-3 pl-1 text-sm text-muted-foreground sm:inline-flex">
            <span className="flex size-6 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
              {initial}
            </span>
            <span className="max-w-48 truncate">{displayName}</span>
          </span>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
