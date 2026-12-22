# Database

Source of truth: `supabase/migrations/` (`0001_init.sql`, then `0002_guard_request_fields.sql`, which adds a trigger so only the team can write decision fields, then `0003_meetings.sql` for meeting requests). Apply with `npx supabase db reset` (local) or `npx supabase db push` (hosted).

## Tables
| Table | Purpose |
|---|---|
| profiles | One per auth user. `role` is `client` or `team`. |
| projects | One project per client for v1. Has `target_date` that moves when changes are accepted. |
| milestones | Project overview: todo, in_progress, done. |
| change_requests | The heart of the app. Holds original input, AI structure, team decision. |
| team_notes | Internal, team-only: AI feasibility draft and private notes. |
| attachments | Screenshots or files linked to a request (stored in Storage). |
| comments | Discussion thread per request. |
| change_log | Written automatically when client accepts an approved request. |

## Key rules
- AI feasibility drafts and internal notes live in `team_notes`, which clients can never read (RLS: team only).
- Decision fields on `change_requests` are readable by the client, so the team UI must write them ONLY when publishing (set decision fields and status `decided` in the same update). Never save half-finished decisions there; keep drafts in `team_notes`.
- Client accept or discuss goes ONLY through the RPC `client_respond(request_id, 'accept' | 'discuss')`. It updates status, writes the change log and shifts `projects.target_date`.
- First team user: sign up, then run `update profiles set role = 'team' where id = '<user uuid>';`
- After any change, regenerate types: `npx supabase gen types typescript --local > lib/supabase/types.ts`

## Seed idea (create `supabase/seed.sql` later)
One team user, one client user, one project with 4 milestones, 2 sample requests in different statuses.


## Meetings (migration 0003)

- `meeting_requests`: one per client meeting request. Columns: `topic`, `urgent`, `time_preference`
  (`morning` | `afternoon` | `any`), optional `change_request_id` (same project only), `status`
  (`meeting_status`: requested → times_offered → confirmed → done, or cancelled), `respond_by` (urgent only:
  now + 24h, reset when the client sends it back), `client_note`, `meeting_link`, `confirmed_slot_id`,
  `outcome_notes` ("What we agreed"), `cancelled_by`, `cancel_reason`.
- `meeting_slots`: the 1–3 times currently offered (`start_at` UTC, `duration_minutes` 15–240). Replaced on each offer.
- RLS: read with `can_access_project` / `can_access_meeting`; the client can only INSERT (a BEFORE INSERT trigger,
  `guard_meeting_insert`, forces status `requested` and clears team-only fields); the team can do everything.
  Clients have no UPDATE policy: they act only through `client_pick_meeting_slot(p_meeting, p_slot)` and
  `client_meeting_action(p_meeting, p_action in none_work|reschedule|cancel, p_note)` (security definer, status-checked).
- Realtime: `meeting_requests` is in `supabase_realtime` with replica identity full.
- Verify with `node scripts/verify-meetings-db.mjs .env.local <clientEmail> <teamEmail>`.
