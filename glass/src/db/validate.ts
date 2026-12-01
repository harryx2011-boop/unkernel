import { parseTarget } from "../hosts/parseTarget";
import { COLUMNS, EXPORT_TABLES } from "./schema";

export type Cell = string | number | null;
export type Row = Record<string, Cell>;
export type Dump = Record<(typeof EXPORT_TABLES)[number], Row[]>;

const isPlain = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype;

const isCell = (v: unknown): v is Cell => v === null || typeof v === "string" || (typeof v === "number" && Number.isFinite(v));

export class DumpError extends Error {}

export function validateDump(input: unknown): Dump {
  if (!isPlain(input)) throw new DumpError("Not a Glass data export.");
  const out = {} as Dump;
  for (const table of EXPORT_TABLES) {
    const rows = input[table];
    if (!Array.isArray(rows)) throw new DumpError(`Missing the ${table} list.`);
    out[table] = rows.map((row, i) => {
      if (!isPlain(row)) throw new DumpError(`${table} row ${i + 1} is not an object.`);
      for (const [k, v] of Object.entries(row)) {
        if (!COLUMNS[table].includes(k)) throw new DumpError(`${table} has no column "${k}".`);
        if (!isCell(v)) throw new DumpError(`${table}.${k} in row ${i + 1} has a bad value.`);
      }
      if (table === "hosts" && !parseTarget(`${row.user}@${row.host}:${row.port}`)) {
        throw new DumpError(`hosts row ${i + 1} is not a valid user@host:port.`);
      }
      return row as Row;
    });
  }
  return out;
}
