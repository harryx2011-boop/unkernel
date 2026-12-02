import type { ComponentType } from "react";
import type { LucideIcon } from "lucide-react";
import type { Prefs } from "../settings/prefs";
import type { Vm } from "../vm/useVm";

export type PageProps = {
  vm: Vm;
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  open: (id: string) => void;
  typeIntoTerminal: (text: string, run?: boolean) => void;
};

export type PageDef = {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Terminal has no component: it is the live machine underneath. */
  component?: ComponentType<PageProps>;
};
