import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { HASH_PAGES, hashFor, repoRoot, siteSource } from "./paths.ts";

const failures: string[] = [];

function fail(message: string): void {
  failures.push(message);
}

const htmlPath = resolve(siteSource, "index.html");
const cssPath = resolve(siteSource, "styles.css");
const jsPath = resolve(siteSource, "app.js");
const html = existsSync(htmlPath) ? readFileSync(htmlPath, "utf8") : "";
const css = existsSync(cssPath) ? readFileSync(cssPath, "utf8") : "";
const js = existsSync(jsPath) ? readFileSync(jsPath, "utf8") : "";

if (!html) fail("Verified index.html is missing");
if (!css) fail("Verified styles.css is missing");
if (!js) fail("Verified app.js is missing");

for (const page of HASH_PAGES) {
  if (!html.includes(`id="${page}"`)) fail(`Missing section ${hashFor(page)}`);
  if (!html.includes(`data-page="${page}"`)) fail(`Missing navigation for ${hashFor(page)}`);
}

if (!html.includes('id="neon-entry"') || !html.includes('id="neon-sign"')) {
  fail("Public entry must remain the neon sign");
}
if (/type\s*=\s*["']password["']/i.test(html) || /\b(sign\s*in|log\s*in|create account)\b/i.test(html)) {
  fail("Public entry must stay account-free");
}

const requiredCss = [
  "--blue:#168cff",
  "--ice:#9ee8ff",
  "--white:#f5f3eb",
  "--line:#89d3ff52",
  "@media(max-width:800px)",
  "@media(max-width:480px)",
  "@media(prefers-reduced-motion:reduce)",
];
for (const snippet of requiredCss) {
  if (!css.includes(snippet)) fail(`CSS baseline missing ${snippet}`);
}

if (!js.includes("history.pushState") || !js.includes("'popstate'") || !js.includes("#${target.id}")) {
  fail("Hash back/forward behavior is missing from app.js");
}

const syntax = spawnSync(process.execPath, ["--check", jsPath], { encoding: "utf8" });
if (syntax.status !== 0) fail(syntax.stderr || "app.js failed syntax check");

const gitignorePath = resolve(repoRoot, ".gitignore");
const gitignore = existsSync(gitignorePath) ? readFileSync(gitignorePath, "utf8") : "";
for (const line of [".env", ".env.*", "node_modules/", "dist/"]) {
  if (!gitignore.includes(line)) fail(`.gitignore missing ${line}`);
}

const assets = [
  "assets/darrens-neon-logo.png",
  "assets/venue/album-door.jpg",
  "assets/venue/artist-wall.jpg",
  "assets/venue/bar-wall.png",
  "assets/venue/boombox-corner.jpg",
  "assets/venue/cd-wall.jpg",
  "assets/venue/record-wall.jpg",
  "assets/venue/retro-tv.jpg",
  "assets/venue/venue-loop.mp4",
];
for (const asset of assets) {
  if (!existsSync(resolve(siteSource, asset))) fail(`Missing asset ${asset}`);
}

if (failures.length > 0) {
  for (const message of failures) console.error(`FAIL ${message}`);
  process.exit(1);
}

console.log("Lint passed: verified markup, CSS baselines, hash history, assets, and ignored secrets.");
