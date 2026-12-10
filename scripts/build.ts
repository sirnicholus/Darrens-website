import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { writeBrowserModule } from "./events-content.ts";
import { repoRoot, siteSource } from "./paths.ts";

writeBrowserModule();

const dist = resolve(repoRoot, "dist");

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

function sha256(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(siteSource, dist, { recursive: true, dereference: true });

const mismatches: string[] = [];
for (const source of walk(siteSource)) {
  const rel = relative(siteSource, source);
  const copied = join(dist, rel);
  if (!statSync(copied).isFile() || sha256(source) !== sha256(copied)) {
    mismatches.push(rel);
  }
}

if (mismatches.length > 0) {
  console.error(`Build diverged from the verified site: ${mismatches.join(", ")}`);
  process.exit(1);
}

console.log(`Built ${walk(dist).length} verified files to ${dist}`);
