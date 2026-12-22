"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Send, Sparkles } from "lucide-react";
import type { FeasibilityDraft } from "@/lib/ai/schemas";
import {
  markInReviewAction,
  publishDecisionAction,
  saveInternalNoteAction,
} from "@/app/(team)/dashboard/requests/actions";
import { useToast } from "@/components/Toaster";
import {
  addDays,
  DECISION_LABELS,
  DECISION_SHORT_LABELS,
  formatTimelineImpact,
  type DecisionType,
  type RequestStatus,
} from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const DECISIONS: DecisionType[] = ["approved", "approved_with_changes", "later_phase", "not_feasible"];

/** Moves a freshly submitted request to "in review" when a team member opens it. */
export function MarkInReviewOnOpen({ requestId, status }: { requestId: string; status: RequestStatus }) {
  const router = useRouter();
  const done = useRef(false);

  useEffect(() => {
    if (status !== "submitted" || done.current) return;
    done.current = true;
    void markInReviewAction({ requestId }).then(() => router.refresh());
  }, [requestId, status, router]);

  return null;
}

export function FeasibilityDraftPanel({
  requestId,
  initialDraft,
  onUse,
}: {
  requestId: string;
  initialDraft: FeasibilityDraft | null;
  onUse?: (draft: FeasibilityDraft) => void;
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/draft-feasibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      });
      const json = (await res.json()) as { draft?: FeasibilityDraft; error?: string };
      if (!res.ok || !json.draft) throw new Error(json.error ?? "AI draft failed.");
      setDraft(json.draft);
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI draft failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles className="h-5 w-5 text-violet-600" />
          Feasibility
        </CardTitle>
        <CardDescription className="flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5" /> Team only. AI suggestion, please review before using.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {draft ? (
          <div className="space-y-3 rounded-lg border border-violet-200 bg-violet-50/40 p-4 text-sm">
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <p>
                <span className="text-muted-foreground">Effort:</span>{" "}
                <span className="font-semibold">{draft.effort}</span>
              </p>
              <p>
                <span className="text-muted-foreground">Estimate:</span>{" "}
                <span className="font-semibold">
                  {draft.estimated_days_min}–{draft.estimated_days_max} days
                </span>
              </p>
              <p>
                <span className="text-muted-foreground">Suggests:</span>{" "}
                <span className="font-semibold">{DECISION_SHORT_LABELS[draft.suggested_decision]}</span>
              </p>
            </div>
            {draft.affected_areas.length > 0 ? (
              <div>
                <p className="font-medium">Affected areas</p>
                <ul className="ml-5 list-disc">{draft.affected_areas.map((a) => <li key={a}>{a}</li>)}</ul>
              </div>
            ) : null}
            {draft.risks.length > 0 ? (
              <div>
                <p className="font-medium">Risks</p>
                <ul className="ml-5 list-disc">{draft.risks.map((a) => <li key={a}>{a}</li>)}</ul>
              </div>
            ) : null}
            {draft.open_questions.length > 0 ? (
              <div>
                <p className="font-medium">Open questions</p>
                <ul className="ml-5 list-disc">{draft.open_questions.map((a) => <li key={a}>{a}</li>)}</ul>
              </div>
            ) : null}
            <div>
              <p className="font-medium">Suggested wording for the client</p>
              <p className="whitespace-pre-line text-muted-foreground">{draft.suggested_reason_plain}</p>
            </div>
            {onUse ? (
              <Button type="button" variant="secondary" onClick={() => onUse(draft)} className="min-h-10">
                Copy into decision form
              </Button>
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Get a starting point: affected areas, effort, risks and suggested wording.
          </p>
        )}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="button" variant="outline" onClick={generate} disabled={pending} className="min-h-10 gap-2">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          {draft ? "Draft again with AI" : "Draft feasibility with AI"}
        </Button>
      </CardContent>
    </Card>
  );
}

export function InternalNoteForm({ requestId, initialNote }: { requestId: string; initialNote: string }) {
  const [note, setNote] = useState(initialNote);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setPending(true);
    const result = await saveInternalNoteAction({ requestId, internalNote: note });
    setPending(false);
    setMessage({ ok: result.ok, text: result.message ?? (result.ok ? "Saved." : "Could not save.") });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Lock className="h-4 w-4" /> Internal note
        </CardTitle>
        <CardDescription>Only the team can see this.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={10000} />
        {message ? (
          <p className={`text-sm ${message.ok ? "text-emerald-700" : "text-destructive"}`}>{message.text}</p>
        ) : null}
        <Button type="button" variant="outline" onClick={save} disabled={pending} className="min-h-10">
          {pending ? "Saving..." : "Save note"}
        </Button>
      </CardContent>
    </Card>
  );
}

type DecisionValues = {
  decision: DecisionType;
  reason: string;
  estimatedDays: string;
  timelineImpactDays: string;
  costImpact: string;
};

