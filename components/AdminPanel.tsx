"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { CATEGORIES, PRODUCTS, displayName, formatSum, minPrice } from "@/lib/menu";
import { hoursLabel, type ShopSettings } from "@/lib/settings";
import type { OrderRecord } from "@/lib/orderLog";
import type { OrderStatus } from "@/lib/orderStatus";
import { getWebApp } from "@/lib/telegramClient";
import { phonePretty } from "@/lib/contact";
import {
  Bike,
  Car,
  ClipboardList,
  Clock,
  ExternalLink,
  Footprints,
  Gift,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Power,
  RefreshCw,
  Send,
} from "./icons";

type Tab = "orders" | "products" | "hours";
type State = { settings: ShopSettings; orders: OrderRecord[]; me: string };

const STATUS_TEXT: Record<OrderRecord["status"], string> = {
  new: "Yangi",
  accepted: "Tayyorlanmoqda",
  delivering: "Yo'lda",
  delivered: "Yetkazildi",
  cancelled: "Bekor qilindi",
};
const ACTIVE: OrderRecord["status"][] = ["new", "accepted", "delivering"];

const api = async <T,>(action: string, extra: Record<string, unknown> = {}): Promise<T> => {
  const res = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ initData: getWebApp()?.initData ?? "", action, ...extra }),
  });
  const data = await res.json();
  if (!data.ok) throw Object.assign(new Error(data.error || "Xatolik"), { status: res.status });
  return data as T;
};

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "hozir";
  if (m < 60) return `${m} daqiqa oldin`;
  const d = new Date(t + 5 * 3600_000);
  const hm = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return m < 24 * 60 ? `bugun ${hm}` : `${d.getUTCDate()}.${String(d.getUTCMonth() + 1).padStart(2, "0")} ${hm}`;
};

const isToday = (t: number) => new Date(t + 5 * 3600_000).toISOString().slice(0, 10) === new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);

const openLink = (url: string) => {
  const wa = getWebApp();
  if (wa && url.startsWith("https://t.me/") && wa.openTelegramLink) return wa.openTelegramLink(url);
  if (wa && url.startsWith("http") && wa.openLink) return wa.openLink(url);
  window.open(url, "_blank", "noopener");
};

