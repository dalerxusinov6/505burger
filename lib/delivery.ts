// Delivery rules — distance is measured in a straight line from the store.
export const STORE = {
  // Yandex Maps: https://yandex.uz/maps/org/505_burger/232496477058/
  lat: 41.282437,
  lng: 69.169714,
  address: "Toshkent, Katta Xirmontepa ko'chasi",
};

export const FREE_RADIUS_KM = 1.5; // o'z kuryerlarimiz, bepul
export const MAX_RADIUS_KM = 4.5; // Yandex orqali, mijoz to'laydi

// Fallback estimate for Yandex delivery when YANDEX_DELIVERY_TOKEN is not set.
// Adjust to match real Yandex Go "Dostavka" prices in Tashkent.
export const YANDEX_ESTIMATE = { base: 10000, perKm: 2000, roundTo: 1000 };

export type DeliveryZone = "free" | "yandex" | "out";

export type DeliveryQuote = {
  zone: DeliveryZone;
  distanceKm: number;
  fee: number; // so'm
  source: "free" | "yandex" | "estimate" | "none";
  etaMin?: number;
};

const toRad = (d: number) => (d * Math.PI) / 180;

export const distanceKm = (lat: number, lng: number, to = STORE) => {
  const R = 6371;
  const dLat = toRad(to.lat - lat);
  const dLng = toRad(to.lng - lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

export const zoneFor = (lat: number, lng: number): { zone: DeliveryZone; distanceKm: number } => {
  const d = distanceKm(lat, lng);
  const zone: DeliveryZone = d <= FREE_RADIUS_KM ? "free" : d <= MAX_RADIUS_KM ? "yandex" : "out";
  return { zone, distanceKm: Math.round(d * 10) / 10 };
};

export const estimateYandexFee = (km: number) => {
  const { base, perKm, roundTo } = YANDEX_ESTIMATE;
  return Math.ceil((base + perKm * km) / roundTo) * roundTo;
};

export const localQuote = (lat: number, lng: number): DeliveryQuote => {
  const { zone, distanceKm: d } = zoneFor(lat, lng);
  if (zone === "free") return { zone, distanceKm: d, fee: 0, source: "free" };
  if (zone === "out") return { zone, distanceKm: d, fee: 0, source: "none" };
  return { zone, distanceKm: d, fee: estimateYandexFee(d), source: "estimate" };
};

export const formatKm = (km: number) => `${km.toString().replace(".", ",")} km`;
