// Database-level checks for migration 0003 (meeting requests): RLS, guard trigger and client RPCs.
// Uses real user JWTs (admin magic link -> verify; no email is sent) and cleans up after itself.
//
// Usage: node scripts/verify-meetings-db.mjs .env.local <clientEmail> <teamEmail>
import { readFileSync } from "node:fs";

const [envPath = ".env.local", clientEmail, teamEmail] = process.argv.slice(2);
if (!clientEmail || !teamEmail) {
  console.error("Usage: node scripts/verify-meetings-db.mjs .env.local <clientEmail> <teamEmail>");
  process.exit(2);
}

const env = {};
for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (m) env[m[1]] = m[2].replace(/\s+#.*$/, "").trim().replace(/^["']|["']$/g, "");
}
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;

const svc = { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" };

async function tokenFor(email) {
  const gen = await fetch(`${URL_}/auth/v1/admin/generate_link`, {
    method: "POST", headers: svc, body: JSON.stringify({ type: "magiclink", email }),
  }).then((r) => r.json());
  const hash = gen.hashed_token ?? gen.properties?.hashed_token;
  const session = await fetch(`${URL_}/auth/v1/verify`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "magiclink", token_hash: hash }),
  }).then((r) => r.json());
  if (!session.access_token) throw new Error(`Could not sign in ${email}`);
  return { token: session.access_token, id: session.user.id };
}

function api(token) {
  const headers = { apikey: ANON, Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  return async (method, path, body, prefer = "return=representation") => {
    const res = await fetch(`${URL_}/rest/v1/${path}`, {
      method, headers: { ...headers, Prefer: prefer }, body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = text; }
    return { status: res.status, json };
  };
}

let failures = 0;
function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  -> ${detail}`}`);
  if (!ok) failures++;
}
const errText = (r) => JSON.stringify(r.json ?? "").toLowerCase();

const client = await tokenFor(clientEmail);
const team = await tokenFor(teamEmail);
const asClient = api(client.token);
const asTeam = api(team.token);
const asService = api(SERVICE);

const projects = await asClient("GET", `projects?select=id&client_id=eq.${client.id}&limit=1`);
const projectId = projects.json?.[0]?.id;
if (!projectId) {
  console.error("The client has no project. Create one from the team dashboard first.");
  process.exit(2);
}

