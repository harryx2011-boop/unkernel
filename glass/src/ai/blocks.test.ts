import { describe, expect, it } from "vitest";
import { splitBlocks } from "./blocks";
import { titleFrom, TITLE_MAX } from "./chatStore";

describe("splitBlocks", () => {
  it("splits text and fenced code", () => {
    expect(splitBlocks("Try this:\n```sh\nls -la\n```\nThen read it.")).toEqual([
      { kind: "text", text: "Try this:" },
      { kind: "code", lang: "sh", code: "ls -la" },
      { kind: "text", text: "Then read it." },
    ]);
  });

  it("keeps an unclosed fence while streaming", () => {
    expect(splitBlocks("```bash\ncat read")).toEqual([{ kind: "code", lang: "bash", code: "cat read" }]);
  });
});

describe("titleFrom", () => {
  it("uses the first line and trims long titles", () => {
    expect(titleFrom("how do I\nsecond")).toBe("how do I");
    expect(titleFrom("x".repeat(100))).toHaveLength(TITLE_MAX);
  });
});
