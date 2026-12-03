import { describe, expect, it } from "vitest";
import { normalizeTarget } from "./url";

describe("normalizeTarget", () => {
  it("keeps an absolute http(s) URL", () => {
    expect(normalizeTarget("https://example.com/a?b=1#c")).toBe("https://example.com/a?b=1#c");
    expect(normalizeTarget("http://example.com")).toBe("http://example.com");
  });

  it("adds https to a bare host", () => {
    expect(normalizeTarget("example.com")).toBe("https://example.com");
    expect(normalizeTarget("example.com:8080/x")).toBe("https://example.com:8080/x");
    expect(normalizeTarget("localhost:3000")).toBe("https://localhost:3000");
    expect(normalizeTarget("127.0.0.1:8080")).toBe("https://127.0.0.1:8080");
    expect(normalizeTarget("  sub.example.co.uk  ")).toBe("https://sub.example.co.uk");
  });

  it("turns anything else into a search", () => {
    expect(normalizeTarget("hello world")).toBe("https://www.google.com/search?q=hello%20world");
    expect(normalizeTarget("what is 2+2?")).toBe("https://www.google.com/search?q=what%20is%202%2B2%3F");
  });

  it("returns empty for empty input", () => {
    expect(normalizeTarget("   ")).toBe("");
  });

  it("does not treat a bad scheme or a trailing dot as a host", () => {
    expect(normalizeTarget("ftp://example.com")).toBe("https://www.google.com/search?q=ftp%3A%2F%2Fexample.com");
    expect(normalizeTarget("example.")).toBe("https://www.google.com/search?q=example.");
  });
});
