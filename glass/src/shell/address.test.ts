import { describe, expect, it } from "vitest";
import { pageUrl, parseAddress } from "./address";

describe("parseAddress", () => {
  it("resolves page names, with or without the scheme and a trailing slash", () => {
    expect(parseAddress("terminal")).toEqual({ page: "terminal" });
    expect(parseAddress("unkernel://claude/")).toEqual({ page: "claude" });
    expect(parseAddress("  Settings  ")).toEqual({ page: "settings" });
  });

  it("opens web addresses and bare domains", () => {
    expect(parseAddress("https://example.com/a?b=1")).toEqual({ url: "https://example.com/a?b=1" });
    expect(parseAddress("example.com")).toEqual({ url: "https://example.com" });
  });

  it("keeps ports and local hosts as addresses, not searches", () => {
    expect(parseAddress("localhost:3000")).toEqual({ url: "https://localhost:3000" });
    expect(parseAddress("example.com:8080/x")).toEqual({ url: "https://example.com:8080/x" });
    expect(parseAddress("192.168.1.1:8080")).toEqual({ url: "https://192.168.1.1:8080" });
  });

  it("searches anything else, including a removed page name", () => {
    expect(parseAddress("ls -la")).toEqual({ url: "https://www.google.com/search?q=ls%20-la" });
    expect(parseAddress("bandit")).toEqual({ url: "https://www.google.com/search?q=bandit" });
  });

  it("ignores an empty address", () => {
    expect(parseAddress("   ")).toBeNull();
  });
});

describe("pageUrl", () => {
  it("uses the browser's scheme", () => {
    expect(pageUrl("claude")).toBe("unkernel://claude");
  });
});
