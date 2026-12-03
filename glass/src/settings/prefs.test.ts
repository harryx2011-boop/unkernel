import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_MODEL } from "../ai/claude";
import { DEFAULT_PREFS, loadPrefs, savePrefs } from "./prefs";

const store = new Map<string, string>();

const storage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
  clear: () => store.clear(),
  key: (index: number) => [...store.keys()][index] ?? null,
  get length() {
    return store.size;
  },
};

beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", storage);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loadPrefs", () => {
  it("returns the defaults when nothing is stored", () => {
    expect(loadPrefs()).toEqual(DEFAULT_PREFS);
  });

  it("returns the defaults for garbage, without throwing", () => {
    store.set("glass.prefs", "{not json");
    expect(loadPrefs()).toEqual(DEFAULT_PREFS);
    store.set("glass.prefs", "null");
    expect(loadPrefs()).toEqual(DEFAULT_PREFS);
  });

  it("keeps a stored key, relay and settings", () => {
    store.set(
      "glass.prefs",
      JSON.stringify({ apiKey: "sk-ant-test", model: "claude-opus-5-5", wisp: "wss://relay.example/", shareTerminal: false }),
    );
    expect(loadPrefs()).toEqual({
      apiKey: "sk-ant-test",
      model: "claude-opus-5-5",
      wisp: "wss://relay.example/",
      shareTerminal: false,
    });
  });

  it("falls back when the stored model no longer exists", () => {
    store.set("glass.prefs", JSON.stringify({ apiKey: "sk-ant-test", model: "claude-2.0" }));
    expect(loadPrefs().model).toBe(DEFAULT_MODEL);
    expect(loadPrefs().apiKey).toBe("sk-ant-test");
  });

  it("ignores values of the wrong type", () => {
    store.set("glass.prefs", JSON.stringify({ apiKey: 42, wisp: {}, shareTerminal: "yes", model: null }));
    expect(loadPrefs()).toEqual(DEFAULT_PREFS);
  });
});

describe("savePrefs", () => {
  it("stores the preferences and reports success", () => {
    expect(savePrefs({ ...DEFAULT_PREFS, apiKey: "sk-ant-test" })).toBe(true);
    expect(loadPrefs().apiKey).toBe("sk-ant-test");
  });

  it("reports a refused write instead of throwing", () => {
    vi.stubGlobal("localStorage", {
      ...storage,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    });
    expect(() => savePrefs(DEFAULT_PREFS)).not.toThrow();
    expect(savePrefs(DEFAULT_PREFS)).toBe(false);
  });
});
