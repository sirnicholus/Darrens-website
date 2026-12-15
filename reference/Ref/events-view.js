// Generated from scripts/events-content.ts. Edit that file, then rebuild.
export const VENUE_TIME_ZONE = "America/Los_Angeles";
export const GUIDE_YEAR = 2026;
export const GUIDE_MONTHS = [[1,"JAN","JANUARY"],[2,"FEB","FEBRUARY"],[3,"MAR","MARCH"],[4,"APR","APRIL"],[5,"MAY","MAY"],[6,"JUN","JUNE"],[7,"JUL","JULY"],[8,"AUG","AUGUST"],[9,"SEP","SEPTEMBER"],[10,"OCT","OCTOBER"],[11,"NOV","NOVEMBER"],[12,"DEC","DECEMBER"]];
export const nights = [
  {
    "id": "Hey Ma",
    "month": 12,
    "label": "THURS",
    "date": "DEC. 17TH",
    "kicker": "LADIES NIGHT",
    "title": "Drink Specials, 2000s Hip Hop + RnB",
    "summary": "This one goes out to the ladies"
  },
  {
    "id": "Pull Up",
    "month": 12,
    "label": "FRI",
    "date": "DEC. 18TH",
    "kicker": "THE PULL UP",
    "title": "2000s Hip Hop + RnB, Late nights.",
    "summary": "Come have fun with us."
  },
  {
    "id": "Pull up",
    "month": 12,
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
  const monthIndex = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: VENUE_TIME_ZONE, month: "numeric" }).format(date),
  );
  if (!weekday || !hour || !minute || !dayPeriod || !zone || !month || !day || !monthIndex) return null;
  return { weekday, clock: `${hour}:${minute} ${dayPeriod} ${zone}`, dateLabel: `${month} ${day}`, monthIndex };
}
function guideMonth(now      )         {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: VENUE_TIME_ZONE,
    month: "numeric",
    year: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((item) => item.type === "year")?.value);
  const month = Number(parts.find((item) => item.type === "month")?.value);
  if (year === GUIDE_YEAR && month >= 1 && month <= 12) return month;
  return 12;
}
function partitionEvents(source         , now      )            {
  const current                  = source.nights.map((night) => ({
    id: night.id,
    month: night.month,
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
      month: when.monthIndex,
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
function postedCopy(event               )         {
  if (event.when) return `${event.summary} ${event.when.dateLabel}, ${event.when.clock}.`;
  return event.summary;
}
function monthName(month        )         {
  return GUIDE_MONTHS.find((item) => item[0] === month)?.[2] ?? "";
}
function tabHtml(event               , selected         , clone         )         {
  const past = event.state === "past" ? " is-past" : "";
  const current = selected ? " is-selected" : "";
  const datetime = event.startsAt ? ` datetime="${escapeHtml(event.startsAt)}"` : "";
  const day = event.when ? event.when.weekday : event.label;
  const date = event.date ? `<br>${escapeHtml(event.date)}` : "";
  const pressed = !clone && selected ? "true" : "false";
  const hidden = clone ? ' tabindex="-1" aria-hidden="true"' : "";
  return `<button type="button" class="wega-card${current}${past}" data-guide-event="${escapeHtml(event.id)}" aria-selected="${pressed}"${hidden}><time${datetime}>${escapeHtml(day)}${date}</time><span>${escapeHtml(event.kicker)}</span><strong>${escapeHtml(event.title)}</strong></button>`;
}
function infoHtml(event                           , month        )         {
  if (!event) {
    return `<div class="wega-info" aria-live="polite"><p class="wega-kicker">${GUIDE_YEAR}</p><h2>${monthName(month)}</h2><p>NO LISTINGS THIS MONTH.</p></div>`;
  }
  const when = event.date ? `${event.label}, ${event.date}` : event.label;
  const copy = postedCopy(event);
  const body = copy ? `<p>${escapeHtml(copy)}</p>` : "<p>NO FURTHER DETAILS POSTED.</p>";
  return `<div class="wega-info" aria-live="polite"><p class="wega-kicker">${escapeHtml(event.kicker)}</p><h2>${escapeHtml(event.title)}</h2><p class="wega-when">${escapeHtml(when)}</p>${body}</div>`;
}
function screenHtml(events                          , selected                           , label        )         {
  if (!events.length) {
    return `<div class="wega-screen"><p class="wega-empty">NO LISTINGS THIS MONTH.</p><div class="wega-glass" aria-hidden="true"></div></div>`;
  }
  const cards = (clone         ) => events.map((event) => tabHtml(event, event.id === selected?.id, clone)).join("");
  return `<div class="wega-screen" aria-label="${label}"><div class="wega-track">${cards(false)}${cards(true)}</div><div class="wega-glass" aria-hidden="true"></div></div>`;
}
function renderEvents(partition           , month = 12, selectedId = "")         {
  if (partition.view === "empty") return '<p class="event-empty">NO NIGHTS ARE POSTED.</p>';
  const viewMonth = month >= 1 && month <= 12 ? month : 12;
  const events = [...partition.current, ...partition.past].filter((event) => event.month === viewMonth);
  const selected = events.find((event) => event.id === selectedId) ?? events[0];
  const prev = viewMonth <= 1 ? " disabled" : "";
  const next = viewMonth >= 12 ? " disabled" : "";
  const chips = GUIDE_MONTHS.map(([index, short]) => {
    const on = index === viewMonth;
    return `<button type="button" class="wega-month${on ? " is-current" : ""}" data-guide-month="${index}" aria-selected="${on ? "true" : "false"}">${short}</button>`;
  }).join("");
  const label = monthName(viewMonth);
  return `<div class="wega" data-month="${viewMonth}" data-selected="${escapeHtml(selected?.id ?? "")}"><div class="wega-bar"><p class="wega-year">${GUIDE_YEAR}</p><div class="wega-months" role="tablist" aria-label="${GUIDE_YEAR}"><button type="button" class="wega-step" data-guide-step="-1"${prev} aria-label="Previous month">◀</button>${chips}<button type="button" class="wega-step" data-guide-step="1"${next} aria-label="Next month">▶</button></div></div><div class="wega-set"><img class="wega-photo" src="assets/venue/crt-set.png" alt="" width="1024" height="1024"><div class="wega-bezel">${screenHtml(events, selected, label)}</div></div>${infoHtml(selected, viewMonth)}</div>`;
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
function guideChoice(list           , now      )                                      {
  const stored = Number(list.dataset.guideMonth);
  if (stored >= 1 && stored <= 12) return { month: stored, selected: list.dataset.guideSelected ?? "" };
  const root = list.querySelector?.("[data-month]") ?? null;
  return { month: guideMonth(now), selected: root?.getAttribute("data-selected") ?? "" };
}
function paint(doc               , source         , now      )            {
  const partition = partitionEvents(source, now);
  const list = doc.getElementById("event-list");
  if (list) {
    const choice = guideChoice(list, now);
    list.dataset.eventState = partition.view;
    list.innerHTML = renderEvents(partition, choice.month, choice.selected);
    const root = list.querySelector?.("[data-month]") ?? null;
    list.dataset.guideMonth = root?.getAttribute("data-month") ?? String(choice.month);
    list.dataset.guideSelected = root?.getAttribute("data-selected") ?? "";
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
    const control = node && node.closest ? node.closest("[data-guide-month], [data-guide-step], [data-guide-event]") : null;
    if (!control || control.hasAttribute("disabled")) return;
    const step = control.getAttribute("data-guide-step");
    const monthAttr = control.getAttribute("data-guide-month");
    const eventId = control.getAttribute("data-guide-event");
    const current = Number(list.dataset.guideMonth || "12");
    if (step) {
      list.dataset.guideMonth = String(Math.min(12, Math.max(1, current + Number(step))));
      list.dataset.guideSelected = "";
    } else if (monthAttr) {
      list.dataset.guideMonth = monthAttr;
      list.dataset.guideSelected = "";
    } else if (eventId) {
      list.dataset.guideMonth = String(current);
      list.dataset.guideSelected = eventId;
    } else return;
    event.preventDefault();
    paint(document, catalog, new Date());
    const shown = list.querySelector(".wega-month.is-current");
    if (shown && shown.scrollIntoView) shown.scrollIntoView({ inline: "center", block: "nearest" });
  });
  if (social) social.addEventListener("click", (event) => {
    const node = event.target && event.target.nodeType === 1 ? event.target : event.target && event.target.parentElement;
    const link = node && node.closest ? node.closest("a") : null;
    if (!link) return;
    if (link.getAttribute("aria-disabled") === "true" || !link.hasAttribute("href")) event.preventDefault();
  });
  paint(document, catalog, new Date());
  const shown = list && list.querySelector(".wega-month.is-current");
  if (shown && shown.scrollIntoView) shown.scrollIntoView({ inline: "center", block: "nearest" });
}
