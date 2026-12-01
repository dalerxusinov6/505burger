"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { findProduct, formatSum, itemTitle, type Product } from "@/lib/menu";
import { FREE_RADIUS_KM, MAX_RADIUS_KM, STORE, formatKm, localQuote, type DeliveryQuote } from "@/lib/delivery";
import { getWebApp } from "@/lib/telegramClient";
import { CONTACT, phonePretty } from "@/lib/contact";
import { isOpenNow, pickupSlots } from "@/lib/pickup";
import { DEFAULT_SETTINGS, hoursLabel, type ShopSettings } from "@/lib/settings";
import { FIRST_ORDER_LABEL, firstOrderDiscount, giftLabel, twoPlusOne } from "@/lib/promo";
import {
  ArrowLeft,
  Banknote,
  Bike,
  Car,
  Check,
  CircleAlert,
  Clock,
  ClipboardList,
  CreditCard,
  Headset,
  Footprints,
  MapPin,
  MessageCircle,
  Gift,
  LocateFixed,
  Minus,
  Pencil,
  Phone,
  Plus,
  Send,
  ShoppingBag,
  User,
  X,
} from "./icons";

const YandexMap = dynamic(() => import("./YandexMap"), {
  ssr: false,
  loading: () => <div className="map map--loading">Xarita yuklanmoqda…</div>,
});

export const BOT_USERNAME = process.env.NEXT_PUBLIC_BOT_USERNAME ?? "";

type Cart = Record<string, number>; // "productId:variantIndex" -> qty
type Sheet = "orders" | "none" | "cart" | "checkout" | "success" | "contact";
type Point = { lat: number; lng: number };
type PlacedOrder = { trackingToken?: string; orderNo: number; total: number; pickupTime?: string };

type Line = { key: string; p: Product; variant: number; qty: number; sum: number };
type GiftLine = Pick<Line, "p" | "qty">;

type ShopCtx = {
  cart: Cart;
  change: (key: string, delta: number) => void;
  openCart: () => void;
  openContact: () => void;
  inTelegram: boolean;
  settings: ShopSettings;
  isSoldOut: (productId: string) => boolean;
};

const Ctx = createContext<ShopCtx | null>(null);
export const useShop = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useShop outside <Shop>");
  return c;
};

const ORDERS_KEY = "505-orders";
type OrderRef = { no: number; token: string };
const readOrderRefs = (): OrderRef[] => {
  try {
    const refs = JSON.parse(localStorage.getItem(ORDERS_KEY) ?? "[]");
    return Array.isArray(refs) ? refs : [];
  } catch {
    return [];
  }
};

const CART_KEY = "505-cart";
const PROFILE_KEY = "505-profile";

const formatPhone = (digits: string) => {
  const d = digits.slice(0, 9);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");
};

type SavedProfile = { name?: string; phone?: string; address?: string; lat?: number; lng?: number };

const readLocalProfile = (): SavedProfile => {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "{}");
  } catch {
    return {};
  }
};

// Telegram users: keep the profile on the server so it survives app reinstalls and other devices
const saveProfile = (profile: SavedProfile) => {
  const wa = getWebApp();
  localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...readLocalProfile(), ...profile }));
  if (!wa) return;
  fetch("/api/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ initData: wa.initData, profile: { ...profile, phone: profile.phone ? `998${profile.phone}` : undefined } }),
  }).catch(() => {});
};

export const haptic = (kind: "light" | "success" | "error") => {
  const h = getWebApp()?.HapticFeedback;
  if (!h) return;
  if (kind === "light") h.impactOccurred("light");
  else h.notificationOccurred(kind);
};

