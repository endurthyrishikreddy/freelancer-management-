# Meeting Requests Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a client ask for a meeting (optionally urgent). The team offers 1–3 times
and a join link, the client picks one, and the team records what was agreed.

**Architecture:**
- Two new tables, `meeting_requests` and `meeting_slots`, protected by RLS.
- Clients change state only through two `security definer` RPCs, mirroring `client_respond`.
- Pure logic lives in `lib/meetings.ts`, covering labels, validation, ordering and ICS
  building, and is unit-tested with `node --test`.
- Server actions and pages follow the existing change-request patterns.
- Realtime on `meeting_requests` drives `router.refresh()`.

**Tech Stack:** Next.js 16 (App Router, Cache Components), Supabase (Postgres, RLS,
Realtime), zod v4, Tailwind v4 (studio-ledger tokens), Node 25 built-in test runner (type
stripping).

Spec: `docs/superpowers/specs/2026-12-22-meeting-requests-design.md`

**Deviation from spec (deliberate):**
- Only `meeting_requests` is added to the realtime publication. Every slot change is
  followed by a status update on the parent row in the same action, so listening to the
  parent is enough.
- When the client sends a meeting back ("none of these work" or "reschedule") on an urgent
  meeting, `respond_by` resets to now + 24h.

---

## File map

| File | Responsibility |
|---|---|
| `supabase/migrations/0003_meetings.sql` (new) | enum, tables, guard trigger, RLS, RPCs, realtime |
| `lib/supabase/types.ts` (modify) | add tables, enum, functions to `Database` |
| `lib/meetings.ts` (new) | pure: labels, zod schemas, `validateOfferSlots`, `groupMeetingsForTeam`, `pickHighlightMeeting`, `isOverdue`, `buildIcs`, `rpcErrorMessage` |
| `tests/meetings.test.mjs` (new) | unit tests for `lib/meetings.ts` |
| `scripts/verify-meetings-db.mjs` (new) | DB-level RLS/RPC checks against Supabase with real user tokens |
| `lib/notifications.ts` (modify) | 7 meeting notifications |
| `app/(client)/project/[id]/meetings/actions.ts` (new) | client server actions |
| `app/(team)/dashboard/meetings/actions.ts` (new) | team server actions |
| `app/api/meetings/[id]/ics/route.ts` (new) | calendar file |
| `hooks/useRealtimeTable.ts` (modify) | allow `meeting_requests` |
| `components/meetings/LocalTime.tsx` (new) | viewer-local time formatting (client) |
| `components/meetings/MeetingStatusBadge.tsx` (new) | status chip + urgent chip |
| `components/meetings/MeetingsLiveRefresher.tsx` (new) | realtime → refresh + toast |
| `components/meetings/MeetingRequestForm.tsx` (new) | client "Ask for a meeting" form |
| `components/meetings/ClientMeetingPanel.tsx` (new) | client detail actions (pick / none work / reschedule / cancel) |
| `components/meetings/MeetingSummaryCard.tsx` (new) | client home card |
| `components/meetings/TeamMeetingBoard.tsx` (new) | dashboard 4-column board |
| `components/meetings/OfferTimesForm.tsx` (new) | team offer 1–3 times + link |
| `components/meetings/TeamMeetingControls.tsx` (new) | edit link, mark done, cancel |
| `app/(client)/project/[id]/meetings/{page,loading}.tsx`, `new/{page,loading}.tsx`, `[meetingId]/{page,loading}.tsx` (new) | client pages |
| `app/(team)/dashboard/meetings/[meetingId]/{page,loading}.tsx` (new) | team detail page |
| `app/(client)/project/[id]/page.tsx`, `app/(team)/dashboard/page.tsx` (modify) | entry points |
| `package.json` (modify) | `"test": "node --test tests/"` |
| `docs/DATABASE.md`, `docs/PRD.md`, `README.md` (modify) | docs |

---

### Task 1: Pure logic + unit tests (TDD)

**Files:** Create `tests/meetings.test.mjs` and `lib/meetings.ts`. Modify `package.json`.

