import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderContactDetails } from "./contact-content.ts";
import { browserSource, catalog, eventsBackground, eventsViewPath, partitionEvents, renderEvents, renderSocial } from "./events-content.ts";
import {
  COOK_ORDER_NOTE,
  COOK_PAGE_LABEL,
  COOK_POSTER_SRC,
  COOK_VIDEO_SRC,
  countMenuItems,
  renderCookSection,
  venueReview,
} from "./menu-content.ts";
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
if (!js.includes(`const ROUTE_ORDER=[${HASH_PAGES.map((page) => `'${page}'`).join(",")}]`)) {
  fail("Drawer order must follow the page list");
}

const cookSection = renderCookSection();
const cookCounts = countMenuItems();
const cookArticles = cookSection.match(/class="cook-item"/g)?.length ?? 0;
if (!html.includes(cookSection)) fail("Let Him Cook! page drifted from the menu source");
if (!html.includes(`data-page="let-him-cook">${COOK_PAGE_LABEL}`)) fail("Menu drawer label must stay Let Him Cook!");
if (!cookSection.includes(`<h1>${COOK_PAGE_LABEL}</h1>`)) fail("Page heading must stay Let Him Cook!");
if (!cookSection.includes(COOK_ORDER_NOTE)) fail("Let Him Cook! must say Place orders at the bar");
if (html.includes(COOK_VIDEO_SRC) || html.includes(COOK_POSTER_SRC)) fail("Cook footage must not be requested from the markup");
if (/<video[^>]*\ssrc=/.test(cookSection)) fail("Cook video source must be assigned from the page script");
if (!cookSection.includes('muted loop playsinline preload="none"')) fail("Cook video must stay muted, inline, and unloaded");
if (!js.includes("cookVideo.src=COOK_VIDEO_SRC") || !js.includes("syncCookVideo(target.id==='let-him-cook')")) {
  fail("Cook video must load only while Let Him Cook! is open");
}
if (!js.includes("Pause background video") || !js.includes("Play background video") || !html.includes('id="cook-playback"')) {
  fail("Cook playback control must expose play and pause");
}
if (cookArticles !== cookCounts.drinks + cookCounts.appetizers + cookCounts.entrees + cookCounts.dessert) {
  fail("Rendered menu items do not match the menu source");
}
if (cookCounts.drinks !== 69 || cookCounts.appetizers !== 3 || cookCounts.entrees !== 5 || cookCounts.dessert !== 1) {
  fail("Menu counts drifted from the verified venue pages");
}
const cookOrder = ["cook-drinks", "cook-appetizers", "cook-entrees", "cook-dessert"].map((id) => cookSection.indexOf(`id="${id}"`));
if (cookOrder.some((index, position) => index < 0 || (position > 0 && index < cookOrder[position - 1]!))) {
  fail("Menu categories must stay Drinks, Appetizers, Entrées, Dessert");
}
const entreeSlice = cookSection.slice(cookSection.indexOf('id="cook-entrees"'), cookSection.indexOf('id="cook-dessert"'));
const appetizerSlice = cookSection.slice(cookSection.indexOf('id="cook-appetizers"'), cookSection.indexOf('id="cook-entrees"'));
if (entreeSlice.includes("$1.50")) fail("Entrée add-ons have no published price");
if ((appetizerSlice.match(/\$1\.50/g) ?? []).length !== 5) fail("Appetizer add-ons must keep the five published $1.50 prices");
if ((cookSection.match(/cook-name">Samosas/g) ?? []).length !== 2 || (cookSection.match(/cook-name">Loaded Tators/g) ?? []).length !== 2) {
  fail("Appetizer and entrée portions that share a name must both stay on the page");
}
if (/<form\b/i.test(cookSection)) fail("Let Him Cook! stays browse-only");
for (const note of venueReview) {
  if (html.includes(note)) fail("Venue review notes must stay off the public page");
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
  "assets/venue/crt-set.png",
  "assets/venue/darrens-vhs-deck.png",
  "assets/venue/game-corner.jpg",
  "assets/venue/pool-table.jpg",
  "assets/venue/record-wall.jpg",
  "assets/venue/retro-tv.jpg",
  "assets/venue/venue-loop.mp4",
  COOK_VIDEO_SRC,
  COOK_POSTER_SRC,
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
if (!html.includes('class="page-bg bg-tv"')) fail("Social must keep the television background");
const eventsPage = html.slice(html.indexOf('id="events"'), html.indexOf('id="gallery"'));
const eventsBg = `<img src="${eventsBackground.src}" alt="" width="${eventsBackground.width}" height="${eventsBackground.height}">`;
if (!eventsPage.includes(eventsBg)) fail("Events background must be the pool table photo from events-content.ts");
if (eventsPage.includes("bg-artist") || eventsPage.includes("artist-wall.jpg")) {
  fail("Events background must not use the artist wall");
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

const eventOrder = ["LADIES NIGHT", "DEC. 18TH", "DEC. 19TH"].map((name) => eventMarkup.indexOf(name));
if (eventOrder.some((index) => index < 0) || eventOrder.some((index, position) => position > 0 && index < eventOrder[position - 1]!)) {
  fail("Event order must stay Thursday, Friday, Saturday");
}
const socialOrder = ["INSTAGRAM", "TIKTOK", "FACEBOOK"].map((name) => socialMarkup.indexOf(name));
if (socialOrder.some((index) => index < 0) || socialOrder.some((index, position) => position > 0 && index < socialOrder[position - 1]!)) {
  fail("Social order must stay Instagram, TikTok, Facebook");
}
if (socialMarkup.includes('href="#"') || eventMarkup.includes('href="#"')) fail("Placeholder hash links are still live");
for (const href of [
  "https://www.instagram.com/darrensspeakeasy",
  "https://www.tiktok.com/@darrensspeakeasyrenton",
  "https://www.facebook.com/darrensspeakeasy",
]) {
  if (!socialMarkup.includes(`href="${href}"`)) fail(`Social link missing ${href}`);
}
if ((socialMarkup.match(/href="/g) ?? []).length !== 3) fail("Social page must link Instagram, TikTok, and Facebook");
if (/\$\d|\btickets?\b|iframe|live feed/i.test(`${eventMarkup}\n${eventsJs}`)) {
  fail("Events must not invent prices, ticket links, or a live feed");
}
if (catalog.dated.length !== 0) fail("Dated events need a venue-published start and end before they are listed");

const galleryAt = html.indexOf('id="gallery"');
const galleryEnd = html.indexOf('id="social"', galleryAt);
const gallery = galleryAt < 0 || galleryEnd < 0 ? "" : html.slice(galleryAt, galleryEnd);
if (!gallery.includes("THE ROOM<br>REMEMBERS.")) fail("Gallery heading must stay THE ROOM REMEMBERS.");
if (gallery.includes("gallery-grid") || gallery.includes("photo-ring")) fail("Gallery must not use a static grid or the spinning ring");
if (!gallery.includes('class="page-bg bg-games"')) fail("Gallery background must use the game corner photo");
if (!css.includes(".bg-games{background-image:url('assets/venue/game-corner.jpg')}")) {
  fail("Gallery background image must be the game corner photo");
}
if (!gallery.includes('id="memory-wall"')) fail("Gallery must keep the two photo stacks and the footage deck");
if ((gallery.match(/class="photo-stack"/g) ?? []).length !== 2) fail("The wall must show exactly two photo stacks");
if ((gallery.match(/class="polaroid laser/g) ?? []).length !== 2) fail("Only the two category covers get a neon laser");
const stackViewAt = gallery.indexOf('class="stack-view"');
const stackView = stackViewAt < 0 ? "" : gallery.slice(stackViewAt);
if (stackView.includes("laser")) fail("Opened category prints must not carry the neon laser");
const categories: Array<[string, string, Array<[string, string, string]>]> = [
  ["venue", "The venue", [
    ["assets/venue/record-wall.jpg", "Wall covered with classic CD artwork", "The wall"],
    ["assets/venue/album-door.jpg", "Door surrounded by album and movie covers", "The door"],
    ["assets/venue/retro-tv.jpg", "Wall of pop and hip-hop artist portraits", "Late night"],
    ["assets/venue/cd-wall.jpg", "Vintage boombox, telephone, and wall art", "The corner"],
  ]],
  ["party", "The party", [
    ["assets/venue/artist-wall.jpg", "Guests gathered at Darren's bar", "The crew"],
    ["assets/venue/bar-wall.png", "Guest beside Darren's wall of record covers", "One more"],
  ]],
];
for (const [name, label, prints] of categories) {
  if (!gallery.includes(`data-stack="${name}"`)) fail(`Missing the ${label} stack`);
  if (!gallery.includes(`>${label}</span>`)) fail(`Category cover must read ${label}`);
  for (const [src, alt, caption] of prints) {
    if (!stackView.includes(`src="${src}"`)) fail(`${label} is missing ${src}`);
    if (!stackView.includes(`alt="${alt}"`)) fail(`${label} alt drifted for ${src}`);
    if (!stackView.includes(`>${caption}</span>`)) fail(`${label} caption drifted for ${src}`);
  }
}
if (!gallery.includes('id="footage-vcr"') || !gallery.includes(">THE FOOTAGE</span>")) {
  fail("Footage must live in the VCR deck");
}
if (!gallery.includes('src="assets/venue/darrens-vhs-deck.png"')) {
  fail("The footage deck must use the rendered VHS");
}
if (!gallery.includes('data-src="assets/venue/venue-loop.mp4"')) fail("The footage deck needs the venue tape");
if (/spinwheel|sebneil|NextWork|Sébastien|dreamstime/i.test(gallery)) fail("Reference screenshots must stay out of the gallery");
if (js.includes("startPhotoRing") || css.includes("transform-style: preserve-3d")) {
  fail("The spinning photo ring must stay removed");
}
if (!css.includes(".polaroid.laser .polaroid-sheet::after") || !js.includes("querySelectorAll('.stack-prints .polaroid')")) {
  fail("Lasers stay on the category covers, and opened prints use the viewer");
}
if (!js.includes("setMemoryView") || !css.includes(".vcr-body")) fail("The VCR must open the footage");

const contactAt = html.indexOf('id="contact"');
const contactOpen = contactAt < 0 ? -1 : html.lastIndexOf("<section", contactAt);
const contactClose = contactAt < 0 ? -1 : html.indexOf("</section>", contactAt);
const contact = contactOpen < 0 || contactClose < 0 ? "" : html.slice(contactOpen, contactClose);
if (!contact.includes("FIND<br>THE DOOR.")) fail("Contact heading must stay FIND THE DOOR.");
if (!contact.includes('class="page-content contact-layout"')) fail("Contact must keep the v10 two-column layout");
if (!css.includes(".form-layout,.contact-layout{display:grid;grid-template-columns:1fr minmax(340px,540px)")) {
  fail("Contact layout must stay two columns beside the form");
}
if (!css.includes(".form-layout,.contact-layout{grid-template-columns:1fr}")) {
  fail("Contact layout must stack on a narrow screen");
}
if (/<iframe\b/i.test(contact)) fail("Contact must present the map as a link, not an embed");
if (contact.includes("hello@darrensspeakeasy.com") || contact.includes("events@darrensspeakeasy.com")) {
  fail("Contact must use the venue email, not the prototype inboxes");
}
if (contact.includes("this prototype does not send")) fail("Contact send must leave the preview demo behind");
const detailsMarker = '<div class="contact-details">';
const detailsStart = contact.indexOf(detailsMarker);
const detailsEnd = detailsStart < 0 ? -1 : contact.indexOf("</div>", detailsStart);
const details = detailsStart < 0 || detailsEnd < 0 ? "" : contact.slice(detailsStart + detailsMarker.length, detailsEnd);
if (details !== renderContactDetails()) fail("Contact details drifted from the verified venue facts");
const formStart = contact.indexOf('id="contact-form"');
const form = formStart < 0 ? "" : contact.slice(formStart, contact.indexOf("</form>", formStart));
const contactOrder = [">NAME<input", ">EMAIL<input", ">MESSAGE<textarea"].map((label) => form.indexOf(label));
if (
  contactOrder.some((index) => index < 0) ||
  contactOrder.some((index, position) => position > 0 && index < contactOrder[position - 1]!)
) {
  fail("Contact fields must stay name, email, message");
}
if (!form.includes('action="/api/contact-messages"') || form.includes("/api/reservation-requests")) {
  fail("Contact messages must post to their own endpoint");
}
if (!form.includes('id="send-message"') || !form.includes(">SEND MESSAGE<")) fail("Contact submit must stay SEND MESSAGE");
if (!form.includes('id="message-status"') || !form.includes('role="status"') || !form.includes('aria-live="assertive"')) {
  fail("Contact feedback must be an on-page live region");
}
if (!form.includes("This sends a note to the bar. It does not request a table.")) {
  fail("A contact message must stay distinct from a table request");
}
if (form.includes("YOU'RE ON THE LIST") || form.includes("REQUEST A TABLE")) fail("Contact form reused the reservation confirmation");
if (!js.includes("/api/contact-messages") || !js.includes("contactPending") || !js.includes("MESSAGE RECEIVED")) {
  fail("Contact submit must send one idempotent message and show received on the page");
}
if (js.includes("this prototype does not send email")) fail("Contact preview demo is still wired to Send Message");

if (failures.length > 0) {
  for (const message of failures) console.error(`FAIL ${message}`);
  process.exit(1);
}

console.log("Lint passed: verified markup, CSS baselines, hash history, events, social accounts, contact, and ignored secrets.");
