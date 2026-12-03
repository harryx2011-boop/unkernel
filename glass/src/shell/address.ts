import { normalizeTarget } from "../browser/url";
import { PAGE_META } from "../pages/meta";

/** What the address bar shows when you are on a page. */
export const pageUrl = (page: string) => `unkernel://${page}`;

/** Page names accepted in the address bar: the id, or the label in any case. */
const PAGE_ALIASES: Record<string, string> = Object.fromEntries(
  PAGE_META.flatMap((page) => [
    [page.id, page.id],
    [page.label.toLowerCase(), page.id],
  ]),
);

/** Resolve typed input: a page, a web address, a bare host (with any port), or
 *  a search. Host detection lives in `normalizeTarget` so the shell and the
 *  Browser frame cannot disagree about what an address is. */
export function parseAddress(input: string): { page: string } | { url: string } | null {
  const text = input.trim();
  if (!text) return null;
  const name = text.replace(/^unkernel:\/\//i, "").replace(/\/+$/, "").toLowerCase();
  if (PAGE_ALIASES[name]) return { page: PAGE_ALIASES[name] };
  return { url: normalizeTarget(text) };
}
