import { readdir, readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

const dir = new URL("../dist/assets/", import.meta.url);
const kernels = (await readdir(dir)).filter((f) => /^unkernel-[\w-]+\.wasm$/.test(f));
if (kernels.length !== 1) throw new Error(`expected one kernel in dist/assets, found ${kernels.length}`);
const raw = await readFile(new URL(kernels[0], dir));
const gz = gzipSync(raw, { level: 9 });
await writeFile(new URL(`${kernels[0]}.gz`, dir), gz);
console.log(`${kernels[0]}: ${raw.length} -> ${gz.length} bytes gzipped`);
