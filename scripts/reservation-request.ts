export const REQUESTED_TIMES = ["7:00 PM", "8:30 PM", "10:00 PM"] as const;
export const PARTY_SIZES = ["2 guests", "3 guests", "4 guests", "5 guests", "6+ guests"] as const;

const FIELDS = ["date", "time", "partySize", "name", "email"] as const;
const EMAIL =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const SAVE_FAILURE =
  "Table requests are not being saved right now. Try again later, call or text 206-430-8643, or email darrensbarrenton@gmail.com.";

export type InquiryField = (typeof FIELDS)[number];

export type StoredInquiry = {
  visitDate: string;
  requestedTime: string;
  partySize: string;
  guestName: string;
  guestEmail: string;
};

export type InquiryStoreResult =
  | { outcome: "inserted" }
  | { outcome: "exists"; row: StoredInquiry };

export interface InquiryStore {
  insertOrRead(idempotencyKey: string, row: StoredInquiry): Promise<InquiryStoreResult>;
}

export class InquiryStoreError extends Error {
  constructor(message = "inquiry store failed") {
    super(message);
    this.name = "InquiryStoreError";
  }
}

type ErrorBody = { state: "error"; message: string; field?: InquiryField };
type ReceivedBody = { state: "received" };

export type InquiryResponse = {
  status: number;
  body: ReceivedBody | ErrorBody;
};

function error(status: number, message: string, field?: InquiryField): InquiryResponse {
  return { status, body: field ? { state: "error", message, field } : { state: "error", message } };
}

export function rentonToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function cleanName(value: string): string | null {
  const name = value.trim();
  if (!name || name.length > 120 || /[\u0000-\u001f\u007f]/.test(name)) return null;
  return name;
}

function cleanEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (email.length < 6 || email.length > 254 || !EMAIL.test(email)) return null;
  return email;
}

function sameInquiry(left: StoredInquiry, right: StoredInquiry): boolean {
  return (
    left.visitDate === right.visitDate &&
    left.requestedTime === right.requestedTime &&
    left.partySize === right.partySize &&
    left.guestName === right.guestName &&
    left.guestEmail === right.guestEmail
  );
}

export async function submitInquiry(
  rawBody: unknown,
  idempotencyKey: string | undefined,
  store: InquiryStore,
): Promise<InquiryResponse> {
  if (!idempotencyKey || !UUID.test(idempotencyKey)) {
    return error(400, "Reload the page, then send your request again.");
  }
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return error(400, "Send only the date, time, party size, name, and email.");
  }

  const record = rawBody as Record<string, unknown>;
  if (Object.keys(record).some((key) => !FIELDS.includes(key as InquiryField))) {
    return error(400, "Send only the date, time, party size, name, and email.");
  }

  const date = record.date;
  const time = record.time;
  const partySize = record.partySize;
  const name = record.name;
  const email = record.email;
  if (typeof date !== "string" || !isRealDate(date.trim())) {
    return error(400, "Choose a real date.", "date");
  }
  const visitDate = date.trim();
  if (visitDate < rentonToday()) {
    return error(400, "Choose today or a later date.", "date");
  }
  if (typeof time !== "string" || !REQUESTED_TIMES.includes(time.trim() as (typeof REQUESTED_TIMES)[number])) {
    return error(400, "Choose 7:00 PM, 8:30 PM, or 10:00 PM. These are request preferences, not open tables.", "time");
  }
  if (typeof partySize !== "string" || !PARTY_SIZES.includes(partySize.trim() as (typeof PARTY_SIZES)[number])) {
    return error(400, "Choose a party size.", "partySize");
  }
  if (typeof name !== "string" || !cleanName(name)) {
    return error(400, name && typeof name === "string" && name.trim().length > 120
      ? "Enter a name using 120 characters or fewer."
      : "Enter your name.", "name");
  }
  if (typeof email !== "string" || !cleanEmail(email)) {
    return error(400, "Enter a valid email address.", "email");
  }

  const inquiry: StoredInquiry = {
    visitDate,
    requestedTime: time.trim(),
    partySize: partySize.trim(),
    guestName: cleanName(name) as string,
    guestEmail: cleanEmail(email) as string,
  };

  try {
    const saved = await store.insertOrRead(idempotencyKey.toLowerCase(), inquiry);
    if (saved.outcome === "exists" && !sameInquiry(saved.row, inquiry)) {
      return error(409, "This page already sent a different request. Reload and send it again.");
    }
    return { status: 200, body: { state: "received" } };
  } catch (caught) {
    if (!(caught instanceof InquiryStoreError)) console.error("Inquiry store failed");
    return error(503, SAVE_FAILURE);
  }
}

export class MemoryInquiryStore implements InquiryStore {
  #rows = new Map<string, StoredInquiry>();
  #inflight = new Map<string, Promise<void>>();
  #delayMs: number;

  constructor(delayMs = 0) {
    this.#delayMs = delayMs;
  }

  size(): number {
    return this.#rows.size;
  }

