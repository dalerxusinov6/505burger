// First order through the Telegram bot gets a discount on the food (not on delivery).
export const FIRST_ORDER_DISCOUNT = 0.1;
export const firstOrderDiscount = (foodTotal: number) => Math.round((foodTotal * FIRST_ORDER_DISCOUNT) / 100) * 100;
export const FIRST_ORDER_LABEL = `${Math.round(FIRST_ORDER_DISCOUNT * 100)}%`;

export const LAVASH_ID = "lavash";
export const TWO_PLUS_ONE_IDS = [LAVASH_ID, "haggi", "doner"];
export const isTwoPlusOne = (id: string) => TWO_PLUS_ONE_IDS.includes(id);
export const lavashGiftLabel = (qty: number) => `+${qty} sovg'a`;

export const twoPlusOne = (items: { id: string; price: number; qty: number }[]) => {
  const lavashQty = items.reduce((qty, item) => qty + (item.id === LAVASH_ID ? item.qty : 0), 0);
  const lavashGiftQty = Math.floor(lavashQty / 2);
  let qualifyingLavash = lavashGiftQty * 2;

  // Lavash already used to earn an automatic gift cannot also earn a mixed discount.
  const discount = items
    .filter((i) => isTwoPlusOne(i.id))
    .flatMap(({ id, qty, price }) => {
      const used = id === LAVASH_ID ? Math.min(qty, qualifyingLavash) : 0;
      qualifyingLavash -= used;
      return Array<number>(qty - used).fill(price);
    })
    .sort((a, b) => b - a)
    .reduce((free, price, i) => (i % 3 === 2 ? free + price : free), 0);

  return { lavashGiftQty, discount };
};
