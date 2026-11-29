"use client";

import { useEffect, useState } from "react";
import { CATEGORIES, PRODUCTS, type CategoryId } from "@/lib/menu";
import { CategoryIcon } from "./icons";
import ProductCard from "./ProductCard";

export default function Menu() {
  const [active, setActive] = useState<CategoryId>(CATEGORIES[0].id);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id.replace("cat-", "") as CategoryId);
      },
      { rootMargin: "-130px 0px -55% 0px" },
    );
    CATEGORIES.forEach((c) => {
      const el = document.getElementById(`cat-${c.id}`);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  const goTo = (id: CategoryId) => {
    const el = document.getElementById(`cat-${id}`);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 124, behavior: "smooth" });
  };

  return (
    <>
      <nav className="tabs" aria-label="Kategoriyalar">
        <div className="tabs__inner">
          {CATEGORIES.map((c) => (
            <button key={c.id} className={`tab ${active === c.id ? "tab--active" : ""}`} onClick={() => goTo(c.id)} aria-current={active === c.id}>
              <CategoryIcon id={c.id} />
              {c.title}
            </button>
          ))}
        </div>
      </nav>
      <main className="menu">
        {CATEGORIES.map((c) => {
          const items = PRODUCTS.filter((p) => p.category === c.id);
          return (
            <section key={c.id} id={`cat-${c.id}`} className="menu__section" aria-labelledby={`h-${c.id}`}>
              <h2 className="menu__title" id={`h-${c.id}`}>
                {c.title}
                <span className="menu__count">{items.length}</span>
              </h2>
              <div className="grid">
                {items.map((p) => (
                  <ProductCard key={p.id} p={p} />
                ))}
              </div>
            </section>
          );
        })}
      </main>
    </>
  );
}
