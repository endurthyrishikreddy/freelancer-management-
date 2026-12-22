# Client Change Hub

A shared project page where a freelance team and a non-technical client handle change requests
without meetings. The client types or records a voice note, AI turns it into a clear request, the
client confirms it, the team reviews and publishes a decision (reason, time, deadline effect,
cost), and the client accepts or asks to discuss. Accepted changes land in a change log and move
the finish date automatically.

Stack: Next.js 16 (App Router, Cache Components), TypeScript, Tailwind + shadcn/ui, Supabase (Auth,
Postgres + RLS, Storage, Realtime), zod, Gemini or Claude for AI, Resend for email.

## Setup

1. `npm install`
2. Create a Supabase project (or run `npx supabase start` locally).
3. Apply the migrations in order (`supabase/migrations/0001_init.sql`, `0002_guard_request_fields.sql`, then `0003_meetings.sql`):
   - hosted: `npx supabase link` then `npx supabase db push`, or paste each file into the SQL editor
   - local: `npx supabase db reset` (also runs `supabase/seed.sql`)
4. Copy `.env.example` to `.env.local` and fill it in (see below).
5. In Supabase Auth settings, add `http://localhost:3000/auth/callback` (and your production URL)
   to the redirect URLs.
6. `npm run dev`, sign in once with the team email, then make it a team user:
   `update profiles set role = 'team' where id = '<your user id>';`
7. Sign in with the client email once, then create their project from the team dashboard.

## Environment variables

| Variable | Needed for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Everything |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only: looking up email addresses for notifications |
| `AI_PROVIDER` | `gemini` (default) or `anthropic`, used for request structuring and feasibility drafts |
| `GEMINI_API_KEY` | Gemini, and voice transcription (Claude does not take audio, so transcription always uses Gemini) |
| `ANTHROPIC_API_KEY` | When `AI_PROVIDER=anthropic` |
| `GEMINI_MODEL`, `ANTHROPIC_MODEL` | Optional model overrides (defaults: `gemini-2.5-flash`, `claude-opus-5-5`) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email notifications. Without them, emails are skipped silently |
| `NEXT_PUBLIC_APP_URL` | Links inside emails |

Without AI keys the app still works: the client's own words are used as the request, and the team
writes feasibility notes by hand.

## How it fits together

| Area | Where |
|---|---|
| Client pages | `app/(client)/project/[id]/...` overview, `requests`, `requests/new`, `requests/[requestId]`, `change-log` |
| Team pages | `app/(team)/dashboard` (live inbox + projects), `dashboard/projects/[id]`, `dashboard/requests/[requestId]` (review & decide) |
| AI routes | `app/api/transcribe`, `app/api/structure-request`, `app/api/draft-feasibility` |
| AI wrapper | `lib/ai/index.ts` (all provider calls), `prompts.ts`, `schemas.ts` |
| Server actions | `app/(client)/project/[id]/requests/actions.ts`, `app/(team)/dashboard/requests/actions.ts`, `app/actions/comments.ts` |
| Realtime | `hooks/useRealtimeTable.ts`, used by `LiveRequestList`, `LiveRequestWatcher`, `CommentThread`, `ProjectLiveRefresher` |
| Email | `lib/notifications.ts` (Resend HTTP API, sent after the response with `after()`) |

Security rules the code relies on:
- RLS on every table and on the private `voice-notes` bucket; files are played with 1-hour signed URLs.
- `team_notes` (AI feasibility drafts, internal notes) is team-only.
- Decision fields are written in one update together with `status = 'decided'`. Migration 0002
  adds a trigger so clients can never write decision fields, even on their own drafts.
- Clients accept or discuss only through the `client_respond()` database function.
- The service role key is used only in `lib/supabase/admin.ts` (server-only).

## Commands

- `npm run dev` / `npm run build` / `npm start`
- `npm run lint` and `npm run typecheck` must pass before a change is done
- `npx supabase gen types typescript --local > lib/supabase/types.ts` after any schema change

## Deploying (Vercel)

1. Push the repo and import it in Vercel.
2. Set all environment variables above (`NEXT_PUBLIC_APP_URL` = your production URL).
3. Push migrations to the hosted database (`npx supabase db push`).
4. Add `https://<your-domain>/auth/callback` to Supabase Auth redirect URLs.
5. Verify your sending domain in Resend and use it in `EMAIL_FROM`.