- [ ] **Step 1: Add test script** — in `package.json` scripts: `"test": "node --test tests/"`.

- [ ] **Step 2: Write failing tests** — `tests/meetings.test.mjs`:

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validateOfferSlots, groupMeetingsForTeam, pickHighlightMeeting,
  isOverdue, buildIcs, rpcErrorMessage,
} from "../lib/meetings.ts";

const NOW = new Date("2027-01-10T10:00:00Z");
const m = (o) => ({ id: o.id ?? "m", status: "requested", urgent: false, respond_by: null,
  created_at: "2027-01-09T10:00:00Z", confirmed_start: null, ...o });

test("validateOfferSlots: accepts 1–3 future slots, sorted", () => {
  const r = validateOfferSlots([
    { startIso: "2027-01-12T09:00:00Z", durationMinutes: 30 },
    { startIso: "2027-01-11T09:00:00Z", durationMinutes: 45 },
  ], NOW);
  assert.equal(r.ok, true);
  assert.deepEqual(r.slots.map((s) => s.startIso), ["2027-01-11T09:00:00.000Z", "2027-01-12T09:00:00.000Z"]);
});
test("validateOfferSlots: rejects past, duplicate, empty, >3, bad duration", () => {
  assert.equal(validateOfferSlots([], NOW).ok, false);
  assert.equal(validateOfferSlots([{ startIso: "2027-01-09T09:00:00Z", durationMinutes: 30 }], NOW).ok, false);
  const same = { startIso: "2027-01-11T09:00:00Z", durationMinutes: 30 };
  assert.equal(validateOfferSlots([same, same], NOW).ok, false);
  assert.equal(validateOfferSlots([1, 2, 3, 4].map((d) => ({ startIso: `2027-01-1${d}T09:00:00Z`, durationMinutes: 30 })), NOW).ok, false);
  assert.equal(validateOfferSlots([{ startIso: "2027-01-11T09:00:00Z", durationMinutes: 20 }], NOW).ok, false);
});
test("isOverdue: only urgent requested meetings past respond_by", () => {
  assert.equal(isOverdue(m({ urgent: true, respond_by: "2027-01-10T09:00:00Z" }), NOW), true);
  assert.equal(isOverdue(m({ urgent: true, respond_by: "2027-01-10T11:00:00Z" }), NOW), false);
  assert.equal(isOverdue(m({ urgent: true, status: "times_offered", respond_by: "2027-01-10T09:00:00Z" }), NOW), false);
});
test("groupMeetingsForTeam: columns, urgent first, past split", () => {
  const g = groupMeetingsForTeam([
    m({ id: "a" }), m({ id: "b", urgent: true, respond_by: "2027-01-11T00:00:00Z" }),
    m({ id: "c", status: "times_offered" }),
    m({ id: "d", status: "confirmed", confirmed_start: "2027-01-12T09:00:00Z" }),
    m({ id: "e", status: "confirmed", confirmed_start: "2027-01-09T09:00:00Z" }),
    m({ id: "f", status: "done" }), m({ id: "g", status: "cancelled" }),
  ], NOW);
  assert.deepEqual(g.needsTimes.map((x) => x.id), ["b", "a"]);
  assert.deepEqual(g.waitingForClient.map((x) => x.id), ["c"]);
  assert.deepEqual(g.upcoming.map((x) => x.id), ["e", "d"]); // e is past start but not yet marked done → stays, soonest first
  assert.deepEqual(g.past.map((x) => x.id).sort(), ["f", "g"]);
});
test("pickHighlightMeeting: confirmed future > times_offered > requested", () => {
  const list = [m({ id: "r" }), m({ id: "t", status: "times_offered" }),
    m({ id: "c", status: "confirmed", confirmed_start: "2027-01-12T09:00:00Z" })];
  assert.equal(pickHighlightMeeting(list, NOW)?.id, "c");
  assert.equal(pickHighlightMeeting(list.slice(0, 2), NOW)?.id, "t");
  assert.equal(pickHighlightMeeting([m({ id: "x", status: "done" })], NOW), null);
});
test("buildIcs: valid VEVENT with escaped text and CRLF", () => {
  const ics = buildIcs({ uid: "abc", title: "Talk; about, login\nflow", description: "Line", startIso: "2027-01-12T09:00:00Z", durationMinutes: 45, location: "https://meet.example/x", now: NOW });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20270112T090000Z\r\n/);
  assert.match(ics, /DTEND:20270112T094500Z\r\n/);
  assert.match(ics, /SUMMARY:Talk\\; about\\, login\\nflow\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
});
test("rpcErrorMessage: maps known database errors to plain words", () => {
  assert.match(rpcErrorMessage("Those times changed"), /times changed/i);
  assert.match(rpcErrorMessage("Meeting already confirmed"), /already confirmed/i);
  assert.match(rpcErrorMessage("weird"), /try again/i);
});
```

- [ ] **Step 3: Run** `npm test` → FAIL (`lib/meetings.ts` not found).
- [ ] **Step 4: Implement `lib/meetings.ts`.** Use only erasable TS syntax (no enums or
  namespaces) and import only `zod`. Exports:
  - `MeetingStatus` and `TimePreference` types.
  - `MEETING_STATUS_LABELS` (client), `TEAM_MEETING_STATUS_LABELS` and
    `TIME_PREFERENCE_LABELS`.
  - `DURATION_OPTIONS = [15, 30, 45, 60]`.
  - The zod schemas `requestMeetingSchema`, `offerTimesInputSchema`, `noteSchema` and
    `outcomeSchema`.
  - The functions `validateOfferSlots`, `isOverdue`, `groupMeetingsForTeam`,
    `pickHighlightMeeting`, `buildIcs` and `rpcErrorMessage`, with exactly the behaviour the
    tests above pin down.
- [ ] **Step 5: Run** `npm test` → PASS. **Commit** `feat(meetings): pure logic + tests`.

### Task 2: Database migration + types

**Files:** Create `supabase/migrations/0003_meetings.sql`. Modify `lib/supabase/types.ts`.

- [ ] **Step 1: Write the migration** exactly as the SQL below.

```sql
-- See spec §3. Enum, tables, guard trigger, RLS, client RPCs, realtime.
create type meeting_status as enum ('requested','times_offered','confirmed','done','cancelled');

