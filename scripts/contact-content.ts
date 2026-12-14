import { escapeHtml } from "./events-content.ts";

/**
 * Contact facts published by Darren's Speakeasy.
 *
 * Address, hours, and the wayfinding sentence are on
 * https://darrensspeakeasyrenton.com/. Phone and email are on
 * https://darrensspeakeasyrenton.com/contact/. The street address is the
 * location shown here. Instagram stays on the Social page.
 *
 * hello@darrensspeakeasy.com and events@darrensspeakeasy.com are prototype
 * labels. The venue publishes one email for general questions and private events.
 */

export const VENUE_STREET = "200 S. Tobin St Unit D";
export const VENUE_LOCALITY = "Renton, WA 98057";
export const VENUE_HOURS = ["Wed–Sat 7 PM–2 AM", "Sun 7–11 PM", "Mon & Tues closed"] as const;
export const VENUE_HOURS_NOTE = "We sometimes close without notice due to private parties.";
export const VENUE_DIRECTIONS =
  "Find us hidden in the back corner of the parking lot behind the Healhub Behavioral Health building. Look for the neon blue sign.";

export const PHONE_DISPLAY = "206-430-8643";
export const PHONE_HREF = "tel:2064308643";
export const VENUE_EMAIL = "darrensbarrenton@gmail.com";

function plainLink(href: string, label: string): string {
  if (!/^(?:tel:\+?[0-9]+|mailto:[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,})$/i.test(href)) {
    throw new Error(`blocked contact link ${href}`);
  }
  return `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
}

function block(label: string, body: string): string {
  return `<p><b>${escapeHtml(label)}</b><br>${body}</p>`;
}

export function renderContactDetails(): string {
  return [
    block("DARREN'S SPEAKEASY", `${escapeHtml(VENUE_STREET)}<br>${escapeHtml(VENUE_LOCALITY)}`),
    block("HOURS", `${VENUE_HOURS.map((line) => escapeHtml(line)).join("<br>")}<br><span class="hours-note">${escapeHtml(VENUE_HOURS_NOTE)}</span>`),
    block("CALL OR TEXT", plainLink(PHONE_HREF, PHONE_DISPLAY)),
    block("EMAIL", plainLink(`mailto:${VENUE_EMAIL}`, VENUE_EMAIL)),
    block("DIRECTIONS", escapeHtml(VENUE_DIRECTIONS)),
  ].join("");
}
