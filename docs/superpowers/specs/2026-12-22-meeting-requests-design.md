# Meeting requests — design spec

Status: approved approach (A), ready for planning · 2026-12-22

## 1. Problem and goal

Most changes are handled in writing, without meetings. Sometimes, though, the client really
needs to talk to the team. Today that happens outside the app, by email back-and-forth to
find a time. The goal is to let the client ask for a meeting in the app and get a confirmed
time with a join link, with as little back-and-forth as possible. If it is urgent, they get
a fast, visible response.

This changes the PRD. "Weekly 20 minute call ... Not part of the app" becomes: meetings the
client asks for are part of the app, and any regular weekly call stays outside it.

### Success criteria
- The client can ask for a meeting in under 1 minute, with no technical words.
- When a meeting is marked urgent, the team is told at once, the request sits at the top
  of their inbox, and the client sees a promise of times within 24 hours.
- One pick from the client confirms the meeting. Both sides see the same moment, each in
  their own time zone.
- After the meeting, its outcome is written down in plain language and the client can see it.

### Out of scope (YAGNI)
- Calendar integrations (Google or Outlook OAuth) and auto-created video links.
- A team availability calendar, and the client booking their own time.
- The client proposing times.
- Recurring meetings.
- Multiple attendees or invitations by email.
- SMS or push notifications.

## 2. User flow

```
Client: "Ask for a meeting" ──► requested ──(team offers 1–3 times + link)──► times_offered
                                    ▲                                              │
                                    │ "None of these work" + note                  │ client picks one
                                    └──────────────────────────────────────────────┤
                                    ▲                                              ▼
                                    │ "Ask to reschedule" + note               confirmed
                                    └──────────────────────────────────────────────┤
                                                                                   │ team: "Mark done" + notes
                                                                                   ▼
                                                                                  done
Any of requested / times_offered / confirmed ──(either side cancels + reason)──► cancelled
```

### Statuses (`meeting_status` enum)

| Status | Client sees | Team sees |
|---|---|---|
| `requested` | "Waiting for the team to offer times" (urgent: "…by {respond_by}") | Needs times |
| `times_offered` | "Pick a time that works for you" | Waiting for client |
| `confirmed` | "Meeting confirmed" + time, link, Add to calendar | Upcoming |
| `done` | "What we agreed" notes | Past |
| `cancelled` | "Cancelled" + reason | Past |

## 3. Data model (migration `0003_meetings.sql`)

New enum: `meeting_status ('requested','times_offered','confirmed','done','cancelled')`.

### `meeting_requests`
| Column | Type | Notes |
|---|---|---|
| id | uuid pk | |
| project_id | uuid → projects, cascade | |
| created_by | uuid → profiles | the client |
| topic | text not null | 1–1000 chars |
| urgent | boolean not null default false | |
| time_preference | text not null default 'any' | check in ('morning','afternoon','any') |
| change_request_id | uuid null → change_requests, set null | must belong to the same project (enforced by trigger) |
| status | meeting_status not null default 'requested' | |
| respond_by | timestamptz null | set by trigger at insert: created_at + 24h when urgent |
| client_note | text null | latest "none work" or "reschedule" note from the client |
| meeting_link | text null | team-provided join link or phone details |
| confirmed_slot_id | uuid null → meeting_slots, set null | the slot the client picked |
| outcome_notes | text null | "What we agreed" (team, when marking done) |
| cancelled_by | uuid null → profiles | |
| cancel_reason | text null | |
| created_at, updated_at | timestamptz | `touch_updated_at` trigger |

Index: `(project_id, status)`.

### `meeting_slots`
| Column | Type | Notes |
|---|---|---|
| id | uuid pk | |
| meeting_id | uuid → meeting_requests, cascade | |
| start_at | timestamptz not null | stored in UTC |
| duration_minutes | int not null default 30 | check 15–240 |
| created_at | timestamptz | |

When the team offers times again, the old slots are replaced. Slots exist only for the
current offer, so there's no history to keep.

