import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const modules = join(root, "node_modules");
const out = join(root, "public", "proxy");

const assets = [
  ["@mercuryworkshop/scramjet/dist/scramjet.js", "scramjet/scramjet.js"],
  ["@mercuryworkshop/scramjet/dist/scramjet.wasm", "scramjet/scramjet.wasm"],
  ["@mercuryworkshop/scramjet-controller/dist/controller.api.js", "controller/controller.api.js"],
  ["@mercuryworkshop/scramjet-controller/dist/controller.inject.js", "controller/controller.inject.js"],
  ["@mercuryworkshop/scramjet-controller/dist/controller.sw.js", "controller/controller.sw.js"],
  ["@mercuryworkshop/libcurl-transport/dist/index.js", "libcurl/index.js"],
];

let missing = 0;
for (const [from, to] of assets) {
  const src = join(modules, from);
  if (!existsSync(src)) {
    console.error(`glass: missing proxy asset ${from}; run npm install`);
    missing += 1;
    continue;
  }
  const dst = join(out, to);
  await mkdir(dirname(dst), { recursive: true });
  await copyFile(src, dst);
  console.log(`proxy: ${from} -> public/proxy/${to}`);
}
if (missing) throw new Error(`${missing} proxy asset(s) missing`);

// The browser bundles are AGPL-3.0. Keep their notices beside them so a built
// site carries the license text even though the sources live in node_modules.
const packages = [
  ["@mercuryworkshop/scramjet", "2.1.0", "https://github.com/MercuryWorkshop/scramjet"],
  ["@mercuryworkshop/scramjet-controller", "0.1.0", "https://github.com/MercuryWorkshop/scramjet"],
  ["@mercuryworkshop/libcurl-transport", "2.0.5", "https://github.com/MercuryWorkshop/libcurl-transport"],
  ["@mercuryworkshop/wisp-js", "0.4.1", "https://github.com/MercuryWorkshop/wisp-js"],
];

const notice = ["Glass proxy components", "=======================", ""];
for (const [name, version, repository] of packages) {
  const dir = join(modules, name);
  const files = await readdir(dir).catch(() => []);
  const license = files.find((file) => /^LICEN[CS]E/i.test(file));
  if (license) {
    const dst = join(out, "LICENSES", `${name.replace("/", "-").replace("@", "")}-${license}`);
    await mkdir(dirname(dst), { recursive: true });
    await copyFile(join(dir, license), dst);
    notice.push(`${name} ${version} — ${license} (${repository})`);
  } else {
    notice.push(`${name} ${version} — AGPL-3.0-only; upstream license: ${repository}`);
  }
}
await mkdir(join(out, "LICENSES"), { recursive: true });
await writeFile(join(out, "LICENSES", "NOTICE.txt"), `${notice.join("\n")}\n`);
console.log(`proxy: ${assets.length} assets + licenses ready in public/proxy`);
