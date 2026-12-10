import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { browserSource, catalog, eventsViewPath, partitionEvents, renderEvents, renderSocial } from "./events-content.ts";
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

const reservationStart = html.indexOf('id="reservation-form"');
const reservationForm = reservationStart === -1 ? "" : html.slice(reservationStart, html.indexOf("</form>", reservationStart));
const reservationOrder = [">DATE<input", ">TIME<select", ">PARTY SIZE<select", ">NAME<input", ">EMAIL<input"].map((label) =>
  reservationForm.indexOf(label),
);
if (!html.includes("MEET US<br>AFTER DARK.")) fail("Reservation heading drifted from v10");
if (reservationOrder.some((index) => index < 0) || reservationOrder.some((index, position) => position > 0 && index < reservationOrder[position - 1]!)) {
  fail("Reservation fields must stay date, time, party size, name, email");
}
for (const option of ["7:00 PM", "8:30 PM", "10:00 PM", "2 guests", "6+ guests", "REQUEST A TABLE"]) {
  if (!reservationForm.includes(option)) fail(`Reservation form missing ${option}`);
}
if (!reservationForm.includes("These times are request preferences, not confirmed availability.")) {
  fail("Reservation times must stay labeled as preferences");
}
if (!html.includes("REQUEST RECEIVED") || !html.includes("YOU'RE ON THE LIST.")) {
  fail("Reservation success state drifted from the prototype");
}
if (!html.includes("This is not a confirmed booking.")) {
  fail("A received request must not be presented as a confirmed booking");
}
if (html.includes("Prototype only")) fail("Reservation form still describes itself as a non-submitting prototype");
if (!js.includes("Idempotency-Key") || !js.includes("inquiryPending") || !js.includes("/api/reservation-requests")) {
  fail("Reservation submit must send one idempotent request");
}

const eventsJs = existsSync(eventsViewPath) ? readFileSync(eventsViewPath, "utf8") : "";
if (eventsJs !== browserSource()) fail("events-view.js drifted from the typed event source");
const eventsSyntax = spawnSync(process.execPath, ["--check", eventsViewPath], { encoding: "utf8" });
if (eventsSyntax.status !== 0) fail(eventsSyntax.stderr || "events-view.js failed syntax check");

if (!html.includes("GOOD NIGHTS.<br>DEEP CUTS.")) fail('Events heading must stay GOOD NIGHTS. / DEEP CUTS.');
if (!html.includes("STAY IN<br>THE LOOP.")) fail('Social heading must stay STAY IN / THE LOOP.');
if (!html.includes('class="page-bg bg-artist"') || !html.includes('class="page-bg bg-tv"')) {
  fail("Events and Social must keep the artist-wall and television backgrounds");
}

function innerUntil(marker: string, from: number, closer: string): string {
  const start = html.indexOf(marker, from);
  if (start < 0) return "";
  const openEnd = start + marker.length;
  const close = html.indexOf(closer, openEnd);
  return close < 0 ? "" : html.slice(openEnd, close);
}

const eventsAt = html.indexOf('id="events"');
const socialAt = html.indexOf('id="social"');
const eventMarkup = innerUntil('id="event-list" data-event-state="current">', eventsAt, "</div></div></section>");
const socialMarkup = innerUntil('id="social-links">', socialAt, "</div></div></section>");
const renderedEvents = renderEvents(partitionEvents(catalog, new Date("2026-12-10T18:00:00.000Z")));
const renderedSocial = renderSocial(catalog.social);
if (eventMarkup !== renderedEvents) fail("Events list drifted from the typed lineup");
if (socialMarkup !== renderedSocial) fail("Social links drifted from the typed accounts");

const eventOrder = ["THE THROWBACK", "THE REPLAY", "THE WIND DOWN"].map((name) => eventMarkup.indexOf(name));
if (eventOrder.some((index) => index < 0) || eventOrder.some((index, position) => position > 0 && index < eventOrder[position - 1]!)) {
  fail("Event order must stay Friday, Saturday, Sunday");
}
const socialOrder = ["INSTAGRAM", "TIKTOK", "YOUTUBE"].map((name) => socialMarkup.indexOf(name));
if (socialOrder.some((index) => index < 0) || socialOrder.some((index, position) => position > 0 && index < socialOrder[position - 1]!)) {
  fail("Social order must stay Instagram, TikTok, YouTube");
}
if (socialMarkup.includes('href="#"') || eventMarkup.includes('href="#"')) fail("Placeholder hash links are still live");
if (!socialMarkup.includes('href="https://www.instagram.com/darrensspeakeasy"')) fail("Instagram must use the venue account");
if ((socialMarkup.match(/href="/g) ?? []).length !== 1) fail("Only the verified Instagram account may navigate");
if (/\$\d|\btickets?\b|iframe|live feed/i.test(`${eventMarkup}\n${eventsJs}`)) {
  fail("Events must not invent prices, ticket links, or a live feed");
}
if (catalog.dated.length !== 0) fail("Dated events need a venue-published start and end before they are listed");

if (failures.length > 0) {
  for (const message of failures) console.error(`FAIL ${message}`);
  process.exit(1);
}

console.log("Lint passed: verified markup, CSS baselines, hash history, events, social accounts, and ignored secrets.");
