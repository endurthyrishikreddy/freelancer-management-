"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import {
  submitRequestAction,
  withdrawRequestAction,
} from "@/app/(client)/project/[id]/requests/actions";
import { useToast } from "@/components/Toaster";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ConfirmRequestForm({
  projectId,
  requestId,
  initial,
  questions,
  aiUnderstood,
}: {
  projectId: string;
  requestId: string;
  initial: { title: string; summary: string; what: string; why: string };
  questions: string[];
  aiUnderstood: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [title, setTitle] = useState(initial.title);
  const [summary, setSummary] = useState(initial.summary);
  const [what, setWhat] = useState(initial.what);
  const [why, setWhy] = useState(initial.why);
  const [answers, setAnswers] = useState<string[]>(questions.map(() => ""));
  const [pending, setPending] = useState<"send" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setError(null);
    setPending("send");
    const result = await submitRequestAction({
      projectId,
      requestId,
      title,
      summary,
      what,
      why,
      answers,
    });
    setPending(null);
    if (!result.ok) {
      setError(result.message ?? "We couldn't send your request. Please try again.");
      return;
    }
    toast("Sent! Your team will look at it soon.", "success");
    router.refresh();
  }

  async function cancel() {
    setPending("cancel");
    const result = await withdrawRequestAction({ projectId, requestId });
    setPending(null);
    if (!result.ok) {
      setError(result.message ?? "Something went wrong.");
      return;
    }
    router.push(`/project/${projectId}/requests`);
  }

  return (
    <Card>
      <CardHeader className="space-y-2">
        <CardTitle className="text-xl">
          {aiUnderstood ? "Here is what we understood" : "Please check your request"}
        </CardTitle>
        <CardDescription className="text-base">
          Is this what you meant? You can change anything below before sending.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="confirm-title" className="text-base">Short title</Label>
          <Input
            id="confirm-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            className="min-h-11 text-base"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm-summary" className="text-base">In short</Label>
          <Textarea
            id="confirm-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={3}
            maxLength={2000}
            className="text-base"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm-what" className="text-base">What you want</Label>
          <Textarea
            id="confirm-what"
            value={what}
            onChange={(e) => setWhat(e.target.value)}
            rows={3}
            maxLength={3000}
            className="text-base"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm-why" className="text-base">
            Why it matters <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="confirm-why"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            rows={2}
            maxLength={2000}
            placeholder="This helps your team find the best way to do it."
            className="text-base"
          />
        </div>

        {questions.length > 0 ? (
          <div className="space-y-4 rounded-xl border border-tide/30 bg-tide-soft/50 p-4">
            <p className="text-base font-medium">A few quick questions</p>
            {questions.map((question, index) => (
              <div key={question} className="space-y-2">
                <Label htmlFor={`answer-${index}`} className="text-base font-normal">
                  {question}
                </Label>
                <Input
                  id={`answer-${index}`}
                  value={answers[index] ?? ""}
                  onChange={(e) =>
                    setAnswers((current) =>
                      current.map((a, i) => (i === index ? e.target.value : a)),
                    )
                  }
                  maxLength={1000}
                  placeholder="Your answer (optional)"
                  className="min-h-11 bg-background text-base"
                />
              </div>
            ))}
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-lg bg-destructive/8 p-3 text-base text-destructive">
            {error}
          </p>
        ) : null}

        <div className="space-y-2">
          <Button
            type="button"
            onClick={send}
            disabled={pending !== null}
            className="min-h-12 w-full gap-2 text-base"
          >
            {pending === "send" ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <CheckCircle2 className="size-5" />
            )}
            Yes, send this
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={cancel}
            disabled={pending !== null}
            className="min-h-11 w-full text-base text-muted-foreground"
          >
            {pending === "cancel" ? "Cancelling..." : "Cancel this request"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
