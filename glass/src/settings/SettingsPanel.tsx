import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import type { PageProps } from "../pages/types";
import { MODELS, streamChat } from "../ai/claude";
import { exportAll, importAll } from "../db/db";
import { signOut } from "../auth/clerk";

type Check = { state: "idle" } | { state: "checking" } | { state: "ok" } | { state: "error"; message: string };

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="px-6 py-4">
      <h3 className="text-[13px] font-semibold">{title}</h3>
      {hint && <p className="mt-1 max-w-[58ch] text-[12.5px] leading-relaxed text-ink-muted text-pretty">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function SettingsPanel({ prefs, setPrefs, vm }: PageProps) {
  const [key, setKey] = useState(prefs.apiKey);
  const [wisp, setWisp] = useState(prefs.wisp);
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [stored, setStored] = useState(true);
  const [dataMsg, setDataMsg] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  // Save and Clear race on one test call; the newest action wins and an older
  // reply cannot write a status for a key that is no longer there.
  const test = useRef<AbortController | null>(null);
  const run = useRef(0);

  useEffect(() => () => test.current?.abort(), []);

  function clearKey() {
    run.current += 1;
    test.current?.abort();
    test.current = null;
    setKey("");
    setCheck({ state: "idle" });
    setStored(setPrefs({ ...prefs, apiKey: "" }));
  }

  async function saveKey() {
    const value = key.trim();
    if (!value) return;
    // Keep the key before testing it. A blocked network, an empty balance or an
    // API hiccup must not leave the field looking unsaved.
    setStored(setPrefs({ ...prefs, apiKey: value }));
    run.current += 1;
    const id = run.current;
    test.current?.abort();
    const controller = new AbortController();
    test.current = controller;
    // A blackholed network must not leave the panel on "Checking" forever.
    const timer = window.setTimeout(
      () => controller.abort(new DOMException("The test timed out.", "TimeoutError")),
      15_000,
    );
    setCheck({ state: "checking" });
    try {
      await streamChat({
        apiKey: value,
        model: prefs.model,
        turns: [{ role: "user", content: "Reply with OK." }],
        onText: () => {},
        signal: controller.signal,
      });
      if (run.current === id) setCheck({ state: "ok" });
    } catch (e) {
      if (run.current !== id) return;
      const error = e as Error;
      const timedOut = error?.name === "TimeoutError";
      // A filter that resets the connection surfaces as a bare TypeError, which
      // is the most common "my key does not work" on a school network.
      const unreachable = timedOut || /failed to fetch|networkerror|load failed/i.test(error?.message ?? "");
      setCheck({
        state: "error",
        message: unreachable
          ? "api.anthropic.com could not be reached; this network or an extension may be blocking it"
          : error.message,
      });
    } finally {
      window.clearTimeout(timer);
      if (test.current === controller) test.current = null;
    }
  }

  async function doExport() {
    const blob = new Blob([JSON.stringify(await exportAll(), null, 1)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: `glass-data-${new Date().toISOString().slice(0, 10)}.json`,
    });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function doImport(f: File) {
    try {
      await importAll(JSON.parse(await f.text()));
      setDataMsg("Imported. Reopen a page to see it.");
    } catch (e) {
      setDataMsg(e instanceof SyntaxError ? "That file is not JSON." : `Nothing was changed. ${(e as Error).message}`);
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="divide-y divide-line">
        <Group
          title="Anthropic API key"
          hint="Stored only in this browser and sent only to api.anthropic.com. Save keeps it even if the test call fails. A proxied page runs on this site's origin, so keep the key for sites you trust."
        >
          <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), saveKey())}>
            <Input
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="sk-ant-…"
              aria-label="API key"
              autoComplete="off"
              className="field h-9 font-mono text-[12.5px]"
            />
            <Button type="submit" className="press h-9" disabled={!key.trim() || check.state === "checking"}>
              {check.state === "checking" ? "Checking" : key.trim() === prefs.apiKey && prefs.apiKey ? "Saved" : "Save"}
            </Button>
            {prefs.apiKey && (
              <Button type="button" variant="ghost" className="press h-9" onClick={clearKey}>
                Clear
              </Button>
            )}
          </form>
          {check.state === "ok" && (
            <p role="status" className="mt-2 text-[12.5px] text-ok">
              Key works. Claude will use {MODELS.find((m) => m.id === prefs.model)?.label ?? prefs.model}.
            </p>
          )}
          {check.state === "error" && (
            <p role="alert" className="mt-2 text-[12.5px] text-danger">
              Key saved, but the test call failed: {check.message}
            </p>
          )}
          {!stored && (
            <p role="status" className="mt-2 text-[12.5px] text-ink-muted">
              This browser blocked local storage, so the key lasts only for this tab.
            </p>
          )}
        </Group>

        <Group title="Model">
          <Segmented
            aria-label="Model"
            options={MODELS.map((m) => ({ value: m.id, label: m.label }))}
            value={prefs.model}
            onValueChange={(model) => setPrefs({ ...prefs, model })}
          />
        </Group>

        <Group title="Claude sees the terminal">
          <Segmented
            aria-label="What Claude sees"
            options={[
              { value: "on", label: "Last screen" },
              { value: "off", label: "Nothing" },
            ]}
            value={prefs.shareTerminal ? "on" : "off"}
            onValueChange={(v) => setPrefs({ ...prefs, shareTerminal: v === "on" })}
          />
        </Group>

        <Group
          title="Network relay"
          hint="A Wisp server (wss://…) carries the machine's internet: apk and SSH. Empty uses this site's own relay; saving restarts Linux, and your files stay."
        >
          <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), setPrefs({ ...prefs, wisp: wisp.trim() }))}>
            <Input
              value={wisp}
              onChange={(e) => setWisp(e.target.value)}
              placeholder="wss://relay.example/"
              aria-label="Wisp relay URL"
              className="field h-9 font-mono text-[12.5px]"
            />
            <Button
              type="submit"
              variant="secondary"
              className="press h-9"
              disabled={wisp.trim() === prefs.wisp || (!!wisp.trim() && !/^wss:\/\//.test(wisp.trim()))}
            >
              Save
            </Button>
          </form>
        </Group>

        <Group title="Your data" hint="Chat history. School PCs often wipe browser data at sign-out, so export before you leave.">
          <div className="flex gap-2">
            <Button variant="secondary" className="press" onClick={doExport}>
              Export
            </Button>
            <Button variant="secondary" className="press" onClick={() => file.current?.click()}>
              Import
            </Button>
            <input ref={file} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
          </div>
          {dataMsg && <p className="mt-2 text-[12.5px] text-ink-muted">{dataMsg}</p>}
        </Group>

        <Group title="Linux">
          <Button variant="secondary" className="press" onClick={vm.reboot}>
            Restart Linux
          </Button>
        </Group>

        <Group title="Account">
          <Button variant="secondary" className="press" onClick={() => void signOut()}>
            Sign out
          </Button>
        </Group>
      </div>
    </div>
  );
}
