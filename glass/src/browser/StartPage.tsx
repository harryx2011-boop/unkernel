import { useEffect, useRef, useState } from "react";
import { ArrowRight, Search, ShieldCheck } from "lucide-react";
import { AsciiBackdrop } from "./AsciiBackdrop";
import { SEARCH_URL, normalizeTarget } from "./url";

/** The usual first stops; a monogram stands in for a favicon so nothing is
 *  fetched from the destination until a page actually opens. */
const SHORTCUTS = [
  { label: "YouTube", host: "youtube.com" },
  { label: "Discord", host: "discord.com" },
  { label: "Reddit", host: "reddit.com" },
  { label: "Twitch", host: "twitch.tv" },
  { label: "Spotify", host: "open.spotify.com" },
  { label: "Wikipedia", host: "wikipedia.org" },
  { label: "GitHub", host: "github.com" },
  { label: "X", host: "x.com" },
] as const;

export function StartPage({ onGo, wisp }: { onGo: (input: string) => void; wisp: string }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const kind = text.trim() && !normalizeTarget(text).startsWith(SEARCH_URL) ? "Open" : "Search";

  // A phone keyboard on load would cover the shortcuts; a desktop pointer is
  // already headed for the bar.
  useEffect(() => {
    if (!window.matchMedia("(max-width: 767px)").matches) input.current?.focus();
  }, []);

  return (
    <section className="start" aria-labelledby="start-title">
      <AsciiBackdrop />

      <div className="start-inner rise">
        <p className="start-eyebrow">
          <span className="start-dot" aria-hidden />
          Glass · proxied browser
        </p>
        <h1 id="start-title" className="start-title">
          The web, unblocked.
        </h1>
        <p className="start-sub">
          Pages are fetched and rewritten by Scramjet on this server's relay. The filter sees one host, not the sites you
          open, and there is nothing to install.
        </p>

        <form
          className="start-bar"
          onSubmit={(e) => {
            e.preventDefault();
            const value = text.trim();
            if (value) onGo(value);
          }}
        >
          <Search className="size-4 shrink-0" strokeWidth={1.8} aria-hidden />
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search or enter an address"
            aria-label="Search or enter an address"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
          />
          <span className="start-kind" aria-hidden>
            {kind}
          </span>
          <button type="submit" className="start-go press" aria-label="Open" disabled={!text.trim()}>
            <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
          </button>
        </form>

        <div className="start-shortcuts">
          <p className="start-label">Shortcuts</p>
          <div className="start-grid">
            {SHORTCUTS.map((site) => (
              <button key={site.host} type="button" className="start-tile press" onClick={() => onGo(site.host)}>
                <span className="start-mark" aria-hidden>
                  {site.label[0]}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[12.5px] font-medium">{site.label}</span>
                  <span className="start-host block truncate font-mono text-[10.5px]">{site.host}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <p className="start-foot">
          <ShieldCheck className="size-3.5" strokeWidth={1.7} aria-hidden />
          {wisp ? `Custom relay · ${wisp.replace(/^wss?:\/\//, "")}` : "Relay on this server"} · Scramjet 2
        </p>
      </div>
    </section>
  );
}
