import { useEffect, useRef } from "react";
import { GitBranch, MonitorSmartphone, Plus, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAGES, pageById } from "../pages/registry";
import type { VmStatus } from "../vm/useVm";

/* Shortcuts are line icons from Lucide: the room is achromatic, so the marks
   are too. Names live in the tooltip and the accessible label. */
const SHORTCUTS = [
  { label: "Chrome Remote Desktop", href: "https://remotedesktop.google.com/access", icon: MonitorSmartphone },
  { label: "Anthropic Console", href: "https://console.anthropic.com/", icon: Sparkles },
  { label: "Source on GitHub", href: "https://github.com/harryx2011-boop/unkernel", icon: GitBranch },
];

const STATUS: Record<VmStatus["kind"], { text: string; dot: string }> = {
  booting: { text: "Starting", dot: "bg-ink-dim" },
  running: { text: "Running", dot: "bg-ok" },
  stopped: { text: "Stopped", dot: "bg-danger" },
  failed: { text: "Failed", dot: "bg-danger" },
};

function StatusDot({ status }: { status: VmStatus }) {
  const s = STATUS[status.kind];
  return (
    <span
      role="status"
      aria-label={`Linux ${s.text}`}
      title={`Linux ${s.text}`}
      className={cn("ml-auto size-1.5 shrink-0 rounded-full", s.dot)}
    />
  );
}

export function Sidebar({
  overlay,
  open,
  active,
  status,
  onVisit,
  onClose,
  onNewTab,
  onCloseDrawer,
}: {
  overlay: boolean;
  open: string[];
  active: string;
  status: VmStatus;
  onVisit: (page: string) => void;
  onClose: (page: string) => void;
  onNewTab: () => void;
  onCloseDrawer: () => void;
}) {
  const root = useRef<HTMLElement>(null);

  // Below 768 px the sidebar is a modal drawer: focus moves in, Tab stays in.
  useEffect(() => {
    if (!overlay) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusables = () =>
      Array.from(root.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input:not([disabled])") ?? []).filter(
        (el) => el.offsetParent !== null,
      );
    root.current?.querySelector<HTMLElement>('button[aria-label="Close sidebar"]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      previous?.focus();
    };
  }, [overlay]);

  return (
    <aside
      ref={root}
      role={overlay ? "dialog" : undefined}
      aria-modal={overlay ? true : undefined}
      aria-label="Browser sidebar"
      className="rail relative z-30 flex w-[248px] shrink-0 flex-col px-3 py-4 max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:w-[280px] max-md:shadow-[0_30px_80px_-24px_rgba(0,0,0,0.9)]"
    >
      <button
        aria-label="Close sidebar"
        onClick={onCloseDrawer}
        className="press absolute top-4 right-3 grid size-7 place-items-center rounded-md text-ink-muted hover:bg-white/[0.06] hover:text-ink md:hidden"
      >
        <X className="size-4" />
      </button>

      <div className="brand-row">
        <span className="brand-dot" aria-hidden />
        <span className="brand-word">Glass</span>
        <span className="brand-tag max-md:hidden">aarch64</span>
      </div>

      <nav aria-label="Shortcuts" className="grid grid-cols-3 gap-2">
        {SHORTCUTS.map((s) => (
          <a
            key={s.label}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            title={s.label}
            aria-label={s.label}
            className="tile press grid h-10 place-items-center rounded-[var(--radius-control)]"
          >
            <s.icon className="size-[18px]" strokeWidth={1.6} aria-hidden />
          </a>
        ))}
      </nav>

      <div className="mt-6 flex items-center justify-between px-2 pb-2">
        <h2 className="text-[10.5px] font-medium tracking-[0.1em] text-ink-dim uppercase">Tabs</h2>
        <button className="press flex items-center gap-1 text-[11.5px] text-ink-muted hover:text-ink" onClick={onNewTab}>
          New tab
          <Plus className="size-3" aria-hidden />
        </button>
      </div>

      <ul className="min-h-0 space-y-px overflow-y-auto">
        {open.map((id) => {
          const p = pageById(id);
          if (!p) return null;
          const on = id === active;
          return (
            <li
              key={id}
              className={cn(
                "group flex items-center rounded-[var(--radius-control)]",
                on ? "tab-on" : "text-ink-muted hover:bg-white/[0.035] hover:text-ink",
              )}
            >
              <button
                className="press flex h-9 min-w-0 flex-1 items-center gap-2.5 px-2.5 text-left text-[13px] font-medium"
                onClick={() => onVisit(id)}
                aria-current={on ? "page" : undefined}
              >
                <p.icon className="size-4 shrink-0 opacity-80" strokeWidth={1.7} aria-hidden />
                <span className="truncate">{p.label}</span>
                {id === "terminal" && <StatusDot status={status} />}
              </button>
              {id !== "terminal" && (
                <button
                  aria-label={`Close ${p.label}`}
                  className="press mr-1 grid size-6 place-items-center rounded-md text-ink-muted opacity-0 hover:bg-white/[0.08] hover:text-ink group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                  onClick={() => onClose(id)}
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <nav aria-label="Pages" className="mt-auto border-t border-line pt-3">
        <h2 className="px-2 pb-1.5 text-[10.5px] font-medium tracking-[0.1em] text-ink-dim uppercase">Pages</h2>
        <div className="space-y-px">
          {PAGES.map((p, i) => {
            const on = p.id === active;
            return (
              <button
                key={p.id}
                className={cn(
                  "group press flex h-8 w-full items-center gap-2.5 rounded-[var(--radius-control)] px-2.5 text-[13px]",
                  on ? "bg-white/[0.045] text-ink" : "text-ink-muted hover:bg-white/[0.035] hover:text-ink",
                )}
                onClick={() => onVisit(p.id)}
                aria-current={on ? "page" : undefined}
                title={`Alt+${i + 1}`}
              >
                <p.icon className="size-4 opacity-80" strokeWidth={1.7} aria-hidden />
                {p.label}
                <span className="ml-auto font-mono text-[10px] text-ink-dim opacity-0 group-hover:opacity-100">
                  {i + 1}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </aside>
  );
}
