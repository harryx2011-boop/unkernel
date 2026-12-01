import { describe, expect, it } from "vitest";
import { createSseParser, streamError, textDelta, type SseEvent } from "./sse";

describe("createSseParser", () => {
  it("joins events split across chunks", () => {
    const seen: SseEvent[] = [];
    const feed = createSseParser((e) => seen.push(e));
    feed('event: content_block_delta\ndata: {"delta":{"type":"text_delta","te');
    feed('xt":"hi"}}\n\nevent: ping\ndata: {}\n\n');
    expect(seen.map((e) => e.event)).toEqual(["content_block_delta", "ping"]);
    expect(textDelta(seen[0])).toBe("hi");
  });

  it("handles CRLF line endings", () => {
    const seen: SseEvent[] = [];
    createSseParser((e) => seen.push(e))('event: error\r\ndata: {"error":{"message":"overloaded"}}\r\n\r\n');
    expect(streamError(seen[0])).toBe("overloaded");
  });

  it("ignores deltas that are not text", () => {
    expect(textDelta({ event: "content_block_delta", data: '{"delta":{"type":"input_json_delta"}}' })).toBe("");
  });
});
