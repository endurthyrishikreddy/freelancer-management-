# Database

Source of truth: `supabase/migrations/` (`0001_init.sql`, then `0002_guard_request_fields.sql`, which adds a trigger so only the team can write decision fields). Apply with `npx supabase db reset` (local) or `npx supabase db push` (hosted).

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
