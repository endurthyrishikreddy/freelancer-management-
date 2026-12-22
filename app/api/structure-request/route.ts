import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { generateJson } from "@/lib/ai";
import { buildStructureUserPrompt, STRUCTURE_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { StructuredRequestSchema, type StructuredRequest } from "@/lib/ai/schemas";

const bodySchema = z.object({ requestId: z.string().uuid() });

function fallbackStructure(text: string): StructuredRequest {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim())?.trim() ?? "";
  const title =
    firstLine.length > 60 ? `${firstLine.slice(0, 57).trimEnd()}...` : firstLine;
  return {
    title: title || "New change request",
    summary: text,
    what: text,
    why: null,
    questions: [],
    possible_duplicate_of: null,
  };
}

function clean(s: StructuredRequest): StructuredRequest {
  const title = s.title.trim();
  return {
    title: title.length > 80 ? `${title.slice(0, 77).trimEnd()}...` : title,
    summary: s.summary.trim(),
    what: s.what.trim(),
    why: s.why?.trim() || null,
    questions: s.questions.map((q) => q.trim()).filter(Boolean).slice(0, 3),
    possible_duplicate_of: s.possible_duplicate_of?.trim() || null,
  };
}

export async function POST(request: NextRequest) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  const { data: changeRequest } = await supabase
    .from("change_requests")
    .select("id, project_id, status, created_by, original_text, transcript")
    .eq("id", parsed.data.requestId)
    .maybeSingle();

  if (!changeRequest || changeRequest.created_by !== user.id) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }
  if (changeRequest.status !== "draft") {
    return NextResponse.json(
      { error: "This request has already been sent." },
      { status: 409 },
    );
  }

  const clientText = [changeRequest.original_text, changeRequest.transcript]
    .filter((t): t is string => Boolean(t?.trim()))
    .join("\n\n");

  const [{ data: project }, { data: milestones }, { data: existing }] =
    await Promise.all([
      supabase
        .from("projects")
        .select("name")
        .eq("id", changeRequest.project_id)
        .maybeSingle(),
      supabase
        .from("milestones")
        .select("title, status")
        .eq("project_id", changeRequest.project_id)
        .order("sort_order"),
      supabase
        .from("change_requests")
        .select("title")
        .eq("project_id", changeRequest.project_id)
        .neq("id", changeRequest.id)
        .not("title", "is", null)
        .not("status", "in", "(draft,withdrawn)")
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

  let structured: StructuredRequest;
  let usedAi = true;

  if (!clientText) {
    structured = {
      ...fallbackStructure(""),
      questions: ["What would you like to change? A sentence or two is enough."],
    };
    usedAi = false;
  } else {
    try {
      structured = clean(
        await generateJson(
          STRUCTURE_SYSTEM_PROMPT,
          buildStructureUserPrompt({
            projectName: project?.name ?? "Project",
            milestones: milestones ?? [],
            existingTitles: (existing ?? [])
              .map((r) => r.title)
              .filter((t): t is string => Boolean(t)),
            clientText,
          }),
          StructuredRequestSchema,
        ),
      );
    } catch (error) {
      console.error(
        "Structuring failed:",
        error instanceof Error ? error.name : "unknown",
      );
      structured = fallbackStructure(clientText);
      usedAi = false;
    }
  }

  await supabase
    .from("change_requests")
    .update({
      title: structured.title,
      ai_summary: structured.summary,
      ai_what: structured.what,
      ai_why: structured.why,
      ai_questions: structured.questions,
    })
    .eq("id", changeRequest.id)
    .eq("status", "draft");

  return NextResponse.json({ structured, usedAi });
}
