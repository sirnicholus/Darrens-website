import { CONTACT_SAVE_FAILURE, contactStoreFromEnv, submitContact } from "./contact-message.ts";
import { inquiryStoreFromEnv, SAVE_FAILURE, submitInquiry } from "./reservation-request.ts";

const RESERVATION_MAX_BYTES = 2048;
const CONTACT_MAX_BYTES = 16384;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("host") ?? new URL(request.url).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) throw new Error("too-large");
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) throw new Error("too-large");
  if (!text) return {};
  return JSON.parse(text) as unknown;
}

export async function handleReservationRequest(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }
  if (!sameOrigin(request)) {
    return json(403, { state: "error", message: "Send this request from the reservations page." });
  }
  const type = request.headers.get("content-type");
  if (!type?.toLowerCase().startsWith("application/json")) {
    return json(415, { state: "error", message: "Send the date, time, party size, name, and email again." });
  }
  let body: unknown;
  try {
    body = await readJson(request, RESERVATION_MAX_BYTES);
  } catch (caught) {
    const tooLarge = caught instanceof Error && caught.message === "too-large";
    return json(400, {
      state: "error",
      message: tooLarge
        ? "That request is too long. Send only the date, time, party size, name, and email."
        : "Send only the date, time, party size, name, and email.",
    });
  }
  try {
    const header = request.headers.get("idempotency-key") ?? undefined;
    const result = await submitInquiry(body, header, inquiryStoreFromEnv(process.env));
    return json(result.status, result.body);
  } catch {
    return json(503, { state: "error", message: SAVE_FAILURE });
  }
}

export async function handleContactRequest(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }
  if (!sameOrigin(request)) {
    return json(403, { state: "error", message: "Send this message from the contact page." });
  }
  const type = request.headers.get("content-type");
  if (!type?.toLowerCase().startsWith("application/json")) {
    return json(415, { state: "error", message: "Send the name, email, and message again." });
  }
  let body: unknown;
  try {
    body = await readJson(request, CONTACT_MAX_BYTES);
  } catch (caught) {
    const tooLarge = caught instanceof Error && caught.message === "too-large";
    return json(400, {
      state: "error",
      message: tooLarge
        ? "That message is too long. Send only the name, email, and message."
        : "Send only the name, email, and message.",
    });
  }
  try {
    const header = request.headers.get("idempotency-key") ?? undefined;
    const result = await submitContact(body, header, contactStoreFromEnv(process.env));
    return json(result.status, result.body);
  } catch {
    return json(503, { state: "error", message: CONTACT_SAVE_FAILURE });
  }
}
