export type SseEvent = { event: string; data: string };

export function createSseParser(onEvent: (e: SseEvent) => void) {
  let buffer = "";
  return (chunk: string) => {
    buffer += chunk.replace(/\r\n/g, "\n");
    let cut = buffer.indexOf("\n\n");
    while (cut !== -1) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      let event = "message";
      const data: string[] = [];
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
      }
      if (data.length) onEvent({ event, data: data.join("\n") });
      cut = buffer.indexOf("\n\n");
    }
  };
}

export function textDelta(e: SseEvent): string {
  if (e.event !== "content_block_delta") return "";
  const parsed = JSON.parse(e.data);
  return parsed?.delta?.type === "text_delta" ? parsed.delta.text : "";
}

export function streamError(e: SseEvent): string | null {
  if (e.event !== "error") return null;
  const parsed = JSON.parse(e.data);
  return parsed?.error?.message ?? "The model returned an error.";
}
