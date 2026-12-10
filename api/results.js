// Online saving for finished-game reports, keyed by a player's results code.
// Each code's reports live in one JSON file in Vercel Blob. The file name is a
// hash of the code, so a file can't be found without knowing its code.
const { put, list } = require('@vercel/blob');
const crypto = require('crypto');

const CODE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const MAX = 300;
const fileFor = code => `results/${crypto.createHash('sha256').update('dtd-results:' + code).digest('hex').slice(0, 40)}.json`;

async function load(path) {
  const { blobs } = await list({ prefix: path, limit: 5 });
  const b = blobs.find(x => x.pathname === path);
  const empty = { results: [], deleted: [] };
  if (!b) return empty;
  const r = await fetch(`${b.url}?v=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) return empty;
  const j = await r.json().catch(() => null);
  if (Array.isArray(j)) return { results: j, deleted: [] };
  return j && Array.isArray(j.results) ? { results: j.results, deleted: Array.isArray(j.deleted) ? j.deleted : [] } : empty;
}
async function store(path, data) {
  data.deleted = data.deleted.slice(-1000);
  await put(path, JSON.stringify(data), { access: 'public', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
}
const okReport = r => r && typeof r === 'object' && typeof r.id === 'string' && r.id.length < 40 && Array.isArray(r.players) && JSON.stringify(r).length < 150000;
const sortNew = arr => arr.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  let s = ''; for await (const c of req) s += c; return JSON.parse(s || '{}');
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET' && req.query.selftest === '1') {
      const p = 'selftest/ping.json', t = Date.now();
      await store(p, { results: [{ id: 't' + t, players: [] }], deleted: [] });
      const back = await load(p);
      return res.status(200).json({ wrote: t, readBack: back.results[0] && back.results[0].id === 't' + t });
    }
    if (req.method === 'GET') {
      const code = String(req.query.code || '').toUpperCase();
      if (!CODE.test(code)) return res.status(400).json({ error: 'bad code' });
      const d = await load(fileFor(code));
      return res.status(200).json(d);
    }
    const body = await readBody(req);
    const code = String(body.code || '').toUpperCase();
    if (!CODE.test(code)) return res.status(400).json({ error: 'bad code' });
    const path = fileFor(code);
    const d = await load(path);
    if (req.method === 'POST') {
      const gone = new Set(d.deleted), have = new Set(d.results.map(r => r.id));
      const add = (Array.isArray(body.reports) ? body.reports : [body.report]).filter(okReport).filter(r => !gone.has(r.id) && !have.has(r.id)).slice(0, MAX);
      if (add.length) { d.results = sortNew([...add, ...d.results]).slice(0, MAX); await store(path, d); }
      return res.status(200).json(d);
    }
    if (req.method === 'DELETE') {
      const id = String(body.id || '').slice(0, 40);
      if (id && !d.deleted.includes(id)) { d.results = d.results.filter(r => r.id !== id); d.deleted.push(id); await store(path, d); }
      return res.status(200).json(d);
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: 'server error' });
  }
};
