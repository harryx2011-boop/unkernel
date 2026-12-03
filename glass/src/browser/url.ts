const ABSOLUTE_HTTP = /^https?:\/\/\S+$/i;

/** localhost, an IPv4 literal, or a dotted host, with an optional port and
 *  path. A bare host is the only thing that gets https://; everything else is
 *  a search, so a sentence with a dot in it does not become a hostname. */
const BARE_HOST =
  /^(?:localhost|(?:\d{1,3}\.){3}\d{1,3}|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,})(?::\d{1,5})?(?:[/?#]\S*)?$/i;

export const SEARCH_URL = "https://www.google.com/search?q=";

/** The URL the browser should open for what was typed in an address bar. */
export function normalizeTarget(input: string): string {
  const text = input.trim();
  if (!text) return "";
  if (ABSOLUTE_HTTP.test(text)) return text;
  if (text.startsWith("//")) return `https:${text}`;
  if (BARE_HOST.test(text)) return `https://${text}`;
  return `${SEARCH_URL}${encodeURIComponent(text)}`;
}
