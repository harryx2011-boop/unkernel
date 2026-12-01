import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const pkg = JSON.parse(await readFile(new URL("../node_modules/unkernel/package.json", import.meta.url), "utf8"));
const base = `https://github.com/pithings/unkernel/releases/download/v${pkg.version}`;
const index = await (await fetch(`${base}/distros.json`)).json();
const out = new URL("../public/distros/", import.meta.url);
await mkdir(out, { recursive: true });

for (const name of ["alpine"]) {
  const entry = index.distros.find((d) => d.name === name);
  if (!entry) throw new Error(`${name}: not in distros.json`);
  const file = new URL(`${name}.erofs`, out);
  if (existsSync(file)) {
    const have = createHash("sha256").update(await readFile(file)).digest("hex");
    if (have === entry.sha256) { console.log(`${name}: up to date`); continue; }
  }
  const bytes = Buffer.from(await (await fetch(`${base}/${name}.erofs`)).arrayBuffer());
  const sum = createHash("sha256").update(bytes).digest("hex");
  if (sum !== entry.sha256) throw new Error(`${name}: sha256 mismatch`);
  await writeFile(file, bytes);
  console.log(`${name}: ${bytes.length} bytes, sha256 ${sum.slice(0, 12)}`);
}
