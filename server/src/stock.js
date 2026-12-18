import { config } from './config.js';
import { Ingredient, User } from './models.js';
import { mails } from './mail.js';

/**
 * Emails staff about ingredients at or below their threshold (`min`). Each item alerts once,
 * then stays quiet until it is restocked above the threshold. Run by node-cron (STOCK_CHECK_CRON).
 */
export async function checkLowStock() {
  await Ingredient.updateMany({ alertedAt: { $ne: null }, $expr: { $gt: ['$stock', '$min'] } }, { $unset: { alertedAt: 1 } }); // restocked: re-arm
  const low = await Ingredient.find({ alertedAt: null, $expr: { $lte: ['$stock', '$min'] } }).sort({ stock: 1 });
  if (!low.length) return [];
  const to = config.stockAlertTo.length ? config.stockAlertTo : (await User.find({ role: 'admin' }).select('email')).map(u => u.email);
  if (!to.length) { console.warn('[stock] low stock but no staff email to alert:', low.map(l => l.name).join(', ')); return []; }
  const items = low.map(l => ({ name: l.name, stock: +l.stock.toFixed(2), min: l.min, unit: l.unit }));
  const sent = await mails.lowStock(to, items);
  if (sent.ok) await Ingredient.updateMany({ _id: { $in: low.map(l => l._id) } }, { alertedAt: new Date() });
  console.log(`[stock] low-stock alert ${sent.ok ? 'sent' : 'FAILED'} to ${to.join(', ')}: ${items.map(i => i.name).join(', ')}`);
  return items;
}
