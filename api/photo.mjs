// Customer photos attached to website enquiries.
// POST: a compressed JPEG from the enquiry form. Stored privately, returns a link for the enquiry email.
// GET ?k=<key>: shows the photo to whoever has the link (keys are random and unguessable).
import { get, put } from '@vercel/blob';
import crypto from 'node:crypto';

const MAX = 4 * 1024 * 1024;
const OK_HOSTS = ['www.repairhvacs.com.au', 'repairhvacs.com.au', 'localhost'];
const KEY = /^[a-f0-9]{32}$/;

async function rawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > MAX) throw new Error('too big'); chunks.push(c); }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const k = String(req.query.k || '');
      if (!KEY.test(k)) return res.status(404).end();
      const r = await get(`enquiry-photos/${k}.jpg`, { access: 'private' });
      if (!r || r.statusCode !== 200) return res.status(404).end();
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'private, max-age=86400');
      res.setHeader('X-Robots-Tag', 'noindex');
      return res.status(200).send(Buffer.from(await new Response(r.stream).arrayBuffer()));
    }
    if (req.method !== 'POST') return res.status(405).end();
    let host = '';
    try { host = new URL(req.headers.origin || req.headers.referer || '').hostname; } catch (e) {}
    if (!OK_HOSTS.includes(host) && !host.endsWith('.vercel.app')) return res.status(403).end();
    const buf = await rawBody(req);
    if (buf.length < 100 || buf.length > MAX || buf[0] !== 0xff || buf[1] !== 0xd8) return res.status(400).json({ error: 'JPEG only' });
    const k = crypto.randomBytes(16).toString('hex');
    await put(`enquiry-photos/${k}.jpg`, buf, { access: 'private', contentType: 'image/jpeg', addRandomSuffix: false });
    return res.status(200).json({ url: `https://www.repairhvacs.com.au/api/photo?k=${k}` });
  } catch (e) {
    return res.status(500).json({ error: 'Upload failed' });
  }
}
