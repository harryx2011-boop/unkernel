import { all, run } from "../db/db";
import { parseTarget, type HostInput } from "./parseTarget";

export { parseTarget };
export type HostRow = HostInput & { id: number; label: string };

export const listHosts = () => all<HostRow>("SELECT * FROM hosts ORDER BY label");

export const addHost = (h: HostInput) =>
  run("INSERT INTO hosts (label, host, port, user) VALUES (?, ?, ?, ?)", [`${h.user}@${h.host}`, h.host, h.port, h.user]);

export const deleteHost = (id: number) => run("DELETE FROM hosts WHERE id = ?", [id]);
