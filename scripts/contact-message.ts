/**
 * Contact notes use the same request mechanics as table inquiries:
 * one idempotency key, an allowlisted body, normalized name and email,
 * and a received row that is not a confirmation. The fields and table stay
 * separate so a message is never stored as a table inquiry.
 */

const FIELDS = ["name", "email", "message"] as const;
const EMAIL =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const MESSAGE_MAX = 2000;

export const CONTACT_SAVE_FAILURE =
  "Messages are not being saved right now. Try again later, call or text 206-430-8643, or email darrensbarrenton@gmail.com.";

export type ContactField = (typeof FIELDS)[number];

export type StoredContact = {
  guestName: string;
  guestEmail: string;
  message: string;
};

export type ContactStoreResult =
  | { outcome: "inserted" }
  | { outcome: "exists"; row: StoredContact };

export interface ContactStore {
  insertOrRead(idempotencyKey: string, row: StoredContact): Promise<ContactStoreResult>;
}

export class ContactStoreError extends Error {
  constructor(message = "contact store failed") {
    super(message);
    this.name = "ContactStoreError";
  }
}

type ErrorBody = { state: "error"; message: string; field?: ContactField };
type ReceivedBody = { state: "received" };

export type ContactResponse = {
  status: number;
  body: ReceivedBody | ErrorBody;
};

function error(status: number, message: string, field?: ContactField): ContactResponse {
  return { status, body: field ? { state: "error", message, field } : { state: "error", message } };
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

function cleanMessage(value: string): string | null {
  const message = value.replace(/\r\n?/g, "\n").trim();
  if (!message || message.length > MESSAGE_MAX || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message)) {
    return null;
  }
  return message;
}

function sameContact(left: StoredContact, right: StoredContact): boolean {
  return left.guestName === right.guestName && left.guestEmail === right.guestEmail && left.message === right.message;
}

export async function submitContact(
  rawBody: unknown,
  idempotencyKey: string | undefined,
  store: ContactStore,
): Promise<ContactResponse> {
  if (!idempotencyKey || !UUID.test(idempotencyKey)) {
    return error(400, "Reload the page, then send your message again.");
  }
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return error(400, "Send only the name, email, and message.");
  }

  const record = rawBody as Record<string, unknown>;
  if (Object.keys(record).some((key) => !FIELDS.includes(key as ContactField))) {
    return error(400, "Send only the name, email, and message.");
  }

  const name = record.name;
  const email = record.email;
  const message = record.message;
  if (typeof name !== "string" || !cleanName(name)) {
    return error(
      400,
      name && typeof name === "string" && name.trim().length > 120
        ? "Enter a name using 120 characters or fewer."
        : "Enter your name.",
      "name",
    );
  }
  if (typeof email !== "string" || !cleanEmail(email)) {
    return error(400, "Enter a valid email address.", "email");
  }
  if (typeof message !== "string") {
    return error(400, "Enter a message.", "message");
  }
  const note = cleanMessage(message);
  if (!note) {
    const length = message.replace(/\r\n?/g, "\n").trim().length;
    return error(400, length > MESSAGE_MAX ? "Enter a message using 2000 characters or fewer." : "Enter a message.", "message");
  }

  const contact: StoredContact = {
    guestName: cleanName(name) as string,
    guestEmail: cleanEmail(email) as string,
    message: note,
  };

  try {
    const saved = await store.insertOrRead(idempotencyKey.toLowerCase(), contact);
    if (saved.outcome === "exists" && !sameContact(saved.row, contact)) {
      return error(409, "This page already sent a different message. Reload and send it again.");
    }
    return { status: 200, body: { state: "received" } };
  } catch (caught) {
    if (!(caught instanceof ContactStoreError)) console.error("Contact store failed");
    return error(503, CONTACT_SAVE_FAILURE);
  }
}

export class MemoryContactStore implements ContactStore {
  #rows = new Map<string, StoredContact>();
  #inflight = new Map<string, Promise<void>>();
  #delayMs: number;

  constructor(delayMs = 0) {
    this.#delayMs = delayMs;
  }

  size(): number {
    return this.#rows.size;
  }

  async insertOrRead(idempotencyKey: string, row: StoredContact): Promise<ContactStoreResult> {
    const existing = this.#rows.get(idempotencyKey);
    if (existing) return { outcome: "exists", row: existing };
    const pending = this.#inflight.get(idempotencyKey);
    if (pending) {
      await pending;
      const stored = this.#rows.get(idempotencyKey);
      if (!stored) throw new ContactStoreError("missing contact");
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

class UnconfiguredContactStore implements ContactStore {
  insertOrRead(): Promise<ContactStoreResult> {
    return Promise.reject(new ContactStoreError("supabase is not configured"));
  }
}

type SupabaseRow = {
  guest_name?: unknown;
  guest_email?: unknown;
  message?: unknown;
};

export class SupabaseContactStore implements ContactStore {
  #origin: string;
  #serviceRoleKey: string;

  constructor(url: string, serviceRoleKey: string) {
    const parsed = new URL(url);
    const local = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && local)) {
      throw new ContactStoreError("SUPABASE_URL must use https");
    }
    if (!serviceRoleKey.trim()) throw new ContactStoreError("SUPABASE_SERVICE_ROLE_KEY is empty");
    this.#origin = parsed.origin;
    this.#serviceRoleKey = serviceRoleKey.trim();
  }

  async insertOrRead(idempotencyKey: string, row: StoredContact): Promise<ContactStoreResult> {
    const inserted = await this.rest("POST", "contact_messages?on_conflict=idempotency_key", {
      prefer: "resolution=ignore-duplicates,return=representation",
      body: {
        idempotency_key: idempotencyKey,
        guest_name: row.guestName,
        guest_email: row.guestEmail,
        message: row.message,
      },
    });
    const created = asRows(inserted.body);
    if (inserted.ok && created.length > 0) return { outcome: "inserted" };
    if (!inserted.ok && !isDuplicate(inserted.body)) throw new ContactStoreError("insert rejected");

    const found = await this.rest(
      "GET",
      `contact_messages?idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&select=guest_name,guest_email,message&limit=1`,
    );
    if (!found.ok) throw new ContactStoreError("lookup rejected");
    const match = asRows(found.body)[0];
    if (!match) throw new ContactStoreError("missing contact");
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
      throw new ContactStoreError("supabase unreachable");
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

function readStored(row: SupabaseRow): StoredContact {
  if (typeof row.guest_name !== "string" || typeof row.guest_email !== "string" || typeof row.message !== "string") {
    throw new ContactStoreError("incomplete contact");
  }
  return { guestName: row.guest_name, guestEmail: row.guest_email, message: row.message };
}

function isDuplicate(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const code = (body as { code?: unknown }).code;
  return code === "23505";
}

function delayMs(env: NodeJS.ProcessEnv): number {
  const raw = Number(env.CONTACT_DELAY_MS ?? "0");
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(Math.floor(raw), 5000);
}

export function contactStoreFromEnv(env: NodeJS.ProcessEnv): ContactStore {
  const requested = env.CONTACT_STORE?.trim() || (env.RESERVATION_STORE?.trim() === "memory" ? "memory" : "");
  if (requested === "memory") {
    if (env.NODE_ENV === "production") return new UnconfiguredContactStore();
    return new MemoryContactStore(delayMs(env));
  }
  const url = env.SUPABASE_URL?.trim();
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (url && key) return new SupabaseContactStore(url, key);
  return new UnconfiguredContactStore();
}
