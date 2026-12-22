# Client Change Hub

A web app where a freelance team and a non-technical client manage ONE project together.
The client sends change requests by typing or recording a voice note. AI turns each one into a clear,
structured request. The team reviews it, decides (with reason, time estimate, deadline impact), and the
client accepts or discusses. Everything is async, so no scheduling meetings for every new idea.

## Read these first (imported context)
@./docs/PRD.md
@./docs/DATABASE.md
@./docs/STORAGE_REALTIME.md
@./docs/BUILD_PLAN.md

## Tech stack (do not swap without asking)
- Next.js (App Router) + TypeScript (strict)
- Tailwind CSS + shadcn/ui
- Supabase: Auth, Postgres, Storage (voice notes), Realtime (live updates)
- @supabase/ssr for server and browser clients
- zod for validation
- AI calls go through ONE wrapper: `lib/ai/index.ts` (provider chosen by env `AI_PROVIDER`)
- Resend for email notifications (WhatsApp later)

## Project structure
```
app/
  (auth)/login/
  (client)/project/[id]/            client view: overview, requests, change log
  (client)/project/[id]/requests/new
  (client)/project/[id]/requests/[requestId]
  (client)/project/[id]/change-log
  (team)/dashboard/                 team view: live request inbox + all projects
  (team)/dashboard/projects/[id]    project, milestones, requests, change log
  (team)/dashboard/requests/[requestId]   review and decide
  api/transcribe/route.ts
  api/structure-request/route.ts
  api/draft-feasibility/route.ts
components/        UI pieces (VoiceRecorder, RequestCard, DecisionBadge, Timeline, ...)
lib/
  supabase/client.ts, server.ts, middleware.ts
  ai/index.ts, prompts.ts, schemas.ts
  notifications.ts
supabase/migrations/    SQL, source of truth for schema
docs/                   product and technical docs
```

## Commands
- `npm run dev` start locally
- `npm run lint` and `npm run typecheck` MUST pass before saying a task is done
- `npx supabase start` local Supabase, `npx supabase db reset` re-apply migrations
- `npx supabase gen types typescript --local > lib/supabase/types.ts` after any schema change

## Hard rules
1. Row Level Security is ON for every table and storage bucket. Never disable it to "make it work".
2. The service role key is used ONLY in server code (route handlers, server actions). Never in client components, never in NEXT_PUBLIC_ vars.
3. Schema changes happen only through new files in `supabase/migrations/`. Never edit an applied migration.
4. Two roles only: `client` and `team`. Clients see only their own project. Team sees everything.
5. Voice notes live in the private bucket `voice-notes`. Use signed URLs to play them. Never make the bucket public.
6. Clients must confirm the AI summary before a request is submitted. Never auto-submit.
7. AI output is a DRAFT. Team can edit feasibility notes before the client sees them. Feasibility drafts are stored in `team_notes` (team only). Decision fields on `change_requests` are written only when publishing, in the same update that sets status `decided`.
8. Validate all input with zod on the server. Never trust the browser.
9. Every Realtime subscription must be cleaned up on unmount.
10. Do not add libraries without saying why. Prefer what is already installed.

## UX rules (the client is NOT technical)
- Plain language only. No words like "endpoint", "schema", "API" in the client UI.
- Mobile first. Large tap targets. One main action per screen.
- Always show status in words: "Waiting for team", "Team is checking", "Decision ready", "Added to project".
- Show dates and time impact as "adds about 3 days, new finish date: 12 Jan".

## Working style
- Work in the phases from BUILD_PLAN.md. Finish one phase, run lint and typecheck, summarize, then stop and wait.
- Before large changes, state the plan in 5 lines or fewer.
- Small commits with clear messages.
- If something is ambiguous, ask one short question instead of guessing.
- Use the skills in `.gemini/skills/` when the task matches them.
