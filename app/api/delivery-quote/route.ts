import { NextResponse } from "next/server";
import { quoteDelivery } from "@/lib/yandexDelivery";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const lat = Number(p.get("lat"));
  const lng = Number(p.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return NextResponse.json({ ok: false }, { status: 400 });
  return NextResponse.json({ ok: true, quote: await quoteDelivery(lat, lng) });
}
