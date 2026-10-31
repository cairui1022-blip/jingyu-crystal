import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { Readable } from "node:stream";
import worker from "./dist/server/index.js";

const port = Number(process.env.PORT || 8098);
const staticRoot = resolve("dist/client");
const contentTypes = {
  ".avif": "image/avif", ".css": "text/css; charset=utf-8", ".gif": "image/gif",
  ".ico": "image/x-icon", ".jpeg": "image/jpeg", ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2",
};

async function fetchAsset(request) {
  const url = new URL(request.url);
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { return new Response("Bad Request", { status: 400 }); }
  const file = resolve(staticRoot, `.${pathname}`);
  if (file !== staticRoot && !file.startsWith(`${staticRoot}${sep}`)) return new Response("Not Found", { status: 404 });
  try {
    const bytes = await readFile(file);
    const ext = file.slice(file.lastIndexOf(".")).toLowerCase();
    return new Response(request.method === "HEAD" ? null : bytes, {
      headers: { "Content-Type": contentTypes[ext] || "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch { return new Response("Not Found", { status: 404 }); }
}

const assets = { fetch: fetchAsset };

createServer(async (incoming, outgoing) => {
  try {
    const headers = new Headers();
    for (let index = 0; index < incoming.rawHeaders.length; index += 2) headers.append(incoming.rawHeaders[index], incoming.rawHeaders[index + 1]);
    const host = headers.get("host") || `127.0.0.1:${port}`;
    const protocol = headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http";
    const url = `${protocol}://${host}${incoming.url || "/"}`;
    if ((incoming.method === "GET" || incoming.method === "HEAD") && /\.[a-z0-9]{1,8}$/i.test(new URL(url).pathname)) {
      const asset = await fetchAsset(new Request(url, { method: incoming.method }));
      if (asset.status !== 404) {
        outgoing.writeHead(asset.status, Object.fromEntries(asset.headers));
        if (asset.body) Readable.fromWeb(asset.body).pipe(outgoing);
        else outgoing.end();
        return;
      }
    }
    const hasBody = incoming.method !== "GET" && incoming.method !== "HEAD";
    const request = new Request(url, {
      method: incoming.method,
      headers,
      ...(hasBody ? { body: Readable.toWeb(incoming), duplex: "half" } : {}),
    });
    const response = await worker.fetch(request, { ASSETS: assets }, undefined);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch (error) {
    console.error("Request failed:", error);
    if (!outgoing.headersSent) outgoing.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    outgoing.end("Internal Server Error");
  }
}).listen(port, "127.0.0.1", () => console.log(`Jingshu app listening on 127.0.0.1:${port}`));
