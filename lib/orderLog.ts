import { redisCmd, storeEnabled } from "./store";
import type { OrderStatus } from "./orderStatus";

// Recent orders, kept for the admin panel (30 days, last 300).
export type OrderRecord = {
  no: number;
  createdAt: number;
  name: string;
  phone: string; // 998XXXXXXXXX
  recipient?: { name: string; phone: string };
  tgId?: number;
  username?: string;
  items: { title: string; qty: number; sum: number }[];
  total: number;
  discount: number;
  fee: number;
  grandTotal: number;
  method: "delivery" | "pickup";
  zone?: "free" | "yandex";
  distanceKm?: number;
  pickupTime?: string;
  street?: string;
  address?: string;
  lat?: number;
  lng?: number;
  comment?: string;
  payment: string;
  status: "new" | OrderStatus;
  statusBy?: string;
  trackingToken?: string;
  estimatedReadyAt?: number;
  scheduledPickupAt?: number;
  msg?: { chatId: string; messageId: number; threadId?: number };
};

const key = (no: number | string) => `order:${no}`;
const TTL = 60 * 60 * 24 * 30;

export const saveOrder = async (rec: OrderRecord) => {
  if (!storeEnabled) return;
  await redisCmd(["SET", key(rec.no), JSON.stringify(rec), "EX", TTL]);
  await redisCmd(["LPUSH", "order_ids", rec.no]);
  await redisCmd(["LTRIM", "order_ids", 0, 299]);
};

export const getOrder = async (no: number | string): Promise<OrderRecord | null> => {
  if (!storeEnabled) return null;
  const raw = await redisCmd<string | null>(["GET", key(no)]);
  return raw ? (JSON.parse(raw) as OrderRecord) : null;
};

export const updateOrder = async (no: number | string, patch: Partial<OrderRecord>, expectedStatus?: OrderRecord["status"]) => {
  const cur = await getOrder(no);
  if (!cur) return null;
  const next = { ...cur, ...patch };
  if (expectedStatus) {
    const updated = await redisCmd<number>(["EVAL", `
      local current = redis.call("GET", KEYS[1])
      if not current then return 0 end
      local order = cjson.decode(current)
      if order.status ~= ARGV[1] then return 0 end
      for field, value in pairs(cjson.decode(ARGV[2])) do order[field] = value end
      redis.call("SET", KEYS[1], cjson.encode(order), "EX", ARGV[3])
      return 1
    `, 1, key(no), expectedStatus, JSON.stringify(patch), TTL]);
    return updated ? next : null;
  }
  await redisCmd(["SET", key(no), JSON.stringify(next), "EX", TTL]);
  return next;
};

export const recentOrders = async (limit = 60): Promise<OrderRecord[]> => {
  if (!storeEnabled) return [];
  const ids = await redisCmd<string[]>(["LRANGE", "order_ids", 0, limit - 1]);
  if (!ids.length) return [];
  const raws = await redisCmd<(string | null)[]>(["MGET", ...ids.map(key)]);
  return raws.filter((r): r is string => Boolean(r)).map((r) => JSON.parse(r) as OrderRecord);
};

/** Counts stored orders (dry run) or deletes them all. */
export const clearOrders = async (dryRun: boolean): Promise<number> => {
  if (!storeEnabled) return 0;
  const ids = await redisCmd<string[]>(["LRANGE", "order_ids", 0, -1]);
  if (dryRun) return ids.length;
  if (ids.length) await redisCmd(["DEL", ...ids.map(key)]);
  await redisCmd(["DEL", "order_ids"]);
  return ids.length;
};
