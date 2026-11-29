import { NextResponse } from "next/server";
import { botEnabled, siteUrl, tg } from "@/lib/telegram";
import { adminIds } from "@/lib/admin";
import { clearFirstOrderMarks, kvGet, kvSet, resetOrderCounter, storeEnabled } from "@/lib/store";
import { clearOrders } from "@/lib/orderLog";
import { ensureTopics, ordersChatId } from "@/lib/ordersChat";

export const runtime = "nodejs";

// One-time setup after deploy: open https://<your-domain>/api/setup?key=<SETUP_SECRET>
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const key = params.get("key");
  if (!process.env.SETUP_SECRET || key !== process.env.SETUP_SECRET) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  // /api/setup?key=...&reset_counter=1 → next order gets #1
  if (params.get("reset_counter") === "1") {
    if (!storeEnabled) return NextResponse.json({ ok: false, error: "Redis not connected" }, { status: 503 });
    const value = Math.max(0, Math.floor(Number(params.get("value") ?? 0)) || 0);
    await resetOrderCounter(value);
    return NextResponse.json({ ok: true, counter: value });
  }
  // /api/setup?key=...&clear_orders=count|yes → count or delete the admin order log and restart numbering at #1
  const clear = params.get("clear_orders");
  if (clear === "count" || clear === "yes") {
    if (!storeEnabled) return NextResponse.json({ ok: false, error: "Redis not connected" }, { status: 503 });
    const [orders, counter] = await Promise.all([clearOrders(clear === "count"), kvGet("order_counter")]);
    if (clear === "yes") await resetOrderCounter(0);
    return NextResponse.json({ ok: true, dryRun: clear === "count", orders, counterWas: counter, counterNow: clear === "yes" ? 0 : counter });
  }
  // /api/setup?key=...&clear_first_orders=count|yes → everyone gets the first-order discount again
  const firsts = params.get("clear_first_orders");
  if (firsts === "count" || firsts === "yes") {
    if (!storeEnabled) return NextResponse.json({ ok: false, error: "Redis not connected" }, { status: 503 });
    return NextResponse.json({ ok: true, dryRun: firsts === "count", marks: await clearFirstOrderMarks(firsts === "count") });
  }
  // /api/setup?key=...&topics=1 → create the order topics in the orders group
  if (params.get("topics") === "1") {
    const env = process.env.TELEGRAM_ORDERS_CHAT_ID;
    if (env) await kvSet("orders_chat_id", env).catch(() => {});
    const chatId = await ordersChatId();
    if (!chatId) return NextResponse.json({ ok: false, error: "orders chat not set" }, { status: 400 });
    return NextResponse.json({ ok: true, chatId, topics: await ensureTopics(chatId) });
  }
  if (!botEnabled()) return NextResponse.json({ ok: false, error: "TELEGRAM_BOT_TOKEN missing" }, { status: 503 });

  const url = siteUrl(req);
  const results: Record<string, unknown> = {};
  results.webhook = await tg("setWebhook", {
    url: `${url}/api/telegram`,
    secret_token: process.env.TELEGRAM_WEBHOOK_SECRET || undefined,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  results.menuButton = await tg("setChatMenuButton", {
    menu_button: { type: "web_app", text: "🍔 Menyu", web_app: { url } },
  });
  const commands = [
      { command: "start", description: "Buyurtma berish" },
      { command: "contact", description: "Biz bilan bog'lanish" },
      { command: "stop", description: "Tushlik eslatmalarini o'chirish" },
    ];
  results.commands = await tg("setMyCommands", { commands });
  // admins also see /admin in their own chat
  results.adminCommands = await Promise.all(
    adminIds().map((id) =>
      tg("setMyCommands", {
        scope: { type: "chat", chat_id: Number(id) },
        commands: [...commands, { command: "admin", description: "Admin panel" }, { command: "preview", description: "Bildirishnomalar namunasi" }, { command: "users", description: "Botga start bosganlar" }],
      }).catch((e) => String(e)),
    ),
  );
  // previous bot → redirect webhook, plain menu button, no commands
  const old = process.env.OLD_TELEGRAM_BOT_TOKEN;
  if (old) {
    const call = (method: string, payload: Record<string, unknown>) =>
      fetch(`https://api.telegram.org/bot${old}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then((r) => r.json());
    results.legacy = {
      webhook: await call("setWebhook", {
        url: `${url}/api/telegram-legacy`,
        secret_token: process.env.TELEGRAM_WEBHOOK_SECRET || undefined,
        allowed_updates: ["message"],
      }),
      menuButton: await call("setChatMenuButton", { menu_button: { type: "default" } }),
      commands: await call("deleteMyCommands", {}),
    };
  }
  return NextResponse.json({ ok: true, url, results });
}
