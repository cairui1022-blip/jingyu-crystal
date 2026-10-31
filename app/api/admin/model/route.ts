import { editorEmail, sameOrigin } from "@/lib/admin-auth";
import { AIError, validateModelConfig } from "@/lib/deepseek";
import { publicModelSettings, readModelSettings, writeModelSettings } from "@/db/model-settings";

export const dynamic = "force-dynamic";
export function modelError(error: unknown) {
  return Response.json({ error: error instanceof AIError ? error.message : "模型配置操作失败，请稍后重试" }, { status: error instanceof AIError ? error.status : 500, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request) {
  if (!await editorEmail(request)) return Response.json({ error: "请使用管理账号登录" }, { status: 401 });
  try { return Response.json(publicModelSettings(await readModelSettings()), { headers: { "Cache-Control": "no-store" } }); } catch (error) { return modelError(error); }
}

export async function PUT(request: Request) {
  const email = await editorEmail(request);
  if (!email) return Response.json({ error: "请使用管理账号登录" }, { status: 401 });
  if (!sameOrigin(request)) return Response.json({ error: "不允许跨站保存配置" }, { status: 403 });
  try {
    const payload = await request.json();
    const config = validateModelConfig(payload);
    const saved = await readModelSettings();
    if (payload.apiKey !== undefined && typeof payload.apiKey !== "string") throw new AIError("API Key 格式不正确");
    const newKey = typeof payload.apiKey === "string" ? payload.apiKey.trim() : "";
    if (newKey.length > 512 || /\s/.test(newKey)) throw new AIError("API Key 格式不正确");
    const apiKey = payload.clearApiKey === true ? "" : newKey || saved.apiKey;
    if (config.enabled && !apiKey) throw new AIError("启用模型前请先填写 API Key");
    await writeModelSettings({ config, apiKey }, email);
    return Response.json(publicModelSettings({ config, apiKey }), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return modelError(error instanceof SyntaxError ? new AIError("配置格式不正确") : error); }
}
