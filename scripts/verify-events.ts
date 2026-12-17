import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  type Catalog,
  type DatedEvent,
  browserSource,
  catalog,
  eventsViewPath,
  liveHref,
  partitionEvents,
  renderEvents,
  renderSocial,
  venueWhen,
} from "./events-content.ts";
import { siteSource } from "./paths.ts";
import { resolve } from "node:path";

const fridayNight: DatedEvent = {
  id: "friday-sample",
  kicker: "THE SAMPLE",
  title: "A CONFIRMED NIGHT",
  summary: "Posted by the venue.",
  startsAt: "2026-12-12T03:30:00.000Z",
  endsAt: "2026-12-12T07:00:00.000Z",
};

function catalogWith(dated: DatedEvent[], nights: Catalog["nights"] = []): Catalog {
  return { nights, dated, social: [] };
}

const friday = venueWhen(fridayNight.startsAt);
assert.ok(friday);
assert.equal(friday.weekday, "FRI");
assert.equal(friday.clock, "7:30 PM PST");
assert.equal(friday.dateLabel, "Dec 11");

const summer = venueWhen("2026-07-04T02:00:00.000Z");
assert.ok(summer);
assert.equal(summer.clock, "7:00 PM PDT");
assert.equal(summer.weekday, "FRI");

const during = partitionEvents(catalogWith([fridayNight]), new Date("2026-12-12T04:00:00.000Z"));
assert.equal(during.view, "current");
assert.equal(during.current.length, 1);
assert.equal(during.past.length, 0);
assert.match(renderEvents(during), /datetime="2026-12-12T03:30:00.000Z"/);
assert.match(renderEvents(during), /Dec 11, 7:30 PM PST/);
assert.doesNotMatch(renderEvents(during), /is-past/);

const upcoming = partitionEvents(catalogWith([fridayNight]), new Date("2026-12-12T02:00:00.000Z"));
assert.equal(upcoming.view, "current");

const ended = partitionEvents(catalogWith([fridayNight]), new Date("2026-12-12T07:00:00.000Z"));
assert.equal(ended.view, "past");
assert.equal(ended.current.length, 0);
assert.match(renderEvents(ended), /is-past/);
assert.match(renderEvents(ended), /<time datetime="2026-12-12T03:30:00.000Z">FRI<\/time>/);

const empty = partitionEvents(catalogWith([]), new Date("2026-12-10T18:00:00.000Z"));
assert.equal(empty.view, "empty");
assert.equal(renderEvents(empty), '<p class="event-empty">NO NIGHTS ARE POSTED.</p>');
assert.doesNotMatch(renderEvents(empty), /DETAILS/);

const invalid = partitionEvents(
  catalogWith([
    { ...fridayNight, id: "backwards", endsAt: fridayNight.startsAt, startsAt: fridayNight.endsAt },
    { ...fridayNight, id: "blank", startsAt: "", endsAt: "" },
  ]),
  new Date("2026-12-10T18:00:00.000Z"),
);
assert.equal(invalid.view, "empty");

const lineup = partitionEvents(catalog, new Date("2026-12-10T18:00:00.000Z"));
assert.equal(lineup.view, "current");
assert.deepEqual(
  lineup.current.map((event) => event.label),
  ["THURS", "FRI", "SAT"],
);
assert.deepEqual(
  lineup.current.map((event) => event.date),
  ["DEC. 17TH", "DEC. 18TH", "DEC. 19TH"],
);
assert.deepEqual(
  lineup.current.map((event) => event.kicker),
  ["LADIES NIGHT", "THE PULL UP", "THE PULL UP"],
);
assert.equal(lineup.past.length, 0);
assert.equal(lineup.current.every((event) => event.when === null), true);
const lineupHtml = renderEvents(lineup);
assert.equal(lineupHtml.includes("PM"), false);
assert.equal(lineupHtml.includes("$"), false);
assert.equal(lineupHtml.includes("href"), false);
assert.equal((lineupHtml.match(/disabled/g) ?? []).length, 1);
assert.equal((lineupHtml.match(/data-guide-month="/g) ?? []).length, 12);
assert.match(lineupHtml, /data-guide-month="12" aria-selected="true"/);
assert.match(lineupHtml, /data-guide-event="Hey Ma" aria-selected="true"/);
assert.equal((lineupHtml.match(/data-guide-event="Hey Ma"/g) ?? []).length, 2);
assert.match(lineupHtml, /class="prevue-track"/);
assert.match(lineupHtml, /class="prevue-name">PULL UP<\/p><p class="prevue-year">2026/);
assert.equal(lineupHtml.includes("PREVUE"), false);

const mixed = partitionEvents(
  { ...catalog, dated: [fridayNight] },
  new Date("2026-12-13T00:00:00.000Z"),
);
assert.equal(mixed.view, "current");
assert.equal(mixed.current.length, 3);
assert.equal(mixed.past.length, 1);
const mixedHtml = renderEvents(mixed);
assert.ok(mixedHtml.indexOf("LADIES NIGHT") < mixedHtml.indexOf("THE PULL UP"));
assert.ok(mixedHtml.indexOf("DEC. 19TH") < mixedHtml.indexOf("is-past"));

assert.equal(liveHref("javascript:alert(1)"), null);
assert.equal(liveHref("http://www.instagram.com/darrensspeakeasy"), null);
assert.equal(liveHref("https://www.instagram.com/darrensspeakeasy"), "https://www.instagram.com/darrensspeakeasy");
const socialHtml = renderSocial(catalog.social);
assert.equal((socialHtml.match(/href="/g) ?? []).length, 3);
assert.match(socialHtml, /href="https:\/\/www\.instagram\.com\/darrensspeakeasy"/);
assert.match(socialHtml, /href="https:\/\/www\.tiktok\.com\/@darrensspeakeasyrenton"/);
assert.match(socialHtml, /href="https:\/\/www\.facebook\.com\/darrensspeakeasy"/);
assert.ok(socialHtml.indexOf("INSTAGRAM") < socialHtml.indexOf("TIKTOK"));
assert.ok(socialHtml.indexOf("TIKTOK") < socialHtml.indexOf("FACEBOOK"));

const html = readFileSync(resolve(siteSource, "index.html"), "utf8");
assert.equal(html.includes("GOOD NIGHTS.<br>DEEP CUTS."), true);
assert.equal(html.includes("STAY IN<br>THE LOOP."), true);
assert.equal(html.includes(lineupHtml), true);
assert.equal(html.includes(socialHtml), true);
assert.equal(readFileSync(eventsViewPath, "utf8"), browserSource());

const shipped = (await import(pathToFileURL(eventsViewPath).href)) as {
  renderEvents: typeof renderEvents;
  partitionEvents: typeof partitionEvents;
  catalog: Catalog;
};
assert.equal(
  shipped.renderEvents(shipped.partitionEvents(shipped.catalog, new Date("2026-12-10T18:00:00.000Z"))),
  lineupHtml,
);

const profile = await fetch("https://www.instagram.com/darrensspeakeasy", {
  headers: { "User-Agent": "Mozilla/5.0", Accept: "text/html" },
  redirect: "follow",
});
assert.equal(profile.ok, true);
const page = await profile.text();
assert.match(page, /og:title" content="Darren(?:&#039;|')s Speakeasy \/ Renton Bar \(&#064;darrensspeakeasy\)/);
assert.match(page, /og:url" content="https:\/\/www\.instagram\.com\/darrensspeakeasy\/?"/);

console.log("Verified current, past, and empty event states. Social links are Instagram, TikTok @darrensspeakeasyrenton, and Facebook.");
