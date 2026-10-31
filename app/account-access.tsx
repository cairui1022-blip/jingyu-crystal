"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { H5Dialog } from "./h5-dialog";
import { validAccountData, type AccountData, type AccountSnapshot } from "@/lib/account-types";
import { loadJSON, saveJSON } from "@/lib/h5-storage";

export type SignedAccount = Extract<AccountSnapshot, { data: AccountData }>;

export async function accountRequest(path = "", payload?: unknown, signal?: AbortSignal): Promise<AccountSnapshot> {
  const response = await fetch(`/api/account${path}`, { method: payload === undefined ? "GET" : "POST", cache: "no-store", signal, headers: payload === undefined ? undefined : { "Content-Type": "application/json" }, body: payload === undefined ? undefined : JSON.stringify(payload) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "账号服务暂不可用");
  return result;
}

export function AccountDialog({ account, onChange, onClose }: { account: SignedAccount | null; onChange: (next: AccountSnapshot) => void; onClose: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (mode === "register" && password !== confirmation) { setError("两次输入的密码不一致"); return; }
    setBusy(true); setError("");
    try { onChange(await accountRequest(`/${mode}`, { username: username.trim(), password })); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "登录失败，请重试"); }
    finally { setBusy(false); }
  };
  return <H5Dialog title={account ? "我的账号" : "你的专属灵感空间"} centered className="account-dialog" onClose={() => { if (!busy) onClose(); }}>
    {account ? <div className="account-session"><span className="account-monogram">{account.user.username.slice(0, 1).toUpperCase()}</span><h3>{account.user.username}</h3><p>作品、地址与个人资料独立保存在你的账号中。访客资料不会自动导入。</p>{account.storage === "local-preview" && <p className="account-warning">当前为本地临时账号预览，重启服务后可能重置；生产环境使用持久存储。</p>}<p>退出不会删除账号作品。未同步的修改保留在此设备的账号专属缓存中。</p>{error && <p role="alert" className="account-error">{error}</p>}<button className="outline" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { onChange(await accountRequest("/logout", {})); } catch (cause) { setError(cause instanceof Error ? cause.message : "退出失败"); setBusy(false); } }}>{busy ? "正在退出…" : "退出登录"}</button></div> : <form className="account-form" onSubmit={event => void submit(event)}>
      <div className="account-tabs" role="group" aria-label="账号操作"><button type="button" aria-pressed={mode === "login"} disabled={busy} onClick={() => { setMode("login"); setError(""); }}>登录</button><button type="button" aria-pressed={mode === "register"} disabled={busy} onClick={() => { setMode("register"); setError(""); }}>注册账号</button></div>
      <label>用户名<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={32} pattern="[a-zA-Z0-9_-]{3,32}" required value={username} onChange={event => setUsername(event.target.value)} placeholder="3–32 位字母、数字、下划线或短横线" disabled={busy} /></label>
      <label>密码<input name="password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={8} maxLength={128} required value={password} onChange={event => setPassword(event.target.value)} placeholder="至少 8 位，请使用独立的强密码" disabled={busy} /></label>
      {mode === "register" && <label>确认密码<input name="confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={confirmation} onChange={event => setConfirmation(event.target.value)} disabled={busy} /></label>}
      {error && <p className="account-error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? "正在处理…" : mode === "register" ? "创建账号" : "登录我的账号"}</button>
      <small>请妥善保管密码，当前暂不支持找回密码。</small>
    </form>}
  </H5Dialog>;
}

