import { forwardRef, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Globe2, House, Loader2, LogOut, Maximize, PanelLeft, RotateCw, Search } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { signOut } from "../auth/clerk";
import { pageUrl } from "./address";

type BrowserBar = {
  url: string;
  loading: boolean;
  canBack: boolean;
  canForward: boolean;
  onGo: (value: string) => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onHome: () => void;
};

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
    /** Present only on the Browser page: one chrome for the proxy. */
    browser?: BrowserBar;
    inert?: boolean;
  }
>(function TopBar({ active, canBack, canForward, onBack, onForward, onToggleSidebar, onGo, browser, inert }, ref) {
  const display = browser ? browser.url : pageUrl(active);
  const [value, setValue] = useState(display);
  const focused = useRef(false);

  // A navigation in the frame (or a page change) updates the bar unless the
  // user is already editing it.
  useEffect(() => {
    if (!focused.current) setValue(display);
  }, [display]);

  const back = browser ? browser.onBack : onBack;
  const forward = browser ? browser.onForward : onForward;

  return (
    <header inert={inert || undefined} className="bar relative z-20 flex h-[52px] shrink-0 items-center gap-0.5 px-3">
      <IconButton label="Sidebar" icon={<PanelLeft />} onClick={onToggleSidebar} className="press" />
      <IconButton
        label="Back"
        icon={<ArrowLeft />}
        onClick={back}
        disabled={browser ? !browser.canBack : !canBack}
        className="press"
      />
      <IconButton
        label="Forward"
        icon={<ArrowRight />}
        onClick={forward}
        disabled={browser ? !browser.canForward : !canForward}
        className="press max-sm:hidden"
      />
      {browser && (
        <IconButton label="Home" icon={<House />} onClick={browser.onHome} disabled={!browser.url} className="press" />
      )}
      {browser && (
        <IconButton
          label="Reload"
          icon={browser.loading ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <RotateCw />}
          onClick={browser.onReload}
          disabled={!browser.url}
          className="press max-sm:hidden"
        />
      )}
      <IconButton
        label="Full screen"
        icon={<Maximize />}
        onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
        className="press max-sm:hidden"
      />
      <form
        className="address mx-auto flex h-8 w-full min-w-0 max-w-[540px] items-center gap-2 px-3 max-sm:mx-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (browser) browser.onGo(value);
          else onGo(value);
        }}
      >
        {browser?.loading ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-ink-dim motion-reduce:animate-none" aria-hidden />
        ) : browser ? (
          <Globe2 className="size-3.5 shrink-0 text-ink-dim" aria-hidden />
        ) : (
          <Search className="size-3.5 shrink-0 text-ink-dim" aria-hidden />
        )}
        <input
          ref={ref}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={(e) => {
            focused.current = true;
            e.target.select();
          }}
          onBlur={() => {
            focused.current = false;
            setValue(browser ? browser.url : pageUrl(active));
          }}
          aria-label="Address"
          placeholder={browser ? "Search or enter an address" : undefined}
          spellCheck={false}
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent text-center text-[12.5px] text-ink-muted outline-none focus:text-left focus:text-ink"
        />
      </form>
      <button
        aria-label="Sign out"
        className="press ml-1 flex shrink-0 items-center gap-1.5 rounded-[var(--radius-control)] px-2 py-1.5 text-[12.5px] font-medium text-ink-muted hover:bg-white/[0.06] hover:text-ink"
        onClick={() => void signOut()}
      >
        <LogOut className="size-4 sm:hidden" strokeWidth={1.7} aria-hidden />
        <span className="max-sm:hidden">Sign out</span>
      </button>
    </header>
  );
});
