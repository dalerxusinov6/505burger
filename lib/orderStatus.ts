export type OrderStatus = "accepted" | "delivering" | "delivered" | "cancelled";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  accepted: "🍳 Tayyorlanmoqda",
  delivering: "🚗 Yo'lda",
  delivered: "✔️ Yetkazildi",
  cancelled: "❌ Bekor qilindi",
};

export const CUSTOMER_TEXT: Record<OrderStatus, string> = {
  accepted: "✅ Buyurtmangiz #{n} qabul qilindi va tayyorlanmoqda!",
  delivering: "🚗 Buyurtmangiz #{n} yo'lda! Kuryer tez orada yetib boradi.",
  delivered: "😋 Buyurtmangiz #{n} yetkazildi. Yoqimli ishtaha! 505 Burger tanlaganingiz uchun rahmat.",
  cancelled: "❌ Buyurtmangiz #{n} bekor qilindi. Savollar bo'lsa, biz bilan bog'laning.",
};

// callback_data: s:<status>:<orderNo>:<customerChatId|0>  (<= 64 bytes)
export const cb = (status: OrderStatus, orderNo: number | string, chatId: number | string) =>
  `s:${status}:${orderNo}:${chatId}`;

export const keyboardFor = (
  status: OrderStatus | "new",
  orderNo: number | string,
  chatId: number | string,
  by?: string,
  pickup = false,
) => {
  const rows: { text: string; callback_data: string }[][] = [];
  if (status !== "new") {
    rows.push([{ text: `${pickup && status === "delivering" ? "✅ Olib ketishga tayyor" : pickup && status === "delivered" ? "✔️ Topshirildi" : STATUS_LABEL[status]}${by ? ` — ${by}` : ""}`, callback_data: "noop" }]);
  }
  if (status === "new") {
    rows.push([
      { text: "✅ Qabul qilish", callback_data: cb("accepted", orderNo, chatId) },
      { text: "❌ Bekor", callback_data: cb("cancelled", orderNo, chatId) },
    ]);
  } else if (status === "accepted") {
    rows.push([
      { text: pickup ? "✅ Olib ketishga tayyor" : "🚗 Yo'lga chiqdi", callback_data: cb("delivering", orderNo, chatId) },
      { text: "❌ Bekor", callback_data: cb("cancelled", orderNo, chatId) },
    ]);
  } else if (status === "delivering") {
    rows.push([{ text: pickup ? "✔️ Topshirildi" : "✔️ Yetkazildi", callback_data: cb("delivered", orderNo, chatId) }]);
  }
  return { inline_keyboard: rows };
};