type PendingData = { version: number; data: AccountData };
export function useAccountSync(account: SignedAccount | null, data: AccountData, apply: (data: AccountData) => void) {
  const version = useRef(account?.version ?? 0);
  const acknowledged = useRef(JSON.stringify(account?.data ?? data));
  const current = useRef(data);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const mounted = useRef(true);
  const blocked = useRef(false);
  const [status, setStatus] = useState(account?.storage === "local-preview" ? "本地账号预览" : "已同步到账号");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const pendingKey = account ? `account.${account.user.id}.pending` : "";
  const recoveryKey = account ? `account.${account.user.id}.recovery` : "";
  const [recovery, setRecovery] = useState<PendingData | null>(() => {
    if (!account) return null;
    const valid = (value: unknown): value is PendingData => !!value && typeof value === "object" && Number.isSafeInteger((value as PendingData).version) && (value as PendingData).version >= 0 && validAccountData((value as PendingData).data);
    const saved = loadJSON(recoveryKey, valid) ?? loadJSON(pendingKey, valid);
    // Keep interrupted edits separate from later edits until explicitly recovered.
    if (saved) saveJSON(recoveryKey, saved);
    return saved;
  });
  const serializedData = JSON.stringify(data);
  useEffect(() => { current.current = data; }, [data]);
  useEffect(() => { if (recovery) blocked.current = true; }, [recovery]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const flush = async (): Promise<boolean> => {
    if (!account || blocked.current) return !account;
    if (inFlight.current) return inFlight.current;
    const operation = (async () => {
      while (JSON.stringify(current.current) !== acknowledged.current && mounted.current && !blocked.current) {
        const next = current.current;
        const serialized = JSON.stringify(next);
        setStatus("正在同步…"); setError("");
        saveJSON(pendingKey, { version: version.current, data: next });
        try {
          const response = await fetch("/api/account/data", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: next, version: version.current, expectedUserId: account.user.id }), signal: AbortSignal.timeout(15000) });
          const result = await response.json();
          if (!response.ok) {
            if (response.status === 409 || response.status === 401) { blocked.current = true; if (mounted.current) setConflict(true); }
            throw new Error(result.error || "同步失败，请重试");
          }
          version.current = result.version;
          acknowledged.current = serialized;
          saveJSON(pendingKey, JSON.stringify(current.current) === serialized ? null : { version: version.current, data: current.current });
          if (mounted.current) setStatus(account.storage === "local-preview" ? "已同步 · 本地账号预览" : "已同步到账号");
        } catch (cause) {
          if (mounted.current) { setStatus("有待同步修改"); setError(cause instanceof Error ? cause.message : "网络异常，修改已保留在此设备"); }
          return false;
        }
      }
      return true;
    })();
    inFlight.current = operation;
    try { return await operation; } finally { inFlight.current = null; }
  };

  const autoFlush = useEffectEvent(() => { void flush(); });
  useEffect(() => {
    if (!account || serializedData === acknowledged.current) return;
    saveJSON(pendingKey, { version: version.current, data: JSON.parse(serializedData) });
    if (recovery) return;
    const timer = window.setTimeout(autoFlush, 700);
    return () => window.clearTimeout(timer);
  }, [serializedData, account, pendingKey, recovery]);

  const reload = async () => {
    if (!window.confirm("载入账号最新版本？此设备未同步的修改会保留在待恢复缓存中，不会覆盖云端。")) return;
    blocked.current = true;
    try {
      if (inFlight.current) await inFlight.current;
      const snapshot = await accountRequest();
      if (!snapshot.user || snapshot.user.id !== account?.user.id) throw new Error("登录状态已改变，请刷新后重新登录");
      const pending = { version: version.current, data: current.current };
      saveJSON(pendingKey, pending);
      if (!recovery) { saveJSON(recoveryKey, pending); setRecovery(pending); }
      version.current = snapshot.version; acknowledged.current = JSON.stringify(snapshot.data); current.current = snapshot.data;
      apply(snapshot.data); blocked.current = true; setConflict(false); setError(""); setStatus("已载入账号最新版本，请处理待恢复缓存");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "读取失败"); }
  };
  const recover = () => {
    if (!recovery) return;
    if (recovery.version !== version.current) { setError("缓存版本与账号不一致，为避免覆盖新数据，请先下载缓存留存。"); return; }
    saveJSON(pendingKey, recovery); saveJSON(recoveryKey, null);
    current.current = recovery.data; apply(recovery.data); setRecovery(null); blocked.current = false;
  };
  const downloadRecovery = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(recovery ?? { version: version.current, data: current.current }, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "jingyu-unsynced-data.json"; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const discardRecovery = () => {
    if (!window.confirm("丢弃待恢复缓存？此操作不会修改账号已保存的数据。")) return;
    saveJSON(recoveryKey, null); saveJSON(pendingKey, null);
    setRecovery(null); blocked.current = false; setConflict(false); setError("");
  };
  return { status, error, conflict, recovery, flush, reload, recover, discardRecovery, downloadRecovery };
}
