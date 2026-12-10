import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, isAbsolute, relative, resolve } from "node:path";
import { repoRoot, siteSource } from "./paths.ts";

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

function sendFile(req: IncomingMessage, res: ServerResponse, filePath: string): void {
  const stat = statSync(filePath);
  const type = MIME[extname(filePath).toLowerCase()] ?? "application/octet-stream";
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

const root = siteDir();
if (!existsSync(resolve(root, "index.html"))) {
  console.error(`No index.html in ${root}. Run npm run build before npm start.`);
  process.exit(1);
}

const port = portFromEnv();
const server = createServer((req, res) => {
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