### Security (RLS + functions)
- **Read**
  - `meeting_requests`: `can_access_project(project_id)`.
  - `meeting_slots`: readable when the parent meeting is readable (new helper
    `can_access_meeting(mid)`, security definer, same pattern as `can_access_request`).
- **Client insert**
  - Policy: `is_project_client(project_id) and created_by = auth.uid() and status = 'requested'`.
  - A BEFORE INSERT trigger forces the team-only fields to null for non-team callers:
    meeting_link, confirmed_slot_id, outcome_notes, cancelled_by, cancel_reason and
    client_note.
  - The same trigger sets `respond_by` and checks that `change_request_id` belongs to the
    same project.
- **Client updates**
  - There is no direct update policy for clients. Every client action goes through two
    `security definer` functions:
    - `client_pick_meeting_slot(p_meeting uuid, p_slot uuid)` requires the caller to be the
      project client, the status to be `times_offered`, the slot to belong to this meeting,
      and `start_at > now()`. It sets `confirmed_slot_id`, sets `status = 'confirmed'` and
      clears `client_note`.
    - `client_meeting_action(p_meeting uuid, p_action text, p_note text)` handles three
      actions:
      - `none_work` (times_offered → requested): needs a note; slots are deleted.
      - `reschedule` (confirmed → requested): needs a note; `confirmed_slot_id` is set to
        null and slots are deleted.
      - `cancel` (requested, times_offered or confirmed → cancelled): needs a reason; sets
        `cancelled_by`.
- **Team**
  - `for all using (is_team()) with check (is_team())` on both tables.
- **Realtime**
  - Add both tables to `supabase_realtime`.
  - `meeting_requests` gets `replica identity full`.

## 4. Server surface

All inputs are checked with zod, and actions return the existing `{ ok | error }` shape.

**Client actions** go in `app/(client)/project/[id]/meetings/actions.ts`:
- `requestMeetingAction({ projectId, topic, urgent, timePreference, changeRequestId? })`
  inserts the meeting, then calls `after(notifyTeamMeetingRequested)`.
- `pickMeetingSlotAction({ meetingId, slotId })` calls the `client_pick_meeting_slot` RPC,
  then `after(notifyTeamMeetingConfirmed)`.
- `meetingClientAction({ meetingId, action, note })` calls the `client_meeting_action` RPC,
  then `after(notifyTeamMeetingChanged)`.

**Team actions** go in `app/(team)/dashboard/meetings/actions.ts`:
- `offerMeetingTimesAction({ meetingId, slots: [{ startIso, durationMinutes }] (1–3), meetingLink })`
  - Allowed only from `requested`. Every slot must be in the future and the link must be
    https or a phone/other text of at most 500 characters.
  - Replaces the slots and sets `times_offered`, then `after(notifyClientTimesOffered)`.
- `updateMeetingLinkAction({ meetingId, meetingLink })` is allowed while the status is
  `times_offered` or `confirmed`.
- `completeMeetingAction({ meetingId, outcomeNotes })`
  - Allowed only from `confirmed` once the slot's start time has passed. Notes are 1–4000
    characters.
  - Sets `done`, then `after(notifyClientMeetingNotes)`.
- `cancelMeetingByTeamAction({ meetingId, reason })` sets `cancelled`, then
  `after(notifyClientMeetingCancelled)`.

**Calendar file:** `GET /api/meetings/[id]/ics` returns `text/calendar` for a confirmed
meeting the caller can read (RLS applies), with the topic, the time and the link. It
returns 404 otherwise.

**Notifications** are added to `lib/notifications.ts` and skipped quietly if Resend isn't
configured, like the existing ones:
- To the team:
  - A meeting was requested. The subject starts with "URGENT:" when urgent.
  - The client confirmed a time.
  - The client needs new times or wants to reschedule.
  - The client cancelled.
- To the client:
  - Times were offered.
  - The team cancelled.
  - Meeting notes were added.

## 5. Screens

