import { Resend } from 'resend';
import { config } from './config.js';

// Provider order: Brevo (HTTPS API — works on hosts that block SMTP, sends to any address
// from a verified sender, no domain needed) → Resend → console.
const brevo = config.brevoKey && config.brevoSender ? { key: config.brevoKey, sender: config.brevoSender } : null;
const resend = !brevo && config.resendKey ? new Resend(config.resendKey) : null;
export const mailProvider = brevo ? 'Brevo' : resend ? 'Resend' : 'console';
if (config.brevoKey && !config.brevoSender) console.warn('[mail] BREVO_API_KEY is set but BREVO_SENDER_EMAIL is empty — Brevo is off.');
if (mailProvider === 'console') console.warn('[mail] no email provider set — emails are printed to the console instead of being sent.');

const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const layout = (title, body) => `<!doctype html><html><body style="margin:0;background:#f6efe4;font-family:Arial,Helvetica,sans-serif;color:#0d0b09">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:20px;overflow:hidden">
<tr><td style="background:#0d0b09;color:#fbf7f0;padding:22px 28px;font-size:20px;font-weight:bold">Casa Fornella <span style="color:#ff8a3d;font-size:11px;letter-spacing:4px">PIZZERIA</span></td></tr>
<tr><td style="padding:28px"><h1 style="font-size:22px;margin:0 0 12px">${esc(title)}</h1>${body}</td></tr>
<tr><td style="padding:16px 28px;background:#fbf7f0;color:#6b6259;font-size:12px">Casa Fornella Pizzeria · Tiruchirappalli, Tamil Nadu</td></tr>
</table></td></tr></table></body></html>`;

export async function sendMail({ to, subject, html, text }) {
  if (brevo) {
    try {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': brevo.key, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender: { name: 'Casa Fornella Pizzeria', email: brevo.sender }, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) { console.error('[mail] Brevo', r.status, (await r.text()).slice(0, 300)); return { ok: false }; }
      return { ok: true };
    } catch (e) { console.error('[mail] Brevo', e.message); return { ok: false }; }
  }
  if (!resend) { console.log(`[mail:console] to=${to} | ${subject}\n${text}\n`); return { ok: true, console: true }; }
  try {
    const { error } = await resend.emails.send({ from: config.mailFrom, to, subject, html, text });
    if (error) { console.error('[mail]', error.message || error); return { ok: false }; }
    return { ok: true };
  } catch (e) { console.error('[mail]', e.message); return { ok: false }; }
}

export const mails = {
  verify: (to, name, code) => sendMail({ to, subject: `${code} is your Casa Fornella code`,
    text: `Hi ${name}, your verification code is ${code}. It expires in 15 minutes.`,
    html: layout('Confirm your email', `<p>Hi ${esc(name)}, enter this code to verify your account:</p><p style="font-size:34px;font-weight:bold;letter-spacing:10px;margin:20px 0">${code}</p><p style="color:#6b6259">It expires in 15 minutes. If you didn't sign up, ignore this email.</p>`) }),
  reset: (to, name, link) => sendMail({ to, subject: 'Reset your Casa Fornella password',
    text: `Hi ${name}, reset your password here (valid for 1 hour): ${link}`,
    html: layout('Reset your password', `<p>Hi ${esc(name)}, use the button below to choose a new password. The link is valid for one hour and works once.</p><p style="margin:24px 0"><a href="${esc(link)}" style="background:#ff5a1f;color:#fff;padding:14px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Choose a new password</a></p><p style="color:#6b6259">If you didn't ask for this, you can ignore it — your password stays the same.</p>`) }),
  orderConfirmed: (to, o) => sendMail({ to, subject: `Order ${o.number} confirmed`,
    text: `Thanks ${o.customer}! Order ${o.number} is with the kitchen. Total ${inr(o.total)}.`,
    html: layout(`Order ${o.number} is with the kitchen`, `<table width="100%" style="font-size:14px">${o.items.map(i => `<tr><td>${i.qty} × ${esc(i.name)}</td><td align="right">${inr(i.price * i.qty)}</td></tr>`).join('')}
<tr><td style="padding-top:10px;border-top:1px solid #eee"><b>Total paid</b></td><td align="right" style="padding-top:10px;border-top:1px solid #eee"><b>${inr(o.total)}</b></td></tr></table>
<p style="color:#6b6259">Delivering to ${esc(o.address)}. Usually 30–40 minutes. You can cancel from the tracking page until the kitchen starts.</p>`) }),
  refund: (to, o) => sendMail({ to, subject: `Order ${o.number} cancelled — refund started`,
    text: `Order ${o.number} was cancelled. ${o.refundNote || ''}`,
    html: layout(`Order ${o.number} cancelled`, `<p>${esc(o.refundNote || 'No payment was taken.')}</p>`) }),
  lowStock: (to, items) => sendMail({ to, subject: `Low stock: ${items.map(i => i.name).join(', ')}`,
    text: `These ingredients are at or below their alert threshold:\n${items.map(i => `- ${i.name}: ${i.stock} ${i.unit} (alert below ${i.min} ${i.unit})`).join('\n')}\nRestock and update the Inventory page.`,
    html: layout('Low stock alert', `<p>These ingredients are at or below their alert threshold:</p><table width="100%" style="font-size:14px;border-collapse:collapse"><tr style="color:#6b6259;text-align:left"><th style="padding:6px 0">Ingredient</th><th>In stock</th><th>Alert below</th></tr>${items.map(i => `<tr><td style="padding:6px 0;border-top:1px solid #eee"><b>${esc(i.name)}</b></td><td style="border-top:1px solid #eee;color:#c2410c"><b>${i.stock} ${esc(i.unit)}</b></td><td style="border-top:1px solid #eee">${i.min} ${esc(i.unit)}</td></tr>`).join('')}</table><p style="color:#6b6259">You get one email per item until it is restocked above its threshold. Update stock on the Inventory page.</p>`) }),
  catering: (to, c) => sendMail({ to, subject: `Catering enquiry from ${c.name}`,
    text: `${c.name} <${c.email}> · ${c.guests} guests on ${c.date || 'TBC'}\n${c.notes || ''}`,
    html: layout('New catering enquiry', `<p><b>${esc(c.name)}</b> (${esc(c.email)})<br>${c.guests} guests on ${esc(c.date || 'TBC')}</p><p>${esc(c.notes || '')}</p>`) }),
};
