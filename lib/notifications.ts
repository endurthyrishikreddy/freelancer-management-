import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Email notifications through Resend's HTTP API. If RESEND_API_KEY or EMAIL_FROM is
 * missing, notifications are skipped quietly so the app keeps working locally.
 * All functions here are fire-and-forget: they never throw.
 */

function env(name: string): string {
  return (process.env[name] ?? "").split("#")[0].trim();
}

function appUrl(path: string): string {
  const base = env("NEXT_PUBLIC_APP_URL") || "http://localhost:3000";
  return `${base.replace(/\/$/, "")}${path}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function sendEmail(to: string[], subject: string, lines: string[], link: string) {
  const apiKey = env("RESEND_API_KEY");
  const from = env("EMAIL_FROM");
  if (!apiKey || !from || to.length === 0) return;

  const html = `
    <div style="font-family: system-ui, sans-serif; font-size: 16px; line-height: 1.5; color: #111;">
      ${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}
      <p><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 18px;background:#111;color:#fff;border-radius:8px;text-decoration:none;">Open it</a></p>
      <p style="color:#666;font-size:13px;">Client Change Hub</p>
    </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to, subject, html, text: `${lines.join("\n\n")}\n\n${link}` }),
    });
    if (!res.ok) {
      console.error("Email send failed with status", res.status);
    }
  } catch {
    console.error("Email send failed (network)");
  }
}

async function emailsForUsers(userIds: string[]): Promise<string[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const results = await Promise.all(
    userIds.map((id) => admin.auth.admin.getUserById(id)),
  );
  return results
    .map((r) => r.data.user?.email)
    .filter((e): e is string => Boolean(e));
}

async function teamUserIds(): Promise<string[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  const { data } = await admin.from("profiles").select("id").eq("role", "team");
  return (data ?? []).map((p) => p.id);
}

export async function notifyTeamNewRequest(input: {
  requestId: string;
  title: string;
  projectName: string;
}) {
  try {
    const to = await emailsForUsers(await teamUserIds());
    await sendEmail(
      to,
      `New change request: ${input.title}`,
      [
        `There is a new change request on ${input.projectName}:`,
        `"${input.title}"`,
        "Open it to review and decide.",
      ],
      appUrl(`/dashboard/requests/${input.requestId}`),
    );
  } catch {
    console.error("notifyTeamNewRequest failed");
  }
}

export async function notifyClientDecision(input: {
  clientId: string;
  projectId: string;
  requestId: string;
  title: string;
}) {
  try {
    const to = await emailsForUsers([input.clientId]);
    await sendEmail(
      to,
      `Decision ready: ${input.title}`,
      [
        "Good news, your team has answered your change request:",
        `"${input.title}"`,
        "Open it to read the answer, then tap Accept or Let's discuss.",
      ],
      appUrl(`/project/${input.projectId}/requests/${input.requestId}`),
    );
  } catch {
    console.error("notifyClientDecision failed");
  }
}

export async function notifyNewComment(input: {
  authorIsTeam: boolean;
  clientId: string;
  projectId: string;
  requestId: string;
  title: string;
}) {
  try {
    if (input.authorIsTeam) {
      const to = await emailsForUsers([input.clientId]);
      await sendEmail(
        to,
        `New reply from your team: ${input.title}`,
        [`Your team replied about "${input.title}".`],
        appUrl(`/project/${input.projectId}/requests/${input.requestId}`),
      );
    } else {
      const to = await emailsForUsers(await teamUserIds());
      await sendEmail(
        to,
        `Client replied: ${input.title}`,
        [`The client left a new comment on "${input.title}".`],
        appUrl(`/dashboard/requests/${input.requestId}`),
      );
    }
  } catch {
    console.error("notifyNewComment failed");
  }
}

// ---------- Meetings ----------

type MeetingRef = { meetingId: string; projectId: string; topic: string };

async function emailTeamAboutMeeting(meetingId: string, subject: string, lines: string[]) {
  const to = await emailsForUsers(await teamUserIds());
  await sendEmail(to, subject, lines, appUrl(`/dashboard/meetings/${meetingId}`));
}

async function emailClientAboutMeeting(
  clientId: string,
  ref: MeetingRef,
  subject: string,
  lines: string[],
) {
  const to = await emailsForUsers([clientId]);
  await sendEmail(to, subject, lines, appUrl(`/project/${ref.projectId}/meetings/${ref.meetingId}`));
}

export async function notifyTeamMeetingRequested(input: MeetingRef & {
  projectName: string;
  urgent: boolean;
}) {
  try {
    await emailTeamAboutMeeting(
      input.meetingId,
      `${input.urgent ? "URGENT: " : ""}Meeting request on ${input.projectName}`,
      [
        `The client on ${input.projectName} would like to meet${input.urgent ? " urgently" : ""}:`,
        `"${input.topic}"`,
        input.urgent
          ? "They were promised times within 24 hours. Open it to offer up to 3 times."
          : "Open it to offer up to 3 times.",
      ],
    );
  } catch {
    console.error("notifyTeamMeetingRequested failed");
  }
}

export async function notifyTeamMeetingConfirmed(input: MeetingRef) {
  try {
    await emailTeamAboutMeeting(input.meetingId, `Meeting confirmed: ${input.topic}`, [
      `The client picked a time for "${input.topic}".`,
      "Open it to see the time and add it to your calendar.",
    ]);
  } catch {
    console.error("notifyTeamMeetingConfirmed failed");
  }
}

export async function notifyTeamMeetingChanged(input: MeetingRef & {
  action: "none_work" | "reschedule" | "cancel";
  note: string;
}) {
  const what = {
    none_work: "None of the offered times work for the client",
    reschedule: "The client asked to reschedule",
    cancel: "The client cancelled the meeting",
  }[input.action];
  try {
    await emailTeamAboutMeeting(input.meetingId, `${what}: ${input.topic}`, [
      `${what} "${input.topic}".`,
      `Their note: "${input.note}"`,
      input.action === "cancel" ? "No action needed." : "Open it to offer new times.",
    ]);
  } catch {
    console.error("notifyTeamMeetingChanged failed");
  }
}

export async function notifyClientTimesOffered(input: MeetingRef & { clientId: string }) {
  try {
    await emailClientAboutMeeting(input.clientId, input, `Pick a meeting time: ${input.topic}`, [
      `Your team offered some times to talk about "${input.topic}".`,
      "Open it and pick the one that suits you best.",
    ]);
  } catch {
    console.error("notifyClientTimesOffered failed");
  }
}

export async function notifyClientMeetingCancelled(input: MeetingRef & {
  clientId: string;
  reason: string;
}) {
  try {
    await emailClientAboutMeeting(input.clientId, input, `Meeting cancelled: ${input.topic}`, [
      `Your team cancelled the meeting about "${input.topic}".`,
      `Reason: "${input.reason}"`,
    ]);
  } catch {
    console.error("notifyClientMeetingCancelled failed");
  }
}

export async function notifyClientMeetingNotes(input: MeetingRef & { clientId: string }) {
  try {
    await emailClientAboutMeeting(input.clientId, input, `Meeting notes: ${input.topic}`, [
      `Your team wrote down what was agreed in the meeting about "${input.topic}".`,
      "Open it to read the summary.",
    ]);
  } catch {
    console.error("notifyClientMeetingNotes failed");
  }
}