create table meeting_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  created_by uuid not null references profiles(id),
  topic text not null check (char_length(btrim(topic)) between 1 and 1000),
  urgent boolean not null default false,
  time_preference text not null default 'any' check (time_preference in ('morning','afternoon','any')),
  change_request_id uuid references change_requests(id) on delete set null,
  status meeting_status not null default 'requested',
  respond_by timestamptz,
  client_note text check (client_note is null or char_length(client_note) <= 1000),
  meeting_link text check (meeting_link is null or char_length(meeting_link) <= 500),
  confirmed_slot_id uuid,
  outcome_notes text check (outcome_notes is null or char_length(outcome_notes) <= 4000),
  cancelled_by uuid references profiles(id),
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on meeting_requests(project_id, status);

create table meeting_slots (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meeting_requests(id) on delete cascade,
  start_at timestamptz not null,
  duration_minutes int not null default 30 check (duration_minutes between 15 and 240),
  created_at timestamptz not null default now()
);
create index on meeting_slots(meeting_id, start_at);

alter table meeting_requests add constraint meeting_requests_confirmed_slot_id_fkey
  foreign key (confirmed_slot_id) references meeting_slots(id) on delete set null;

create trigger trg_meeting_updated before update on meeting_requests
  for each row execute function touch_updated_at();

create or replace function can_access_meeting(mid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from meeting_requests m where m.id = mid and can_access_project(m.project_id));
$$;

