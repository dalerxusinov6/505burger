// First order through the Telegram bot gets a discount on the food (not on delivery).
export const FIRST_ORDER_DISCOUNT = 0.1;
export const firstOrderDiscount = (foodTotal: number) => Math.round((foodTotal * FIRST_ORDER_DISCOUNT) / 100) * 100;
export const FIRST_ORDER_LABEL = `${Math.round(FIRST_ORDER_DISCOUNT * 100)}%`;

// "2+1" offer: for every two promo items the third one is free (mixing Lavash/Haggi/Doner counts too).
export const TWO_PLUS_ONE_IDS = ["lavash", "haggi", "doner"];
export const isTwoPlusOne = (id: string) => TWO_PLUS_ONE_IDS.includes(id);
export const twoPlusOneDiscount = (items: { id: string; price: number; qty: number }[]) =>
  items
    .filter((i) => isTwoPlusOne(i.id))
    .flatMap((i) => Array<number>(i.qty).fill(i.price))
    .sort((a, b) => b - a)
    .reduce((free, price, i) => (i % 3 === 2 ? free + price : free), 0);
