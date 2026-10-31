export const ORDER_STATUSES = ["submitted", "making", "awaiting_shipment", "shipped", "completed", "cancelled"] as const;
export type OrderStatus = typeof ORDER_STATUSES[number];
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  submitted: "已提交", making: "制作中", awaiting_shipment: "待发货",
  shipped: "已发货", completed: "已完成", cancelled: "已取消",
};
