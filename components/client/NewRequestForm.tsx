"use client";

import { useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  addAttachmentAction,
  attachVoiceAction,
  createDraftAction,
} from "@/app/(client)/project/[id]/requests/actions";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

function extensionFor(type: string): string {
  if (type.includes("mp4")) return "m4a";
  if (type.includes("ogg")) return "ogg";
  if (type === "image/png") return "png";
  if (type === "image/jpeg") return "jpg";
  if (type === "image/webp") return "webp";
  return "webm";
}

export function NewRequestForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<Blob | null>(null);
  const [images, setImages] = useState<File[]>([]);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy = step !== null;
  const canContinue = (text.trim().length > 0 || voice !== null) && !busy;

  function onPickImages(event: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    const valid = picked.filter(
      (f) => IMAGE_TYPES.includes(f.type) && f.size <= MAX_IMAGE_BYTES,
    );
    if (valid.length < picked.length) {
      setError("Some pictures were skipped. Use PNG, JPG or WebP files under 10 MB.");
    }
    setImages((current) => [...current, ...valid].slice(0, MAX_IMAGES));
  }

  async function handleContinue() {
    setError(null);
    setStep("Saving your request...");

    try {
      const draft = await createDraftAction({ projectId, originalText: text });
      if (!draft.ok || !draft.requestId) {
        throw new Error(draft.message ?? "We couldn't save your request. Please try again.");
      }
      const requestId = draft.requestId;
      const supabase = createClient();

      if (voice) {
        setStep("Uploading your voice note...");
        const path = `${projectId}/${requestId}/${Date.now()}.${extensionFor(voice.type)}`;
        const { error: uploadError } = await supabase.storage
          .from("voice-notes")
          .upload(path, voice, { contentType: voice.type, upsert: false });
        if (uploadError) {
          throw new Error("We couldn't save your recording. Please tap Continue to try again.");
        }
        const saved = await attachVoiceAction({ projectId, requestId, path });
        if (!saved.ok) throw new Error(saved.message);

        setStep("Listening to your voice note...");
        // If transcription fails, the voice note is still attached and the team can listen.
        await fetch("/api/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requestId }),
        }).catch(() => null);
      }

      if (images.length > 0) {
        setStep("Uploading your pictures...");
        for (const [index, image] of images.entries()) {
          const path = `${projectId}/${requestId}/${Date.now()}-${index}.${extensionFor(image.type)}`;
          const { error: imageError } = await supabase.storage
            .from("voice-notes")
            .upload(path, image, { contentType: image.type, upsert: false });
          if (!imageError) {
            await addAttachmentAction({ projectId, requestId, path });
          }
        }
      }

      setStep("Understanding your request...");
      await fetch("/api/structure-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      }).catch(() => null);

      router.push(`/project/${projectId}/requests/${requestId}`);
    } catch (e) {
      setStep(null);
      setError(e instanceof Error && e.message ? e.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="request-text" className="text-base">
          Tell us what you&apos;d like to change
        </Label>
        <Textarea
          id="request-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="For example: Could the booking page also show prices for weekends?"
          rows={5}
          maxLength={5000}
          disabled={busy}
          className="min-h-32 text-base"
        />
      </div>

      <div className="space-y-2">
        <p className="text-base font-medium">Or say it out loud</p>
        <VoiceRecorder onChange={setVoice} disabled={busy} />
      </div>

      <div className="space-y-3">
        <p className="text-base font-medium">
          Pictures <span className="font-normal text-muted-foreground">(optional)</span>
        </p>
        {images.length > 0 ? (
          <ul className="space-y-2">
            {images.map((image, index) => (
              <li
                key={`${image.name}-${index}`}
                className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 px-3 py-2 text-sm"
              >
                <span className="truncate">{image.name}</span>
                <button
                  type="button"
                  onClick={() => setImages((c) => c.filter((_, i) => i !== index))}
                  disabled={busy}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md hover:bg-muted"
                  aria-label={`Remove ${image.name}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {images.length < MAX_IMAGES ? (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed px-4 text-base text-muted-foreground hover:bg-muted/40">
            <ImagePlus className="h-5 w-5" />
            Add a screenshot or photo
            <input
              type="file"
              accept={IMAGE_TYPES.join(",")}
              multiple
              onChange={onPickImages}
              disabled={busy}
              className="sr-only"
            />
          </label>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="rounded-lg bg-destructive/8 p-3 text-base text-destructive">
          {error}
        </p>
      ) : null}

      <Button
        type="button"
        onClick={handleContinue}
        disabled={!canContinue}
        className="min-h-12 w-full gap-2 text-base"
      >
        {busy ? (
          <>
            <Loader2 className="size-5 animate-spin" />
            {step}
          </>
        ) : (
          "Continue"
        )}
      </Button>
      {!busy && !canContinue ? (
        <p className="text-center text-sm text-muted-foreground">
          Type a message or record a voice note to continue.
        </p>
      ) : null}
    </div>
  );
}
