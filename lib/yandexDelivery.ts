import { STORE, localQuote, type DeliveryQuote } from "./delivery";

// Yandex Delivery (Yandex Go for Business) price check.
// Needs a business account OAuth token in YANDEX_DELIVERY_TOKEN; otherwise the local estimate is used.
const ENDPOINT = "https://b2b.taxi.yandex.net/b2b/cargo/integration/v2/check-price";

export const quoteDelivery = async (lat: number, lng: number): Promise<DeliveryQuote> => {
  const local = localQuote(lat, lng);
  const token = process.env.YANDEX_DELIVERY_TOKEN;
  if (local.zone !== "yandex" || !token) return local;

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Accept-Language": "ru" },
      body: JSON.stringify({
        items: [{ quantity: 1, size: { length: 0.3, width: 0.3, height: 0.2 }, weight: 2 }],
        route_points: [{ coordinates: [STORE.lng, STORE.lat] }, { coordinates: [lng, lat] }],
        requirements: { taxi_class: process.env.YANDEX_DELIVERY_CLASS || "express" },
      }),
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Yandex ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as { price?: string; eta?: number };
    const price = Number(data.price);
    if (!Number.isFinite(price) || price <= 0) throw new Error("Yandex: no price");
    return { ...local, fee: Math.ceil(price / 100) * 100, source: "yandex", etaMin: data.eta };
  } catch (e) {
    console.error("Yandex delivery quote failed, using estimate", e);
    return local;
  }
};