export default function Shop({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart>({});
  const [sheet, setSheet] = useState<Sheet>("none");
  const [inTelegram, setInTelegram] = useState(false);
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SETTINGS);

  // stop-list, hours and pause state set in the admin panel
  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => d.ok && setSettings(d.settings))
      .catch(() => {});
  }, [sheet === "checkout"]);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    try {
      setCart(JSON.parse(localStorage.getItem(CART_KEY) ?? "{}"));
    } catch {}
    setLoaded(true);
    const wa = getWebApp();
    if (wa) {
      setInTelegram(true);
      document.documentElement.classList.add("tg");
      wa.ready();
      wa.expand();
      // only the X button closes the Mini App — swipe-down is disabled
      if (wa.isVersionAtLeast("7.7")) wa.disableVerticalSwipes?.();
      try {
        wa.setHeaderColor("#E3261F");
        wa.setBackgroundColor("#FFF8F1");
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, loaded]);

  // Telegram native back button: closes sheet, then goes back to the menu
  useEffect(() => {
    const bb = getWebApp()?.BackButton;
    if (!bb) return;
    const back = () => {
      if (sheet === "checkout") setSheet("cart");
      else if (sheet !== "none") setSheet("none");
      else router.push("/");
    };
    if (sheet === "none" && pathname === "/") bb.hide();
    else bb.show();
    bb.onClick(back);
    return () => bb.offClick(back);
  }, [sheet, pathname, router]);

  useEffect(() => {
    document.body.style.overflow = sheet === "none" ? "" : "hidden";
  }, [sheet]);

  const change = useCallback((key: string, delta: number) => {
    haptic("light");
    setCart((c) => {
      const qty = Math.max(0, Math.min(50, (c[key] ?? 0) + delta));
      const next = { ...c };
      if (qty === 0) delete next[key];
      else next[key] = qty;
      return next;
    });
  }, []);

  const lines = useMemo<Line[]>(
    () =>
      Object.entries(cart)
        .map(([key, qty]) => {
          const [id, v] = key.split(":");
          const p = findProduct(id);
          const variant = Number(v);
          if (!p || !p.variants[variant]) return null;
          return { key, p, variant, qty, sum: p.variants[variant].price * qty };
        })
        .filter((l): l is Line => l !== null),
    [cart],
  );
  const { gifts: earnedGifts, discount: promoOff } = twoPlusOne(
    lines
      .filter((l) => !settings.stopList.includes(l.p.id))
      .map((l) => ({ id: l.p.id, price: l.p.variants[l.variant].price, qty: l.qty })),
  );
  const gifts = earnedGifts.flatMap(({ id, qty }) => {
    const p = findProduct(id);
    return p ? [{ p, qty }] : [];
  });
  const count = [...lines, ...gifts].reduce((sum, line) => sum + line.qty, 0);
  const total = lines.reduce((s, l) => s + l.sum, 0) - promoOff;

  const ctx = useMemo(
    () => ({
      cart,
      change,
      openCart: () => setSheet("cart"),
      openContact: () => setSheet("contact"),
      inTelegram,
      settings,
      isSoldOut: (id: string) => settings.stopList.includes(id),
    }),
    [cart, change, inTelegram, settings],
  );

  // the admin panel has its own chrome
  if (pathname.startsWith("/admin")) return <Ctx.Provider value={ctx}>{children}</Ctx.Provider>;

  return (
    <Ctx.Provider value={ctx}>
      <header className="topbar">
        <div className="topbar__inner">
          <Link href="/" aria-label="Bosh sahifa">
            <Image src="/logo.png" alt="505 Burger" width={110} height={64} priority className="topbar__logo" />
          </Link>
          <div className="topbar__zone">
            <Bike size={16} /> {FREE_RADIUS_KM} km gacha bepul
          </div>
          <button className="cartbtn cartbtn--help" onClick={() => setSheet("contact")} aria-label="Biz bilan bog'lanish">
            <Headset size={22} />
          </button>
          <button className="cartbtn cartbtn--help" onClick={() => setSheet("orders")} aria-label="Buyurtmalarim">
            <ClipboardList size={22} />
          </button>
          <button id="cart-button" className="cartbtn" onClick={() => setSheet("cart")} aria-label={`Savat, ${count} ta mahsulot`}>
            <ShoppingBag size={22} />
            {count > 0 && (
              <span className="cartbtn__badge" key={count}>
                {count}
              </span>
            )}
          </button>
        </div>
      </header>

      {children}

      {count > 0 && sheet === "none" && (
        <button className="cartbar" onClick={() => setSheet("cart")}>
          <span className="cartbar__count" key={count}>
            {count}
          </span>
          <span>Savatni ko&apos;rish</span>
          <b>{formatSum(total)}</b>
        </button>
      )}

      {sheet !== "none" && (
        <div className="sheet-backdrop" onClick={() => sheet !== "success" && setSheet("none")}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            {sheet === "orders" && <OrdersView onClose={() => setSheet("none")} />}
            {sheet === "contact" && <ContactView onClose={() => setSheet("none")} />}
            {sheet === "cart" && (
              <CartView soldOutIds={settings.stopList} lines={lines} gifts={gifts} total={total} promoOff={promoOff} change={change} onClear={() => setCart({})} onClose={() => setSheet("none")} onNext={() => setSheet("checkout")} />
            )}
            {sheet === "checkout" && (
              <Checkout
                settings={settings}
                lines={lines}
                gifts={gifts}
                total={total}
                promoOff={promoOff}
                onBack={() => setSheet("cart")}
                onContact={() => setSheet("contact")}
                onDone={(o) => {
                  if (o.trackingToken) {
                    try {
                      localStorage.setItem(ORDERS_KEY, JSON.stringify([
                        { no: o.orderNo, token: o.trackingToken }, ...readOrderRefs(),
                      ].slice(0, 30)));
                    } catch {}
                  }
                  setOrder(o);
                  setCart({});
                  setSheet("success");
                  haptic("success");
                }}
              />
            )}
            {sheet === "success" && order && (
              <Success
                order={order}
                inTelegram={inTelegram}
                onContact={() => setSheet("contact")}
                onClose={() => {
                  setSheet("none");
                  if (inTelegram) getWebApp()?.close();
                  else router.push("/");
                }}
              />
            )}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function Stepper({ qty, onMinus, onPlus, big }: { qty: number; onMinus: () => void; onPlus: () => void; big?: boolean }) {
  const s = big ? 20 : 17;
  return (
    <div className={`stepper ${big ? "stepper--big" : ""}`}>
      <button type="button" onClick={onMinus} aria-label="Bittaga kamaytirish">
        <Minus size={s} strokeWidth={2.6} />
      </button>
      <span className="stepper__n" key={qty} aria-live="polite">
        {qty}
      </span>
      <button type="button" onClick={onPlus} aria-label="Bittaga ko'paytirish">
        <Plus size={s} strokeWidth={2.6} />
      </button>
    </div>
  );
}

function CartView({
  soldOutIds,
  lines,
  gifts,
  total,
  promoOff,
  change,
  onClear,
  onClose,
  onNext,
}: {
  lines: Line[];
  gifts: GiftLine[];
  total: number;
  promoOff: number;
  change: (k: string, d: number) => void;
  onClear: () => void;
  onClose: () => void;
  onNext: () => void;
  soldOutIds: string[];
}) {
  return (
    <>
      <div className="sheet__head">
        <h2>Savat</h2>
        <button className="x" onClick={onClose} aria-label="Yopish">
          <X size={20} />
        </button>
      </div>
      {lines.length === 0 ? (
        <div className="empty">
          <div className="empty__icon">
            <ShoppingBag size={34} />
          </div>
          <p>Savat bo&apos;sh. Menyudan biror narsa tanlang.</p>
          <button className="btn" onClick={onClose}>
            Menyuga qaytish
          </button>
        </div>
      ) : (
        <>
          <ul className="lines">
            {lines.map((l) => (
              <li key={l.key} className="line">
                <div className="line__img">
                  <Image src={l.p.image} alt="" fill sizes="64px" />
                </div>
                <div className="line__info">
                  <b>{itemTitle(l.p, l.variant)}</b>
                  {soldOutIds.includes(l.p.id) ? <span className="line__out">Tugagan</span> : <span>{formatSum(l.sum)}</span>}
                </div>
                <Stepper qty={l.qty} onMinus={() => change(l.key, -1)} onPlus={() => change(l.key, 1)} />
              </li>
            ))}
            {gifts.map((gift) => (
              <li key={gift.p.id} className="line">
                <div className="line__img">
                  <Image src={gift.p.image} alt="" fill sizes="64px" />
                </div>
                <div className="line__info">
                  <b>{gift.p.name}</b>
                  <span className="line__gift">{giftLabel(gift.qty)}</span>
                </div>
                <b>{formatSum(0)}</b>
              </li>
            ))}
          </ul>
          <div className="sheet__foot">
            {promoOff > 0 && (
              <div className="total total--promo">
                <span>🔥 2+1 aksiya (sovg&apos;a)</span>
                <b>−{formatSum(promoOff)}</b>
              </div>
            )}
            <div className="total">
              <span>Jami</span>
              <b>{formatSum(total)}</b>
            </div>
            <button className="btn btn--block" onClick={onNext}>
              Rasmiylashtirish
            </button>
            <button type="button" className="btn btn--ghost btn--block" onClick={onClear}>
              Savatni tozalash
            </button>
          </div>
        </>
      )}
    </>
  );
}

function Checkout({
  settings,
  lines,
  gifts,
  total,
  promoOff,
  onBack,
  onDone,
  onContact,
}: {
  lines: Line[];
  gifts: GiftLine[];
  total: number;
  promoOff: number;
  onBack: () => void;
  onDone: (o: PlacedOrder) => void;
  onContact: () => void;
  settings: ShopSettings;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [point, setPoint] = useState<Point | null>(null);
  const [street, setStreet] = useState("");
  const [address, setAddress] = useState("");
  const [comment, setComment] = useState("");
  const [payment, setPayment] = useState<"cash" | "card">("cash");
  const [method, setMethod] = useState<"delivery" | "pickup">("delivery");
  const slots = useMemo(() => pickupSlots(new Date(), settings), [settings]);
  const openNow = isOpenNow(new Date(), settings);
  const [slot, setSlot] = useState(() => (isOpenNow(new Date(), settings) ? "asap" : pickupSlots(new Date(), settings)[0]?.id ?? ""));
  useEffect(() => {
    if (slot === "asap" ? !openNow : slot && !slots.some((s) => s.id === slot)) setSlot(openNow ? "asap" : slots[0]?.id ?? "");
  }, [slots, openNow, slot]);
  const soldOut = lines.filter((l) => settings.stopList.includes(l.p.id));
  const [firstOrder, setFirstOrder] = useState(false);
  const pickup = method === "pickup";
  const [error, setError] = useState("");
  const [locating, setLocating] = useState(false);
  const [sending, setSending] = useState(false);
  const [canRequestContact, setCanRequestContact] = useState(false);
  const [editingMe, setEditingMe] = useState(true);
  const [deliveryForOther, setForOther] = useState(false);
  const forOther = !pickup && deliveryForOther;
  const [rName, setRName] = useState("");
  const [rPhone, setRPhone] = useState("");

  // saved profile: localStorage first, then the Telegram account's profile from the server
  useEffect(() => {
    const apply = (p: SavedProfile, overwrite: boolean) => {
      const set = <T,>(setter: React.Dispatch<React.SetStateAction<T>>, v: T | undefined) =>
        v !== undefined && v !== "" && setter((cur) => (overwrite || !cur ? v : cur));
      set(setName, p.name);
      set(setPhone, p.phone);
      set(setAddress, p.address);
      if (typeof p.lat === "number" && typeof p.lng === "number") {
        setPoint((cur) => (overwrite || !cur ? { lat: p.lat!, lng: p.lng! } : cur));
      }
      if (p.name && p.phone?.length === 9) setEditingMe(false);
    };
    try {
      apply(JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "{}"), true);
    } catch {}
    const wa = getWebApp();
    if (!wa) return;
    setCanRequestContact(Boolean(wa.requestContact && wa.isVersionAtLeast("6.9")));
    const u = wa.initDataUnsafe.user;
    setName((n) => n || [u?.first_name, u?.last_name].filter(Boolean).join(" "));
    fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ initData: wa.initData }) })
      .then((r) => r.json())
      .then((d) => {
        if (!d.ok) return;
        if (d.profile) apply(d.profile, true);
        setFirstOrder(Boolean(d.firstOrder));
      })
      .catch(() => {});
  }, []);

  const [quote, setQuote] = useState<DeliveryQuote | null>(null);

  // instant local quote, then ask the server (real Yandex price when configured)
  useEffect(() => {
    if (!point) return setQuote(null);
    const local = localQuote(point.lat, point.lng);
    setQuote(local);
    if (local.zone !== "yandex") return;
    const ctrl = new AbortController();
    fetch(`/api/delivery-quote?lat=${point.lat}&lng=${point.lng}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => d.ok && setQuote(d.quote))
      .catch(() => {});
    return () => ctrl.abort();
  }, [point]);

  // street name for the chosen point (map tap, drag, geolocation or saved address)
  useEffect(() => {
    if (!point) return;
    const ctrl = new AbortController();
    fetch(`/api/geocode?lat=${point.lat.toFixed(6)}&lng=${point.lng.toFixed(6)}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => d.ok && d.address && setStreet(d.address))
      .catch(() => {});
    return () => ctrl.abort();
  }, [point]);

  const pickPoint = useCallback((p: Point) => {
    setPoint(p);
    setStreet("");
  }, []);

  const locate = () => {
    if (!navigator.geolocation) return setError("Qurilmangiz joylashuvni aniqlay olmaydi. Xaritadan belgilang.");
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        pickPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setError("Joylashuvga ruxsat berilmadi. Xaritada nuqtani bosib belgilang.");
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const requestContact = () => {
    const wa = getWebApp();
    wa?.requestContact?.((ok, res) => {
      const raw = res?.responseUnsafe?.contact?.phone_number?.replace(/\D/g, "") ?? "";
      if (!ok || !raw) return;
      const digits = raw.startsWith("998") ? raw.slice(3, 12) : raw.slice(-9);
      setPhone(digits);
      saveProfile({ name, phone: digits });
    });
  };

  // the recipient lives elsewhere: start from an empty map; switching back restores the saved address
  const switchWho = (other: boolean) => {
    if (other === forOther) return;
    setForOther(other);
    setStreet("");
    const saved = readLocalProfile();
    if (other) {
      setPoint(null);
      setAddress("");
    } else {
      setPoint(typeof saved.lat === "number" && typeof saved.lng === "number" ? { lat: saved.lat, lng: saved.lng } : null);
      setAddress(saved.address ?? "");
    }
  };

  const discount = firstOrder ? firstOrderDiscount(total) : 0;
  const yandexFee = !pickup && quote?.zone === "yandex" ? quote.fee : 0;
  const approx = yandexFee > 0 && quote?.source === "estimate";
  const grand = total - discount + yandexFee;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) return setError("Ismingizni kiriting");
    if (phone.length !== 9) return setError("Telefon raqamni to'liq kiriting");
    if (forOther && rName.trim().length < 2) return setError("Qabul qiluvchining ismini kiriting");
    if (forOther && rPhone.length !== 9) return setError("Qabul qiluvchining telefon raqamini kiriting");
    if (!settings.acceptingOrders) return setError(settings.pauseMessage);
    if (soldOut.length) return setError(`${soldOut.map((l) => l.p.name).join(", ")} hozircha tugagan. Savatdan olib tashlang.`);
    if (!pickup && !openNow) return setError(`Yetkazib berish ${hoursLabel(settings)} ishlaydi. "Olib ketish" ni tanlang.`);
    if (pickup && !slot) return setError("Olib ketish vaqtini tanlang");
    if (!pickup && !point) return setError("Yetkazib berish manzilini xaritada belgilang");
    if (!pickup && (!quote || quote.zone === "out")) return setError(`Kechirasiz, hozircha do'kondan ${MAX_RADIUS_KM} km gacha yetkazib beramiz`);

    setSending(true);
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone: `998${phone}`,
          method,
          pickupSlot: pickup ? slot : undefined,
          lat: pickup ? undefined : point?.lat,
          lng: pickup ? undefined : point?.lng,
          street,
          address,
          comment,
          payment,
          recipient: forOther ? { name: rName, phone: `998${rPhone}` } : undefined,
          items: lines.map((l) => ({ id: l.p.id, variant: l.variant, qty: l.qty })),
          initData: getWebApp()?.initData ?? "",
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Xatolik yuz berdi");
      localStorage.setItem(
        PROFILE_KEY,
        JSON.stringify(forOther || pickup || !point ? { ...readLocalProfile(), name, phone } : { name, phone, address, lat: point.lat, lng: point.lng }),
      );
      onDone({ trackingToken: data.trackingToken, orderNo: data.orderNo, total: data.grandTotal ?? data.total, pickupTime: data.pickupTime || undefined });
    } catch (err) {
      haptic("error");
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi");
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="checkout">
      <div className="sheet__head">
        <button type="button" className="x" onClick={onBack} aria-label="Savatga qaytish">
          <ArrowLeft size={20} />
        </button>
        <h2>Buyurtma berish</h2>
        <span style={{ width: 36 }} />
      </div>

      <div className="checkout__body">
        {!settings.acceptingOrders && (
          <div className="dinfo dinfo--out" role="alert">
            <CircleAlert size={22} />
            <div>
              <b>Buyurtma qabul qilish to&apos;xtatilgan</b>
              <span>{settings.pauseMessage}</span>
            </div>
          </div>
        )}
        {soldOut.length > 0 && (
          <div className="dinfo dinfo--out" role="alert">
            <CircleAlert size={22} />
            <div>
              <b>Tugagan mahsulot bor</b>
              <span>{soldOut.map((l) => itemTitle(l.p, l.variant)).join(", ")} — savatdan olib tashlang.</span>
            </div>
          </div>
        )}
        {firstOrder && (
          <div className="promo" role="status">
            <Gift size={22} />
            <div>
              <b>Birinchi buyurtmangizga {FIRST_ORDER_LABEL} chegirma</b>
              <span>Chegirma taom summasidan avtomatik ayiriladi.</span>
            </div>
          </div>
        )}
        {!inTelegramApp() && BOT_USERNAME && (
          <a className="promo promo--link" href={`https://t.me/${BOT_USERNAME}?start=promo`} target="_blank" rel="noreferrer">
            <Gift size={22} />
            <div>
              <b>Telegram bot orqali birinchi buyurtmaga {FIRST_ORDER_LABEL} chegirma</b>
              <span>@{BOT_USERNAME} — botni ochib, menyudan buyurtma bering.</span>
            </div>
          </a>
        )}

        <div className="seg seg--method" role="tablist" aria-label="Qabul qilish usuli">
          <button type="button" role="tab" aria-selected={!pickup} className={!pickup ? "on" : ""} onClick={() => setMethod("delivery")}>
            <Bike size={18} /> Yetkazib berish
          </button>
          <button type="button" role="tab" aria-selected={pickup} className={pickup ? "on" : ""} onClick={() => setMethod("pickup")}>
            <Footprints size={18} /> Olib ketish
          </button>
        </div>

        {!pickup && (
          <div className="seg seg--who" role="tablist">
            <button type="button" className={!forOther ? "on" : ""} onClick={() => switchWho(false)}>
              <User size={18} /> O&apos;zimga
            </button>
            <button type="button" className={forOther ? "on" : ""} onClick={() => switchWho(true)}>
              <Gift size={18} /> Boshqa odamga
            </button>
          </div>
        )}

        {!editingMe ? (
          <div className="me">
            <div className="me__info">
              <span className="me__label">{forOther ? "Buyurtmachi (siz)" : "Ma'lumotlaringiz"}</span>
              <b>{name}</b>
              <span className="me__phone">
                <Phone size={14} /> +998 {formatPhone(phone)}
              </span>
            </div>
            <button type="button" className="chip" onClick={() => setEditingMe(true)}>
              <Pencil size={15} /> O&apos;zgartirish
            </button>
          </div>
        ) : (
          <>
            <label className="field">
              <span>{forOther ? "Sizning ismingiz" : "Ismingiz"}</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Masalan, Aziz" autoComplete="name" maxLength={60} />
            </label>
            <label className="field">
              <span>{forOther ? "Sizning telefoningiz" : "Telefon raqam"}</span>
              <div className="phone">
                <em>+998</em>
                <input
                  value={formatPhone(phone)}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 9))}
                  placeholder="90 123 45 67"
                  inputMode="tel"
                  autoComplete="tel-national"
                />
                {canRequestContact && phone.length !== 9 && (
                  <button type="button" className="chip" onClick={requestContact}>
                    <Send size={15} /> Telegramdan
                  </button>
                )}
              </div>
            </label>
          </>
        )}

        {forOther && (
          <div className="other">
            <p className="other__title">
              <Gift size={18} /> Kimga yetkazamiz?
            </p>
            <label className="field">
              <span>Qabul qiluvchining ismi</span>
              <input value={rName} onChange={(e) => setRName(e.target.value)} placeholder="Masalan, Dilnoza" maxLength={60} />
            </label>
            <label className="field">
              <span>Qabul qiluvchining telefoni</span>
              <div className="phone">
                <em>+998</em>
                <input
                  value={formatPhone(rPhone)}
                  onChange={(e) => setRPhone(e.target.value.replace(/\D/g, "").slice(0, 9))}
                  placeholder="90 123 45 67"
                  inputMode="tel"
                />
              </div>
            </label>
          </div>
        )}

        {pickup ? (
          <PickupPicker slots={slots} slot={slot} onSlot={setSlot} settings={settings} />
        ) : (
          <>
        {!openNow && (
          <div className="dinfo dinfo--out" role="status">
            <Clock size={22} />
            <div>
              <b>Yetkazib berish {hoursLabel(settings)} ishlaydi</b>
              <span>Hozir &quot;Olib ketish&quot; orqali keyingi vaqtga buyurtma berishingiz mumkin.</span>
            </div>
          </div>
        )}
        <div className="field">
          <span>{forOther ? "Qabul qiluvchining manzili" : "Yetkazib berish manzili"}</span>
          <p className="hint">
            Tugmani bosing yoki xaritada uyingizni belgilang. <b className="legend legend--free">Yashil</b> — {FREE_RADIUS_KM} km gacha bepul,{" "}
            <b className="legend legend--ya">qizil chiziq</b> — {MAX_RADIUS_KM} km gacha Yandex orqali.
          </p>
          <button type="button" className="locate" onClick={locate} disabled={locating}>
            <LocateFixed size={22} />
            {locating ? "Joylashuv aniqlanmoqda…" : "Joylashuvimni aniqlash"}
          </button>
          <YandexMap value={point} onChange={pickPoint} />
          {quote && <DeliveryInfo quote={quote} />}
          {street && (
            <p className="street">
              <MapPin size={16} /> {street}
            </p>
          )}
        </div>

        <label className="field">
          <span>Uy, xonadon, mo&apos;ljal</span>
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Masalan, 9-kvartal, 12-uy, 34-xonadon" maxLength={200} />
        </label>
          </>
        )}

        <label className="field">
          <span>Izoh (ixtiyoriy)</span>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Piyozsiz, achchiq sous bilan…" rows={2} maxLength={300} />
        </label>

        <div className="field">
          <span>To&apos;lov turi</span>
          <div className="seg">
            <button type="button" className={payment === "cash" ? "on" : ""} onClick={() => setPayment("cash")}>
              <Banknote size={18} /> Naqd
            </button>
            <button type="button" className={payment === "card" ? "on" : ""} onClick={() => setPayment("card")}>
              <CreditCard size={18} /> {pickup ? "Karta" : "Karta kuryerga"}
            </button>
          </div>
        </div>

        <div className="summary">
          {lines.map((l) => (
            <div key={l.key}>
              <span>
                {itemTitle(l.p, l.variant)} × {l.qty}
              </span>
              <span>{formatSum(l.sum)}</span>
            </div>
          ))}
          {gifts.map((gift) => (
            <div key={gift.p.id}>
              <span>{gift.p.name} ({giftLabel(gift.qty)})</span>
              <span>{formatSum(0)}</span>
            </div>
          ))}
          {promoOff > 0 && (
            <div className="summary__discount">
              <span>2+1 aksiya (sovg&apos;a)</span>
              <span>−{formatSum(promoOff)}</span>
            </div>
          )}
          {discount > 0 && (
            <div className="summary__discount">
              <span>Chegirma ({FIRST_ORDER_LABEL})</span>
              <span>−{formatSum(discount)}</span>
            </div>
          )}
          {pickup && (
            <div className="summary__delivery">
              <span>Olib ketish</span>
              <span>Bepul</span>
            </div>
          )}
          {!pickup && quote && quote.zone !== "out" && (
            <div className="summary__delivery">
              <span>Yetkazib berish{quote.zone === "yandex" ? " (Yandex)" : ""}</span>
              <span>{quote.zone === "free" ? "Bepul" : `${quote.source === "estimate" ? "~" : ""}${formatSum(quote.fee)}`}</span>
            </div>
          )}
        </div>
      </div>

      <div className="sheet__foot">
        {error && (
          <p className="error">
            {error}
            {hasContact() && (
              <>
                {" "}
                <button type="button" className="error__link" onClick={onContact}>
                  Biz bilan bog&apos;laning
                </button>
              </>
            )}
          </p>
        )}
        <button className="btn btn--block" disabled={sending || !settings.acceptingOrders}>
          {sending ? "Yuborilmoqda…" : `Buyurtma berish · ${approx ? "~" : ""}${formatSum(grand)}`}
        </button>
      </div>
    </form>
  );
}

