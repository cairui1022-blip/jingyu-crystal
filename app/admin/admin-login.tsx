"use client";

import { useState, type FormEvent } from "react";

export function AdminLogin({ returnTo }: { returnTo: string }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        window.location.href = returnTo || "/admin";
        return;
      }
      const result = await response.json().catch(() => ({}));
      setError(result.error || "登录失败，请重试");
    } catch {
      setError("网络错误，请重试");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-login">
      <form className="admin-login-card" onSubmit={onSubmit}>
        <div className="admin-login-brand">
          <span>晶</span>
          <strong>晶予管理端</strong>
          <small>JING YU CMS · 请输入管理密码</small>
        </div>
        <label className="admin-login-field">
          <span>管理密码</span>
          <input
            type="password"
            value={password}
            autoComplete="current-password"
            autoFocus
            placeholder="请输入管理密码"
            onChange={event => setPassword(event.target.value)}
          />
        </label>
        {error && <p className="admin-login-error">{error}</p>}
        <button className="admin-login-submit" type="submit" disabled={busy || !password}>
          {busy ? "登录中…" : "登录"}
        </button>
      </form>
    </main>
  );
}
