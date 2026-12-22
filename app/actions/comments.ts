"use server";

import { after } from "next/server";
import { z } from "zod";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { notifyNewComment } from "@/lib/notifications";

const commentSchema = z.object({
  requestId: z.string().uuid(),
  body: z.string().trim().min(1, "Please write a message.").max(4000),
});

export type CommentActionResult = {
  ok: boolean;
  message?: string;
  comment?: { id: string; author_id: string; body: string; created_at: string };
};

/** Add a comment to a request thread. RLS checks the user can access the request. */
export async function addCommentAction(input: {
  requestId: string;
  body: string;
}): Promise<CommentActionResult> {
  const { supabase, user, profile } = await getCurrentUserAndProfile();
  if (!user || !profile) return { ok: false, message: "Please sign in again." };

  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please write a message." };
  }

  const { data: comment, error } = await supabase
    .from("comments")
    .insert({
      request_id: parsed.data.requestId,
      author_id: user.id,
      body: parsed.data.body,
    })
    .select("id, author_id, body, created_at")
    .single();

  if (error || !comment) {
    return { ok: false, message: "We couldn't send your message. Please try again." };
  }

  const { data: request } = await supabase
    .from("change_requests")
    .select("id, project_id, title, ai_summary, projects(client_id)")
    .eq("id", parsed.data.requestId)
    .maybeSingle();

  if (request?.projects) {
    const clientId = request.projects.client_id;
    after(() =>
      notifyNewComment({
        authorIsTeam: profile.role === "team",
        clientId,
        projectId: request.project_id,
        requestId: request.id,
        title: request.title ?? request.ai_summary ?? "your request",
      }),
    );
  }

  return { ok: true, comment };
}
