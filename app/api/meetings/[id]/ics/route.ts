import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { buildIcs } from "@/lib/meetings";

/** "Add to calendar": an .ics file for a confirmed meeting the caller can read (RLS applies). */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return new NextResponse("Not found", { status: 404 });
  }

  const { supabase, user } = await getSessionUser();
  if (!user) return new NextResponse("Please sign in again.", { status: 401 });

  const { data: meeting } = await supabase
    .from("meeting_requests")
    .select(
      "id, topic, status, meeting_link, projects(name), slot:meeting_slots!meeting_requests_confirmed_slot_id_fkey(start_at, duration_minutes)",
    )
    .eq("id", id)
    .maybeSingle();

  const slot = meeting?.slot;
  if (!meeting || !slot || (meeting.status !== "confirmed" && meeting.status !== "done")) {
    return new NextResponse("Not found", { status: 404 });
  }

  const projectName = meeting.projects?.name ?? "your project";
  const ics = buildIcs({
    uid: meeting.id,
    title: `Meeting: ${meeting.topic.slice(0, 80)}`,
    description: `${projectName}\n\n${meeting.topic}${meeting.meeting_link ? `\n\nJoin: ${meeting.meeting_link}` : ""}`,
    startIso: slot.start_at,
    durationMinutes: slot.duration_minutes,
    location: meeting.meeting_link,
    now: new Date(),
  });

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="meeting.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