### Client
- **Project home** (`/project/[id]`) gets a "Meetings" card between "Working on now" and
  "Your requests":
  - It shows the most relevant meeting: the next confirmed one, otherwise one that needs
    the client to pick a time, otherwise one waiting on the team.
  - It has an "Ask for a meeting" button and a "See all" link.
- **Ask for a meeting** (`/project/[id]/meetings/new`):
  - Fields:
    - "What do you want to talk about?" (textarea).
    - "When suits you?" (Mornings / Afternoons / Any time).
    - An optional "Is this about one of your requests?" select.
    - An "It's urgent" toggle, with the help text "We'll send you times within 24 hours".
  - The button reads "Ask for a meeting".
- **Meetings list** (`/project/[id]/meetings`): split into Upcoming and Past.
- **Meeting detail** (`/project/[id]/meetings/[meetingId]`): status-driven.
  - Waiting: shows the topic, and for an urgent meeting, the promise date.
  - Times offered: up to 3 large time cards, each with a "Pick this time" button, plus a
    "None of these work" option that opens a note box.
  - Confirmed: shows the time with the viewer's time zone, a "Join" link, "Add to calendar",
    "Ask to reschedule" and "Cancel meeting" (each asks for a note).
  - Done: shows "What we agreed".
  - Cancelled: shows who cancelled and why.

### Team
- **Dashboard** gets a "Meetings" section above the change-request board.
  - Four columns: Needs times, Waiting for client, Upcoming, Past.
  - Urgent meetings are sorted first and carry a red "Urgent" badge.
  - A meeting still in `requested` after its `respond_by` is shown as "Overdue".
  - The overview counts include "Meetings needing times".
- **Meeting detail** (`/dashboard/meetings/[meetingId]`):
  - Shows the topic, preference, linked request, client note and urgency.
  - Offer-times form: 1–3 rows of date and time (`datetime-local`), a duration (15, 30, 45
    or 60 minutes) and a join link.
  - When confirmed: edit the link, and "Mark as done" with notes.
  - Cancel, with a reason.

### Time zones
Times are stored in UTC. A small client component, `<LocalTime iso>`, formats them with
`Intl` in the viewer's browser and shows the short zone name, for example "Tue 6 Jan, 3:30
PM GMT+5:30". It renders a neutral placeholder during server rendering to avoid a hydration
mismatch. The team's `datetime-local` values are converted to ISO in the browser before
they're sent.

### Live updates
The client's meeting pages and the team dashboard and meeting page refresh through
`useRealtimeTable` on `meeting_requests` (and `meeting_slots` for detail pages), following
the `ProjectLiveRefresher` pattern. A toast appears when the other side acts.

## 6. Errors and edge cases
- A slot in the past can't be offered (server action) and can't be picked (RPC).
- Picking an old slot after the team has offered new ones fails, because the slot no
  longer belongs to the meeting. The client is told "These times changed — please pick
  again" and the page refreshes.
- Double-clicks and races are handled by the RPC's status checks, which make actions
  idempotent. A second pick fails with "already confirmed".
- An unknown or another project's meeting returns 404 (RLS hides it).
- A wrong `change_request_id` from another project is rejected by the trigger.
- Clients can't write team-only fields, because the trigger nulls them on insert and there
  is no client update policy.
- When the AI or email services are down, nothing breaks, because notifications are
  best-effort.

## 7. Verification
- `npm run typecheck`, `npm run lint` and `npm run build` pass.
- **Database checks** (scripted through REST with a real client token and a real team
  token):
  - The client can't update `meeting_requests` directly.
  - The client can't pick a slot from another meeting or a past slot.
  - The client can't set `meeting_link` on insert.
  - The team can do everything.
- **End-to-end** (Playwright against a production build, both accounts):
  - The client asks for an urgent meeting.
  - The team sees it first with the Urgent badge, and offers 2 times and a link.
  - The client picks one, and both sides see it confirmed.
  - The team marks it done with notes, and the client sees "What we agreed".
- Docs: `DATABASE.md` (new tables, functions and policies), `PRD.md` (meetings now in
  scope), `README.md` (migration 0003).
