import { editorEmail, sameOrigin } from "@/lib/admin-auth";
import { localMedia } from "@/db/local-media";
export const dynamic = "force-dynamic";

type Bucket = { put: (key: string, value: ArrayBuffer, options: { httpMetadata: { contentType: string } }) => Promise<unknown> };

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({error:"不允许跨站上传"},{status:403});
  if (!await editorEmail(request)) return Response.json({ error: "请登录管理账号" }, { status: 401 });
  let bucket:Bucket|undefined;
  try { const { env }=await import("cloudflare:workers");bucket=(env as unknown as {MEDIA?:Bucket}).MEDIA; } catch { bucket=undefined; }
  if (!bucket) bucket=await localMedia(request);
  if (!bucket) return Response.json({ error: "图片存储尚未连接" }, { status: 503 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "请选择图片" }, { status: 400 });
  if (!["image/png","image/jpeg","image/webp","image/gif","image/avif"].includes(file.type)) return Response.json({ error: "仅支持 PNG、JPEG、WebP、GIF、AVIF 图片" }, { status: 400 });
  if (file.size > 8 * 1024 * 1024) return Response.json({ error: "图片不能超过 8MB" }, { status: 400 });
  const extension = ({"image/png":"png","image/jpeg":"jpg","image/webp":"webp","image/gif":"gif","image/avif":"avif"} as Record<string,string>)[file.type];
  const key = `content/${crypto.randomUUID()}.${extension}`;
  await bucket.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  return Response.json({ url: `/api/media/${key}` });
}
