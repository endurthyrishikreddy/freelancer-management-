"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MessageCircle, ThumbsUp } from "lucide-react";
import {
  respondToDecisionAction,
  withdrawRequestAction,
} from "@/app/(client)/project/[id]/requests/actions";
import { useToast } from "@/components/Toaster";
import { Button } from "@/components/ui/button";

/** Accept / Let's discuss, shown when a decision is ready. */
export function DecisionResponseButtons({
  projectId,
  requestId,
}: {
  projectId: string;
  requestId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = useState<"accept" | "discuss" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function respond(action: "accept" | "discuss") {
    setError(null);
    setPending(action);
    const result = await respondToDecisionAction({ projectId, requestId, action });
    setPending(null);
    if (!result.ok) {
      setError(result.message ?? "Something went wrong.");
      return;
    }
    if (action === "accept") {
      toast("Done! This is now part of your project.", "success");
    } else {
      toast("Okay. Write your thoughts below and your team will reply.", "info");
      document.getElementById("comment-box")?.focus();
    }
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Button
          type="button"
          onClick={() => respond("accept")}
          disabled={pending !== null}
          className="min-h-12 gap-2 text-base"
        >
          {pending === "accept" ? <Loader2 className="size-5 animate-spin" /> : <ThumbsUp className="size-5" />}
          Accept
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => respond("discuss")}
          disabled={pending !== null}
          className="min-h-12 gap-2 text-base"
        >
          {pending === "discuss" ? <Loader2 className="size-5 animate-spin" /> : <MessageCircle className="size-5" />}
          Let&apos;s discuss
        </Button>
      </div>
      {error ? <p role="alert" className="text-base text-destructive">{error}</p> : null}
    </div>
  );
}

/** Cancel a request that the team hasn't started checking yet. */
export function WithdrawButton({
  projectId,
  requestId,
}: {
  projectId: string;
  requestId: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function withdraw() {
    setPending(true);
    const result = await withdrawRequestAction({ projectId, requestId });
    setPending(false);
    if (!result.ok) {
      setError(result.message ?? "Something went wrong.");
      setConfirming(false);
      return;
    }
    router.refresh();
  }

  if (!confirming) {
    return (
      <div className="space-y-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setConfirming(true)}
          className="min-h-11 text-base text-muted-foreground"
        >
          Cancel this request
        </Button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
      <p className="flex-1 text-base">Cancel this request?</p>
      <Button type="button" variant="destructive" onClick={withdraw} disabled={pending} className="min-h-11 text-base">
        {pending ? "Cancelling..." : "Yes, cancel it"}
      </Button>
      <Button type="button" variant="ghost" onClick={() => setConfirming(false)} disabled={pending} className="min-h-11 text-base">
        Keep it
      </Button>
    </div>
  );
}
