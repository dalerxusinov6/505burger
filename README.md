# 505 Burger — buyurtma sayti + Telegram Mini App

Next.js ilova. Bitta kod ham oddiy sayt, ham Telegram Mini App bo'lib ishlaydi. Vercel'da ishga tushiriladi.

## Nimalar bor

- **Menyu**: 15 ta mahsulot (burgerlar, hot-doglar, gazaklar), o'lchamlar (L / XL / XXL, 6 ta / 8 ta…) — `lib/menu.ts`
- **Savat va buyurtma**: ism, telefon (+998), xaritada manzil (yoki "Joylashuvimni aniqlash"), uy/mo'ljal, izoh, to'lov turi
- **Hudud**: faqat Chilonzor tumani. Hudud chegarasi — `lib/zone.ts` (taxminiy poligon, nuqtalarni o'zgartirib kengaytirish/toraytirish mumkin). Hududdan tashqaridagi manzil sayt va server tomonida rad etiladi
- **Guruhga buyurtma**: har bir buyurtma bot orqali guruhga keladi (mahsulotlar, jami, telefon, Google/Yandex xarita havolasi + lokatsiya). Tugmalar: ✅ Qabul qilish → 🚗 Yo'lga chiqdi → ✔️ Yetkazildi / ❌ Bekor. Mini App orqali buyurtma bergan mijozga holat o'zgarishi haqida xabar boradi
- **Tushlik eslatmasi**: har kuni **12:30 (Toshkent)** da botga /start bosgan barcha foydalanuvchilarga "Qorningiz ochdimi?" kabi xabar boradi. /stop — o'chirish
- Narxlar serverda qayta hisoblanadi (brauzerdan kelgan narxga ishonilmaydi), Telegram initData imzosi tekshiriladi

## Ishga tushirish (Vercel)

1. **Bot yarating**: @BotFather → `/newbot` → tokenni oling.
2. **Guruh**: buyurtmalar tushadigan guruh oching, botni guruhga qo'shing (admin qilish tavsiya etiladi).
3. **Vercel'ga yuklash**: loyihani GitHub'ga joylab Vercel'da import qiling yoki shu papkada `npx vercel` buyrug'ini bering.
4. **Upstash Redis**: Vercel → Project → Storage → Marketplace → **Upstash for Redis** → Connect. Bu `KV_REST_API_URL` va `KV_REST_API_TOKEN` ni avtomatik qo'shadi (eslatma obunachilari va buyurtma raqamlari uchun kerak).
5. **Environment Variables** (Vercel → Settings → Environment Variables), namunasi `.env.example` da:
   - `TELEGRAM_BOT_TOKEN` — BotFather tokeni
   - `TELEGRAM_WEBHOOK_SECRET` — ixtiyoriy tasodifiy satr
   - `NEXT_PUBLIC_BOT_USERNAME` — bot username (@ siz)
   - `CRON_SECRET` — tasodifiy satr (Vercel cron uni avtomatik yuboradi)
   - `SETUP_SECRET` — tasodifiy satr
   - `TELEGRAM_ORDERS_CHAT_ID` — 7-qadamdan keyin qo'shiladi
6. Qayta deploy qiling, so'ng brauzerda bir marta oching:
   `https://<domeningiz>/api/setup?key=<SETUP_SECRET>`
   Bu webhook, bot menyusidagi "🍔 Menyu" (Mini App) tugmasi va buyruqlarni sozlaydi.
7. Guruhda `/chatid` yozing — bot guruh ID sini beradi (masalan `-1001234567890`). Uni `TELEGRAM_ORDERS_CHAT_ID` ga qo'yib, yana deploy qiling.
8. (Ixtiyoriy) @BotFather → `/newapp` orqali Mini App'ni ro'yxatdan o'tkazib, `t.me/<bot>/<app>` havolasini olish mumkin.

## Olib ketish buyurtmalari

Alohida Telegram superguruhida Topics funksiyasini yoqing va botga topic boshqarish ruxsatini bering. Guruh ID sini `TELEGRAM_PICKUP_CHAT_ID` ga kiriting. `/pickuptopic` buyrug‘i «Olib ketish» topicini yaratadi. Birinchi olib ketish buyurtmasi kelganda ham bot topicni avtomatik yaratadi. Alohida guruh sozlanmaganda, buyurtma asosiy buyurtmalar guruhidagi «Olib ketish» topiciga yuboriladi.

## Mahalliy ishga tushirish

```bash
npm install
npm run dev
```

Bot sozlanmagan bo'lsa, buyurtmalar guruhga emas, terminal logiga yoziladi (faqat lokalda).

## Sozlashlar

- **Bot bildirishnomalari**: kuniga 3 marta — 12:30, 16:30, 19:00 (Toshkent), `vercel.json` (UTC). Matn, rasm va tugmalar: `lib/campaigns.ts`. Admin botda `/preview` bilan hammasini ko'radi.
- **Narx va mahsulotlar**: `lib/menu.ts`; rasmlar `public/products/`
- **Yetkazib berish**: `lib/delivery.ts` → do'kon koordinatasi (`STORE`), `FREE_RADIUS_KM` (bepul, 1,5 km), `MAX_RADIUS_KM` (Yandex, 4,5 km), `YANDEX_ESTIMATE` (taxminiy narx formulasi). Haqiqiy Yandex Dostavka narxi uchun `YANDEX_DELIVERY_TOKEN` (Yandex Go biznes kabineti OAuth tokeni)
- **Bannerlar** (bosh sahifadagi aylanuvchi slaydlar): `lib/banners.ts`
- **Mahsulot sahifalari**: `/product/<id>` — `lib/menu.ts` dagi har bir mahsulot uchun avtomatik yaratiladi
- **Yandex Maps**: kalitsiz ishlaydi. `NEXT_PUBLIC_YANDEX_MAPS_KEY` qo'shilsa (developer.tech.yandex.ru → JavaScript API va HTTP Geokoder), xaritada bosilgan joyning ko'cha manzili avtomatik chiqadi
