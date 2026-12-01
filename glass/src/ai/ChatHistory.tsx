import { Trash2 } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { deleteChat, type ChatRow } from "./chatStore";

const DATE = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

export function ChatHistory({ rows, onPick, onChange }: { rows: ChatRow[]; onPick: (r: ChatRow) => void; onChange: () => void }) {
  if (rows.length === 0) {
    return <p className="flex-1 px-5 py-4 text-sm text-muted-foreground">No saved chats yet.</p>;
  }
  return (
    <ul className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
      {rows.map((r) => (
        <li key={r.id} className="group flex items-center rounded-[var(--radius-control)] hover:bg-accent">
          <button className="press flex-1 truncate px-2 py-2 text-left text-sm" onClick={() => onPick(r)}>
            {r.title}
            <span className="ml-2 text-xs text-muted-foreground tabular-nums">{DATE.format(r.created_at)}</span>
          </button>
          <IconButton label="Delete chat" icon={<Trash2 />} size="sm" onClick={async () => (await deleteChat(r.id), onChange())} />
        </li>
      ))}
    </ul>
  );
}
