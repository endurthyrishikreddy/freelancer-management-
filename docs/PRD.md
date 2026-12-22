# Product requirements

## Problem
A freelancer's client keeps adding features. Each addition needs a meeting, finding a time is hard,
projects drag on, and scope changes are never recorded.

## Solution
A shared project page with an async change request flow and live updates.

## Users
- **Client**: non-technical. Wants to say what he needs in his own words (text or voice) and see a clear answer.
- **Team**: freelancer and helpers. Wants structured requests, a place to judge feasibility, and a record of scope changes.

## Request lifecycle (statuses)
`draft` -> `submitted` -> `in_review` -> `decided` -> `accepted`
Side paths: `decided` -> client chooses "discuss" -> back to `in_review`. Client may `withdrawn` before decision.

Decisions (set by team): `approved`, `approved_with_changes`, `later_phase`, `not_feasible`.
Each decision MUST include: reason, estimated_days, timeline_impact_days, optional cost_impact.

## Client flow
1. Log in, land on project overview (milestones, working on now, done, next, target date).
2. Tap "Request a change". Type OR record a voice note (can also attach screenshots).
3. AI returns: short title, plain summary, what he wants, why he wants it, up to 3 follow-up questions.
4. Client answers questions if any, edits the summary if wrong, taps "Yes, send this".
5. Sees status changes live. When decision is ready: reads reason, time, deadline effect.
6. Taps "Accept" or "Let's discuss". Discuss opens a comment thread on that request.
7. Accepted requests appear in the Change Log and move the target date automatically.

## Team flow
1. Dashboard: requests grouped by status, newest first, unread highlighted.
2. Open a request: see original text or voice (playable), transcript, AI summary.
3. Tap "Draft feasibility with AI" to get a starting point (affected areas, effort S/M/L, risks).
4. Edit, choose decision, write reason, set days, publish. Client is notified.
5. Reply in comments when the client wants to discuss.

## Pages (v1)
- /login
- Client: /project/[id] (overview), /project/[id]/requests, /requests/new, /requests/[id], /change-log
- Team: /dashboard, /project/[id] (same data plus management), /requests/[id] (review and decide)

## Notifications
Email (Resend) on: new request (to team), decision published (to client), new comment (to the other side).
Meeting requests (to the team; "URGENT:" when urgent), times offered, meeting confirmed or changed, meeting notes added.

## Meetings
The client can ask for a meeting (topic, mornings/afternoons/any time, optional link to a request, optional
"urgent"). The team offers up to 3 times plus a join link; the client picks one, asks for other times, reschedules
or cancels. Urgent requests go to the top of the team board and promise times within 24 hours. After the meeting
the team writes "What we agreed", which the client can read. Spec: docs/superpowers/specs/2026-12-22-meeting-requests-design.md.
A regular weekly call, if any, stays outside the app.

## Out of scope for v1
Payments, invoices, multi-project clients, file versioning, WhatsApp (add later), native apps.

## Success looks like
Client can submit a request in under 2 minutes with no technical words, and gets a clear answer without a meeting.
