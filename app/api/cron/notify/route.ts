import { NextResponse } from "next/server";
import { campaignFor, isSlot } from "@/lib/campaigns";
import { sendCampaign } from "@/lib/notify";
import { getSettings } from "@/lib/settingsServer";
import { hasOrderedBefore, listSubscribers, removeSubscriber } from "@/lib/store";
import { botEnabled, siteUrl, TelegramError } from "@/lib/telegram";

export const runtime = "nodejs";
export const maxDuration = 300;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Vercel Cron: /api/cron/notify?slot=lunch|snack|dinner
export async function GET(req: Request) {
  if (process.env.CRON_SECRET && req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const slot = new URL(req.url).searchParams.get("slot");
  if (!isSlot(slot)) return NextResponse.json({ ok: false, error: "bad slot" }, { status: 400 });
  if (!botEnabled()) return NextResponse.json({ ok: false, error: "bot not configured" }, { status: 503 });

  const settings = await getSettings();
  if (!settings.acceptingOrders) return NextResponse.json({ ok: true, skipped: "orders paused" });

  const campaign = campaignFor(slot);
  const base = siteUrl(req);
  const subs = await listSubscribers();
  let sent = 0;
  let removed = 0;
  for (const chatId of subs) {
    try {
      const firstOrder = !(await hasOrderedBefore(chatId).catch(() => true));
      await sendCampaign(chatId, campaign, base, firstOrder);
      sent++;
    } catch (e) {
      if (e instanceof TelegramError && e.code === 403) {
        await removeSubscriber(chatId).catch(() => {});
        removed++;
      }
    }
    await sleep(40); // stay under Telegram's ~30 msg/s limit
  }
  return NextResponse.json({ ok: true, slot, image: campaign.image, total: subs.length, sent, removed });
}
