import { NextResponse } from "next/server";
import { cleanProfile, getProfile, hasOrderedBefore, saveProfile } from "@/lib/store";
import { verifyInitData } from "@/lib/telegram";

export const runtime = "nodejs";

// POST { initData, profile? } → saves (if profile given) and returns the Telegram user's saved profile
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { initData?: string; profile?: Record<string, unknown> };
  const user = verifyInitData(body.initData ?? "");
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    if (body.profile) await saveProfile(user.id, cleanProfile(body.profile));
    const [profile, ordered] = await Promise.all([getProfile(user.id), hasOrderedBefore(user.id)]);
    return NextResponse.json({ ok: true, profile, firstOrder: !ordered });
  } catch (e) {
    console.error("profile error", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
