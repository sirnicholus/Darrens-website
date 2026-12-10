import { closeSync, createReadStream, existsSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, isAbsolute, relative, resolve } from "node:path";
import { repoRoot, siteSource } from "./paths.ts";
import { CONTACT_SAVE_FAILURE, contactStoreFromEnv, submitContact } from "./contact-message.ts";
import { inquiryStoreFromEnv, SAVE_FAILURE, submitInquiry } from "./reservation-request.ts";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp4": "video/mp4",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

function siteDir(): string {
  const flag = process.argv.indexOf("--dir");
  if (flag === -1) return siteSource;
  const value = process.argv[flag + 1];
  if (!value) {
    console.error("Missing directory after --dir");
    process.exit(1);
  }
  return resolve(repoRoot, value);
}

function portFromEnv(): number {
  const raw = process.env.PORT ?? "3000";
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error("PORT must be an integer from 1 to 65535");
    process.exit(1);
  }
  return port;
}

function resolveRequest(root: string, rawUrl: string): string | null {
  const pathname = rawUrl.split("?")[0] ?? "/";
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes("\0") || decoded.split("/").includes("..")) return null;
  const relativePath = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const full = resolve(root, relativePath);
  const fromRoot = relative(root, full);
  if (fromRoot.startsWith("..") || isAbsolute(fromRoot)) return null;
  return full;
}

function contentType(filePath: string): string {
  const type = MIME[extname(filePath).toLowerCase()] ?? "application/octet-stream";
  if (type !== "image/jpeg") return type;
  let handle: number | null = null;
  try {
    handle = openSync(filePath, "r");
    const header = Buffer.alloc(12);
    const read = readSync(handle, header, 0, 12, 0);
    if (read >= 12 && header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WEBP") {
      return "image/webp";
    }
  } catch {
    return type;
  } finally {
    if (handle !== null) closeSync(handle);
  }
  return type;
}

function sendFile(req: IncomingMessage, res: ServerResponse, filePath: string): void {
  const stat = statSync(filePath);
  const type = contentType(filePath);
  const range = req.headers.range;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const startRaw = match?.[1] ?? "";
    const endRaw = match?.[2] ?? "";
    const start = startRaw === "" ? 0 : Number(startRaw);
    const end = endRaw === "" ? stat.size - 1 : Number(endRaw);
    const invalid =
      !match ||
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end < start ||
      end >= stat.size;
    if (invalid) {
      res.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      "Content-Type": type,
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
      "Content-Length": end - start + 1,
      "Accept-Ranges": "bytes",
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": stat.size,
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-cache",
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  createReadStream(filePath).pipe(res);
}

function loadLocalEnv(): void {
  const envPath = resolve(repoRoot, ".env");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || process.env[key] !== undefined) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(payload);
}

function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin || Array.isArray(origin)) return !origin;
  const host = req.headers.host;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function readJson(req: IncomingMessage, maxBytes = 2048): Promise<unknown> {
  const declared = Number(req.headers["content-length"] ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error("too-large");
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > maxBytes) throw new Error("too-large");
    chunks.push(buffer);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text) return {};
  return JSON.parse(text) as unknown;
}

loadLocalEnv();
const inquiries = inquiryStoreFromEnv(process.env);
const contacts = contactStoreFromEnv(process.env);

async function handleReservation(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!sameOrigin(req)) {
    sendJson(res, 403, { state: "error", message: "Send this request from the reservations page." });
    return;
  }
  const type = req.headers["content-type"];
  if (typeof type !== "string" || !type.toLowerCase().startsWith("application/json")) {
    sendJson(res, 415, { state: "error", message: "Send the date, time, party size, name, and email again." });
    return;
  }
  let body: unknown;
  try {
    body = await readJson(req);
  } catch (caught) {
    const tooLarge = caught instanceof Error && caught.message === "too-large";
    sendJson(res, 400, {
      state: "error",
      message: tooLarge
        ? "That request is too long. Send only the date, time, party size, name, and email."
        : "Send only the date, time, party size, name, and email.",
    });
    return;
  }
  const header = req.headers["idempotency-key"];
  const result = await submitInquiry(body, typeof header === "string" ? header : undefined, inquiries);
  sendJson(res, result.status, result.body);
}

async function handleContact(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!sameOrigin(req)) {
    sendJson(res, 403, { state: "error", message: "Send this message from the contact page." });
    return;
  }
  const type = req.headers["content-type"];
  if (typeof type !== "string" || !type.toLowerCase().startsWith("application/json")) {
    sendJson(res, 415, { state: "error", message: "Send the name, email, and message again." });
    return;
  }
  let body: unknown;
  try {
    body = await readJson(req, 16384);
  } catch (caught) {
    const tooLarge = caught instanceof Error && caught.message === "too-large";
    sendJson(res, 400, {
      state: "error",
      message: tooLarge
        ? "That message is too long. Send only the name, email, and message."
        : "Send only the name, email, and message.",
    });
    return;
  }
  const header = req.headers["idempotency-key"];
  const result = await submitContact(body, typeof header === "string" ? header : undefined, contacts);
  sendJson(res, result.status, result.body);
}

const root = siteDir();
if (!existsSync(resolve(root, "index.html"))) {
  console.error(`No index.html in ${root}. Run npm run build before npm start.`);
  process.exit(1);
}

const port = portFromEnv();
const server = createServer((req, res) => {
  const pathname = (req.url ?? "/").split("?")[0] ?? "/";
  if (pathname === "/api/contact-messages") {
    if (req.method !== "POST") {
      res.writeHead(405, { Allow: "POST" });
      res.end();
      return;
    }
    void handleContact(req, res).catch(() => {
      if (!res.headersSent) sendJson(res, 503, { state: "error", message: CONTACT_SAVE_FAILURE });
      else res.end();
    });
    return;
  }
  if (pathname === "/api/reservation-requests") {
    if (req.method !== "POST") {
      res.writeHead(405, { Allow: "POST" });
      res.end();
      return;
    }
    void handleReservation(req, res).catch(() => {
      if (!res.headersSent) sendJson(res, 503, { state: "error", message: SAVE_FAILURE });
      else res.end();
    });
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end();
    return;
  }
  const full = resolveRequest(root, req.url ?? "/");
  if (!full || !existsSync(full) || !statSync(full).isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  sendFile(req, res, full);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Darren's Speakeasy at http://127.0.0.1:${port}`);
});