let meetingId = null;
try {
  // 1. Client insert: team-only fields are stripped, respond_by set for urgent.
  const ins = await asClient("POST", "meeting_requests", {
    project_id: projectId, created_by: client.id, topic: "DB check: talk about login",
    urgent: true, status: "requested", meeting_link: "https://evil.example",
  });
  meetingId = ins.json?.[0]?.id;
  const row = ins.json?.[0];
  check("client can request a meeting", ins.status === 201 && Boolean(meetingId), errText(ins));
  check("client cannot set meeting_link on insert", row?.meeting_link === null, row?.meeting_link);
  check("urgent meeting gets respond_by", Boolean(row?.respond_by));

  const badStatus = await asClient("POST", "meeting_requests", {
    project_id: projectId, created_by: client.id, topic: "DB check: sneaky", status: "confirmed",
  });
  const sneakyId = badStatus.json?.[0]?.id;
  check("client insert is forced to status requested", !sneakyId || badStatus.json?.[0]?.status === "requested");
  if (sneakyId) await asService("DELETE", `meeting_requests?id=eq.${sneakyId}`);

  // 2. Client cannot update directly.
  const upd = await asClient("PATCH", `meeting_requests?id=eq.${meetingId}`, { status: "done" });
  check("client cannot update a meeting directly", Array.isArray(upd.json) && upd.json.length === 0, errText(upd));

  // 3. Client cannot add slots.
  const slotIns = await asClient("POST", "meeting_slots", {
    meeting_id: meetingId, start_at: new Date(Date.now() + 86400e3).toISOString(),
  });
  check("client cannot offer slots", slotIns.status >= 400, `status ${slotIns.status}`);

  // 4. Team offers a past and a future slot.
  const past = new Date(Date.now() - 3600e3).toISOString();
  const future = new Date(Date.now() + 2 * 86400e3).toISOString();
  const slots = await asTeam("POST", "meeting_slots", [
    { meeting_id: meetingId, start_at: past, duration_minutes: 30 },
    { meeting_id: meetingId, start_at: future, duration_minutes: 30 },
  ]);
  const pastSlot = slots.json?.find((s) => s.start_at.startsWith(past.slice(0, 16)))?.id
    ?? slots.json?.[0]?.id;
  const futureSlot = slots.json?.find((s) => s.id !== pastSlot)?.id;
  const offer = await asTeam("PATCH", `meeting_requests?id=eq.${meetingId}`, {
    status: "times_offered", meeting_link: "https://meet.example/abc",
  });
  check("team can offer times", slots.status === 201 && offer.json?.[0]?.status === "times_offered", errText(offer));

  const rpc = (fn, args) => asClient("POST", `rpc/${fn}`, args);

  // 5-8. Picking.
  const pickPast = await rpc("client_pick_meeting_slot", { p_meeting: meetingId, p_slot: pastSlot });
  check("client cannot pick a past slot", errText(pickPast).includes("already passed"), errText(pickPast));
  const pickRandom = await rpc("client_pick_meeting_slot", {
    p_meeting: meetingId, p_slot: "00000000-0000-0000-0000-000000000000",
  });
  check("client cannot pick a slot from elsewhere", errText(pickRandom).includes("times changed"), errText(pickRandom));
  const pick = await rpc("client_pick_meeting_slot", { p_meeting: meetingId, p_slot: futureSlot });
  const afterPick = await asClient("GET", `meeting_requests?id=eq.${meetingId}&select=status,confirmed_slot_id`);
  check("client can pick an offered time", pick.status < 300 && afterPick.json?.[0]?.status === "confirmed", errText(pick));
  const pickAgain = await rpc("client_pick_meeting_slot", { p_meeting: meetingId, p_slot: futureSlot });
  check("second pick is rejected", errText(pickAgain).includes("already confirmed"), errText(pickAgain));

  // 9-10. Reschedule.
  const noNote = await rpc("client_meeting_action", { p_meeting: meetingId, p_action: "reschedule", p_note: "  " });
  check("reschedule needs a note", errText(noNote).includes("note"), errText(noNote));
  const resched = await rpc("client_meeting_action", {
    p_meeting: meetingId, p_action: "reschedule", p_note: "Something came up",
  });
  const afterResched = await asClient("GET", `meeting_requests?id=eq.${meetingId}&select=status,confirmed_slot_id,client_note`);
  const slotsLeft = await asClient("GET", `meeting_slots?meeting_id=eq.${meetingId}&select=id`);
  check(
    "client can ask to reschedule",
    resched.status < 300 && afterResched.json?.[0]?.status === "requested" &&
      afterResched.json?.[0]?.confirmed_slot_id === null && slotsLeft.json?.length === 0,
    errText(resched),
  );

  // 11. Cancel.
  const cancel = await rpc("client_meeting_action", { p_meeting: meetingId, p_action: "cancel", p_note: "Not needed" });
  const afterCancel = await asClient("GET", `meeting_requests?id=eq.${meetingId}&select=status,cancelled_by`);
  check(
    "client can cancel",
    cancel.status < 300 && afterCancel.json?.[0]?.status === "cancelled" && afterCancel.json?.[0]?.cancelled_by === client.id,
    errText(cancel),
  );

  // Team can read; the client of a different project could not (covered by can_access_project).
  const teamRead = await asTeam("GET", `meeting_requests?id=eq.${meetingId}&select=id`);
  check("team can read the meeting", teamRead.json?.length === 1);
} finally {
  if (meetingId) await asService("DELETE", `meeting_requests?id=eq.${meetingId}`);
}

console.log(failures === 0 ? "\nAll meeting DB checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
