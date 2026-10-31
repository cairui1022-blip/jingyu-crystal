import { editorEmail, sameOrigin } from "@/lib/admin-auth";
import { AIError, callDeepSeek, validateModelConfig } from "@/lib/deepseek";
import { readModelSettings } from "@/db/model-settings";
import { modelError } from "../route";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!await editorEmail(request)) return Response.json({ error: "请使用管理账号登录" }, { status: 401 });
  if (!sameOrigin(request)) return Response.json({ error: "不允许跨站测试配置" }, { status: 403 });
  try {
    const payload = await request.json();
    const config = validateModelConfig(payload);
    if (payload.apiKey !== undefined && typeof payload.apiKey !== "string") throw new AIError("API Key 格式不正确");
    const saved = await readModelSettings();
    const apiKey = payload.clearApiKey === true ? "" : typeof payload.apiKey === "string" && payload.apiKey.trim() || saved.apiKey;
    if (!apiKey || apiKey.length > 512 || /\s/.test(apiKey)) throw new AIError("请先填写有效的 API Key");
    const started = Date.now();
    const result = await callDeepSeek({ ...config, maxTokens: 512, thinking: false }, apiKey, [{ role: "user", content: '只返回 JSON 对象 {"ok":true}。' }], fetch, request.signal);
    if (!result || typeof result !== "object" || result.ok !== true) throw new AIError("连接成功，但模型未按要求返回 JSON", 502);
    return Response.json({ ok: true, elapsedMs: Date.now() - started }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return modelError(error instanceof SyntaxError ? new AIError("配置格式不正确") : error); }
}
