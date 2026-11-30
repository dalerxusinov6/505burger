import { NextResponse } from "next/server";
import { addSubscriber, cleanProfile, removeSubscriber, saveProfile } from "@/lib/store";
import { escapeHtml, orderKeyboard, siteUrl, tg } from "@/lib/telegram";
import type { OrderStatus } from "@/lib/orderStatus";
import { applyStatus } from "@/lib/orderActions";
import { isAdminId } from "@/lib/admin";
import { CAMPAIGNS, SLOT_INFO, type Slot } from "@/lib/campaigns";
import { sendCampaign } from "@/lib/notify";
import { rememberUser, usersReport } from "@/lib/botUsers";
import { TOPICS, ensureTopics, ordersChatId, topicId } from "@/lib/ordersChat";
import { kvSet } from "@/lib/store";
import { CONTACT, phonePretty } from "@/lib/contact";
import { BOT_WELCOME_IMAGE } from "@/lib/banners";

export const runtime = "nodejs";

type Update = {
  message?: {
    chat: { id: number; type: string };
    from?: { id: number; first_name?: string; last_name?: string; username?: string; language_code?: string };
    text?: string;
    contact?: { phone_number: string; first_name?: string; last_name?: string; user_id?: number };
    migrate_to_chat_id?: number;
  };
  callback_query?: {
    id: string;
    from: { id: number; first_name?: string; username?: string };
    data?: string;
    message?: { chat: { id: number }; message_id: number; message_thread_id?: number; text?: string };
  };
};

const ok = () => NextResponse.json({ ok: true });

export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (secret && req.headers.get("x-telegram-bot-api-secret-token") !== secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const update = (await req.json().catch(() => ({}))) as Update;
  try {
    if (update.message) await onMessage(update.message, siteUrl(req));
    if (update.callback_query) await onCallback(update.callback_query);
  } catch (e) {
    console.error("Webhook error", e);
  }
  return ok();
}

