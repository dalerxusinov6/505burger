import Image from "next/image";
import { FREE_RADIUS_KM, MAX_RADIUS_KM, STORE } from "@/lib/delivery";
import { CONTACT, phonePretty } from "@/lib/contact";
import { Bike, Car, MapPin, Phone, Send } from "./icons";

export default function Footer() {
  const bot = process.env.NEXT_PUBLIC_BOT_USERNAME;
  return (
    <footer className="foot">
      <Image src="/logo.png" alt="505 Burger" width={136} height={80} className="foot__logo" />
      <ul className="foot__list">
        <li>
          <MapPin size={18} /> {STORE.address}
        </li>
        <li>
          <Bike size={18} /> {FREE_RADIUS_KM} km gacha yetkazib berish bepul
        </li>
        <li>
          <Car size={18} /> {MAX_RADIUS_KM} km gacha Yandex orqali
        </li>
        {CONTACT.phone && (
          <li>
            <Phone size={18} />
            <a href={`tel:${CONTACT.phone.replace(/[^\d+]/g, "")}`}>{phonePretty(CONTACT.phone)}</a>
          </li>
        )}
        {bot && (
          <li>
            <Send size={18} />
            <a href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">
              @{bot}
            </a>
          </li>
        )}
      </ul>
    </footer>
  );
}
