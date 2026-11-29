import { verifyInitData, type TgUser } from "./telegram";

// Telegram user ids allowed into /admin, comma separated in ADMIN_IDS.
export const adminIds = () =>
  (process.env.ADMIN_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export const isAdminId = (id: number | string) => adminIds().includes(String(id));

export const adminFromInitData = (initData: string): TgUser | null => {
  const user = verifyInitData(initData, 60 * 60 * 24 * 7);
  return user && isAdminId(user.id) ? user : null;
};
