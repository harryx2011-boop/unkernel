import { Button } from "@/components/ui/button";
import type { VmStatus } from "../vm/useVm";

export function BootNotice({ status, onReboot }: { status: VmStatus; onReboot: () => void }) {
  if (status.kind === "running" || status.kind === "booting") return null;
  const failed = status.kind === "failed";
  return (
    <div role="alert" className="glass absolute top-1/2 left-1/2 z-10 w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-sheet)] p-6">
      <h2 className="text-base font-semibold">{failed ? "Linux could not start" : "Linux stopped"}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {failed
          ? `${status.message}. unkernel needs Chrome or Edge 137 or newer.`
          : `The machine shut down (${status.reason}). Your files are kept.`}
      </p>
      <Button className="press mt-4" onClick={onReboot}>
        Start Linux again
      </Button>
    </div>
  );
}
