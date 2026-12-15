import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { siteSource } from "./paths.ts";

/**
 * Local events and social content for Darren's Speakeasy.
 *
 * The three nights are the v10 audit lineup, in that order. The venue's own
 * events page (https://darrensspeakeasyrenton.com/events/) publishes no dated
 * events, so nothing here has a clock time, a price, or a details URL.
 * Renton is represented in America/Los_Angeles whenever a confirmed instant exists.
 *
 * Instagram, TikTok, and Facebook are the accounts the venue named for this page.
 */

export const VENUE_TIME_ZONE = "America/Los_Angeles" as const;

export type Night = {
  id: string;
  label: "FRI" | "SAT" | "SUN";
  kicker: string;
  title: string;
  summary: string;
};

export type DatedEvent = {
  id: string;
  kicker: string;
  title: string;
  summary: string;
  startsAt: string;
  endsAt: string;
};

export type SocialLink = {
  label: "INSTAGRAM" | "TIKTOK" | "FACEBOOK";
  href: string | null;
};

export type Catalog = {
  nights: readonly Night[];
  dated: readonly DatedEvent[];
  social: readonly SocialLink[];
};

export type VenueWhen = {
  weekday: string;
  clock: string;
  dateLabel: string;
};

export type RenderedEvent = {
  id: string;
  label: string;
  kicker: string;
  title: string;
  summary: string;
  state: "current" | "past";
  when: VenueWhen | null;
  startsAt?: string;
};

export type EventView = "current" | "past" | "empty";

export type Partition = {
  current: RenderedEvent[];
  past: RenderedEvent[];
  view: EventView;
};

export const nights: readonly Night[] = [
  {
    id: "throwback",
    label: "FRI",
    kicker: "THE THROWBACK",
    title: "90s R&B NIGHT",
    summary: "Slow jams, remixes, and dance-floor essentials.",
  },
  {
    id: "replay",
    label: "SAT",
    kicker: "THE REPLAY",
    title: "2000s POP + HIP-HOP",
    summary: "The songs you still know every word to.",
  },
  {
    id: "wind-down",
    label: "SUN",
    kicker: "THE WIND DOWN",
    title: "VINYL & VIBES",
    summary: "Easy grooves for the final night of the weekend.",
  },
];

export const datedEvents: readonly DatedEvent[] = [];

export const socialLinks: readonly SocialLink[] = [
  { label: "INSTAGRAM", href: "https://www.instagram.com/darrensspeakeasy" },
  { label: "TIKTOK", href: "https://www.tiktok.com/@darrensspeakeasyrenton" },
  { label: "FACEBOOK", href: "https://www.facebook.com/darrensspeakeasy" },
];

/** Full-page background for Events. Decorative, so the page image uses an empty alt. */
export const eventsBackground = {
  src: "assets/venue/pool-table.jpg",
  width: 771,
  height: 1024,
} as const;

export const catalog: Catalog = { nights, dated: datedEvents, social: socialLinks };

type PaintNode = {
  innerHTML: string;
  dataset: { eventState: string };
};

type PaintDocument = {
  getElementById(id: string): PaintNode | null;
};

export function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function liveHref(href: string | null): string | null {
  if (!href) return null;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  return url.href;
}

export function venueWhen(iso: string): VenueWhen | null {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: VENUE_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).formatToParts(date);
  const part = (type: string): string => parts.find((item) => item.type === type)?.value ?? "";
  const weekday = part("weekday").toUpperCase();
  const hour = part("hour");
  const minute = part("minute");
  const dayPeriod = part("dayPeriod").toUpperCase();
  const zone = part("timeZoneName");
  const month = part("month");
  const day = part("day");
  if (!weekday || !hour || !minute || !dayPeriod || !zone || !month || !day) return null;
  return { weekday, clock: `${hour}:${minute} ${dayPeriod} ${zone}`, dateLabel: `${month} ${day}` };
}

