import { CAMPAIGNS, type Campaign } from "./campaigns";
import { FIRST_ORDER_LABEL } from "./promo";
import { tg } from "./telegram";

/** Sends one campaign to one chat. firstOrder → adds the first-order discount line. */
export const sendCampaign = (chatId: number | string, c: Campaign, base: string, firstOrder: boolean) =>
  tg("sendPhoto", {
    chat_id: chatId,
    photo: `${base}${c.image}?v=1`,
    caption: `${c.text}${firstOrder ? `\n\n🎁 <b>Birinchi buyurtmangizga ${FIRST_ORDER_LABEL} chegirma!</b>` : ""}\n\n<i>Eslatmalarni o'chirish: /stop</i>`,
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: [[{ text: c.button, web_app: { url: `${base}${c.path}` } }]] },
  });

export const allCampaigns = () => Object.values(CAMPAIGNS).flat();
