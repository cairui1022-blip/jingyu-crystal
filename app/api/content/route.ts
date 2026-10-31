import type { SiteContent } from "@/app/content";
import { normalizeSiteContent, validateProductContent } from "@/lib/catalog";
import { readSiteContent, resetSiteContent, writeSiteContent } from "@/db/content";
import { editorEmail, sameOrigin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(normalizeSiteContent(await readSiteContent()), { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request) {
  if (!sameOrigin(request)) return Response.json({error:"不允许跨站修改配置"},{status:403});
  const email = await editorEmail(request);
  if (!email) return Response.json({ error: "请登录管理账号" }, { status: 401 });
  let content: SiteContent;
  try { content = await request.json() as SiteContent; } catch { return Response.json({ error: "配置格式不正确" }, { status: 400 }); }
  if (!content?.home?.heroTitle || !content?.brand?.name) return Response.json({ error: "品牌与首页主标题不能为空" }, { status: 400 });
  try { content=normalizeSiteContent(content);validateProductContent(content); } catch(error) { return Response.json({error:error instanceof Error?error.message:"商品配置格式不正确"},{status:400}); }
  await writeSiteContent(content, email);
  return Response.json({ ok: true, updatedBy: email });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return Response.json({error:"不允许跨站修改配置"},{status:403});
  const email = await editorEmail(request);
  if (!email) return Response.json({ error: "请登录管理账号" }, { status: 401 });
  await resetSiteContent();
  return Response.json({ ok: true });
}
