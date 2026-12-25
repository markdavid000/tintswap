import { landingCopy } from "../copy";

export function LandingHero() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-5xl font-semibold tracking-tight">{landingCopy.name}</h1>
      <p className="text-2xl">{landingCopy.tagline}</p>
      <p className="text-lg text-muted-foreground">{landingCopy.summary}</p>
      <p className="border-t border-border pt-6 text-sm text-muted-foreground">
        {landingCopy.notice}
      </p>
    </main>
  );
}
