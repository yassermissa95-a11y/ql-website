// Read by the customer's payment page: tells whether their subscription has been activated.
import { env, store, json, okRid } from '../lib/ql-shared.mjs';

export default async req => {
  if (!env('QL_ACTIVATE_SECRET')) return json({ status: 'unknown' }, 503);
  const rid = new URL(req.url).searchParams.get('rid') || '';
  if (!okRid(rid)) return json({ status: 'unknown' }, 400);
  const rec = await store().get(rid, { type: 'json' });
  return json({ status: rec ? rec.status : 'unknown', activatedAt: rec && rec.activatedAt || null });
};
