// Mirrors the rules in server/src/index.js — the server is authoritative at order time.
export const RULES = { pairOff: 100, firstPct: 0.1, firstCap: 150, freeOver: 799, fee: 39 };
export function quote(items, promo) {
  const sub = items.reduce((s, i) => s + i.price * i.qty, 0), qty = items.reduce((s, i) => s + i.qty, 0);
  const pair = qty >= 2 ? RULES.pairOff : 0;
  const code = promo === 'FIRST10' ? Math.min(RULES.firstCap, Math.round((sub - pair) * RULES.firstPct)) : 0;
  const after = sub - pair - code, fee = !sub || after >= RULES.freeOver ? 0 : RULES.fee;
  return { sub, pair, code, fee, total: after + fee, toFree: Math.max(0, RULES.freeOver - after), qty };
}
export const SPICE = ['Not spicy', 'Mild', 'Medium', 'Hot'];
export const ALLERGEN_LABEL = { gluten: 'Gluten', milk: 'Milk', nuts: 'Tree nuts', crustaceans: 'Shellfish' };
