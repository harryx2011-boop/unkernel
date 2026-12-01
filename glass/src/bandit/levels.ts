export const BANDIT_HOST = "bandit.labs.overthewire.org";
export const BANDIT_PORT = 2220;
export const BANDIT_LAST_LEVEL = 34;
export const BANDIT_LEVEL0_PASSWORD = "bandit0";

export function banditUser(level: number) {
  return `bandit${level}`;
}

export function banditUrl(level: number) {
  return `https://overthewire.org/wargames/bandit/bandit${level + 1}.html`;
}

export function sshCommand(user: string, host: string, port: number) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`Bad SSH port: ${String(port)}`);
  const safe = (s: string) => s.replace(/[^A-Za-z0-9._@-]/g, "");
  return port === 22 ? `ssh ${safe(user)}@${safe(host)}` : `ssh ${safe(user)}@${safe(host)} -p ${port}`;
}
