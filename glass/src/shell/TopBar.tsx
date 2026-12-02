import { forwardRef, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, LogOut, Maximize, PanelLeft, Search } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { signOut } from "../auth/clerk";

/** What the address bar shows when you are on a page. */
export const pageUrl = (page: string) => `unkernel://${page}`;

/** Resolve typed input: a page, a web address, a bare domain, or a search. */
export function parseAddress(input: string): { page: string } | { url: string } | null {
  const text = input.trim();
  if (!text) return null;
  const name = text.replace(/^unkernel:\/\//i, "").replace(/\/+$/, "").toLowerCase();
  if (name === "terminal" || name === "claude" || name === "bandit" || name === "ssh hosts" || name === "hosts" || name === "settings") {
    return { page: name === "ssh hosts" ? "hosts" : name };
  }
  if (/^https?:\/\//i.test(text)) return { url: text };
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text)) return { url: `https://${text}` };
  return { url: `https://www.google.com/search?q=${encodeURIComponent(text)}` };
}

export const TopBar = forwardRef<
  HTMLInputElement,
  {
    active: string;
    canBack: boolean;
    canForward: boolean;
    onBack: () => void;
    onForward: () => void;
    onToggleSidebar: () => void;
    onGo: (value: string) => void;
  }
>(function TopBar({ active, canBack, canForward, onBack, onForward, onToggleSidebar, onGo }, ref) {
  const [value, setValue] = useState(pageUrl(active));

  useEffect(() => setValue(pageUrl(active)), [active]);

  return (
    <header className="glass-bar glass-refract relative z-20 flex h-12 shrink-0 items-center gap-1 px-3">
      <IconButton label="Sidebar" icon={<PanelLeft />} onClick={onToggleSidebar} className="press" />
      <IconButton label="Back" icon={<ArrowLeft />} onClick={onBack} disabled={!canBack} className="press" />
      <IconButton label="Forward" icon={<ArrowRight />} onClick={onForward} disabled={!canForward} className="press max-sm:hidden" />
      <IconButton
        label="Full screen"
        icon={<Maximize />}
        onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
        className="press max-sm:hidden"
      />
      <form
        className="address mx-auto flex w-full min-w-0 max-w-[620px] items-center gap-2 px-3.5 max-sm:px-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          onGo(value);
        }}
      >
        <Search className="size-3.5 shrink-0 text-ink-muted" aria-hidden />
        <input
          ref={ref}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={() => setValue(pageUrl(active))}
          aria-label="Address"
          spellCheck={false}
          autoComplete="off"
          className="h-8 min-w-0 flex-1 bg-transparent text-center text-sm text-ink-muted outline-none focus:text-left focus:text-ink"
        />
      </form>
      <button
        aria-label="Sign out"
        className="press ml-1 flex shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] px-2 py-1.5 text-sm font-medium text-ink-muted hover:bg-white/[0.07] hover:text-ink"
        onClick={() => void signOut()}
      >
        <LogOut className="size-4 sm:hidden" aria-hidden />
        <span className="max-sm:hidden">Sign out</span>
      </button>
    </header>
  );
});
