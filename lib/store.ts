// Tiny Upstash Redis REST client (works with Vercel's Upstash integration env vars).
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const storeEnabled = Boolean(url && token);

const memory = { subs: new Set<string>(), counter: 0 };

const redis = async <T>(command: (string | number)[]): Promise<T> => {
  const res = await fetch(url!, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  const data = (await res.json()) as { result?: T; error?: string };
  if (!res.ok || data.error) throw new Error(`Redis: ${data.error ?? res.status}`);
  return data.result as T;
};

export const addSubscriber = async (chatId: number | string) => {
  if (!storeEnabled) return void memory.subs.add(String(chatId));
  await redis(["SADD", "subscribers", String(chatId)]);
};

export const removeSubscriber = async (chatId: number | string) => {
  if (!storeEnabled) return void memory.subs.delete(String(chatId));
  await redis(["SREM", "subscribers", String(chatId)]);
};

export const listSubscribers = async (): Promise<string[]> => {
  if (!storeEnabled) return [...memory.subs];
  return redis<string[]>(["SMEMBERS", "subscribers"]);
};

export const nextOrderNumber = async (): Promise<number> => {
  if (!storeEnabled) return Number(String(Date.now()).slice(-5)) + ++memory.counter;
  return redis<number>(["INCR", "order_counter"]);
};

export const resetOrderCounter = async (value = 0) => {
  if (!storeEnabled) return void (memory.counter = value);
  await redis(["SET", "order_counter", value]);
};

export type Profile = {
  name?: string;
  phone?: string; // 9 digits after +998
  address?: string;
  street?: string;
  lat?: number;
  lng?: number;
};

const profileKey = (id: number | string) => `profile:${id}`;

export const getProfile = async (id: number | string): Promise<Profile | null> => {
  if (!storeEnabled) return null;
  const raw = await redis<string | null>(["GET", profileKey(id)]);
  try {
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    return null;
  }
};

export const saveProfile = async (id: number | string, patch: Profile) => {
  if (!storeEnabled) return;
  const current = (await getProfile(id)) ?? {};
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined && v !== ""));
  await redis(["SET", profileKey(id), JSON.stringify({ ...current, ...clean })]);
};

export const cleanProfile = (p: Record<string, unknown>): Profile => {
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : undefined);
  const phoneDigits = typeof p.phone === "string" ? p.phone.replace(/\D/g, "") : "";
  const phone = phoneDigits.length === 12 && phoneDigits.startsWith("998") ? phoneDigits.slice(3) : phoneDigits.length === 9 ? phoneDigits : undefined;
  return { name: str(p.name, 60), phone, address: str(p.address, 200), street: str(p.street, 200), lat: num(p.lat), lng: num(p.lng) };
};

// small key/value helpers (orders chat id after group → supergroup migration, forum topic ids)
// without Redis (local dev) values live in this process's memory, so settings still work while testing
const memKv: Map<string, string> = ((globalThis as { __505kv?: Map<string, string> }).__505kv ??= new Map());
export const kvGet = async (key: string): Promise<string | null> =>
  storeEnabled ? redis<string | null>(["GET", key]) : memKv.get(key) ?? null;
export const kvSet = async (key: string, value: string | number) => {
  if (!storeEnabled) return void memKv.set(key, String(value));
  await redis(["SET", key, String(value)]);
};

// first-order discount: a Telegram user qualifies until their first order goes through
export const hasOrderedBefore = async (id: number | string): Promise<boolean> => {
  if (!storeEnabled) return true; // no storage → can't track, so no discount
  return Boolean(await kvGet(`ordered:${id}`));
};

/** Counts (dry run) or removes every first-order mark, so all bot users get the discount again. */
export const clearFirstOrderMarks = async (dryRun: boolean): Promise<number> => {
  if (!storeEnabled) return 0;
  const keys: string[] = [];
  let cursor = "0";
  do {
    const [next, batch] = await redis<[string, string[]]>(["SCAN", cursor, "MATCH", "ordered:*", "COUNT", 500]);
    keys.push(...batch);
    cursor = next;
  } while (cursor !== "0");
  if (!dryRun && keys.length) await redis(["DEL", ...keys]);
  return keys.length;
};
export const markOrdered = (id: number | string, orderNo: number) => kvSet(`ordered:${id}`, orderNo);

// raw command access for modules that need lists/MGET (order log)
export const redisCmd = <T>(command: (string | number)[]): Promise<T> => {
  if (!storeEnabled) return Promise.reject(new Error("store disabled"));
  return redis<T>(command);
};
