// "Biz bilan bog'lanish" — shown on the site, in the Mini App and by the bot's /contact command.
export const CONTACT = {
  phone: "+998998494424",
  telegram: "burger505_25kv", // operator username, @ siz
  mapUrl: "https://yandex.uz/maps/org/505_burger/232496477058/",
  hours: "Har kuni 10:00 – 23:00", // lib/pickup.ts dagi openHour/closeHour bilan bir xil bo'lsin
};

export const phonePretty = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.length === 12 ? `+${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}` : p;
};
