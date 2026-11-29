"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { displayName, formatSum, type Product } from "@/lib/menu";
import { flyToCart } from "@/lib/flyToCart";
import { isTwoPlusOne } from "@/lib/promo";
import { Flame, Plus } from "./icons";
import { Stepper, useShop } from "./Shop";

export default function ProductCard({ p }: { p: Product }) {
  const { cart, change, isSoldOut } = useShop();
  const out = isSoldOut(p.id);
  const [variant, setVariant] = useState(0);
  const photo = useRef<HTMLAnchorElement>(null);
  const key = `${p.id}:${variant}`;
  const qty = cart[key] ?? 0;
  const href = `/product/${p.id}`;
  const name = displayName(p);

  const add = () => {
    flyToCart(photo.current);
    change(key, 1);
  };

  return (
    <article className={`card ${out ? "card--out" : ""}`}>
      <Link href={href} className="card__img" ref={photo} aria-label={name}>
        <Image src={p.image} alt={name} fill sizes="(max-width: 560px) 50vw, (max-width: 1000px) 33vw, 280px" />
        {isTwoPlusOne(p.id) && <span className="card__promo"><Flame size={12} strokeWidth={2.6} aria-hidden /> 2+1</span>}
        {out && <span className="card__out">Tugagan</span>}
      </Link>
      <div className="card__body">
        <h3 className="card__name">
          <Link href={href}>{name}</Link>
        </h3>
        <p className="card__desc">{p.description}</p>
        {p.variants.length > 1 && (
          <div className="sizes" role="radiogroup" aria-label="O'lcham">
            {p.variants.map((v, i) => (
              <button key={v.label} role="radio" aria-checked={i === variant} className={`size ${i === variant ? "size--on" : ""}`} onClick={() => setVariant(i)}>
                {v.label}
              </button>
            ))}
          </div>
        )}
        <div className="card__foot">
          <span className="price">{formatSum(p.variants[variant].price)}</span>
          {out ? (
            <span className="card__outnote">Hozircha yo&apos;q</span>
          ) : qty === 0 ? (
            <button className="add" onClick={add} aria-label={`${name} — savatga qo'shish`}>
              <Plus size={20} strokeWidth={2.6} />
            </button>
          ) : (
            <Stepper qty={qty} onMinus={() => change(key, -1)} onPlus={add} />
          )}
        </div>
      </div>
    </article>
  );
}
