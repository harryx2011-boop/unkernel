import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";
import { PANELS } from "../panels/registry";
import type { VmStatus } from "../vm/useVm";

const STATUS_TEXT: Record<VmStatus["kind"], string> = {
  booting: "Starting Linux",
  running: "Alpine Linux",
  stopped: "Linux stopped",
  failed: "Linux failed to start",
};

export function Dock({ active, onPick, status }: { active: string | null; onPick: (id: string) => void; status: VmStatus }) {
  return (
    <nav
      aria-label="Panels"
      className="glass glass-liquid fixed bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full py-1.5 pr-1.5 pl-4"
    >
      <span className="mr-2 flex items-center gap-2 text-[13px] whitespace-nowrap text-muted-foreground" role="status" aria-label={STATUS_TEXT[status.kind]}>
        <span
          aria-hidden
          className={cn(
            "size-2 rounded-full",
            status.kind === "running" && "bg-ok",
            status.kind === "booting" && "bg-primary",
            (status.kind === "failed" || status.kind === "stopped") && "bg-destructive",
          )}
        />
        <span className="max-sm:hidden">{STATUS_TEXT[status.kind]}</span>
      </span>
      {PANELS.map((p) => (
        <IconButton
          key={p.id}
          label={p.label}
          shortcut={p.shortcut}
          side="top"
          size="lg"
          icon={<p.icon />}
          aria-pressed={active === p.id}
          onClick={() => onPick(p.id)}
          className={cn("press rounded-full", active === p.id && "bg-accent text-foreground")}
        />
      ))}
    </nav>
  );
}
