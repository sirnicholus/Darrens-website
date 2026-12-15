// Generated from scripts/events-content.ts. Edit that file, then rebuild.
export const VENUE_TIME_ZONE = "America/Los_Angeles";
export const nights = [
  {
    "id": "Hey Ma",
    "label": "THURS",
    "date": "DEC. 17TH",
    "kicker": "LADIES NIGHT",
    "title": "Drink Specials, 2000s Hip Hop + RnB",
    "summary": "This one goes out to the ladies"
  },
  {
    "id": "Pull Up",
    "label": "FRI",
    "date": "DEC. 18TH",
    "kicker": "THE PULL UP",
    "title": "2000s Hip Hop + RnB, Late nights.",
    "summary": "Come have fun with us."
  },
  {
    "id": "Pull up",
    "label": "SAT",
    "date": "DEC. 19TH",
    "kicker": "THE PULL UP",
    "title": "2000s Hip Hop + RnB, Late nights.",
    "summary": "Come have fun with us."
  }
];
export const datedEvents = [];
export const socialLinks = [
  {
    "label": "INSTAGRAM",
    "href": "https://www.instagram.com/darrensspeakeasy"
  },
  {
    "label": "TIKTOK",
    "href": "https://www.tiktok.com/@darrensspeakeasyrenton"
  },
  {
    "label": "FACEBOOK",
    "href": "https://www.facebook.com/darrensspeakeasy"
  }
];
export const catalog = { nights, dated: datedEvents, social: socialLinks };
function escapeHtml(value        )         {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function liveHref(href               )                {
  if (!href) return null;
  let url     ;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  return url.href;
}
function venueWhen(iso        )                   {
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
  const part = (type        )         => parts.find((item) => item.type === type)?.value ?? "";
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
function partitionEvents(source         , now      )            {
  const current                  = source.nights.map((night) => ({
    id: night.id,
    label: night.label,
    date: night.date,
    kicker: night.kicker,
    title: night.title,
    summary: night.summary,
    state: "current",
    when: null,
  }));
  const past                  = [];
  for (const event of source.dated) {
    const start = new Date(event.startsAt).getTime();
    const end = new Date(event.endsAt).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const when = venueWhen(event.startsAt);
    if (!when) continue;
    const item                = {
      id: event.id,
      label: when.weekday,
      date: null,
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
  const view            = current.length > 0 ? "current" : past.length > 0 ? "past" : "empty";
  return { current, past, view };
}
function articleHtml(event               )         {
  const past = event.state === "past" ? ' class="is-past"' : "";
  const datetime = event.startsAt ? ` datetime="${escapeHtml(event.startsAt)}"` : "";
  const day = event.when ? event.when.weekday : event.label;
  const date = event.date ? `<br>${escapeHtml(event.date)}` : "";
  const summary = event.when ? `${event.summary} ${event.when.dateLabel}, ${event.when.clock}.` : event.summary;
  return `<article${past}><time${datetime}>${escapeHtml(day)}${date}</time><div><span>${escapeHtml(event.kicker)}</span><h2>${escapeHtml(event.title)}</h2><p>${escapeHtml(summary)}</p></div><button type="button" disabled>DETAILS →</button></article>`;
}
function renderEvents(partition           )         {
  if (partition.view === "empty") return '<p class="event-empty">NO NIGHTS ARE POSTED.</p>';
  return [...partition.current, ...partition.past].map((event) => articleHtml(event)).join("");
}
function renderSocial(links                       )         {
  return links
    .map((link) => {
      const inner = `${escapeHtml(link.label)} <span>↗</span>`;
      const href = liveHref(link.href);
      if (!href) return `<a aria-disabled="true">${inner}</a>`;
      return `<a href="${escapeHtml(href)}">${inner}</a>`;
    })
    .join("");
}
function paint(doc               , source         , now      )            {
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
export { escapeHtml, liveHref, venueWhen, partitionEvents, renderEvents, renderSocial, paint };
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
