# Build plan (do one phase at a time, then stop)

After each phase: run `npm run lint` and `npm run typecheck`, summarize what changed, list what I should test by hand, then wait.

## Phase 0: Setup
Create Next.js app (TypeScript, Tailwind, App Router), add shadcn/ui, @supabase/ssr, @supabase/supabase-js, zod. Add `.env.local` from `.env.example`. Set up Supabase local (`npx supabase init`, apply `supabase/migrations/0001_init.sql`). Generate types.

## Phase 1: Auth and roles
Magic link login, middleware, role based redirects, `(client)` and `(team)` layouts. Seed one team and one client user.

## Phase 2: Project overview
Client overview page (milestones timeline, current work, target date). Team dashboard listing projects, with milestone add/edit.

## Phase 3: Create a request (text only)
New request page, draft saved in DB, list page with statuses, detail page. No AI yet: a simple "send" button.

## Phase 4: Voice with Storage
VoiceRecorder component, upload to `voice-notes`, signed URL playback, optional screenshot attachments.

## Phase 5: AI structuring
`/api/transcribe` and `/api/structure-request`. "Here is what we understood" confirmation screen with follow-up questions. Only then status becomes `submitted`.

## Phase 6: Team review and decisions
Review page: original input (audio player), transcript, summary. "Draft feasibility with AI" saves to `team_notes`. Decision form (decision, reason, estimated days, timeline impact, cost). Publish sets status `decided`.

## Phase 7: Client response and change log
Decision card for the client with Accept and "Let's discuss" using `client_respond()`. Comment thread. Change log page and updated target date.

## Phase 8: Realtime
Add `useRealtimeTable` hook. Live status on client pages, live inbox on team dashboard, live comments, toasts. Verify cleanup and reconnect.

## Phase 9: Notifications
Resend emails: new request (team), decision ready (client), new comment (other side). Link directly to the request.

## Phase 10: Polish and deploy
Loading and empty states, error handling, accessibility pass, mobile test, README, deploy to Vercel, connect hosted Supabase, push migrations, set env vars.
