"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { Mail, CheckCircle2, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const emailSchema = z.string().trim().email("Please enter a valid email address.");

export function LoginForm() {
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(
    urlError
      ? "That sign-in link expired or didn't work. Enter your email to get a fresh one."
      : null,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Please enter a valid email address.",
      );
      return;
    }

    setStatus("sending");
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOtp({
        email: parsed.data,
        options: {
          emailRedirectTo: redirectTo,
        },
      });

      if (error) {
        console.warn("Sign-in link failed:", error.status, error.code, error.message);
        setStatus("idle");
        const rateLimited =
          error.status === 429 || error.code?.includes("rate_limit");
        setErrorMessage(
          rateLimited
            ? "Too many sign-in links were sent recently. Please wait a few minutes, then try again."
            : "We couldn't send the sign-in link right now. Please check your email and try again.",
        );
        return;
      }

      setEmail(parsed.data);
      setStatus("sent");
    } catch {
      setStatus("idle");
      setErrorMessage(
        "Something went wrong while sending your sign-in link. Please try again.",
      );
    }
  }

  if (status === "sent") {
    return (
      <Card className="w-full max-w-md animate-rise">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-moss-soft text-moss">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <CardTitle className="text-3xl">Check your email</CardTitle>
          <CardDescription className="text-base">
            We sent a sign-in link to{" "}
            <span className="font-medium text-foreground">{email}</span>. Open
            the email and tap the link to sign in.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-center text-sm text-muted-foreground">
            Don&apos;t see it? Check your spam folder, or wait a minute and try
            again.
          </p>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full text-base"
            onClick={() => {
              setStatus("idle");
              setErrorMessage(null);
            }}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Use a different email
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md animate-rise">
      <CardHeader className="space-y-2">
        <p className="eyebrow">Welcome back</p>
        <CardTitle className="text-3xl">Sign in to your project</CardTitle>
        <CardDescription className="text-base">
          Enter your email and we will send you a one-click sign-in link. No
          password needed.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="email" className="text-base">
              Email address
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={status === "sending"}
              className="min-h-11 text-base"
              required
            />
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive"
            >
              {errorMessage}
            </div>
          ) : null}

          <Button
            type="submit"
            disabled={status === "sending"}
            variant="clay"
            size="lg"
            className="w-full"
          >
            <Mail className="h-4 w-4" />
            {status === "sending" ? "Sending link..." : "Send sign-in link"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

