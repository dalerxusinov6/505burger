import type { SVGProps } from "react";
import type { CategoryId } from "@/lib/menu";

export {
  ArrowLeft,
  Banknote,
  Bike,
  Car,
  Check,
  CreditCard,
  Flame,
  Gift,
  LocateFixed,
  MapPin,
  Minus,
  Pencil,
  Phone,
  Plus,
  Send,
  ShoppingBag,
  Store,
  User,
  X,
  CircleAlert,
  Headset,
  MessageCircle,
  Clock,
  Footprints,
  RefreshCw,
  Power,
  Package,
  ClipboardList,
  ExternalLink,
} from "lucide-react";
import { Flame as FlameIcon, Hamburger } from "lucide-react";

type P = SVGProps<SVGSVGElement> & { size?: number };

const base = (size = 24) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const HotDog = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M3.5 13.5c0 3 3.6 5 8.5 5s8.5-2 8.5-5" />
    <path d="M4.2 12.6C2.5 11.4 3.6 9 5.6 9.6c2 .6 4 .9 6.4.9s4.4-.3 6.4-.9c2-.6 3.1 1.8 1.4 3-2 1.4-4.8 2-7.8 2s-5.8-.6-7.8-2Z" />
    <path d="M7 7.2c1.2-.9 2.3.9 3.5 0s2.3.9 3.5 0 2.3.9 3.5 0" />
  </svg>
);

export const Fries = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M5.5 10.5 7.4 21h9.2l1.9-10.5" />
    <path d="M5 10.5h14" />
    <path d="M8 10.5V5M11 10.5V3.5M14 10.5V4.5M16.6 10.5V6" />
  </svg>
);

export const Drink = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M6 8h12l-1.4 12.2a1 1 0 0 1-1 .8H8.4a1 1 0 0 1-1-.8L6 8Z" />
    <path d="M5 8h14" />
    <path d="M12 8l1.5-5H17" />
  </svg>
);

export const Sauce = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M4 11h16l-1.6 8.2a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8L4 11Z" />
    <path d="M7 11c0-2.5 2.2-4 5-4s5 1.5 5 4" />
    <path d="M12 7c0-1.4.8-2.4 2-3" />
  </svg>
);

export const CategoryIcon = ({ id, size = 18 }: { id: CategoryId; size?: number }) =>
  id === "promo" ? <FlameIcon size={size} /> : id === "burger" ? <Hamburger size={size} aria-hidden /> : id === "hotdog" ? <HotDog size={size} /> : id === "drink" ? <Drink size={size} /> : id === "sauce" ? <Sauce size={size} /> : <Fries size={size} />;
