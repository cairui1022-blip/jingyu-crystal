"use client";

import { useEffect, useState } from "react";
import type { Order, OrderStatus } from "@/db/orders";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/order-status";

function formatTime(ts: number) {
  if (!ts) return "—";
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function OrdersPanel() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("正在读取订单…");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/orders", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "读取订单失败");
        const list: Order[] = Array.isArray(result.orders) ? result.orders : [];
        setOrders(list);
        setSelected(current => current && list.some(order => order.id === current) ? current : list[0]?.id || "");
        setStatus(`共 ${list.length} 笔订单`);
        setError("");
      })
      .catch(error => { if (!controller.signal.aborted) { setError(error instanceof Error ? error.message : "读取订单失败，请刷新重试"); setStatus("读取失败"); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refreshKey]);

  const changeStatus = async (id: string, next: OrderStatus) => {
    setBusy(true); setStatus("正在更新订单状态…");
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "更新失败，请重试");
      setOrders(old => old.map(order => order.id === id ? result.order as Order : order));
      setStatus(`订单 ${id} 已更新为「${ORDER_STATUS_LABELS[next]}」`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "更新失败，请重试");
    } finally {
      setBusy(false);
    }
  };

  const active = orders.find(order => order.id === selected) || null;

  return <section className="orders-panel">
    <header className="orders-header">
      <div><h2>订单管理</h2><p role="status" aria-live="polite">{status}</p></div>
      <button className="ghost" onClick={() => { setLoading(true); setRefreshKey(key => key + 1); }} disabled={loading}>{loading ? "刷新中…" : "刷新订单"}</button>
    </header>
    {error && <p className="orders-error" role="alert">{error}</p>}
    <div className="orders-layout">
      <div className="orders-list">
        {loading && !orders.length ? <p className="orders-empty">正在读取订单…</p>
          : !orders.length ? <p className="orders-empty">暂无订单。顾客在 H5 提交订单后会显示在这里。</p>
          : orders.map(order => (
            <button key={order.id} type="button" className={`order-row ${order.id === selected ? "active" : ""}`} onClick={() => setSelected(order.id)}>
              <span className={`order-status status-${order.status}`}>{ORDER_STATUS_LABELS[order.status]}</span>
              <span className="order-row-main"><strong>{order.id}</strong><small>{order.customerName} · {order.customerPhone}</small></span>
               <span className="order-row-side"><b>¥{order.total.toFixed(2)}</b><small>{formatTime(order.createdAt)}</small></span>
            </button>
          ))}
      </div>
      {active ? <div className="order-detail">
        <div className="order-detail-head"><h3>{active.design.title || "定制手串"}</h3><span className={`order-status status-${active.status}`}>{ORDER_STATUS_LABELS[active.status]}</span></div>
        <dl className="order-meta">
          <div><dt>订单号</dt><dd>{active.id}</dd></div>
          <div><dt>下单时间</dt><dd>{formatTime(active.createdAt)}</dd></div>
          <div><dt>收货人</dt><dd>{active.customerName}　{active.customerPhone}</dd></div>
          <div><dt>收货地址</dt><dd>{active.address}</dd></div>
          <div><dt>手围</dt><dd>{active.design.wristSize}cm</dd></div>
          <div><dt>礼盒</dt><dd>{active.design.giftName || "无礼盒"}</dd></div>
        </dl>
        <div className="order-items">
          <h4>商品明细</h4>
          <ul>{active.design.items.map((item, index) => <li key={`${item.name}-${index}`}><span>{item.name}<small>{item.spec}</small></span><b>¥{item.price.toFixed(2)} × {item.count}</b></li>)}</ul>
          {active.design.blessing?.enabled && active.design.blessing.text ? <p className="order-blessing">祝福卡：{active.design.blessing.text}</p> : null}
          {active.design.note ? <p className="order-note">订单备注：{active.design.note}</p> : null}
          <dl className="order-meta">
            <div><dt>商品小计</dt><dd>¥{active.design.items.reduce((sum, item) => sum + item.price * item.count, 0).toFixed(2)}</dd></div>
            <div><dt>礼盒金额</dt><dd>¥{active.design.giftPrice.toFixed(2)}</dd></div>
            <div><dt>优惠减免</dt><dd>{active.design.discount > 0 ? `${active.design.couponName || "减免券"}　-¥${active.design.discount.toFixed(2)}` : "无优惠"}</dd></div>
          </dl>
          <p className="order-total">订单总价　<b>¥{active.total.toFixed(2)}</b></p>
        </div>
        <div className="order-flow">
          <h4>流转状态</h4>
          <div className="order-flow-buttons">{ORDER_STATUSES.map(value => <button key={value} type="button" className={`flow-btn status-${value} ${active.status === value ? "current" : ""}`} disabled={busy || active.status === value} onClick={() => void changeStatus(active.id, value)}>{ORDER_STATUS_LABELS[value]}</button>)}</div>
          <small>最近更新：{formatTime(active.statusUpdatedAt)} · {active.updatedBy || "—"}</small>
        </div>
      </div> : <div className="order-detail order-detail-empty"><p>选择左侧订单查看详情与流转状态。</p></div>}
    </div>
  </section>;
}
