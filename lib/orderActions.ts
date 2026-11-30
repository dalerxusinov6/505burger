import { CUSTOMER_TEXT, STATUS_LABEL, keyboardFor, type OrderStatus } from "./orderStatus";
import { messageLink, topicId } from "./ordersChat";
import { getOrder, updateOrder, type OrderRecord } from "./orderLog";
import { getSettings } from "./settingsServer";
import { formatSum } from "./menu";
import { escapeHtml, tg } from "./telegram";

type Target = {
  orderNo: string;
  status: OrderStatus;
  by: string;
  group?: { chatId: string; messageId: number; threadId?: number; text?: string };
  customerChatId?: string; // "0" or empty → none
};

/** Applies an order status from the group buttons or the admin panel: buttons, log topic, customer message, stored record. */
export const applyStatus = async ({ orderNo, status, by, group, customerChatId }: Target) => {
  const rec = await getOrder(orderNo).catch(() => null);
  const g = group ?? rec?.msg;
  const customer = customerChatId && customerChatId !== "0" ? customerChatId : rec?.tgId ? String(rec.tgId) : "";

  if (rec) {
    const allowed: Record<OrderRecord["status"], OrderStatus[]> = { new: ["accepted", "cancelled"], accepted: ["delivering", "cancelled"], delivering: ["delivered"], delivered: [], cancelled: [] };
    if (!allowed[rec.status].includes(status)) return;
    if (group && rec.msg && (group.chatId !== rec.msg.chatId || group.messageId !== rec.msg.messageId)) return;
    const estimatedReadyAt = status === "accepted"
      ? Math.max(Date.now() + (await getSettings()).prepMinutes * 60_000, rec.scheduledPickupAt ?? 0)
      : rec.estimatedReadyAt;
    if (!(await updateOrder(orderNo, { status, statusBy: by, estimatedReadyAt }, rec.status))) return;
  }
  if (g) {
    await tg("editMessageReplyMarkup", {
      chat_id: g.chatId,
      message_id: g.messageId,
      reply_markup: keyboardFor(status, orderNo, customer || 0, by, rec?.method === "pickup"),
    }).catch(() => {});
  }

  if ((status === "delivered" || status === "cancelled") && g) {
    const thread = await topicId(g.chatId, "done");
    if (thread && thread !== g.threadId) {
      const lines = (group?.text ?? "").split("\n");
      const who = rec ? `${rec.name}` : lines.find((l) => l.startsWith("👤") || l.startsWith("📦"))?.replace(/^👤 |^📦 /, "") ?? "";
      const total = rec ? `Jami: ${formatSum(rec.grandTotal)}` : lines.find((l) => l.startsWith("💰"))?.replace(/^💰 /, "") ?? "";
      const link = messageLink(g.chatId, g.messageId, g.threadId);
      await tg("sendMessage", {
        chat_id: g.chatId,
        message_thread_id: thread,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        text: [
          `${STATUS_LABEL[status]} — <b>#${escapeHtml(orderNo)}</b>`,
          who && escapeHtml(who),
          total && escapeHtml(total),
          by && `👨‍🍳 ${escapeHtml(by)}`,
          link && `<a href="${link}">Buyurtmani ochish</a>`,
        ]
          .filter(Boolean)
          .join("\n"),
      }).catch(() => {});
    }
  }

  const msg = rec?.method === "pickup" && status === "delivering"
    ? "✅ Buyurtmangiz #{n} olib ketishga tayyor!"
    : rec?.method === "pickup" && status === "delivered"
      ? "✔️ Buyurtmangiz #{n} topshirildi. Yoqimli ishtaha!"
      : CUSTOMER_TEXT[status];
  if (msg && customer) await tg("sendMessage", { chat_id: customer, text: msg.replace("{n}", orderNo) }).catch(() => {});
};
