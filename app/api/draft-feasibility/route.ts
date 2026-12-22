import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { AiUnavailableError, generateJson } from "@/lib/ai";
import { buildFeasibilityUserPrompt, FEASIBILITY_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { FeasibilityDraftSchema, readStringArray } from "@/lib/ai/schemas";

const bodySchema = z.object({ requestId: z.string().uuid() });

/** Team only: ask AI for a feasibility DRAFT and store it in team_notes. */
export async function POST(request: NextRequest) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { supabase, user, profile } = await getCurrentUserAndProfile();
  if (!user || profile?.role !== "team") {
    return NextResponse.json({ error: "Team members only." }, { status: 403 });
  }

  const { data: cr } = await supabase
    .from("change_requests")
    .select(
      "id, project_id, title, ai_summary, ai_what, ai_why, original_text, transcript, ai_questions, client_answers",
    )
    .eq("id", parsed.data.requestId)
    .maybeSingle();

  if (!cr) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }

  const [{ data: project }, { data: milestones }, { data: changes }] =
    await Promise.all([
      supabase
        .from("projects")
        .select("name, description")
        .eq("id", cr.project_id)
        .maybeSingle(),
      supabase
        .from("milestones")
        .select("title, status")
        .eq("project_id", cr.project_id)
        .order("sort_order"),
      supabase
        .from("change_log")
        .select("summary")
        .eq("project_id", cr.project_id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  const questions = readStringArray(cr.ai_questions);
  const answers = readStringArray(cr.client_answers);

  try {
    const draft = await generateJson(
      FEASIBILITY_SYSTEM_PROMPT,
      buildFeasibilityUserPrompt({
        projectName: project?.name ?? "Project",
        projectDescription: project?.description ?? null,
        milestones: milestones ?? [],
        recentChanges: (changes ?? []).map((c) => c.summary),
        request: {
          title: cr.title,
          summary: cr.ai_summary,
          what: cr.ai_what,
          why: cr.ai_why,
          originalText: cr.original_text,
          transcript: cr.transcript,
          questionsAndAnswers: questions.map((q, i) => ({
            question: q,
            answer: answers[i] ?? "",
          })),
        },
      }),
      FeasibilityDraftSchema,
    );

    const { error } = await supabase.from("team_notes").upsert(
      {
        request_id: cr.id,
        feasibility_draft: draft,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "request_id" },
    );

    if (error) {
      return NextResponse.json(
        { error: "Draft created but could not be saved." },
        { status: 500 },
      );
    }

    return NextResponse.json({ draft });
  } catch (error) {
    const reason =
      error instanceof AiUnavailableError
        ? error.message
        : "The AI provider returned an error.";
    return NextResponse.json(
      { error: `AI draft unavailable: ${reason}` },
      { status: 502 },
    );
  }
}
