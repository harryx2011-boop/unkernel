import { DEFAULT_MODEL } from "../ai/claude";

export type Prefs = {
  apiKey: string;
  model: string;
  wisp: string;
  shareTerminal: boolean;
};

const KEY = "glass.prefs";

export const DEFAULT_WISP = "wss://wisp.mercurywork.shop/";

export const DEFAULT_PREFS: Prefs = {
  apiKey: "",
  model: DEFAULT_MODEL,
  wisp: DEFAULT_WISP,
  shareTerminal: true,
};

export function loadPrefs(): Prefs {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(p: Prefs) {
  localStorage.setItem(KEY, JSON.stringify(p));
}
