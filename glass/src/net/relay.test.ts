import { describe, expect, it } from "vitest";
import { relayUrl } from "./relay";

describe("relayUrl", () => {
  it("uses the site's own relay when the field is empty", () => {
    expect(relayUrl("", "https://glass.example/some/page")).toBe("wss://glass.example/wisp/");
    expect(relayUrl("   ", "http://localhost:3000/")).toBe("ws://localhost:3000/wisp/");
  });

  it("keeps an explicit relay, and only a wss/ws URL counts as one", () => {
    expect(relayUrl("wss://wisp.mercurywork.shop/", "https://glass.example/")).toBe("wss://wisp.mercurywork.shop/");
    expect(relayUrl("ws://127.0.0.1:8080/wisp/", "https://glass.example/")).toBe("ws://127.0.0.1:8080/wisp/");
    expect(relayUrl("wisp.example", "https://glass.example/")).toBe("wss://glass.example/wisp/");
  });
});
