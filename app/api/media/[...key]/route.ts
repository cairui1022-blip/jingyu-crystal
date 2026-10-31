import { localMedia } from "@/db/local-media";
export const dynamic = "force-dynamic";

type StoredObject = { body: ReadableStream; httpMetadata?: { contentType?: string }; etag?: string };
type Bucket = { get: (key: string) => Promise<StoredObject | null> };

export async function GET(request: Request, context: { params: Promise<{ key: string[] }> }) {
  let bucket:Bucket|undefined;
  try { const { env }=await import("cloudflare:workers");bucket=(env as unknown as {MEDIA?:Bucket}).MEDIA; } catch { bucket=undefined; }
  if (!bucket) bucket=await localMedia(request);
  if (!bucket) return new Response("Storage unavailable", { status: 503 });
  const { key } = await context.params;
  const object = await bucket.get(key.join("/"));
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, { headers: { "Content-Type": object.httpMetadata?.contentType || "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable", ETag: object.etag || "" } });
}
