// First order through the Telegram bot gets a discount on the food (not on delivery).
export const FIRST_ORDER_DISCOUNT = 0.1;
export const firstOrderDiscount = (foodTotal: number) => Math.round((foodTotal * FIRST_ORDER_DISCOUNT) / 100) * 100;
export const FIRST_ORDER_LABEL = `${Math.round(FIRST_ORDER_DISCOUNT * 100)}%`;

export const TWO_PLUS_ONE_IDS = ["lavash", "haggi", "doner"];
export const isTwoPlusOne = (id: string) => TWO_PLUS_ONE_IDS.includes(id);
export const giftLabel = (qty: number) => `+${qty} sovg'a`;

export const twoPlusOne = (items: { id: string; price: number; qty: number }[]) => {
  const promoItems = items.filter((item) => isTwoPlusOne(item.id));
  const remaining = new Map(TWO_PLUS_ONE_IDS.map((id) => [
    id, promoItems.reduce((qty, item) => qty + (item.id === id ? item.qty : 0), 0),
  ]));
  const gifts = [...remaining].flatMap(([id, qty]) => qty >= 2 ? [{ id, qty: Math.floor(qty / 2) }] : []);
  const reserved = new Map(gifts.map(({ id, qty }) => [id, qty * 2]));

  // Paid items used for an automatic gift do not also earn a mixed discount.
  const discount = promoItems
    .flatMap(({ id, qty, price }) => {
      const unusedReservation = reserved.get(id) ?? 0;
      const used = Math.min(qty, unusedReservation);
      reserved.set(id, unusedReservation - used);
      return Array<number>(qty - used).fill(price);
    })
    .sort((a, b) => b - a)
    .reduce((free, price, i) => (i % 3 === 2 ? free + price : free), 0);

  return { gifts, discount };
};
