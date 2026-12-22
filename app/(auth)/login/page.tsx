import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";
import { BrandMark } from "@/components/AppHeader";

const STEPS = [
  { n: "01", title: "Say it your way", body: "Type it or record a quick voice note. No jargon needed." },
  { n: "02", title: "We make it clear", body: "You check a tidy summary before anything is sent." },
  { n: "03", title: "Get a straight answer", body: "Time, cost and deadline impact, in plain words." },
];

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <section className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-40 size-[34rem] rounded-full bg-clay/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] [background-size:44px_44px]"
        />

        <div className="relative flex items-center gap-3">
          <BrandMark className="bg-primary-foreground text-primary" />
          <span className="font-heading text-xl font-semibold">Change Hub</span>
        </div>

        <div className="relative max-w-lg space-y-10">
          <h1 className="display-title text-5xl xl:text-6xl">
            Every change,
            <br />
            <span className="text-clay italic">clearly agreed.</span>
          </h1>
          <ol className="stagger space-y-5">
            {STEPS.map((step) => (
              <li key={step.n} className="flex gap-5">
                <span className="font-mono text-sm text-primary-foreground/50">{step.n}</span>
                <div>
                  <p className="font-heading text-lg font-medium">{step.title}</p>
                  <p className="text-primary-foreground/70">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <p className="relative font-mono text-xs tracking-widest text-primary-foreground/45 uppercase">
          One shared page · no meetings for every idea
        </p>
      </section>

      {/* Form */}
      <section className="flex flex-col items-center justify-center px-4 py-12 sm:px-8">
        <div className="mb-8 flex flex-col items-center gap-3 text-center lg:hidden">
          <BrandMark />
          <h1 className="display-title text-4xl">
            Every change, <span className="text-clay italic">clearly agreed.</span>
          </h1>
        </div>
        <Suspense
          fallback={<div className="h-80 w-full max-w-md animate-shimmer rounded-2xl border bg-card" />}
        >
          <LoginForm />
        </Suspense>
        <p className="mt-6 max-w-md text-center text-sm text-muted-foreground">
          Clients and team members both sign in here. We&apos;ll take you to the right page.
        </p>
      </section>
    </main>
  );
}
