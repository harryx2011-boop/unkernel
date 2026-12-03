import type { PageProps } from "../pages/types";
import { BrowserPage } from "./BrowserPage";

/** The page registry's adapter: the shell's TopBar drives the Browser's
 *  address and history; the Browser renders the frame, the start screen and
 *  the error card. */
export function BrowserRoute({ browser }: PageProps) {
  return <BrowserPage {...browser} />;
}
