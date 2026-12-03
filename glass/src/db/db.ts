import type { Database } from "@sqlite.org/sqlite-wasm";
import { EXPORT_TABLES, SCHEMA } from "./schema";
import { validateDump } from "./validate";

type Row = Record<string, string | number | null>;

let ready: Promise<Database> | null = null;

export function openDb(): Promise<Database> {
  // Loaded on the first query (chat or settings), not at boot: the wasm
  // module and its worker are a large chunk for a page that may only use the
  // terminal.
  ready ??= import("@sqlite.org/sqlite-wasm").then(async ({ default: sqlite3InitModule }) => {
    const sqlite3 = await sqlite3InitModule();
    const db = new sqlite3.oo1.JsStorageDb("local");
    db.exec("PRAGMA foreign_keys = ON;");
    // Chat history is a few hundred rows, so the default 2 MiB page cache is
    // wasted wasm heap. 1 MiB still holds every page this store touches.
    db.exec("PRAGMA cache_size = -1024;");
    db.exec(SCHEMA);
    return db;
  });
  return ready;
}

export async function all<T = Row>(sql: string, bind: unknown[] = []): Promise<T[]> {
  const db = await openDb();
  return db.selectObjects(sql, bind as never) as T[];
}

export async function run(sql: string, bind: unknown[] = []): Promise<number> {
  const db = await openDb();
  db.exec({ sql, bind: bind as never });
  return Number(db.selectValue("SELECT last_insert_rowid()"));
}

export async function exportAll(): Promise<Record<string, Row[]>> {
  const out: Record<string, Row[]> = {};
  for (const t of EXPORT_TABLES) out[t] = await all(`SELECT * FROM ${t}`);
  return out;
}

export async function importAll(input: unknown) {
  const dump = validateDump(input);
  const db = await openDb();
  db.transaction(() => {
    for (const t of [...EXPORT_TABLES].reverse()) db.exec(`DELETE FROM ${t}`);
    for (const t of EXPORT_TABLES) {
      for (const row of dump[t] ?? []) {
        const cols = Object.keys(row);
        if (cols.length === 0) continue;
        db.exec({
          sql: `INSERT INTO ${t} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
          bind: cols.map((c) => row[c]) as never,
        });
      }
    }
  });
}
