// Called by the sign-up page after a customer subscribes. Saves the account as waiting for payment,
// makes a one-time Activate link and emails it to the owner through EmailJS (server side).
// Without QL_ACTIVATE_SECRET it does nothing and the site works as before.
import { env, store, json, okRid, nonce, sign, clip } from '../lib/ql-shared.mjs';

const DAYS = 14;

export default async req => {
  if (req.method !== 'POST') return json({ ok: false }, 405);
  const secret = env('QL_ACTIVATE_SECRET');
  if (!secret) return json({ ok: false, reason: 'not-set-up' }, 503);
  let d; try { d = await req.json(); } catch (e) { return json({ ok: false }, 400); }
  if (!okRid(d.rid) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(d.email || ''))) return json({ ok: false }, 400);
  const s = store(), old = await s.get(d.rid, { type: 'json' });
  if (old && old.status === 'active') return json({ ok: true, ownerMailed: false, status: 'active' });
  const exp = Date.now() + DAYS * 864e5, n = nonce();
  const rec = { rid: d.rid, status: 'pending', nonce: n, exp, created: Date.now(), name: clip(d.name), email: clip(d.email), restaurant: clip(d.restaurant), phone: clip(d.phone, 40), plan: d.plan === 'yearly' ? 'yearly' : 'monthly', country: d.country === 'LB' ? 'LB' : 'QA' };
  await s.setJSON(d.rid, rec);
  const link = `${new URL(req.url).origin}/.netlify/functions/ql-activate?rid=${encodeURIComponent(d.rid)}&exp=${exp}&n=${encodeURIComponent(n)}&sig=${sign(secret, d.rid, exp, n)}`;
  const svc = env('EMAILJS_SERVICE_ID'), tpl = env('EMAILJS_OWNER_TEMPLATE'), pub = env('EMAILJS_PUBLIC_KEY'), priv = env('EMAILJS_PRIVATE_KEY');
  if (!svc || !tpl || !pub || !priv) return json({ ok: true, ownerMailed: false });
  const params = { customer_name: rec.name, customer_email: rec.email, restaurant_name: rec.restaurant, phone: rec.phone || '-', plan: rec.plan === 'yearly' ? 'Yearly subscription: $490/year' : 'Monthly subscription: $49/month', country: rec.country === 'LB' ? 'Lebanon' : 'Qatar', signup_time: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Qatar' }) + ' (Doha time)', activate_link: link };
  try {
    const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ service_id: svc, template_id: tpl, user_id: pub, accessToken: priv, template_params: params }) });
    return json({ ok: true, ownerMailed: r.ok });
  } catch (e) { return json({ ok: true, ownerMailed: false }); }
};
