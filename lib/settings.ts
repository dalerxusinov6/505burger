import { PICKUP } from "./pickup";

// Shop settings the admin panel can change (stored in Redis, defaults below).
export type ShopSettings = {
  acceptingOrders: boolean; // false → site and bot show "buyurtma qabul qilinmayapti"
  pauseMessage: string;
  openHour: number;
  closeHour: number;
  prepMinutes: number;
  stopList: string[]; // product ids that are out of stock
};

export const DEFAULT_SETTINGS: ShopSettings = {
  acceptingOrders: true,
  pauseMessage: "Hozir buyurtma qabul qilinmayapti. Birozdan keyin qayta urinib ko'ring.",
  openHour: PICKUP.openHour,
  closeHour: PICKUP.closeHour,
  prepMinutes: PICKUP.prepMinutes,
  stopList: [],
};

export const hoursLabel = (s: Pick<ShopSettings, "openHour" | "closeHour">) =>
  `${String(s.openHour).padStart(2, "0")}:00–${String(s.closeHour).padStart(2, "0")}:00`;
