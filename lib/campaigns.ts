// Bot notifications: 3 slots a day, each with a few rotating messages (photo + caption + button into the Mini App).
export type Slot = "lunch" | "snack" | "dinner";
export type Campaign = { image: string; text: string; button: string; path: string };

export const SLOT_INFO: Record<Slot, { title: string; tashkentTime: string }> = {
  lunch: { title: "Tushlik", tashkentTime: "12:30" },
  snack: { title: "Peshin gazagi", tashkentTime: "16:30" },
  dinner: { title: "Kechki ovqat", tashkentTime: "19:00" },
};

export const CAMPAIGNS: Record<Slot, Campaign[]> = {
  lunch: [
    {
      image: "/banners/qorningiz-ochdimi-1km.jpg",
      text: "🍔 <b>Qorningiz ochdimi?</b>\nTushlikka yarim soat qoldi. Hozir buyurtma bersangiz, burger issiq holda yetib boradi!",
      button: "🍔 Tushlikka buyurtma",
      path: "/",
    },
    {
      image: "/banners/classic-burger.jpg",
      text: "⭐ <b>XIT: Classic burger</b>\nSuvli kotlet, yangi salat va maxsus sous — atigi 32 000 so'm. Tushlikni shundan boshlang!",
      button: "⭐ Classic burger",
      path: "/product/burger-classic",
    },
    {
      image: "/banners/yetkazib-berish-1km.jpg",
      text: "🛵 <b>Tushlik ofisingizga</b>\nDo'kondan 1 km gacha yetkazib berish bepul. Hamkasblaringiz bilan birga buyurtma qiling!",
      button: "🛵 Menyuni ochish",
      path: "/",
    },
  ],
  snack: [
    {
      image: "/notify/gazak-vaqti.jpg",
      text: "🍟 <b>Gazak vaqti!</b>\nChoyga qarsildoq fri — 15 000 so'm, issiq Hotlet — 25 000 so'mdan.",
      button: "🍟 Gazak tanlash",
      path: "/product/fri",
    },
    {
      image: "/banners/hotlet-mix.jpg",
      text: "🌭 <b>Kuch kerakmi?</b>\nHotlet Mix: ikki kotlet va sosiska bitta nonda. L — 25 000, XL — 40 000 so'm.",
      button: "🌭 Hotlet Mix",
      path: "/product/hotlet-mix",
    },
  ],
  dinner: [
    {
      image: "/notify/kechki-ovqat.jpg",
      text: "🌙 <b>Kechki ovqatga Double Cheese</b>\nIkki qavat kotlet va cheddar — 48 000 so'm. Yo'l-yo'lakay olib ketsangiz ham bo'ladi!",
      button: "🍔 Double Cheese",
      path: "/product/double-cheese",
    },
    {
      image: "/banners/classic-burger.jpg",
      text: "🍳 <b>Kechqurun ovqat qilishga erinyapsizmi?</b>\nBiz pishiramiz, siz faqat buyurtma bering. 4,5 km gacha yetkazamiz.",
      button: "🍔 Menyuni ochish",
      path: "/",
    },
    {
      image: "/banners/hotlet-mix.jpg",
      text: "🌭 <b>Kino oldidan hot-dog?</b>\nHotlet Mix va fri — kechqurungi eng zo'r juftlik.",
      button: "🌭 Buyurtma berish",
      path: "/product/hotlet-mix",
    },
  ],
};

export const isSlot = (s: string | null): s is Slot => s === "lunch" || s === "snack" || s === "dinner";

/** Rotates daily so the same slot shows a different message each day. */
export const campaignFor = (slot: Slot, now = new Date()) => {
  const list = CAMPAIGNS[slot];
  const day = Math.floor((now.getTime() + 5 * 3600_000) / 86_400_000);
  return list[day % list.length];
};
