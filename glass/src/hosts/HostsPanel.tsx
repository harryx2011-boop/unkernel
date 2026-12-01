import { useEffect, useState } from "react";
import { Terminal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import type { PanelProps } from "../panels/types";
import { sshCommand } from "../bandit/levels";
import { addHost, deleteHost, listHosts, parseTarget, type HostRow } from "./hostsStore";

export function HostsPanel({ typeIntoTerminal }: PanelProps) {
  const [hosts, setHosts] = useState<HostRow[]>([]);
  const [target, setTarget] = useState("");
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => setHosts(await listHosts());
  useEffect(() => void refresh(), []);

  async function save() {
    const parsed = parseTarget(target);
    if (!parsed) return setError("Write it as user@host or user@host:port.");
    setError(null);
    await addHost(parsed);
    setTarget("");
    await refresh();
  }

  const connect = (h: HostRow) =>
    typeIntoTerminal(`command -v ssh >/dev/null || sudo apk add -q openssh-client; ${sshCommand(h.user, h.host, h.port)}`, true);

  return (
    <div className="flex h-full flex-col">
      <form className="flex gap-2 px-5 pb-1" onSubmit={(e) => (e.preventDefault(), save())}>
        <Input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="user@host:port" aria-label="New host" aria-invalid={!!error} className="field h-9 font-mono text-[13px]" />
        <Button type="submit" className="press" disabled={!target.trim()}>
          Save
        </Button>
      </form>
      {error && <p role="alert" className="px-5 text-sm text-destructive">{error}</p>}
      <ul className="mt-2 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {hosts.length === 0 && <li className="px-2 py-2 text-sm text-muted-foreground">Saved servers show here. Passwords are never stored.</li>}
        {hosts.map((h) => (
          <li key={h.id} className="flex items-center gap-2 rounded-[var(--radius-control)] px-2 py-1.5 hover:bg-accent">
            <span className="flex-1 truncate font-mono text-[13px]">
              {h.user}@{h.host}
              {h.port !== 22 && <span className="text-muted-foreground">:{h.port}</span>}
            </span>
            <IconButton label="Connect" icon={<Terminal />} size="sm" onClick={() => connect(h)} />
            <IconButton label="Delete host" icon={<Trash2 />} size="sm" onClick={async () => (await deleteHost(h.id), refresh())} />
          </li>
        ))}
      </ul>
    </div>
  );
}
