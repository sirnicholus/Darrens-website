import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DIRECTIONS_HREF,
  FACEBOOK_HREF,
  INSTAGRAM_HREF,
  MAP_HREF,
  PHONE_DISPLAY,
  PHONE_HREF,
  renderContactDetails,
  VENUE_DIRECTIONS,
  VENUE_EMAIL,
  VENUE_HOURS_NOTE,
  VENUE_LOCALITY,
  VENUE_STREET,
} from "./contact-content.ts";
import {
  CONTACT_SAVE_FAILURE,
  contactStoreFromEnv,
  MemoryContactStore,
  MESSAGE_MAX,
  submitContact,
} from "./contact-message.ts";
import { repoRoot, siteSource } from "./paths.ts";

const synthetic = {
  name: "Casey Morgan",
  email: "casey.morgan.example@example.com",
  message: "Synthetic note about the neon sign. Please ignore this local test.",
};

const blankRemote = {
  SUPABASE_URL: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
  RESERVATION_STORE: "",
};

function assertReceived(response: { status: number; body: { state: string } }): void {
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { state: "received" });
  const encoded = JSON.stringify(response.body);
  assert.equal(encoded.includes("confirmed"), false);
  assert.equal(encoded.includes(synthetic.message), false);
}

async function verifyStore(): Promise<void> {
  const store = new MemoryContactStore();
  const key = crypto.randomUUID();
  assertReceived(await submitContact(synthetic, key, store));
  assertReceived(await submitContact(synthetic, key, store));
  assert.equal(store.size(), 1);

  const parallel = new MemoryContactStore(40);
  const parallelKey = crypto.randomUUID();
  const raced = await Promise.all([
    submitContact(synthetic, parallelKey, parallel),
    submitContact(synthetic, parallelKey, parallel),
  ]);
  raced.forEach(assertReceived);
  assert.equal(parallel.size(), 1);

  const changed = await submitContact({ ...synthetic, message: "A different synthetic note." }, key, store);
  assert.equal(changed.status, 409);
  assert.equal(store.size(), 1);

  const reservationShaped = await submitContact(
    { date: "2026-12-20", time: "8:30 PM", partySize: "4 guests", name: synthetic.name, email: synthetic.email },
    crypto.randomUUID(),
    store,
  );
  assert.equal(reservationShaped.status, 400);
  assert.equal(store.size(), 1);

  const email = await submitContact({ ...synthetic, email: "not-an-email" }, crypto.randomUUID(), store);
  assert.equal(email.status, 400);
  assert.equal(email.body.state, "error");
  if (email.body.state === "error") {
    assert.equal(email.body.field, "email");
    assert.equal(email.body.message.includes(synthetic.email), false);
  }

  const blank = await submitContact({ ...synthetic, message: "   \n" }, crypto.randomUUID(), store);
  assert.equal(blank.status, 400);
  if (blank.body.state === "error") assert.equal(blank.body.field, "message");

  const longNote = await submitContact(
    { ...synthetic, message: "a".repeat(MESSAGE_MAX + 1) },
    crypto.randomUUID(),
    store,
  );
  assert.equal(longNote.status, 400);
  const kept = await submitContact(
    { ...synthetic, message: `Line one.\nLine two. ${"b".repeat(40)}` },
    crypto.randomUUID(),
    store,
  );
  assertReceived(kept);
  assert.equal(store.size(), 2);

  const missing = await submitContact(synthetic, undefined, store);
  assert.equal(missing.status, 400);
  assert.equal(store.size(), 2);

  const closed = contactStoreFromEnv({ CONTACT_STORE: "memory", NODE_ENV: "production" });
  const refused = await submitContact(synthetic, crypto.randomUUID(), closed);
  assert.equal(refused.status, 503);
  assert.equal(refused.body.state, "error");
  if (refused.body.state === "error") assert.equal(refused.body.message, CONTACT_SAVE_FAILURE);
}

function startServer(port: number, env: Record<string, string>): ChildProcess {
  return spawn(process.execPath, ["scripts/serve.ts"], {
    cwd: repoRoot,
    env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", PORT: String(port), ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

async function waitForServer(child: ChildProcess): Promise<void> {
  let output = "";
  child.stdout?.setEncoding("utf8");
  child.stderr?.setEncoding("utf8");
  child.stdout?.on("data", (chunk: string) => {
    output += chunk;
  });
  child.stderr?.on("data", (chunk: string) => {
    output += chunk;
  });
  const ready = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(output || "server did not start")), 8000);
    const watch = (chunk: string): void => {
      if (!chunk.includes("Darren's Speakeasy")) return;
      clearTimeout(timer);
      resolve();
    };
    child.stdout?.on("data", watch);
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`server exited ${code}: ${output}`));
    });
  });
  await ready;
}

async function stopServer(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null) return;
  child.kill("SIGTERM");
  await Promise.race([once(child, "exit"), new Promise((resolve) => setTimeout(resolve, 2000))]);
}

