import type { ComponentType } from "react";
import type { PageMeta } from "./meta";
import type { BrowserHandle, BrowserPublicState } from "../browser/BrowserPage";
import type { Prefs } from "../settings/prefs";
import type { Vm } from "../vm/useVm";

export type PageProps = {
  vm: Vm;
  prefs: Prefs;
  /** Returns false when the browser refused to persist (the value still
   *  applies to this session). */
  setPrefs: (p: Prefs) => boolean;
  open: (id: string) => void;
  typeIntoTerminal: (text: string, run?: boolean) => void;
  /** Tells the shell that a full-screen modal (the phone chat list) is open. */
  setModal: (open: boolean) => void;
  /** The one Browser page: the shell owns its address bar and history buttons. */
  browser: {
    initial: { url: string; home: boolean; nonce: number };
    wisp: string;
    register: (handle: BrowserHandle | null) => void;
    onState: (state: BrowserPublicState) => void;
  };
};

export type PageDef = PageMeta & {
  /** Terminal has no component: it is the live machine underneath. */
  component?: ComponentType<PageProps>;
};
