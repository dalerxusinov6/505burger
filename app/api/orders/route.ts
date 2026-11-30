import { NextResponse } from "next/server";
import { getOrder, recentOrders, type OrderRecord } from "@/lib/orderLog";
import { verifyInitData } from "@/lib/telegram";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const user = typeof body?.initData === "string" ? verifyInitData(body.initData) : null;
  const refs: unknown[] = Array.isArray(body?.orders) ? body.orders.slice(0, 30) : [];
  const guests = await Promise.all(refs.map(async (value) => {
    const ref = value as { no?: unknown; token?: unknown } | null;
    if (!ref || typeof ref.no !== "number" || !Number.isSafeInteger(ref.no) ||
      typeof ref.token !== "string" || !/^[0-9a-f]{48}$/.test(ref.token)) return null;
    const order = await getOrder(ref.no);
    return order?.trackingToken === ref.token ? order : null;
  }));
  const orders = new Map<number, OrderRecord>();
  if (user) {
    for (const order of await recentOrders(300)) if (order.tgId === user.id) orders.set(order.no, order);
  }
  for (const order of guests) if (order) orders.set(order.no, order);
  return NextResponse.json({
    orders: [...orders.values()].sort((a, b) => b.createdAt - a.createdAt)
      .map(({ no, status, grandTotal, method, estimatedReadyAt }) => ({ no, status, grandTotal, method, estimatedReadyAt })),
  }, { headers: { "Cache-Control": "no-store" } });
}
