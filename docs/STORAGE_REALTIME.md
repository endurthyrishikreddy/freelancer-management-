# Storage and Realtime

## Storage (voice notes and screenshots)
- Bucket: `voice-notes`, PRIVATE, 25 MB limit.
- Path: `<project_id>/<request_id>/<timestamp>.<ext>`
- Flow: browser records audio (MediaRecorder) -> uploads straight to Storage with the user's session -> saves the path in `change_requests.voice_path` -> server route `/api/transcribe` downloads it with a server client, transcribes, saves `transcript`.
- Playback: create a signed URL (60 min) on demand. Never store signed URLs in the database.
- Safari records `audio/mp4`, Chrome and Firefox record `audio/webm`. Detect with `MediaRecorder.isTypeSupported`.
- Show a recording timer, a stop button, a preview player and a "record again" option. Cap at 3 minutes.

## Realtime
- Tables in publication: change_requests, comments, change_log, milestones.
- Subscribe with `postgres_changes` filtered by `project_id`. RLS decides what each user receives.
- Client page listens to: change_requests (status and decision changes), comments, milestones, change_log.
- Team dashboard listens to: change_requests inserts and updates, comments.
- On event: update local state, show a small toast ("Your request moved to: Team is checking"), do not reload the page.
- Always remove the channel on unmount. Handle reconnect by refetching once when the channel status returns to SUBSCRIBED.
