// Online rooms for Drive-Thru Dynasty.
// Game state lives in Upstash Redis (connected to the Vercel project), shared by every device in a room.
// Keys (all expire after 7 days without activity):
//   r:CODE:m  room info {created, n, coach, started}
//   r:CODE:c  hash seat -> {"ai":bool,"level":".."}   seat setup
//   r:CODE:n  hash seat -> player name
//   r:CODE:t  hash seat -> sha256(token)             who holds each human seat
//   r:CODE:v  state version (compare-and-set guard)
//   r:CODE:s  full game state JSON
//   r:CODE:x:ROUND  hash seat -> restructure choice (secret until everyone is in)
const crypto = require('crypto');

const TTL = 7 * 24 * 3600;
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE = /^[A-HJ-NP-Z2-9]{4}$/;

function creds() {
  const env = process.env, keys = Object.keys(env);
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL || env[keys.find(k => /(KV_REST_API_URL|REDIS_REST_URL)$/.test(k) && !/READ_ONLY/.test(k))];
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN || env[keys.find(k => /(KV_REST_API_TOKEN|REDIS_REST_TOKEN)$/.test(k) && !/READ_ONLY/.test(k))];
  return url && token ? {url: url.replace(/\/$/, ''), token} : null;
}
async function redis(cmds) {
  const c = creds(); if (!c) { const e = new Error('no database'); e.code = 503; throw e; }
  const r = await fetch(c.url + '/pipeline', {method: 'POST', headers: {Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json'}, body: JSON.stringify(cmds)});
  if (!r.ok) throw new Error('redis ' + r.status);
  const out = await r.json();
  return out.map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const K = (code, k) => `r:${code}:${k}`;
const hash = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const newToken = () => crypto.randomBytes(18).toString('base64url');
const pairs = arr => { const o = {}; for (let i = 0; arr && i < arr.length; i += 2) o[arr[i]] = arr[i + 1]; return o; };
const clean = s => String(s || '').replace(/[<>]/g, '').trim().slice(0, 14);
const LEVELS = ['easy', 'medium', 'hard'];

const CAS = `if (redis.call('GET', KEYS[1]) or '0') == ARGV[1] then
  redis.call('SET', KEYS[2], ARGV[2], 'EX', ARGV[3])
  local v = redis.call('INCR', KEYS[1])
  redis.call('EXPIRE', KEYS[1], ARGV[3])
  return v
else return -1 end`;

async function seatOK(code, seat, token) {
  const [h] = await redis([['HGET', K(code, 't'), String(seat)]]);
  return !!h && h === hash(token);
}
async function lobby(code) {
  const [m, c, n, t, v] = await redis([['GET', K(code, 'm')], ['HGETALL', K(code, 'c')], ['HGETALL', K(code, 'n')], ['HKEYS', K(code, 't')], ['GET', K(code, 'v')]]);
  if (!m) return null;
  const info = JSON.parse(m), cfg = pairs(c), names = pairs(n), taken = new Set(t || []);
  const seats = [];
  for (let i = 0; i < info.n; i++) { const s = JSON.parse(cfg[i] || '{"ai":false,"level":"medium"}'); seats.push({ai: !!s.ai, level: s.level, name: names[i] || '', taken: taken.has(String(i))}); }
  return {code, n: info.n, coach: info.coach, started: !!info.started, seats, ver: +(v || 0)};
}
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  let s = ''; for await (const ch of req) s += ch; return JSON.parse(s || '{}');
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const send = (s, o) => res.status(s).json(o);
  try {
    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.selftest === '1') { // TEMP
        const k = 'r:SELF:v', s = 'r:SELF:s';
        await redis([['SET', k, '0', 'EX', 60]]);
        const [a] = await redis([['EVAL', CAS, '2', k, s, '0', '{"x":1}', '60']]);
        const [b2] = await redis([['EVAL', CAS, '2', k, s, '0', '{"x":2}', '60']]);
        const [got] = await redis([['GET', s]]);
        return send(200, {first: a, staleRejected: b2, stored: got});
      }
      const code = String(q.code || '').toUpperCase();
      if (!CODE.test(code)) return send(400, {error: 'bad code'});
      if (q.lobby) { const L = await lobby(code); return L ? send(200, L) : send(404, {error: 'no room'}); }
      // in-game poll: version, plus who has handed in a restructure choice
      const cmds = [['GET', K(code, 'v')]];
      if (q.sr) cmds.push(['HKEYS', K(code, 'x:' + (+q.sr || 0))]);
      const [v, subs] = await redis(cmds);
      if (v === null) return send(404, {error: 'no room'});
      const out = {ver: +v, subs: (subs || []).map(Number)};
      if (+v !== +(q.ver || -1)) { const [s] = await redis([['GET', K(code, 's')]]); out.state = s ? JSON.parse(s) : null; }
      return send(200, out);
    }
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return send(405, {error: 'method not allowed'}); }
    const b = await readBody(req), op = b.op;

    if (op === 'create') {
      const n = Math.max(2, Math.min(4, +b.n || 2));
      const seats = (Array.isArray(b.seats) ? b.seats : []).slice(0, n);
      for (let tries = 0; tries < 8; tries++) {
        const code = Array.from(crypto.randomBytes(4), x => ALPH[x % 32]).join('');
        const [ok] = await redis([['SET', K(code, 'm'), JSON.stringify({created: Date.now(), n, coach: !!b.coach, started: false}), 'NX', 'EX', TTL]]);
        if (ok !== 'OK') continue;
        const token = newToken(), cfg = [], names = [];
        for (let i = 0; i < n; i++) {
          const s = seats[i] || {}; const ai = i > 0 && !!s.ai;
          cfg.push(String(i), JSON.stringify({ai, level: LEVELS.includes(s.level) ? s.level : 'medium'}));
          if (i === 0 || ai) names.push(String(i), clean(s.name) || (ai ? 'Computer ' + (i + 1) : 'Player 1'));
        }
        await redis([['HSET', K(code, 'c'), ...cfg], ['HSET', K(code, 'n'), ...names], ['HSET', K(code, 't'), '0', hash(token)], ['SET', K(code, 'v'), '0'],
          ...['c', 'n', 't', 'v'].map(k => ['EXPIRE', K(code, k), TTL])]);
        return send(200, {code, seat: 0, token, lobby: await lobby(code)});
      }
      return send(500, {error: 'could not make a room code'});
    }

    const code = String(b.code || '').toUpperCase();
    if (!CODE.test(code)) return send(400, {error: 'bad code'});

    if (op === 'join') {
      const L = await lobby(code); if (!L) return send(404, {error: 'That room code was not found. It may have expired.'});
      const seat = +b.seat, s = L.seats[seat];
      if (!s || s.ai) return send(400, {error: 'That seat is not open.'});
      if (s.taken) return send(409, {error: 'Someone already took that seat.'});
      if (L.started) return send(409, {error: 'That game has already started.'});
      const token = newToken();
      const [got] = await redis([['HSETNX', K(code, 't'), String(seat), hash(token)]]);
      if (!got) return send(409, {error: 'Someone already took that seat.'});
      await redis([['HSET', K(code, 'n'), String(seat), clean(b.name) || 'Player ' + (seat + 1)]]);
      return send(200, {code, seat, token, lobby: await lobby(code)});
    }

    const seat = +b.seat;
    if (!(await seatOK(code, seat, b.token))) return send(403, {error: 'Not your seat in this room.'});

    if (op === 'seat') { // host switches an open seat between friend and computer
      if (seat !== 0) return send(403, {error: 'Only the host can change seats.'});
      const L = await lobby(code), k = +b.target, s = L && L.seats[k];
      if (!s || k === 0 || s.taken || L.started) return send(400, {error: 'That seat cannot be changed now.'});
      const ai = !!b.ai, level = LEVELS.includes(b.level) ? b.level : 'medium';
      await redis([['HSET', K(code, 'c'), String(k), JSON.stringify({ai, level})], ai ? ['HSET', K(code, 'n'), String(k), 'Computer ' + (k + 1)] : ['HDEL', K(code, 'n'), String(k)]]);
      return send(200, {lobby: await lobby(code)});
    }
    if (op === 'kick') { // host frees a friend's seat before the game starts
      if (seat !== 0) return send(403, {error: 'Only the host can do that.'});
      const L = await lobby(code), k = +b.target;
      if (!L || L.started || !(k > 0 && k < L.n)) return send(400, {error: 'Cannot do that now.'});
      await redis([['HDEL', K(code, 't'), String(k)], ['HDEL', K(code, 'n'), String(k)]]);
      return send(200, {lobby: await lobby(code)});
    }
    if (op === 'push') {
      const state = JSON.stringify(b.state || null);
      if (state.length > 900000) return send(413, {error: 'state too large'});
      if (b.start) {
        if (seat !== 0) return send(403, {error: 'Only the host can start.'});
        const [m] = await redis([['GET', K(code, 'm')]]); const info = JSON.parse(m || '{}'); info.started = true;
        await redis([['SET', K(code, 'm'), JSON.stringify(info), 'EX', TTL]]);
      }
      const [v] = await redis([['EVAL', CAS, '2', K(code, 'v'), K(code, 's'), String(+b.base || 0), state, String(TTL)],
        ...(b.start || b.touch ? ['m', 'c', 'n', 't'].map(k => ['EXPIRE', K(code, k), TTL]) : [])]);
      if (+v < 0) return send(409, {error: 'out of date'});
      return send(200, {ver: +v});
    }
    if (op === 'struct') {
      const key = K(code, 'x:' + (+b.round || 0));
      await redis([['HSET', key, String(seat), JSON.stringify(b.assign || {})], ['EXPIRE', key, TTL]]);
      return send(200, {ok: true});
    }
    if (op === 'structs') {
      const [h] = await redis([['HGETALL', K(code, 'x:' + (+b.round || 0))]]);
      const o = pairs(h); for (const k in o) o[k] = JSON.parse(o[k]);
      const L = await lobby(code), need = L ? L.seats.map((s, i) => s.ai ? null : String(i)).filter(x => x !== null) : [];
      if (need.some(k => !(k in o))) return send(409, {error: 'not everyone has handed in yet'});
      return send(200, {subs: o});
    }
    return send(400, {error: 'unknown op'});
  } catch (e) {
    return send(e.code === 503 ? 503 : 500, {error: e.code === 503 ? 'Online play is not set up yet.' : 'server error'});
  }
};
