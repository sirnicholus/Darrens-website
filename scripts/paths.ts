import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const siteSource = resolve(repoRoot, "reference/Ref");

export const HASH_PAGES = [
  "home",
  "about",
  "let-him-cook",
  "reservations",
  "events",
  "gallery",
  "social",
  "contact",
] as const;

export type HashPage = (typeof HASH_PAGES)[number];

export function hashFor(page: HashPage): string {
  return `#${page}`;
}
