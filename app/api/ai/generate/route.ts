import { normalizeSiteContent } from "@/lib/catalog";
import { AIError, buildPlanMessages, callDeepSeek, validateAnswers, validateModelConfig, validatePlan } from "@/lib/deepseek";
import { DEFAULT_MODEL_CONFIG, type ModelConfig } from "@/lib/ai-types";
import { virtualPlan } from "@/lib/virtual-plan";
import { sameOrigin } from "@/lib/admin-auth";
import { readSiteContent } from "@/db/content";
import { limitGeneration, readModelSettings } from "@/db/model-settings";

export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "不允许跨站生成" }, { status: 403 });
  try {
    const input = await request.json();
    const content = normalizeSiteContent(await readSiteContent());
    const answers = validateAnswers(input, content);
    const raw = input as Record<string, unknown>;
    const variant = Number.isInteger(raw.variant) ? Math.abs(raw.variant as number) % 12 : 0;
    let config: ModelConfig = { ...DEFAULT_MODEL_CONFIG };
    let apiKey = "";
    try {
      const stored = await readModelSettings();
      config = validateModelConfig(stored.config);
      apiKey = stored.apiKey;
    } catch {
      // Model-settings storage unavailable (e.g. local run without a D1 binding);
      // fall through to the deterministic local generator instead of failing.
    }
    let result: unknown;
    if (config.enabled && apiKey) {
      const messages = buildPlanMessages(answers, content, config.systemPrompt);
      await limitGeneration(request);
      result = await callDeepSeek(config, apiKey, messages, fetch, request.signal);
    } else {
      // No model configured — fall back to the deterministic local generator so
      // the quiz→result DIY flow still returns a valid, server-priced plan.
      result = virtualPlan(answers, content, variant);
    }
    return Response.json({ plan: await validatePlan(result, content, answers) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof AIError ? error.message : error instanceof SyntaxError ? "测评格式不正确" : "生成失败，请稍后重试";
    return Response.json({ error: message }, { status: error instanceof AIError ? error.status : error instanceof SyntaxError ? 400 : 500, headers: { "Cache-Control": "no-store" } });
  }
}