-- Clients may only set topic / urgent / time_preference / change_request_id on insert.
create or replace function guard_meeting_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_team() then
    new.status := 'requested';
    new.meeting_link := null;
    new.confirmed_slot_id := null;
    new.outcome_notes := null;
    new.cancelled_by := null;
    new.cancel_reason := null;
    new.client_note := null;
  end if;
  new.respond_by := case when new.urgent then now() + interval '24 hours' else null end;
  if new.change_request_id is not null and not exists (
    select 1 from change_requests r
    where r.id = new.change_request_id and r.project_id = new.project_id
  ) then
    raise exception 'Linked request belongs to another project';
  end if;
  return new;
end $$;
create trigger trg_meeting_guard_insert before insert on meeting_requests
  for each row execute function guard_meeting_insert();

alter table meeting_requests enable row level security;
alter table meeting_slots enable row level security;

create policy "read meetings" on meeting_requests for select using (can_access_project(project_id));
create policy "client requests meeting" on meeting_requests for insert with check (
  is_project_client(project_id) and created_by = auth.uid() and status = 'requested'
);
-- No client update/delete policy: client changes go through the functions below.
create policy "team manages meetings" on meeting_requests for all using (is_team()) with check (is_team());

create policy "read meeting slots" on meeting_slots for select using (can_access_meeting(meeting_id));
create policy "team manages slots" on meeting_slots for all using (is_team()) with check (is_team());

create or replace function client_pick_meeting_slot(p_meeting uuid, p_slot uuid)
returns void language plpgsql security definer set search_path = public as $$
declare m meeting_requests%rowtype;
begin
  select * into m from meeting_requests where id = p_meeting for update;
  if not found then raise exception 'Meeting not found'; end if;
  if not is_project_client(m.project_id) then raise exception 'Not allowed'; end if;
  if m.status = 'confirmed' then raise exception 'Meeting already confirmed'; end if;
  if m.status <> 'times_offered' then raise exception 'Meeting is not waiting for your choice'; end if;
  if not exists (select 1 from meeting_slots s where s.id = p_slot and s.meeting_id = p_meeting) then
    raise exception 'Those times changed';
  end if;
  if exists (select 1 from meeting_slots s where s.id = p_slot and s.start_at <= now()) then
    raise exception 'That time has already passed';
  end if;
  update meeting_requests
     set status = 'confirmed', confirmed_slot_id = p_slot, client_note = null
   where id = p_meeting;
end $$;
grant execute on function client_pick_meeting_slot(uuid, uuid) to authenticated;

