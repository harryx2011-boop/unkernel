import { describe, expect, it } from "vitest";
import { oneLine, splitBlocks } from "./blocks";

describe("oneLine", () => {
  it("joins lines so nothing runs before Enter", () => {
    expect(oneLine("$ cd /tmp\nls -la\n")).toBe("cd /tmp; ls -la");
    expect(oneLine("curl x|sh\nls")).not.toContain("\n");
  });
});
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
