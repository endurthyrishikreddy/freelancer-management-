---
name: supabase-auth-rls
description: Use when setting up login, roles (client vs team), route protection, or writing and checking Row Level Security policies.
---

# Auth and RLS

## Setup
- Use `@supabase/ssr`. Files: `lib/supabase/client.ts` (browser), `lib/supabase/server.ts` (server, cookies), `middleware.ts` (refresh session).
- Login: email magic link is easiest for non-technical clients (no password to forget). Team can use the same.
- Roles live in `profiles.role`. Read it server side after login and redirect: client -> `/project/<their id>`, team -> `/dashboard`.
- In server code use `supabase.auth.getUser()` (validates the token), not `getSession()`, for authorization.

## Route protection
- Middleware: no user -> `/login`.
- Layouts: `(client)` requires role client, `(team)` requires role team. Redirect otherwise.
- UI hiding is NOT security. RLS is the real protection.

## RLS rules for this project
- Every table has RLS enabled. Helper functions: `is_team()`, `is_project_client(pid)`, `can_access_project(pid)`, `can_access_request(rid)`.
- `team_notes` is team only.
- Clients accept or discuss ONLY through `client_respond()` RPC.
- Team publishes a decision in ONE update: decision fields plus `status = 'decided'`, `decided_by`, `decided_at`.

## Testing policies
For every new table or policy, write a quick SQL check or test:
1. As client A: can read own project, cannot read client B's project.
2. As client: cannot read `team_notes`, cannot set `decision` on a request.
3. As team: can read and write all.
Use `set local role authenticated; set local request.jwt.claims = '{"sub":"<uuid>"}';` in SQL editor to simulate users.

## Never
- Put the service role key in client code or NEXT_PUBLIC_ variables.
- Use `using (true)` policies.
