"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, RotateCcw, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const MAX_SECONDS = 180;

function pickMime(): string {
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return options.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
}

function formatClock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

type State = "idle" | "recording" | "recorded";

export function VoiceRecorder({
  onChange,
  disabled,
}: {
  onChange: (blob: Blob | null) => void;
  disabled?: boolean;
}) {
  const [state, setState] = useState<State>("idle");
  const [seconds, setSeconds] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  function clearTimer() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function releaseMic() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  // Release the microphone and timers if the user leaves the page mid-recording.
  useEffect(() => {
    return () => {
      clearTimer();
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      }
      releaseMic();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function stop() {
    clearTimer();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  async function start() {
    setError(null);

    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Recording isn't supported in this browser. Please type your message instead.");
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError(
        "We couldn't use your microphone. Please allow microphone access in your browser settings, or type your message instead.",
      );
      return;
    }

    streamRef.current = stream;
    const mime = pickMime();
    const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];

    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onstop = () => {
      releaseMic();
      const blob = new Blob(chunks, { type: recorder.mimeType || mime || "audio/webm" });
      if (blob.size === 0) {
        setState("idle");
        setError("The recording was empty. Please try again.");
        return;
      }
      setPreviewUrl(URL.createObjectURL(blob));
      setState("recorded");
      onChange(blob);
    };

    recorderRef.current = recorder;
    recorder.start();
    setSeconds(0);
    setState("recording");

    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(Math.min(elapsed, MAX_SECONDS));
      if (elapsed >= MAX_SECONDS) stop();
    }, 250);
  }

  function discard() {
    setPreviewUrl(null);
    setSeconds(0);
    setState("idle");
    onChange(null);
  }

  return (
    <div className="space-y-3">
      {state === "idle" ? (
        <Button
          type="button"
          variant="outline"
          onClick={start}
          disabled={disabled}
          className="min-h-14 w-full gap-3 border-2 border-dashed text-base"
        >
          <Mic className="size-5" />
          Record a voice note
        </Button>
      ) : null}

      {state === "recording" ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-destructive/30 bg-destructive/8 p-4">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive/60 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-destructive" />
            </span>
            <span className="text-base font-medium text-destructive" aria-live="polite">
              Recording {formatClock(seconds)} / {formatClock(MAX_SECONDS)}
            </span>
          </div>
          <Button type="button" onClick={stop} className="min-h-11 gap-2 text-base">
            <Square className="size-4" />
            Stop
          </Button>
        </div>
      ) : null}

      {state === "recorded" && previewUrl ? (
        <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
          <p className="text-base font-medium">Your voice note ({formatClock(seconds)})</p>
          <audio controls src={previewUrl} className="w-full" />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                discard();
                void start();
              }}
              disabled={disabled}
              className="min-h-11 gap-2 text-base"
            >
              <RotateCcw className="size-4" />
              Record again
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={discard}
              disabled={disabled}
              className="min-h-11 gap-2 text-base"
            >
              <Trash2 className="size-4" />
              Remove
            </Button>
          </div>
        </div>
      ) : null}

      {error ? <p className="text-base text-destructive">{error}</p> : null}
    </div>
  );
}