export function partitionEvents(source: Catalog, now: Date): Partition {
  const current: RenderedEvent[] = source.nights.map((night) => ({
    id: night.id,
    label: night.label,
    kicker: night.kicker,
    title: night.title,
    summary: night.summary,
    state: "current",
    when: null,
  }));
  const past: RenderedEvent[] = [];
  for (const event of source.dated) {
    const start = new Date(event.startsAt).getTime();
    const end = new Date(event.endsAt).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const when = venueWhen(event.startsAt);
    if (!when) continue;
    const item: RenderedEvent = {
      id: event.id,
      label: when.weekday,
      kicker: event.kicker,
      title: event.title,
      summary: event.summary,
      state: now.getTime() < end ? "current" : "past",
      when,
      startsAt: event.startsAt,
    };
    if (item.state === "current") current.push(item);
    else past.push(item);
  }
  const view: EventView = current.length > 0 ? "current" : past.length > 0 ? "past" : "empty";
  return { current, past, view };
}

function articleHtml(event: RenderedEvent): string {
  const past = event.state === "past" ? ' class="is-past"' : "";
  const datetime = event.startsAt ? ` datetime="${escapeHtml(event.startsAt)}"` : "";
  const label = event.when ? event.when.weekday : event.label;
  const summary = event.when ? `${event.summary} ${event.when.dateLabel}, ${event.when.clock}.` : event.summary;
  return `<article${past}><time${datetime}>${escapeHtml(label)}</time><div><span>${escapeHtml(event.kicker)}</span><h2>${escapeHtml(event.title)}</h2><p>${escapeHtml(summary)}</p></div><button type="button" disabled>DETAILS →</button></article>`;
}

export function renderEvents(partition: Partition): string {
  if (partition.view === "empty") return '<p class="event-empty">NO NIGHTS ARE POSTED.</p>';
  return [...partition.current, ...partition.past].map((event) => articleHtml(event)).join("");
}

export function renderSocial(links: readonly SocialLink[]): string {
  return links
    .map((link) => {
      const inner = `${escapeHtml(link.label)} <span>↗</span>`;
      const href = liveHref(link.href);
      if (!href) return `<a aria-disabled="true">${inner}</a>`;
      return `<a href="${escapeHtml(href)}">${inner}</a>`;
    })
    .join("");
}

export function paint(doc: PaintDocument, source: Catalog, now: Date): Partition {
  const partition = partitionEvents(source, now);
  const list = doc.getElementById("event-list");
  if (list) {
    list.dataset.eventState = partition.view;
    list.innerHTML = renderEvents(partition);
  }
  const social = doc.getElementById("social-links");
  if (social) social.innerHTML = renderSocial(source.social);
  return partition;
}

const browserBootstrap = `
if (typeof document !== "undefined") {
  const list = document.getElementById("event-list");
  const social = document.getElementById("social-links");
  if (list) list.addEventListener("click", (event) => {
    const node = event.target && event.target.nodeType === 1 ? event.target : event.target && event.target.parentElement;
    if (node && node.closest && node.closest("button")) event.preventDefault();
  });
  if (social) social.addEventListener("click", (event) => {
    const node = event.target && event.target.nodeType === 1 ? event.target : event.target && event.target.parentElement;
    const link = node && node.closest ? node.closest("a") : null;
    if (!link) return;
    if (link.getAttribute("aria-disabled") === "true" || !link.hasAttribute("href")) event.preventDefault();
  });
  paint(document, catalog, new Date());
}
`;

export function browserSource(): string {
  return [
    "// Generated from scripts/events-content.ts. Edit that file, then rebuild.",
    `export const VENUE_TIME_ZONE = ${JSON.stringify(VENUE_TIME_ZONE)};`,
    `export const nights = ${JSON.stringify(nights, null, 2)};`,
    `export const datedEvents = ${JSON.stringify(datedEvents, null, 2)};`,
    `export const socialLinks = ${JSON.stringify(socialLinks, null, 2)};`,
    "export const catalog = { nights, dated: datedEvents, social: socialLinks };",
    escapeHtml.toString(),
    liveHref.toString(),
    venueWhen.toString(),
    partitionEvents.toString(),
    articleHtml.toString(),
    renderEvents.toString(),
    renderSocial.toString(),
    paint.toString(),
    "export { escapeHtml, liveHref, venueWhen, partitionEvents, renderEvents, renderSocial, paint };",
    browserBootstrap.trim(),
    "",
  ].join("\n");
}

export const eventsViewPath = resolve(siteSource, "events-view.js");

export function writeBrowserModule(): void {
  const next = browserSource();
  try {
    if (readFileSync(eventsViewPath, "utf8") === next) return;
  } catch {
    // The module is created on first build.
  }
  writeFileSync(eventsViewPath, next);
}
