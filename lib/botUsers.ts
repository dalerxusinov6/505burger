import { hasOrderedBefore, listSubscribers, redisCmd, storeEnabled } from "./store";
import { escapeHtml, tg } from "./telegram";

// Everyone who pressed /start in the bot (kept even after /stop), for the admin /users command.
export type BotUser = { id: number; firstName?: string; lastName?: string; username?: string; lang?: string; startedAt?: number };

const key = (id: number | string) => `user:${id}`;

export const rememberUser = async (u: { id: number; first_name?: string; last_name?: string; username?: string; language_code?: string }) => {
  if (!storeEnabled) return;
  const prev = await redisCmd<string | null>(["GET", key(u.id)]);
  const old = prev ? (JSON.parse(prev) as BotUser) : null;
  const rec: BotUser = {
    id: u.id,
    firstName: u.first_name,
    lastName: u.last_name,
    username: u.username,
    lang: u.language_code,
    startedAt: old?.startedAt ?? Date.now(),
  };
  await redisCmd(["SET", key(u.id), JSON.stringify(rec)]);
  await redisCmd(["SADD", "users", u.id]);
};

const fmtDate = (t?: number) => {
  if (!t) return "";
  const d = new Date(t + 5 * 3600_000);
  return `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${d.getUTCFullYear()}`;
};

/** Builds the /users report as Telegram HTML messages (split under the 4096-char limit). */
export const usersReport = async (): Promise<string[]> => {
  if (!storeEnabled) return ["Ma'lumotlar bazasi ulanmagan."];
  const [known, subs] = await Promise.all([redisCmd<string[]>(["SMEMBERS", "users"]), listSubscribers()]);
  const subSet = new Set(subs);
  const ids = [...new Set([...known, ...subs])];
  if (!ids.length) return ["Hali hech kim botga /start bosmagan."];

  const raws = await redisCmd<(string | null)[]>(["MGET", ...ids.map(key)]);
  const users: BotUser[] = [];
  for (let i = 0; i < ids.length; i++) {
    let u = raws[i] ? (JSON.parse(raws[i]!) as BotUser) : null;
    if (!u) {
      // subscribed before names were stored: ask Telegram, then remember
      const chat = await tg<{ id: number; first_name?: string; last_name?: string; username?: string }>("getChat", { chat_id: ids[i] }).catch(() => null);
      u = { id: Number(ids[i]), firstName: chat?.first_name, lastName: chat?.last_name, username: chat?.username };
      if (chat) await redisCmd(["SET", key(ids[i]), JSON.stringify(u)]).catch(() => {});
      await redisCmd(["SADD", "users", ids[i]]).catch(() => {});
    }
    users.push(u);
  }
  users.sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0));
  const ordered = await Promise.all(users.map((u) => hasOrderedBefore(u.id).catch(() => false)));

  const header = `👥 <b>Botga /start bosganlar: ${users.length} ta</b>\n🔔 Bildirishnoma oladi: ${users.filter((u) => subSet.has(String(u.id))).length} ta\n🛍 Buyurtma bergan: ${ordered.filter(Boolean).length} ta\n`;
  const lines = users.map((u, i) => {
    const name = escapeHtml([u.firstName, u.lastName].filter(Boolean).join(" ") || "Ismsiz");
    const parts = [
      `${i + 1}. <a href="tg://user?id=${u.id}">${name}</a>`,
      u.username ? `@${escapeHtml(u.username)}` : `<code>${u.id}</code>`,
      fmtDate(u.startedAt),
      ordered[i] ? "🛍" : "",
      subSet.has(String(u.id)) ? "" : "🔕",
    ].filter(Boolean);
    return parts.join(" · ");
  });

  const pages: string[] = [];
  let cur = header + "\n";
  for (const l of lines) {
    if ((cur + l + "\n").length > 3800) {
      pages.push(cur);
      cur = "";
    }
    cur += l + "\n";
  }
  pages.push(cur + "\n<i>🛍 — buyurtma bergan, 🔕 — bildirishnomani o'chirgan</i>");
  return pages;
};
