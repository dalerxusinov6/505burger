"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BANNERS } from "@/lib/banners";
import { getWebApp } from "@/lib/telegramClient";

// inside the Mini App the user is already in the bot: show the menu instead of reopening the chat
const openBotLink = (e: React.MouseEvent) => {
  if (!getWebApp()) return;
  e.preventDefault();
  document.getElementById("cat-burger")?.scrollIntoView({ behavior: "smooth" });
};

const INTERVAL = 5500;

export default function Hero() {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const paused = useRef(false);

  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    const n = (i + BANNERS.length) % BANNERS.length;
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    const id = setInterval(() => {
      const el = track.current;
      if (paused.current || document.hidden || !el) return;
      goTo(Math.round(el.scrollLeft / el.clientWidth) + 1);
    }, INTERVAL);
    return () => clearInterval(id);
  }, []);

  const onScroll = () => {
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  const pause = () => (paused.current = true);
  const resume = () => (paused.current = false);

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      onMouseEnter={pause}
      onMouseLeave={resume}
      onTouchStart={pause}
      onTouchEnd={resume}
      onFocus={pause}
      onBlur={resume}
    >
      <div className="hero__track" ref={track} onScroll={onScroll}>
        {BANNERS.map((b, i) => (
          <Link
            key={b.image}
            href={b.href}
            {...(b.href.startsWith("https://t.me/") ? { target: "_blank", rel: "noreferrer", onClick: (e: React.MouseEvent) => openBotLink(e) } : {})}
            className={`slide ${i === index ? "is-active" : ""}`}
            aria-roledescription="slide"
            aria-label={`${i + 1} / ${BANNERS.length}: ${b.alt}`}
          >
            <Image src={b.image} alt={b.alt} fill sizes="(max-width: 1192px) 100vw, 1160px" priority={i === 0} />
          </Link>
        ))}
      </div>
      <div className="hero__dots" role="tablist" aria-label="Bannerlar">
        {BANNERS.map((b, i) => (
          <button
            key={b.image}
            role="tab"
            aria-selected={i === index}
            className={i === index ? "on" : ""}
            onClick={() => goTo(i)}
            aria-label={`${i + 1}-banner`}
          >
            <span key={i === index ? `on-${index}` : "off"} />
          </button>
        ))}
      </div>
    </section>
  );
}
