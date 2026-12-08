// Home page banners — designed in Figma ("505 Burger — Bannerlar"), exported to public/banners (1600×800).
export type Banner = {
  image: string;
  alt: string; // what the banner says, for screen readers and search
  href: string;
};

export const BANNERS: Banner[] = [
  {
    image: "/banners/aksiya-2plus1-v7.jpg",
    alt: "2+1 aksiya: 2 ta oling — 3-chisi sovg'a! Lavash, Haggi va Doner, har biri 40 000 so'm.",
    href: "#cat-promo",
  },
  {
    image: "/banners/birinchi-buyurtma-10.jpg",
    alt: "Birinchi buyurtmaga 10% chegirma — Telegram botimiz @burger505_bot orqali buyurtma bering.",
    href: "https://t.me/burger505_bot?start=promo",
  },
  {
    image: "/banners/qorningiz-ochdimi-1km.jpg",
    alt: "Qorningiz ochdimi? Issiq burger va hot-doglar eshigingizgacha. 1 km gacha yetkazib berish bepul.",
    href: "#cat-burger",
  },
  {
    image: "/banners/classic-burger.jpg",
    alt: "Classic burger — eng ko'p buyurtma qilinadigan burgerimiz, 32 000 so'm.",
    href: "/product/burger-classic",
  },
  {
    image: "/banners/hotlet-mix.jpg",
    alt: "Hotlet Mix — ikki kotlet va sosiska bitta nonda. L 25 000, XL 40 000 so'm.",
    href: "/product/hotlet-mix",
  },
  {
    image: "/banners/lavash-v6.jpg",
    alt: "Lavash — 40 000 so'm. 2 ta oling — 3-chisi sovg'a!",
    href: "/product/lavash",
  },
  {
    image: "/banners/haggi-v6.jpg",
    alt: "Haggi — 40 000 so'm. 2 ta oling — 3-chisi sovg'a!",
    href: "/product/haggi",
  },
  {
    image: "/banners/doner-v6.jpg",
    alt: "Doner — 40 000 so'm. 2 ta oling — 3-chisi sovg'a!",
    href: "/product/doner",
  },
  {
    image: "/banners/yetkazib-berish-1km.jpg",
    alt: "Yetkazib beramiz: do'kondan 1 km gacha bepul, 4,5 km gacha Yandex orqali.",
    href: "#cat-burger",
  },
];

// Photo the Telegram bot sends with its /start greeting
export const BOT_WELCOME_IMAGE = "/banners/birinchi-buyurtma-10.jpg?v=1"; // bump v when the image changes (Telegram caches by URL)
