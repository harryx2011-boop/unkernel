import { useEffect, useState, type ReactNode } from "react";
import type { Clerk } from "@clerk/clerk-js/no-rhc";
import { Button } from "@/components/ui/button";
import { isAllowed } from "./allow";
import { loadClerk, signInWithGoogle, signOut } from "./clerk";

type Gate = { kind: "checking" } | { kind: "out"; error?: string } | { kind: "in" };

// Nothing behind the gate mounts (no Linux boot, no stored key read) until the
// signed-in user passes isAllowed. Anyone else is signed out at once.
export function AuthGate({ children }: { children: ReactNode }) {
  const [gate, setGate] = useState<Gate>({ kind: "checking" });

  useEffect(() => {
    let live = true;
    let off: (() => void) | undefined;

    const check = async (clerk: Clerk) => {
      const ok = await isAllowed(clerk.user ?? null);
      if (!live) return;
      if (ok) return setGate({ kind: "in" });
      if (clerk.user) {
        await signOut();
        if (live) setGate({ kind: "out", error: "That Google account cannot open this site." });
      } else setGate((g) => (g.kind === "out" ? g : { kind: "out" }));
    };

    loadClerk()
      .then((clerk) => {
        if (!live) return;
        off = clerk.addListener(() => void check(clerk));
        return check(clerk);
      })
      .catch(() => live && setGate({ kind: "out", error: "Sign-in failed. Try again." }));

    return () => {
      live = false;
      off?.();
    };
  }, []);

  if (gate.kind === "in") return children;
  return <SignInCard gate={gate} />;
}

function SignInCard({ gate }: { gate: Gate }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const shown = error ?? (gate.kind === "out" ? gate.error : undefined);

  const start = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await signInWithGoogle();
    } catch {
      setBusy(false);
      setError("Could not reach Google sign-in. Try again.");
    }
  };

  return (
    <main className="fixed inset-0 grid place-items-center p-4">
      <div className="light" aria-hidden />
      <section className="card relative z-[2] w-[min(380px,100%)] p-6">
        <div className="brand-row">
          <span className="brand-dot" aria-hidden />
          <span className="brand-word">Glass</span>
        </div>
        <h1 className="text-lg font-semibold leading-tight">Sign in to browse</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-pretty text-ink-muted">
          Sign in with the owner's Google account. The browser, the proxy and the machine start after this.
        </p>
        {shown && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {shown}
          </p>
        )}
        <Button className="press mt-5 h-9 w-full" disabled={gate.kind === "checking" || busy} onClick={start}>
          <GoogleMark />
          {gate.kind === "checking" ? "Checking sign-in…" : busy ? "Opening Google…" : "Continue with Google"}
        </Button>
      </section>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.96 10.96 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38z" />
    </svg>
  );
}
