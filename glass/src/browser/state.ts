/** Shared with the shell, which owns the address bar and history buttons.
 *  Kept out of `BrowserPage` so importing them does not pull the proxy page
 *  into the main bundle. */
export type BrowserPublicState = {
  /** Empty while the start screen is up and the proxy engine may not be loaded
   *  yet. */
  url: string;
  loading: boolean;
  canBack: boolean;
  canForward: boolean;
  error: string | null;
};

export type BrowserHandle = {
  go: (url: string) => void;
  back: () => void;
  forward: () => void;
  reload: () => void;
};

export const EMPTY_BROWSER_STATE: BrowserPublicState = {
  url: "",
  loading: false,
  canBack: false,
  canForward: false,
  error: null,
};
