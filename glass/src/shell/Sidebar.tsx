import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAGES } from "../pages/registry";
import type { VmStatus } from "../vm/useVm";

/* Brand marks from simple-icons (CC0), inked in currentColor: the room is
   achromatic, so the logos are too. */
const CHROME =
  "M12 0C8.21 0 4.831 1.757 2.632 4.501l3.953 6.848A5.454 5.454 0 0 1 12 6.545h10.691A12 12 0 0 0 12 0zM1.931 5.47A11.943 11.943 0 0 0 0 12c0 6.012 4.42 10.991 10.189 11.864l3.953-6.847a5.45 5.45 0 0 1-6.865-2.29zm13.342 2.166a5.446 5.446 0 0 1 1.45 7.09l.002.001h-.002l-5.344 9.257c.206.01.413.016.621.016 6.627 0 12-5.373 12-12 0-1.54-.29-3.011-.818-4.364zM12 16.364a4.364 4.364 0 1 1 0-8.728 4.364 4.364 0 0 1 0 8.728Z";
const ANTHROPIC =
  "M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z";
const GITHUB =
  "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";

const SHORTCUTS = [
  { label: "Chrome Remote Desktop", href: "https://remotedesktop.google.com/access", path: CHROME },
  { label: "Anthropic Console", href: "https://console.anthropic.com/", path: ANTHROPIC },
  { label: "Source on GitHub", href: "https://github.com/harryx2011-boop/unkernel", path: GITHUB },
];

const STATUS: Record<VmStatus["kind"], { text: string; dot: string }> = {
  booting: { text: "Starting", dot: "bg-ink-muted" },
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
      className={cn("ml-auto size-2 shrink-0 rounded-full shadow-[0_0_10px_currentColor]", s.dot)}
    />
  );
}

export function Sidebar({
  open,
  active,
  status,
  onVisit,
  onClose,
  onNewTab,
  onCloseDrawer,
}: {
  open: string[];
  active: string;
  status: VmStatus;
  onVisit: (page: string) => void;
  onClose: (page: string) => void;
  onNewTab: () => void;
  onCloseDrawer: () => void;
}) {
  const page = (id: string) => PAGES.find((p) => p.id === id);

  return (
    <aside
      aria-label="Browser sidebar"
      className="glass-panel glass-refract relative z-30 flex w-60 shrink-0 flex-col px-3 py-4 max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:w-[17rem] max-md:rounded-r-[20px] max-md:shadow-[0_40px_90px_-30px_rgba(0,0,0,.95)]"
    >
      <button
        aria-label="Close sidebar"
        onClick={onCloseDrawer}
        className="press absolute top-3 right-3 grid size-7 place-items-center rounded-full text-ink-muted hover:bg-white/10 hover:text-ink md:hidden"
      >
        <X className="size-4" />
      </button>

      <div className="grid grid-cols-3 gap-2 px-1">
        {SHORTCUTS.map((s) => (
          <a
            key={s.label}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            title={s.label}
            aria-label={s.label}
            className="glass-tile press grid aspect-square place-items-center rounded-[var(--radius-card)] text-ink/90 hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="size-[22px]" aria-hidden>
              <path d={s.path} fill="currentColor" />
            </svg>
          </a>
        ))}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-line px-2 pt-4 pb-2">
        <h2 className="text-[11px] font-medium tracking-[0.08em] text-ink-muted uppercase">Tabs</h2>
        <button className="press flex items-center gap-1 text-xs text-ink-muted hover:text-ink" onClick={onNewTab}>
          New tab <Plus className="size-3.5" />
        </button>
      </div>

      <ul className="min-h-0 space-y-1 overflow-y-auto">
        {open.map((id) => {
          const p = page(id);
          if (!p) return null;
          const on = id === active;
          return (
            <li
              key={id}
              className={cn(
                "group flex items-center rounded-[var(--radius-control)]",
                on ? "tab-on text-ground" : "text-ink-muted hover:bg-white/[0.055] hover:text-ink",
              )}
            >
              <button
                className="press flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-left text-sm font-medium"
                onClick={() => onVisit(id)}
                aria-current={on ? "page" : undefined}
              >
                <p.icon className="size-4 shrink-0" />
                <span className="truncate">{p.label}</span>
                {id === "terminal" && <StatusDot status={status} />}
              </button>
              {id !== "terminal" && (
                <button
                  aria-label={`Close ${p.label}`}
                  className={cn(
                    "press mr-1.5 grid size-6 place-items-center rounded-full",
                    on ? "hover:bg-black/10" : "opacity-0 group-hover:opacity-100 hover:bg-white/10 [@media(hover:none)]:opacity-100",
                  )}
                  onClick={() => onClose(id)}
                >
                  <X className="size-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <nav aria-label="Pages" className="mt-auto space-y-0.5 border-t border-line pt-3">
        {PAGES.map((p, i) => (
          <button
            key={p.id}
            className="press flex w-full items-center gap-2.5 rounded-[var(--radius-control)] px-3 py-2 text-sm text-ink-muted hover:bg-white/[0.055] hover:text-ink"
            onClick={() => onVisit(p.id)}
            title={`Alt+${i + 1}`}
          >
            <p.icon className="size-4" />
            {p.label}
          </button>
        ))}
      </nav>
    </aside>
  );
}
