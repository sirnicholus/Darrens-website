import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { inquiryStoreFromEnv, MemoryInquiryStore, rentonToday, SAVE_FAILURE, submitInquiry } from "./reservation-request.ts";
import { repoRoot } from "./paths.ts";

function plusDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, (day ?? 1) + days)).toISOString().slice(0, 10);
}

const synthetic = {
  date: plusDays(rentonToday(), 9),
  time: "8:30 PM",
  partySize: "4 guests",
  name: "Casey Morgan",
  email: "casey.morgan.example@example.com",
};

function assertReceived(response: { status: number; body: { state: string } }): void {
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { state: "received" });
  assert.equal(JSON.stringify(response.body).includes("confirmed"), false);
}

async function verifyStore(): Promise<void> {
  const store = new MemoryInquiryStore();
  const key = crypto.randomUUID();
  assertReceived(await submitInquiry(synthetic, key, store));
  assertReceived(await submitInquiry(synthetic, key, store));
  assert.equal(store.size(), 1);

  const parallel = new MemoryInquiryStore(40);
  const parallelKey = crypto.randomUUID();
  const raced = await Promise.all([
    submitInquiry(synthetic, parallelKey, parallel),
    submitInquiry(synthetic, parallelKey, parallel),
  ]);
  raced.forEach(assertReceived);
  assert.equal(parallel.size(), 1);

  const changed = await submitInquiry({ ...synthetic, email: "someone.else.example@example.com" }, key, store);
  assert.equal(changed.status, 409);
  assert.equal(store.size(), 1);

  const extra = await submitInquiry({ ...synthetic, phone: "555-0100" }, crypto.randomUUID(), store);
  assert.equal(extra.status, 400);
  assert.equal(store.size(), 1);

  const past = await submitInquiry({ ...synthetic, date: "2020-01-02" }, crypto.randomUUID(), store);
  assert.equal(past.status, 400);
  assert.equal(past.body.state, "error");
  if (past.body.state === "error") assert.equal(past.body.field, "date");

  const time = await submitInquiry({ ...synthetic, time: "9:15 PM" }, crypto.randomUUID(), store);
  assert.equal(time.status, 400);
  const email = await submitInquiry({ ...synthetic, email: "not-an-email" }, crypto.randomUUID(), store);
  assert.equal(email.status, 400);
  const missing = await submitInquiry(synthetic, undefined, store);
  assert.equal(missing.status, 400);
  assert.equal(store.size(), 1);

  const closed = inquiryStoreFromEnv({ RESERVATION_STORE: "memory", NODE_ENV: "production" });
  const refused = await submitInquiry(synthetic, crypto.randomUUID(), closed);
  assert.equal(refused.status, 503);
  assert.equal(refused.body.state, "error");
  if (refused.body.state === "error") assert.equal(refused.body.message, SAVE_FAILURE);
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

async function post(port: number, body: unknown, key?: string, headers: Record<string, string> = {}): Promise<Response> {
  return fetch(`http://127.0.0.1:${port}/api/reservation-requests`, {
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
  const port = 4317;
  const child = startServer(port, { RESERVATION_STORE: "memory" });
  try {
    await waitForServer(child);
    const key = crypto.randomUUID();
    const created = await post(port, synthetic, key);
    assert.equal(created.status, 200);
    assert.deepEqual(await created.json(), { state: "received" });
    const replay = await post(port, synthetic, key);
    assert.equal(replay.status, 200);
    assert.deepEqual(await replay.json(), { state: "received" });
    const conflict = await post(port, { ...synthetic, name: "Other Guest" }, key);
    assert.equal(conflict.status, 409);
    const invalid = await post(port, { ...synthetic, email: "bad" }, crypto.randomUUID());
    const invalidBody = (await invalid.json()) as { state: string; message: string; field?: string };
    assert.equal(invalid.status, 400);
    assert.equal(invalidBody.field, "email");
    assert.equal(invalidBody.message.includes(synthetic.email), false);
    const recovered = await post(port, synthetic, crypto.randomUUID());
    assert.equal(recovered.status, 200);
  } finally {
    await stopServer(child);
  }

  const closedPort = 4318;
  const closed = startServer(closedPort, {});
  try {
    await waitForServer(closed);
    const response = await post(closedPort, synthetic, crypto.randomUUID());
    const body = (await response.json()) as { message?: string };
    assert.equal(response.status, 503);
    assert.equal(body.message, SAVE_FAILURE);
  } finally {
    await stopServer(closed);
  }
}

await verifyStore();
await verifyHttp();
console.log(`Verified synthetic inquiry for ${synthetic.name} on ${synthetic.date} at ${synthetic.time}.`);
