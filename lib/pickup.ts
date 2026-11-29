// Pickup ("olib ketish") time windows, in Tashkent time (UTC+5, no DST).
export const PICKUP = {
  openHour: 10, // do'kon ochilishi
  closeHour: 23, // do'kon yopilishi
  slotMinutes: 15, // oraliq uzunligi
  prepMinutes: 20, // eng tez tayyor bo'lish vaqti
};

export type HoursConfig = { openHour: number; closeHour: number; prepMinutes: number; slotMinutes?: number };

export type PickupSlot = { id: string; label: string; day: "Bugun" | "Ertaga" };

const TZ_OFFSET_MIN = 5 * 60;
const pad = (n: number) => String(n).padStart(2, "0");
const hm = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;

// minutes since local midnight + local date string
const tashkentNow = (now: Date) => {
  const t = new Date(now.getTime() + TZ_OFFSET_MIN * 60_000);
  return { date: t.toISOString().slice(0, 10), minutes: t.getUTCHours() * 60 + t.getUTCMinutes() };
};
const addDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

export const pickupSlots = (now = new Date(), cfg: HoursConfig = PICKUP): PickupSlot[] => {
  const { prepMinutes, openHour, closeHour } = cfg;
  const step = cfg.slotMinutes ?? PICKUP.slotMinutes;
  const { date, minutes } = tashkentNow(now);
  const make = (d: string, day: PickupSlot["day"], from: number) => {
    const out: PickupSlot[] = [];
    for (let m = from; m + step <= closeHour * 60; m += step) out.push({ id: `${d} ${hm(m)}`, label: `${hm(m)}–${hm(m + step)}`, day });
    return out;
  };
  const earliest = Math.max(openHour * 60, Math.ceil((minutes + prepMinutes) / step) * step);
  const today = make(date, "Bugun", earliest);
  return today.length ? today : make(addDay(date), "Ertaga", openHour * 60);
};

export const isOpenNow = (now = new Date(), cfg: HoursConfig = PICKUP) => {
  const { minutes } = tashkentNow(now);
  return minutes >= cfg.openHour * 60 && minutes < cfg.closeHour * 60;
};

/** Validates a slot id sent by the client (allows one slot of lag between render and submit). */
export const describeSlot = (id: string, now = new Date(), cfg: HoursConfig = PICKUP): string | null => {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})$/.exec(id);
  if (!m) return null;
  const start = Number(m[2]) * 60 + Number(m[3]);
  const { date, minutes } = tashkentNow(now);
  const { openHour, closeHour } = cfg;
  const step = cfg.slotMinutes ?? PICKUP.slotMinutes;
  if (start % step || start < openHour * 60 || start + step > closeHour * 60) return null;
  const isToday = m[1] === date;
  const isTomorrow = m[1] === addDay(date);
  if (!isToday && !isTomorrow) return null;
  if (isToday && start + step < minutes) return null;
  return `${isToday ? "Bugun" : "Ertaga"}, ${hm(start)}–${hm(start + step)}`;
};
