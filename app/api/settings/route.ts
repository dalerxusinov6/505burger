import { NextResponse } from "next/server";
import { getSettings } from "@/lib/settingsServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public: stop-list, hours and pause state for the shop UI
export async function GET() {
  return NextResponse.json({ ok: true, settings: await getSettings() }, { headers: { "Cache-Control": "no-store" } });
}
