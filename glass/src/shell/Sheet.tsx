import { useState } from "react";
import { X } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { PANELS } from "../panels/registry";
import type { PanelDef, PanelProps } from "../panels/types";

export function Sheet({ panel, onClose, props }: { panel: PanelDef | null; onClose: () => void; props: PanelProps }) {
  const open = panel !== null;
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  if (panel && !opened.has(panel.id)) setOpened(new Set(opened).add(panel.id));

  return (
    <aside
      aria-label={panel?.label ?? "Panel"}
      aria-hidden={!open}
      inert={!open}
      data-open={open}
      className="sheet glass glass-liquid fixed top-4 right-4 bottom-24 z-10 flex w-[min(420px,calc(100vw-2rem))] flex-col rounded-[var(--radius-sheet)]"
    >
      <header className="flex items-center justify-between px-5 pt-4 pb-2">
        <h2 className="text-base font-semibold [font-family:var(--font-display)]">{panel?.label}</h2>
        <IconButton label="Close" shortcut="Esc" icon={<X />} onClick={onClose} className="press" />
      </header>
      {PANELS.filter((p) => opened.has(p.id)).map((p) => (
        <div key={p.id} hidden={p.id !== panel?.id} className="min-h-0 flex-1">
          <p.component {...props} />
        </div>
      ))}
    </aside>
  );
}