export default function AdminPanel() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<"" | "no-telegram" | "forbidden" | string>("");
  const [tab, setTab] = useState<Tab>("orders");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(""), 2200);
  };

  const load = useCallback(async () => {
    if (!getWebApp()) return setError("no-telegram");
    try {
      setBusy(true);
      setState(await api<State>("state"));
      setError("");
    } catch (e) {
      setError((e as { status?: number }).status === 403 ? "forbidden" : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const wa = getWebApp();
    if (wa) {
      wa.ready();
      wa.expand();
      try {
        wa.setHeaderColor("#2A0907");
        wa.setBackgroundColor("#F4F2F2");
      } catch {}
      if (wa.isVersionAtLeast("7.7")) wa.disableVerticalSwipes?.();
    }
    load();
    const id = setInterval(() => !document.hidden && load(), 20000);
    return () => clearInterval(id);
  }, [load]);

  const saveSettings = async (patch: Partial<ShopSettings>, msg: string) => {
    if (!state) return;
    const prev = state.settings;
    setState({ ...state, settings: { ...prev, ...patch } });
    try {
      const { settings } = await api<{ settings: ShopSettings }>("settings", { patch });
      setState((s) => (s ? { ...s, settings } : s));
      flash(msg);
    } catch (e) {
      setState((s) => (s ? { ...s, settings: prev } : s));
      flash((e as Error).message);
    }
  };

  if (error === "no-telegram")
    return (
      <Gate title="Admin panel faqat Telegram ichida ochiladi" text="Botga /admin deb yozing va «Admin panelni ochish» tugmasini bosing." />
    );
  if (error === "forbidden") return <Gate title="Ruxsat yo'q" text="Bu sahifa faqat 505 Burger administratorlari uchun." />;
  if (!state) return <Gate title={error || "Yuklanmoqda…"} text={error ? "Qayta urinib ko'ring." : ""} />;

  const { settings, orders } = state;
  const today = orders.filter((o) => isToday(o.createdAt) && o.status !== "cancelled");
  const todaySum = today.reduce((s, o) => s + o.grandTotal, 0);
  const activeCount = orders.filter((o) => ACTIVE.includes(o.status)).length;

  return (
    <div className="adm">
      <header className="adm__top">
        <div>
          <h1>Admin panel</h1>
          <p>Salom, {state.me || "admin"}</p>
        </div>
        <button className="adm__icon" onClick={load} aria-label="Yangilash" disabled={busy}>
          <RefreshCw size={20} className={busy ? "spin" : ""} />
        </button>
      </header>

      <section className={`adm__power ${settings.acceptingOrders ? "is-on" : "is-off"}`}>
        <Power size={24} />
        <div>
          <b>{settings.acceptingOrders ? "Buyurtmalar qabul qilinmoqda" : "Buyurtma qabul qilish to'xtatilgan"}</b>
          <span>{settings.acceptingOrders ? `Ish vaqti: ${hoursLabel(settings)}` : "Mijozlar buyurtma bera olmaydi"}</span>
        </div>
        <Switch
          on={settings.acceptingOrders}
          label="Buyurtma qabul qilish"
          onChange={(v) => saveSettings({ acceptingOrders: v }, v ? "Buyurtmalar yoqildi" : "Buyurtmalar to'xtatildi")}
        />
      </section>

      <div className="adm__stats">
        <div>
          <b>{today.length}</b>
          <span>bugungi buyurtma</span>
        </div>
        <div>
          <b>{formatSum(todaySum)}</b>
          <span>bugungi tushum</span>
        </div>
        <div>
          <b>{activeCount}</b>
          <span>faol</span>
        </div>
      </div>

      <nav className="adm__tabs" role="tablist">
        {(
          [
            ["orders", "Buyurtmalar", ClipboardList],
            ["products", "Mahsulotlar", Package],
            ["hours", "Vaqt", Clock],
          ] as const
        ).map(([id, label, Icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
            <Icon size={18} /> {label}
          </button>
        ))}
      </nav>

      {tab === "orders" && <Orders orders={orders} onChanged={load} flash={flash} />}
      {tab === "products" && (
        <Products
          stopList={settings.stopList}
          onToggle={(id, available) => {
            const stopList = available ? settings.stopList.filter((x) => x !== id) : [...settings.stopList, id];
            const p = PRODUCTS.find((x) => x.id === id)!;
            saveSettings({ stopList }, `${displayName(p)}: ${available ? "bor" : "tugagan"}`);
          }}
        />
      )}
      {tab === "hours" && <Hours settings={settings} onSave={(patch) => saveSettings(patch, "Saqlandi")} />}

      {toast && <div className="adm__toast">{toast}</div>}
    </div>
  );
}

function Gate({ title, text }: { title: string; text: string }) {
  return (
    <div className="adm adm--gate">
      <h1>{title}</h1>
      {text && <p>{text}</p>}
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} className={`switch ${on ? "on" : ""}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

function Orders({ orders, onChanged, flash }: { orders: OrderRecord[]; onChanged: () => void; flash: (t: string) => void }) {
  const [filter, setFilter] = useState<"active" | "all">("active");
  const list = useMemo(() => (filter === "active" ? orders.filter((o) => ACTIVE.includes(o.status)) : orders), [orders, filter]);

  return (
    <section className="adm__section">
      <div className="seg adm__filter">
        <button className={filter === "active" ? "on" : ""} onClick={() => setFilter("active")}>
          Faol
        </button>
        <button className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>
          Hammasi
        </button>
      </div>
      {list.length === 0 && <p className="adm__empty">{filter === "active" ? "Hozir faol buyurtma yo'q." : "Buyurtmalar hali yo'q."}</p>}
      {list.map((o) => (
        <OrderCard key={o.no} o={o} onChanged={onChanged} flash={flash} />
      ))}
    </section>
  );
}

function OrderCard({ o, onChanged, flash }: { o: OrderRecord; onChanged: () => void; flash: (t: string) => void }) {
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const pickup = o.method === "pickup";
  const callee = o.recipient ?? { name: o.name, phone: o.phone };

  const setStatus = async (status: OrderStatus) => {
    setBusy(true);
    try {
      await api("status", { orderNo: o.no, status });
      flash(`#${o.no}: ${STATUS_TEXT[status]}`);
      onChanged();
    } catch (e) {
      flash((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    setBusy(true);
    try {
      await api("message", { orderNo: o.no, text });
      setText("");
      setWriting(false);
      flash("Xabar yuborildi");
    } catch (e) {
      flash((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const next: [OrderStatus, string][] =
    o.status === "new"
      ? [["accepted", "Qabul qilish"]]
      : o.status === "accepted"
        ? pickup
          ? [["delivering", "Olib ketishga tayyor"]]
          : [["delivering", "Yo'lga chiqdi"]]
        : o.status === "delivering"
          ? [["delivered", pickup ? "Topshirildi" : "Yetkazildi"]]
          : [];

  return (
    <article className={`ord ord--${o.status}`}>
      <header className="ord__head">
        <b className="ord__no">#{o.no}</b>
        <span className={`ord__status st--${o.status}`}>{pickup && o.status === "delivering" ? "Olib ketishga tayyor" : pickup && o.status === "delivered" ? "Topshirildi" : STATUS_TEXT[o.status]}</span>
        <span className="ord__time">{ago(o.createdAt)}</span>
      </header>

      <div className="ord__who">
        <b>{o.name}</b>
        <span>{phonePretty(`+${o.phone}`)}</span>
        {o.recipient && (
          <span className="ord__gift">
            <Gift size={14} /> Qabul qiluvchi: {o.recipient.name}, {phonePretty(`+${o.recipient.phone}`)}
          </span>
        )}
      </div>

      <div className="ord__how">
        {pickup ? (
          <>
            <Footprints size={16} /> Olib ketish: {o.pickupTime}
          </>
        ) : (
          <>
            {o.zone === "free" ? <Bike size={16} /> : <Car size={16} />}
            <span>
              {o.zone === "free" ? "Bepul yetkazish" : `Yandex, ${formatSum(o.fee)}`}
              {o.distanceKm !== undefined ? `, ${String(o.distanceKm).replace(".", ",")} km` : ""}
              {o.street ? <br /> : null}
              {o.street}
              {o.address ? <br /> : null}
              {o.address}
            </span>
          </>
        )}
      </div>

      <ul className="ord__items">
        {o.items.map((it, i) => (
          <li key={i}>
            <span>
              {it.title} × {it.qty}
            </span>
            <span>{formatSum(it.sum)}</span>
          </li>
        ))}
        {o.discount > 0 && (
          <li className="ord__disc">
            <span>Chegirma</span>
            <span>−{formatSum(o.discount)}</span>
          </li>
        )}
        <li className="ord__total">
          <span>Jami · {o.payment}</span>
          <span>{formatSum(o.grandTotal)}</span>
        </li>
      </ul>
      {o.comment && <p className="ord__comment">“{o.comment}”</p>}

      <div className="ord__contact">
        <a className="chip" href={`tel:+${callee.phone}`}>
          <Phone size={15} /> Qo&apos;ng&apos;iroq
        </a>
        {o.tgId && (
          <button type="button" className="chip" onClick={() => setWriting((w) => !w)}>
            <MessageCircle size={15} /> Bot orqali yozish
          </button>
        )}
        {o.username && (
          <button type="button" className="chip" onClick={() => openLink(`https://t.me/${o.username}`)}>
            <ExternalLink size={15} /> @{o.username}
          </button>
        )}
        {!pickup && typeof o.lat === "number" && (
          <button type="button" className="chip" onClick={() => openLink(`https://yandex.uz/maps/?pt=${o.lng},${o.lat}&z=17&l=map`)}>
            <MapPin size={15} /> Xarita
          </button>
        )}
      </div>

      {writing && (
        <div className="ord__write">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1000} placeholder="Masalan: Buyurtmangiz 10 daqiqada tayyor bo'ladi" />
          <button className="btn" onClick={send} disabled={busy || !text.trim()}>
            <Send size={18} /> Yuborish
          </button>
        </div>
      )}

      {(next.length > 0 || ACTIVE.includes(o.status)) && (
        <div className="ord__actions">
          {next.map(([st, label]) => (
            <button key={st} className="btn" onClick={() => setStatus(st)} disabled={busy}>
              {label}
            </button>
          ))}
          {ACTIVE.includes(o.status) && (
            <button className="btn btn--ghost" onClick={() => confirm(`#${o.no} buyurtmani bekor qilasizmi?`) && setStatus("cancelled")} disabled={busy}>
              Bekor qilish
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function Products({ stopList, onToggle }: { stopList: string[]; onToggle: (id: string, available: boolean) => void }) {
  return (
    <section className="adm__section">
      <p className="adm__hint">O&apos;chirilgan mahsulot saytda «Tugagan» bo&apos;lib ko&apos;rinadi va unga buyurtma berib bo&apos;lmaydi.</p>
      {CATEGORIES.map((c) => (
        <div key={c.id} className="prod-group">
          <h2>{c.title}</h2>
          {PRODUCTS.filter((p) => p.category === c.id).map((p) => {
            const available = !stopList.includes(p.id);
            return (
              <div key={p.id} className={`prod ${available ? "" : "prod--out"}`}>
                <div className="prod__img">
                  <Image src={p.image} alt="" fill sizes="56px" />
                </div>
                <div className="prod__info">
                  <b>{displayName(p)}</b>
                  <span>{available ? `${p.variants.length > 1 ? "dan " : ""}${formatSum(minPrice(p))}` : "Tugagan"}</span>
                </div>
                <Switch on={available} label={`${displayName(p)} mavjud`} onChange={(v) => onToggle(p.id, v)} />
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}

function Hours({ settings, onSave }: { settings: ShopSettings; onSave: (p: Partial<ShopSettings>) => void }) {
  const [open, setOpen] = useState(settings.openHour);
  const [close, setClose] = useState(settings.closeHour);
  const [prep, setPrep] = useState(settings.prepMinutes);
  const [pause, setPause] = useState(settings.pauseMessage);
  const hours = Array.from({ length: 25 }, (_, i) => i);
  const dirty = open !== settings.openHour || close !== settings.closeHour || prep !== settings.prepMinutes || pause !== settings.pauseMessage;
  const invalid = close <= open;

  return (
    <section className="adm__section">
      <div className="adm__card">
        <h2>Ish vaqti</h2>
        <p className="adm__hint">Shu vaqtdan tashqarida yetkazib berish yopiladi, olib ketish esa ertangi vaqtga o&apos;tadi.</p>
        <div className="hours">
          <label>
            <span>Ochilish</span>
            <select value={open} onChange={(e) => setOpen(Number(e.target.value))}>
              {hours.slice(0, 24).map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Yopilish</span>
            <select value={close} onChange={(e) => setClose(Number(e.target.value))}>
              {hours.slice(1).map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
        </div>
        {invalid && <p className="error">Yopilish vaqti ochilishdan keyin bo&apos;lishi kerak.</p>}
      </div>

      <div className="adm__card">
        <h2>Tayyorlash vaqti</h2>
        <p className="adm__hint">Olib ketishda eng erta vaqt shuncha daqiqadan keyin boshlanadi.</p>
        <div className="prep">
          <button type="button" onClick={() => setPrep((p) => Math.max(5, p - 5))} aria-label="5 daqiqa kamaytirish">
            −
          </button>
          <b>{prep} daqiqa</b>
          <button type="button" onClick={() => setPrep((p) => Math.min(120, p + 5))} aria-label="5 daqiqa ko'paytirish">
            +
          </button>
        </div>
      </div>

      <div className="adm__card">
        <h2>To&apos;xtatilganda chiqadigan xabar</h2>
        <textarea value={pause} onChange={(e) => setPause(e.target.value)} rows={3} maxLength={200} />
      </div>

      <button className="btn btn--block" disabled={!dirty || invalid} onClick={() => onSave({ openHour: open, closeHour: close, prepMinutes: prep, pauseMessage: pause })}>
        Saqlash
      </button>
    </section>
  );
}
