// Shared helpers for the QL activation functions. Secrets come only from Netlify environment variables.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';

export const env = k => (globalThis.Netlify && Netlify.env ? Netlify.env.get(k) : process.env[k]) || '';
export const store = () => getStore('ql-accounts');
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export const okRid = rid => typeof rid === 'string' && /^r[a-z0-9]{4,20}$/.test(rid);
export const nonce = () => randomBytes(18).toString('base64url');
export const sign = (secret, rid, exp, n) => createHmac('sha256', secret).update(`${rid}.${exp}.${n}`).digest('base64url');
export const sameSig = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export const clip = (v, n = 120) => String(v == null ? '' : v).slice(0, n);
