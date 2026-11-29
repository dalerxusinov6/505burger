import { NextResponse } from "next/server";
import { adminFromInitData } from "@/lib/admin";
import { getSettings, saveSettings } from "@/lib/settingsServer";
import { getOrder, recentOrders } from "@/lib/orderLog";
import { applyStatus } from "@/lib/orderActions";
import { escapeHtml, tg } from "@/lib/telegram";
import type { OrderStatus } from "@/lib/orderStatus";
import type { ShopSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  initData?: string;
  action?: "state" | "settings" | "status" | "message";
  patch?: Partial<ShopSettings>;
  orderNo?: number;
  status?: OrderStatus;
  text?: string;
};

const STATUSES: OrderStatus[] = ["accepted", "delivering", "delivered", "cancelled"];
const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const admin = adminFromInitData(body.initData ?? "");
  if (!admin) return fail("Ruxsat yo'q", 403);

  try {
    switch (body.action) {
      case "state": {
        const [settings, orders] = await Promise.all([getSettings(), recentOrders(80)]);
        return NextResponse.json({ ok: true, settings, orders, me: admin.first_name ?? "" });
      }
      case "settings":
        return NextResponse.json({ ok: true, settings: await saveSettings(body.patch ?? {}) });
      case "status": {
        if (!body.orderNo || !body.status || !STATUSES.includes(body.status)) return fail("Noto'g'ri holat");
        await applyStatus({ orderNo: String(body.orderNo), status: body.status, by: admin.first_name ?? "Admin" });
        return NextResponse.json({ ok: true, order: await getOrder(body.orderNo) });
      }
      case "message": {
        const text = (body.text ?? "").trim().slice(0, 1000);
        const order = body.orderNo ? await getOrder(body.orderNo) : null;
        if (!order) return fail("Buyurtma topilmadi", 404);
        if (!order.tgId) return fail("Bu mijoz saytdan buyurtma bergan — unga faqat qo'ng'iroq qilish mumkin");
        if (!text) return fail("Xabar matnini yozing");
        await tg("sendMessage", {
          chat_id: order.tgId,
          parse_mode: "HTML",
          text: `💬 <b>505 Burger</b> (buyurtma #${order.no}):\n\n${escapeHtml(text)}`,
        });
        return NextResponse.json({ ok: true });
      }
      default:
        return fail("Noma'lum amal");
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Xatolik", 500);
  }
}
