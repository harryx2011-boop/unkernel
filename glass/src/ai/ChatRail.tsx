import { useId } from "react";
import { MessageSquare, Plus, Search, X } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";
import { MODELS } from "./claude";
import type { ChatRow } from "./chatStore";

export function ChatRail({
  title,
  rows,
  current,
  query,
  onQuery,
  onPick,
  onNew,
  model,
  onModel,
  onClose,
}: {
  title: string;
  rows: ChatRow[];
  current: number | null;
  query: string;
  onQuery: (q: string) => void;
  onPick: (r: ChatRow) => void;
  onNew: () => void;
  model: string;
  onModel: (m: string) => void;
  onClose?: () => void;
}) {
  const shown = rows.filter((r) => r.title.toLowerCase().includes(query.trim().toLowerCase()));
  const modelId = useId();
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-[52px] shrink-0 items-center gap-2 px-3">
        <h1 className="px-1 text-[13px] font-semibold">{title}</h1>
        <div className="ml-auto flex items-center gap-0.5">
          <IconButton label="New chat" icon={<Plus />} size="sm" onClick={onNew} className="press" />
          {onClose && <IconButton label="Close chat list" icon={<X />} size="sm" onClick={onClose} className="press lg:hidden" />}
        </div>
      </header>
      <label className="field mx-3 flex h-8 items-center gap-2 px-2.5">
        <Search className="size-3.5 text-ink-dim" aria-hidden />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search chats"
          aria-label="Search chats"
          className="h-full min-w-0 flex-1 bg-transparent text-[12.5px] outline-none placeholder:text-ink-dim"
        />
      </label>
      <ul className="mt-2 min-h-0 flex-1 space-y-px overflow-y-auto px-2 pb-2">
        {shown.length === 0 && (
          <li className="px-2.5 py-2 text-[12.5px] text-ink-dim">{rows.length ? "No chat matches." : "No chats yet."}</li>
        )}
        {shown.map((r) => (
          <li key={r.id}>
            <button
              className={cn(
                "press flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-left text-[12.5px]",
                r.id === current ? "bg-white/[0.065] text-ink" : "text-ink-muted hover:bg-white/[0.035] hover:text-ink",
              )}
              onClick={() => onPick(r)}
              aria-current={r.id === current ? "true" : undefined}
            >
              <MessageSquare className="size-3.5 shrink-0 opacity-70" strokeWidth={1.7} aria-hidden />
              <span className="truncate">{r.title}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="border-t border-line p-3">
        <label htmlFor={modelId} className="sr-only">
          Model
        </label>
        <select
          id={modelId}
          value={model}
          onChange={(e) => onModel(e.target.value)}
          className="field h-9 w-full px-2.5 text-[12.5px] font-medium outline-none"
        >
          {MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
