import { useEffect, useRef, useState } from "react";
import { ArrowUp, MessageSquare, Square, Trash2 } from "lucide-react";
import { Lattice } from "@/components/Lattice";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import type { PageProps } from "../pages/types";
import { ChatRail } from "./ChatRail";
import { streamChat, type ChatTurn } from "./claude";
import { addTurn, createChat, deleteChat, listChats, loadTurns, type ChatRow } from "./chatStore";
import { MessageBody } from "./MessageBody";

export function ChatPage({ prefs, setPrefs, vm, open, typeIntoTerminal, setModal }: PageProps) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatRow[]>([]);
  const [current, setCurrent] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const chatIdRef = useRef<number | null>(null);
  const lastAsk = useRef<{ base: ChatTurn[]; text: string; saved: boolean } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const openedFrom = useRef<HTMLElement | null>(null);

  const refresh = () => listChats().then(setChats, () => {});

  useEffect(() => {
    void refresh();
    return () => abort.current?.abort();
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [turns]);

  // While the phone drawer is open, the shell pauses shortcuts and inerts the top bar.
  useEffect(() => {
    setModal(listOpen);
    return () => setModal(false);
  }, [listOpen, setModal]);

  // Leaving the phone width must not leave the page inert behind a hidden drawer.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => mq.matches && setListOpen(false);
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // The phone chat list is a modal: move focus in, keep Tab inside, restore it.
  useEffect(() => {
    if (!listOpen) return;
    openedFrom.current = document.activeElement as HTMLElement | null;
    const root = drawer.current;
    const focusables = () =>
      Array.from(
        root?.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]") ?? [],
      );
    (root?.querySelector<HTMLElement>('button[aria-label="Close chat list"]') ?? focusables()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setListOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      openedFrom.current?.focus();
    };
  }, [listOpen]);

  if (!prefs.apiKey) {
    return (
      <div className="empty">
        <span className="empty-mark">
          <MessageSquare className="size-5" strokeWidth={1.6} aria-hidden />
        </span>
        <h2>Claude needs a key</h2>
        <p>It stays in this browser and goes only to api.anthropic.com.</p>
        <Button className="press mt-5" onClick={() => open("settings")}>
          Add your API key
        </Button>
      </div>
    );
  }

  async function send(base: ChatTurn[], text: string, alreadySaved = false) {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const stale = () => abort.current !== controller;
    const next: ChatTurn[] = [...base, { role: "user", content: text }];
    // Deltas are kept as pieces and joined once per painted frame. Growing one
    // string per token copied the whole reply thousands of times (megabytes of
    // garbage on a long answer); a frame is all the DOM can show anyway.
    const parts: string[] = [];
    let frame: number | null = null;
    const painted = () => {
      frame = null;
      if (!stale()) setTurns([...next, { role: "assistant", content: parts.join("") }]);
    };
    const stopPainting = () => {
      if (frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
    };
    let id = chatIdRef.current;
    lastAsk.current = { base, text, saved: alreadySaved };
    setError(null);
    setBusy(true);
    setTurns([...next, { role: "assistant", content: "" }]);
    try {
      if (id === null) {
        id = await createChat(text);
        chatIdRef.current = id;
        setCurrent(id);
        void refresh();
      }
      if (!alreadySaved) await addTurn(id, next[next.length - 1]);
      lastAsk.current.saved = true;
      await streamChat({
        apiKey: prefs.apiKey,
        model: prefs.model,
        turns: next,
        terminal: prefs.shareTerminal ? vm.tail() : undefined,
        signal: controller.signal,
        onText: (t) => {
          parts.push(t);
          if (!stale() && frame === null) frame = requestAnimationFrame(painted);
        },
      });
      stopPainting();
      const reply = parts.join("");
      await addTurn(id, { role: "assistant", content: reply });
      if (!stale()) setTurns([...next, { role: "assistant", content: reply }]);
      lastAsk.current = null;
    } catch (e) {
      stopPainting();
      const stopped = (e as Error).name === "AbortError";
      const reply = parts.join("");
      if (stopped && reply && id !== null) await addTurn(id, { role: "assistant", content: reply }).catch(() => {});
      if (stopped && reply) lastAsk.current = null;
      if (!stale()) {
        if (!stopped) setError((e as Error).message);
        // A stopped reply keeps what arrived; a failed one shows the question again.
        setTurns(stopped && reply ? [...next, { role: "assistant", content: reply }] : next);
      }
    } finally {
      stopPainting();
      if (!stale()) setBusy(false);
    }
  }

  function submit() {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    void send(turns, text);
  }

  function retry() {
    const ask = lastAsk.current;
    if (ask) void send(ask.base, ask.text, ask.saved);
  }

  function reset(id: number | null, rows: ChatTurn[]) {
    abort.current?.abort();
    abort.current = null;
    chatIdRef.current = id;
    setCurrent(id);
    lastAsk.current = null;
    setTurns(rows);
    setBusy(false);
    setError(null);
    setListOpen(false);
  }

  async function pick(row: ChatRow) {
    reset(row.id, await loadTurns(row.id));
  }

  async function remove() {
    if (current === null) return;
    await deleteChat(current);
    reset(null, []);
    void refresh();
  }

  const title = chats.find((c) => c.id === current)?.title ?? "New chat";
  const thinking = busy && turns.at(-1)?.role === "assistant" && !turns.at(-1)?.content;

  const rail = (
    <ChatRail
      title="Claude"
      rows={chats}
      current={current}
      query={query}
      onQuery={setQuery}
      onPick={pick}
      onNew={() => reset(null, [])}
      model={prefs.model}
      onModel={(model) => setPrefs({ ...prefs, model })}
    />
  );

  return (
    <div className="flex h-full min-h-0">
      <aside className="rail hidden w-[272px] shrink-0 lg:flex lg:flex-col" inert={listOpen || undefined}>
        {rail}
      </aside>

      {listOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Chats">
          <button aria-label="Close chat list" className="scrim absolute inset-0" onClick={() => setListOpen(false)} />
          <div ref={drawer} className="drawer rise absolute inset-y-0 left-0 flex w-[280px] flex-col">
            <ChatRail
              title="Chats"
              rows={chats}
              current={current}
              query={query}
              onQuery={setQuery}
              onPick={pick}
              onNew={() => reset(null, [])}
              model={prefs.model}
              onModel={(model) => setPrefs({ ...prefs, model })}
              onClose={() => setListOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col" inert={listOpen || undefined}>
        <header className="flex h-[52px] shrink-0 items-center gap-2 border-b border-line px-3 lg:px-6">
          <IconButton label="Chats" icon={<MessageSquare />} className="press lg:hidden" onClick={() => setListOpen(true)} />
          <h2 className="truncate text-[13px] font-semibold">{title}</h2>
          <div className="ml-auto flex items-center gap-1">
            {current !== null && <IconButton label="Delete chat" icon={<Trash2 />} onClick={remove} className="press" />}
          </div>
        </header>

        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[760px] px-5 py-8 lg:px-8">
            {turns.length === 0 && (
              <div className="empty">
                <span className="empty-mark">
                  <MessageSquare className="size-5" strokeWidth={1.6} aria-hidden />
                </span>
                <h2>Ask Claude</h2>
                <p>
                  Questions about a command, an error on screen, or the machine in front of you. Claude can read the last screen of
                  the terminal.
                </p>
              </div>
            )}
            <div className="space-y-6">
              {turns.map((t, i) =>
                t.role === "user" ? (
                  <p
                    key={i}
                    className="bubble-user ml-auto w-fit max-w-[85%] px-3.5 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap"
                  >
                    {t.content}
                  </p>
                ) : t.content ? (
                  <MessageBody key={i} text={t.content} onType={(c) => typeIntoTerminal(c)} />
                ) : null,
              )}
            </div>
            {thinking && (
              <div className="mt-6 flex items-center gap-3 text-[13px] text-ink-muted" role="status" aria-live="polite">
                <Lattice />
                Thinking
              </div>
            )}
            {error && (
              <div role="alert" className="mt-6 text-[13px] text-danger">
                {error}
                {error.startsWith("401") && (
                  <button
                    type="button"
                    className="press ml-2 underline underline-offset-2"
                    onClick={() => open("settings")}
                  >
                    Update the key
                  </button>
                )}
                <Button variant="ghost" size="sm" className="press ml-2" onClick={retry}>
                  Retry
                </Button>
              </div>
            )}
          </div>
        </div>

        <form
          className="mx-auto w-full max-w-[760px] px-4 pb-5 lg:px-8"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="composer">
            <textarea
              value={draft}
              rows={1}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), submit())}
              placeholder="Message Claude"
              aria-label="Message Claude"
              className="text-ink placeholder:text-ink-dim"
            />
            {busy ? (
              <IconButton
                label="Stop"
                icon={<Square />}
                variant="secondary"
                onClick={() => abort.current?.abort()}
                className="press"
              />
            ) : (
              <IconButton
                label="Send"
                shortcut="Enter"
                icon={<ArrowUp />}
                variant="default"
                type="submit"
                disabled={!draft.trim()}
                className="press"
              />
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
