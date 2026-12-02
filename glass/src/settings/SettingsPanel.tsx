import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import type { PanelProps } from "../panels/types";
import { MODELS, streamChat } from "../ai/claude";
import { exportAll, importAll } from "../db/db";
import { signOut } from "../auth/clerk";

type Check = { state: "idle" } | { state: "checking" } | { state: "ok" } | { state: "error"; message: string };

function Row({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
      {hint && <p className="text-[13px] leading-relaxed text-muted-foreground">{hint}</p>}
    </section>
  );
}

export function SettingsPanel({ prefs, setPrefs, vm }: PanelProps) {
  const [key, setKey] = useState(prefs.apiKey);
  const [wisp, setWisp] = useState(prefs.wisp);
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [dataMsg, setDataMsg] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  async function saveKey() {
    setCheck({ state: "checking" });
    try {
      await streamChat({ apiKey: key.trim(), model: prefs.model, turns: [{ role: "user", content: "Reply with OK." }], onText: () => {} });
      setPrefs({ ...prefs, apiKey: key.trim() });
      setCheck({ state: "ok" });
    } catch (e) {
      setCheck({ state: "error", message: (e as Error).message });
    }
  }

  async function doExport() {
    const blob = new Blob([JSON.stringify(await exportAll(), null, 1)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `glass-data-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function doImport(f: File) {
    try {
      await importAll(JSON.parse(await f.text()));
      setDataMsg("Imported. Reopen a panel to see it.");
    } catch (e) {
      setDataMsg(e instanceof SyntaxError ? "That file is not JSON." : `Nothing was changed. ${(e as Error).message}`);
    }
  }

  return (
    <div className="h-full space-y-6 overflow-y-auto px-5 pt-2 pb-6">
      <Row title="Anthropic API key" hint="Stored only in this browser. Sent only to api.anthropic.com. Never use a shared PC's browser profile for it.">
        <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), saveKey())}>
          <Input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-ant-…" aria-label="API key" autoComplete="off" className="field h-9 font-mono text-[13px]" />
          <Button type="submit" className="press" disabled={!key.trim() || check.state === "checking"}>
            {check.state === "checking" ? "Checking" : check.state === "ok" && key === prefs.apiKey ? "Saved" : "Save"}
          </Button>
        </form>
        {check.state === "error" && <p role="alert" className="text-sm text-destructive">{check.message}</p>}
      </Row>

      <Row title="Model">
        <Segmented aria-label="Model" options={MODELS.map((m) => ({ value: m.id, label: m.label }))} value={prefs.model} onValueChange={(model) => setPrefs({ ...prefs, model })} />
      </Row>

      <Row title="Claude sees the terminal">
        <Segmented aria-label="What Claude sees" options={[{ value: "on", label: "Last screen" }, { value: "off", label: "Nothing" }]} value={prefs.shareTerminal ? "on" : "off"} onValueChange={(v) => setPrefs({ ...prefs, shareTerminal: v === "on" })} />
      </Row>

      <Row title="Network relay" hint="A Wisp server (wss://…) carries the machine's internet: apk, SSH, Bandit. Empty means offline. Saving restarts Linux; your files stay.">
        <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), setPrefs({ ...prefs, wisp: wisp.trim() }))}>
          <Input value={wisp} onChange={(e) => setWisp(e.target.value)} placeholder="wss://relay.example/" aria-label="Wisp relay URL" className="field h-9 font-mono text-[13px]" />
          <Button type="submit" variant="secondary" className="press" disabled={wisp.trim() === prefs.wisp || (!!wisp.trim() && !/^wss:\/\//.test(wisp.trim()))}>
            Save
          </Button>
        </form>
      </Row>

      <Row title="Your data" hint="Chats, Bandit passwords and hosts. School PCs often wipe browser data at sign-out, so export before you leave.">
        <div className="flex gap-2">
          <Button variant="secondary" className="press" onClick={doExport}>Export</Button>
          <Button variant="secondary" className="press" onClick={() => file.current?.click()}>Import</Button>
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
        </div>
        {dataMsg && <p className="text-sm text-muted-foreground">{dataMsg}</p>}
      </Row>

      <Row title="Linux">
        <Button variant="secondary" className="press" onClick={vm.reboot}>Restart Linux</Button>
      </Row>

      <Row title="Account">
        <Button variant="secondary" className="press" onClick={() => void signOut()}>Sign out</Button>
      </Row>
    </div>
  );
}
