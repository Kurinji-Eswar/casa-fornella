// Pricing and delivery rules. The server is authoritative; client/src/pricing.js mirrors these for display.
export const SERVED_PINS = { '620018': 'Thillai Nagar', '620017': 'Tennur', '620003': 'Woraiyur', '620021': 'K.K. Nagar', '620001': 'Palakarai', '620002': 'Teppakulam', '620006': 'Srirangam', '620005': 'Tiruvanaikoil' };
export const RULES = { pairOff: 100, firstPct: 0.1, firstCap: 150, freeOver: 799, fee: 39 };

export function quote(lines, promo, isFirstOrder) {
  const sub = lines.reduce((s, l) => s + l.price * l.qty, 0), qty = lines.reduce((s, l) => s + l.qty, 0);
  const pair = qty >= 2 ? RULES.pairOff : 0;
  const code = promo === 'FIRST10' && isFirstOrder ? Math.min(RULES.firstCap, Math.round((sub - pair) * RULES.firstPct)) : 0;
  const after = sub - pair - code, fee = after >= RULES.freeOver || !sub ? 0 : RULES.fee;
  return { sub, pair, code, fee, total: after + fee };
}
