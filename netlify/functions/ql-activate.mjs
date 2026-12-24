// Opened from the Activate button in the owner's email. Checks the signed one-time link,
// marks the account active and shows a short page. The link works once and expires after 14 days.
import { env, store, okRid, sign, sameSig } from '../lib/ql-shared.mjs';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const page = (title, text, status = 200) => new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#14110e;color:#f3ece0;font:17px/1.6 system-ui,sans-serif;padding:24px}main{max-width:460px;text-align:center}h1{font-size:28px;margin:0 0 10px;color:#c79a4b}</style></head><body><main><h1>${esc(title)}</h1><p>${esc(text)}</p></main></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

export default async req => {
  const secret = env('QL_ACTIVATE_SECRET');
  if (!secret) return page('Not set up', 'Activation is not set up on this site yet.', 503);
  const q = new URL(req.url).searchParams, rid = q.get('rid') || '', exp = Number(q.get('exp')), n = q.get('n') || '', sig = q.get('sig') || '';
  if (!okRid(rid) || !exp || !n || !sameSig(sig, sign(secret, rid, exp, n))) return page('Link not valid', 'This activation link is not valid.', 400);
  const s = store(), rec = await s.get(rid, { type: 'json' });
  if (!rec) return page('Account not found', 'No subscription was found for this link.', 404);
  if (rec.status === 'active') return page('Already active', `${rec.restaurant} is already active.`);
  if (Date.now() > exp || rec.exp !== exp) return page('Link expired', 'This link has expired. Ask the customer to subscribe again to get a new link.', 410);
  if (rec.nonce !== n) return page('Link already used', 'This link was already used or replaced by a newer one.', 410);
  rec.status = 'active'; rec.activatedAt = Date.now(); rec.nonce = null;
  await s.setJSON(rid, rec);
  return page('Subscription activated', `${rec.restaurant} (${rec.email}) is now active. Their system opens the next time they open it.`);
};
