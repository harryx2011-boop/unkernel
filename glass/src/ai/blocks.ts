export type Block = { kind: "text"; text: string } | { kind: "code"; lang: string; code: string };

export function splitBlocks(md: string): Block[] {
  const out: Block[] = [];
  const fence = /```([\w-]*)\n([\s\S]*?)(?:```|$)/g;
  let last = 0;
  for (const m of md.matchAll(fence)) {
    const before = md.slice(last, m.index).trim();
    if (before) out.push({ kind: "text", text: before });
    out.push({ kind: "code", lang: m[1], code: m[2].replace(/\n$/, "") });
    last = m.index! + m[0].length;
  }
  const rest = md.slice(last).trim();
  if (rest) out.push({ kind: "text", text: rest });
  return out;
}

export function oneLine(code: string) {
  return code
    .split("\n")
    .map((l) => l.replace(/^\s*\$\s+/, "").trim())
    .filter(Boolean)
    .join("; ");
}

export function isShell(lang: string) {
  return ["", "sh", "bash", "shell", "console", "zsh"].includes(lang);
}
