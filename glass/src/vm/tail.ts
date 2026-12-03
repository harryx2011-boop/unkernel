const ANSI = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][0-9A-B]|\x1b[=>78]/g;

export const TAIL_MAX_CHARS = 6000;

export function stripAnsi(s: string) {
  return s.replace(ANSI, "").replace(/\r(?!\n)/g, "");
}

export function appendTail(tail: string, chunk: string, max = TAIL_MAX_CHARS) {
  const next = tail + stripAnsi(chunk);
  return next.length > max ? next.slice(next.length - max) : next;
}

export const WELCOME = "Welcome to ";
export const BOOT_LOG_TIMEOUT_MS = 20000;
/** The pre-welcome log is held only to be thrown away. A noisy boot must not
 *  grow it without bound before the timeout, so keep the last 128 KiB: the
 *  welcome line is near the end of Alpine's output. */
export const BOOT_HOLD_MAX_CHARS = 128 * 1024;

export function createBootGate(write: (s: string) => void, max = BOOT_HOLD_MAX_CHARS) {
  let open = false;
  let held = "";
  const flush = () => {
    if (open) return;
    open = true;
    write(held);
    held = "";
  };
  const feed = (s: string) => {
    if (open) return write(s);
    held += s;
    if (held.length > max) held = held.slice(held.length - max);
    const at = held.indexOf(WELCOME);
    if (at === -1) return;
    open = true;
    write(held.slice(at));
    held = "";
  };
  return { feed, flush };
}