function DeliveryInfo({ quote }: { quote: DeliveryQuote }) {
  const km = formatKm(quote.distanceKm);
  if (quote.zone === "out")
    return (
      <div className="dinfo dinfo--out" role="status">
        <CircleAlert size={22} />
        <div>
          <b>Bu manzil {km} uzoqlikda</b>
          <span>Hozircha do&apos;kondan {MAX_RADIUS_KM} km gacha yetkazib beramiz.</span>
        </div>
      </div>
    );
  if (quote.zone === "free")
    return (
      <div className="dinfo dinfo--free" role="status">
        <Bike size={22} />
        <div>
          <b>Yetkazib berish bepul</b>
          <span>{km} — o&apos;z kuryerimiz olib boradi.</span>
        </div>
      </div>
    );
  return (
    <div className="dinfo dinfo--ya" role="status">
      <Car size={22} />
      <div>
        <b>
          Yandex orqali: {quote.source === "estimate" ? "taxminan " : ""}
          {formatSum(quote.fee)}
        </b>
        <span>
          {km}. Narx buyurtmaga qo&apos;shiladi{quote.source === "estimate" ? ", aniq summani operator aytadi" : ""}.
          {quote.etaMin ? ` Taxminan ${Math.round(quote.etaMin / 60)} daqiqa.` : ""}
        </span>
      </div>
    </div>
  );
}

