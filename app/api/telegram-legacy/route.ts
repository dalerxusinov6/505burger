import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Webhook for the previous bot: points every user to the new bot.
const NEW_BOT = process.env.NEXT_PUBLIC_BOT_USERNAME ?? "";

export async function POST(req: Request) {
  const token = process.env.OLD_TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token) return NextResponse.json({ ok: false }, { status: 503 });
  if (secret && req.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const update = (await req.json().catch(() => ({}))) as { message?: { chat: { id: number; type: string } } };
  const chat = update.message?.chat;
  if (chat?.type === "private" && NEW_BOT) {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chat.id,
        text: `🍔 505 Burger yangi botga ko'chdi!\n\nBuyurtma berish va tushlik eslatmalarini olish uchun yangi botimizga o'ting va /start bosing 👇\n@${NEW_BOT}`,
        reply_markup: { inline_keyboard: [[{ text: "👉 Yangi botga o'tish", url: `https://t.me/${NEW_BOT}?start=moved` }]] },
      }),
    }).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
