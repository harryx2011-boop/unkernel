import { useEffect, useRef, useState } from "react";
import { ArrowUp, MessageSquare, Plus, Search, Square, Trash2, X } from "lucide-react";
import { Lattice } from "@/components/Lattice";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";
import type { PageProps } from "../pages/types";
import { MODELS, streamChat, type ChatTurn } from "./claude";
import { addTurn, createChat, deleteChat, listChats, loadTurns, type ChatRow } from "./chatStore";
import { MessageBody } from "./MessageBody";

function Chats({
  rows,
  current,
  query,
  onQuery,
  onPick,
  onNew,
  model,
  onModel,
}: {
  rows: ChatRow[];
  current: number | null;
  query: string;
  onQuery: (q: string) => void;
  onPick: (r: ChatRow) => void;
  onNew: () => void;
  model: string;
  onModel: (m: string) => void;
}) {
  const shown = rows.filter((r) => r.title.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <h1 className="px-5 pt-5 text-lg leading-tight font-semibold">Claude</h1>
      <label className="field mx-4 mt-4 flex items-center gap-2 px-3">
        <Search className="size-3.5 text-ink-muted" aria-hidden />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search chats"
          aria-label="Search chats"
          className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-muted"
        />
      </label>
      <div className="mt-4 flex items-center justify-between border-t border-line px-5 pt-4 pb-2">
        <h2 className="text-[11px] font-medium tracking-[0.08em] text-ink-muted uppercase">Chats</h2>
        <button className="press flex items-center gap-1 text-xs text-ink-muted hover:text-ink" onClick={onNew}>
          New <Plus className="size-3.5" />
        </button>
      </div>
      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3">
        {shown.length === 0 && (
          <li className="px-2 py-2 text-sm text-ink-muted">{rows.length ? "No chat matches." : "No chats yet."}</li>
        )}
        {shown.map((r) => (
          <li key={r.id}>
            <button
              className={cn(
                "press flex w-full items-center gap-2.5 rounded-[var(--radius-control)] px-2 py-2 text-left text-sm",
                r.id === current
                  ? "bg-white/[0.075] text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]"
                  : "text-ink-muted hover:bg-white/[0.045] hover:text-ink",
              )}
              onClick={() => onPick(r)}
            >
              <MessageSquare className="size-4 shrink-0" />
              <span className="truncate">{r.title}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="border-t border-line p-4">
        <select
          value={model}
          onChange={(e) => onModel(e.target.value)}
          aria-label="Model"
          className="field h-10 w-full px-3 text-sm font-medium outline-none"
        >
          {MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}

export function ChatPage({ prefs, setPrefs, vm, open, typeIntoTerminal }: PageProps) {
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

  const refresh = () => listChats().then(setChats, () => {});

  useEffect(() => {
    void refresh();
    return () => abort.current?.abort();
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [turns]);

  if (!prefs.apiKey) {
    return (
      <div className="mx-auto mt-16 max-w-md px-6">
        <h1 className="text-lg leading-tight font-semibold">Claude</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Claude needs an Anthropic API key. It stays in this browser and goes only to api.anthropic.com.
        </p>
        <Button className="press mt-4" onClick={() => open("settings")}>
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
    let reply = "";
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
          reply += t;
          if (!stale()) setTurns([...next, { role: "assistant", content: reply }]);
        },
      });
      await addTurn(id, { role: "assistant", content: reply });
      lastAsk.current = null;
    } catch (e) {
      const stopped = (e as Error).name === "AbortError";
      if (stopped && reply && id !== null) await addTurn(id, { role: "assistant", content: reply }).catch(() => {});
      if (stopped && reply) lastAsk.current = null;
      if (!stale()) {
        if (!stopped) setError((e as Error).message);
        if (!stopped || !reply) setTurns(next);
      }
    } finally {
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
    <Chats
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
      <aside className="glass-panel hidden w-64 shrink-0 flex-col border-r border-line md:flex">{rail}</aside>

      {listOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button aria-label="Close chats" className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={() => setListOpen(false)} />
          <div className="glass-drawer glass-refract rise absolute inset-y-0 left-0 flex w-[17rem] flex-col">
            <button
              aria-label="Close chats"
              onClick={() => setListOpen(false)}
              className="press absolute top-4 right-3 grid size-7 place-items-center rounded-full text-ink-muted hover:bg-white/10 hover:text-ink"
            >
              <X className="size-4" />
            </button>
            {rail}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4 md:px-6">
          <MessageSquare className="size-4 text-ink-muted" aria-hidden />
          <h2 className="truncate text-sm font-semibold">{title}</h2>
          <div className="ml-auto flex items-center gap-1">
            <IconButton
              label="Chats"
              icon={<MessageSquare />}
              className="press md:hidden"
              onClick={() => setListOpen(true)}
            />
            {current !== null && <IconButton label="Delete chat" icon={<Trash2 />} onClick={remove} className="press" />}
          </div>
        </header>

        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
          <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 md:px-6">
            {turns.length === 0 && (
              <div className="pt-14 text-center">
                <p className="text-sm leading-relaxed text-ink-muted">
                  Ask about a command, an error on screen or a Bandit level.
                  <br className="max-sm:hidden" /> Claude reads the last screen of the terminal.
                </p>
              </div>
            )}
            {turns.map((t, i) =>
              t.role === "user" ? (
                <p key={i} className="bubble-user ml-auto w-fit max-w-[85%] rounded-[var(--radius-card)] px-4 py-2.5 text-sm whitespace-pre-wrap">
                  {t.content}
                </p>
              ) : t.content ? (
                <MessageBody key={i} text={t.content} onType={(c) => typeIntoTerminal(c)} />
              ) : null,
            )}
            {thinking && (
              <div className="flex items-center gap-3 text-sm text-ink-muted" role="status">
                <Lattice />
                Thinking
              </div>
            )}
            {error && (
              <div role="alert" className="text-sm text-danger">
                {error}
                <Button variant="ghost" size="sm" className="press ml-2" onClick={retry}>
                  Retry
                </Button>
              </div>
            )}
          </div>
        </div>

        <form
          className="mx-auto flex w-full max-w-3xl items-end gap-2 px-4 pb-5 md:px-6"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <textarea
            value={draft}
            rows={1}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), submit())}
            placeholder="Message Claude"
            aria-label="Message Claude"
            className="field max-h-40 min-h-11 flex-1 resize-none px-4 py-3 text-sm leading-relaxed outline-none placeholder:text-ink-muted"
          />
          {busy ? (
            <IconButton
              label="Stop"
              icon={<Square />}
              variant="secondary"
              size="lg"
              onClick={() => abort.current?.abort()}
              className="press size-11 rounded-[var(--radius-card)]"
            />
          ) : (
            <IconButton
              label="Send"
              shortcut="Enter"
              icon={<ArrowUp />}
              variant="default"
              size="lg"
              type="submit"
              disabled={!draft.trim()}
              className="press size-11 rounded-[var(--radius-card)]"
            />
          )}
        </form>
      </div>
    </div>
  );
}
