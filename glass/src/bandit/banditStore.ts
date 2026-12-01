import { all, run } from "../db/db";
import { BANDIT_LEVEL0_PASSWORD } from "./levels";

export type BanditRow = { level: number; password: string; solved_at: number | null };

export async function loadBandit(): Promise<Map<number, BanditRow>> {
  const rows = await all<BanditRow>("SELECT * FROM bandit");
  const map = new Map(rows.map((r) => [r.level, r]));
  if (!map.has(0)) map.set(0, { level: 0, password: BANDIT_LEVEL0_PASSWORD, solved_at: null });
  return map;
}

export const saveBandit = (r: BanditRow) =>
  run(
    "INSERT INTO bandit (level, password, solved_at) VALUES (?, ?, ?) ON CONFLICT(level) DO UPDATE SET password = excluded.password, solved_at = excluded.solved_at",
    [r.level, r.password, r.password ? (r.solved_at ?? Date.now()) : null],
  );
