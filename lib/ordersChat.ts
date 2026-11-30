import { kvGet, kvSet } from "./store";
import { tg, TelegramError } from "./telegram";

// Orders group: topics ("forum") per delivery type + a log of finished orders.
export type TopicKind = "free" | "yandex" | "pickup" | "done";

export const TOPICS: Record<TopicKind, { name: string; color: number }> = {
  free: { name: "🛵 Bepul yetkazish", color: 0x8eee98 },
  yandex: { name: "🚕 Yandex orqali", color: 0xffd67e },
  pickup: { name: "🏃 Olib ketish", color: 0xcb86db },
  done: { name: "✅ Yakunlanganlar", color: 0x6fb9f0 },
};

const CHAT_KEY = "orders_chat_id";

export const ordersChatId = async (kind?: TopicKind): Promise<string | null> =>
  (kind === "pickup" && process.env.TELEGRAM_PICKUP_CHAT_ID) ||
  (await kvGet(CHAT_KEY).catch(() => null)) || process.env.TELEGRAM_ORDERS_CHAT_ID || null;

// When a basic group becomes a supergroup (e.g. topics turned on) Telegram gives it a new id.
const rememberMigration = async (e: unknown): Promise<string | null> => {
  if (e instanceof TelegramError && e.migrateTo) {
    await kvSet(CHAT_KEY, e.migrateTo).catch(() => {});
    return String(e.migrateTo);
  }
  return null;
};

const topicKey = (chatId: string, kind: TopicKind) => `topic:${chatId}:${kind}`;

/** Thread id for a topic; creates the topic when the group has topics on. undefined → no topics. */
export const topicId = async (chatId: string, kind: TopicKind): Promise<number | undefined> => {
  if (kind === "pickup" && chatId === process.env.TELEGRAM_PICKUP_CHAT_ID) {
    const configured = Number(process.env.TELEGRAM_PICKUP_TOPIC_ID);
    if (Number.isSafeInteger(configured) && configured > 0) return configured;
  }
  const saved = await kvGet(topicKey(chatId, kind)).catch(() => null);
  if (saved) return Number(saved) || undefined;
  try {
    const t = await tg<{ message_thread_id: number }>("createForumTopic", {
      chat_id: chatId,
      name: TOPICS[kind].name,
      icon_color: TOPICS[kind].color,
    });
    await kvSet(topicKey(chatId, kind), t.message_thread_id).catch(() => {});
    return t.message_thread_id;
  } catch (e) {
    // not a forum, or the bot can't manage topics → post to the main chat
    console.warn(`createForumTopic(${kind}) failed:`, e instanceof Error ? e.message : e);
    return undefined;
  }
};

export const ensureTopics = async (chatId: string) => {
  const out: Partial<Record<TopicKind, number | undefined>> = {};
  for (const kind of Object.keys(TOPICS) as TopicKind[]) out[kind] = await topicId(chatId, kind);
  return out;
};

/** Sends to the orders group (into the topic when available), following a group → supergroup migration once. */
export const sendToOrders = async <T>(
  method: string,
  payload: Record<string, unknown>,
  kind?: TopicKind,
): Promise<{ result: T; chatId: string; threadId?: number }> => {
  let chatId = await ordersChatId(kind);
  if (!chatId) throw new Error("orders chat not configured");
  for (let attempt = 0; attempt < 2; attempt++) {
    const threadId = kind ? await topicId(chatId, kind) : undefined;
    if (kind === "pickup" && !threadId) throw new Error("Pickup topic unavailable");
    try {
      const result = await tg<T>(method, { ...payload, chat_id: chatId, ...(threadId ? { message_thread_id: threadId } : {}) });
      return { result, chatId, threadId };
    } catch (e) {
      if (kind === "pickup" && process.env.TELEGRAM_PICKUP_CHAT_ID) throw e;
      const migrated = await rememberMigration(e);
      if (!migrated || attempt) throw e;
      chatId = migrated;
    }
  }
  throw new Error("unreachable");
};

export const messageLink = (chatId: string, messageId: number, threadId?: number) =>
  chatId.startsWith("-100") ? `https://t.me/c/${chatId.slice(4)}/${threadId ? `${threadId}/` : ""}${messageId}` : null;
