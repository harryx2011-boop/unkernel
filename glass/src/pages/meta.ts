import type { LucideIcon } from "lucide-react";
import { Globe2, MessageSquare, Settings, Terminal } from "lucide-react";

/** Metadata for the shell: no page components, so the address parser and
 *  tests can use it without pulling React pages or sqlite into the bundle. */
export type PageMeta = {
  id: string;
  label: string;
  icon: LucideIcon;
  description?: string;
  /** "full" pages own their layout (Browser, Claude); the rest get the card shell. */
  layout?: "full" | "card";
};

export const PAGE_META: PageMeta[] = [
  { id: "terminal", label: "Terminal", icon: Terminal },
  { id: "browser", label: "Browser", icon: Globe2, layout: "full" },
  { id: "claude", label: "Claude", icon: MessageSquare, layout: "full" },
  { id: "settings", label: "Settings", icon: Settings, description: "Keys, model and the machine." },
];