  async insertOrRead(idempotencyKey: string, row: StoredInquiry): Promise<InquiryStoreResult> {
    const existing = this.#rows.get(idempotencyKey);
    if (existing) return { outcome: "exists", row: existing };
    const pending = this.#inflight.get(idempotencyKey);
    if (pending) {
      await pending;
      const stored = this.#rows.get(idempotencyKey);
      if (!stored) throw new InquiryStoreError("missing inquiry");
      return { outcome: "exists", row: stored };
    }

    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.#inflight.set(idempotencyKey, gate);
    try {
      if (this.#delayMs > 0) await new Promise((resolve) => setTimeout(resolve, this.#delayMs));
      this.#rows.set(idempotencyKey, row);
      return { outcome: "inserted" };
    } finally {
      this.#inflight.delete(idempotencyKey);
      release();
    }
  }
}

class UnconfiguredInquiryStore implements InquiryStore {
  insertOrRead(): Promise<InquiryStoreResult> {
    return Promise.reject(new InquiryStoreError("supabase is not configured"));
  }
}

type SupabaseRow = {
  visit_date?: unknown;
  requested_time?: unknown;
  party_size?: unknown;
  guest_name?: unknown;
  guest_email?: unknown;
};

export class SupabaseInquiryStore implements InquiryStore {
  #origin: string;
  #serviceRoleKey: string;

  constructor(url: string, serviceRoleKey: string) {
    const parsed = new URL(url);
    const local = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && local)) {
      throw new InquiryStoreError("SUPABASE_URL must use https");
    }
    if (!serviceRoleKey.trim()) throw new InquiryStoreError("SUPABASE_SERVICE_ROLE_KEY is empty");
    this.#origin = parsed.origin;
    this.#serviceRoleKey = serviceRoleKey.trim();
  }

  async insertOrRead(idempotencyKey: string, row: StoredInquiry): Promise<InquiryStoreResult> {
    const inserted = await this.rest("POST", "table_inquiries?on_conflict=idempotency_key", {
      prefer: "resolution=ignore-duplicates,return=representation",
      body: {
        idempotency_key: idempotencyKey,
        visit_date: row.visitDate,
        requested_time: row.requestedTime,
        party_size: row.partySize,
        guest_name: row.guestName,
        guest_email: row.guestEmail,
      },
    });
    const created = asRows(inserted.body);
    if (inserted.ok && created.length > 0) return { outcome: "inserted" };
    if (!inserted.ok && !isDuplicate(inserted.body)) throw new InquiryStoreError("insert rejected");

    const found = await this.rest(
      "GET",
      `table_inquiries?idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&select=visit_date,requested_time,party_size,guest_name,guest_email&limit=1`,
    );
    if (!found.ok) throw new InquiryStoreError("lookup rejected");
    const match = asRows(found.body)[0];
    if (!match) throw new InquiryStoreError("missing inquiry");
    return { outcome: "exists", row: readStored(match) };
  }

  private async rest(
    method: "GET" | "POST",
    path: string,
    init: { prefer?: string; body?: unknown } = {},
  ): Promise<{ ok: boolean; body: unknown }> {
    const headers: Record<string, string> = {
      apikey: this.#serviceRoleKey,
      Authorization: `Bearer ${this.#serviceRoleKey}`,
      Accept: "application/json",
    };
    if (init.prefer) headers.Prefer = init.prefer;
    if (init.body) headers["Content-Type"] = "application/json";
    let response: Response;
    try {
      response = await fetch(`${this.#origin}/rest/v1/${path}`, {
        method,
        headers,
        body: init.body ? JSON.stringify(init.body) : undefined,
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new InquiryStoreError("supabase unreachable");
    }
    const text = await response.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text) as unknown;
      } catch {
        body = null;
      }
    }
    return { ok: response.ok, body };
  }
}

function asRows(body: unknown): SupabaseRow[] {
  if (Array.isArray(body)) return body.filter((row): row is SupabaseRow => !!row && typeof row === "object");
  if (body && typeof body === "object") return [body as SupabaseRow];
  return [];
}

function readStored(row: SupabaseRow): StoredInquiry {
  if (
    typeof row.visit_date !== "string" ||
    typeof row.requested_time !== "string" ||
    typeof row.party_size !== "string" ||
    typeof row.guest_name !== "string" ||
    typeof row.guest_email !== "string"
  ) {
    throw new InquiryStoreError("incomplete inquiry");
  }
  return {
    visitDate: row.visit_date,
    requestedTime: row.requested_time,
    partySize: row.party_size,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
  };
}

function isDuplicate(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const code = (body as { code?: unknown }).code;
  return code === "23505";
}

function delayMs(env: NodeJS.ProcessEnv): number {
  const raw = Number(env.RESERVATION_DELAY_MS ?? "0");
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(Math.floor(raw), 5000);
}

export function inquiryStoreFromEnv(env: NodeJS.ProcessEnv): InquiryStore {
  if (env.RESERVATION_STORE === "memory") {
    if (env.NODE_ENV === "production") return new UnconfiguredInquiryStore();
    return new MemoryInquiryStore(delayMs(env));
  }
  const url = env.SUPABASE_URL?.trim();
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (url && key) return new SupabaseInquiryStore(url, key);
  return new UnconfiguredInquiryStore();
}
