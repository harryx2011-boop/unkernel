import { DEFAULT_MODEL, MODELS } from "../ai/claude";

export type Prefs = {
  apiKey: string;
  model: string;
  wisp: string;
  shareTerminal: boolean;
};

const KEY = "glass.prefs";

/** Empty means this server's own relay (`/wisp/`); set a wss:// URL to use
 *  another one. */
export const DEFAULT_WISP = "";

export const DEFAULT_PREFS: Prefs = {
  apiKey: "",
  model: DEFAULT_MODEL,
  wisp: DEFAULT_WISP,
  shareTerminal: true,
};

const text = (value: unknown, fallback: string) => (typeof value === "string" ? value : fallback);

export function loadPrefs(): Prefs {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    if (!raw || typeof raw !== "object") return { ...DEFAULT_PREFS };
    const stored = raw as Record<string, unknown>;
    // An older build may have saved a model that no longer exists; sending it
    // makes every call fail with "model not found", which reads as a bad key.
    const model = text(stored.model, DEFAULT_MODEL);
    return {
      apiKey: text(stored.apiKey, ""),
      model: MODELS.some((m) => m.id === model) ? model : DEFAULT_MODEL,
      wisp: text(stored.wisp, DEFAULT_WISP),
      shareTerminal: typeof stored.shareTerminal === "boolean" ? stored.shareTerminal : DEFAULT_PREFS.shareTerminal,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

/** Storage is refused on managed school profiles and in private windows. That
 *  must not throw: the caller keeps the value in memory for this tab. */
export function savePrefs(p: Prefs): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