function Success({
  order,
  inTelegram,
  onClose,
  onContact,
}: {
  order: PlacedOrder;
  inTelegram: boolean;
  onClose: () => void;
  onContact: () => void;
}) {
  return (
    <div className="success">
      <div className="success__badge">
        <Check size={44} strokeWidth={3} />
      </div>
      <h2>Buyurtma yuborildi!</h2>
      <p className="success__no">#{order.orderNo}</p>
      <p>
        Jami: <b>{formatSum(order.total)}</b>
      </p>
      {order.pickupTime && (
        <div className="pickup-done">
          <Clock size={20} />
          <div>
            <b>Olib ketish: {order.pickupTime}</b>
            <span>{STORE.address}</span>
          </div>
        </div>
      )}
      <p className="hint">Operator tez orada qo&apos;ng&apos;iroq qilib, buyurtmani tasdiqlaydi.</p>
      {BOT_USERNAME && !inTelegram && (
        <a className="btn btn--outline btn--block" href={`https://t.me/${BOT_USERNAME}?start=site`} target="_blank" rel="noreferrer">
          Telegram botga obuna bo&apos;lish
        </a>
      )}
      <button className="btn btn--block" onClick={onClose}>
        {inTelegram ? "Yopish" : "Menyuga qaytish"}
      </button>
      {hasContact() && (
        <button type="button" className="textlink" onClick={onContact}>
          <Headset size={17} /> Savol bo&apos;lsa, biz bilan bog&apos;laning
        </button>
      )}
    </div>
  );
}