export function ReviewWorkspace({
  requestId,
  status,
  projectTargetDate,
  initialDraft,
  initialNote,
  previousDecision,
}: {
  requestId: string;
  status: RequestStatus;
  projectTargetDate: string | null;
  initialDraft: FeasibilityDraft | null;
  initialNote: string;
  previousDecision: DecisionValues | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [values, setValues] = useState<DecisionValues>(
    previousDecision ?? {
      decision: "approved",
      reason: "",
      estimatedDays: "",
      timelineImpactDays: "0",
      costImpact: "",
    },
  );
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canDecide = status === "submitted" || status === "in_review";
  const movesTimeline = values.decision === "approved" || values.decision === "approved_with_changes";
  const impact = Number.parseInt(values.timelineImpactDays || "0", 10) || 0;

  function applyDraft(draft: FeasibilityDraft) {
    setValues((v) => ({
      ...v,
      decision: draft.suggested_decision,
      reason: draft.suggested_reason_plain,
      estimatedDays: String(Math.round(draft.estimated_days_max)),
      timelineImpactDays: String(Math.round(draft.estimated_days_max)),
    }));
    toast("Suggestion copied. Please review it before publishing.");
  }

  async function publish() {
    setError(null);
    setPending(true);
    const result = await publishDecisionAction({ requestId, ...values });
    setPending(false);
    setConfirming(false);
    if (!result.ok) {
      setError(result.message ?? "Could not publish.");
      return;
    }
    toast(result.message ?? "Decision published.", "success");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <FeasibilityDraftPanel requestId={requestId} initialDraft={initialDraft} onUse={canDecide ? applyDraft : undefined} />

      {canDecide ? (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="text-lg">Decision</CardTitle>
            <CardDescription>
              Nothing is visible to the client until you publish. Publishing writes everything at once.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Decision</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {DECISIONS.map((d) => (
                  <label
                    key={d}
                    className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm ${
                      values.decision === d ? "border-primary bg-primary/5 font-medium" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="decision"
                      value={d}
                      checked={values.decision === d}
                      onChange={() => setValues((v) => ({ ...v, decision: d }))}
                    />
                    {DECISION_SHORT_LABELS[d]}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="space-y-2">
              <Label htmlFor="decision-reason">Reason (the client reads this)</Label>
              <Textarea
                id="decision-reason"
                value={values.reason}
                onChange={(e) => setValues((v) => ({ ...v, reason: e.target.value }))}
                rows={5}
                maxLength={4000}
                placeholder="Plain words, no jargon. Explain why, and offer an alternative if you say no."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="estimated-days">Work estimate (days)</Label>
                <Input
                  id="estimated-days"
                  type="number"
                  min={0}
                  max={365}
                  value={values.estimatedDays}
                  onChange={(e) => setValues((v) => ({ ...v, estimatedDays: e.target.value }))}
                  className="min-h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="timeline-impact">Deadline moves by (days)</Label>
                <Input
                  id="timeline-impact"
                  type="number"
                  min={-365}
                  max={365}
                  value={values.timelineImpactDays}
                  onChange={(e) => setValues((v) => ({ ...v, timelineImpactDays: e.target.value }))}
                  disabled={!movesTimeline}
                  className="min-h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cost-impact">Extra cost (optional)</Label>
                <Input
                  id="cost-impact"
                  inputMode="decimal"
                  value={values.costImpact}
                  onChange={(e) => setValues((v) => ({ ...v, costImpact: e.target.value }))}
                  disabled={!movesTimeline}
                  placeholder="e.g. 250"
                  className="min-h-11"
                />
              </div>
            </div>

            <div className="rounded-lg bg-muted/50 p-3 text-sm">
              <p className="font-medium">The client will see:</p>
              <p>{DECISION_LABELS[values.decision]}</p>
              {movesTimeline ? (
                <p className="text-muted-foreground">
                  If accepted: {formatTimelineImpact(impact, addDays(projectTargetDate, impact))}
                </p>
              ) : (
                <p className="text-muted-foreground">No change to the finish date.</p>
              )}
            </div>

            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

            {confirming ? (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 p-3">
                <p className="flex-1 text-sm">Publish this decision and notify the client?</p>
                <Button type="button" onClick={publish} disabled={pending} className="min-h-10 gap-2">
                  {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  Yes, publish
                </Button>
                <Button type="button" variant="ghost" onClick={() => setConfirming(false)} disabled={pending} className="min-h-10">
                  Not yet
                </Button>
              </div>
            ) : (
              <Button type="button" onClick={() => setConfirming(true)} className="min-h-11 w-full gap-2">
                <Send className="size-4" />
                Publish decision
              </Button>
            )}
          </CardContent>
        </Card>
      ) : null}

      <InternalNoteForm requestId={requestId} initialNote={initialNote} />
    </div>
  );
}
