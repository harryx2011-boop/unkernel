import { describe, expect, it } from "vitest";
import { parseTarget } from "./parseTarget";

describe("parseTarget", () => {
  it("reads user@host with an optional port", () => {
    expect(parseTarget("bandit0@bandit.labs.overthewire.org:2220")).toEqual({ user: "bandit0", host: "bandit.labs.overthewire.org", port: 2220 });
    expect(parseTarget("root@10.0.0.2")).toEqual({ user: "root", host: "10.0.0.2", port: 22 });
  });

  it("accepts a pasted ssh prefix", () => {
    expect(parseTarget("ssh me@box.dev")?.host).toBe("box.dev");
  });

  it("rejects bad input", () => {
    expect(parseTarget("no-at-sign")).toBeNull();
    expect(parseTarget("a@b:70000")).toBeNull();
    expect(parseTarget("a@b;rm")).toBeNull();
  });
});
