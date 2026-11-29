"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CATEGORIES, PRODUCTS, displayName, findProduct, formatSum } from "@/lib/menu";
import { FREE_RADIUS_KM, MAX_RADIUS_KM } from "@/lib/delivery";
import { flyToCart } from "@/lib/flyToCart";
import { Banknote, Bike, CategoryIcon, Flame, ShoppingBag } from "./icons";
import { Stepper, useShop } from "./Shop";
import ProductCard from "./ProductCard";

export default function ProductDetail({ id }: { id: string }) {
  const p = findProduct(id)!;
  const { cart, change, openCart, isSoldOut } = useShop();
  const out = isSoldOut(p.id);
  const [variant, setVariant] = useState(0);
  const photo = useRef<HTMLDivElement>(null);
  const key = `${p.id}:${variant}`;
  const qty = cart[key] ?? 0;
  const category = CATEGORIES.find((c) => c.id === p.category)!;
  const related = PRODUCTS.filter((x) => x.category === p.category && x.id !== p.id);
  const name = displayName(p);

  const add = () => {
    flyToCart(photo.current);
    change(key, 1);
  };

  return (
    <main className="pd">
      <nav className="crumbs" aria-label="Yo'l">
        <Link href="/">Menyu</Link>
        <span aria-hidden>/</span>
        <Link href={`/#cat-${category.id}`}>{category.title}</Link>
      </nav>

      <div className="pd__grid">
        <div className="pd__img" ref={photo}>
          <Image src={p.image} alt={name} fill sizes="(max-width: 820px) 100vw, 560px" priority />
        </div>

        <div className="pd__info">
          <p className="pd__cat">
            <CategoryIcon id={category.id} /> {category.title}
          </p>
          <h1 className="pd__title">{name}</h1>
          <p className="pd__desc">{p.description}</p>

          {p.variants.length > 1 && (
            <fieldset className="pd__sizes">
              <legend>O&apos;lchamni tanlang</legend>
              {p.variants.map((v, i) => (
                <button key={v.label} type="button" className={`pd__size ${i === variant ? "on" : ""}`} onClick={() => setVariant(i)} aria-pressed={i === variant}>
                  <b>{v.label}</b>
                  <span>{formatSum(v.price)}</span>
                </button>
              ))}
            </fieldset>
          )}

          <div className="pd__buy">
            <span className="pd__price" key={variant}>
              {formatSum(p.variants[variant].price)}
            </span>
            {out ? (
              <button className="btn" disabled>
                Hozircha tugagan
              </button>
            ) : qty === 0 ? (
              <button className="btn" onClick={add}>
                <ShoppingBag size={20} /> Savatga qo&apos;shish
              </button>
            ) : (
              <div className="pd__incart">
                <Stepper qty={qty} onMinus={() => change(key, -1)} onPlus={add} big />
                <button className="btn btn--ghost" onClick={openCart}>
                  Savatni ochish
                </button>
              </div>
            )}
          </div>

          <ul className="pd__perks">
            <li>
              <Flame size={18} /> Buyurtmadan keyin pishiriladi
            </li>
            <li>
              <Bike size={18} /> {FREE_RADIUS_KM} km gacha bepul, {MAX_RADIUS_KM} km gacha Yandex orqali
            </li>
            <li>
              <Banknote size={18} /> Naqd yoki karta bilan kuryerga to&apos;lov
            </li>
          </ul>
        </div>
      </div>

      {related.length > 0 && (
        <section className="menu__section">
          <h2 className="menu__title">Yana {category.title.toLowerCase()}</h2>
          <div className="grid">
            {related.map((x) => (
              <ProductCard key={x.id} p={x} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