async function onMessage(m: NonNullable<Update["message"]>, url: string) {
  // group upgraded to a supergroup (e.g. topics enabled) → follow the new chat id
  if (m.migrate_to_chat_id && String(m.chat.id) === process.env.TELEGRAM_ORDERS_CHAT_ID) {
    await kvSet("orders_chat_id", m.migrate_to_chat_id).catch(() => {});
    return;
  }
  const text = (m.text ?? "").trim();
  const cmd = text.split(/[\s@]/)[0];

  if (cmd === "/pickuptopic" && m.chat.type === "supergroup" &&
    String(m.chat.id) === process.env.TELEGRAM_PICKUP_CHAT_ID) {
    const thread = await topicId(String(m.chat.id), "pickup");
    await tg("sendMessage", {
      chat_id: m.chat.id,
      ...(thread ? { message_thread_id: thread } : {}),
      text: thread ? "Olib ketish buyurtmalari shu topicga tushadi." : "Bot uchun topic ochish ruxsatini tekshiring.",
    });
    return;
  }

  if (cmd === "/topics" && m.chat.type === "supergroup" &&
    String(m.chat.id) !== process.env.TELEGRAM_PICKUP_CHAT_ID) {
    await kvSet("orders_chat_id", m.chat.id).catch(() => {});
    const ids = await ensureTopics(String(m.chat.id));
    const ok = Object.values(ids).every(Boolean);
    await tg("sendMessage", {
      chat_id: m.chat.id,
      text: ok
        ? `✅ Topiclar tayyor: ${Object.values(TOPICS).map((t) => t.name).join(", ")}.\nBuyurtmalar endi shu guruhga tushadi.`
        : "⚠️ Topiclarni yarata olmadim. Guruhda Topics yoqilganini va botda «Manage topics» admin ruxsati borligini tekshiring.",
    });
    return;
  }
  if (cmd === "/chatid") {
    await tg("sendMessage", { chat_id: m.chat.id, text: `Chat ID: <code>${m.chat.id}</code>`, parse_mode: "HTML" });
    return;
  }
  if (m.chat.type !== "private") return;

  // phone shared from the Mini App (requestContact) — remember it so we never ask again
  if (m.contact && m.from && m.contact.user_id === m.from.id) {
    await saveProfile(m.from.id, cleanProfile({ phone: m.contact.phone_number }));
    return;
  }

  if (cmd === "/start") {
    await addSubscriber(m.chat.id);
    if (m.from) await rememberUser(m.from).catch((e) => console.warn("remember user failed", e));
    const name = escapeHtml(m.from?.first_name ?? "do'stim");
    const caption = `Assalomu alaykum, ${name}! 🍔\n\n<b>505 Burger</b>ga xush kelibsiz. Issiq burger, hot-dog va gazaklarni yetkazib beramiz:\n🛵 1,5 km gacha — bepul\n🚕 4,5 km gacha — Yandex orqali\n\n🎁 <b>Birinchi buyurtmangizga 10% chegirma!</b>\n\nPastdagi tugmani bosib buyurtma bering 👇\n\n<i>Kuniga 2–3 marta mazali takliflar yuboramiz. O'chirish uchun: /stop</i>`;
    try {
      await tg("sendPhoto", {
        chat_id: m.chat.id,
        photo: `${url}${BOT_WELCOME_IMAGE}`,
        caption,
        parse_mode: "HTML",
        reply_markup: orderKeyboard(url),
      });
    } catch (e) {
      console.warn("welcome photo failed, sending text", e);
      await tg("sendMessage", { chat_id: m.chat.id, parse_mode: "HTML", text: caption, reply_markup: orderKeyboard(url) });
    }
    return;
  }
  // admins: everyone who pressed /start
  if (cmd === "/users" && m.from && isAdminId(m.from.id)) {
    for (const page of await usersReport()) {
      await tg("sendMessage", { chat_id: m.chat.id, text: page, parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    }
    return;
  }
  // admins: see every scheduled notification exactly as customers get it
  if (cmd === "/preview" && m.from && isAdminId(m.from.id)) {
    await tg("sendMessage", { chat_id: m.chat.id, text: "👀 Bot bildirishnomalari namunasi (kuniga 3 marta: 12:30, 16:30, 19:00):" });
    for (const [slot, list] of Object.entries(CAMPAIGNS) as [Slot, (typeof CAMPAIGNS)[Slot]][]) {
      await tg("sendMessage", { chat_id: m.chat.id, text: `⏰ ${SLOT_INFO[slot].tashkentTime} — ${SLOT_INFO[slot].title} (${list.length} xil, har kuni almashadi)` });
      for (const c of list) await sendCampaign(m.chat.id, c, url, true).catch((e) => console.warn("preview failed", e));
    }
    return;
  }
  if (cmd === "/admin" && m.from && isAdminId(m.from.id)) {
    await tg("sendMessage", {
      chat_id: m.chat.id,
      text: "🔐 Admin panel: buyurtmalar, mahsulotlar va ish vaqti.",
      reply_markup: { inline_keyboard: [[{ text: "🛠 Admin panelni ochish", web_app: { url: `${url}/admin` } }]] },
    });
    return;
  }
  if (cmd === "/contact") {
    const tgUser = CONTACT.telegram.replace(/^@/, "");
    await tg("sendMessage", {
      chat_id: m.chat.id,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      text:
        "📞 <b>Biz bilan bog'lanish</b>\nBuyurtma bilan muammo bo'lsa yoki savolingiz bo'lsa, yozing yoki qo'ng'iroq qiling.\n\n" +
        [
          CONTACT.phone ? `☎️ ${escapeHtml(phonePretty(CONTACT.phone))}` : "",
          tgUser ? `💬 @${escapeHtml(tgUser)}` : "",
          `📍 <a href="${CONTACT.mapUrl}">Do'kon manzili</a>`,
          CONTACT.hours ? `🕐 ${escapeHtml(CONTACT.hours)}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
    });
    return;
  }
  if (cmd === "/stop") {
    await removeSubscriber(m.chat.id);
    await tg("sendMessage", { chat_id: m.chat.id, text: "Eslatmalar o'chirildi. Qayta yoqish uchun /start bosing." });
    return;
  }
  await tg("sendMessage", {
    chat_id: m.chat.id,
    text: "Buyurtma berish uchun pastdagi tugmani bosing 👇",
    reply_markup: orderKeyboard(url),
  });
}

async function onCallback(q: NonNullable<Update["callback_query"]>) {
  const [kind, status, orderNo, chatId] = (q.data ?? "").split(":");
  if (kind !== "s" || !q.message || !["accepted", "delivering", "delivered", "cancelled"].includes(status)) {
    await tg("answerCallbackQuery", { callback_query_id: q.id });
    return;
  }
  const groupIds = await Promise.all([ordersChatId(), ordersChatId("pickup")]);
  if (!groupIds.includes(String(q.message.chat.id))) {
    await tg("answerCallbackQuery", { callback_query_id: q.id });
    return;
  }
  await tg("answerCallbackQuery", { callback_query_id: q.id }).catch(() => {});
  await applyStatus({
    orderNo,
    status: status as OrderStatus,
    by: q.from.first_name ?? q.from.username ?? "",
    group: { chatId: String(q.message.chat.id), messageId: q.message.message_id, threadId: q.message.message_thread_id, text: q.message.text },
    customerChatId: chatId,
  });
}