async function post(
  port: number,
  path: string,
  body: unknown,
  key?: string,
  headers: Record<string, string> = {},
): Promise<Response> {
  return fetch(`http://127.0.0.1:${port}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

async function verifyHttp(): Promise<void> {
  const port = 4321;
  const child = startServer(port, { ...blankRemote, CONTACT_STORE: "memory" });
  try {
    await waitForServer(child);
    const key = crypto.randomUUID();
    const created = await post(port, "/api/contact-messages", synthetic, key);
    assert.equal(created.status, 200);
    assert.deepEqual(await created.json(), { state: "received" });
    const replay = await post(port, "/api/contact-messages", synthetic, key);
    assert.equal(replay.status, 200);
    assert.deepEqual(await replay.json(), { state: "received" });
    const conflict = await post(port, "/api/contact-messages", { ...synthetic, name: "Other Guest" }, key);
    assert.equal(conflict.status, 409);
    const invalid = await post(port, "/api/contact-messages", { ...synthetic, email: "bad" }, crypto.randomUUID());
    const invalidBody = (await invalid.json()) as { state: string; message: string; field?: string };
    assert.equal(invalid.status, 400);
    assert.equal(invalidBody.field, "email");
    assert.equal(invalidBody.message.includes(synthetic.message), false);
    const crossed = await post(
      port,
      "/api/reservation-requests",
      synthetic,
      crypto.randomUUID(),
    );
    assert.equal(crossed.status, 400);
    const recovered = await post(port, "/api/contact-messages", synthetic, crypto.randomUUID());
    assert.equal(recovered.status, 200);
  } finally {
    await stopServer(child);
  }

  const closedPort = 4322;
  const closed = startServer(closedPort, blankRemote);
  try {
    await waitForServer(closed);
    const response = await post(closedPort, "/api/contact-messages", synthetic, crypto.randomUUID());
    const body = (await response.json()) as { message?: string };
    assert.equal(response.status, 503);
    assert.equal(body.message, CONTACT_SAVE_FAILURE);
  } finally {
    await stopServer(closed);
  }
}

async function fetchText(url: string): Promise<{ ok: boolean; status: number; finalUrl: string; text: string }> {
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0", Accept: "text/html" },
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
  });
  return { ok: response.ok, status: response.status, finalUrl: response.url, text: await response.text() };
}

async function verifyLinks(): Promise<void> {
  const page = readFileSync(resolve(siteSource, "index.html"), "utf8");
  const contactAt = page.indexOf('id="contact"');
  const contact = page.slice(page.lastIndexOf("<section", contactAt), page.indexOf("</section>", contactAt));
  assert.equal(contact.includes("FIND<br>THE DOOR."), true);
  assert.equal(contact.includes(renderContactDetails()), true);
  assert.equal(contact.includes("<iframe"), false);
  assert.equal(contact.includes("hello@darrensspeakeasy.com"), false);
  assert.equal(contact.includes("events@darrensspeakeasy.com"), false);

  const home = await fetchText("https://darrensspeakeasyrenton.com/");
  assert.equal(home.ok, true);
  assert.match(home.text, /200 S\. Tobin St Unit D/);
  assert.match(home.text, /Renton, WA 98057/);
  assert.match(home.text, /Mon\s*&amp;\s*Tues Closed|Mon\s*&\s*Tues Closed/i);
  assert.match(home.text, /Sun\s*7pm-11pm/i);
  assert.match(home.text, /Wed\s*[–-]\s*Sat\s*7PM\s*[–-]\s*2AM/i);
  assert.match(home.text, /Healhub Behavioral Health/);
  assert.match(home.text, /neon blue sign/i);

  const venueContact = await fetchText("https://darrensspeakeasyrenton.com/contact/");
  assert.equal(venueContact.ok, true);
  assert.match(venueContact.text, new RegExp(PHONE_DISPLAY.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(venueContact.text, new RegExp(VENUE_EMAIL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(venueContact.text, new RegExp(`href="${PHONE_HREF}"`));
  assert.match(venueContact.text, new RegExp(`href="${INSTAGRAM_HREF}"`));
  assert.match(venueContact.text, new RegExp(`href="${FACEBOOK_HREF}"`));

  const map = await fetchText(MAP_HREF);
  assert.equal(map.ok, true);
  assert.match(map.text, /Darren(?:'|&#0?39;|&#x27;)s Speakeasy/);
  assert.match(map.text, /200 S Tobin St/);
  assert.match(map.text, /98057/);
  assert.match(map.text, /430-8643|4308643/);

  const directions = await fetchText(DIRECTIONS_HREF);
  assert.equal(directions.ok, true);
  assert.match(directions.text, /Darren|Tobin|98057/i);

  const profile = await fetchText(INSTAGRAM_HREF);
  assert.equal(profile.ok, true);
  assert.match(profile.text, /og:title" content="Darren(?:&#039;|')s Speakeasy \/ Renton Bar \(&#064;darrensspeakeasy\)/);

  const facebook = await fetchText(FACEBOOK_HREF);
  assert.equal(facebook.status < 500, true);
  assert.match(`${facebook.finalUrl}\n${facebook.text.slice(0, 500)}`, /darrenssocialclub/i);

  assert.equal(page.includes(VENUE_STREET), true);
  assert.equal(page.includes(VENUE_LOCALITY), true);
  assert.equal(page.includes(VENUE_HOURS_NOTE), true);
  assert.equal(page.includes(VENUE_DIRECTIONS), true);
}

await verifyStore();
await verifyHttp();
await verifyLinks();
console.log(`Verified synthetic message for ${synthetic.name}. Map, directions, phone, email, and social links match the venue.`);
