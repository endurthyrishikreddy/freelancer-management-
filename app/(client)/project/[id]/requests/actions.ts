"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { notifyTeamNewRequest } from "@/lib/notifications";

export type ClientActionResult = {
  ok: boolean;
  message?: string;
  requestId?: string;
};

async function requireClient() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();
  if (!user || profile?.role !== "client") return null;
  return { supabase, user };
}

function revalidateRequestPaths(projectId: string, requestId?: string) {
  revalidatePath(`/project/${projectId}`);
  revalidatePath(`/project/${projectId}/requests`);
  if (requestId) revalidatePath(`/project/${projectId}/requests/${requestId}`);
  revalidatePath("/dashboard");
}

const createDraftSchema = z.object({
  projectId: z.string().uuid(),
  originalText: z.string().trim().max(5000),
});

/** Step 1 of a new request: save what the client typed as a draft. */
export async function createDraftAction(input: {
  projectId: string;
  originalText: string;
}): Promise<ClientActionResult> {
  const auth = await requireClient();
  if (!auth) return { ok: false, message: "Please sign in again." };

  const parsed = createDraftSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "That message is too long. Please shorten it a little." };
  }

  const { data, error } = await auth.supabase
    .from("change_requests")
    .insert({
      project_id: parsed.data.projectId,
      created_by: auth.user.id,
      status: "draft",
      original_text: parsed.data.originalText || null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, message: "We couldn't save your request. Please try again." };
  }

  return { ok: true, requestId: data.id };
}

const filePathSchema = z.object({
  projectId: z.string().uuid(),
  requestId: z.string().uuid(),
  path: z.string().min(1).max(300),
});

function isPathForRequest(p: z.infer<typeof filePathSchema>) {
  return (
    p.path.startsWith(`${p.projectId}/${p.requestId}/`) &&
    !p.path.includes("..")
  );
}

/** Save the storage path of an uploaded voice note on the draft. */
export async function attachVoiceAction(input: {
  projectId: string;
  requestId: string;
  path: string;
}): Promise<ClientActionResult> {
  const auth = await requireClient();
  if (!auth) return { ok: false, message: "Please sign in again." };

  const parsed = filePathSchema.safeParse(input);
  if (!parsed.success || !isPathForRequest(parsed.data)) {
    return { ok: false, message: "We couldn't save your recording." };
  }

  const { error } = await auth.supabase
    .from("change_requests")
    .update({ voice_path: parsed.data.path })
    .eq("id", parsed.data.requestId)
    .eq("status", "draft");

  if (error) return { ok: false, message: "We couldn't save your recording." };
  return { ok: true };
}

/** Link an uploaded screenshot to the request. */
export async function addAttachmentAction(input: {
  projectId: string;
  requestId: string;
  path: string;
}): Promise<ClientActionResult> {
  const auth = await requireClient();
  if (!auth) return { ok: false, message: "Please sign in again." };

  const parsed = filePathSchema.safeParse(input);
  if (!parsed.success || !isPathForRequest(parsed.data)) {
    return { ok: false, message: "We couldn't save your picture." };
  }

  const { error } = await auth.supabase.from("attachments").insert({
    request_id: parsed.data.requestId,
    path: parsed.data.path,
    kind: "image",
  });

  if (error) return { ok: false, message: "We couldn't save your picture." };
  return { ok: true };
}

const submitSchema = z.object({
  projectId: z.string().uuid(),
  requestId: z.string().uuid(),
  title: z.string().trim().min(3, "Please add a short title.").max(120),
  summary: z.string().trim().min(5, "Please describe the change in a sentence.").max(2000),
  what: z.string().trim().max(3000),
  why: z.string().trim().max(2000),
  answers: z.array(z.string().trim().max(1000)).max(3),
});

/**
 * The client confirmed "Yes, send this". Only now does status become `submitted`.
 */
export async function submitRequestAction(input: {
  projectId: string;
  requestId: string;
  title: string;
  summary: string;
  what: string;
  why: string;
  answers: string[];
}): Promise<ClientActionResult> {
  const auth = await requireClient();
  if (!auth) return { ok: false, message: "Please sign in again." };

  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check your request." };
  }
  const d = parsed.data;

  const { data, error } = await auth.supabase
    .from("change_requests")
    .update({
      title: d.title,
      ai_summary: d.summary,
      ai_what: d.what || null,
      ai_why: d.why || null,
      client_answers: d.answers,
      status: "submitted",
    })
    .eq("id", d.requestId)
    .eq("project_id", d.projectId)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { ok: false, message: "We couldn't send your request. Please try again." };
  }

  const { data: project } = await auth.supabase
    .from("projects")
    .select("name")
    .eq("id", d.projectId)
    .maybeSingle();

  after(() =>
    notifyTeamNewRequest({
      requestId: d.requestId,
      title: d.title,
      projectName: project?.name ?? "your project",
    }),
  );

  revalidateRequestPaths(d.projectId, d.requestId);
  return { ok: true, requestId: d.requestId };
}

const idsSchema = z.object({
  projectId: z.string().uuid(),
  requestId: z.string().uuid(),
});

/** Cancel a request before the team decides. */
export async function withdrawRequestAction(input: {
  projectId: string;
  requestId: string;
}): Promise<ClientActionResult> {
  const auth = await requireClient();
  if (!auth) return { ok: false, message: "Please sign in again." };

  const parsed = idsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Something went wrong." };

  const { data, error } = await auth.supabase
    .from("change_requests")
    .update({ status: "withdrawn" })
    .eq("id", parsed.data.requestId)
    .in("status", ["draft", "submitted"])
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false,
      message: "This request can't be cancelled any more. The team may already be checking it.",
    };
  }

  revalidateRequestPaths(parsed.data.projectId, parsed.data.requestId);
  return { ok: true };
}

const respondSchema = idsSchema.extend({
  action: z.enum(["accept", "discuss"]),
});

/** Accept the team's decision or ask to discuss it. Goes ONLY through client_respond(). */
export async function respondToDecisionAction(input: {
  projectId: string;
  requestId: string;
  action: "accept" | "discuss";
}): Promise<ClientActionResult> {
  const auth = await requireClient();
  if (!auth) return { ok: false, message: "Please sign in again." };

  const parsed = respondSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Something went wrong." };

  const { error } = await auth.supabase.rpc("client_respond", {
    p_request: parsed.data.requestId,
    p_action: parsed.data.action,
  });

  if (error) {
    return {
      ok: false,
      message: "We couldn't save your answer. The request may have changed, please reload the page.",
    };
  }

  revalidateRequestPaths(parsed.data.projectId, parsed.data.requestId);
  revalidatePath(`/project/${parsed.data.projectId}/change-log`);
  return { ok: true };
}
