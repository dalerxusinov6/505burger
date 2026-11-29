import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Reverse geocoding (point → street address) via Yandex HTTP Geocoder. Key stays on the server.
type Feature = { GeoObject: { name?: string; metaDataProperty?: { GeocoderMetaData?: { text?: string; kind?: string } } } };

export async function GET(req: Request) {
  const key = process.env.YANDEX_GEOCODER_KEY;
  const p = new URL(req.url).searchParams;
  const lat = Number(p.get("lat"));
  const lng = Number(p.get("lng"));
  if (!key) return NextResponse.json({ ok: false, error: "not configured" }, { status: 503 });
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return NextResponse.json({ ok: false }, { status: 400 });

  const url = new URL("https://geocode-maps.yandex.ru/1.x/");
  url.search = new URLSearchParams({ apikey: key, format: "json", geocode: `${lng},${lat}`, results: "1", lang: "uz_UZ" }).toString();
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!res.ok) throw new Error(`geocoder ${res.status}`);
    const data = (await res.json()) as { response?: { GeoObjectCollection?: { featureMember?: Feature[] } } };
    const g = data.response?.GeoObjectCollection?.featureMember?.[0]?.GeoObject;
    const full = g?.metaDataProperty?.GeocoderMetaData?.text ?? "";
    // drop the country/city prefix — the courier knows it's Tashkent
    const address = full.replace(/^(O['ʻ‘]zbekiston|Узбекистан|Uzbekistan),\s*/i, "").replace(/^(Toshkent|Ташкент|Tashkent),\s*/i, "") || g?.name || "";
    return NextResponse.json({ ok: true, address }, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch (e) {
    console.warn("geocode failed", e);
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}
