import crypto from "node:crypto";

const token = () => process.env.TELEGRAM_BOT_TOKEN ?? "";

export const botEnabled = () => Boolean(process.env.TELEGRAM_BOT_TOKEN);

export class TelegramError extends Error {
  code: number;
  migrateTo?: number;
  constructor(code: number, description: string, migrateTo?: number) {
    super(description);
    this.code = code;
    this.migrateTo = migrateTo;
  }
}

export const tg = async <T = unknown>(method: string, payload: Record<string, unknown> = {}): Promise<T> => {
  const res = await fetch(`https://api.telegram.org/bot${token()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const data = (await res.json()) as {
    ok: boolean;
    result: T;
    error_code?: number;
    description?: string;
    parameters?: { migrate_to_chat_id?: number };
  };
  if (!data.ok) throw new TelegramError(data.error_code ?? res.status, data.description ?? "Telegram error", data.parameters?.migrate_to_chat_id);
  return data.result;
};

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export type TgUser = { id: number; first_name?: string; last_name?: string; username?: string };

// Verifies Telegram Mini App initData (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)
export const verifyInitData = (initData: string, maxAgeSec = 60 * 60 * 24): TgUser | null => {
  if (!initData || !token()) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(token()).digest();
  const expected = crypto.createHmac("sha256", secret).update(dataCheckString).digest("hex");
  if (expected.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(hash))) return null;
  const authDate = Number(params.get("auth_date"));
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return null;
  try {
    return JSON.parse(params.get("user") ?? "null") as TgUser | null;
  } catch {
    return null;
  }
};

export const siteUrl = (req?: Request) => {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (req) return new URL(req.url).origin;
  return "http://localhost:3000";
};

export const orderKeyboard = (url: string) => ({
  inline_keyboard: [[{ text: "🍔 Buyurtma berish", web_app: { url } }]],
});
