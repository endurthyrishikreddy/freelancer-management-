"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * Shows a stored UTC time in the viewer's own time zone. The server doesn't know the
 * viewer's zone, so it renders a placeholder and the browser fills in the real value.
 */
export function LocalTime({
  iso,
  withZone = false,
  dateOnly = false,
  className,
}: {
  iso: string;
  withZone?: boolean;
  dateOnly?: boolean;
  className?: string;
}) {
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);

  let text = "…";
  if (hydrated) {
    const date = new Date(iso);
    text = Number.isNaN(date.getTime())
      ? ""
      : new Intl.DateTimeFormat(undefined, {
          weekday: "short",
          day: "numeric",
          month: "short",
          ...(dateOnly ? {} : { hour: "numeric", minute: "2-digit" }),
          ...(withZone && !dateOnly ? { timeZoneName: "short" } : {}),
        }).format(date);
  }

  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {text}
    </time>
  );
}

/** "Times are in your time zone: Asia/Kolkata" */
export function LocalZoneName({ className }: { className?: string }) {
  const zone = useSyncExternalStore(
    noopSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "",
  );
  return <span className={className}>{zone || "your local time"}</span>;
}
