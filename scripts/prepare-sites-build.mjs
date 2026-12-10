#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { seoDiscovery } from "../shared/public-seo.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const index = path.join(dist, "client", "index.html");
const worker = path.join(root, "worker", "index.js");
const hosting = path.join(root, ".openai", "hosting.json");

for (const file of [index, worker, hosting]) {
  if (!existsSync(file)) throw new Error("Missing Sites build input: " + file);
}

mkdirSync(path.join(dist, "server"), { recursive: true });
mkdirSync(path.join(dist, ".openai"), { recursive: true });
await build({
  entryPoints: [worker],
  outfile: path.join(dist, "server", "index.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  minify: false,
  conditions: ["workerd", "worker", "browser"],
  external: ["node:*"],
});
copyFileSync(hosting, path.join(dist, ".openai", "hosting.json"));
for (const file of ["sitemap.xml", "llms.txt", "llms-full.txt"]) {
  writeFileSync(path.join(dist, "client", file), seoDiscovery("/" + file).body);
}

console.log("Prepared Sites build: dist/server/index.js and dist/.openai/hosting.json");
