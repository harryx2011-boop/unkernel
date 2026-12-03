import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { Globe2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getController, type ScramjetFrame } from "./scramjet";
import { normalizeTarget } from "./url";

export type BrowserPublicState = {
  /** Empty while the start screen is up and the proxy engine may not be loaded
   *  yet. */
  url: string;
  loading: boolean;
  canBack: boolean;
  canForward: boolean;
  error: string | null;
};

export type BrowserHandle = {
  go: (url: string) => void;
  back: () => void;
  forward: () => void;
  reload: () => void;
};

type Props = {
  /** The URL to open. The counter changes when the shell asks again (even for
   *  the same target). */
  initial: { url: string; nonce: number };
  /** The Wisp relay for this frame; empty means this origin's relay. */
  wisp: string;
  register: (handle: BrowserHandle | null) => void;
  onState: (state: BrowserPublicState) => void;
};

const EMPTY: BrowserPublicState = {
  url: "",
  loading: false,
  canBack: false,
  canForward: false,
  error: null,
};
const TIMEOUT_MS = 30_000;
const MAX_HISTORY = 50;

const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** A typed `https://host` and the frame's `https://host/` are the same page.
 *  Storing one form keeps Back from landing on the page twice. */
const canonical = (url: string): string => {
  try {
    return new URL(url).href;
  } catch {
    return url;
  }
};

