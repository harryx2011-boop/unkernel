import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Terminal } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { PanelProps } from "../panels/types";
import { BANDIT_HOST, BANDIT_LAST_LEVEL, BANDIT_PORT, banditUrl, banditUser, sshCommand } from "./levels";
import { loadBandit, saveBandit, type BanditRow } from "./banditStore";

const LEVELS = Array.from({ length: BANDIT_LAST_LEVEL + 1 }, (_, i) => i);

export function BanditPanel({ typeIntoTerminal }: PanelProps) {
  const [rows, setRows] = useState<Map<number, BanditRow>>(new Map());
  const [copied, setCopied] = useState<number | null>(null);

  useEffect(() => void loadBandit().then(setRows), []);

  const update = async (level: number, patch: Partial<BanditRow>) => {
    const row = { level, password: "", solved_at: null, ...rows.get(level), ...patch };
    await saveBandit(row);
    setRows(new Map(rows).set(level, row));
  };

  const connect = (level: number) =>
    typeIntoTerminal(`command -v ssh >/dev/null || sudo apk add -q openssh-client; ${sshCommand(banditUser(level), BANDIT_HOST, BANDIT_PORT)} -o StrictHostKeyChecking=accept-new`, true);

  const copy = async (level: number) => {
    await navigator.clipboard.writeText(rows.get(level)?.password ?? "");
    setCopied(level);
    setTimeout(() => setCopied(null), 1400);
  };

  const reached = LEVELS.findLast((l) => rows.get(l)?.password) ?? 0;

  return (
    <div className="flex h-full flex-col">
      <p className="px-5 pb-3 text-sm leading-relaxed text-muted-foreground">
        OverTheWire Bandit. Paste each password you find; Connect opens SSH to that level.
      </p>
      <ol className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {LEVELS.map((level) => {
          const row = rows.get(level);
          return (
            <li key={level} className={cn("group flex items-center gap-2 rounded-[var(--radius-control)] px-2 py-1.5", level === reached && "bg-accent")}>
              <span className="w-16 shrink-0 text-sm tabular-nums">Level {level}</span>
              <Input
                type="password"
                aria-label={`Password for level ${level}`}
                placeholder="password"
                defaultValue={row?.password ?? ""}
                onBlur={(e) => e.target.value !== (row?.password ?? "") && update(level, { password: e.target.value.trim() })}
                className="field h-8 font-mono text-[13px]"
              />
              <div className={cn("flex transition-opacity duration-150 [@media(hover:none)]:opacity-100", level === reached ? "opacity-100" : "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100")}>
              <IconButton label={copied === level ? "Copied" : "Copy password"} icon={copied === level ? <Check /> : <Copy />} size="sm" disabled={!row?.password} onClick={() => copy(level)} />
              <IconButton label={`Connect as bandit${level}`} icon={<Terminal />} size="sm" onClick={() => connect(level)} />
              <IconButton label="Level page" icon={<ExternalLink />} size="sm" onClick={() => window.open(banditUrl(level), "_blank", "noopener")} />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
