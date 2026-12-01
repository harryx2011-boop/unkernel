export type HostInput = { user: string; host: string; port: number };

const TARGET = /^([A-Za-z0-9._-]+)@([A-Za-z0-9.-]+)(?::(\d{1,5}))?$/;

export function parseTarget(text: string): HostInput | null {
  const m = TARGET.exec(text.trim().replace(/^ssh\s+/, ""));
  if (!m) return null;
  const port = m[3] ? Number(m[3]) : 22;
  if (port < 1 || port > 65535) return null;
  return { user: m[1], host: m[2], port };
}
