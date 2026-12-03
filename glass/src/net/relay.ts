const ABSOLUTE_WISP = /^wss?:\/\/\S+$/i;

/** The Wisp endpoint both the machine and the proxy use: the configured relay,
 *  or this server's own `/wisp/` when the field is empty. */
export function relayUrl(wisp: string, base: string = location.href): string {
  const text = wisp.trim();
  if (ABSOLUTE_WISP.test(text)) return text;
  const url = new URL(base);
  const scheme = url.protocol === "https:" ? "wss:" : "ws:";
  return `${scheme}//${url.host}/wisp/`;
}
