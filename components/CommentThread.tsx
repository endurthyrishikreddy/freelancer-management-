"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Loader2, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addCommentAction } from "@/app/actions/comments";
import { useRealtimeTable } from "@/hooks/useRealtimeTable";
import { useToast } from "@/components/Toaster";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type ThreadComment = {
  id: string;
  author_id: string;
  body: string;
  created_at: string;
};

function mergeComments(list: ThreadComment[], incoming: ThreadComment[]) {
  const byId = new Map(list.map((c) => [c.id, c]));
  for (const c of incoming) byId.set(c.id, c);
  return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function CommentThread({
  requestId,
  viewerId,
  viewerRole,
  initialComments,
  authorNames = {},
  emptyText,
}: {
  requestId: string;
  viewerId: string;
  viewerRole: "client" | "team";
  initialComments: ThreadComment[];
  /** Display names by user id. Clients can't read team profiles, so they fall back to "Your team". */
  authorNames?: Record<string, string>;
  emptyText?: string;
}) {
  const { toast } = useToast();
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("comments")
      .select("id, author_id, body, created_at")
      .eq("request_id", requestId)
      .order("created_at");
    if (data) setComments((c) => mergeComments(c, data));
  }, [requestId]);

  useRealtimeTable<ThreadComment & { request_id: string }>({
    table: "comments",
    filter: `request_id=eq.${requestId}`,
    onChange: (event) => {
      if (event.eventType !== "INSERT") return;
      const incoming = event.new;
      setComments((c) => {
        if (c.some((x) => x.id === incoming.id)) return c;
        return mergeComments(c, [incoming]);
      });
      if (incoming.author_id !== viewerId) {
        toast(viewerRole === "client" ? "Your team replied." : "New comment from the client.");
      }
    },
    onReconnect: () => void refetch(),
  });

  function nameFor(authorId: string) {
    if (authorId === viewerId) return "You";
    if (authorNames[authorId]) return authorNames[authorId];
    return viewerRole === "client" ? "Your team" : "Client";
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim()) return;
    setError(null);
    setPending(true);
    const result = await addCommentAction({ requestId, body });
    setPending(false);
    if (!result.ok || !result.comment) {
      setError(result.message ?? "We couldn't send your message. Please try again.");
      return;
    }
    const newComment = result.comment;
    setComments((c) => mergeComments(c, [newComment]));
    setBody("");
  }

  return (
    <Card id="comments">
      <CardHeader>
        <CardTitle className="text-lg">Conversation</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {comments.length === 0 ? (
          <p className="text-base text-muted-foreground">
            {emptyText ?? "No messages yet. Have a question? Write it below."}
          </p>
        ) : (
          <ul className="space-y-3">
            {comments.map((comment) => {
              const mine = comment.author_id === viewerId;
              return (
                <li
                  key={comment.id}
                  className={`rounded-xl p-3 ${mine ? "ml-6 bg-primary/5" : "mr-6 border bg-card"}`}
                >
                  <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{nameFor(comment.author_id)}</span>
                    <time dateTime={comment.created_at} suppressHydrationWarning>
                      {formatDateTime(comment.created_at)}
                    </time>
                  </div>
                  <p className="whitespace-pre-line text-base leading-relaxed">{comment.body}</p>
                </li>
              );
            })}
          </ul>
        )}

        <form onSubmit={submit} className="space-y-2">
          <Textarea
            id="comment-box"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write a message..."
            rows={3}
            maxLength={4000}
            disabled={pending}
            className="text-base"
          />
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <Button type="submit" disabled={pending || !body.trim()} className="min-h-11 gap-2 text-base">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Send message
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
