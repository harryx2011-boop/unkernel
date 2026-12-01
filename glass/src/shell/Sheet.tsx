import { X } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import type { PanelDef, PanelProps } from "../panels/types";

export function Sheet({ panel, onClose, props }: { panel: PanelDef | null; onClose: () => void; props: PanelProps }) {
  const open = panel !== null;
  const Body = panel?.component;
  return (
    <aside
      aria-label={panel?.label ?? "Panel"}
      aria-hidden={!open}
      data-open={open}
      className="sheet glass glass-liquid fixed top-4 right-4 bottom-24 z-10 flex w-[min(420px,calc(100vw-2rem))] flex-col rounded-[var(--radius-sheet)]"
    >
      <header className="flex items-center justify-between px-5 pt-4 pb-2">
        <h2 className="text-base font-semibold [font-family:var(--font-display)]">{panel?.label}</h2>
        <IconButton label="Close" shortcut="Esc" icon={<X />} onClick={onClose} className="press" />
      </header>
      <div className="min-h-0 flex-1">{Body && <Body {...props} />}</div>
    </aside>
  );
}
