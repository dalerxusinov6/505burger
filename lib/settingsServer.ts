import { DEFAULT_SETTINGS, type ShopSettings } from "./settings";
import { kvGet, kvSet } from "./store";

const KEY = "settings";

export const getSettings = async (): Promise<ShopSettings> => {
  try {
    const raw = await kvGet(KEY);
    return { ...DEFAULT_SETTINGS, ...(raw ? (JSON.parse(raw) as Partial<ShopSettings>) : {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

const int = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : undefined;

export const saveSettings = async (patch: Partial<ShopSettings>): Promise<ShopSettings> => {
  const cur = await getSettings();
  const next: ShopSettings = {
    acceptingOrders: typeof patch.acceptingOrders === "boolean" ? patch.acceptingOrders : cur.acceptingOrders,
    pauseMessage: typeof patch.pauseMessage === "string" ? patch.pauseMessage.trim().slice(0, 200) || cur.pauseMessage : cur.pauseMessage,
    openHour: int(patch.openHour, 0, 23) ?? cur.openHour,
    closeHour: int(patch.closeHour, 1, 24) ?? cur.closeHour,
    prepMinutes: int(patch.prepMinutes, 5, 120) ?? cur.prepMinutes,
    stopList: Array.isArray(patch.stopList) ? [...new Set(patch.stopList.filter((x) => typeof x === "string").slice(0, 100))] : cur.stopList,
  };
  if (next.closeHour <= next.openHour) throw new Error("Yopilish vaqti ochilishdan keyin bo'lishi kerak");
  await kvSet(KEY, JSON.stringify(next));
  return next;
};
