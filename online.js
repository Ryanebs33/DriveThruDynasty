// ================================================================ ONLINE PLAY
// Every device runs the same game engine. Whoever is acting changes the game
// and sends the whole game state to the server; everyone else polls for the
// new version and shows it. The host's device plays the computer players.
// Restructuring is simultaneous and secret: each person hands in their chart,
// and the charts are applied together once everyone is in.
const ROOM_KEY = 'dtd-room';
let ONLINE = null;   // {code, seat, token, ver, started, lobby, subs, dirty, pushing, lastChange, savedReport}
let JOIN = null;     // join screen state {code, lobby, err, busy, seat, name}
let POLL = null;

async function roomPost(body) {
  const r = await fetch('/api/room', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Could not reach the game server.'); e.status = r.status; throw e; }
  return j;
}
async function roomGet(params) {
  const r = await fetch('/api/room?' + new URLSearchParams(params), {cache:'no-store'});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Could not reach the game server.'); e.status = r.status; throw e; }
  return j;
}
const me = () => ONLINE && G ? P(ONLINE.seat) : null;
const isHost = () => ONLINE && ONLINE.seat === 0;
function storeRoom() { try { if (ONLINE) localStorage.setItem(ROOM_KEY, JSON.stringify({code:ONLINE.code, seat:ONLINE.seat, token:ONLINE.token})); else localStorage.removeItem(ROOM_KEY); } catch (e) {} }
function storedRoom() { try { return JSON.parse(localStorage.getItem(ROOM_KEY) || 'null'); } catch (e) { return null; } }
function joinLink(code) { return location.origin + location.pathname + '#join=' + code; }

// ---------------- engine hooks (called from game.js)
function onlineSaved() { ONLINE.dirty = true; clearTimeout(ONLINE.ft); ONLINE.ft = setTimeout(onlineFlush, 120); }
async function onlineFlush() {
  if (!ONLINE || ONLINE.pushing || !ONLINE.dirty || !G) return;
  ONLINE.pushing = true; ONLINE.dirty = false;
  const start = !ONLINE.pushedOnce && isHost();
  ONLINE.nPush = (ONLINE.nPush || 0) + 1;
  try {
    const r = await roomPost({op:'push', code:ONLINE.code, seat:ONLINE.seat, token:ONLINE.token, base:ONLINE.ver, state:G, start, touch:ONLINE.nPush % 40 === 0});
    ONLINE.ver = r.ver; ONLINE.pushedOnce = true; ONLINE.lastChange = Date.now(); ONLINE.err = '';
  } catch (e) {
    if (e.status === 409) { ONLINE.dirty = false; ONLINE.pushing = false; await onlinePoll(true); return; }
    ONLINE.err = 'Connection trouble. Retrying…'; ONLINE.dirty = true;
    setTimeout(onlineFlush, 2000);
  }
  ONLINE.pushing = false;
  if (ONLINE && ONLINE.dirty) onlineFlush();
}
function onlineActive() { return !!(ONLINE && ONLINE.started); }
// Should this device run the computer players / settle shared steps right now?
function onlineRunner() {
  if (!ONLINE) return true;
  if (isHost()) return true;
  // if the host has gone quiet, the other people take over (staggered so only one does)
  return Date.now() - (ONLINE.lastChange || Date.now()) > 15000 + ONLINE.seat * 5000;
}
function onlineActiveHuman() {
  const m = me(); if (!m || G.over) return null;
  const ph = G.phase;
  if (ph === 'restructure' && G.si < G.seq.length) return (ONLINE.subs || []).includes(m.i) || UI.structSent === G.round ? null : m;
  let p = null;
  if (['setupPlace', 'setupReserve', 'order', 'payday'].includes(ph) && G.si < G.seq.length) p = P(G.seq[G.si]);
  else if (ph === 'work' && G.ti < G.order.length) p = curP();
  return p === m ? m : null;
}
function actingPlayer() {
  if (!G || G.over) return null;
  const ph = G.phase;
  if (['setupPlace', 'setupReserve', 'order', 'payday'].includes(ph) && G.si < G.seq.length) return P(G.seq[G.si]);
  if (ph === 'work' && G.ti < G.order.length) return curP();
  return null;
}
function humansIn() { return G.players.filter(p => !p.ai).map(p => p.i); }
function allStructIn() { const s = ONLINE.subs || []; return humansIn().every(i => s.includes(i)); }
// restructure step while online: wait for every chart, then apply them together
function onlineRestructureStep() {
  if (allStructIn() && onlineRunner()) onlineResolveStruct();
}
async function onlineResolveStruct() {
  if (ONLINE.resolving) return; ONLINE.resolving = true;
  const round = G.round, ver = ONLINE.ver;
  try {
    const {subs} = await roomPost({op:'structs', code:ONLINE.code, seat:ONLINE.seat, token:ONLINE.token, round});
    if (!G || G.round !== round || G.phase !== 'restructure' || ONLINE.ver !== ver || G.si >= G.seq.length) return;
    for (const i of G.seq) {
      const p = P(i);
      if (p.ai) { aiAct(p, 'restructure'); continue; }
      let a = subs[i]; if (!a || structCheck(p, a)) a = defaultAssign(p);
      applyStructure(p, a); log(`${p.name} set up their company (${p.openSlots} open slots).`, p.i);
    }
    log('Everyone revealed their company charts.');
    G.si = G.seq.length; UI = keepUI(); save(); step();
  } catch (e) { /* someone is still choosing, or a network blip: the next poll tries again */ }
  finally { ONLINE.resolving = false; }
}
async function onlineSubmitStruct(p, assign) {
  UI.structSent = G.round; render();
  try {
    await roomPost({op:'struct', code:ONLINE.code, seat:ONLINE.seat, token:ONLINE.token, round:G.round, assign});
    ONLINE.subs = [...new Set([...(ONLINE.subs || []), p.i])];
    if (G.phase === 'restructure') onlineRestructureStep();
  } catch (e) { UI.structSent = 0; ONLINE.err = 'Could not send your chart. Try again.'; }
  render();
}
function keepUI() { const k = {}; for (const f of ['msv', 'stats', 'rules', 'menu', 'logOpen', 'view', 'coachHide']) if (UI[f]) k[f] = UI[f]; k.mk = {}; return k; }
const turnKey = g => g ? [g.round, g.phase, g.si, g.ti, g.T && g.T.p].join('|') : '';

// adopt a newer game state from the server
function onlineAdopt(state, ver) {
  const before = turnKey(G);
  RUN++; C = {ver:-1};
  G = state; ONLINE.ver = ver; ONLINE.lastChange = Date.now();
  if (turnKey(G) !== before) { const sent = UI.structSent; UI = keepUI(); if (sent === G.round && G.phase === 'restructure') UI.structSent = sent; }
  if (G.over && G.report && !ONLINE.savedReport) { ONLINE.savedReport = true; saveHistory({...G.report, meSeat:ONLINE.seat}); }
  onlineKick();
}
// after any change: let the runner play computers / settle shared steps
function onlineKick() {
  if (!G || G.over) { render(); return; }
  const a = actingPlayer();
  const needRunner = (a && a.ai) || (G.phase === 'restructure' && G.si < G.seq.length && allStructIn());
  if (needRunner && onlineRunner()) step(); else render();
}

// ---------------- polling
function startPolling() {
  clearTimeout(POLL);
  const tick = async () => { await onlinePoll(false); if (ONLINE) POLL = setTimeout(tick, document.hidden ? 6000 : (ONLINE.started ? 1500 : 2000)); };
  POLL = setTimeout(tick, 300);
}
async function onlinePoll(force) {
  if (!ONLINE) return;
  try {
    if (!ONLINE.started) {
      const L = await roomGet({code:ONLINE.code, lobby:1});
      ONLINE.lobby = L; ONLINE.err = '';
      if (!L.seats[ONLINE.seat] || (!L.seats[ONLINE.seat].taken)) { onlineLeave('You were removed from that room.'); return; }
      if (L.started) { ONLINE.started = true; ONLINE.ver = -1; SETUP = SETUP || {}; return onlinePoll(true); }
      if (!G) render();
      return;
    }
    const busy = ONLINE.dirty || ONLINE.pushing;
    const params = {code:ONLINE.code, ver:force ? -1 : ONLINE.ver};
    if (G && G.phase === 'restructure' && G.si < G.seq.length) params.sr = G.round;
    const r = await roomGet(params);
    ONLINE.err = '';
    const subsChanged = JSON.stringify(r.subs || []) !== JSON.stringify(ONLINE.subs || []);
    ONLINE.subs = r.subs || [];
    if (r.state && (!busy || force) && (r.ver > ONLINE.ver || force || !G)) { onlineAdopt(r.state, r.ver); return; }
    if (!G) return;
    if (G.phase === 'restructure' && G.si < G.seq.length) {
      if (allStructIn() && onlineRunner() && !busy) onlineResolveStruct();
      if (subsChanged) render();
      return;
    }
    // stalled? (host offline) — another person's device takes over the computer players
    if (!busy && !isHost() && onlineRunner() && ONLINE.kickedAt !== ONLINE.ver) { ONLINE.kickedAt = ONLINE.ver; onlineKick(); }
  } catch (e) {
    if (e.status === 404) { onlineLeave('That room has expired.'); return; }
    if (e.status === 503) ONLINE.err = 'Online play is not switched on yet.';
    else ONLINE.err = 'Connection trouble. Retrying…';
    if (!G) render();
  }
}

// ---------------- create / join / leave
async function onlineCreate() {
  const S = SETUP, seats = S.p.slice(0, S.n).map((p, i) => ({name:i === 0 ? p.name : (p.ai ? p.name : ''), ai:i > 0 && p.ai, level:p.level}));
  UI.creating = 1; UI.onErr = ''; render();
  try {
    const r = await roomPost({op:'create', n:S.n, coach:S.coach, seats});
    ONLINE = {code:r.code, seat:0, token:r.token, ver:0, started:false, lobby:r.lobby, subs:[]};
    storeRoom(); startPolling();
  } catch (e) { UI.onErr = e.status === 503 ? 'Online play is not switched on yet. The site needs its database connected first.' : e.message; }
  UI.creating = 0; render();
}
async function onlineSeat(target, ai) {
  try { const r = await roomPost({op:'seat', code:ONLINE.code, seat:0, token:ONLINE.token, target, ai, level:'medium'}); ONLINE.lobby = r.lobby; } catch (e) { ONLINE.err = e.message; }
  render();
}
async function onlineKick2(target) {
  try { const r = await roomPost({op:'kick', code:ONLINE.code, seat:0, token:ONLINE.token, target}); ONLINE.lobby = r.lobby; } catch (e) { ONLINE.err = e.message; }
  render();
}
function onlineStart() {
  const L = ONLINE.lobby; if (!L || L.seats.some(s => !s.ai && !s.taken)) return;
  SETUP = SETUP || {}; SETUP.coach = L.coach;
  ONLINE.started = true; ONLINE.ver = 0;
  newGame(L.seats.map(s => ({name:s.name, ai:s.ai, level:s.level})));
}
function openJoin(code) { ENTERED = 1; JOIN = {code:(code || '').toUpperCase(), lobby:null, err:'', name:''}; render(); if (JOIN.code.length === 4) joinLookup(); }
async function joinLookup() {
  const inp = document.getElementById('joincode'); if (inp) JOIN.code = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-HJ-NP-Z2-9]{4}$/.test(JOIN.code)) { JOIN.err = 'Room codes are 4 letters and numbers, like KZ4P.'; render(); return; }
  JOIN.busy = 1; JOIN.err = ''; render();
  try { JOIN.lobby = await roomGet({code:JOIN.code, lobby:1}); if (JOIN.lobby.started) JOIN.err = 'That game has already started.'; }
  catch (e) { JOIN.lobby = null; JOIN.err = e.status === 404 ? 'No room with that code. Check it with the host.' : e.status === 503 ? 'Online play is not switched on yet.' : e.message; }
  JOIN.busy = 0; render();
}
async function joinSeat(seat) {
  const nm = document.getElementById('joinname'); JOIN.name = nm ? nm.value : JOIN.name;
  if (!JOIN.name.trim()) { JOIN.err = 'Type your name first.'; render(); return; }
  JOIN.busy = 1; render();
  try {
    const r = await roomPost({op:'join', code:JOIN.code, seat, name:JOIN.name});
    ONLINE = {code:r.code, seat:r.seat, token:r.token, ver:-1, started:false, lobby:r.lobby, subs:[]};
    JOIN = null; storeRoom(); startPolling();
  } catch (e) { const msg = e.message; await joinLookup(); if (JOIN) JOIN.err = msg; }
  if (JOIN) JOIN.busy = 0;
  render();
}
function onlineRejoin() {
  const s = storedRoom(); if (!s) return;
  ENTERED = 1; G = null; RUN++;
  ONLINE = {code:s.code, seat:s.seat, token:s.token, ver:-1, started:true, subs:[], rejoining:true};
  // we don't know yet whether it started: ask the lobby first
  ONLINE.started = false; render(); startPolling();
}
function onlineLeave(msg) {
  clearTimeout(POLL); RUN++;
  ONLINE = null; storeRoom(); G = null; JOIN = null; UI = {}; UI.notice = msg || '';
  if (location.hash.startsWith('#join=')) history.replaceState(null, '', location.pathname);
  render();
}
function shareRoom() {
  const url = joinLink(ONLINE.code), text = `Join my Drive-Thru Dynasty game. Room code ${ONLINE.code}`;
  if (navigator.share) navigator.share({title:'Drive-Thru Dynasty', text, url}).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(() => { UI.copied = 1; render(); });
}