const hasContact = () => Boolean(CONTACT.phone || CONTACT.telegram);

// opens links the native way inside Telegram, normally on the web
const openExternal = (url: string) => {
  const wa = getWebApp();
  if (wa && url.startsWith("https://t.me/") && wa.openTelegramLink) return wa.openTelegramLink(url);
  if (wa && url.startsWith("http") && wa.openLink) return wa.openLink(url);
  window.open(url, "_blank", "noopener");
};

type TrackedOrder = Pick<import("@/lib/orderLog").OrderRecord, "no" | "status" | "grandTotal" | "method" | "estimatedReadyAt">;
const isActiveOrder = ({ status }: TrackedOrder) => status !== "delivered" && status !== "cancelled";

function OrdersView({ onClose }: { onClose: () => void }) {
  const [orders, setOrders] = useState<TrackedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const response = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ initData: getWebApp()?.initData, orders: readOrderRefs() }),
        });
        if (!response.ok) throw new Error("Order tracking unavailable");
        const result = await response.json();
        setOrders(result.orders);
        setError(false);
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          timeout = setTimeout(refresh, 10_000);
        }
      }
    }
    void refresh();
    const clock = setInterval(() => setNow(Date.now()), 1_000);
    return () => {
      controller.abort();
      clearTimeout(timeout);
      clearInterval(clock);
    };
  }, []);

  return (
    <>
      <div className="sheet__head">
        <h2>Buyurtmalarim</h2>
        <button className="x" onClick={onClose} aria-label="Yopish"><X size={20} /></button>
      </div>
      {loading && <p className="empty" role="status">Buyurtmalar yuklanmoqda…</p>}
      {error && <p className="empty" role="status">Holatni yangilab bo‘lmadi. Qayta tekshirilmoqda…</p>}
      {!loading && !error && orders.length === 0 && <p className="empty">Hozircha buyurtmalar yo‘q.</p>}
      {orders.length > 0 && (
        <ul className="lines">
          {[...orders].sort((a, b) => Number(isActiveOrder(b)) - Number(isActiveOrder(a))).map((order) => {
            const labels = {
              new: "Tasdiqlanishi kutilmoqda",
              accepted: "Tayyorlanmoqda",
              delivering: order.method === "pickup" ? "Olib ketishga tayyor" : "Yo‘lda",
              delivered: order.method === "pickup" ? "Topshirildi" : "Yetkazildi",
              cancelled: "Bekor qilindi",
            };
            const seconds = Math.max(0, Math.ceil(((order.estimatedReadyAt ?? now) - now) / 1_000));
            const countdown = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
            const hasCountdown = order.status === "accepted" && Boolean(order.estimatedReadyAt);
            return (
              <li className={`summary order-tracking${isActiveOrder(order) ? " order-tracking--active" : ""}`} key={order.no}>
                {hasCountdown && <time className="order-tracking__timer" dateTime={`PT${seconds}S`}>{countdown}</time>}
                <div>
                  <b>{labels[order.status]}</b>
                  {isActiveOrder(order) && <span className="order-tracking__badge">Faol</span>}
                </div>
                <div><b>#{order.no}</b><span>{formatSum(order.grandTotal)}</span></div>
                {hasCountdown && (
                  <small>{seconds > 0 ? "Taxminiy tayyorlanish vaqti" : "Taxminiy vaqt tugadi. Holat yangilanishi kutilmoqda."}</small>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function ContactView({ onClose }: { onClose: () => void }) {
  const tgUrl = CONTACT.telegram ? `https://t.me/${CONTACT.telegram.replace(/^@/, "")}` : "";
  return (
    <div className="contact">
      <div className="sheet__head">
        <h2>Biz bilan bog&apos;lanish</h2>
        <button className="x" onClick={onClose} aria-label="Yopish">
          <X size={20} />
        </button>
      </div>
      <div className="contact__body">
        <p className="hint">Buyurtma bilan muammo bo&apos;lsa yoki savolingiz bo&apos;lsa, qo&apos;ng&apos;iroq qiling yoki Telegram&apos;da yozing.</p>
        {CONTACT.phone && (
          <a className="contact__row contact__row--main" href={`tel:${CONTACT.phone.replace(/[^\d+]/g, "")}`}>
            <span className="contact__icon">
              <Phone size={22} />
            </span>
            <span>
              <b>Qo&apos;ng&apos;iroq qilish</b>
              <small>{phonePretty(CONTACT.phone)}</small>
            </span>
          </a>
        )}
        {tgUrl && (
          <button type="button" className="contact__row" onClick={() => openExternal(tgUrl)}>
            <span className="contact__icon">
              <MessageCircle size={22} />
            </span>
            <span>
              <b>Telegram&apos;da yozish</b>
              <small>@{CONTACT.telegram.replace(/^@/, "")}</small>
            </span>
          </button>
        )}
        <button type="button" className="contact__row" onClick={() => openExternal(CONTACT.mapUrl)}>
          <span className="contact__icon">
            <MapPin size={22} />
          </span>
          <span>
            <b>Do&apos;kon manzili</b>
            <small>Yandex xaritada ochish</small>
          </span>
        </button>
        {CONTACT.hours && (
          <p className="contact__hours">
            <Clock size={16} /> {CONTACT.hours}
          </p>
        )}
      </div>
    </div>
  );
}

const inTelegramApp = () => Boolean(getWebApp());

function PickupPicker({
  slots,
  slot,
  onSlot,
  settings,
}: {
  slots: ReturnType<typeof pickupSlots>;
  slot: string;
  onSlot: (id: string) => void;
  settings: ShopSettings;
}) {
  const open = isOpenNow(new Date(), settings);
  const day = slots[0]?.day ?? "Bugun";
  return (
    <div className="field">
      <span>Qachon olib ketasiz?</span>
      <button type="button" className="pickup-store" onClick={() => openExternal(CONTACT.mapUrl)}>
        <MapPin size={20} />
        <span>
          <b>{STORE.address}</b>
          <small>Yandex xaritada ochish</small>
        </span>
      </button>
      <div className="slots" role="radiogroup" aria-label="Olib ketish vaqti">
        {open && (
          <button type="button" role="radio" aria-checked={slot === "asap"} className={`slot slot--asap ${slot === "asap" ? "on" : ""}`} onClick={() => onSlot("asap")}>
            <b>Tayyor bo&apos;lishi bilan</b>
            <small>~{settings.prepMinutes} daqiqada</small>
          </button>
        )}
        {slots.map((s) => (
          <button type="button" role="radio" aria-checked={slot === s.id} key={s.id} className={`slot ${slot === s.id ? "on" : ""}`} onClick={() => onSlot(s.id)}>
            <b>{s.label}</b>
          </button>
        ))}
      </div>
      <p className="hint">
        <Clock size={14} /> {day === "Ertaga" ? "Bugun do'kon yopiq, ertangi vaqtni tanlang." : `Do'kon ${hoursLabel(settings)} ishlaydi.`}
      </p>
    </div>
  );
}
