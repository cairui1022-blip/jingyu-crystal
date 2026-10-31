"use client";

import { useEffect, useState } from "react";
import { DEFAULT_MODEL_CONFIG, type ModelConfig, type ModelConfigView } from "@/lib/ai-types";

export function ModelSettingsPanel() {
  const [config, setConfig] = useState<ModelConfig>({ ...DEFAULT_MODEL_CONFIG });
  const [apiKey, setApiKey] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [clearApiKey, setClearApiKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"" | "save" | "test">("");
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState("正在读取模型配置…");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/model", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "无法读取模型配置");
        const { hasApiKey: savedKey, ...saved } = result as ModelConfigView;
        setConfig(saved); setHasApiKey(savedKey);
        setStatus(saved.enabled && savedKey ? "已启用，H5 将使用此模型生成方案" : "保存并启用后，H5 可开始生成方案");
      })
      .catch(error => { if (!controller.signal.aborted) { setStatus(error instanceof Error ? error.message : "读取失败，请刷新重试"); setIsError(true); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  function update<K extends keyof ModelConfig>(key: K, value: ModelConfig[K]) {
    setConfig(old => ({ ...old, [key]: value })); setDirty(true); setIsError(false); setStatus("有未保存修改");
  }

  async function submit(action: "save" | "test") {
    setBusy(action); setIsError(false);
    setStatus(action === "save" ? "正在保存配置…" : "正在测试连接，请稍候…");
    try {
      const response = await fetch(action === "save" ? "/api/admin/model" : "/api/admin/model/test", {
        method: action === "save" ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...config, apiKey, clearApiKey }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "操作失败，请重试");
      if (action === "save") {
        const { hasApiKey: savedKey, ...saved } = result as ModelConfigView;
        setConfig(saved); setHasApiKey(savedKey); setApiKey(""); setClearApiKey(false); setDirty(false);
        setStatus(saved.enabled ? "配置已保存，H5 已启用此模型" : "配置已保存，模型当前关闭");
      } else setStatus(`连接成功，响应耗时 ${(result.elapsedMs / 1000).toFixed(1)} 秒${dirty ? "；请保存配置后在 H5 使用" : ""}`);
    } catch (error) { setIsError(true); setStatus(error instanceof Error ? error.message : "操作失败，请重试"); }
    finally { setBusy(""); }
  }

  return <section className="model-settings-panel">
    <header className="model-panel-header"><div><h2>DeepSeek 模型</h2><p>H5 测评提交后，由这里配置的模型生成搭配方案。</p></div><span className={`model-badge ${!dirty && config.enabled && hasApiKey ? "enabled" : ""}`}>{dirty ? "待保存" : config.enabled && hasApiKey ? "已启用" : "未启用"}</span></header>
    <form onSubmit={event => { event.preventDefault(); void submit("save"); }}>
      <fieldset disabled={loading || Boolean(busy)}>
        <label className="model-enable"><div><strong>启用 AI 定制</strong><span>关闭后，H5 会提示服务未启用。</span></div><input type="checkbox" checked={config.enabled} onChange={event => update("enabled", event.target.checked)} /></label>
        <div className="model-form-grid">
          <label className="model-field"><span>API 地址</span><input type="url" required value={config.baseUrl} onChange={event => update("baseUrl", event.target.value)} /><small>支持 DeepSeek 官方地址及 /v1 路径。</small></label>
          <label className="model-field"><span>模型名称</span><input required list="ds-models" value={config.model} onChange={event => update("model", event.target.value)} placeholder="deepseek-flash" /><datalist id="ds-models"><option value="deepseek-flash" /><option value="deepseek-v4-pro" /></datalist><small>填写账号可使用的模型 ID，也可直接输入其他模型名称。</small></label>
          <label className="model-field model-full"><span>API Key</span><input type="password" autoComplete="new-password" value={apiKey} onChange={event => { setApiKey(event.target.value); setClearApiKey(false); setDirty(true); setIsError(false); setStatus("有未保存修改"); }} placeholder={hasApiKey ? "已配置，留空保留原密钥" : "输入 DeepSeek API Key"} /><small>密钥保存在服务端，读取配置不会返回密钥。</small></label>
          {hasApiKey && <label className="model-clear model-full"><input type="checkbox" checked={clearApiKey} onChange={event => { setClearApiKey(event.target.checked); setDirty(true); if (event.target.checked) { setApiKey(""); update("enabled", false); } }} /><span>保存时清除现有密钥</span></label>}
          <label className="model-field"><span>温度</span><input type="number" min="0" max="2" step="0.1" required value={config.temperature} onChange={event => update("temperature", Number(event.target.value))} /><small>值越高搭配越多样；思考模式下此参数不生效。</small></label>
          <label className="model-field"><span>最大输出 Tokens</span><input type="number" min="512" max="8192" step="1" required value={config.maxTokens} onChange={event => update("maxTokens", Number(event.target.value))} /><small>包含模型思考与方案输出，截断时可适当提高。</small></label>
          <label className="model-field"><span>请求超时（秒）</span><input type="number" min="10" max="120" step="1" required value={config.timeoutSeconds} onChange={event => update("timeoutSeconds", Number(event.target.value))} /></label>
          <label className="model-enable model-thinking"><div><strong>思考模式</strong><span>开启后可能需要更长时间。</span></div><input type="checkbox" checked={config.thinking} onChange={event => update("thinking", event.target.checked)} /></label>
          <label className="model-field model-full"><span>搭配指令</span><textarea rows={5} maxLength={4000} value={config.systemPrompt} onChange={event => update("systemPrompt", event.target.value)} /><small>补充品牌风格和搭配要求。商品范围、输出格式与价格由系统约束。</small></label>
        </div>
        <div className="model-actions"><button className="model-test" type="button" onClick={() => void submit("test")}>{busy === "test" ? "测试中…" : "测试连接"}</button><button className="model-save" type="submit" disabled={!dirty}>{busy === "save" ? "保存中…" : "保存模型配置"}</button></div>
      </fieldset>
      <p className={`model-status ${isError ? "error" : ""}`} role="status" aria-live="polite">{status}</p>
    </form>
    <aside className="model-usage"><strong>使用流程</strong><p>填写密钥与模型 → 测试连接 → 保存并启用 → 在 H5 完成测评。测试连接会发起一次小额模型请求。</p></aside>
  </section>;
}
