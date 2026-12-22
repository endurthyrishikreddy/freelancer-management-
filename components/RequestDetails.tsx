import { Mic, Paperclip, Type } from "lucide-react";
import type { Tables } from "@/lib/supabase/types";
import { readStringArray } from "@/lib/ai/schemas";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Request = Pick<
  Tables<"change_requests">,
  "title" | "ai_summary" | "ai_what" | "ai_why" | "ai_questions" | "client_answers" | "original_text" | "transcript"
>;

/** What the request says (summary, what, why, follow-up answers). */
export function RequestSummaryCard({ request }: { request: Request }) {
  const questions = readStringArray(request.ai_questions);
  const answers = readStringArray(request.client_answers);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl leading-snug">{request.title || "Change request"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-base">
        {request.ai_summary ? <p className="leading-relaxed">{request.ai_summary}</p> : null}
        {request.ai_what ? (
          <div>
            <p className="text-sm font-medium text-muted-foreground">What</p>
            <p className="whitespace-pre-line leading-relaxed">{request.ai_what}</p>
          </div>
        ) : null}
        {request.ai_why ? (
          <div>
            <p className="text-sm font-medium text-muted-foreground">Why</p>
            <p className="whitespace-pre-line leading-relaxed">{request.ai_why}</p>
          </div>
        ) : null}
        {questions.length > 0 ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Follow-up questions</p>
            <ul className="space-y-2">
              {questions.map((q, i) => (
                <li key={q} className="rounded-lg bg-muted/40 p-3">
                  <p className="text-sm text-muted-foreground">{q}</p>
                  <p>{answers[i]?.trim() || "No answer"}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** The client's original input: typed text, voice note (signed URL), transcript, pictures. */
export function OriginalInputCard({
  request,
  voiceUrl,
  imageUrls,
  title = "What you sent",
}: {
  request: Request;
  voiceUrl: string | null;
  imageUrls: string[];
  title?: string;
}) {
  if (!request.original_text && !voiceUrl && !request.transcript && imageUrls.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-base">
        {request.original_text ? (
          <div className="flex gap-3">
            <Type className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="whitespace-pre-line leading-relaxed">{request.original_text}</p>
          </div>
        ) : null}
        {voiceUrl ? (
          <div className="flex gap-3">
            <Mic className="mt-2 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="flex-1 space-y-2">
              <audio controls preload="none" src={voiceUrl} className="w-full" />
              {request.transcript ? (
                <p className="whitespace-pre-line rounded-lg bg-muted/40 p-3 text-sm leading-relaxed">
                  <span className="font-medium">What we heard: </span>
                  {request.transcript}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
        {imageUrls.length > 0 ? (
          <div className="flex gap-3">
            <Paperclip className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3">
              {imageUrls.map((url) => (
                <a key={url} href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border">
                  {/* Signed, short-lived URLs from private storage; next/image can't optimise these. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="Attached picture" className="aspect-square w-full object-cover" />
                </a>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