export function BrowserPage({ initial, wisp, register, onState }: Props): ReactElement {
  const [state, setState] = useState<BrowserPublicState>(() => ({ ...EMPTY, url: initial.url }));
  const [bootNonce, setBootNonce] = useState(0);
  /** The empty start screen covers the frame until the first proxied document
   *  loads, so a slow bundle download never shows a blank white pane. */
  const [showEmpty, setShowEmpty] = useState(() => !initial.url);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const frameRef = useRef<ScramjetFrame | null>(null);
  const stateRef = useRef<BrowserPublicState>(state);
  const pendingRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const historyRef = useRef<string[]>([]);
  const indexRef = useRef(-1);
  const onStateRef = useRef(onState);
  const registerRef = useRef(register);
  const initialRef = useRef(initial);
  const lastNonce = useRef(initial.nonce);

  useEffect(() => {
    onStateRef.current = onState;
  }, [onState]);

  useEffect(() => {
    registerRef.current = register;
  }, [register]);

  /** The iframe's load event and the shell both arrive here. */
  const commit = useCallback((patch: Partial<BrowserPublicState>) => {
    const next = { ...stateRef.current, ...patch };
    stateRef.current = next;
    setState(next);
    onStateRef.current(next);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const armTimer = useCallback(() => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      if (!stateRef.current.loading) return;
      commit({ loading: false, error: "The page took too long to load. Check the address, or try another relay." });
    }, TIMEOUT_MS);
  }, [clearTimer, commit]);

  const remember = useCallback(
    (url: string) => {
      const history = historyRef.current;
      history.length = indexRef.current + 1;
      if (history[history.length - 1] !== url) history.push(url);
      if (history.length > MAX_HISTORY) history.shift();
      indexRef.current = history.length - 1;
      commit({ canBack: indexRef.current > 0, canForward: false });
    },
    [commit],
  );

  /** Read the target back out of the proxy URL (the frame stays same-origin,
   *  so this works without reaching into the proxied document). Returns false
   *  for about:blank and for anything that is not a proxied http(s) page. */
  const syncFromFrame = useCallback((): boolean => {
    const frame = frameRef.current;
    const iframe = iframeRef.current;
    if (!frame || !iframe) return false;

    let href = "";
    try {
      href = iframe.contentWindow?.location.href ?? "";
    } catch {
      return false;
    }
    if (!href || href === "about:blank") return false;

    let pathname = "";
    try {
      pathname = new URL(href).pathname;
    } catch {
      return false;
    }

    let prefix = frame.prefix;
    if (!prefix) return false;
    if (!prefix.startsWith("/")) {
      try {
        prefix = new URL(prefix, location.href).pathname;
      } catch {
        return false;
      }
    }
    if (!prefix.endsWith("/")) prefix += "/";
    if (!pathname.startsWith(prefix)) return false;

    const encoded = pathname.slice(prefix.length);
    if (!encoded) return false;

    let target = "";
    try {
      target = decodeURIComponent(encoded);
    } catch {
      return false;
    }
    if (!/^https?:\/\//i.test(target)) return false;

    const current = historyRef.current[indexRef.current] ?? "";
    if (current !== target) {
      if (canonical(current) === canonical(target)) historyRef.current[indexRef.current] = target;
      else remember(target);
    }
    pendingRef.current = target;
    commit({ url: target });
    return true;
  }, [commit, remember]);

  /** Show a URL without touching this page's history. Back/forward, retry and
   *  the first boot all go through here; the frame's own history is never
   *  trusted, because a relay change rebuilds it. */
  const open = useCallback(
    (target: string) => {
      pendingRef.current = target;
      commit({ url: target, loading: true, error: null });

      const frame = frameRef.current;
      if (!frame) {
        // The engine is not loaded yet (the start screen needs none); the boot
        // effect picks this target up.
        setBootNonce((n) => n + 1);
        return;
      }
      try {
        frame.go(target);
      } catch (error) {
        clearTimer();
        commit({ loading: false, error: describe(error) });
        return;
      }
      armTimer();
    },
    [armTimer, clearTimer, commit],
  );

  const navigate = useCallback(
    (input: string) => {
      const target = canonical(normalizeTarget(input));
      if (!target) return;
      remember(target);
      open(target);
    },
    [open, remember],
  );

  const handleLoad = useCallback(() => {
    if (!frameRef.current) return;
    const synced = syncFromFrame();
    if (!synced) {
      let href = "";
      try {
        href = iframeRef.current?.contentWindow?.location.href ?? "";
      } catch {
        href = "";
      }
      if (!href || href === "about:blank") return;
    }
    clearTimer();
    setShowEmpty(false);
    commit({ loading: false, error: null });
  }, [clearTimer, commit, syncFromFrame]);

  /** Back and forward differ only in the step; the page itself is opened by
   *  URL so it does not depend on the frame's history. */
  const step = useCallback(
    (delta: -1 | 1) => {
      const next = indexRef.current + delta;
      if (next < 0 || next >= historyRef.current.length) return;
      indexRef.current = next;
      const target = historyRef.current[next];
      const canBack = next > 0;
      const canForward = next < historyRef.current.length - 1;
      open(target);
      commit({ canBack, canForward });
    },
    [commit, open],
  );

  const back = useCallback(() => step(-1), [step]);
  const forward = useCallback(() => step(1), [step]);

  /** Retry reuses the frame when it exists: a second `createFrame` on the same
   *  iframe would stay in the controller's frame list for good. */
  const retry = useCallback(() => {
    const url = stateRef.current.url;
    if (!url) return;
    if (frameRef.current) {
      open(url);
      return;
    }
    pendingRef.current = url;
    clearTimer();
    commit({ loading: true, error: null });
    setBootNonce((n) => n + 1);
  }, [clearTimer, commit, open]);

  const reload = useCallback(() => {
    const frame = frameRef.current;
    if (!frame) {
      retry();
      return;
    }
    commit({ loading: true, error: null });
    armTimer();
    try {
      frame.reload();
    } catch (error) {
      clearTimer();
      commit({ loading: false, error: describe(error) });
    }
  }, [armTimer, clearTimer, commit, retry]);

  const handle = useMemo<BrowserHandle>(
    () => ({ go: (url) => navigate(url), back, forward, reload }),
    [navigate, back, forward, reload],
  );

  useEffect(() => {
    registerRef.current(handle);
    return () => registerRef.current(null);
  }, [handle]);

  // The first boot uses the location present at mount; later shell requests
  // arrive through the nonce effect below.
  useEffect(() => {
    initialRef.current = initial;
  }, [initial]);

  useEffect(() => {
    let cancelled = false;
    let frame: ScramjetFrame | null = null;
    let controller: Awaited<ReturnType<typeof getController>> | null = null;
    const iframe = iframeRef.current;
    if (!iframe) return;

    // The start screen needs no proxy engine. Starting it here would download
    // the Scramjet and libcurl bundles (and hold a controller) before the user
    // has asked for a single page.
    if (!pendingRef.current && !initialRef.current.url) {
      clearTimer();
      setShowEmpty(true);
      commit({ url: "", loading: false, error: null });
      return;
    }

    const boot = async () => {
      commit({ loading: true, error: null });
      try {
        controller = await getController(wisp);
        if (cancelled) return;
        frame = controller.createFrame(iframe);
        frameRef.current = frame;
        iframe.addEventListener("load", handleLoad);

        const target = pendingRef.current ?? initialRef.current.url;
        pendingRef.current = null;
        if (target) open(target);
        else {
          clearTimer();
          setShowEmpty(true);
          commit({ url: "", loading: false, error: null });
        }
      } catch (error) {
        if (cancelled) return;
        clearTimer();
        commit({ loading: false, error: describe(error) });
      }
    };

    void boot();

    return () => {
      cancelled = true;
      iframe.removeEventListener("load", handleLoad);
      clearTimer();
      // A retry or a relay change should resume the page that was on screen.
      pendingRef.current = stateRef.current.url || pendingRef.current;
      if (frameRef.current === frame) frameRef.current = null;
      if (frame) {
        const list = controller?.frames;
        const at = list ? list.indexOf(frame) : -1;
        if (list && at >= 0) list.splice(at, 1);
        try {
          frame.element.src = "about:blank";
        } catch {
          // The frame is already gone.
        }
      }
    };
  }, [bootNonce, wisp, clearTimer, commit, handleLoad, open]);

  useEffect(() => {
    if (initial.nonce === lastNonce.current) return;
    lastNonce.current = initial.nonce;
    navigate(initial.url);
  }, [initial.nonce, initial.url, navigate]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-ground">
      <div className="relative min-h-0 flex-1 overflow-hidden bg-white">
        <iframe
          ref={iframeRef}
          title="Proxied page"
          className="h-full w-full border-0 bg-white"
          allow="clipboard-read; clipboard-write; fullscreen"
          referrerPolicy="no-referrer"
        />
        {showEmpty && !state.error && <EmptyState />}
        {state.error && <ErrorState message={state.error} onRetry={retry} />}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-ground p-6">
      <div className="max-w-[380px] text-center">
        <div className="empty-mark mx-auto">
          <Globe2 className="size-5" strokeWidth={1.6} aria-hidden />
        </div>
        <h2 className="mt-4 text-[15px] font-semibold tracking-[-0.015em]">A browser through the relay</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-muted text-pretty">
          Type an address above. Pages are fetched and rewritten by Scramjet over your Wisp relay, so the
          destination never sees this tab directly.
        </p>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="absolute inset-0 z-10 grid place-items-center overflow-y-auto bg-ground p-6">
      <div className="card w-[min(430px,100%)] p-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 text-danger">
            <TriangleAlert className="size-4" strokeWidth={1.7} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold">This page did not load</h2>
            <p role="alert" className="mt-1 text-[12.5px] leading-relaxed break-words text-ink-muted">
              {message}
            </p>
            <Button variant="secondary" className="press mt-4 h-8" onClick={onRetry}>
              Try again
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
