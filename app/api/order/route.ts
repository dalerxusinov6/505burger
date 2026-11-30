import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { findProduct, formatSum, itemTitle } from "@/lib/menu";
import { MAX_RADIUS_KM, STORE, formatKm, type DeliveryQuote } from "@/lib/delivery";
import { describeSlot, isOpenNow } from "@/lib/pickup";
import { getSettings } from "@/lib/settingsServer";
import { hoursLabel } from "@/lib/settings";
import { saveOrder } from "@/lib/orderLog";
import { FIRST_ORDER_LABEL, firstOrderDiscount, giftLabel, twoPlusOne } from "@/lib/promo";
import { CONTACT } from "@/lib/contact";
import { quoteDelivery } from "@/lib/yandexDelivery";
import { addSubscriber, hasOrderedBefore, markOrdered, nextOrderNumber, saveProfile } from "@/lib/store";
import { botEnabled, escapeHtml, tg, verifyInitData } from "@/lib/telegram";
import { keyboardFor } from "@/lib/orderStatus";
import { ordersChatId, sendToOrders } from "@/lib/ordersChat";

export const runtime = "nodejs";

type Body = {
  name?: string;
  phone?: string;
  lat?: number;
  lng?: number;
  address?: string;
  street?: string;
  comment?: string;
  payment?: "cash" | "card";
  items?: { id: string; variant: number; qty: number }[];
  initData?: string;
  recipient?: { name?: string; phone?: string };
  method?: "delivery" | "pickup";
  pickupSlot?: string; // "YYYY-MM-DD HH:MM" or "asap"
};

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return bad("Noto'g'ri so'rov");
  }

  const settings = await getSettings();
  if (!settings.acceptingOrders) return bad(settings.pauseMessage, 409);

  const name = (body.name ?? "").trim().slice(0, 60);
  const digits = (body.phone ?? "").replace(/\D/g, "");
  const phone = digits.length === 9 ? `998${digits}` : digits;
  const lat = typeof body.lat === "number" ? Math.round(body.lat * 1e6) / 1e6 : undefined;
  const lng = typeof body.lng === "number" ? Math.round(body.lng * 1e6) / 1e6 : undefined;
  const address = (body.address ?? "").trim().slice(0, 200);
  const street = (body.street ?? "").trim().slice(0, 200);
  const comment = (body.comment ?? "").trim().slice(0, 300);
  const pickup = body.method === "pickup";
  const payment = body.payment === "card" ? (pickup ? "Karta" : "Karta (kuryerga)") : "Naqd";

  if (name.length < 2) return bad("Ismingizni kiriting");
  if (!/^998\d{9}$/.test(phone)) return bad("Telefon raqamni to'g'ri kiriting");
  const rName = (body.recipient?.name ?? "").trim().slice(0, 60);
  const rDigits = (body.recipient?.phone ?? "").replace(/\D/g, "");
  const rPhone = rDigits.length === 9 ? `998${rDigits}` : rDigits;
  const forOther = Boolean(body.recipient);
  if (forOther && rName.length < 2) return bad("Qabul qiluvchining ismini kiriting");
  if (forOther && !/^998\d{9}$/.test(rPhone)) return bad("Qabul qiluvchining telefon raqamini to'g'ri kiriting");
  let delivery: DeliveryQuote | null = null;
  let pickupTime = "";
  if (pickup) {
    const slot = body.pickupSlot ?? "";
    if (slot === "asap" && !isOpenNow(new Date(), settings)) return bad(`Do'kon ${hoursLabel(settings)} ishlaydi. Olib ketish vaqtini tanlang.`);
    pickupTime = slot === "asap" ? "Tayyor bo'lishi bilan" : describeSlot(slot, new Date(), settings) ?? "";
    if (!pickupTime) return bad("Olib ketish vaqtini qaytadan tanlang");
  } else {
    if (!isOpenNow(new Date(), settings)) return bad(`Yetkazib berish ${hoursLabel(settings)} ishlaydi. Hozir "Olib ketish" bilan keyingi vaqtga buyurtma bering.`);
    if (typeof lat !== "number" || typeof lng !== "number") return bad("Manzilni xaritada belgilang");
    delivery = await quoteDelivery(lat, lng);
    if (delivery.zone === "out") return bad(`Hozircha do'kondan ${MAX_RADIUS_KM} km gacha yetkazib beramiz (sizgacha ${formatKm(delivery.distanceKm)})`);
  }
  const fee = delivery?.fee ?? 0;

  const lines: { title: string; qty: number; sum: number }[] = [];
  const priced: { id: string; price: number; qty: number }[] = [];
  for (const it of body.items ?? []) {
    const p = findProduct(it.id);
    const v = p?.variants[it.variant];
    const qty = Math.floor(Number(it.qty));
    if (!p || !v || !(qty >= 1 && qty <= 50)) return bad("Savatda noto'g'ri mahsulot bor");
    if (settings.stopList.includes(p.id)) return bad(`"${itemTitle(p, it.variant)}" hozircha tugagan. Savatdan olib tashlang.`);
    lines.push({ title: itemTitle(p, it.variant), qty, sum: v.price * qty });
    priced.push({ id: p.id, price: v.price, qty });
  }
  if (!lines.length) return bad("Savat bo'sh");
  const { gifts, discount: promoOff } = twoPlusOne(priced);
  for (const { id, qty } of gifts) {
    const product = findProduct(id);
    if (product) lines.push({ title: `${product.name} (${giftLabel(qty)})`, qty, sum: 0 });
  }
  const total = lines.reduce((s, l) => s + l.sum, 0) - promoOff;

  const tgUser = body.initData ? verifyInitData(body.initData) : null;
  const firstOrder = tgUser ? !(await hasOrderedBefore(tgUser.id).catch(() => true)) : false;
  const discount = firstOrder ? firstOrderDiscount(total) : 0;
  const grandTotal = total - discount + fee;
  const orderNo = await nextOrderNumber().catch(() => Date.now() % 1000000);
  const pretty = (p: string) => `+${p.slice(0, 3)} ${p.slice(3, 5)} ${p.slice(5, 8)} ${p.slice(8, 10)} ${p.slice(10)}`;
  const phonePretty = pretty(phone);

  const text = [
    `🍔 <b>Yangi buyurtma #${orderNo}</b>`,
    ``,
    ...(forOther
      ? [
          `🎁 <b>Boshqa odamga buyurtma</b>`,
          `📦 Qabul qiluvchi: ${escapeHtml(rName)} · <a href="tel:+${rPhone}">${pretty(rPhone)}</a>`,
          `👤 Buyurtmachi: ${escapeHtml(name)} · <a href="tel:+${phone}">${phonePretty}</a>`,
        ]
      : [`👤 ${escapeHtml(name)}`, `📞 <a href="tel:+${phone}">${phonePretty}</a>`]),
    ...(pickup
      ? [`🏃 <b>Olib ketish</b> · ${escapeHtml(pickupTime)}`]
      : [
          street ? `📍 ${escapeHtml(street)}` : null,
          address ? `🏠 ${escapeHtml(address)}` : null,
          `🗺 <a href="https://yandex.uz/maps/?pt=${lng},${lat}&z=17&l=map">Yandex Maps</a> · <a href="https://yandex.uz/maps/?rtext=~${lat},${lng}&rtt=auto">Yo'l ko'rsatish</a>`,
        ]),
    ``,
    ...lines.map((l) => `• ${escapeHtml(l.title)} × ${l.qty} = ${formatSum(l.sum)}`),
    promoOff ? `🔥 2+1 aksiya (sovg'a): −${formatSum(promoOff)}` : null,
    ``,
    !delivery
      ? `🏃 Olib ketish: do'kondan`
      : delivery.zone === "free"
        ? `🛵 Yetkazish: <b>Bepul (o'zimiz)</b> · ${formatKm(delivery.distanceKm)}`
        : `🚕 Yetkazish: <b>Yandex orqali</b> · ${formatKm(delivery.distanceKm)} · ${delivery.source === "estimate" ? "taxminan " : ""}${formatSum(delivery.fee)}`,
    discount ? `🎁 Birinchi buyurtma chegirmasi (${FIRST_ORDER_LABEL}): −${formatSum(discount)}` : null,
    `💰 <b>Jami: ${formatSum(grandTotal)}</b>${fee || discount ? ` (taom ${formatSum(total)}${discount ? ` − chegirma` : ""}${fee ? " + yetkazish" : ""})` : ""}`,
    `💳 To'lov: ${payment}`,
    comment ? `💬 ${escapeHtml(comment)}` : null,
    `🌐 Manba: ${tgUser ? `Telegram${tgUser.username ? ` @${escapeHtml(tgUser.username)}` : ""}` : "Sayt"}`,
  ]
    .filter((l) => l !== null)
    .join("\n");

  const topic = pickup ? "pickup" : delivery?.zone === "free" ? "free" : "yandex";
  const groupId = await ordersChatId(topic);
  if (!botEnabled() || !groupId) {
    if (process.env.VERCEL) return bad("Bot sozlanmagan. Administrator bilan bog'laning.", 503);
    console.log("[order:dev] Bot sozlanmagan, buyurtma faqat logga yozildi:\n" + text);
    return NextResponse.json({ ok: true, orderNo, total, discount, deliveryFee: fee, grandTotal, pickupTime, dev: true });
  }

  const trackingToken = randomBytes(24).toString("hex");
  try {
    const sent = await sendToOrders<{ message_id: number }>(
      "sendMessage",
      {
        text,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        reply_markup: keyboardFor("new", orderNo, tgUser?.id ?? 0),
      },
      topic,
    );
    if (!pickup && typeof lat === "number" && typeof lng === "number") {
      await tg("sendLocation", {
        chat_id: sent.chatId,
        ...(sent.threadId ? { message_thread_id: sent.threadId } : {}),
        latitude: lat,
        longitude: lng,
        reply_parameters: { message_id: sent.result.message_id },
      }).catch(() => {});
    }
    await saveOrder({
      no: orderNo,
      createdAt: Date.now(),
      name,
      phone,
      recipient: forOther ? { name: rName, phone: rPhone } : undefined,
      tgId: tgUser?.id,
      username: tgUser?.username,
      items: lines,
      total,
      discount,
      fee,
      grandTotal,
      method: pickup ? "pickup" : "delivery",
      zone: delivery ? (delivery.zone === "free" ? "free" : "yandex") : undefined,
      distanceKm: delivery?.distanceKm,
      pickupTime: pickupTime || undefined,
      street: street || undefined,
      address: address || undefined,
      lat,
      lng,
      comment: comment || undefined,
      payment,
      status: "new",
      trackingToken,
      scheduledPickupAt: pickup && body.pickupSlot !== "asap" ? Date.parse(body.pickupSlot!.replace(" ", "T") + ":00+05:00") : undefined,
      msg: { chatId: sent.chatId, messageId: sent.result.message_id, threadId: sent.threadId },
    }).catch((e) => console.warn("order log failed", e));
  } catch (e) {
    console.error("Order send failed", e);
    return bad("Buyurtmani yuborib bo'lmadi. Iltimos, qayta urinib ko'ring.", 502);
  }

  if (tgUser) {
    await addSubscriber(tgUser.id).catch(() => {});
    if (firstOrder) await markOrdered(tgUser.id, orderNo).catch(() => {});
    await saveProfile(tgUser.id, { name, phone: phone.slice(3), ...(forOther || pickup ? {} : { address, street, lat, lng }) }).catch(() => {});
    const howLine = pickup
      ? `🏃 Olib ketish: <b>${escapeHtml(pickupTime)}</b>\n📍 ${escapeHtml(STORE.address)} — <a href="${CONTACT.mapUrl}">xaritada</a>`
      : delivery!.zone === "free"
        ? "🛵 Yetkazish: bepul"
        : `🚕 Yetkazish (Yandex): ${delivery!.source === "estimate" ? "~" : ""}${formatSum(delivery!.fee)}`;
    await tg("sendMessage", {
      chat_id: tgUser.id,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      text: `🔥 Buyurtmangiz <b>#${orderNo}</b> yuborildi. Tasdiqlanishini kuting.\n\n${lines
        .map((l) => `• ${escapeHtml(l.title)} × ${l.qty}`)
        .join("\n")}\n\n${howLine}${discount ? `\n🎁 Birinchi buyurtma chegirmasi: −${formatSum(discount)}` : ""}\n💰 Jami: <b>${formatSum(grandTotal)}</b>\nOperatorimiz tez orada siz bilan bog'lanadi.`,
    }).catch(() => {});
  }

  return NextResponse.json({ ok: true, orderNo, total, discount, deliveryFee: fee, grandTotal, pickupTime, trackingToken });
}
