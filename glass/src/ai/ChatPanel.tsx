import { useEffect, useRef, useState } from "react";
import { ArrowUp, History, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Textarea } from "@/components/ui/textarea";
import type { PanelProps } from "../panels/types";
import { streamChat, type ChatTurn } from "./claude";
import { addTurn, createChat, listChats, loadTurns, type ChatRow } from "./chatStore";
import { ChatHistory } from "./ChatHistory";
import { MessageBody } from "./MessageBody";

export function ChatPanel({ prefs, vm, open, typeIntoTerminal }: PanelProps) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ChatRow[] | null>(null);
  const abort = useRef<AbortController | null>(null);
  const chatIdRef = useRef<number | null>(null);
  const lastAsk = useRef<{ base: ChatTurn[]; text: string; saved: boolean } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [turns]);
  useEffect(() => () => abort.current?.abort(), []);

  if (!prefs.apiKey) {
    return (
      <div className="px-5 py-4">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Claude answers with your own Anthropic API key. It stays in this browser and goes only to api.anthropic.com.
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
    lastAsk.current = null;
    setTurns(rows);
    setBusy(false);
    setError(null);
    setHistory(null);
  }

  async function pick(row: ChatRow) {
    reset(row.id, await loadTurns(row.id));
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-1 px-4">
        <Button variant="ghost" size="sm" className="press" onClick={() => reset(null, [])}>
          <Plus /> New chat
        </Button>
        <Button variant="ghost" size="sm" className="press" onClick={async () => setHistory(history ? null : await listChats())}>
          <History /> History
        </Button>
      </div>
      {history ? (
        <ChatHistory rows={history} onPick={pick} onChange={async () => setHistory(await listChats())} />
      ) : (
        <div ref={scroller} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4" aria-live="polite">
          {turns.length === 0 && (
            <p className="text-sm leading-relaxed text-muted-foreground">
              Ask about a command, an error on screen or a Bandit level. Claude reads the last screen of the terminal.
            </p>
          )}
          {turns.map((t, i) =>
            t.role === "user" ? (
              <p key={i} className="ml-8 rounded-[var(--radius-control)] bg-accent px-3 py-2 text-sm whitespace-pre-wrap">
                {t.content}
              </p>
            ) : (
              <MessageBody key={i} text={t.content || "…"} onType={(c) => typeIntoTerminal(c)} />
            ),
          )}
          {error && (
            <div role="alert" className="text-sm text-destructive">
              {error}
              <Button variant="ghost" size="sm" className="press ml-2" onClick={retry}>
                Retry
              </Button>
            </div>
          )}
        </div>
      )}
      <form className="relative m-4 mt-0" onSubmit={(e) => (e.preventDefault(), submit())}>
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), submit())}
          placeholder="Ask Claude"
          aria-label="Message Claude"
          className="field max-h-40 min-h-12 resize-none pr-12"
        />
        {busy ? (
          <IconButton label="Stop" icon={<Square />} variant="secondary" onClick={() => abort.current?.abort()} className="press absolute right-2 bottom-2" />
        ) : (
          <IconButton label="Send" shortcut="Enter" icon={<ArrowUp />} variant="default" type="submit" disabled={!draft.trim()} className="press absolute right-2 bottom-2" />
        )}
      </form>
    </div>
  );
}
