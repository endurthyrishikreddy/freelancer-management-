import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AiUnavailableError, transcribeAudio } from "@/lib/ai";

const bodySchema = z.object({ requestId: z.string().uuid() });

const MIME_BY_EXT: Record<string, string> = {
  webm: "audio/webm",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  ogg: "audio/ogg",
  mp3: "audio/mpeg",
  wav: "audio/wav",
};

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

  // RLS: only returns the row if this user may read it.
  const { data: changeRequest } = await supabase
    .from("change_requests")
    .select("id, voice_path, status")
    .eq("id", parsed.data.requestId)
    .maybeSingle();

  if (!changeRequest?.voice_path) {
    return NextResponse.json({ error: "No voice note found." }, { status: 404 });
  }

  const { data: file, error: downloadError } = await supabase.storage
    .from("voice-notes")
    .download(changeRequest.voice_path);

  if (downloadError || !file) {
    return NextResponse.json(
      { error: "We couldn't open your recording." },
      { status: 500 },
    );
  }

  const ext = changeRequest.voice_path.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = file.type || MIME_BY_EXT[ext] || "audio/webm";

  try {
    const transcript = await transcribeAudio(await file.arrayBuffer(), mimeType);

    await supabase
      .from("change_requests")
      .update({ transcript })
      .eq("id", changeRequest.id);

    return NextResponse.json({ transcript });
  } catch (error) {
    console.error(
      "Transcription failed:",
      error instanceof AiUnavailableError ? error.message : "provider error",
    );
    return NextResponse.json(
      {
        error:
          "We couldn't turn your recording into text. Your team can still listen to it.",
      },
      { status: 502 },
    );
  }
}
