"use client";

// Flies a copy of the product photo into the cart button — feedback that the item landed in the cart.
export const flyToCart = (from: HTMLElement | null) => {
  const target = document.getElementById("cart-button");
  if (!from || !target) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return bump(target);

  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const size = Math.min(a.width, a.height, 140);
  const img = from.querySelector("img");
  const ghost = document.createElement("div");
  ghost.className = "fly-ghost";
  Object.assign(ghost.style, {
    left: `${a.left + a.width / 2 - size / 2}px`,
    top: `${a.top + a.height / 2 - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    backgroundImage: img ? `url("${img.currentSrc || img.src}")` : "",
  });
  document.body.appendChild(ghost);

  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = ghost.animate(
    [
      { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 60}px) scale(.55) rotate(-12deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(.12) rotate(-20deg)`, opacity: 0.4 },
    ],
    { duration: 620, easing: "cubic-bezier(.5,0,.3,1)" },
  );
  anim.onfinish = () => {
    ghost.remove();
    bump(target);
  };
};

const bump = (el: HTMLElement) => {
  el.classList.remove("bump");
  void el.offsetWidth; // restart the animation
  el.classList.add("bump");
};