create or replace function client_meeting_action(p_meeting uuid, p_action text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  m meeting_requests%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into m from meeting_requests where id = p_meeting for update;
  if not found then raise exception 'Meeting not found'; end if;
  if not is_project_client(m.project_id) then raise exception 'Not allowed'; end if;
  if v_note is null then raise exception 'Please add a short note'; end if;
  if char_length(v_note) > 1000 then raise exception 'Note is too long'; end if;

  if p_action = 'none_work' then
    if m.status <> 'times_offered' then raise exception 'Meeting is not waiting for your choice'; end if;
    delete from meeting_slots where meeting_id = p_meeting;
    update meeting_requests
       set status = 'requested', client_note = v_note,
           respond_by = case when m.urgent then now() + interval '24 hours' else null end
     where id = p_meeting;
  elsif p_action = 'reschedule' then
    if m.status <> 'confirmed' then raise exception 'Only confirmed meetings can be rescheduled'; end if;
    update meeting_requests
       set status = 'requested', client_note = v_note, confirmed_slot_id = null,
           respond_by = case when m.urgent then now() + interval '24 hours' else null end
     where id = p_meeting;
    delete from meeting_slots where meeting_id = p_meeting;
  elsif p_action = 'cancel' then
    if m.status not in ('requested','times_offered','confirmed') then
      raise exception 'This meeting can no longer be cancelled';
    end if;
    update meeting_requests
       set status = 'cancelled', cancelled_by = auth.uid(), cancel_reason = v_note
     where id = p_meeting;
  else
    raise exception 'Unknown action';
  end if;
end $$;
grant execute on function client_meeting_action(uuid, text, text) to authenticated;

alter publication supabase_realtime add table meeting_requests;
alter table meeting_requests replica identity full;
```

- [ ] **Step 2: Add types.** Add `meeting_requests` and `meeting_slots` (Row, Insert,
  Update, Relationships) to `lib/supabase/types.ts`, plus the enum `meeting_status` and
  the functions `can_access_meeting`, `client_pick_meeting_slot` and
  `client_meeting_action`, matching the SQL above.
- [ ] **Step 3:** `npm run typecheck` → PASS. **Commit** `feat(meetings): schema, RLS, client RPCs`.
- [ ] **Step 4 (user):** apply `0003_meetings.sql` in the Supabase SQL editor.

### Task 3: DB verification script

**Files:** Create `scripts/verify-meetings-db.mjs`.

- [ ] **Step 1:** Write the script. Usage:
  `node scripts/verify-meetings-db.mjs .env.local <clientEmail> <teamEmail>`.
  - Signs both users in through admin `generate_link` → `/auth/v1/verify`, giving real
    JWTs. No email is sent.
  - Finds the client's project.
  - Runs the checks below, printing `PASS`/`FAIL` for each.
  - Cleans up every row it created, using the service role.
  - Exits 1 on any failure.
- **Checks** (each is a PostgREST call made with that user's token):
  1. The client inserts a meeting with `meeting_link: "x"` and `status: "confirmed"`. The
     stored row has status `requested`, a null link, and `respond_by` set (urgent: true).
  2. The client `PATCH`es `status=done`. No row is updated.
  3. The client inserts into `meeting_slots`. This is rejected.
  4. The team inserts 2 slots (one in the past, one in the future) and sets
     `times_offered`. This succeeds.
  5. The client calls `client_pick_meeting_slot` with the past slot. The error contains
     "already passed".
  6. The client picks a random uuid. The error contains "times changed".
  7. The client picks the future slot. Status becomes `confirmed`.
  8. The client picks again. The error contains "already confirmed".
  9. The client calls `client_meeting_action` with `reschedule` and an empty note. The
     error contains "note".
  10. The client reschedules with a note. Status becomes `requested`, slots are deleted,
      and `confirmed_slot_id` is null.
  11. The client cancels with a reason. Status becomes `cancelled` and `cancelled_by` is
      the client.
- [ ] **Step 2:** Run it after the user applies the migration → all PASS.
  **Commit** `test(meetings): DB verification script`.

### Task 4: Server actions + notifications + ICS route

**Files:**
- Create `app/(client)/project/[id]/meetings/actions.ts`,
  `app/(team)/dashboard/meetings/actions.ts` and `app/api/meetings/[id]/ics/route.ts`.
- Modify `lib/notifications.ts`.

- [ ] **Client actions**, each returning `{ ok, message?, meetingId? }` and following the
  `requireClient()` pattern:
  - `requestMeetingAction`: zod `requestMeetingSchema`, then insert, then
    `after(notifyTeamMeetingRequested)`.
  - `pickMeetingSlotAction`: rpc `client_pick_meeting_slot`, mapping errors with
    `rpcErrorMessage`, then `after(notifyTeamMeetingConfirmed)`.
  - `meetingClientAction`: action is one of `none_work`, `reschedule` or `cancel`. Calls rpc
    `client_meeting_action`, then `after(notifyTeamMeetingChanged)`.
  - Each one revalidates `/project/{id}`, `/project/{id}/meetings`,
    `/project/{id}/meetings/{mid}` and `/dashboard`.
- [ ] **Team actions**, each using `requireTeam()`:
  - `offerMeetingTimesAction`:
    - Validates with `validateOfferSlots(slots, new Date())` and the link (1–500 chars).
    - Loads the meeting and checks its status is `requested`.
    - Deletes the old slots, inserts the new ones, then updates
      `status='times_offered', meeting_link` with `.eq('status','requested')`.
    - Then `after(notifyClientTimesOffered)`.
  - `updateMeetingLinkAction`: only when the status is `times_offered` or `confirmed`.
  - `completeMeetingAction`: only when the status is `confirmed` and the confirmed slot's
    `start_at` ≤ now. Sets `done` and `outcome_notes`, then
    `after(notifyClientMeetingNotes)`.
  - `cancelMeetingByTeamAction`: from `requested`, `times_offered` or `confirmed`. Sets
    `cancelled`, `cancelled_by` and `cancel_reason`, then
    `after(notifyClientMeetingCancelled)`.
- [ ] **Notifications:** add 7 functions using the existing `sendEmail`, `emailsForUsers`
  and `teamUserIds`. Team emails link to `/dashboard/meetings/{id}`; client emails link to
  `/project/{pid}/meetings/{id}`. The urgent subject starts with "URGENT: ".
- [ ] **ICS route:** `GET`:
  - Uses `getSessionUser()`, loads the meeting together with its confirmed slot under RLS.
  - Returns 404 unless the meeting is confirmed or done and has a slot.
  - Otherwise returns `buildIcs(...)` with the headers `Content-Type: text/calendar;
    charset=utf-8` and `Content-Disposition: attachment; filename="meeting.ics"`.
- [ ] `npm run typecheck && npm run lint` → PASS. **Commit**.

### Task 5: Shared meeting components

**Files:** Create `components/meetings/{LocalTime,MeetingStatusBadge,MeetingsLiveRefresher}.tsx`. Modify `hooks/useRealtimeTable.ts` (add `"meeting_requests"` to the table union).

- **`LocalTime`** (client), props `{ iso: string; withZone?: boolean; className? }`:
  - Uses `useSyncExternalStore(noopSubscribe, () => true, () => false)` to know whether it
    has hydrated.
  - On the server it renders `…`. On the client it renders
    `Intl.DateTimeFormat(undefined, { weekday:'short', day:'numeric', month:'short',
    hour:'numeric', minute:'2-digit', timeZoneName: withZone ? 'short' : undefined })`.
  - It's wrapped in a `<time dateTime={iso}>` element.
- **`MeetingStatusBadge`**: props `{ status, audience, urgent?, overdue? }`. The status
  chip uses the same chip and dot style as `RequestStatusBadge`:
  - `requested` is saffron, `times_offered` clay, `confirmed` tide, `done` moss and
    `cancelled` muted.
  - An `Urgent` chip in destructive colours is added when `urgent` is set; `overdue` adds
    "Overdue".
- **`MeetingsLiveRefresher`** (client), props `{ filter?: string; announce?: (row) =>
  string | null }`:
  - Subscribes to `meeting_requests`.
  - Debounces `router.refresh()` by 400 ms.
  - Calls `toast(announce(row))` when it returns text.
- [ ] typecheck/lint → PASS. **Commit**.

### Task 6: Client screens

**Files:**
- Create `components/meetings/{MeetingRequestForm,ClientMeetingPanel,MeetingSummaryCard}.tsx`.
- Create the pages `app/(client)/project/[id]/meetings/page.tsx`, `new/page.tsx` and
  `[meetingId]/page.tsx`, each with a `loading.tsx` that re-exports `PageLoading`.
- Modify `app/(client)/project/[id]/page.tsx`.

- **`MeetingRequestForm`** (client), props `{ projectId, requests: {id,title}[] }`:
  - The fields from spec §5.
  - The urgent toggle is a large switch-style checkbox labelled "It's urgent" with the help
    text "We'll send you times within 24 hours".
  - Submitting calls `requestMeetingAction` and then `router.push` to the detail page.
  - Pending state: "Sending…".
- **`ClientMeetingPanel`** (client), props
  `{ projectId, meeting: {id,status,urgent,respond_by,meeting_link}, slots: {id,start_at,duration_minutes}[], confirmedSlot? }`:
  - `requested`: a waiting message; urgent shows "We'll send times by <LocalTime respond_by>".
  - `times_offered`: slot cards with large "Pick this time" buttons, plus a "None of these
    work" toggle that opens a note box and a "Send" button.
  - `confirmed`:
    - A tide-coloured block showing the time and duration.
    - A "Join meeting" button if the link looks like a URL, otherwise the link shown as text.
    - An "Add to calendar" link to `/api/meetings/{id}/ics`. This is a normal link to a
      real route, not a data URL.
    - "Ask to reschedule" and "Cancel meeting", each opening a note box.
  - The component reports errors inline and calls `router.refresh()` after success.
- **Detail page:**
  - Loads the meeting, its slots and the linked request title in `Promise.all` under RLS;
    a missing meeting gives `notFound()`.
  - Shows a header with the eyebrow "Meeting", the topic as the title and the badges.
  - Shows a card for the client note or cancel reason, and the "What we agreed" card when
    the meeting is done.
  - Includes the panel and `MeetingsLiveRefresher` with `filter=id=eq.{mid}`, announcing
    "The team offered times", "Meeting notes added" and so on.
- **List page:** an "Ask for a meeting" button, then Upcoming (requested, times_offered,
  confirmed) and Past (done, cancelled). Each row is a link card showing the topic, the
  badge and the time or created date.
- **`MeetingSummaryCard`** (server):
  - Takes the `pickHighlightMeeting` result plus its confirmed start.
  - Renders on the project home between "Working on now" and "Your requests".
  - Includes an "Ask for a meeting" outline button and a "See all meetings" link.
  - The project home query gains meetings plus their confirmed slot via
    `meeting_slots!meeting_requests_confirmed_slot_id_fkey(start_at,duration_minutes)`.
- [ ] typecheck/lint/build → PASS. **Commit**.

### Task 7: Team screens

**Files:**
- Create `components/meetings/{TeamMeetingBoard,OfferTimesForm,TeamMeetingControls}.tsx`
  and `app/(team)/dashboard/meetings/[meetingId]/{page,loading}.tsx`.
- Modify `app/(team)/dashboard/page.tsx`.

- **`TeamMeetingBoard`** (server):
  - Takes meetings with `confirmed_start`, `projectNames` and `now`.
  - Uses `groupMeetingsForTeam` to build 4 columns styled like `TeamRequestInbox`.
  - Cards link to `/dashboard/meetings/{id}` and show the urgent or overdue badges.
- **Dashboard:**
  - A meetings query is added to its `Promise.all`.
  - A "Meetings" section goes above "Change requests".
  - A stat tile "Meetings needing times" is added; the grid becomes 5 tiles on `md`, or
    the "Active projects" tile is replaced if space is tight.
  - Includes `MeetingsLiveRefresher` announcing "New meeting request" and "URGENT meeting
    request".
- **`OfferTimesForm`** (client):
  - 1–3 rows, each a `datetime-local` input plus a duration select; there are add-row and
    remove-row buttons.
  - A join link input.
  - The client time zone name is shown ("Times are in your time zone: Asia/Kolkata").
  - Values are converted with `new Date(value).toISOString()` before calling
    `offerMeetingTimesAction`.
- **`TeamMeetingControls`** (client):
  - Edit link when the status is `times_offered` or `confirmed`.
  - "Mark as done" with a notes textarea, enabled only once the start has passed.
  - "Cancel meeting" with a reason, from `requested`, `times_offered` or `confirmed`.
- **Team detail page:**
  - A header with the topic and badges.
  - Shows the project and client, the preference, the linked request (a link to
    `/dashboard/requests/{id}`), the client note and the respond-by time.
  - Shows the current offered slots.
  - The offer form appears when the status is `requested`; the controls are always shown.
  - Includes the live refresher.
- [ ] typecheck/lint/build → PASS. **Commit**.

### Task 8: Docs + full verification

- [ ] `DATABASE.md`: add the new tables, functions and policies. `PRD.md`: update the "out
  of scope" line about calls. `README.md`: list migration 0003 in the setup steps.
- [ ] Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` → all pass.
- [ ] After the migration is applied:
  - Run `node scripts/verify-meetings-db.mjs` → all PASS.
  - Run the Playwright e2e through both accounts on a production build (scratchpad
    script): urgent request → team offers 2 times → client picks → team marks done →
    client sees notes. Take screenshots.
- [ ] **Commit** and push.
