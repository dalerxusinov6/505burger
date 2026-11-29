export type Variant = { label: string; price: number };
export type CategoryId = "hotdog" | "burger" | "promo" | "snack" | "drink" | "sauce";
export type Product = {
  id: string;
  name: string;
  category: CategoryId;
  image: string;
  description: string;
  variants: Variant[];
  hit?: boolean;
};

export const CATEGORIES: { id: CategoryId; title: string; emoji: string }[] = [
  { id: "promo", title: "Aksiya 2+1", emoji: "🔥" },
  { id: "burger", title: "Burgerlar", emoji: "🍔" },
  { id: "hotdog", title: "Hot doglar", emoji: "🌭" },
  { id: "snack", title: "Gazaklar", emoji: "🍟" },
  { id: "drink", title: "Ichimliklar", emoji: "🥤" },
  { id: "sauce", title: "Souslar", emoji: "🥫" },
];

export const PRODUCTS: Product[] = [
  { id: "lavash", name: "Lavash", category: "promo", image: "/products/lavash-fon2.jpg", description: "Go'shtli lavash: fri, bodring va pomidor bilan. 2 ta oling — 3-chisi sovg'a!", variants: [{ label: "", price: 40000 }] },
  { id: "haggi", name: "Haggi", category: "promo", image: "/products/haggi-fon2.jpg", description: "Qarsildoq nonda donar go'sht, bodring va sous. 2 ta oling — 3-chisi sovg'a!", variants: [{ label: "", price: 40000 }] },
  { id: "doner", name: "Doner", category: "promo", image: "/products/doner-fon2.jpg", description: "Grilda qizartirilgan nonda donar go'sht va pomidor. 2 ta oling — 3-chisi sovg'a!", variants: [{ label: "", price: 40000 }] },

  { id: "burger-classic", name: "Classic", category: "burger", image: "/products/burger-classic.jpg", description: "Suvli kotlet, yangi salat bargi va maxsus sous", hit: true, variants: [{ label: "", price: 32000 }] },
  { id: "cheeseburger", name: "Cheeseburger", category: "burger", image: "/products/cheeseburger.jpg", description: "Kotlet, cheddar pishlog'i, bodring va salat", variants: [{ label: "", price: 36000 }] },
  { id: "double-classic", name: "Double Classic", category: "burger", image: "/products/double-classic.jpg", description: "Ikki qavat kotlet, pomidor, bodring va salat", variants: [{ label: "", price: 44000 }] },
  { id: "double-cheese", name: "Double Cheese", category: "burger", image: "/products/double-cheese.jpg", description: "Ikki kotlet, ikki qavat cheddar, pomidor", variants: [{ label: "", price: 48000 }] },
  { id: "chicken-burger", name: "Chicken Burger", category: "burger", image: "/products/chicken-burger.jpg", description: "Qarsildoq tovuq filesi, salat va mayonez sousi", variants: [{ label: "", price: 27000 }] },

  { id: "hotlet-mix", name: "Hotlet Mix", category: "hotdog", image: "/products/hotlet-mix.jpg", description: "Ikki kotlet, sosiska, salat va souslar", variants: [{ label: "L", price: 25000 }, { label: "XL", price: 40000 }] },
  { id: "hotlet", name: "Hotlet", category: "hotdog", image: "/products/hotlet.jpg", description: "Kotletli hot-dog, pomidor va salat bilan", variants: [{ label: "L", price: 25000 }, { label: "XL", price: 40000 }] },
  { id: "hotdog-classic", name: "Classic", category: "hotdog", image: "/products/hotdog-classic.jpg", description: "Koreyscha sabzi va sous bilan klassik hot-dog", variants: [{ label: "L", price: 13000 }, { label: "XL", price: 20000 }, { label: "XXL", price: 25000 }] },
  { id: "hotdog-goshtli", name: "Go'shtli", category: "hotdog", image: "/products/hotdog-goshtli.jpg", description: "Bo'lak go'sht, pishloq va piyoz bilan", variants: [{ label: "L", price: 18000 }, { label: "XL", price: 26000 }, { label: "XXL", price: 35000 }] },

  { id: "club-sandwich", name: "Club Sandwich", category: "snack", image: "/products/club-sandwich.jpg", description: "Uch qavatli sendvich, fri kartoshka bilan", variants: [{ label: "", price: 36000 }] },
  { id: "fri", name: "Fri kartoshka", category: "snack", image: "/products/fri.jpg", description: "Oltin rang, qarsildoq fri", variants: [{ label: "", price: 15000 }] },
  { id: "derevenski", name: "Derevenski", category: "snack", image: "/products/derevenski.jpg", description: "Ziravorli qishloqcha kartoshka", variants: [{ label: "", price: 17000 }] },
  { id: "shariki", name: "Shariki", category: "snack", image: "/products/shariki.jpg", description: "Kartoshkali pishloqli sharchalar", variants: [{ label: "", price: 18000 }] },
  { id: "naggets", name: "Naggets", category: "snack", image: "/products/naggets.jpg", description: "Tovuq naggetslari", variants: [{ label: "6 ta", price: 15000 }, { label: "8 ta", price: 21000 }] },
  { id: "strips", name: "Strips", category: "snack", image: "/products/strips.jpg", description: "Achchiq qarsildoq tovuq stripslari", variants: [{ label: "3 ta", price: 22000 }, { label: "5 ta", price: 32000 }] },

  { id: "coca-cola", name: "Coca-Cola", category: "drink", image: "/products/cola.jpg", description: "Muzdek klassik Coca-Cola", variants: [{ label: "0,5 L", price: 10000 }, { label: "1 L", price: 16000 }, { label: "1,5 L", price: 20000 }] },
  { id: "fanta", name: "Fanta", category: "drink", image: "/products/fanta-2025.jpg", description: "Apelsinli muzdek Fanta", variants: [{ label: "0,5 L", price: 10000 }, { label: "1 L", price: 16000 }, { label: "1,5 L", price: 20000 }] },
  { id: "fusetea", name: "FuseTea", category: "drink", image: "/products/fusetea.jpg", description: "Sovuq choy, shaftoli ta'mi bilan", variants: [{ label: "0,5 L", price: 10000 }, { label: "1 L", price: 16000 }, { label: "1,5 L", price: 20000 }] },
  { id: "chortoq", name: "Chortoq", category: "drink", image: "/products/chortoq-033.jpg", description: "Chortoq gazlangan mineral suvi", variants: [{ label: "0,33 L", price: 15000 }] },

  { id: "mayonez", name: "Mayonez", category: "sauce", image: "/products/mayonez.jpg", description: "Kichik idishda qaymoqsimon mayonez", variants: [{ label: "", price: 4000 }] },
  { id: "ketchup", name: "Ketchup", category: "sauce", image: "/products/ketchup.jpg", description: "Kichik idishda pomidorli ketchup", variants: [{ label: "", price: 4000 }] },
  { id: "sirli-sous", name: "Sirli sous", category: "sauce", image: "/products/sirli-sous.jpg", description: "Kichik idishda cheddar pishloqli sous", variants: [{ label: "", price: 4000 }] },
  { id: "sous-505", name: "505 maxsus sous", category: "sauce", image: "/products/sous-505.jpg", description: "Bizning firmaviy sousimiz, kichik idishda", variants: [{ label: "", price: 4000 }] },
];

export const findProduct = (id: string) => PRODUCTS.find((p) => p.id === id);

export const formatSum = (n: number) =>
  n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + "\u00a0so'm";

export const itemTitle = (p: Product, variantIndex: number) => {
  const v = p.variants[variantIndex];
  const name = displayName(p);
  return v?.label ? `${name} (${v.label})` : name;
};

export const displayName = (p: Product) =>
  p.category === "hotdog" && p.name === "Classic" ? "Hot-dog Classic" : p.category === "burger" && p.name === "Classic" ? "Classic burger" : p.name;

export const minPrice = (p: Product) => Math.min(...p.variants.map((v) => v.price));
