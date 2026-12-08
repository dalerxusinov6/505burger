"use client";

import { useEffect, useRef, useState } from "react";
import { FREE_RADIUS_KM, MAX_RADIUS_KM, STORE } from "@/lib/delivery";

const STORE_POS: [number, number] = [STORE.lat, STORE.lng];

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    ymaps?: any;
  }
}

type Point = { lat: number; lng: number };
type Props = {
  value: Point | null;
  onChange: (p: Point) => void;
  onAddress?: (address: string) => void;
};

let loader: Promise<any> | null = null;
const loadYmaps = () => {
  if (window.ymaps) return new Promise((r) => window.ymaps.ready(() => r(window.ymaps)));
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const key = process.env.NEXT_PUBLIC_YANDEX_MAPS_KEY;
      const s = document.createElement("script");
      s.src = `https://api-maps.yandex.ru/2.1/?lang=ru_RU${key ? `&apikey=${key}` : ""}`;
      s.async = true;
      s.onload = () => window.ymaps.ready(() => resolve(window.ymaps));
      s.onerror = () => {
        loader = null;
        reject(new Error("Yandex Maps yuklanmadi"));
      };
      document.head.appendChild(s);
    });
  }
  return loader;
};

const PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="54" viewBox="0 0 44 54"><path d="M22 53C22 53 4 33 4 21a18 18 0 1 1 36 0c0 12-18 32-18 32Z" fill="#E3261F" stroke="#fff" stroke-width="3"/><circle cx="22" cy="21" r="7" fill="#fff"/></svg>`;

export default function YandexMap({ value, onChange, onAddress }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const mark = useRef<any>(null);
  const cbs = useRef({ onChange, onAddress });
  const valueRef = useRef(value);
  valueRef.current = value;
  cbs.current = { onChange, onAddress };
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadYmaps()
      .then((ymaps) => {
        if (cancelled || !el.current || map.current) return;
        const m = new ymaps.Map(el.current, { center: STORE_POS, zoom: 13, controls: ["zoomControl", "geolocationControl"] }, { suppressMapOpenBlock: true });
        const outer = new ymaps.Circle([STORE_POS, MAX_RADIUS_KM * 1000], { hintContent: `Yandex orqali — ${MAX_RADIUS_KM} km gacha` }, {
          fillColor: "#F0A23A1A",
          strokeColor: "#E3261F",
          strokeWidth: 2,
          strokeStyle: "dash",
          interactivityModel: "default#transparent",
        });
        const inner = new ymaps.Circle([STORE_POS, FREE_RADIUS_KM * 1000], { hintContent: `Bepul — ${FREE_RADIUS_KM} km gacha` }, {
          fillColor: "#2BB24C26",
          strokeColor: "#2BB24C",
          strokeWidth: 2,
          interactivityModel: "default#transparent",
        });
        const store = new ymaps.Placemark(STORE_POS, { hintContent: STORE.address }, {
          iconLayout: "default#image",
          iconImageHref: "/icon-burger.png",
          iconImageSize: [28, 28],
          iconImageOffset: [-14, -14],
          interactivityModel: "default#transparent",
        });
        m.geoObjects.add(outer).add(inner).add(store);
        m.setBounds(outer.geometry.getBounds(), { checkZoomRange: true, zoomMargin: 6 });

        const pick = (coords: [number, number]) => {
          cbs.current.onChange({ lat: coords[0], lng: coords[1] });
        };

        m.events.add("click", (e: any) => pick(e.get("coords")));

        const placemark = new ymaps.Placemark(STORE_POS, {}, {
          iconLayout: "default#image",
          iconImageHref: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(PIN_SVG),
          iconImageSize: [44, 54],
          iconImageOffset: [-22, -54],
          draggable: true,
          visible: false,
        });
        placemark.events.add("dragend", () => pick(placemark.geometry.getCoordinates()));
        m.geoObjects.add(placemark);

        map.current = m;
        mark.current = placemark;
        // a saved address may already be selected before the map finished loading
        const v = valueRef.current;
        if (v) {
          placemark.geometry.setCoordinates([v.lat, v.lng]);
          placemark.options.set("visible", true);
        }
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      map.current?.destroy();
      map.current = null;
      mark.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mark.current || !map.current) return;
    if (!value) return void mark.current.options.set("visible", false);
    const coords = [value.lat, value.lng];
    mark.current.geometry.setCoordinates(coords);
    mark.current.options.set("visible", true);
    const [[s, w], [n, e]] = map.current.getBounds();
    const inView = value.lat > s && value.lat < n && value.lng > w && value.lng < e;
    if (!inView) map.current.setCenter(coords, Math.max(map.current.getZoom(), 15), { duration: 300 });
  }, [value]);

  if (failed) return <div className="map map--loading">Xarita yuklanmadi. &quot;Joylashuvimni aniqlash&quot; tugmasidan foydalaning.</div>;
  return <div ref={el} className="map" />;
}
