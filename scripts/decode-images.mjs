import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const src = join(process.cwd(), "public", "images-src");
const dest = join(process.cwd(), "public", "images");
mkdirSync(dest, { recursive: true });
const groups = new Map();
for (const name of readdirSync(src).sort()) {
  const match = name.match(/^(.+\.b64)(?:\.part\d+)?$/);
  if (!match) continue;
  if (!groups.has(match[1])) groups.set(match[1], []);
  groups.get(match[1]).push(name);
}
for (const [file, parts] of groups) {
  const text = parts.sort().map((part) => readFileSync(join(src, part), "utf8")).join("");
  writeFileSync(join(dest, file.slice(0, -4)), Buffer.from(text.replace(/\s/g, ""), "base64"));
}
console.log("Images prepared.");