// ---------------- screens
function lobbyHTML() {
  const L = ONLINE.lobby;
  let h = `<div class="mast"><div><h1>Drive-Thru Dynasty</h1><div class="sub">Online game</div></div></div>`;
  h += `<div class="card setup"><div class="stitle"><h2>Room ${ONLINE.code}</h2><span class="mut">Friends join on their own phone or computer.</span></div>`;
  h += `<div class="roomcode"><div class="slabel" style="margin:0">Room code</div><div class="rc">${ONLINE.code}</div><button class="btn teal" onclick="shareRoom()">Send invite link</button>${UI.copied ? '<div class="ok">Invite copied.</div>' : ''}<div class="mut" style="font-size:12px;margin-top:6px">Or they open the game, tap <b>Join a friend's game</b> and enter the code.</div></div>`;
  if (!L) return h + `<p class="mut">Loading room…</p></div>`;
  h += `<div class="seats">`;
  L.seats.forEach((s, i) => {
    const you = i === ONLINE.seat;
    let body;
    if (s.ai) body = `<div class="lname">${esc(s.name || 'Computer')}</div><div class="humnote">Computer · ${s.level}</div>${isHost() ? `<button class="btn sm plain" onclick="onlineSeat(${i},false)">Open for a friend</button>` : ''}`;
    else if (s.taken) body = `<div class="lname">${esc(s.name)}</div><div class="humnote">${you ? 'You' : 'Joined'}${i === 0 ? ' · host' : ''}</div>${isHost() && i > 0 ? `<button class="btn sm plain" onclick="onlineKick2(${i})">Remove</button>` : ''}`;
    else body = `<div class="lname wait">Waiting for a friend…</div>${isHost() ? `<button class="btn sm plain" onclick="onlineSeat(${i},true)">Make it a computer</button>` : ''}`;
    h += `<div class="seat" style="--pc:${PCOL[i]}"><div class="badgeband"><span>${s.ai ? 'Computer' : s.taken ? 'Hello, my name is' : 'Open seat'}</span><span class="seatno">Chain ${i + 1}</span></div><div class="seatbody lseat">${body}</div></div>`;
  });
  h += `</div>`;
  const waiting = L.seats.filter(s => !s.ai && !s.taken).length;
  if (isHost()) h += `<button class="btn red wide big" ${waiting ? 'disabled' : ''} onclick="onlineStart()">${waiting ? `Waiting for ${waiting} more…` : 'Start the game'}</button>`;
  else h += `<p class="mut" style="text-align:center;margin-top:14px"><span class="think">●</span> Waiting for the host to start the game…</p>`;
  if (ONLINE.err) h += `<p class="warnt">${esc(ONLINE.err)}</p>`;
  h += `<button class="btn plain wide" style="margin-top:10px" onclick="onlineLeave()">Leave room</button></div>`;
  return h;
}
function joinHTML() {
  let h = `<div class="mast"><div><h1>Drive-Thru Dynasty</h1><div class="sub">Join a friend's game</div></div></div><div class="card setup"><div class="stitle"><h2>Join a game</h2><span class="mut">Ask the host for their 4-character room code.</span></div>`;
  h += `<div class="row"><input id="joincode" type="text" maxlength="4" value="${esc(JOIN.code)}" placeholder="KZ4P" autocapitalize="characters" autocomplete="off" class="codein"><button class="btn teal" onclick="joinLookup()" ${JOIN.busy ? 'disabled' : ''}>Find room</button></div>`;
  const L = JOIN.lobby;
  if (L && !L.started) {
    const open = L.seats.map((s, i) => [s, i]).filter(([s]) => !s.ai && !s.taken);
    h += `<div class="slabel" style="margin-top:14px">Your name</div><input id="joinname" type="text" maxlength="14" value="${esc(JOIN.name)}" placeholder="Your name" style="width:100%">`;
    h += `<div class="slabel" style="margin-top:14px">Pick a seat</div>`;
    h += `<div class="seats">${L.seats.map((s, i) => `<div class="seat" style="--pc:${PCOL[i]}"><div class="badgeband"><span>${s.ai ? 'Computer' : s.taken ? 'Taken' : 'Open seat'}</span><span class="seatno">Chain ${i + 1}</span></div><div class="seatbody lseat">${s.ai ? `<div class="lname">${esc(s.name)}</div><div class="humnote">Computer · ${s.level}</div>` : s.taken ? `<div class="lname">${esc(s.name)}</div>` : `<button class="btn red wide" onclick="joinSeat(${i})" ${JOIN.busy ? 'disabled' : ''}>Sit here</button>`}</div></div>`).join('')}</div>`;
    if (!open.length) h += `<p class="mut">Every seat is taken.</p>`;
  }
  if (JOIN.err) h += `<p class="warnt">${esc(JOIN.err)}</p>`;
  h += `<button class="btn plain wide" style="margin-top:12px" onclick="JOIN=null;if(location.hash.startsWith('#join='))history.replaceState(null,'',location.pathname);render()">Back</button></div>`;
  return h;
}
function onlineWaitHTML() {
  const a = actingPlayer();
  if (G.phase === 'restructure' && G.si < G.seq.length) {
    const s = ONLINE.subs || [];
    return `<div class="card"><h2>Restructuring</h2><p class="mut">Everyone sets up their company at the same time. Charts are revealed together once all are in.</p>${G.players.map(p => `<div class="sale"><span class="dot" style="background:${p.color}"></span><b>${esc(p.name)}</b> ${p.ai ? '<span class="mut">computer, decides at reveal</span>' : s.includes(p.i) ? '<span class="okt">ready</span>' : '<span class="mut"><span class="think">●</span> choosing…</span>'}</div>`).join('')}</div>`;
  }
  if (!a) return '';
  if (a.ai) return `<div class="card"><span class="think">●</span> <b>${esc(a.name)}</b> (computer, ${a.level}) is thinking…<div class="log" style="margin-top:6px">${G.log.slice(-6).map(l => `<div>${esc(l.m)}</div>`).join('')}</div></div>`;
  return `<div class="card"><span class="think">●</span> Waiting for <b>${esc(a.name)}</b> to play on their device…<div class="log" style="margin-top:6px">${G.log.slice(-6).map(l => `<div>${esc(l.m)}</div>`).join('')}</div></div>`;
}
function onlineBadge() {
  if (!ONLINE) return '';
  const m = me();
  return `<div class="onbar"><span class="ondot ${ONLINE.err ? 'bad' : ''}"></span><span>Online · Room <b>${ONLINE.code}</b></span>${m ? `<span class="onme" style="--pc:${m.color}">You: ${esc(m.name)}</span>` : ''}<button class="btn sm plain" onclick="shareRoom()">Invite</button></div>`;
}
function onlineStatusBar() { return ONLINE && ONLINE.err ? `<div class="card warn" style="padding:8px 12px">${esc(ONLINE.err)}</div>` : ''; }

// ---------------- boot
function onlineBoot() {
  const m = (location.hash || '').match(/^#join=([A-Za-z0-9]{4})/);
  if (m) { openJoin(m[1]); return; }
}
