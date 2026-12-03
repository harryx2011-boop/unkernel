import { describe, expect, it } from "vitest";
import { initialTabs, tabsReducer } from "./tabs";

const opened = (...pages: string[]) => pages.reduce((tabs, page) => tabsReducer(tabs, { type: "visit", page }), initialTabs("terminal"));

describe("tabsReducer", () => {
  it("starts with the terminal pinned and active", () => {
    expect(initialTabs("terminal")).toEqual({
      pinned: "terminal",
      open: ["terminal"],
      active: "terminal",
      history: ["terminal"],
      index: 0,
    });
  });

  it("opens a page once and moves history forward", () => {
    const tabs = opened("claude", "settings", "claude");
    expect(tabs.open).toEqual(["terminal", "claude", "settings"]);
    expect(tabs.active).toBe("claude");
    expect(tabs.history).toEqual(["terminal", "claude", "settings", "claude"]);
    expect(tabs.index).toBe(3);
  });

  it("goes back and forward without opening duplicate tabs", () => {
    const tabs = opened("claude", "settings");
    const back = tabsReducer(tabs, { type: "back" });
    expect(back.active).toBe("claude");
    expect(back.open).toEqual(["terminal", "claude", "settings"]);
    expect(tabsReducer(back, { type: "forward" }).active).toBe("settings");
    expect(tabsReducer(tabs, { type: "forward" })).toBe(tabs);
  });

  it("drops the forward history when a new page is visited", () => {
    const back = tabsReducer(opened("claude", "settings"), { type: "back" });
    const tabs = tabsReducer(back, { type: "visit", page: "settings" });
    expect(tabs.history).toEqual(["terminal", "claude", "settings"]);
    expect(tabsReducer(tabs, { type: "forward" })).toBe(tabs);
  });

  it("closes a page and falls back to the one on its left", () => {
    const tabs = opened("claude", "settings");
    const closed = tabsReducer(tabs, { type: "close", page: "settings" });
    expect(closed.open).toEqual(["terminal", "claude"]);
    expect(closed.active).toBe("claude");
  });

  it("never closes the pinned terminal", () => {
    const tabs = opened("claude");
    expect(tabsReducer(tabs, { type: "close", page: "terminal" })).toBe(tabs);
  });
});
