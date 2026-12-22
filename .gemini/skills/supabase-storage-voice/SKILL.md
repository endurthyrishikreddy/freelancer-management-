---
name: supabase-storage-voice
description: Use when building voice note recording, uploading to Supabase Storage, playback, or transcription for change requests.
---

# Voice notes with Supabase Storage

## Rules
- Bucket `voice-notes` is private. Path: `<project_id>/<request_id>/<timestamp>.<ext>`.
- Upload from the browser with the logged-in user's client (RLS checks the project folder).
- Save only the PATH in `change_requests.voice_path`. Create signed URLs when playing.
- Transcribe on the server in `/api/transcribe`, never in the browser with a secret key.

## Recorder component (components/VoiceRecorder.tsx)
Client component. Must handle: permission denied message in plain words, timer, 3 minute cap, stop, preview, re-record.

```ts
function pickMime() {
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return options.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}
const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
const mime = pickMime();
const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
const chunks: Blob[] = [];
recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
recorder.onstop = () => {
  stream.getTracks().forEach((t) => t.stop());   // release the microphone
  setBlob(new Blob(chunks, { type: recorder.mimeType }));
};
recorder.start();
```

## Upload
```ts
const ext = blob.type.includes("mp4") ? "m4a" : "webm";
const path = `${projectId}/${requestId}/${Date.now()}.${ext}`;
const { error } = await supabase.storage
  .from("voice-notes")
  .upload(path, blob, { contentType: blob.type, upsert: false });
if (error) throw error;
await supabase.from("change_requests").update({ voice_path: path }).eq("id", requestId);
```

## Playback
```ts
const { data } = await supabase.storage.from("voice-notes").createSignedUrl(path, 3600);
// <audio controls src={data?.signedUrl} />
```

## Transcription route
1. Verify the user session and that they can read the request.
2. Download the file with the server Supabase client.
3. Send to the provider chosen in `lib/ai` (speech to text).
4. Save `transcript`, then return it so the UI can show "Here is what we heard" and let the client fix typos.

## Checklist
- Works on iPhone Safari and Android Chrome
- Mic is released after stop
- Clear error if upload fails, with a retry button
- Never log signed URLs
