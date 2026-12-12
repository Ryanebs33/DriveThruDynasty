'use strict';
// Drive-Thru Dynasty — a digital way to learn the rules of the restaurant-chain board game.
// Rules engine follows the published rules structure; all text, art and names here are original.
// Includes: org chart view, undo-a-hire, Strategy Coach tips, map zoom.

// ================================================================ DATA
const SAVE_KEY = 'dtd2-save', AI_DELAY = 420;
const GOODS = ['burger', 'pizza', 'soda', 'lemonade', 'beer'], FOOD = ['burger', 'pizza'], DRINKS = ['soda', 'lemonade', 'beer'];
const GN = {burger:'Burger', pizza:'Pizza', soda:'Soft drink', lemonade:'Lemonade', beer:'Beer'};
const GC = {burger:'#9a5a2c', pizza:'#e0a526', soda:'#2f6f9f', lemonade:'#e8cf3a', beer:'#c47a1e'};
const PCOL = ['#c8442f', '#2f6f9f', '#3f8f4f', '#b07a12'];
const LINES = {mgmt:['Management','#2a2420'], hr:['Recruiting & training','#d9822b'], kitchen:['Kitchen','#3f8f4f'], buyer:['Drink buyers','#2f6f9f'], mkt:['Marketing','#8a4fa8'], price:['Pricing','#d9668f'], income:['Income','#6b5a2e'], rest:['Expansion','#c8442f']};
const E = {
  ceo:{n:'CEO',line:'mgmt',hire:1},
  mt:{n:'Management Trainee',line:'mgmt',entry:1,mgr:1,slots:2,sup:18,up:['jvp','luxury','nbd']},
  jvp:{n:'Junior Vice President',line:'mgmt',mgr:1,slots:3,sup:12,up:['vp','recmgr','discount','local','coach']},
  vp:{n:'Vice President',line:'mgmt',mgr:1,slots:4,sup:6,up:['svp','guru','regional']},
  svp:{n:'Senior Vice President',line:'mgmt',mgr:1,slots:6,sup:6,up:['evp','hrdir','cfo']},
  evp:{n:'Executive Vice President',line:'mgmt',mgr:1,slots:10,sup:3,uniq:1},
  recruit:{n:'Recruiting Girl',line:'hr',entry:1,hire:1,sup:12},
  recmgr:{n:'Recruiting Manager',line:'hr',hire:2,disc:1,sup:6},
  hrdir:{n:'HR Director',line:'hr',hire:4,disc:1,sup:3,uniq:1},
  trainer:{n:'Trainer',line:'hr',entry:1,train:1,sup:12},
  coach:{n:'Coach',line:'hr',train:2,sup:6},
  guru:{n:'Guru',line:'hr',train:3,sup:3,uniq:1},
  kt:{n:'Kitchen Trainee',line:'kitchen',entry:1,make:1,sup:12,up:['bcook','pcook']},
  bcook:{n:'Burger Cook',line:'kitchen',make:3,good:'burger',sup:6,up:['bchef']},
  bchef:{n:'Burger Chef',line:'kitchen',make:8,good:'burger',sup:3,uniq:1},
  pcook:{n:'Pizza Cook',line:'kitchen',make:3,good:'pizza',sup:6,up:['pchef']},
  pchef:{n:'Pizza Chef',line:'kitchen',make:8,good:'pizza',sup:3,uniq:1},
  errand:{n:'Errand Boy',line:'buyer',entry:1,buy:{n:1,r:0,any:1},sup:12,up:['cart']},
  cart:{n:'Cart Operator',line:'buyer',buy:{n:2,r:2},sup:6,up:['truck']},
  truck:{n:'Truck Driver',line:'buyer',buy:{n:3,r:3},sup:6,up:['zep']},
  zep:{n:'Zeppelin Pilot',line:'buyer',buy:{n:2,r:4,fly:1},sup:3,uniq:1},
  mkt:{n:'Marketing Trainee',line:'mkt',entry:1,mk:['billboard'],range:2,dur:2,sup:12,up:['campmgr']},
  campmgr:{n:'Campaign Manager',line:'mkt',mk:['billboard','mailbox'],range:3,dur:3,sup:6,up:['brandmgr']},
  brandmgr:{n:'Brand Manager',line:'mkt',mk:['billboard','mailbox','airplane'],range:99,dur:4,sup:6,up:['branddir']},
  branddir:{n:'Brand Director',line:'mkt',mk:['billboard','mailbox','airplane','radio'],range:99,dur:5,sup:3,uniq:1},
  pricing:{n:'Pricing Manager',line:'price',entry:1,price:-1,sup:12},
  discount:{n:'Discount Manager',line:'price',price:-3,sup:6},
  luxury:{n:'Luxuries Manager',line:'price',price:10,sup:3,uniq:1},
  waitress:{n:'Waitress',line:'income',entry:1,wait:1,sup:12},
  cfo:{n:'CFO',line:'income',cfo:1,sup:3,uniq:1},
  nbd:{n:'New Business Developer',line:'rest',house:1,sup:6},
  local:{n:'Local Manager',line:'rest',rest:'local',sup:6},
  regional:{n:'Regional Manager',line:'rest',rest:'regional',sup:3,uniq:1}
};
const ENTRY = Object.keys(E).filter(t => E[t].entry);
const FROM = {}; for (const t in E) for (const u of (E[t].up || [])) FROM[u] = t;
const CAMPN = {billboard:'Billboard', mailbox:'Mailbox', airplane:'Airplane', radio:'Radio'};
const CAMPD = {billboard:'Houses touching it (not diagonally).', mailbox:'Every house in its block (the area fenced in by roads and the board edge).', airplane:'Every house in the rows or columns it flies over.', radio:'Every house on its tile and the 8 tiles around it.'};
const MS = {
  billboard:{n:'First billboard placed',d:'Your marketeers draw no salary, and every campaign you place runs forever.'},
  train:{n:'First to train someone',d:'$15 off your salaries every payday.'},
  hire3:{n:'First to hire 3 in one turn',d:'Two free Management Trainees join your beach.'},
  mburger:{n:'First burger marketed',d:'+$5 for every burger you sell.'},
  mpizza:{n:'First pizza marketed',d:'+$5 for every pizza you sell.'},
  mdrink:{n:'First drink marketed',d:'+$5 for every drink you sell.'},
  errand:{n:'First errand boy played',d:'Each of your buyers takes 1 extra drink per source.'},
  cash20:{n:'First to have $20',d:'You may look at the face-down reserve cards.'},
  pburger:{n:'First burger produced',d:'A free Burger Cook joins your beach.'},
  ppizza:{n:'First pizza produced',d:'A free Pizza Cook joins your beach.'},
  waitress:{n:'First waitress played',d:'Each working waitress earns $5 instead of $3.'},
  waste:{n:'First to throw away food or drink',d:'Freezer: from next turn keep up to 10 items at clean-up.'},
  price:{n:'First to lower prices',d:'Your unit price is $1 lower for the rest of the game.'},
  cart:{n:'First cart operator played',d:'Your cart operators, truck drivers and zeppelin pilots get +1 range.'},
  airplane:{n:'First airplane campaign',d:'Count 2 extra open slots when choosing turn order.'},
  radio:{n:'First radio campaign',d:'Your radios add 2 demand to each house instead of 1.'},
  cash100:{n:'First to have $100',d:'From next turn your CEO also acts as CFO (+50%). You may not keep a CFO.'},
  salary20:{n:'First to pay $20+ in salaries',d:'Several trainers may train the same person in one turn.'}
};
const RESERVE = {100:2, 200:3, 300:4};
const STEPS = ['recruit','train','market','food','houses','rests'];
const STEPN = {recruit:'1 Recruit', train:'2 Train', market:'3 Marketing', food:'4 Food & drinks', houses:'5 Houses', rests:'6 Restaurants'};
const AIL = {easy:{noise:6}, medium:{noise:3}, hard:{noise:0.2}};

// ================================================================ UTIL
const $ = s => document.querySelector(s);
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inv0 = () => ({burger:0, pizza:0, soda:0, lemonade:0, beer:0});
const N4 = [[1,0],[-1,0],[0,1],[0,-1]];
let ENTERED = 0, G = null, UI = {}, SETUP = null, RUN = 0, C = {ver:-1};
function later(fn, ms) { const id = RUN; setTimeout(() => { if (id === RUN) fn(); }, ms); }
function save() { if (typeof ONLINE !== 'undefined' && ONLINE && ONLINE.started) { onlineSaved(); return; } try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) {} }
function loadSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function log(m, i) { G.log.push({r:G.round, m, i}); if (G.log.length > 300) G.log.shift(); }
const P = i => G.players[i];
const has = (p, k) => p.ms.includes(k);
const bump = () => { G.ver = (G.ver || 0) + 1; };
function fmtGoods(m) { return GOODS.filter(g => m[g]).map(g => `${m[g]} ${GN[g].toLowerCase()}`).join(', '); }
function cnt(arr) { const m = {}; arr.forEach(g => m[g] = (m[g] || 0) + 1); return m; }

// ================================================================ MAP
const inB = (x, y) => x >= 0 && y >= 0 && x < G.W && y < G.H;
const S = (x, y) => inB(x, y) ? G.sq[y][x] : null;
const isRoad = (x, y) => inB(x, y) && G.sq[y][x].k === 'road';
const tileOf = (x, y) => Math.floor(y / 5) * G.tw + Math.floor(x / 5);
const adjRoad = (x, y) => N4.some(([dx, dy]) => isRoad(x + dx, y + dy));
function roadsNextTo(cells) { const out = [], seen = new Set(); for (const [x, y] of cells) for (const [dx, dy] of N4) { const a = x + dx, b = y + dy; if (isRoad(a, b) && !seen.has(b * G.W + a)) { seen.add(b * G.W + a); out.push([a, b]); } } return out; }
function genMap() {
  const d = {2:[3,3], 3:[4,3], 4:[4,4]}[G.n]; G.tw = d[0]; G.th = d[1]; G.W = G.tw * 5; G.H = G.th * 5;
  for (let t = 0; t < 400; t++) if (tryMap()) return;
}
function tryMap() {
  G.sq = []; for (let y = 0; y < G.H; y++) { G.sq.push([]); for (let x = 0; x < G.W; x++) G.sq[y].push({k:'empty'}); }
  const arm = [[[2,0],[2,1]], [[3,2],[4,2]], [[2,3],[2,4]], [[0,2],[1,2]]];
  G.exits = [];
  for (let ty = 0; ty < G.th; ty++) for (let tx = 0; tx < G.tw; tx++) {
    const r = Math.random(), rot = rnd(4);
    let ex = r < .38 ? [0,1,2,3] : r < .76 ? [0,1,2,3].filter(k => k !== rot) : r < .9 ? [rot, (rot + 2) % 4] : [rot, (rot + 1) % 4];
    G.exits.push(ex);
    const ox = tx * 5, oy = ty * 5; G.sq[oy + 2][ox + 2] = {k:'road'};
    for (const k of ex) for (const [ax, ay] of arm[k]) G.sq[oy + ay][ox + ax] = {k:'road'};
  }
  const roads = []; for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (isRoad(x, y)) roads.push([x, y]);
  const seen = new Set([roads[0][1] * G.W + roads[0][0]]), st = [roads[0]];
  while (st.length) { const [x, y] = st.pop(); for (const [dx, dy] of N4) { const a = x + dx, b = y + dy; if (isRoad(a, b) && !seen.has(b * G.W + a)) { seen.add(b * G.W + a); st.push([a, b]); } } }
  if (seen.size !== roads.length) return false;
  // every tile must have at least one road link to a neighbour
  G.houses = []; G.drinks = [];
  const nT = G.tw * G.th, nh = {2:5, 3:7, 4:9}[G.n], nd = {2:8, 3:10, 4:13}[G.n];
  const tiles = shuffle([...Array(nT).keys()]);
  for (const t of tiles) {
    if (G.houses.length >= nh) break;
    const tx = (t % G.tw) * 5, ty = Math.floor(t / G.tw) * 5;
    const qs = shuffle([[0,0],[3,0],[0,3],[3,3]]);
    for (const [qx, qy] of qs) {
      const x = tx + qx, y = ty + qy;
      if (!areaFree(x, y, 2, 2)) continue;
      if (!cells(x, y, 2, 2).some(([a, b]) => adjRoad(a, b))) continue;
      addHouse(x, y, null, false); break;
    }
  }
  if (G.houses.length < nh - 1) return false;
  const nums = shuffle(G.houses.map((_, i) => i + 1)); G.houses.forEach((h, i) => h.num = nums[i]);
  const types = []; for (let i = 0; i < nd; i++) types.push(DRINKS[i % 3]); shuffle(types);
  const spots = []; for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (G.sq[y][x].k === 'empty' && adjRoad(x, y)) spots.push([x, y]);
  shuffle(spots);
  const perTile = {};
  for (const [x, y] of spots) {
    if (!types.length) break;
    const t = tileOf(x, y); if ((perTile[t] || 0) >= 2) continue;
    if (N4.concat([[1,1],[1,-1],[-1,1],[-1,-1]]).some(([dx, dy]) => { const s = S(x + dx, y + dy); return s && (s.k === 'drink' || s.k === 'house'); })) continue;
    const g = types.pop(); G.sq[y][x] = {k:'drink', g}; G.drinks.push({x, y, g, t}); perTile[t] = (perTile[t] || 0) + 1;
  }
  return types.length <= 1;
}
function cells(x, y, w, h) { const o = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.push([x + i, y + j]); return o; }
function areaFree(x, y, w, h) { return cells(x, y, w, h).every(([a, b]) => { const s = S(a, b); return s && s.k === 'empty'; }); }
function addHouse(x, y, garden, built) {
  const h = {id:G.houses.length, num:0, x, y, garden, d:[], built};
  G.houses.push(h);
  for (const [a, b] of cells(x, y, 2, 2)) G.sq[b][a] = {k:'house', h:h.id};
  if (garden) for (const [a, b] of cells(garden.x, garden.y, garden.w, garden.h)) G.sq[b][a] = {k:'garden', h:h.id};
  return h;
}
const houseCells = h => cells(h.x, h.y, 2, 2);
const houseAll = h => h.garden ? houseCells(h).concat(cells(h.garden.x, h.garden.y, h.garden.w, h.garden.h)) : houseCells(h);
function gardenOpts(h) {
  return [{x:h.x - 1, y:h.y, w:1, h:2}, {x:h.x + 2, y:h.y, w:1, h:2}, {x:h.x, y:h.y - 1, w:2, h:1}, {x:h.x, y:h.y + 2, w:2, h:1}].filter(g => areaFree(g.x, g.y, g.w, g.h));
}
// 0-1 BFS over road squares; crossing a tile border costs 1
function bfs(starts) {
  const dist = new Array(G.W * G.H).fill(Infinity), q = [];
  for (const [x, y] of starts) { const k = y * G.W + x; if (dist[k] !== 0) { dist[k] = 0; q.push(k); } }
  while (q.length) {
    const k = q.shift(), x = k % G.W, y = (k / G.W) | 0;
    for (const [dx, dy] of N4) {
      const a = x + dx, b = y + dy; if (!isRoad(a, b)) continue;
      const w = tileOf(a, b) === tileOf(x, y) ? 0 : 1, nk = b * G.W + a;
      if (dist[k] + w < dist[nk]) { dist[nk] = dist[k] + w; if (w === 0) q.unshift(nk); else q.push(nk); }
    }
  }
  return dist;
}
// ---- restaurants
const driveIn = p => working(p).some(e => E[e.t].rest);
const restCells = r => cells(r.x, r.y, 2, 2);
function entrances(r, p) { return driveIn(p) ? restCells(r) : [[r.ent.x, r.ent.y]]; }
const openRests = p => G.rests.filter(r => r.o === p.i && !r.soon);
function pdist(p) {
  const key = `${G.ver}|${driveIn(p) ? 1 : 0}`;
  if (C.pd && C.pd[p.i] && C.pd[p.i].key === key) return C.pd[p.i].d;
  const st = []; for (const r of openRests(p)) st.push(...roadsNextTo(entrances(r, p)));
  const d = st.length ? bfs(st) : new Array(G.W * G.H).fill(Infinity);
  C.pd = C.pd || {}; C.pd[p.i] = {key, d}; return d;
}
function distTo(d, cellList) { let m = Infinity; for (const [x, y] of roadsNextTo(cellList)) m = Math.min(m, d[y * G.W + x]); return m; }
const houseDist = (p, h) => distTo(pdist(p), houseCells(h));
function placeRestaurant(p, x, y, ent, soon) {
  const r = {id:G.rests.length ? Math.max(...G.rests.map(r => r.id)) + 1 : 0, o:p.i, x, y, ent, soon};
  G.rests.push(r); for (const [a, b] of restCells(r)) G.sq[b][a] = {k:'rest', r:r.id};
  bump(); log(`${p.name} ${soon ? 'is building' : 'opened'} a restaurant`, p.i); return r;
}
function removeRestaurant(r) { for (const [a, b] of restCells(r)) G.sq[b][a] = {k:'empty'}; G.rests = G.rests.filter(x => x !== r); bump(); }
// all legal 2x2 placements with entrance choices; filter(ent,x,y) decides extra rules
function restSpots(filter) {
  const out = [];
  for (let y = 0; y < G.H - 1; y++) for (let x = 0; x < G.W - 1; x++) {
    if (!areaFree(x, y, 2, 2)) continue;
    const ents = cells(x, y, 2, 2).filter(([a, b]) => adjRoad(a, b)).filter(([a, b]) => !filter || filter(a, b, x, y));
    if (ents.length) out.push({x, y, ents});
  }
  return out;
}
function setupFilter(a, b) { const t = tileOf(a, b); return !G.rests.some(r => tileOf(r.ent.x, r.ent.y) === t); }
function localFilter(p) { const d = pdist(p); return (a, b) => roadsNextTo([[a, b]]).some(([x, y]) => d[y * G.W + x] <= 3); }

// ================================================================ EMPLOYEES
const working = p => p.emps.filter(e => e.st === 'work');
const salaried = t => t !== 'ceo' && !E[t].entry;
const isMgr = t => !!E[t].mgr;
function owns(p, t) { return p.emps.some(e => e.t === t); }
function canTake(p, t) { return G.supply[t] > 0 && !(E[t].uniq && owns(p, t)) && !(t === 'cfo' && has(p, 'cash100')); }
function addEmp(p, t, st) { G.supply[t]--; const e = {u:G.uid++, t, st:st || 'beach', boss:null}; p.emps.push(e); return e; }
function fireEmp(p, u, why) {
  const e = p.emps.find(e => e.u === u); if (!e || e.t === 'ceo') return false;
  if (e.st === 'busy') { const c = G.camps.find(c => c.u === u); if (c) removeCamp(c); }
  p.emps = p.emps.filter(x => x !== e); G.supply[e.t]++; st(p).fired++;
  log(`${p.name} let go of a ${E[e.t].n}${why ? ' (' + why + ')' : ''}`, p.i); return true;
}
function price(p) { let v = 10; for (const e of working(p)) v += E[e.t].price || 0; if (has(p, 'price')) v -= 1; return Math.max(0, v); }
function cfoOn(p) { return working(p).some(e => E[e.t].cfo) || (has(p, 'cash100') && G.round >= p.cfoFrom); }
function salaryInfo(p) {
  let n = 0; for (const e of p.emps) { if (!salaried(e.t)) continue; if (has(p, 'billboard') && E[e.t].line === 'mkt') continue; n++; }
  const gross = n * 5, disc = (p.recDisc || 0) * 5 + (has(p, 'train') ? 15 : 0);
  return {n, gross, disc, due:Math.max(0, gross - disc)};
}
// structure: assign = {uid: 'beach' | 'ceo' | managerUid}
function structCheck(p, assign) {
  const ids = Object.keys(assign).map(Number); let ceo = 0; const kids = {};
  for (const u of ids) {
    const b = assign[u]; if (b === 'beach') continue;
    const e = p.emps.find(e => e.u === u); if (!e) continue;
    if (b === 'ceo') ceo++;
    else {
      if (isMgr(e.t)) return 'Managers can only report to the CEO.';
      const m = p.emps.find(x => x.u === b); if (!m || assign[b] !== 'ceo') return `${E[e.t].n} reports to a manager who is not working.`;
      kids[b] = (kids[b] || 0) + 1;
    }
  }
  if (ceo > G.ceoSlots) return `The CEO only has ${G.ceoSlots} slots.`;
  for (const m in kids) { const e = p.emps.find(x => x.u === +m); if (kids[m] > E[e.t].slots) return `${E[e.t].n} only has ${E[e.t].slots} slots.`; }
  return null;
}
function openSlotsFor(p, assign) {
  let ceo = 0; const kids = {}; let cap = G.ceoSlots;
  for (const u in assign) { const b = assign[u]; if (b === 'beach') continue; if (b === 'ceo') ceo++; else kids[b] = (kids[b] || 0) + 1; }
  cap -= ceo;
  for (const u in assign) if (assign[u] === 'ceo') { const e = p.emps.find(x => x.u === +u); if (e && isMgr(e.t)) cap += E[e.t].slots - (kids[u] || 0); }
  return cap + (has(p, 'airplane') ? 2 : 0);
}
function applyStructure(p, assign) {
  for (const e of p.emps) { if (e.t === 'ceo' || e.st === 'busy') continue; const b = assign[e.u]; if (!b || b === 'beach') { e.st = 'beach'; e.boss = null; e.idle = (e.idle || 0) + 1; } else { e.st = 'work'; e.boss = b; e.idle = 0; } }
  p.assign = {...assign}; p.openSlots = openSlotsFor(p, assign);
  for (const e of working(p)) {
    if (e.t === 'errand') achieve(p, 'errand');
    if (e.t === 'cart') achieve(p, 'cart');
    if (e.t === 'waitress') achieve(p, 'waitress');
    if (e.t === 'pricing' || e.t === 'discount') achieve(p, 'price');
  }
  bump();
}
function defaultAssign(p) {
  const a = {}; for (const e of p.emps) { if (e.t === 'ceo' || e.st === 'busy') continue; a[e.u] = 'beach'; }
  if (p.assign) for (const u in p.assign) if (u in a) a[u] = p.assign[u];
  if (structCheck(p, a)) for (const u in a) a[u] = 'beach';
  return a;
}
function abil(t, p) {
  const d = E[t], o = [];
  if (t === 'ceo') return `Always works. ${G ? G.ceoSlots : 3} slots. Hires 1 person.`;
  if (d.mgr) o.push(`Manager with ${d.slots} slots (staff only)`);
  if (d.hire) o.push(d.disc ? `Hire up to ${d.hire}; each unused hire saves $5 of salary` : `Hire 1 entry-level person`);
  if (d.train) o.push(d.train === 1 ? 'Train 1 beach employee one step' : `${d.train} training steps; may give all of them to one person`);
  if (d.make) o.push(d.good ? `Make ${d.make} ${GN[d.good].toLowerCase()}s` : 'Make 1 burger or 1 pizza');
  if (d.buy) o.push(d.buy.any ? 'Fetch 1 drink of any kind' : `${d.buy.fly ? 'Fly' : 'Drive'} up to ${d.buy.r} tile borders${d.buy.fly ? ' ignoring roads' : ' along roads'}; take ${d.buy.n} of each drink passed`);
  if (d.mk) o.push(`${d.mk.map(k => CAMPN[k]).join(' / ')}; max ${d.dur} turns${d.range < 50 ? `; range ${d.range}` : '; any range'}`);
  if (d.price) o.push(`Unit price ${d.price > 0 ? '+' : '−'}$${Math.abs(d.price)}`);
  if (d.wait) o.push('Earns $3 each dinner; breaks price ties');
  if (d.cfo) o.push('+50% on all cash earned this turn');
  if (d.house) o.push('Build a new house with garden, or add a garden');
  if (d.rest === 'local') o.push('Open a restaurant within 3 tile borders (opens next turn); drive-ins while working');
  if (d.rest === 'regional') o.push('Open or move a restaurant anywhere (opens now); drive-ins while working');
  return o.join('. ');
}

// ================================================================ ORG CHART
const ORG_SHORT = {mt:'Mgmt Trainee', jvp:'Junior VP', vp:'Vice President', svp:'Senior VP', evp:'Executive VP', recruit:'Recruiting Girl', recmgr:'Recruiting Mgr', hrdir:'HR Director', trainer:'Trainer', coach:'Coach', guru:'Guru', kt:'Kitchen Trainee', bcook:'Burger Cook', bchef:'Burger Chef', pcook:'Pizza Cook', pchef:'Pizza Chef', errand:'Errand Boy', cart:'Cart Operator', truck:'Truck Driver', zep:'Zeppelin Pilot', mkt:'Marketing Trainee', campmgr:'Campaign Mgr', brandmgr:'Brand Mgr', branddir:'Brand Director', pricing:'Pricing Mgr', discount:'Discount Mgr', luxury:'Luxuries Mgr', waitress:'Waitress', cfo:'CFO', nbd:'New Business Dev.', local:'Local Mgr', regional:'Regional Mgr'};
const oname = t => ORG_SHORT[t] || E[t].n;
function liveAssign(p) {
  const a = {};
  for (const e of p.emps) { if (e.t === 'ceo' || e.st === 'busy') continue; a[e.u] = e.st === 'work' ? e.boss : 'beach'; }
  return a;
}
function orgChartHTML(p, assign) {
  const a = assign || liveAssign(p);
  const box = (e, cls) => `<div class="ob${cls ? ' ' + cls : ''}" style="--lc:${LINES[E[e.t].line][1]}">${isMgr(e.t) ? `<span class="onum">#${e.u}</span>` : ''}${oname(e.t)}${salaried(e.t) ? '<i>$5</i>' : ''}</div>`;
  const empty = n => Array.from({length:Math.max(0, n)}, () => '<div class="ob empty">open slot</div>').join('');
  const under = b => sortEmps(p).filter(e => e.t !== 'ceo' && e.st !== 'busy' && String(a[e.u]) === String(b));
  const top = under('ceo');
  const err = structCheck(p, a);
  let h = `<div class="org"><div class="otop"><div class="ob ceo">CEO<small>${top.length}/${G.ceoSlots} slots used</small></div></div>`;
  h += `<div class="orow">`;
  for (const e of top) {
    if (isMgr(e.t)) {
      const kids = under(e.u);
      h += `<div class="ocol">${box(e, 'mgr')}<div class="osub">${kids.map(k => box(k)).join('')}${empty(E[e.t].slots - kids.length)}</div></div>`;
    } else h += `<div class="ocol">${box(e)}</div>`;
  }
  for (let i = top.length; i < G.ceoSlots; i++) h += `<div class="ocol"><div class="ob empty">open slot</div></div>`;
  h += `</div>`;
  const beach = sortEmps(p).filter(e => e.t !== 'ceo' && e.st !== 'busy' && (a[e.u] === 'beach' || a[e.u] == null));
  const busy = p.emps.filter(e => e.st === 'busy');
  if (beach.length) h += `<div class="oside">Beach:${beach.map(e => box(e)).join('')}</div>`;
  if (busy.length) h += `<div class="oside">On campaigns:${busy.map(e => { const c = G.camps.find(c => c.u === e.u); return box(e).replace('</div>', `<i style="color:var(--mut)">#${c ? c.no : '?'}</i></div>`); }).join('')}</div>`;
  h += `<div class="ofoot">${err ? `<span class="warn">${err}</span>` : `${openSlotsFor(p, a)} open slot${openSlotsFor(p, a) === 1 ? '' : 's'} for turn order`}</div></div>`;
  return h;
}


// ================================================================ STATS
function st(p) {
  if (!p.st) p.st = {sales:0, wt:0, cfo:0, paid:0, served:0, items:inv0(), hires:0, trains:0, camps:{}, fired:0, waste:0, firstSale:null, cash:[], bestDinner:0, msR:{}};
  return p.st;
}

// ================================================================ MILESTONES
function achieve(p, k) {
  if (G.msTaken[k] || has(p, k)) return;
  p.ms.push(k); G.claimed[k] = 1; st(p).msR[k] = G.round; log(`${p.name} reached the milestone “${MS[k].n}”`, p.i);
  if (k === 'hire3') { for (let i = 0; i < 2; i++) if (canTake(p, 'mt')) addEmp(p, 'mt'); }
  if (k === 'pburger' && canTake(p, 'bcook')) addEmp(p, 'bcook');
  if (k === 'ppizza' && canTake(p, 'pcook')) addEmp(p, 'pcook');
  if (k === 'cash100') p.cfoFrom = G.round + 1;
  if (k === 'waste') p.freezerFrom = G.round + 1;
  if (k === 'billboard') for (const c of G.camps) if (c.o === p.i) c.eternal = true;
}

// ================================================================ CAMPAIGNS
function campTilesFor(n) {
  const L = []; let no = 1;
  for (let i = 0; i < 3; i++) L.push({no:no++, type:'radio'});
  for (const w of [1, 3, 5]) L.push({no:no++, type:'airplane', w});
  for (let i = 0; i < 4; i++) L.push({no:no++, type:'mailbox'});
  const nb = 6 - ({2:1, 3:1, 4:2}[n]); for (let i = 0; i < nb; i++) L.push({no:no++, type:'billboard'});
  return L;
}
const freeCampTiles = type => G.campTiles.filter(t => t.type === type && !G.camps.some(c => c.no === t.no));
function blockOf(x, y) {
  const seen = new Set([y * G.W + x]), st = [[x, y]];
  while (st.length) { const [a, b] = st.pop(); for (const [dx, dy] of N4) { const c = a + dx, d = b + dy; if (!inB(c, d) || isRoad(c, d) || seen.has(d * G.W + c)) continue; seen.add(d * G.W + c); st.push([c, d]); } }
  return seen;
}
function campHousesC(c) {
  C.ch = C.ch && C.ch.ver === G.ver ? C.ch : {ver:G.ver, m:new Map()};
  if (!C.ch.m.has(c)) C.ch.m.set(c, campHouses(c));
  return C.ch.m.get(c);
}
function campHouses(c) {
  if (c.type === 'billboard') return G.houses.filter(h => houseCells(h).some(([a, b]) => Math.abs(a - c.x) + Math.abs(b - c.y) === 1));
  if (c.type === 'mailbox') { const bl = blockOf(c.x, c.y); return G.houses.filter(h => houseCells(h).some(([a, b]) => bl.has(b * G.W + a))); }
  if (c.type === 'radio') { const tx = Math.floor(c.x / 5), ty = Math.floor(c.y / 5); return G.houses.filter(h => houseCells(h).some(([a, b]) => Math.abs(Math.floor(a / 5) - tx) <= 1 && Math.abs(Math.floor(b / 5) - ty) <= 1)); }
  return G.houses.filter(h => houseCells(h).some(([a, b]) => c.dir === 'row' ? (b >= c.i && b < c.i + c.w) : (a >= c.i && a < c.i + c.w)));
}
function campSquares(p, range) {
  const d = pdist(p), out = [];
  for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) {
    if (G.sq[y][x].k !== 'empty') continue;
    const rs = roadsNextTo([[x, y]]); if (!rs.length) continue;
    if (range >= 50 || rs.some(([a, b]) => d[b * G.W + a] <= range)) out.push([x, y]);
  }
  return out;
}
function airBands(w) { const o = []; for (let i = 0; i + w <= G.H; i++) o.push({dir:'row', i, w}); for (let i = 0; i + w <= G.W; i++) o.push({dir:'col', i, w}); return o; }
function placeCamp(p, u, no, g, dur, pos) {
  const e = p.emps.find(e => e.u === u), tile = G.campTiles.find(t => t.no === no);
  if (!e || e.st !== 'work' || !E[e.t].mk || !tile || !E[e.t].mk.includes(tile.type) || G.camps.some(c => c.no === no)) return false;
  dur = Math.max(1, Math.min(dur, E[e.t].dur));
  const c = {no, type:tile.type, o:p.i, u, g, dur, eternal:false};
  if (tile.type === 'airplane') { Object.assign(c, {dir:pos.dir, i:pos.i, w:tile.w}); }
  else {
    if (!campSquares(p, E[e.t].range).some(([x, y]) => x === pos.x && y === pos.y)) return false;
    c.x = pos.x; c.y = pos.y; G.sq[pos.y][pos.x] = {k:'camp', no};
  }
  G.camps.push(c); e.st = 'busy'; e.boss = null; G.T.mktDone.push(u); st(p).camps[c.type] = (st(p).camps[c.type] || 0) + 1;
  log(`${p.name} started ${CAMPN[c.type].toLowerCase()} #${no} for ${GN[g].toLowerCase()} (${dur} turns)`, p.i);
  if (c.type === 'billboard') achieve(p, 'billboard');
  if (c.type === 'airplane') achieve(p, 'airplane');
  if (c.type === 'radio') achieve(p, 'radio');
  achieve(p, g === 'burger' ? 'mburger' : g === 'pizza' ? 'mpizza' : 'mdrink');
  if (has(p, 'billboard')) c.eternal = true;
  bump(); return true;
}
function removeCamp(c) {
  if (c.x != null) G.sq[c.y][c.x] = {k:'empty'};
  G.camps = G.camps.filter(x => x !== c);
  const p = P(c.o), e = p.emps.find(e => e.u === c.u); if (e) { e.st = 'beach'; e.boss = null; }
  bump();
}

// ================================================================ DRINK ROUTES
function tileLinked(a, b) {
  const ax = a % G.tw, ay = Math.floor(a / G.tw), bx = b % G.tw, by = Math.floor(b / G.tw);
  if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return false;
  if (ax !== bx) { const x = Math.max(ax, bx) * 5; return isRoad(x - 1, ay * 5 + 2) && isRoad(x, ay * 5 + 2); }
  const y = Math.max(ay, by) * 5; return isRoad(ax * 5 + 2, y - 1) && isRoad(ax * 5 + 2, y);
}
function tileNbrs(t) { const x = t % G.tw, y = Math.floor(t / G.tw), o = []; if (x > 0) o.push(t - 1); if (x < G.tw - 1) o.push(t + 1); if (y > 0) o.push(t - G.tw); if (y < G.th - 1) o.push(t + G.tw); return o; }
function buyerRange(p, t) { return E[t].buy.r + (has(p, 'cart') && !E[t].buy.any ? 1 : 0); }
function buyerPer(p, t) { return E[t].buy.n + (has(p, 'errand') ? 1 : 0); }
function routeOptions(p, t) {
  const d = E[t].buy, range = buyerRange(p, t), per = buyerPer(p, t), starts = new Set();
  for (const r of openRests(p)) for (const c of entrances(r, p)) {
    if (d.fly) starts.add(tileOf(c[0], c[1]));
    else for (const [x, y] of roadsNextTo([c])) starts.add(tileOf(x, y));
  }
  const res = new Map();
  const visit = (path) => {
    const got = {}; for (const tl of path) for (const s of G.drinks) if (s.t === tl && (d.fly || adjRoad(s.x, s.y))) got[s.g] = (got[s.g] || 0) + per;
    const key = DRINKS.map(g => got[g] || 0).join(',');
    if (!res.has(key) || res.get(key).path.length > path.length) res.set(key, {path:[...path], got});
    if (path.length - 1 >= range) return;
    for (const n of tileNbrs(path[path.length - 1])) { if (path.includes(n)) continue; if (!d.fly && !tileLinked(path[path.length - 1], n)) continue; path.push(n); visit(path); path.pop(); }
  };
  for (const s of starts) visit([s]);
  const arr = [...res.values()];
  const tot = o => GOODS.reduce((a, g) => a + (o.got[g] || 0), 0);
  arr.sort((a, b) => tot(b) - tot(a));
  return arr.filter((o, i) => !arr.some((q, j) => j !== i && DRINKS.every(g => (q.got[g] || 0) >= (o.got[g] || 0)) && DRINKS.some(g => (q.got[g] || 0) > (o.got[g] || 0)))).slice(0, 8);
}

// ================================================================ GAME SETUP & FLOW
function newGame(cfg) {
  RUN++;
  const n = cfg.length;
  G = {n, players:[], supply:{}, rests:[], camps:[], bank:50 * n, breaks:0, ceoSlots:3, nextCeo:null, round:0, order:[], phase:'setupPlace', seq:[], si:0, msTaken:{}, claimed:{}, log:[], uid:1, ver:0, T:null, summary:null, ending:false, over:false, coach:!!(SETUP && SETUP.coach)};
  cfg.forEach((c, i) => G.players.push({i, name:(c.name || '').trim() || 'Player ' + (i + 1), ai:c.ai, level:c.level, color:PCOL[i], cash:0, emps:[], ms:[], inv:inv0(), reserve:null, assign:null, cfoFrom:99, freezerFrom:99, recDisc:0, focus:null, openSlots:3, pendingRest:false}));
  for (const t in E) if (t !== 'ceo') G.supply[t] = E[t].sup;
  for (const p of G.players) p.emps.push({u:G.uid++, t:'ceo', st:'work', boss:null});
  G.campTiles = campTilesFor(n);
  genMap();
  G.order = shuffle(G.players.map(p => p.i));
  G.seq = [...G.order].reverse(); G.si = 0;
  log(`Turn order was drawn at random: ${G.order.map(i => P(i).name).join(', ')}. The bank holds $${G.bank}. Everyone starts with $0.`);
  for (const p of G.players) { p.focus = Math.random() < .5 ? 'burger' : 'pizza'; if (p.ai) { p.style = pickStyle(p); if (Math.random() < .35) p.pivotAt = 5 + rnd(5); } }
  save(); step();
}
// central dispatcher: works out whose input is needed next
function step() {
  render();
  if (G.over) return;
  const ph = G.phase;
  if (ph === 'setupPlace' || ph === 'setupReserve' || ph === 'restructure' || ph === 'order' || ph === 'payday') {
    if (G.si >= G.seq.length) return nextPhase();
    if (ph === 'restructure' && onlineActive()) { onlineRestructureStep(); return; }
    const p = P(G.seq[G.si]);
    if (ph === 'payday' && !needPayday(p)) { autoPayday(p, p.ai); G.si++; return step(); }
    if (p.ai && (!onlineActive() || onlineRunner())) later(() => { aiAct(p, ph); G.si++; save(); step(); }, AI_DELAY);
    return;
  }
  if (ph === 'work') {
    if (G.ti >= G.order.length) return nextPhase();
    const p = P(G.order[G.ti]);
    if (!G.T || G.T.p !== p.i) {
      beginWork(p);
      if (!p.ai) { while (G.T.step < STEPS.length && !stepUseful(p, STEPS[G.T.step])) G.T.step++; if (G.T.step >= STEPS.length) return finishWork(); render(); }
    }
    if (p.ai && (!onlineActive() || onlineRunner())) later(() => { aiWork(p); finishWork(); }, AI_DELAY);
  }
}
function advance() { G.si++; UI = {}; save(); step(); }
function nextPhase() {
  const ph = G.phase;
  if (ph === 'setupPlace') { G.phase = 'setupReserve'; G.seq = [...G.order]; G.si = 0; return step(); }
  if (ph === 'setupReserve') { log('Reserve cards are face down beside the bank.'); return startRound(); }
  if (ph === 'restructure') {
    G.prevOrder = [...G.order];
    G.seq = [...G.players].sort((a, b) => (b.openSlots - a.openSlots) || (G.prevOrder.indexOf(a.i) - G.prevOrder.indexOf(b.i))).map(p => p.i);
    G.picks = {}; G.phase = 'order'; G.si = 0;
    log(`Order of business: ${G.seq.map(i => `${P(i).name} (${P(i).openSlots} open)`).join(', ')} choose in that order.`);
    return step();
  }
  if (ph === 'order') {
    G.order = Object.keys(G.picks).sort((a, b) => a - b).map(k => G.picks[k]);
    log(`Turn order: ${G.order.map(i => P(i).name).join(', ')}`);
    G.phase = 'work'; G.ti = 0; G.T = null; return step();
  }
  if (ph === 'work') { dinnertime(); return; }
  if (ph === 'payday') { endOfRound(); return; }
}
function startRound() {
  if (G.phase !== 'summary' && G.phase !== 'setupReserve') return;
  G.round++;
  if (G.nextCeo) { G.ceoSlots = G.nextCeo; G.nextCeo = null; log(`CEOs now have ${G.ceoSlots} slots.`); for (const p of G.players) p.assign = null; }
  for (const p of G.players) if (p.ai && p.pivotAt === G.round) { p.pivoted = G.round; p.style0 = p.style; p.style = pickStyle(p, p.style); }
  G.summary = null; G.phase = 'restructure'; G.seq = [...G.order]; G.si = 0;
  for (const p of G.players) p.recDisc = 0;
  log(`— Turn ${G.round} —`);
  save(); step();
}

// ---------------- working 9 to 5
function beginWork(p) {
  const w = working(p);
  const basic = w.filter(e => e.t === 'ceo' || e.t === 'recruit').reduce((s, e) => s + E[e.t].hire, 0);
  const mgrH = w.filter(e => E[e.t].disc).reduce((s, e) => s + E[e.t].hire, 0);
  G.T = {p:p.i, step:0, hiresBasic:basic, hiresMgr:mgrH, hired:0,
    trainers:w.filter(e => E[e.t].train).map(e => ({u:e.u, cap:E[e.t].train, used:0, tg:{}})), trainedBy:{},
    mktDone:[], kitchen:{}, buyers:{}, nbdDone:[], restDone:[], firstRest:!G.rests.some(r => r.o === p.i)};
  for (const e of w) if (e.t === 'kt') G.T.kitchen[e.u] = p.focus || 'burger';
  UI = {mk:{}};
  log(`${p.name} is working.`, p.i);
}
const curP = () => P(G.order[G.ti]);
function hiresLeft() { return G.T.hiresBasic + G.T.hiresMgr; }
function hire(p, t) {
  const T = G.T; if (hiresLeft() <= 0 || !E[t].entry || !canTake(p, t)) return false;
  const from = T.hiresBasic > 0 ? 'basic' : 'mgr';
  if (from === 'basic') T.hiresBasic--; else T.hiresMgr--;
  const before = p.emps.map(x => x.u), had = has(p, 'hire3');
  const e = addEmp(p, t); T.hired++; st(p).hires++; log(`${p.name} hired a ${E[t].n}`, p.i);
  if (T.hired >= 3) achieve(p, 'hire3');
  const rec = {u:e.u, t, from, ms:false, bonus:[]};
  if (!had && has(p, 'hire3')) { rec.ms = true; rec.bonus = p.emps.filter(x => !before.includes(x.u) && x.u !== e.u).map(x => x.u); }
  (T.hiredList = T.hiredList || []).push(rec);
  return true;
}
function undoHire(p, u) {
  const T = G.T; if (!T || !T.hiredList || stepName() !== 'recruit') return false;
  const i = T.hiredList.findIndex(r => r.u === u); if (i < 0) return false;
  const rec = T.hiredList[i], e = p.emps.find(x => x.u === u);
  if (!e || e.st !== 'beach' || e.t !== rec.t) return false;
  p.emps = p.emps.filter(x => x !== e); G.supply[e.t]++; st(p).hires--;
  if (rec.from === 'basic') T.hiresBasic++; else T.hiresMgr++;
  T.hired--; T.hiredList.splice(i, 1);
  log(`${p.name} undid hiring a ${E[e.t].n}`, p.i);
  if (rec.ms && T.hired >= 3 && T.hiredList.length) { const last = T.hiredList[T.hiredList.length - 1]; last.ms = true; last.bonus = rec.bonus; rec.ms = false; }
  const msRec = rec.ms ? rec : T.hiredList.find(r => r.ms);
  if (msRec && T.hired < 3) {
    p.ms = p.ms.filter(k => k !== 'hire3');
    if (!G.players.some(o => has(o, 'hire3'))) delete G.claimed.hire3;
    for (const b of msRec.bonus) { const x = p.emps.find(y => y.u === b); if (x && x.st === 'beach' && x.t === 'mt') { p.emps = p.emps.filter(y => y !== x); G.supply.mt++; } }
    msRec.ms = false; msRec.bonus = [];
    log(`${p.name} no longer has 3 hires this turn, so “${MS.hire3.n}” and its 2 free trainees were handed back`, p.i);
  }
  bump(); return true;
}
function uiUndoHire(u) { undoHire(curP(), u); save(); render(); }

function trainerFor(p, u) {
  const T = G.T, combo = has(p, 'salary20');
  const by = T.trainedBy[u] || [];
  if (!combo && by.length) { const tr = T.trainers.find(t => t.u === by[0]); return tr && tr.used < tr.cap ? tr : null; }
  const free = T.trainers.filter(t => t.used < t.cap && (combo || !Object.keys(t.tg).length || t.cap > 1));
  free.sort((a, b) => (a.cap - a.used) - (b.cap - b.used));
  return free.find(t => combo || !Object.keys(t.tg).some(x => +x !== u) || t.cap - t.used >= 1) || null;
}
function train(p, u, to) {
  const e = p.emps.find(e => e.u === u); if (!e || e.st !== 'beach' || !(E[e.t].up || []).includes(to) || !canTake(p, to)) return false;
  const tr = trainerFor(p, u); if (!tr) return false;
  tr.used++; tr.tg[u] = (tr.tg[u] || 0) + 1; G.T.trainedBy[u] = [...new Set([...(G.T.trainedBy[u] || []), tr.u])];
  G.supply[e.t]++; G.supply[to]--; st(p).trains++; log(`${p.name} trained a ${E[e.t].n} into a ${E[to].n}`, p.i); e.t = to;
  achieve(p, 'train'); return true;
}
function trainOptions(p) {
  const o = [];
  for (const e of p.emps) if (e.st === 'beach' && E[e.t].up) for (const to of E[e.t].up) if (canTake(p, to) && trainerFor(p, e.u)) o.push({u:e.u, from:e.t, to});
  return o;
}
function produce(p) {
  const T = G.T, made = inv0();
  for (const e of working(p)) {
    const d = E[e.t];
    if (d.make) made[d.good || T.kitchen[e.u] || 'burger'] += d.make;
    if (d.buy) {
      const ch = T.buyers[e.u];
      if (d.buy.any) { const g = ch || 'soda'; made[g] += buyerPer(p, e.t); }
      else if (ch) for (const g in ch.got) made[g] += ch.got[g];
    }
  }
  for (const g of GOODS) p.inv[g] += made[g];
  if (made.burger) achieve(p, 'pburger');
  if (made.pizza) achieve(p, 'ppizza');
  const s = fmtGoods(made); if (s) log(`${p.name} got ${s}`, p.i);
}
function stepName() { return STEPS[G.T.step]; }
function nextStep() {
  const p = curP();
  if (stepName() === 'food') produce(p);
  G.T.step++; UI.mode = null; UI.pend = null;
  if (G.T.step >= STEPS.length) return finishWork();
  if (!stepUseful(p, stepName())) return nextStep();
  save(); render();
}
function stepUseful(p, s) {
  const w = working(p);
  if (s === 'recruit') return hiresLeft() > 0;
  if (s === 'train') return G.T.trainers.length > 0;
  if (s === 'market') return w.some(e => E[e.t].mk);
  if (s === 'food') return w.some(e => E[e.t].make || E[e.t].buy);
  if (s === 'houses') return w.some(e => E[e.t].house);
  if (s === 'rests') return w.some(e => E[e.t].rest) || G.T.firstRest;
  return true;
}
function finishWork() {
  const p = curP(), T = G.T;
  if (T.step < 4) { while (G.T.step < 3) G.T.step++; produce(p); }
  p.recDisc = Math.min(T.hiresMgr, hiresLeft());
  G.ti++; G.T = null; UI = {}; save(); step();
}
function nbdHouse(p, u, x, y, g) {
  if (G.T.nbdDone.includes(u) || !areaFree(x, y, 2, 2) || !cells(x, y, 2, 2).some(([a, b]) => adjRoad(a, b))) return false;
  if (!g || !areaFree(g.x, g.y, g.w, g.h) || cells(g.x, g.y, g.w, g.h).some(([a, b]) => a >= x && a < x + 2 && b >= y && b < y + 2)) return false;
  const h = addHouse(x, y, g, true); h.num = Math.max(...G.houses.map(h => h.num || 0)) + 1;
  G.T.nbdDone.push(u); bump(); log(`${p.name} built house ${h.num} with a garden`, p.i); return true;
}
function nbdGarden(p, u, h, g) {
  if (G.T.nbdDone.includes(u) || h.garden || !areaFree(g.x, g.y, g.w, g.h)) return false;
  h.garden = g; for (const [a, b] of cells(g.x, g.y, g.w, g.h)) G.sq[b][a] = {k:'garden', h:h.id};
  G.T.nbdDone.push(u); bump(); log(`${p.name} added a garden to house ${h.num}`, p.i); return true;
}

// ---------------- dinner, payday, marketing, cleanup
function bankPay(p, amt) {
  while (amt > 0) {
    if (G.breaks >= 2) { p.cash += amt; return; }
    if (G.bank >= amt) { G.bank -= amt; p.cash += amt; return; }
    p.cash += G.bank; amt -= G.bank; G.bank = 0; breakBank();
  }
}
function breakBank() {
  G.breaks++; (G.breakRounds = G.breakRounds || []).push(G.round);
  if (G.breaks === 1) {
    const vals = G.players.map(p => p.reserve), add = vals.reduce((a, b) => a + b, 0);
    const c = {}; vals.forEach(v => c[RESERVE[v]] = (c[RESERVE[v]] || 0) + 1);
    const best = Object.keys(c).map(Number).sort((a, b) => (c[b] - c[a]) || (b - a))[0];
    G.bank += add; G.nextCeo = best; G.reserveShown = true;
    log(`The bank broke! Reserve cards: ${G.players.map(p => `${p.name} $${p.reserve}`).join(', ')}. $${add} added. CEOs will have ${best} slots from next turn.`);
  } else { G.ending = true; log('The bank broke a second time. Dinner finishes with IOUs and the game ends.'); }
}
function dinnertime() {
  const S = {round:G.round, sales:[], earn:{}, pay:{}, waste:{}, added:0};
  const earn = {}; G.players.forEach(p => earn[p.i] = 0);
  for (const h of [...G.houses].sort((a, b) => a.num - b.num)) {
    if (!h.d.length) continue;
    const need = cnt(h.d); let best = null;
    for (const p of G.players) {
      if (!openRests(p).length || !Object.keys(need).every(g => p.inv[g] >= need[g])) continue;
      const dd = houseDist(p, h); if (dd === Infinity) continue;
      const c = price(p) + dd, wt = working(p).filter(e => e.t === 'waitress').length, o = G.order.indexOf(p.i);
      if (!best || c < best.c || (c === best.c && (wt > best.wt || (wt === best.wt && o < best.o)))) best = {p, c, wt, o, dd};
    }
    const dem = fmtGoods(need);
    if (!best) { S.sales.push({h:h.num, dem, none:true}); continue; }
    const p = best.p, unit = price(p) * (h.garden ? 2 : 1); let amt = 0;
    for (const g in need) {
      p.inv[g] -= need[g]; amt += need[g] * unit;
      if (g === 'burger' && has(p, 'mburger')) amt += 5 * need[g];
      if (g === 'pizza' && has(p, 'mpizza')) amt += 5 * need[g];
      if (DRINKS.includes(g) && has(p, 'mdrink')) amt += 5 * need[g];
    }
    earn[p.i] += amt; S.sales.push({h:h.num, dem, i:p.i, amt, unit, dd:best.dd});
    const T2 = st(p); T2.served++; for (const g in need) T2.items[g] += need[g]; if (T2.firstSale == null) T2.firstSale = G.round;
    h.d = [];
  }
  for (const p of G.players) {
    const wt = working(p).filter(e => e.t === 'waitress').length * (has(p, 'waitress') ? 5 : 3);
    let tot = earn[p.i] + wt; const cfo = cfoOn(p) ? Math.ceil(tot / 2) : 0; tot += cfo;
    S.earn[p.i] = {sales:earn[p.i], wt, cfo, tot};
    const T3 = st(p); T3.sales += earn[p.i]; T3.wt += wt; T3.cfo += cfo; T3.bestDinner = Math.max(T3.bestDinner, tot);
    if (tot) bankPay(p, tot);
  }
  for (const p of G.players) { if (p.cash >= 20) achieve(p, 'cash20'); if (p.cash >= 100) achieve(p, 'cash100'); }
  G.summary = S;
  if (G.ending) { endGame(); return; }
  G.phase = 'payday'; G.seq = [...G.order]; G.si = 0; UI = {};
  save(); step();
}
function needPayday(p) { return !p.ai && (salaryInfo(p).n > 0 || (has(p, 'cash100') && owns(p, 'cfo'))); }
function payNow(p) {
  if (has(p, 'cash100')) { const c = p.emps.find(e => e.t === 'cfo'); if (c) fireEmp(p, c.u, 'CEO now acts as CFO'); }
  let si = salaryInfo(p);
  if (p.cash < si.due) {
    const order = p.emps.filter(e => salaried(e.t) && e.st !== 'busy').sort((a, b) => (a.st === 'beach' ? 0 : 1) - (b.st === 'beach' ? 0 : 1));
    while (p.cash < salaryInfo(p).due && order.length) fireEmp(p, order.shift().u, 'could not pay');
    const busy = p.emps.filter(e => salaried(e.t) && e.st === 'busy');
    while (p.cash < salaryInfo(p).due && busy.length) fireEmp(p, busy.shift().u, 'could not pay');
    si = salaryInfo(p);
  }
  const paid = Math.min(p.cash, si.due); p.cash -= paid; G.bank += paid; st(p).paid += paid;
  if (paid >= 20) achieve(p, 'salary20');
  G.summary.pay[p.i] = {paid, gross:si.gross, disc:si.disc};
  if (paid) log(`${p.name} paid $${paid} in salaries`, p.i);
}
function autoPayday(p, ai) { if (ai) aiFireBeforePay(p); payNow(p); }
function endOfRound() {
  const S = G.summary;
  for (const c of [...G.camps].sort((a, b) => a.no - b.no)) {
    const o = P(c.o), k = c.type === 'radio' && has(o, 'radio') ? 2 : 1;
    for (const h of campHouses(c)) { const cap = h.garden ? 5 : 3; for (let i = 0; i < k && h.d.length < cap; i++) { h.d.push(c.g); S.added++; } }
    if (!c.eternal) { c.dur--; if (c.dur <= 0) { log(`${o.name}'s ${CAMPN[c.type].toLowerCase()} #${c.no} ran out`, o.i); removeCamp(c); } }
  }
  for (const p of G.players) {
    const tot = GOODS.reduce((s, g) => s + p.inv[g], 0); if (!tot) continue;
    st(p).waste += Math.max(0, tot - (G.round >= p.freezerFrom ? 10 : 0));
    if (G.round >= p.freezerFrom) { let keep = 10; for (const g of GOODS) { const k = Math.min(keep, p.inv[g]); keep -= k; if (p.inv[g] > k) S.waste[p.i] = (S.waste[p.i] || '') + ` ${p.inv[g] - k} ${GN[g].toLowerCase()}`; p.inv[g] = k; } }
    else { S.waste[p.i] = fmtGoods(p.inv); GOODS.forEach(g => p.inv[g] = 0); achieve(p, 'waste'); }
  }
  for (const r of G.rests) if (r.soon) { r.soon = false; bump(); }
  for (const k in G.claimed) G.msTaken[k] = 1; G.claimed = {};
  for (const p of G.players) st(p).cash.push(p.cash);
  G.phase = 'summary'; save(); render();
  if (G.players.every(p => p.ai)) later(startRound, 2200);
}
function endGame() {
  G.over = true; G.phase = 'over';
  const rank = [...G.players].sort((a, b) => (b.cash - a.cash) || (G.order.indexOf(a.i) - G.order.indexOf(b.i)));
  log(`Game over. ${rank[0].name} wins with $${rank[0].cash}.`);
  for (const p of G.players) st(p).cash.push(p.cash);
  G.report = buildReport(); saveHistory(onlineActive() ? {...G.report, meSeat:ONLINE.seat} : G.report); if (onlineActive()) ONLINE.savedReport = true;
  save(); render(); window.scrollTo && window.scrollTo(0, 0);
}

// ================================================================ AI
// Each computer player picks a game plan, and may change it partway through,
// so they don't play the same way every game.
const STYLES = {
  // a: extra hiring pull per entry role [bonus, stop once this many in that line, from turn]
  // t: extra pull when choosing what to train someone into
  balanced:{label:'Balanced', a:{}, t:{}},
  marketing:{label:'Marketing blitz', a:{mkt:[4, 5, 1]}, t:{campmgr:3, brandmgr:3, branddir:3}, camp:.6},
  chain:{label:'Restaurant chain', a:{mt:[3, 4, 1]}, t:{jvp:2, local:4.5, vp:1.5, regional:4}},
  discount:{label:'Price cutter', a:{pricing:[5, 3, 1], mt:[1.5, 3, 2]}, t:{discount:4.5, jvp:1.5}},
  luxury:{label:'Luxury and gardens', a:{mt:[3, 3, 1], waitress:[3.5, 3, 2]}, t:{luxury:5, nbd:3.5}, noCut:1},
  drinks:{label:'Drinks empire', a:{errand:[4.5, 3, 1]}, t:{cart:3.5, truck:3.5, zep:3}},
  staff:{label:'Big company', a:{recruit:[3, 3, 1], trainer:[3, 3, 1], mt:[2, 4, 2]}, t:{recmgr:3, hrdir:3, coach:3, guru:2.5, vp:1}},
};
function pickStyle(p, not) {
  const ks = Object.keys(STYLES).filter(k => k !== not);
  if (p.level === 'easy') return ks[rnd(ks.length)];
  const w = ks.map(k => k === 'balanced' ? 2 : 1), tot = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * tot; for (let i = 0; i < ks.length; i++) { r -= w[i]; if (r < 0) return ks[i]; } return ks[0];
}
const sty = p => STYLES[p.style] || STYLES.balanced;
const styK = p => ({easy:1, medium:.85, hard:.5})[p.level] || .85; // how strongly the plan bends decisions
function aiAct(p, ph) {
  const lv = p.level;
  if (ph === 'setupPlace') { const s = aiRestSpot(p, lv, setupFilter, 99); if (s) placeRestaurant(p, s.x, s.y, s.ent, false); return; }
  if (ph === 'setupReserve') { const r = Math.random(); p.reserve = lv === 'easy' ? [100, 200, 300][rnd(3)] : ['chain', 'staff'].includes(p.style) ? (r < .7 ? 300 : 200) : p.style === 'marketing' ? (r < .3 ? 100 : 200) : (r < .15 ? 100 : r < .7 ? 200 : 300); return; }
  if (ph === 'restructure') { applyStructure(p, aiStructure(p, lv)); return; }
  if (ph === 'order') { const free = [...Array(G.n).keys()].find(k => !(k in G.picks)); G.picks[free] = p.i; log(`${p.name} takes turn position ${free + 1}`, p.i); return; }
  if (ph === 'payday') { autoPayday(p, true); return; }
}
// generic evaluation helpers
function otherCost(p, h) {
  C.oc = C.oc && C.oc.ver === G.ver ? C.oc : {ver:G.ver, m:{}};
  const k = p.i + ':' + h.id; if (k in C.oc.m) return C.oc.m[k];
  let b = Infinity; for (const o of G.players) if (o !== p) b = Math.min(b, price(o) + houseDist(o, h));
  return (C.oc.m[k] = b);
}
function winDemand(p, g) {
  let n = 0;
  for (const h of G.houses) {
    let k = h.d.filter(x => x === g).length;
    for (const c of G.camps) if (c.o === p.i && c.g === g && campHousesC(c).includes(h)) k++;
    if (!k) continue;
    const m = price(p) + houseDist(p, h); if (m === Infinity) continue;
    if (m <= otherCost(p, h)) n += k;
  }
  return n;
}
function prodSet(p) {
  const s = new Set();
  for (const e of p.emps) {
    const d = E[e.t];
    if (d.make) s.add(d.good || p.focus);
    if (d.buy) { if (d.buy.any) s.add(nearDrink(p) || 'soda'); else for (const o of routeOptions(p, e.t)) for (const g in o.got) s.add(g); }
  }
  return s;
}
function nearDrink(p) { const d = pdist(p); let best = null, bd = 99; for (const s of G.drinks) { const x = distTo(d, [[s.x, s.y]]); if (x < bd) { bd = x; best = s.g; } } return best; }
function houseVal(p, h, g, lv, ps) {
  const cap = h.garden ? 5 : 3; let proj = h.d.length; for (const c of G.camps) if (campHousesC(c).includes(h)) proj += 1;
  const room = cap - proj; if (room <= 0) return 0;
  const goods = new Set([...h.d, g]), compat = [...goods].every(x => ps.has(x)), d = houseDist(p, h);
  if (d === Infinity) return 0;
  const mult = h.garden ? 1.8 : 1;
  const base = (compat ? 1 : 0.25) * (3 / (2 + d)) * mult; if (lv !== 'hard') return base;
  { const m = price(p) + d, b = otherCost(p, h); return base * (m < b ? 1.3 : m === b ? .8 : .4); }
  if (!compat) return 0.08;
  const m = price(p) + d; const b = otherCost(p, h);
  return (m < b ? 1 : m === b ? 0.35 : 0.05) * (0.5 + 0.5 * room / cap) * mult;
}
function aiEmpScore(p, e, lv) {
  const d = E[e.t], r = G.round, dem = G.houses.some(h => h.d.length) || G.camps.some(c => c.o === p.i);
  if (d.hire) return d.disc ? 6 : (r <= 8 ? 7 : 3);
  if (d.train) return (p.emps.some(x => x.st === 'beach' && E[x.t].up) || r < 8) ? 6.5 : 1;
  if (d.make) { if (lv === 'hard') { const g = d.good || p.focus; const w = winDemand(p, g) + (d.good ? 0 : winDemand(p, g === 'burger' ? 'pizza' : 'burger')); return w > 0 ? 8 + Math.min(d.make, w) : dem ? 6 + d.make * .5 : 2.5; } return dem ? 7 + d.make : 2.5; }
  if (d.buy) { const opts = d.buy.any ? [1] : routeOptions(p, e.t); if (!opts.length) return 0; if (lv === 'hard') { const w = DRINKS.reduce((s, g) => s + winDemand(p, g), 0); return w > 0 ? 7.5 : dem ? 3.5 : 1; } return dem ? 5 : 1.5; }
  if (d.mk) return d.mk.some(k => freeCampTiles(k).length) ? 9 + d.dur : 0;
  if (d.price) { if (lv === 'hard') { const g = estRev(p, d.price) - estRev(p, 0); return (d.price < 0 && !G.msTaken.price && !has(p, 'price')) ? 4 : g > 0 ? 3 + g / 5 : 0; } return d.price < 0 ? 3 : 2; }
  if (d.wait) return dem ? 5 : 2;
  if (d.cfo) return 8;
  if (d.house) return 3;
  if (d.rest) return G.rests.filter(x => x.o === p.i).length < 3 ? 6 : 2.5;
  return 1;
}
function estRev(p, delta) {
  let rev = 0; const bp = Math.max(0, 10 - (has(p, 'price') ? 1 : 0) + delta), ps = prodSet(p);
  for (const h of G.houses) {
    if (!h.d.length || !h.d.every(g => ps.has(g))) continue;
    const m = bp + houseDist(p, h); let b = Infinity; for (const o of G.players) if (o !== p) b = Math.min(b, price(o) + houseDist(o, h));
    if (m < b) rev += h.d.length * bp * (h.garden ? 2 : 1);
  }
  return rev;
}
function aiStructure(p, lv) {
  const c = p.emps.filter(e => e.t !== 'ceo' && e.st !== 'busy');
  const a = {}; c.forEach(e => a[e.u] = 'beach');
  if (lv === 'easy' && Math.random() < .6) {
    const mg = shuffle(c.filter(e => isMgr(e.t))), st = shuffle(c.filter(e => !isMgr(e.t)));
    let ceo = 0; const room = [];
    for (const m of mg) if (ceo < G.ceoSlots - 1 || (ceo < G.ceoSlots && st.length > G.ceoSlots)) { a[m.u] = 'ceo'; ceo++; room.push([m.u, E[m.t].slots]); }
    for (const e of st) { const r = room.find(x => x[1] > 0); if (r) { a[e.u] = r[0]; r[1]--; } else if (ceo < G.ceoSlots) { a[e.u] = 'ceo'; ceo++; } }
    return a;
  }
  const mg = c.filter(e => isMgr(e.t)).sort((x, y) => E[y.t].slots - E[x.t].slots);
  const st = c.filter(e => !isMgr(e.t)).map(e => ({e, s:aiEmpScore(p, e, lv === 'hard' ? 'medium' : lv) + Math.random() * AIL[lv].noise * .3})).filter(o => o.s > .6).sort((x, y) => y.s - x.s);
  let best = null;
  for (let k = 0; k <= Math.min(mg.length, G.ceoSlots); k++) {
    const ms = mg.slice(0, k), cap = G.ceoSlots - k + ms.reduce((s, e) => s + E[e.t].slots, 0);
    const take = st.slice(0, cap), v = take.reduce((s, o) => s + o.s, 0) - k * .01;
    if (!best || v > best.v) best = {v, ms, take};
  }
  const room = best.ms.map(m => [m.u, E[m.t].slots]);
  for (const m of best.ms) a[m.u] = 'ceo';
  let ceo = best.ms.length;
  for (const o of best.take) { const r = room.find(x => x[1] > 0); if (r) { a[o.e.u] = r[0]; r[1]--; } else if (ceo < G.ceoSlots) { a[o.e.u] = 'ceo'; ceo++; } }
  return a;
}
function aiHireChoice(p, lv) {
  const av = ENTRY.filter(t => canTake(p, t)); if (!av.length) return null;
  const idle = p.emps.filter(e => e.st === 'beach' && E[e.t].entry).length;
  if (idle >= (lv === 'easy' ? 8 : lv === 'medium' ? 5 : 4)) return null;
  if (lv === 'easy' && Math.random() < .5) return av[rnd(av.length)];
  const L = {}; p.emps.forEach(e => { L[e.t] = (L[e.t] || 0) + 1; });
  const g = (...ts) => ts.reduce((s, t) => s + (L[t] || 0), 0), r = G.round;
  const staff = p.emps.filter(e => e.t !== 'ceo' && !isMgr(e.t)).length;
  const cap = G.ceoSlots + p.emps.filter(e => isMgr(e.t)).reduce((s, e) => s + E[e.t].slots - 1, 0);
  const drinkNear = G.drinks.some(s => distTo(pdist(p), [[s.x, s.y]]) <= 2);
  const w = {
    recruit: g('recruit', 'recmgr', 'hrdir') < 1 ? 10 : (g('recruit') < 2 && r < 6 ? 5 : .5),
    trainer: g('trainer', 'coach', 'guru') < 1 ? (r >= 1 ? 8.5 : 5) : (g('trainer', 'coach', 'guru') < 2 && r < 8 ? 3 : .3),
    mt: staff + 1 > cap ? 8 : (g('mt', 'jvp', 'vp', 'svp', 'evp') < 2 ? 4.5 : 1.5),
    kt: g('kt', 'bcook', 'pcook', 'bchef', 'pchef') < 1 ? 9 : g('kt', 'bcook', 'pcook', 'bchef', 'pchef') < 2 ? 6 : 1.5,
    mkt: g('mkt', 'campmgr', 'brandmgr', 'branddir') < 1 ? 9 : g('mkt', 'campmgr', 'brandmgr', 'branddir') < (lv === 'hard' ? 4 : 3) ? (lv === 'hard' ? 6.5 : 4.5) : 1,
    errand: drinkNear ? (g('errand', 'cart', 'truck', 'zep') < 1 ? (r >= 2 ? 5 : 2) : g('errand', 'cart', 'truck', 'zep') < 2 ? 1.5 : .2) : (g('errand') < 1 && r >= 3 ? 2 : 0),
    waitress: g('waitress') < 1 && r >= 3 ? 4 : (g('waitress') < 2 && r >= 5 ? 2 : 0),
    pricing: g('pricing', 'discount') < 1 && r >= 2 ? (lv === 'hard' ? 4 : 2) : 0
  };
  const S = sty(p), line = t => p.emps.filter(e => E[e.t].line === E[t].line).length;
  for (const t in S.a) { const [b, cap, from] = S.a[t]; if (t in w && r >= from && line(t) < cap) w[t] = Math.max(w[t], 0) + b * styK(p); }
  if (S.noCut) w.pricing = 0;
  let best = null;
  for (const t in w) { if (!canTake(p, t) || w[t] <= 0) continue; const s = w[t] + Math.random() * AIL[lv].noise; if (!best || s > best.s) best = {t, s}; }
  return best && best.t;
}
function aiTrainChoice(p, lv) {
  const opts = trainOptions(p); if (!opts.length) return null;
  if (lv === 'easy') return Math.random() < .7 ? opts[rnd(opts.length)] : null;
  const r = G.round, si = salaryInfo(p), est = estRev(p, 0);
  const staff = p.emps.filter(e => e.t !== 'ceo' && !isMgr(e.t)).length;
  const cap = G.ceoSlots + p.emps.filter(e => isMgr(e.t)).reduce((s, e) => s + E[e.t].slots - 1, 0);
  const tight = staff >= cap - 1, discOK = !G.msTaken.train || has(p, 'train');
  const idleSal = p.emps.filter(e => e.st === 'beach' && salaried(e.t) && (e.idle || 0) >= 1).length;
  if (idleSal >= 2) return null;
  let best = null;
  for (const o of opts) {
    const newSal = !salaried(o.from) && salaried(o.to);
    if (newSal && p.cash + est + (discOK ? 15 : 0) < si.due + 5) continue;
    let v = 1;
    switch (o.to) {
      case 'bcook': case 'pcook': v = E[o.to].good === p.focus ? 8 : 3; break;
      case 'bchef': case 'pchef': v = 7; break;
      case 'jvp': v = tight ? 7 : 2.5; break;
      case 'vp': v = tight ? 6 : 2; break;
      case 'svp': v = tight ? 4.5 : 1.5; break;
      case 'evp': v = 3; break;
      case 'recmgr': v = r < 8 ? 4 : 1.5; break;
      case 'hrdir': v = r < 10 ? 3 : 1; break;
      case 'coach': v = 2.5; break;
      case 'guru': v = 2; break;
      case 'campmgr': v = 6; break;
      case 'brandmgr': v = 4.5; break;
      case 'branddir': v = 4; break;
      case 'cart': v = 4.5; break;
      case 'truck': v = 3.5; break;
      case 'zep': v = 3; break;
      case 'local': v = G.rests.filter(x => x.o === p.i).length < 3 && r >= 3 ? 5 : 1; break;
      case 'regional': v = 4; break;
      case 'cfo': v = r >= 3 ? (lv === 'hard' ? 6 : 3.5) : 0; break;
      case 'nbd': v = lv === 'hard' ? 2.5 : 1.5; break;
      case 'discount': v = lv === 'hard' ? 2.5 : 1.5; break;
      case 'luxury': v = lv === 'hard' && r > 5 ? 2.5 : .5; break;
    }
    if (!discOK && newSal && G.round < 3) v -= 1;
    v += (sty(p).t[o.to] || 0) * styK(p);
    v += Math.random() * AIL[lv].noise;
    if (!best || v > best.v) best = {...o, v};
  }
  return best && best.v > 1.2 ? best : null;
}
function aiRestSpot(p, lv, filter, maxD) {
  const spots = restSpots(filter); if (!spots.length) return null;
  if (lv === 'easy' && Math.random() < .55) { const s = spots[rnd(spots.length)]; const e = s.ents[rnd(s.ents.length)]; return {x:s.x, y:s.y, ent:{x:e[0], y:e[1]}}; }
  const others = G.players.filter(o => o !== p);
  let best = null;
  for (const s of spots) for (const [ex, ey] of s.ents.slice(0, 2)) {
    const d = bfs(roadsNextTo([[ex, ey]]));
    let v = 0;
    for (const h of G.houses) {
      const hd = distTo(d, houseCells(h)); if (hd > 4) continue;
      let w = 3 / (1 + hd) * (h.garden ? 1.6 : 1);
      const mine = G.rests.some(r => r.o === p.i) ? houseDist(p, h) : 99; if (mine <= hd) w *= .15;
      if (lv === 'hardx') { let ob = 99; for (const o of others) ob = Math.min(ob, houseDist(o, h)); if (ob < hd) w *= .3; else if (ob === hd) w *= .6; }
      v += w;
    }
    for (const sr of G.drinks) { const x = distTo(d, [[sr.x, sr.y]]); if (x <= 2) v += .5 / (1 + x); }
    v += Math.random() * (lv === 'hard' ? (G.round ? .05 : .2) : .5);
    if (!best || v > best.v) best = {x:s.x, y:s.y, ent:{x:ex, y:ey}, v};
  }
  return best;
}
function aiCampaign(p, lv, e) {
  const d = E[e.t], ps = prodSet(p); let goods = [...ps]; if (!goods.length) goods = [p.focus];
  let best = null;
  const tryOpt = (no, type, g, pos, houses) => {
    let s = 0; for (const h of houses) s += houseVal(p, h, g, lv, ps);
    if (FOOD.includes(g)) s *= 1.15;
    if (type === 'radio' && has(p, 'radio')) s *= 1.6;
    s += Math.random() * (lv === 'hard' ? .01 : lv === 'medium' ? .9 : 2);
    if (!best || s > best.s) best = {s, no, g, pos};
  };
  for (const type of d.mk) {
    const tl = freeCampTiles(type); if (!tl.length) continue;
    if (type === 'airplane') { for (const t of tl) for (const b of airBands(t.w)) for (const g of goods) tryOpt(t.no, type, g, b, campHouses({type, ...b})); continue; }
    const t = tl[0], sq = campSquares(p, d.range);
    for (const [x, y] of sq) { const hs = campHouses({type, x, y}); if (!hs.length) continue; for (const g of goods) tryOpt(t.no, type, g, {x, y}, hs); }
  }
  if (!best || best.s < (lv === 'hard' ? .05 : .25) * (sty(p).camp || 1)) return null;
  return {...best, dur:d.dur};
}
function aiWork(p) {
  const lv = p.level, T = G.T;
  if (T.firstRest) { const s = aiRestSpot(p, lv, null, 99); if (s) placeRestaurant(p, s.x, s.y, s.ent, false); T.firstRest = false; }
  let guard = 0;
  while (hiresLeft() > 0 && guard++ < 12) { const t = aiHireChoice(p, lv); if (!t || !hire(p, t)) break; }
  guard = 0;
  while (guard++ < 12) { const c = aiTrainChoice(p, lv); if (!c || !train(p, c.u, c.to)) break; }
  for (const e of working(p).filter(e => E[e.t].mk)) { const c = aiCampaign(p, lv, e); if (c) placeCamp(p, e.u, c.no, c.g, c.dur, c.pos); }
  for (const e of working(p)) {
    if (e.t === 'kt') { const b = winDemand(p, 'burger'), z = winDemand(p, 'pizza'); T.kitchen[e.u] = lv === 'easy' ? (Math.random() < .5 ? 'burger' : 'pizza') : b === z ? p.focus : b > z ? 'burger' : 'pizza'; }
    if (E[e.t].buy) {
      if (E[e.t].buy.any) { const w = DRINKS.map(g => [g, winDemand(p, g)]).sort((a, b) => b[1] - a[1]); T.buyers[e.u] = w[0][1] > 0 ? w[0][0] : (nearDrink(p) || 'soda'); }
      else { const o = routeOptions(p, e.t); if (o.length) { const val = x => DRINKS.reduce((s, g) => s + (x.got[g] || 0) * (1 + winDemand(p, g)), 0); o.sort((a, b) => val(b) - val(a)); T.buyers[e.u] = o[lv === 'easy' ? rnd(o.length) : 0]; } }
    }
  }
  T.step = 3; produce(p); T.step = 4;
  for (const e of working(p).filter(e => E[e.t].house)) aiNbd(p, lv, e);
  for (const e of working(p).filter(e => E[e.t].rest)) {
    if (G.rests.filter(r => r.o === p.i).length >= 3) continue;
    const reg = e.t === 'regional', s = aiRestSpot(p, lv, reg ? null : localFilter(p), 99);
    if (s) { placeRestaurant(p, s.x, s.y, s.ent, !reg); T.restDone.push(e.u); }
  }
  T.step = STEPS.length;
}
function aiNbd(p, lv, e) {
  let best = null;
  for (const h of G.houses) {
    if (h.garden) continue; const gs = gardenOpts(h); if (!gs.length) continue;
    const d = houseDist(p, h); if (d === Infinity) continue;
    let b = Infinity; for (const o of G.players) if (o !== p) b = Math.min(b, price(o) + houseDist(o, h));
    const v = (price(p) + d < b ? 3 : .5) / (1 + d) + h.d.length * .5;
    if (!best || v > best.v) best = {v, h, g:gs[0]};
  }
  if (best && best.v > .4) nbdGarden(p, e.u, best.h, best.g);
}
function aiFireBeforePay(p) {
  const lv = p.level; if (lv === 'easy') return;
  for (const e of [...p.emps]) if (e.st === 'beach' && salaried(e.t) && (e.idle || 0) >= 3) fireEmp(p, e.u, 'idle on the beach');
  const si = salaryInfo(p); if (p.cash >= si.due + (lv === 'hard' ? 10 : 0)) return;
  const bench = p.emps.filter(e => e.st === 'beach' && salaried(e.t)).map(e => ({e, s:aiEmpScore(p, e, lv)})).sort((a, b) => a.s - b.s);
  for (const o of bench) { if (p.cash >= salaryInfo(p).due) break; if (o.s < 6) fireEmp(p, o.e.u, 'cutting costs'); }
}

// ================================================================ STRATEGY COACH
// ---------------- helpers for advice
function cntType(p, ...ts) { return p.emps.filter(e => ts.includes(e.t)).length; }
function lineCount(p, line) { return p.emps.filter(e => E[e.t].line === line).length; }
function msOpen(k) { return !G.msTaken[k] && !G.players.some(o => has(o, k)); }
function wonDemand(p) {
  const out = inv0(); let houses = 0;
  for (const h of G.houses) {
    if (!h.d.length) continue;
    const d = houseDist(p, h); if (d === Infinity) continue;
    const m = price(p) + d; let b = Infinity;
    for (const o of G.players) if (o !== p) b = Math.min(b, price(o) + houseDist(o, h));
    if (m <= b) { houses++; for (const g of h.d) out[g]++; }
  }
  return {out, houses};
}
function capRoom(p) {
  const staff = p.emps.filter(e => e.t !== 'ceo' && !isMgr(e.t) && e.st !== 'busy').length;
  const cap = G.ceoSlots + p.emps.filter(e => isMgr(e.t)).reduce((s, e) => s + E[e.t].slots - 1, 0);
  return cap - staff;
}

// ---------------- the tips (one short title + up to 3 bullets)
function coachTip(p) {
  const ph = G.phase, r = G.round;
  if (ph === 'setupPlace') return ['Where to open', [
    'Look for a spot with several houses only 0–1 tile borders away by road.',
    'Drink sources nearby help later when you hire drink buyers.',
    'Don\'t crowd a rival: you\'d split the same houses.']];
  if (ph === 'setupReserve') return ['Reserve card', [
    'This secretly votes on game length and CEO size after the bank first breaks.',
    '$100 = shorter game, CEO drops to 2 slots. $300 = longer game, CEO grows to 4.',
    'Not sure yet? $200 keeps things as they are.']];
  if (ph === 'restructure') {
    const t = [];
    if (r === 1 || p.emps.length === 1) return ['Turn ' + r + ': just you', ['Only your CEO works now. Lock in; the CEO hires 1 person this turn.', 'Every company starts tiny. The first few turns are about building the team, not earning money.']];
    const beachIdle = p.emps.filter(e => e.st === 'beach' && e.t !== 'ceo').length;
    const hasMgrIdle = p.emps.some(e => isMgr(e.t) && e.st === 'beach');
    if (hasMgrIdle) t.push('A Management Trainee under the CEO gives 2 more slots. Use one once your CEO\'s 3 slots fill.');
    if (beachIdle) t.push('Anyone left on the beach does nothing this turn, but only beach staff can be trained.');
    t.push('Fewer workers = more open slots = you pick turn order first. Balance it.');
    if (cntType(p, 'recruit', 'recmgr', 'hrdir') && r <= 6) t.push('Keep recruiters working early: more hires each turn compounds fast.');
    return ['Who works this turn?', t.slice(0, 3)];
  }
  if (ph === 'order') return ['Turn order', [
    'Going first: you hire, train and grab campaign tiles before rivals, and you win price ties.',
    'Going later lets you react, e.g. market where rivals can\'t serve.',
    'Most players take position 1 unless they have a reason not to.']];
  if (ph === 'work' && G.T && G.T.p === p.i) {
    const s = stepName(), t = [];
    if (s === 'recruit') {
      if (r === 1) return ['First hire', ['Strong openings: a Recruiting Girl (an extra hire every turn) or a Trainer (go for “First to train”: $15 off salaries forever).', 'You can\'t sell anything yet, so build capacity first.']];
      if (!lineCount(p, 'kitchen')) t.push('No kitchen yet. You can\'t sell food without a Kitchen Trainee.');
      if (!lineCount(p, 'mkt')) t.push('No marketing yet. Houses only want food after a campaign. Hire a Marketing Trainee.');
      if (!cntType(p, 'trainer', 'coach', 'guru')) t.push('A Trainer turns cheap hires into strong staff (cooks, managers, marketers).');
      if (capRoom(p) <= 1) t.push('Your structure is nearly full. A Management Trainee becomes a manager with 2 slots.');
      if (hiresLeft() >= 3 && msOpen('hire3')) t.push('Hiring 3 this turn earns “First to hire 3”: two free Management Trainees.');
      if (!t.length) t.push('Hire for next turn\'s plan: waitresses add $3 each and win ties; a Pricing Manager makes you cheaper.');
      return ['Recruit', t.slice(0, 3)];
    }
    if (s === 'train') {
      if (msOpen('train')) t.push('Training anyone now earns “First to train”: $15 off salaries every payday.');
      t.push('Trained staff cost $5 a turn, even on the beach. Only train what you\'ll put to work soon.');
      if (cntType(p, 'kt')) t.push('Kitchen Trainee → Burger/Pizza Cook triples output. Pick one food and focus.');
      else if (cntType(p, 'mt')) t.push('Management Trainee → Junior VP (3 slots) grows your company, or train into specialists like Local Manager later.');
      else if (cntType(p, 'mkt')) t.push('Marketing Trainee → Campaign Manager unlocks mailboxes, which reach a whole block.');
      return ['Train', t.slice(0, 3)];
    }
    if (s === 'market') {
      const ps = prodSet(p);
      if (msOpen('billboard')) t.push('“First billboard” is huge: your campaigns become permanent and marketeers stop costing salary.');
      t.push('Advertise near houses that are closer to you than to rivals. A house only buys if one chain has everything it wants.');
      if (ps.size) t.push(`Market what you can make: you can supply ${[...ps].map(g => GN[g].toLowerCase()).join(', ')}.`);
      else t.push('You can\'t make anything yet. That\'s fine: demand builds over a few turns, so start early.');
      return ['Marketing', t.slice(0, 3)];
    }
    if (s === 'food') {
      const w = wonDemand(p), want = GOODS.filter(g => w.out[g]).map(g => `${w.out[g]} ${GN[g].toLowerCase()}`).join(', ');
      t.push(want ? `Houses you'd win right now want: ${want}.` : 'No house you\'d win wants anything yet. Your campaigns add demand after dinner.');
      t.push('Leftovers are thrown away at clean-up (unless you own the freezer).');
      if (working(p).some(e => E[e.t].buy && !E[e.t].buy.any)) t.push('For buyers, pick the route whose drinks match what houses want.');
      return ['Food & drinks', t.slice(0, 3)];
    }
    if (s === 'houses') return ['Houses & gardens', ['A garden doubles what that house pays and lets it hold 5 demand.', 'Add gardens to houses you already win, not ones a rival is closer to.']];
    if (s === 'rests') return ['Restaurants', ['A new restaurant reaches new houses and makes you closer to old ones.', 'While a Local or Regional Manager works, every corner of your restaurants is an entrance (drive-in).']];
  }
  if (ph === 'payday') {
    const si = salaryInfo(p);
    return ['Payday', [
      `You owe $${si.due}.${p.cash < si.due ? ' You can\'t cover it, so fire someone you can spare or salaried staff will walk out.' : ''}`,
      'Fire trained staff who sat on the beach: they cost $5 a turn doing nothing.',
      msOpen('salary20') ? 'Paying $20+ in one payday earns “First to pay $20 in salaries”: stack trainers on one person.' : 'Entry-level staff are always free; keep them.']];
  }
  if (ph === 'summary') {
    const S = G.summary, mine = S.sales.filter(x => x.i === p.i).length, lost = S.sales.filter(x => !x.none && x.i !== p.i).length, none = S.sales.filter(x => x.none).length;
    const t = [];
    if (mine) t.push(`You served ${mine} house${mine > 1 ? 's' : ''}. Keep feeding them: marketed houses keep wanting more.`);
    if (lost) t.push('Houses that went to rivals were cheaper for them (price + distance). Get closer or lower your price.');
    if (none) t.push('Houses nobody could serve wanted a mix no one had. Match your production to campaigns.');
    if (G.breaks === 1) t.push('The bank has broken once. The next break ends the game, so cash in now rather than build for later.');
    if (!t.length) t.push('Early turns are slow for everyone. Hiring, training and first campaigns now pay off in a few turns.');
    return ['How did that go?', t.slice(0, 3)];
  }
  return null;
}
function coachHTML(p) {
  if (!G || !G.coach || UI.coachHide || !p) return '';
  const tip = coachTip(p); if (!tip) return '';
  return `<div class="tip"><button class="tx" title="Hide this tip" onclick="UI.coachHide=1;render()">×</button><b class="tt">Coach · ${tip[0]}</b><ul>${tip[1].map(x => `<li>${esc(x)}</li>`).join('')}</ul><button class="toff" onclick="G.coach=false;save();render()">Turn coach off</button></div>`;
}


// ================================================================ UI ACTIONS (human)
function uiSetAssign(u, v) { UI.assign[u] = v === 'beach' || v === 'ceo' ? v : +v; for (const k in UI.assign) if (UI.assign[k] === u && v !== 'ceo') UI.assign[k] = 'beach'; render(); }
function uiStructDone() { const p = onlineActive() ? me() : P(G.seq[G.si]); if (structCheck(p, UI.assign)) return; if (onlineActive()) { onlineSubmitStruct(p, UI.assign); return; } applyStructure(p, UI.assign); log(`${p.name} set up their company (${p.openSlots} open slots).`, p.i); advance(); }
function uiPickOrder(k) { const p = P(G.seq[G.si]); if (k in G.picks) return; G.picks[k] = p.i; log(`${p.name} takes turn position ${k + 1}`, p.i); advance(); }
function uiReserve(v) { const p = P(G.seq[G.si]); p.reserve = v; advance(); }
function uiHire(t) { hire(curP(), t); save(); render(); }
function uiTrain(u, to) { train(curP(), u, to); save(); render(); }
function uiNext() { nextStep(); }
function uiFinishWork() { finishWork(); }
function uiMkSet(u, f, v) { UI.mk[u] = UI.mk[u] || {}; UI.mk[u][f] = v; if (f === 'no') UI.pend = null; render(); }
function uiMkPick(u) { UI.mode = 'camp'; UI.camp = u; UI.pend = null; render(); scrollToBoard(); }
function uiKitchen(u, g) { G.T.kitchen[u] = g; save(); render(); }
function uiBuyer(u, k) { const p = curP(), e = p.emps.find(e => e.u === u); if (E[e.t].buy.any) G.T.buyers[u] = k; else { G.T.buyers[u] = routeOptions(p, e.t)[k]; UI.route = G.T.buyers[u].path; } save(); render(); }
function uiMode(m, extra) { UI.mode = m; UI.pend = null; Object.assign(UI, extra || {}); render(); scrollToBoard(); }
function uiCancel() { UI.mode = G.phase === 'setupPlace' ? 'rest' : null; UI.pend = null; render(); }
function uiCycle(k) { if (!UI.pend) return; UI.pend[k] = (UI.pend[k] + 1) % (k === 'oi' ? UI.pend.opts.length : UI.pend.opts[UI.pend.oi].ents.length); if (k === 'oi') UI.pend.ei = 0; render(); }
function uiCycleG() { if (!UI.pend) return; UI.pend.gi = (UI.pend.gi + 1) % UI.pend.gs.length; render(); }
function uiAir(d) { if (!UI.pend) return; UI.pend.dir = d; render(); }
function uiPass() { const p = P(G.seq[G.si]); log(`${p.name} passed on placing a restaurant and will place one in their first working phase.`, p.i); advance(); }
function scrollToBoard() { const b = $('.boardwrap'); if (b && b.scrollIntoView) b.scrollIntoView({behavior:'smooth', block:'start'}); }
function restFilterFor() {
  if (G.phase === 'setupPlace') return setupFilter;
  if (UI.mode === 'rest-local') return localFilter(curP());
  return null;
}
function tapSq(x, y) {
  if (!UI.mode || UI.handoff) return;
  const m = UI.mode;
  if (m === 'rest' || m === 'rest-local' || m === 'rest-regional' || m === 'rest-first') {
    const f = restFilterFor();
    const opts = restSpots(f).filter(s => x >= s.x && x < s.x + 2 && y >= s.y && y < s.y + 2);
    if (!opts.length) return;
    UI.pend = {opts, oi:0, ei:0}; render(); return;
  }
  if (m === 'move-pick') { const s = S(x, y); if (s && s.k === 'rest') { const r = G.rests.find(r => r.id === s.r); if (r && r.o === curP().i) { UI.moveRest = r.id; UI.mode = 'rest-regional'; UI.pend = null; render(); } } return; }
  if (m === 'camp') {
    const p = curP(), e = p.emps.find(e => e.u === UI.camp), mk = UI.mk[UI.camp], tile = G.campTiles.find(t => t.no === mk.no);
    if (tile.type === 'airplane') { UI.pend = {air:true, x, y, dir:(UI.pend && UI.pend.dir) || 'row'}; render(); return; }
    if (!campSquares(p, E[e.t].range).some(([a, b]) => a === x && b === y)) return;
    UI.pend = {x, y}; render(); return;
  }
  if (m === 'house') {
    const opts = [];
    for (let yy = y - 1; yy <= y; yy++) for (let xx = x - 1; xx <= x; xx++) {
      if (!areaFree(xx, yy, 2, 2) || !cells(xx, yy, 2, 2).some(([a, b]) => adjRoad(a, b))) continue;
      const h = {x:xx, y:yy}; const gs = [{x:xx - 1, y:yy, w:1, h:2}, {x:xx + 2, y:yy, w:1, h:2}, {x:xx, y:yy - 1, w:2, h:1}, {x:xx, y:yy + 2, w:2, h:1}].filter(g => areaFree(g.x, g.y, g.w, g.h));
      for (const g of gs) opts.push({x:xx, y:yy, g});
    }
    if (!opts.length) return;
    UI.pend = {hopts:opts, hi:0}; render(); return;
  }
  if (m === 'garden') {
    const s = S(x, y); if (!s || s.k !== 'house') return; const h = G.houses[s.h]; if (h.garden) return;
    const gs = gardenOpts(h); if (!gs.length) return; UI.pend = {h:h.id, gs, gi:0}; render(); return;
  }
}
function airBand() { const mk = UI.mk[UI.camp], tile = G.campTiles.find(t => t.no === mk.no), w = tile.w, c = UI.pend.dir === 'row' ? UI.pend.y : UI.pend.x, lim = UI.pend.dir === 'row' ? G.H : G.W; let i = c - Math.floor(w / 2); i = Math.max(0, Math.min(lim - w, i)); return {dir:UI.pend.dir, i, w}; }
function uiConfirm() {
  const m = UI.mode, pd = UI.pend; if (!pd) return;
  if (G.phase === 'setupPlace') { const o = pd.opts[pd.oi], e = o.ents[pd.ei]; placeRestaurant(P(G.seq[G.si]), o.x, o.y, {x:e[0], y:e[1]}, false); return advance(); }
  const p = curP();
  if (m === 'rest-first' || m === 'rest-local' || m === 'rest-regional') {
    const o = pd.opts[pd.oi], e = o.ents[pd.ei];
    if (m === 'rest-regional' && UI.moveRest != null) { const r = G.rests.find(r => r.id === UI.moveRest); removeRestaurant(r); log(`${p.name} moved a restaurant`, p.i); }
    placeRestaurant(p, o.x, o.y, {x:e[0], y:e[1]}, m === 'rest-local');
    if (m === 'rest-first') G.T.firstRest = false; else G.T.restDone.push(UI.restU);
    UI.moveRest = null;
  } else if (m === 'camp') {
    const mk = UI.mk[UI.camp], tile = G.campTiles.find(t => t.no === mk.no);
    placeCamp(p, UI.camp, mk.no, mk.g, mk.dur, tile.type === 'airplane' ? airBand() : {x:pd.x, y:pd.y});
  } else if (m === 'house') { const o = pd.hopts[pd.hi]; nbdHouse(p, UI.nbdU, o.x, o.y, o.g); }
  else if (m === 'garden') { nbdGarden(p, UI.nbdU, G.houses[pd.h], pd.gs[pd.gi]); }
  UI.mode = null; UI.pend = null; save(); render();
}
function uiFire(u) { UI.fire = UI.fire || {}; UI.fire[u] = !UI.fire[u]; render(); }
function uiPayDone() {
  const p = P(G.seq[G.si]); for (const u in UI.fire || {}) if (UI.fire[u]) fireEmp(p, +u, 'your choice');
  payNow(p); advance();
}
function uiHandoff() { UI.handoff = false; UI.lastHuman = UI.who; render(); }
function uiQuit() { if (ONLINE) { const over = G && G.over; onlineLeave(); if (over) { try { localStorage.removeItem(ROOM_KEY); } catch (e) {} } return; } RUN++; G = null; UI = {}; render(); }

// ================================================================ RENDER
let ZOOM = null;
function autoSize() { return Math.max(18, Math.min(34, Math.floor((Math.min(window.innerWidth, 900) - 30) / G.W))); }
function uiZoom(d) {
  const cur = ZOOM || autoSize();
  ZOOM = d === 0 ? null : Math.max(14, Math.min(52, cur + d));
  render();
}

function activeHuman() {
  if (!G || G.over) return null;
  if (onlineActive()) return onlineActiveHuman();
  const ph = G.phase;
  if (['setupPlace', 'setupReserve', 'restructure', 'order', 'payday'].includes(ph) && G.si < G.seq.length) { const p = P(G.seq[G.si]); return p.ai ? null : p; }
  if (ph === 'work' && G.ti < G.order.length) { const p = curP(); return p.ai ? null : p; }
  return null;
}
function render() {
  const bw = $('.boardwrap'), sx = bw ? bw.scrollLeft : 0, sy = bw ? bw.scrollTop : 0;
  renderInner();
  const nb = $('.boardwrap'); if (nb) { nb.scrollLeft = sx; nb.scrollTop = sy; }
}
function renderInner() {
  const app = $('#app'); if (!app) return;
  if (UI.viewReport) { app.innerHTML = `<div class="mast"><div><h1>Drive-Thru Dynasty</h1><div class="sub">Game report</div></div></div>` + reportHTML(UI.viewReport, true) + overlayHTML(); return; }
  if (JOIN) { app.innerHTML = joinHTML(); return; }
  if (ONLINE && !ONLINE.started) { app.innerHTML = lobbyHTML(); return; }
  if (ONLINE && !G) { app.innerHTML = `<div class="mast"><div><h1>Drive-Thru Dynasty</h1><div class="sub">Room ${ONLINE.code}</div></div></div><div class="card"><span class="think">●</span> Connecting to the game…${ONLINE.err ? `<p class="warnt">${esc(ONLINE.err)}</p>` : ''}<button class="btn plain wide" style="margin-top:10px" onclick="onlineLeave()">Back to main menu</button></div>`; return; }
  if (!G && !ENTERED) { app.innerHTML = titleHTML(); return; }
  if (!G) { app.innerHTML = setupHTML(); return; }
  const hp = activeHuman();
  const humans = G.players.filter(p => !p.ai).length;
  if (hp && humans > 1 && !ONLINE && UI.lastHuman !== hp.i && !UI.handoff) { UI.handoff = true; UI.who = hp.i; }
  if (hp && G.phase === 'setupPlace' && !UI.mode) UI.mode = 'rest';
  let h = mastHTML() + onlineBadge() + `<div class="players">${G.players.map(plHTML).join('')}</div>`;
  h += `<div class="grid2"><div>${boardHTML()}${legendHTML()}</div><div>${panelHTML(hp)}${logHTML()}</div></div>`;
  h += fbarHTML() + overlayHTML();
  app.innerHTML = onlineStatusBar() + h;
}
function mastHTML() {
  const ph = {setupPlace:'Setup: restaurants', setupReserve:'Setup: reserve cards', restructure:'1 Restructuring', order:'2 Order of business', work:'3 Working 9 to 5', payday:'4–5 Dinner & payday', summary:'6–7 Marketing & clean-up', over:'Game over'}[G.phase];
  return `<div class="mast"><div><h1>Drive-Thru Dynasty</h1><div class="sub">Turn ${G.round || '–'} · ${ph}</div></div>
  <div class="row"><span class="sub">Bank ${G.breaks >= 2 ? 'broke' : '$' + G.bank}${G.breaks === 1 ? ' (broke once)' : ''} · CEO slots ${G.ceoSlots}</span><button class="btn sm" onclick="UI.msv=1;render()">Milestones <b>${msOpenCount()}</b></button><button class="btn sm plain" onclick="UI.stats=1;render()">Stats</button><button class="btn sm plain" onclick="UI.rules=1;render()">Rules</button><button class="btn sm plain" onclick="UI.menu=1;render()">Menu</button></div></div>`;
}
function plHTML(p) {
  const cur = activeHuman() === p || (G.phase === 'work' && G.ti < G.order.length && curP() === p) || (G.seq && G.seq[G.si] === p.i && G.phase !== 'work');
  const pos = G.order.indexOf(p.i) + 1;
  return `<div class="pl ${cur ? 'cur' : ''}" style="--pc:${p.color}" onclick="UI.view=${p.i};render()"><b>${esc(p.name)}</b>$${p.cash} · price $${price(p)} · #${pos}<br><span class="mut">${p.ai ? 'AI ' + p.level : onlineActive() && p.i === ONLINE.seat ? '<b>You</b>' : onlineActive() ? 'Friend' : 'Human'} · ${p.emps.length} staff · ${p.ms.length} milestones</span></div>`;
}
function legendHTML() {
  const sw = (g) => `<svg width="14" height="14" viewBox="-7 -7 14 14">${tokSVG(g, 0, 0, 6)}</svg>`;
  return `<div class="legend">${GOODS.map(g => `<span>${sw(g)}${GN[g]}</span>`).join('')}<span><svg width="14" height="14"><rect x="1" y="1" width="12" height="12" fill="#8fbf6a" stroke="#2a2420"/></svg>Garden (pays double)</span></div>`;
}
function tokSVG(g, cx, cy, r) {
  if (g === 'burger') return `<g><path d="M${cx - r} ${cy} a${r} ${r * .8} 0 0 1 ${2 * r} 0z" fill="#e0a526" stroke="#2a2420" stroke-width="${r * .18}"/><rect x="${cx - r}" y="${cy}" width="${2 * r}" height="${r * .45}" fill="#7a3f1c" stroke="#2a2420" stroke-width="${r * .18}"/><rect x="${cx - r}" y="${cy + r * .45}" width="${2 * r}" height="${r * .4}" fill="#e0a526" stroke="#2a2420" stroke-width="${r * .18}" rx="${r * .2}"/></g>`;
  if (g === 'pizza') return `<path d="M${cx - r} ${cy - r * .7} L${cx + r} ${cy - r * .7} L${cx} ${cy + r}z" fill="#f0c04a" stroke="#2a2420" stroke-width="${r * .18}"/><circle cx="${cx - r * .3}" cy="${cy - r * .25}" r="${r * .2}" fill="#c8442f"/><circle cx="${cx + r * .25}" cy="${cy - r * .3}" r="${r * .18}" fill="#c8442f"/>`;
  const col = GC[g];
  return `<path d="M${cx - r * .6} ${cy - r} L${cx + r * .6} ${cy - r} L${cx + r * .45} ${cy + r} L${cx - r * .45} ${cy + r}z" fill="${col}" stroke="#2a2420" stroke-width="${r * .18}"/>${g === 'beer' ? `<rect x="${cx - r * .62}" y="${cy - r}" width="${r * 1.24}" height="${r * .45}" fill="#fff" stroke="#2a2420" stroke-width="${r * .15}"/>` : `<line x1="${cx + r * .2}" y1="${cy - r * 1.35}" x2="${cx}" y2="${cy - r * .7}" stroke="#2a2420" stroke-width="${r * .18}"/>`}`;
}
function boardHTML() {
  if (UI.zoom) { ZOOM = UI.zoom; UI.zoom = null; }
  const s = ZOOM || autoSize();
  const W = G.W * s, H = G.H * s;
  const hp = activeHuman();
  let o = `<div class="zwrap"><div class="zctl"><span>Map</span><button onclick="uiZoom(-4)" aria-label="Zoom out">−</button><button class="fit" onclick="uiZoom(0)" aria-label="Fit to screen">Fit</button><button onclick="uiZoom(4)" aria-label="Zoom in">+</button></div><div class="boardwrap"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" onclick="svgTap(event,${s})" font-family="Archivo,Arial,sans-serif">`;
  o += `<rect width="${W}" height="${H}" fill="#efe4cc"/>`;
  // roads & ground
  for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) {
    const q = G.sq[y][x];
    if (q.k === 'road') o += `<rect x="${x * s}" y="${y * s}" width="${s}" height="${s}" fill="#4a4a4f"/>`;
    else if (q.k === 'garden') o += `<rect x="${x * s + 1}" y="${y * s + 1}" width="${s - 2}" height="${s - 2}" fill="#8fbf6a" stroke="#2a2420" stroke-width="1"/><circle cx="${x * s + s * .5}" cy="${y * s + s * .5}" r="${s * .18}" fill="#5f9a4a"/>`;
  }
  // centre lines
  for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (isRoad(x, y)) {
    if (isRoad(x + 1, y)) o += `<line x1="${x * s + s * .5}" y1="${y * s + s * .5}" x2="${(x + 1) * s + s * .5}" y2="${y * s + s * .5}" stroke="#e0c46a" stroke-width="1.2" stroke-dasharray="3 3"/>`;
    if (isRoad(x, y + 1)) o += `<line x1="${x * s + s * .5}" y1="${y * s + s * .5}" x2="${x * s + s * .5}" y2="${(y + 1) * s + s * .5}" stroke="#e0c46a" stroke-width="1.2" stroke-dasharray="3 3"/>`;
  }
  // route highlight
  if (UI.route) for (const t of UI.route) { const tx = (t % G.tw) * 5 * s, ty = Math.floor(t / G.tw) * 5 * s; o += `<rect x="${tx}" y="${ty}" width="${5 * s}" height="${5 * s}" fill="#2f7f7a" opacity=".22"/>`; }
  // drinks
  for (const d of G.drinks) o += `<rect x="${d.x * s + 1}" y="${d.y * s + 1}" width="${s - 2}" height="${s - 2}" rx="3" fill="#fbf5e8" stroke="#2a2420"/>` + tokSVG(d.g, d.x * s + s / 2, d.y * s + s / 2, s * .32);
  // houses
  const aff = new Set();
  if (UI.mode === 'camp' && UI.pend && hp) { const mk = UI.mk[UI.camp], tile = G.campTiles.find(t => t.no === mk.no); const c = tile.type === 'airplane' ? {type:'airplane', ...airBand()} : {type:tile.type, x:UI.pend.x, y:UI.pend.y}; campHouses(c).forEach(h => aff.add(h.id)); }
  for (const h of G.houses) {
    const x = h.x * s, y = h.y * s, w = 2 * s;
    o += `<rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${w - 2}" fill="#fbf5e8" stroke="${aff.has(h.id) ? '#e0a526' : '#2a2420'}" stroke-width="${aff.has(h.id) ? 4 : 2}" rx="3"/>`;
    o += `<path d="M${x + s * .35} ${y + s * .9} L${x + s} ${y + s * .35} L${x + s * 1.65} ${y + s * .9}z" fill="#c8442f" stroke="#2a2420" stroke-width="1.5"/>`;
    o += `<text x="${x + s}" y="${y + s * 1.32}" text-anchor="middle" font-size="${s * .58}" font-weight="800" fill="#2a2420">${h.num}</text>`;
    const cap = h.garden ? 5 : 3, n = h.d.length;
    h.d.forEach((g, k) => { const cx = x + (k + 0.5) * (w / Math.max(cap, n)), cy = y + s * 1.7; o += tokSVG(g, cx, cy, Math.min(s * .26, w / Math.max(cap, n) * .42)); });
  }
  // restaurants
  for (const r of G.rests) {
    const p = P(r.o), x = r.x * s, y = r.y * s, w = 2 * s;
    o += `<rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${w - 2}" fill="${p.color}" stroke="#2a2420" stroke-width="2" rx="3" ${r.soon ? 'opacity=".5" stroke-dasharray="4 3"' : ''}/>`;
    o += `<text x="${x + s}" y="${y + s * 1.2}" text-anchor="middle" font-size="${s * .7}" font-family="Alfa Slab One,Georgia,serif" fill="#fbf5e8">${esc(p.name[0].toUpperCase())}</text>`;
    const ents = driveIn(p) ? restCells(r) : [[r.ent.x, r.ent.y]];
    for (const [ex, ey] of ents) { const rd = roadsNextTo([[ex, ey]])[0]; if (!rd) continue; const dx = rd[0] - ex, dy = rd[1] - ey; const cx = ex * s + s / 2 + dx * s * .42, cy = ey * s + s / 2 + dy * s * .42; o += `<rect x="${cx - (dy ? s * .25 : s * .07)}" y="${cy - (dx ? s * .25 : s * .07)}" width="${dy ? s * .5 : s * .14}" height="${dx ? s * .5 : s * .14}" fill="#fbf5e8" stroke="#2a2420" stroke-width="1"/>`; }
    if (r.soon) o += `<text x="${x + s}" y="${y + s * 1.75}" text-anchor="middle" font-size="${s * .28}" font-weight="800" fill="#fff">SOON</text>`;
  }
  // campaigns
  for (const c of G.camps) {
    const p = P(c.o);
    if (c.type === 'airplane') { const bx = c.dir === 'col' ? c.i * s : 0, by = c.dir === 'row' ? c.i * s : 0, bw = c.dir === 'col' ? c.w * s : W, bh = c.dir === 'row' ? c.w * s : H; o += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${p.color}" opacity=".13" stroke="${p.color}" stroke-width="2" stroke-dasharray="6 4"/><g transform="translate(${bx + 4},${by + 4})"><rect width="${s * 2.2}" height="${s * .9}" rx="4" fill="${p.color}" stroke="#2a2420"/><text x="${s * .15}" y="${s * .65}" font-size="${s * .5}" font-weight="800" fill="#fff">#${c.no}</text>${tokSVG(c.g, s * 1.35, s * .45, s * .3)}<text x="${s * 1.75}" y="${s * .65}" font-size="${s * .45}" font-weight="800" fill="#fff">${c.eternal ? '∞' : c.dur}</text></g>`; continue; }
    const x = c.x * s, y = c.y * s;
    o += `<rect x="${x + 1}" y="${y + 1}" width="${s - 2}" height="${s - 2}" rx="3" fill="#fbf5e8" stroke="${p.color}" stroke-width="3"/>`;
    o += campGlyph(c.type, x + s / 2, y + s * .4, s * .3, p.color);
    o += `<text x="${x + 2}" y="${y + s - 3}" font-size="${s * .3}" font-weight="800" fill="#2a2420">${c.no}</text><text x="${x + s - 3}" y="${y + s - 3}" text-anchor="end" font-size="${s * .3}" font-weight="800" fill="${p.color}">${c.eternal ? '∞' : c.dur}</text>`;
    o += tokSVG(c.g, x + s * .78, y + s * .25, s * .17);
  }
  // tile borders
  for (let tx = 0; tx <= G.tw; tx++) o += `<line x1="${tx * 5 * s}" y1="0" x2="${tx * 5 * s}" y2="${H}" stroke="#2a2420" stroke-width="2.5" opacity=".55"/>`;
  for (let ty = 0; ty <= G.th; ty++) o += `<line x1="0" y1="${ty * 5 * s}" x2="${W}" y2="${ty * 5 * s}" stroke="#2a2420" stroke-width="2.5" opacity=".55"/>`;
  // targets & pending
  if (hp && UI.mode && !UI.handoff) o += targetsSVG(s);
  return o + '</svg></div></div>';
}
function campGlyph(type, cx, cy, r, col) {
  if (type === 'billboard') return `<rect x="${cx - r}" y="${cy - r * .7}" width="${2 * r}" height="${r * 1.1}" fill="${col}" stroke="#2a2420" stroke-width="1"/><line x1="${cx}" y1="${cy + r * .4}" x2="${cx}" y2="${cy + r * 1.1}" stroke="#2a2420" stroke-width="1.5"/>`;
  if (type === 'mailbox') return `<rect x="${cx - r}" y="${cy - r * .6}" width="${2 * r}" height="${r * 1.2}" fill="${col}" stroke="#2a2420" stroke-width="1"/><path d="M${cx - r} ${cy - r * .6} L${cx} ${cy + r * .1} L${cx + r} ${cy - r * .6}" fill="none" stroke="#fff" stroke-width="1.2"/>`;
  return `<line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r * 1.1}" stroke="#2a2420" stroke-width="1.6"/><path d="M${cx - r * .6} ${cy - r * .3} a${r * .6} ${r * .6} 0 0 1 ${r * 1.2} 0 M${cx - r} ${cy - r * .55} a${r} ${r} 0 0 1 ${2 * r} 0" fill="none" stroke="${col}" stroke-width="1.6"/>`;
}
function targetsSVG(s) {
  let o = '';
  const mark = (x, y) => `<rect x="${x * s + 2}" y="${y * s + 2}" width="${s - 4}" height="${s - 4}" fill="none" stroke="#2f7f7a" stroke-width="2" stroke-dasharray="3 2"/>`;
  const m = UI.mode;
  if (m === 'rest' || m === 'rest-first' || m === 'rest-local' || m === 'rest-regional') {
    const f = restFilterFor(), seen = new Set();
    for (const sp of restSpots(f)) for (const [a, b] of cells(sp.x, sp.y, 2, 2)) { const k = b * G.W + a; if (!seen.has(k)) { seen.add(k); o += mark(a, b); } }
    if (UI.pend) {
      const op = UI.pend.opts[UI.pend.oi], e = op.ents[UI.pend.ei], p = G.phase === 'setupPlace' ? P(G.seq[G.si]) : curP();
      o += `<rect x="${op.x * s + 1}" y="${op.y * s + 1}" width="${2 * s - 2}" height="${2 * s - 2}" fill="${p.color}" opacity=".7" stroke="#c8442f" stroke-width="3"/><rect x="${e[0] * s + s * .2}" y="${e[1] * s + s * .2}" width="${s * .6}" height="${s * .6}" fill="#fbf5e8" stroke="#2a2420" stroke-width="2"/><text x="${e[0] * s + s / 2}" y="${e[1] * s + s * .68}" text-anchor="middle" font-size="${s * .42}" font-weight="800">E</text>`;
    }
  }
  if (m === 'camp') {
    const p = curP(), e = p.emps.find(e => e.u === UI.camp), mk = UI.mk[UI.camp], tile = G.campTiles.find(t => t.no === mk.no);
    if (tile.type === 'airplane') {
      if (UI.pend) { const b = airBand(); o += b.dir === 'row' ? `<rect x="0" y="${b.i * s}" width="${G.W * s}" height="${b.w * s}" fill="#e0a526" opacity=".3" stroke="#c8442f" stroke-width="3"/>` : `<rect x="${b.i * s}" y="0" width="${b.w * s}" height="${G.H * s}" fill="#e0a526" opacity=".3" stroke="#c8442f" stroke-width="3"/>`; }
    } else {
      for (const [x, y] of campSquares(p, E[e.t].range)) o += mark(x, y);
      if (UI.pend) o += `<rect x="${UI.pend.x * s + 1}" y="${UI.pend.y * s + 1}" width="${s - 2}" height="${s - 2}" fill="#e0a526" stroke="#c8442f" stroke-width="3"/>` + campGlyph(tile.type, UI.pend.x * s + s / 2, UI.pend.y * s + s * .45, s * .3, p.color);
    }
  }
  if (m === 'house') {
    if (UI.pend) { const op = UI.pend.hopts[UI.pend.hi]; o += `<rect x="${op.x * s}" y="${op.y * s}" width="${2 * s}" height="${2 * s}" fill="#fbf5e8" opacity=".85" stroke="#c8442f" stroke-width="3"/><rect x="${op.g.x * s}" y="${op.g.y * s}" width="${op.g.w * s}" height="${op.g.h * s}" fill="#8fbf6a" opacity=".85" stroke="#c8442f" stroke-width="3"/>`; }
  }
  if (m === 'garden') {
    for (const h of G.houses) if (!h.garden && gardenOpts(h).length) o += `<rect x="${h.x * s + 2}" y="${h.y * s + 2}" width="${2 * s - 4}" height="${2 * s - 4}" fill="none" stroke="#2f7f7a" stroke-width="3" stroke-dasharray="4 3"/>`;
    if (UI.pend) { const g = UI.pend.gs[UI.pend.gi]; o += `<rect x="${g.x * s}" y="${g.y * s}" width="${g.w * s}" height="${g.h * s}" fill="#8fbf6a" stroke="#c8442f" stroke-width="3"/>`; }
  }
  if (m === 'move-pick') for (const r of G.rests.filter(r => r.o === curP().i)) o += `<rect x="${r.x * s + 2}" y="${r.y * s + 2}" width="${2 * s - 4}" height="${2 * s - 4}" fill="none" stroke="#e0a526" stroke-width="4"/>`;
  return o;
}
function svgTap(ev, s) { const r = ev.currentTarget.getBoundingClientRect(); const x = Math.floor((ev.clientX - r.left) / s), y = Math.floor((ev.clientY - r.top) / s); tapSq(x, y); }
function fbarHTML() {
  const hp = activeHuman(); if (!hp || !UI.mode || UI.handoff) return '';
  const m = UI.mode, pd = UI.pend;
  const cancel = G.phase === 'setupPlace' ? `<button class="btn sm plain" onclick="uiPass()">Pass</button>` : `<button class="btn sm plain" onclick="uiCancel()">Cancel</button>`;
  if (!pd) {
    const msg = {rest:'Tap a highlighted square to place your restaurant', 'rest-first':'Tap a highlighted square for your first restaurant', 'rest-local':'Tap a square within range 3 for the new restaurant', 'rest-regional':'Tap any highlighted square for the restaurant', camp:'Tap a highlighted square (airplanes: any square in the row or column)', house:'Tap an empty spot next to a road for the new house', garden:'Tap a house without a garden', 'move-pick':'Tap the restaurant you want to move'}[m] || '';
    return `<div class="fbar">${msg} ${cancel}</div>`;
  }
  if (m.startsWith('rest')) return `<div class="fbar">Area ${pd.oi + 1}/${pd.opts.length} <button class="btn sm plain" onclick="uiCycle('oi')">Shift area</button> Entrance ${pd.ei + 1}/${pd.opts[pd.oi].ents.length} <button class="btn sm plain" onclick="uiCycle('ei')">Move entrance</button><button class="btn sm red" onclick="uiConfirm()">Place</button>${cancel}</div>`;
  if (m === 'camp') {
    const extra = pd.air ? `<button class="btn sm ${pd.dir === 'row' ? 'red' : 'plain'}" onclick="uiAir('row')">Rows</button><button class="btn sm ${pd.dir === 'col' ? 'red' : 'plain'}" onclick="uiAir('col')">Columns</button>` : '';
    const mk = UI.mk[UI.camp], tile = G.campTiles.find(t => t.no === mk.no);
    const n = campHouses(tile.type === 'airplane' ? {type:'airplane', ...airBand()} : {type:tile.type, x:pd.x, y:pd.y}).length;
    return `<div class="fbar big"><div class="row" style="justify-content:center">${extra}<span>${CAMPN[tile.type]} #${tile.no} for ${GN[mk.g].toLowerCase()} · reaches <b>${n}</b> house${n === 1 ? '' : 's'}${n ? '' : ' (try another spot)'}</span></div><div class="row" style="justify-content:center;width:100%"><button class="btn red go" onclick="uiConfirm()">Start campaign</button>${cancel}</div></div>`;
  }
  if (m === 'house') return `<div class="fbar">Shape ${pd.hi + 1}/${pd.hopts.length} <button class="btn sm plain" onclick="UI.pend.hi=(UI.pend.hi+1)%UI.pend.hopts.length;render()">Next shape</button><button class="btn sm red" onclick="uiConfirm()">Build house</button>${cancel}</div>`;
  if (m === 'garden') return `<div class="fbar">Side ${pd.gi + 1}/${pd.gs.length} <button class="btn sm plain" onclick="uiCycleG()">Other side</button><button class="btn sm red" onclick="uiConfirm()">Add garden</button>${cancel}</div>`;
  return '';
}
function empRow(p, e, right) {
  const d = E[e.t], col = LINES[d.line][1];
  const tags = (salaried(e.t) ? '<span class="sal">$5</span>' : '') + (d.entry ? '<span class="ent">entry</span>' : '') + (d.uniq ? '<span class="uni">one each</span>' : '');
  const st = e.st === 'busy' ? (() => { const c = G.camps.find(c => c.u === e.u); return ` · busy on #${c ? c.no : '?'}${c ? (c.eternal ? ' (forever)' : `, ${c.dur} left`) : ''}`; })() : '';
  return `<div class="emp"><div class="band" style="background:${col}"></div><div class="body"><span class="nm">${d.n}</span>${tags}<small>${abil(e.t, p)}${st}</small></div>${right ? `<div class="side">${right}</div>` : ''}</div>`;
}
function panelHTML(hp) {
  let cp = hp; if (!cp && G.phase === 'summary') cp = (onlineActive() && P(ONLINE.seat)) || G.players.find(x => !x.ai);
  const tip = G.coach && !UI.handoff && cp ? coachHTML(cp) : '';
  return tip + panelInner(hp);
}
function panelInner(hp) {
  if (G.phase === 'over') return overHTML();
  if (G.phase === 'summary') return summaryHTML();
  if (!hp && onlineActive()) return onlineWaitHTML();
  if (!hp) {
    const who = G.phase === 'work' ? curP() : P(G.seq[G.si]);
    return `<div class="card"><span class="think">●</span> <b>${who ? esc(who.name) : ''}</b> (AI ${who ? who.level : ''}) is thinking…<div class="log" style="margin-top:6px">${G.log.slice(-6).map(l => `<div>${esc(l.m)}</div>`).join('')}</div></div>`;
  }
  if (UI.handoff) return `<div class="card" style="text-align:center"><h2>${esc(hp.name)}'s turn</h2><p class="mut">Pass the device to ${esc(hp.name)}. Other players should look away for secret choices.</p><button class="btn red" onclick="uiHandoff()">I'm ${esc(hp.name)}</button></div>`;
  const ph = G.phase;
  if (ph === 'setupPlace') return `<div class="card"><h2>${esc(hp.name)}: first restaurant</h2><p class="mut">Restaurants are 2×2. The entrance (E) must touch a road, and its tile can't hold another restaurant's entrance. Players place from last to first in turn order. You may pass and place it during your first working phase instead.</p></div>`;
  if (ph === 'setupReserve') return `<div class="card"><h2>${esc(hp.name)}: secret reserve card</h2><p class="mut">This money is added to the bank when it first breaks. The most common card also sets every CEO's slots for the rest of the game (ties go to the higher number).</p><div class="row">${[100, 200, 300].map(v => `<button class="btn" onclick="uiReserve(${v})">$${v} · CEO ${RESERVE[v]} slots</button>`).join('')}</div></div>`;
  if (ph === 'restructure') return restructureHTML(hp);
  if (ph === 'order') return orderHTML(hp);
  if (ph === 'work') return workHTML(hp);
  if (ph === 'payday') return paydayHTML(hp);
  return '';
}
const LINE_ORDER = ['mgmt', 'hr', 'kitchen', 'buyer', 'mkt', 'price', 'income', 'rest'];
const TYPE_ORDER = Object.keys(E);
function empGroup(e) { return e.t === 'ceo' || isMgr(e.t) ? 'CEO & managers' : e.st === 'busy' ? 'Busy on campaigns' : LINES[E[e.t].line][0]; }
function sortEmps(p) {
  const key = e => [e.t === 'ceo' ? 0 : isMgr(e.t) ? 1 : e.st === 'busy' ? 3 : 2, isMgr(e.t) ? -E[e.t].slots : 0, LINE_ORDER.indexOf(E[e.t].line), TYPE_ORDER.indexOf(e.t), e.u];
  return [...p.emps].sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; });
}
function restructureHTML(p) {
  if (!UI.assign || UI.assignFor !== p.i) { UI.assign = defaultAssign(p); UI.assignFor = p.i; }
  const a = UI.assign, err = structCheck(p, a);
  const mgrs = p.emps.filter(e => isMgr(e.t) && a[e.u] === 'ceo');
  let ceoN = 0; for (const u in a) if (a[u] === 'ceo') ceoN++;
  let h = `<div class="card"><h2>${esc(p.name)}: restructuring</h2><p class="mut">Choose who works this turn. The CEO has ${G.ceoSlots} slots. Managers (black band) may only report to the CEO; everyone else reports to the CEO or a working manager. Everyone else goes to the beach, where they can be trained but do nothing. Open slots decide who picks turn order first.</p>`;
  h += `<h3>Company chart (preview)</h3>${orgChartHTML(p, a)}`;
  h += `<div class="row"><span class="chip flat">CEO ${ceoN}/${G.ceoSlots}</span>${mgrs.map(m => { let k = 0; for (const u in a) if (a[u] === m.u) k++; return `<span class="chip flat">${E[m.t].n} #${m.u} ${k}/${E[m.t].slots}</span>`; }).join('')}<span class="chip flat">Open slots ${err ? '–' : openSlotsFor(p, a)}</span></div>`;
  let lastGrp = null;
  for (const e of sortEmps(p)) {
    const grp = empGroup(e);
    if (grp !== lastGrp) { h += `<div class="egrp">${grp}</div>`; lastGrp = grp; }
    if (e.t === 'ceo') { h += empRow(p, e, '<b>Top</b>'); continue; }
    if (e.st === 'busy') { h += empRow(p, e, '<span class="mut">on campaign</span>'); continue; }
    const opts = [['beach', 'Beach'], ['ceo', 'CEO']].concat(isMgr(e.t) ? [] : mgrs.map(m => [m.u, `${E[m.t].n} #${m.u}`]));
    h += empRow(p, e, `<select onchange="uiSetAssign(${e.u},this.value)">${opts.map(([v, l]) => `<option value="${v}" ${String(a[e.u]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`);
  }
  if (p.emps.length === 1) h += `<p class="mut">Only your CEO so far — hire your first employee this turn.</p>`;
  if (err) h += `<div class="warn">${err}</div>`;
  h += `<button class="btn red wide" ${err ? 'disabled' : ''} onclick="uiStructDone()">Lock in structure</button></div>`;
  return h;
}
function orderHTML(p) {
  let h = `<div class="card"><h2>${esc(p.name)}: order of business</h2><p class="mut">Players pick turn order positions; most open slots picks first (ties keep last turn's order). Going first means you hire, train and grab marketing tiles first and win dinnertime ties.</p>`;
  h += G.seq.map((i, k) => `<div class="sale">${k + 1}. ${esc(P(i).name)} — ${P(i).openSlots} open slot${P(i).openSlots === 1 ? '' : 's'}${Object.values(G.picks).includes(i) ? ` → position ${+Object.keys(G.picks).find(x => G.picks[x] === i) + 1}` : ''}</div>`).join('');
  h += `<div class="row" style="margin-top:8px">${[...Array(G.n).keys()].map(k => `<button class="btn ${k in G.picks ? 'plain' : ''}" ${k in G.picks ? 'disabled' : ''} onclick="uiPickOrder(${k})">Position ${k + 1}</button>`).join('')}</div></div>`;
  return h;
}
const ROLE_WHY = {
  mt:'Your route to a bigger company. Works as a manager with 2 slots of their own, and trains into most specialist jobs (vice presidents, Local Manager, CFO and more).',
  recruit:'Hires one extra entry-level person every turn. Strongest early in the game, when growing the team matters most.',
  trainer:'Trains one beach employee one step each turn. Without trainers your staff stay entry-level forever.',
  kt:'Makes 1 burger or 1 pizza each turn. Train into a Burger Cook or Pizza Cook to make 3, then a Chef for 8.',
  errand:'Fetches 1 drink of your choice each turn. Train into a Cart Operator to collect drinks from sources along the roads.',
  mkt:'Starts billboard campaigns near your restaurant, which make houses want food or drinks. No campaigns, no customers.',
  pricing:'Lowers your unit price by $1 while working, so houses pick you over a rival at the same distance.',
  waitress:'Earns $3 every dinner while working, and the chain with more waitresses wins ties on price plus distance.'
};
function hirePickerHTML(p) {
  const avail = ENTRY.filter(t => canTake(p, t));
  if (!UI.hireSel || !ENTRY.includes(UI.hireSel)) UI.hireSel = avail[0] || ENTRY[0];
  const t = UI.hireSel, d = E[t], ok = canTake(p, t) && hiresLeft() > 0;
  let h = `<select class="hiresel" onchange="UI.hireSel=this.value;render()">${ENTRY.map(x => `<option value="${x}" ${x === t ? 'selected' : ''} ${canTake(p, x) ? '' : 'disabled'}>${E[x].n} (${G.supply[x]} left) · ${LINES[E[x].line][0]}</option>`).join('')}</select>`;
  h += `<div class="rolecard" style="--lc:${LINES[d.line][1]}"><div><b>${d.n}</b> <span class="ent">entry · free</span></div><div>${ROLE_WHY[t] || ''}</div><div class="mut"><b>On the job:</b> ${abil(t)}.</div>`;
  if (d.up) h += `<div class="mut"><b>Can be trained into:</b> ${d.up.map(u => `${E[u].n} ($5/turn): ${abil(u)}`).join('; ')}.</div>`;
  else h += `<div class="mut"><b>Career:</b> stays in this job (cannot be trained further).</div>`;
  h += `<div class="mut">${G.supply[t]} left in the job market.</div></div>`;
  h += `<button class="btn red wide" ${ok ? '' : 'disabled'} onclick="uiHire('${t}')">Hire ${d.n}</button>`;
  return h;
}
function workHTML(p) {
  if (!G.T || G.T.p !== p.i) return '<div class="card">Starting the working day…</div>';
  const T = G.T, sn = stepName();
  let h = `<div class="card"><h2>${esc(p.name)}: working 9 to 5</h2><div class="steps">${STEPS.map((s, k) => `<span class="${k === T.step ? 'on' : k < T.step ? 'done' : ''}">${STEPN[s]}</span>`).join('')}</div>`;
  h += `<details style="margin:6px 0"><summary>Company chart</summary>${orgChartHTML(p)}</details>`;
  h += `<div class="row"><span class="chip flat">$${p.cash}</span><span class="chip flat">Price $${price(p)}</span><span class="chip flat">Stock: ${fmtGoods(p.inv) || 'none'}</span></div>`;
  if (T.firstRest && sn !== 'rests') h += `<div class="warn">You have no restaurant yet — place it in step 6.</div>`;
  if (sn === 'recruit') {
    h += `<h3>Recruit · ${hiresLeft()} hire${hiresLeft() === 1 ? '' : 's'} left</h3><p class="mut">Only entry-level people can be hired. They arrive on the beach: you can train them this turn, but they work from next turn.${T.hiresMgr ? ' Unused hires from recruiting managers / HR directors save $5 each at payday.' : ''}</p>`;
    h += hirePickerHTML(p);
    const list = T.hiredList || [];
    if (list.length) h += `<h3>Hired this turn</h3>` + list.map(r => `<div class="hired"><span class="chip flat"><span class="dot" style="background:${LINES[E[r.t].line][1]}"></span>${E[r.t].n}</span><button class="btn sm plain" onclick="uiUndoHire(${r.u})">Undo</button></div>`).join('') +
      `<p class="mut">Misclick? Undo gives the hire back so you can pick a different entry-level employee. Undo is only possible until you move on to training.</p>`;
  }
  if (sn === 'train') {
    const opts = trainOptions(p);
    h += `<h3>Train · ${T.trainers.map(t => `${E[p.emps.find(e => e.u === t.u).t].n} ${t.cap - t.used}/${t.cap}`).join(', ')}</h3><p class="mut">Each training step moves one beach employee one step up their career path.${has(p, 'salary20') ? ' You may stack trainers on one person.' : ' Different trainers cannot work on the same person this turn.'}</p>`;
    if (!opts.length) h += '<p class="mut">No training possible right now.</p>';
    const by = {}; opts.forEach(o => (by[o.u] = by[o.u] || []).push(o));
    for (const u in by) { const e = p.emps.find(e => e.u === +u); h += `<div class="row" style="margin:5px 0"><b>${E[e.t].n}</b> →${by[u].map(o => `<button class="chip" onclick="uiTrain(${o.u},'${o.to}')"><span class="dot" style="background:${LINES[E[o.to].line][1]}"></span>${E[o.to].n}${salaried(o.to) ? ' ($5)' : ''}</button>`).join('')}</div>`; }
  }
  if (sn === 'market') {
    const mks = working(p).filter(e => E[e.t].mk);
    h += `<h3>Marketing</h3><p class="mut">Each working marketeer may start one campaign. Billboards, mailboxes and radios go on an empty square next to a road within the marketeer's range (tile borders from your entrance). Airplanes fly over rows or columns at the board edge. The marketeer is busy until the campaign ends.</p>`;
    if (!mks.length) h += '<p class="mut">Your marketeers are all busy.</p>';
    for (const e of mks) {
      const d = E[e.t], mk = UI.mk[e.u] = UI.mk[e.u] || {};
      const tiles = d.mk.flatMap(k => freeCampTiles(k));
      if (mk.no == null || !tiles.some(t => t.no === mk.no)) mk.no = tiles.length ? tiles[0].no : null;
      if (!mk.g) mk.g = p.focus || 'burger'; if (!mk.dur) mk.dur = d.dur;
      const tile = tiles.find(t => t.no === mk.no);
      h += `<div class="card" style="box-shadow:none;margin:8px 0"><b>${d.n}</b> <span class="mut">(range ${d.range < 50 ? d.range : 'any'}, up to ${d.dur} turns)</span>`;
      h += `<div>${tiles.length ? tiles.map(t => `<button class="chip ${mk.no === t.no ? 'on' : ''}" onclick="uiMkSet(${e.u},'no',${t.no})">#${t.no} ${CAMPN[t.type]}${t.w ? ' ' + t.w + ' wide' : ''}</button>`).join('') : '<span class="mut">No campaign tiles of these types are free.</span>'}</div>`;
      if (tile) {
        h += `<div class="mut">${CAMPD[tile.type]}${tile.type === 'radio' && has(p, 'radio') ? ' (Adds 2 per house.)' : ''}</div>`;
        h += `<div>${GOODS.map(g => `<button class="chip ${mk.g === g ? 'on' : ''}" onclick="uiMkSet(${e.u},'g','${g}')">${GN[g]}</button>`).join('')}</div>`;
        h += `<div>Duration: ${[...Array(d.dur).keys()].map(k => `<button class="chip ${mk.dur === k + 1 ? 'on' : ''}" onclick="uiMkSet(${e.u},'dur',${k + 1})">${k + 1}</button>`).join('')}${has(p, 'billboard') ? ' <span class="mut">(runs forever anyway)</span>' : ''}</div>`;
        if (UI.mode === 'camp' && UI.camp === e.u) h += UI.pend ? `<button class="btn red wide go" onclick="uiConfirm()">Start campaign here</button><p class="mut">Or tap another highlighted square to move it.</p>` : '<p class="mut"><b>Tap a highlighted square on the map to place it.</b></p>';
        else h += `<button class="btn teal wide" onclick="uiMkPick(${e.u})">Choose a spot on the map</button>`;
      }
      h += '</div>';
    }
  }
  if (sn === 'food') {
    const w = working(p);
    h += `<h3>Food & drinks</h3>`;
    for (const e of w.filter(e => E[e.t].make)) h += e.t === 'kt' ? `<div class="row">Kitchen Trainee #${e.u} makes: ${FOOD.map(g => `<button class="chip ${T.kitchen[e.u] === g ? 'on' : ''}" onclick="uiKitchen(${e.u},'${g}')">1 ${GN[g]}</button>`).join('')}</div>` : `<div class="mut">${E[e.t].n} makes ${E[e.t].make} ${GN[E[e.t].good].toLowerCase()}s.</div>`;
    for (const e of w.filter(e => E[e.t].buy)) {
      const d = E[e.t];
      if (d.buy.any) { h += `<div class="row">Errand Boy #${e.u} fetches ${buyerPer(p, e.t)}: ${DRINKS.map(g => `<button class="chip ${T.buyers[e.u] === g ? 'on' : ''}" onclick="uiBuyer(${e.u},'${g}')">${GN[g]}</button>`).join('')}</div>`; if (!T.buyers[e.u]) T.buyers[e.u] = 'soda'; continue; }
      const opts = routeOptions(p, e.t);
      h += `<div style="margin:6px 0"><b>${d.n} #${e.u}</b> <span class="mut">range ${buyerRange(p, e.t)}, ${buyerPer(p, e.t)} per source</span>`;
      if (!opts.length) h += '<div class="mut">No route from an open restaurant.</div>';
      h += opts.map((o, k) => `<button class="chip ${T.buyers[e.u] && T.buyers[e.u].path.join() === o.path.join() ? 'on' : ''}" onclick="uiBuyer(${e.u},${k})">${fmtGoods(o.got) || 'nothing'}</button>`).join('') + '</div>';
    }
    h += `<p class="mut">Tap a route to see the tiles it drives through. Unsold food and drinks are thrown away at clean-up.</p>`;
  }
  if (sn === 'houses') {
    for (const e of working(p).filter(e => E[e.t].house)) {
      if (T.nbdDone.includes(e.u)) { h += `<p class="mut">New Business Developer #${e.u} is done.</p>`; continue; }
      h += `<div style="margin:6px 0"><b>New Business Developer #${e.u}</b><div class="row"><button class="btn sm teal" onclick="uiMode('house',{nbdU:${e.u}})">Build new house + garden</button><button class="btn sm teal" onclick="uiMode('garden',{nbdU:${e.u}})">Add garden to a house</button></div></div>`;
    }
    h += `<p class="mut">Houses with a garden pay double the unit price and hold up to 5 demand.</p>`;
  }
  if (sn === 'rests') {
    if (T.firstRest) h += `<button class="btn teal" onclick="uiMode('rest-first')">Place your first restaurant</button>`;
    const left = 3 - G.rests.filter(r => r.o === p.i).length;
    for (const e of working(p).filter(e => E[e.t].rest)) {
      if (T.restDone.includes(e.u)) { h += `<p class="mut">${E[e.t].n} #${e.u} is done.</p>`; continue; }
      if (e.t === 'local') h += `<div style="margin:6px 0"><b>Local Manager #${e.u}</b> ${left > 0 ? `<button class="btn sm teal" onclick="uiMode('rest-local',{restU:${e.u}})">Open restaurant nearby</button>` : '<span class="mut">All 3 restaurants are placed.</span>'}</div>`;
      else h += `<div style="margin:6px 0"><b>Regional Manager #${e.u}</b> ${left > 0 ? `<button class="btn sm teal" onclick="uiMode('rest-regional',{restU:${e.u},moveRest:null})">Open restaurant anywhere</button>` : ''}<button class="btn sm plain" onclick="uiMode('move-pick',{restU:${e.u}})">Move a restaurant</button></div>`;
    }
    h += `<p class="mut">While a local or regional manager works, every corner of your restaurants counts as an entrance (drive-in).</p>`;
  }
  const last = T.step >= STEPS.length - 1;
  h += `<button class="btn red wide" ${sn === 'rests' && T.firstRest ? 'disabled' : ''} onclick="uiNext()">${last ? 'End my turn' : 'Next step →'}</button></div>`;
  return h;
}
function paydayHTML(p) {
  UI.fire = UI.fire || {};
  const fires = Object.keys(UI.fire).filter(u => UI.fire[u]).map(Number);
  const keep = {...p, emps:p.emps.filter(e => !fires.includes(e.u))};
  const si = salaryInfo(keep);
  let h = dinnerHTML() + `<div class="card"><h2>${esc(p.name)}: payday</h2><p class="mut">Every employee with a $5 tag costs $5, even on the beach or busy on a campaign. You may fire anyone first (they go back to the job market). If you can't pay, people walk out.</p>`;
  h += `<div class="row"><span class="chip flat">Cash $${p.cash}</span><span class="chip flat">Salaries $${si.gross}</span><span class="chip flat">Discounts −$${si.disc}</span><span class="chip flat">Due $${si.due}</span></div>`;
  if (has(p, 'cash100') && owns(p, 'cfo')) h += `<div class="warn">Your CEO now acts as CFO, so your CFO must be let go.</div>`;
  for (const e of sortEmps(p)) { if (e.t === 'ceo') continue; h += empRow(p, e, e.st === 'busy' ? '' : `<button class="btn sm ${UI.fire[e.u] ? 'red' : 'plain'}" onclick="uiFire(${e.u})">${UI.fire[e.u] ? 'Firing' : 'Fire'}</button>`); }
  if (p.cash < si.due) h += `<div class="warn">You can't cover $${si.due}. Fire people or the game will let go of salaried staff for you (beach first, campaigns last).</div>`;
  h += `<button class="btn red wide" onclick="uiPayDone()">Pay salaries</button></div>`;
  return h;
}
function dinnerHTML() {
  const S = G.summary; if (!S) return '';
  let h = `<div class="card"><h2>Dinnertime · turn ${S.round}</h2>`;
  if (!S.sales.length) h += '<p class="mut">No house wanted anything yet. Campaigns create demand.</p>';
  for (const s of S.sales) h += s.none ? `<div class="sale mut">House ${s.h} wanted ${s.dem} — nobody could supply all of it.</div>` : `<div class="sale">House ${s.h} bought ${s.dem} from <b style="color:${P(s.i).color}">${esc(P(s.i).name)}</b> ($${s.unit} each, ${s.dd} away) · <b>$${s.amt}</b></div>`;
  h += '<h3>Income</h3>' + G.players.map(p => { const e = S.earn[p.i] || {}; return `<div class="sale"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}: sales $${e.sales || 0}${e.wt ? `, waitresses $${e.wt}` : ''}${e.cfo ? `, CFO $${e.cfo}` : ''}</div>`; }).join('');
  return h + '</div>';
}
function summaryHTML() {
  const S = G.summary;
  let h = dinnerHTML() + `<div class="card"><h2>End of turn ${S.round}</h2>`;
  h += G.players.map(p => { const pay = S.pay[p.i]; return `<div class="sale"><span class="dot" style="background:${p.color}"></span><b>${esc(p.name)}</b> $${p.cash}${pay && pay.paid ? ` · paid $${pay.paid} salaries` : ''}${S.waste[p.i] ? ` · threw away ${S.waste[p.i]}` : ''}</div>`; }).join('');
  h += `<p class="mut">Campaigns added ${S.added} demand. Bank ${G.breaks >= 2 ? 'broke' : '$' + G.bank}.</p>`;
  h += `<button class="btn red wide" onclick="startRound()">${G.players.every(p => p.ai) ? 'Next turn (auto)…' : 'Start next turn →'}</button>${onlineActive() ? '<p class="mut" style="font-size:12px;margin:6px 0 0">Anyone can start the next turn.</p>' : ''}</div>`;
  return h;
}
function overHTML() {
  if (!G.report) { G.report = buildReport(); saveHistory(onlineActive() ? {...G.report, meSeat:ONLINE.seat} : G.report); if (onlineActive()) ONLINE.savedReport = true; save(); }
  return (G.summary ? dinnerHTML() : '') + reportHTML(G.report, false);
}
function overHTMLOld() {
  const rank = [...G.players].sort((a, b) => (b.cash - a.cash) || (G.order.indexOf(a.i) - G.order.indexOf(b.i)));
  let h = (G.summary ? dinnerHTML() : '') + `<div class="card"><h2>${esc(rank[0].name)} wins!</h2><p class="mut">The bank broke twice after ${G.round} turns. Most cash wins; ties go to the earlier turn order.</p>`;
  rank.forEach((p, k) => h += `<div class="sale"><b>${k + 1}.</b> <span class="dot" style="background:${p.color}"></span><b>${esc(p.name)}</b> ${p.ai ? '(AI ' + p.level + ')' : ''} — $${p.cash} · ${p.ms.length} milestones</div>`);
  return h + `<button class="btn red wide" onclick="uiQuit()">New game</button></div>`;
}
function logHTML() { return `<details class="card" ${UI.logOpen ? 'open' : ''} ontoggle="UI.logOpen=this.open"><summary>Game log</summary><div class="log">${G.log.slice(-60).reverse().map(l => `<div>${l.i != null ? `<span class="dot" style="background:${P(l.i).color}"></span>` : ''}${esc(l.m)}</div>`).join('')}</div></details>`; }
function rulesHTML() {
  const tree = [['Management Trainee', 'Junior Vice President, Luxuries Manager, New Business Developer'], ['Junior Vice President', 'Vice President, Recruiting Manager, Discount Manager, Local Manager, Coach'], ['Vice President', 'Senior Vice President, Guru, Regional Manager'], ['Senior Vice President', 'Executive Vice President, HR Director, CFO'], ['Kitchen Trainee', 'Burger Cook → Burger Chef, or Pizza Cook → Pizza Chef'], ['Errand Boy', 'Cart Operator → Truck Driver → Zeppelin Pilot'], ['Marketing Trainee', 'Campaign Manager → Brand Manager → Brand Director'], ['Recruiting Girl, Trainer, Pricing Manager, Waitress', 'Cannot be trained further']];
  return `<h2>How a turn works</h2>
  <p><b>Goal:</b> most cash when the bank breaks for the second time. Everyone starts with $0; the bank starts with $50 per player.</p>
  <p><b>1 Restructuring.</b> Build your company pyramid: CEO on top (3 slots, later 2–4 depending on the reserve cards), managers only under the CEO, staff under the CEO or a working manager. Everyone else is on the beach.</p>
  <p><b>2 Order of business.</b> Most open slots chooses a turn position first.</p>
  <p><b>3 Working 9 to 5.</b> In turn order, each player: recruits (entry-level only, to the beach) → trains beach staff → starts campaigns → makes food and fetches drinks → builds houses/gardens → opens or moves restaurants.</p>
  <p><b>4 Dinnertime.</b> Houses in number order buy <i>all</i> their demand from one chain that has everything, picking the lowest unit price + distance (tile borders crossed by road from an entrance). Ties: most working waitresses, then turn order. Gardens pay double the unit price. Then waitresses earn $3 each and a CFO adds 50%.</p>
  <p><b>5 Payday.</b> $5 per salaried employee anywhere. Fire first if you want. Unused recruiting-manager hires save $5 each.</p>
  <p><b>6 Marketing.</b> Campaigns in number order add demand (max 3 per house, 5 with a garden), then count down.</p>
  <p><b>7 Clean-up.</b> Unsold food and drink is thrown away (unless you have the freezer). Restaurants under construction open. Milestones claimed this turn are closed to everyone else.</p>
  <h3>Career paths</h3><div class="tree">${tree.map(([a, b]) => `<div><b>${a}</b> → ${b}</div>`).join('')}</div>
  <p class="mut">Entry-level staff are free; everyone trained costs $5 a turn. Top jobs marked “one each” are limited to one per company.</p>
  <h3>Milestones</h3><p class="mut">The first player(s) in the same turn to do each thing keep the bonus for the rest of the game.</p>
  ${Object.keys(MS).map(k => { const who = G ? G.players.filter(p => has(p, k)).map(p => esc(p.name)).join(', ') : ''; return `<div class="msrow"><b>${MS[k].n}</b><span>${MS[k].d}${who ? `<br><span class="ok">Held by ${who}</span>` : G && G.msTaken[k] ? '' : ''}</span></div>`; }).join('')}
  <h3>Staff</h3>${Object.keys(E).filter(t => t !== 'ceo').map(t => `<div class="msrow"><b><span class="dot" style="background:${LINES[E[t].line][1]}"></span>${E[t].n}</b><span>${abil(t)}${salaried(t) ? ' <span class="sal">$5</span>' : ' <span class="ent">entry</span>'}${E[t].uniq ? ' <span class="uni">one each</span>' : ''} · ${E[t].sup} in the game</span></div>`).join('')}
  <h3>Campaigns</h3>${Object.keys(CAMPN).map(k => `<div class="msrow"><b>${CAMPN[k]}</b><span>${CAMPD[k]}</span></div>`).join('')}`;
}
function msOpenCount() { return Object.keys(MS).filter(k => !G.msTaken[k] && !G.players.some(p => has(p, k))).length; }
function msBoardHTML() {
  const me = (onlineActive() && P(ONLINE.seat)) || activeHuman() || G.players.find(x => !x.ai);
  const rank = k => me && has(me, k) ? 0 : (!G.msTaken[k] && !G.players.some(p => has(p, k))) ? 1 : G.claimed[k] ? 2 : G.players.some(p => has(p, k)) ? 3 : 4;
  const keys = Object.keys(MS).map((k, i) => [k, i]).sort((a, b) => (rank(a[0]) - rank(b[0])) || (a[1] - b[1])).map(x => x[0]);
  let lastR = -1;
  const heads = {0:`Yours${me ? ' (' + esc(me.name) + ')' : ''}`, 1:'Still available', 2:'Claimed this turn', 3:'Held by others', 4:'Closed'};
  const rows = keys.map(k => {
    const r = rank(k), head = r !== lastR ? `<div class="mshead">${heads[r]}</div>` : ''; lastR = r;
    const who = G.players.filter(p => has(p, k));
    let st, cls;
    if (who.length && G.claimed[k]) { st = `Claimed this turn by ${who.map(p => `<b style="color:${p.color}">${esc(p.name)}</b>`).join(', ')} · others can still match it this turn`; cls = 'now'; }
    else if (who.length) { st = `Held by ${who.map(p => `<b style="color:${p.color}">${esc(p.name)}</b>`).join(', ')}`; cls = 'held'; }
    else if (G.msTaken[k]) { st = 'Closed'; cls = 'closed'; }
    else { st = 'Still available'; cls = 'open'; }
    const bar = who.length ? who.map(p => p.color).join(',') : '';
    if (me && has(me, k)) cls += ' mine';
    return head + `<div class="msc ${cls}" ${who.length ? `style="--mc:${(me && has(me, k) ? me : who[0]).color}"` : ''}><b>${MS[k].n}</b><span>${MS[k].d}</span><small>${st}</small></div>`;
  }).join('');
  return `<h2>Milestones</h2><p class="mut">The first player to do each thing gets a bonus for the rest of the game. Anyone who does the same thing in that same turn gets it too; after that it closes. ${msOpenCount()} still available.</p><div class="msgrid">${rows}</div>`;
}
function overlayHTML() {
  if (UI.msv) return `<div class="ovl" onclick="if(event.target===this){UI.msv=0;render()}"><div class="card">${msBoardHTML()}<button class="btn wide" onclick="UI.msv=0;render()">Close</button></div></div>`;
  if (UI.stats) return `<div class="ovl" onclick="if(event.target===this){UI.stats=0;render()}"><div class="card rep"><h2>Stats</h2>${liveStatsHTML()}<button class="btn wide" onclick="UI.stats=0;render()">Close</button></div></div>`;
  if (UI.rules) return `<div class="ovl" onclick="if(event.target===this){UI.rules=0;render()}"><div class="card">${rulesHTML()}<button class="btn wide" onclick="UI.rules=0;render()">Close</button></div></div>`;
  if (UI.menu) return `<div class="ovl" onclick="if(event.target===this){UI.menu=0;render()}"><div class="card"><h2>Menu</h2><p class="mut">${onlineActive() ? `Online room ${ONLINE.code}. The game is saved on the server; you can leave and rejoin from the title page.` : 'The game saves automatically on this device.'}</p><button class="btn ${G.coach ? 'teal' : 'plain'} wide" onclick="G.coach=!G.coach;UI.coachHide=0;save();render()">Strategy coach: ${G.coach ? 'On' : 'Off'}</button><button class="btn wide" onclick="UI.menu=0;render()">Back to game</button>${onlineActive() ? `<button class="btn teal wide" onclick="shareRoom()">Invite link for room ${ONLINE.code}</button><button class="btn red wide" onclick="onlineLeave()">Leave (rejoin any time)</button>` : `<button class="btn red wide" onclick="uiQuit()">Quit to main menu</button>`}</div></div>`;
  if (UI.view != null) {
    const p = P(UI.view), hp = activeHuman();
    const seeRes = G.reserveShown || (hp === p) || (hp && has(hp, 'cash20'));
    return `<div class="ovl" onclick="if(event.target===this){UI.view=null;render()}"><div class="card"><h2 style="color:${p.color}">${esc(p.name)}</h2><p class="mut">${p.ai ? 'AI ' + p.level : 'Human'} · $${p.cash} · price $${price(p)} · ${G.rests.filter(r => r.o === p.i).length} restaurants · payday $${salaryInfo(p).due}</p><p class="mut">Stock: ${fmtGoods(p.inv) || 'none'} · Reserve card: ${seeRes && p.reserve ? '$' + p.reserve : 'hidden'}</p><h3>Company chart</h3>${orgChartHTML(p)}<h3>Staff</h3>${sortEmps(p).map(e => empRow(p, e, `<span class="mut">${e.st === 'work' ? 'working' : e.st === 'busy' ? 'busy' : 'beach'}</span>`)).join('')}<h3>Milestones</h3>${p.ms.length ? p.ms.map(k => `<div class="sale"><b>${MS[k].n}</b> — ${MS[k].d}</div>`).join('') : '<p class="mut">None yet.</p>'}<button class="btn wide" onclick="UI.view=null;render()">Close</button></div></div>`;
  }
  return '';
}
// ================================================================ TITLE PAGE
function titleSignSVG() {
  // Original roadside pylon sign, drawn for this game.
  const bulbs = [];
  for (let k = 0; k < 15; k++) bulbs.push(`<circle class="bulb" style="animation-delay:${(k % 3) * .35}s" cx="${62 + k * 17.5}" cy="118" r="3.2"/>`);
  for (let k = 0; k < 15; k++) bulbs.push(`<circle class="bulb" style="animation-delay:${((k + 1) % 3) * .35}s" cx="${62 + k * 17.5}" cy="196" r="3.2"/>`);
  const rays = Array.from({length: 12}, (_, k) => { const a = k * Math.PI / 6; return `<line x1="${180 + Math.cos(a) * 14}" y1="${46 + Math.sin(a) * 14}" x2="${180 + Math.cos(a) * 34}" y2="${46 + Math.sin(a) * 34}"/>`; }).join('');
  return `<svg class="tsign" viewBox="0 0 360 330" role="img" aria-label="Drive-Thru Dynasty roadside sign">
    <rect x="168" y="200" width="24" height="120" fill="#2a2420"/><rect x="172" y="200" width="6" height="120" fill="#4a4038"/>
    <rect x="120" y="314" width="120" height="12" rx="3" fill="#2a2420"/>
    <g stroke="#e0a526" stroke-width="5" stroke-linecap="round">${rays}</g>
    <circle cx="180" cy="46" r="11" fill="#e0a526" stroke="#2a2420" stroke-width="3"/>
    <line x1="180" y1="80" x2="180" y2="106" stroke="#2a2420" stroke-width="6"/>
    <path d="M40 106 L330 100 L320 208 L50 214 Z" fill="#2a2420" transform="translate(5 5)"/>
    <path d="M40 106 L330 100 L320 208 L50 214 Z" fill="#fbf5e8" stroke="#2a2420" stroke-width="4"/>
    <g fill="#e0a526" stroke="#2a2420" stroke-width="1">${bulbs.join('')}</g>
    <text x="185" y="150" text-anchor="middle" font-family="Archivo,sans-serif" font-weight="800" font-size="17" letter-spacing="6" fill="#2f7f7a">DRIVE-THRU</text>
    <text x="185" y="184" text-anchor="middle" font-family="'Alfa Slab One',Georgia,serif" font-size="38" fill="#2a2420" transform="translate(2.5 2.5)">DYNASTY</text>
    <text x="185" y="184" text-anchor="middle" font-family="'Alfa Slab One',Georgia,serif" font-size="38" fill="#c8442f">DYNASTY</text>
    <path d="M232 228 h86 l16 16 l-16 16 h-86 Z" fill="#2f7f7a" stroke="#2a2420" stroke-width="3"/>
    <text x="272" y="249" text-anchor="middle" font-family="Archivo,sans-serif" font-weight="800" font-size="12" letter-spacing="2" fill="#fbf5e8">OPEN</text>
    <path d="M128 232 h-70 l-14 14 l14 14 h70 Z" fill="#e0a526" stroke="#2a2420" stroke-width="3"/>
    <text x="92" y="251" text-anchor="middle" font-family="Archivo,sans-serif" font-weight="800" font-size="11" letter-spacing="1.5" fill="#2a2420">BURGERS</text>
  </svg>`;
}
function titleHTML() {
  const sv = loadSave(), H = loadHistory();
  return `<div class="title"><div class="trays"></div><div class="tinner">
    <div class="tribbon">Est. 1958 · Franchise No. 1</div>
    ${titleSignSVG()}
    <p class="ttag">Hire the crew. Run the ads. Undercut the competition.<br>The fast-food empire game for 2 to 4 tycoons.</p>
    <button class="btn tenter" onclick="ENTERED=1;render();window.scrollTo&&window.scrollTo(0,0)">Come on in</button>
    ${sv && !sv.over ? `<button class="btn teal tsub" onclick="ENTERED=1;resume()">Continue saved game · turn ${sv.round || 1}</button>` : ''}
    ${storedRoom() ? `<button class="btn teal tsub" onclick="onlineRejoin()">Rejoin online room ${esc(storedRoom().code)}</button>` : ''}
    <button class="btn plain tsub" onclick="openJoin('')">Join a friend's online game</button>
    ${H.length ? `<button class="btn plain tsub" onclick="ENTERED=1;UI.histOpen=1;render()">Past results (${H.length})</button>` : ''}
    <div class="tfine">Human or computer players · Strategy coach for new players · Saves on this device</div>
  </div></div>`;
}
function setupHTML() {
  const S = SETUP, sv = loadSave();
  let h = `<div class="hero"><h1>Drive-Thru<br><span>Dynasty</span></h1><p>Build a burger-and-pizza empire one employee at a time.</p></div>`;
  if (UI.notice) h += `<div class="card warn">${esc(UI.notice)}</div>`;
  if (sv && !sv.over) h += `<button class="btn teal wide" onclick="resume()">Continue saved game (turn ${sv.round || 1})</button>`;
  { const rm = storedRoom(); if (rm) h += `<button class="btn teal wide" onclick="onlineRejoin()">Rejoin online room ${esc(rm.code)}</button>`; }
  h += `<button class="btn plain wide" onclick="openJoin('')">Join a friend's online game</button>`;
  const seg = (opts, cur, fn, cls = '') => `<div class="seg ${cls}">${opts.map(([v, l, sub]) => `<button class="${v === cur ? 'on' : ''}" onclick="${fn(v)}">${l}${sub ? `<small>${sub}</small>` : ''}</button>`).join('')}</div>`;
  h += `<div class="card setup"><div class="stitle"><h2>Open a new franchise</h2><span class="mut">Pick your table and who's running each chain.</span></div>`;
  h += `<div class="countrow"><span class="slabel">Play</span>${seg([[0, 'On this device'], [1, 'Online']], SETUP.online ? 1 : 0, v => `SETUP.online=${v};${v ? 'SETUP.p[1].ai=false;' : ''}render()`, 'count wide2')}</div>`;
  if (SETUP.online) h += `<p class="mut" style="font-size:12px;margin:6px 0 0">Each friend plays on their own phone or computer. You'll get a room code to send them.</p>`;
  h += `<div class="countrow" style="margin-top:10px"><span class="slabel">Table for</span>${seg([[2, '2'], [3, '3'], [4, '4']], S.n, v => `SETUP.n=${v};render()`, 'count')}</div>`;
  h += `<div class="seats">`;
  for (let i = 0; i < S.n; i++) {
    const p = S.p[i];
    if (SETUP.online && i > 0 && !p.ai) { h += `<div class="seat" style="--pc:${PCOL[i]}"><div class="badgeband"><span>Open seat</span><span class="seatno">Chain ${i + 1}</span></div>
      <div class="seatbody"><div class="lname wait">A friend joins here</div>${seg([[0, 'Friend'], [1, 'Computer']], 0, v => `SETUP.p[${i}].ai=${v ? 'true' : 'false'};render()`, 'pc')}<div class="humnote">They pick their name when they join.</div></div></div>`; continue; }
    h += `<div class="seat" style="--pc:${PCOL[i]}"><div class="badgeband"><span>Hello, my name is</span><span class="seatno">Chain ${i + 1}</span></div>
      <div class="seatbody"><input type="text" class="badgename" maxlength="14" value="${esc(p.name)}" aria-label="Name for chain ${i + 1}" oninput="SETUP.p[${i}].name=this.value">
      ${SETUP.online && i === 0 ? '' : seg([[0, SETUP.online ? 'Friend' : 'Human'], [1, 'Computer']], p.ai ? 1 : 0, v => `SETUP.p[${i}].ai=${v ? 'true' : 'false'};render()`, 'pc')}
      ${SETUP.online && i === 0 ? `<div class="humnote">You · host</div>` : p.ai ? `<div class="slabel">Skill</div>${seg([['easy', 'Easy', 'trainee'], ['medium', 'Medium', 'manager'], ['hard', 'Hard', 'tycoon']], p.level, v => `SETUP.p[${i}].level='${v}';render()`, 'pc lv')}` : `<div class="humnote">You'll play this chain.</div>`}</div></div>`;
  }
  h += `</div>`;
  h += `<div class="coachrow"><div><b>Strategy coach</b><div class="mut">Short tips each step to learn the game and its strategy.</div></div>${seg([[1, 'On'], [0, 'Off']], SETUP.coach ? 1 : 0, v => `SETUP.coach=${v ? 'true' : 'false'};render()`)}</div>`;
  if (SETUP.online) h += `<button class="btn red wide big" ${UI.creating ? 'disabled' : ''} onclick="onlineCreate()">${UI.creating ? 'Creating room…' : 'Create online room'}</button>${UI.onErr ? `<p class="warnt">${esc(UI.onErr)}</p>` : ''}</div>`;
  else h += `<button class="btn red wide big" onclick="newGame(SETUP.p.slice(0,SETUP.n).map(p=>({...p})))">Open for business</button></div>`;
  h += historyHTML();
  h += `<details class="card"><summary>Rules</summary>${rulesHTML()}</details>`;
  return h;
}
function resume() {
  const s = loadSave(); if (!s) return; RUN++; G = s; UI = {};
  if (G.phase === 'work' && G.T) { const p = curP(); if (p.ai) { G.T = null; } }
  step();
}

// ================================================================ END-OF-GAME REPORT
const HIST_KEY = 'dtd-history';
function loadHistory() { try { return JSON.parse(localStorage.getItem(HIST_KEY) || '[]'); } catch (e) { return []; } }
function saveHistory(R) { try { const h = loadHistory().filter(x => x.id !== R.id); h.unshift(R); localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(0, 300))); } catch (e) {} cloudPush([R]); }
// ---- online saving: reports are kept on the server under a results code
const CODE_KEY = 'dtd-code', CODE_ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CODE_RE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const CLOUD = {status:'idle', msg:''};
function myCode() {
  let c = null; try { c = localStorage.getItem(CODE_KEY); } catch (e) {}
  if (!c || !CODE_RE.test(c)) {
    const a = new Uint8Array(8); (window.crypto || crypto).getRandomValues(a);
    c = [...a].map(x => CODE_ALPH[x % 32]).join(''); c = c.slice(0, 4) + '-' + c.slice(4);
    try { localStorage.setItem(CODE_KEY, c); } catch (e) {}
  }
  return c;
}
const cloudOK = () => typeof fetch === 'function' && typeof location !== 'undefined' && /^https?:$/.test(location.protocol || '');
async function cloudApi(method, body, code) {
  const r = await fetch('/api/results' + (method === 'GET' ? '?code=' + encodeURIComponent(code) : ''), {method, headers:body ? {'Content-Type':'application/json'} : undefined, body:body ? JSON.stringify(body) : undefined});
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
function setLocalHistory(arr) { try { localStorage.setItem(HIST_KEY, JSON.stringify(arr.slice(0, 300))); } catch (e) {} }
function refreshHist() {
  const el = typeof document !== 'undefined' && document.getElementById && document.getElementById('histbox');
  if (el) el.outerHTML = historyHTML();
}
async function cloudSync() {
  if (!cloudOK()) return;
  const code = myCode(); CLOUD.status = 'sync'; refreshHist();
  try {
    let d = await cloudApi('GET', null, code);
    const gone = new Set(d.deleted || []), have = new Set(d.results.map(r => r.id));
    const missing = loadHistory().filter(r => !gone.has(r.id) && !have.has(r.id));
    if (missing.length) d = await cloudApi('POST', {code, reports:missing});
    setLocalHistory(d.results); CLOUD.status = 'ok';
  } catch (e) { CLOUD.status = 'off'; }
  refreshHist();
}
async function cloudPush(reports) {
  if (!cloudOK()) return;
  try { await cloudApi('POST', {code:myCode(), reports}); CLOUD.status = 'ok'; } catch (e) { CLOUD.status = 'off'; }
  refreshHist();
}
async function useCode() {
  const inp = document.getElementById('codein'); if (!inp) return;
  let c = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length === 8) c = c.slice(0, 4) + '-' + c.slice(4);
  if (!CODE_RE.test(c)) { CLOUD.msg = 'That code doesn\'t look right. It is 8 characters, like ABCD-2345.'; refreshHist(); return; }
  try { localStorage.setItem(CODE_KEY, c); } catch (e) {}
  CLOUD.msg = `Now using code ${c}. Results from this device were added to it.`; UI.codeEdit = 0; UI.histOpen = 1;
  await cloudSync();
}
function copyCode() {
  const c = myCode();
  try { navigator.clipboard.writeText(c).then(() => { CLOUD.msg = 'Code copied.'; refreshHist(); }, () => {}); } catch (e) {}
}
function buildReport() {
  const order = [...G.players].sort((a, b) => (b.cash - a.cash) || (G.order.indexOf(a.i) - G.order.indexOf(b.i)));
  const R = {v:1, id:Date.now().toString(36) + rnd(1e6).toString(36), date:new Date().toISOString().slice(0, 10), rounds:G.round, breaks:G.breakRounds || [], n:G.n,
    players:order.map((p, k) => {
      const t = st(p);
      return {seat:p.i, name:p.name, ai:p.ai, style:p.ai ? (p.style0 ? `${sty({style:p.style0}).label}, then ${sty(p).label} from turn ${p.pivoted}` : sty(p).label) : null, level:p.level, color:p.color, cash:p.cash, rank:k + 1, rests:G.rests.filter(r => r.o === p.i).length, staff:p.emps.length - 1,
        ms:Object.keys(t.msR).sort((a, b) => t.msR[a] - t.msR[b]).map(k2 => [k2, t.msR[k2]]),
        s:{sales:t.sales, wt:t.wt, cfo:t.cfo, paid:t.paid, served:t.served, items:t.items, hires:t.hires, trains:t.trains, camps:t.camps, fired:t.fired, waste:t.waste, first:t.firstSale, best:t.bestDinner},
        series:t.cash};
    })};
  R.story = storyLines(R);
  R.players.forEach(p => p.tips = rundown(R, p));
  return R;
}
const campTotal = c => Object.values(c || {}).reduce((a, b) => a + b, 0);
const income = s => s.sales + s.wt + s.cfo;
function storyLines(R) {
  const L = [], W = R.players[0], second = R.players[1];
  L.push(`${W.name} won with $${W.cash}${second ? `, $${W.cash - second.cash} ahead of ${second.name}` : ''}, after ${R.rounds} turns.`);
  if (R.breaks.length) L.push(`The bank first broke in turn ${R.breaks[0]}${R.breaks[1] ? ` and ran dry for good in turn ${R.breaks[1]}` : ''}.`);
  // lead changes
  let leader = null, changes = 0, firstLead = null;
  for (let r = 0; r < R.rounds; r++) {
    let best = null; for (const p of R.players) { const c = (p.series || [])[r]; if (c == null) continue; if (!best || c > best.c) best = {c, name:p.name}; }
    if (!best || best.c <= 0) continue;
    if (leader && best.name !== leader) changes++;
    if (!leader) firstLead = {name:best.name, r:r + 1};
    leader = best.name;
  }
  if (firstLead) L.push(changes ? `${firstLead.name} was first to pull ahead (turn ${firstLead.r}); the lead changed hands ${changes} time${changes === 1 ? '' : 's'}.` : `${firstLead.name} took the lead in turn ${firstLead.r} and never gave it up.`);
  const firstSale = R.players.filter(p => p.s.first).sort((a, b) => a.s.first - b.s.first)[0];
  if (firstSale) L.push(`${firstSale.name} made the first sale, in turn ${firstSale.s.first}.`);
  const topD = [...R.players].sort((a, b) => b.s.best - a.s.best)[0];
  if (topD && topD.s.best) L.push(`Biggest single dinner: ${topD.name} with $${topD.s.best}.`);
  const mostMs = [...R.players].sort((a, b) => b.ms.length - a.ms.length)[0];
  if (mostMs && mostMs.ms.length) L.push(`${mostMs.name} collected the most milestones (${mostMs.ms.length}).`);
  return L;
}
function rundown(R, P) {
  const W = R.players[0], T = [], s = P.s, inc = income(s);
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  if (P.rank === 1) {
    const src = [['food and drink sales', s.sales], ['waitresses', s.wt], ['CFO bonus', s.cfo]].sort((a, b) => b[1] - a[1])[0];
    T.push(`You won. Most of your $${inc} income came from ${src[0]} ($${src[1]}).`);
    const others = R.players.slice(1);
    const avgServed = others.length ? others.reduce((a, p) => a + p.s.served, 0) / others.length : 0;
    if (s.served > avgServed * 1.2) T.push(`You served ${s.served} houses, well above your rivals' average of ${Math.round(avgServed)}. Winning houses is what wins games.`);
    if (s.first && others.every(p => !p.s.first || p.s.first >= s.first)) T.push(`You were first to make a sale (turn ${s.first}), which got your money engine going early.`);
    const key = P.ms.map(m => m[0]).filter(k => ['train', 'billboard', 'mburger', 'mpizza', 'mdrink', 'cash100', 'waitress', 'price'].includes(k));
    if (key.length) T.push(`Key milestones helped: ${key.map(k => MS[k].n).join(', ')}.`);
    if (pct(s.paid, inc) < 25) T.push(`You kept salaries to ${pct(s.paid, inc)}% of income, so most of what you earned stayed in the bank.`);
    if (T.length < 3) T.push('Next time, try a different opening or a harder AI to stretch yourself.');
    return T.slice(0, 5);
  }
  T.push(`You finished ${ordinal(P.rank)}, $${W.cash - P.cash} behind ${W.name}.`);
  if (s.served < W.s.served * 0.7) T.push(`${W.name} served ${W.s.served} houses to your ${s.served}. More campaigns near houses you're closest to means more sales.`);
  if (campTotal(s.camps) < campTotal(W.s.camps)) T.push(`You ran ${campTotal(s.camps)} campaign${campTotal(s.camps) === 1 ? '' : 's'} to ${W.name}'s ${campTotal(W.s.camps)}. Demand only exists where someone advertises.`);
  if (!s.first || (W.s.first && s.first > W.s.first + 1)) T.push(`Your first sale came ${s.first ? `in turn ${s.first}` : 'never'}${W.s.first ? `, vs turn ${W.s.first} for ${W.name}` : ''}. Have a kitchen and a marketer working by turn 3 or 4.`);
  if (inc && pct(s.paid, inc) > 35) T.push(`Salaries ate ${pct(s.paid, inc)}% of your income. Fire trained staff who sit on the beach, and aim for “First to train” ($15 off every payday).`);
  if (s.waste > 12) T.push(`You threw away ${s.waste} items. Make roughly what the houses you can win actually want.`);
  if (P.rests < W.rests) T.push(`${W.name} had ${W.rests} restaurants to your ${P.rests}. A Local Manager (from a Junior VP) lets you open nearer to more houses.`);
  if (W.s.cfo > 0 && s.cfo === 0) T.push(`${W.name}'s CFO bonus was worth $${W.s.cfo}. A CFO (from a Senior VP), or reaching $100 first, adds 50% to every dinner.`);
  const missed = W.ms.map(m => m[0]).filter(k => !P.ms.some(m => m[0] === k) && ['train', 'billboard', 'mburger', 'mpizza', 'mdrink', 'waitress', 'price', 'cash100'].includes(k));
  if (missed.length) T.push(`${W.name} beat you to: ${missed.slice(0, 3).map(k => MS[k].n).join(', ')}. Early milestones pay off for the whole game.`);
  if (T.length === 1) T.push('It was close. Small edges like turn order, price ties and a well-placed campaign decided it.');
  return T.slice(0, 6);
}
function ordinal(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }
function cashChartSVG(R) {
  const W = 560, H = 220, pad = 34, n = Math.max(1, ...R.players.map(p => (p.series || []).length));
  const max = Math.max(50, ...R.players.flatMap(p => p.series || []));
  const x = i => pad + (W - pad - 10) * (n === 1 ? 0.5 : i / (n - 1)), y = v => H - 24 - (H - 40) * v / max;
  let o = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block" font-family="Archivo,Arial,sans-serif">`;
  for (const f of [0, .5, 1]) { const v = Math.round(max * f); o += `<line x1="${pad}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" stroke="#d9c9a8"/><text x="${pad - 4}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#6f6150">$${v}</text>`; }
  for (let i = 0; i < n; i += Math.max(1, Math.ceil(n / 8))) o += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#6f6150">${i + 1}</text>`;
  for (const r of R.breaks) if (r <= n) o += `<line x1="${x(r - 1)}" x2="${x(r - 1)}" y1="10" y2="${H - 24}" stroke="#c8442f" stroke-dasharray="4 4"/><text x="${x(r - 1) + 3}" y="20" font-size="10" fill="#c8442f">bank broke</text>`;
  for (const p of [...R.players].reverse()) {
    const ser = p.series || []; const pts = ser.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    o += `<polyline points="${pts}" fill="none" stroke="${p.color}" stroke-width="3" stroke-linejoin="round"/>`;
    const last = ser.length - 1; if (last >= 0) o += `<circle cx="${x(last)}" cy="${y(ser[last])}" r="4" fill="${p.color}" stroke="#2a2420"/>`;
  }
  return o + '</svg>';
}
function statsTableHTML(R, final = true) {
  const rows = [...(final && R.players.some(p => p.style) ? [['Game plan', p => p.style ? esc(p.style) : '—']] : []), ['Final cash', p => '$' + p.cash], ['Food & drink sales', p => '$' + p.s.sales], ['Waitress income', p => '$' + p.s.wt], ['CFO bonus', p => '$' + p.s.cfo], ['Salaries paid', p => '$' + p.s.paid],
    ['Houses served', p => p.s.served], ['Burgers / pizzas sold', p => `${p.s.items.burger} / ${p.s.items.pizza}`], ['Drinks sold', p => p.s.items.soda + p.s.items.lemonade + p.s.items.beer],
    ['Best dinner', p => '$' + p.s.best], ['First sale', p => p.s.first ? 'Turn ' + p.s.first : '—'], ['Campaigns', p => campTotal(p.s.camps)], ['Restaurants', p => p.rests],
    ['Hires / trainings', p => `${p.s.hires} / ${p.s.trains}`], ['Staff at end', p => p.staff], ['Let go', p => p.s.fired], ['Items thrown away', p => p.s.waste], ['Milestones', p => p.ms.length]];
  return `<div class="scroll"><table class="rt"><thead><tr><th></th>${R.players.map(p => `<th style="color:${p.color}">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${rows.map(([l, f]) => `<tr><td>${l}</td>${R.players.map(p => `<td>${f(p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function liveStatsHTML() {
  let R; try { R = buildReport(); } catch (e) { return '<p class="mut">Stats will appear once the first turn is under way.</p>'; }
  return `<p class="mut">Live standings after ${G.round || 0} turn${G.round === 1 ? '' : 's'}, highest cash first. The full report with a rundown comes at game end.</p><h3>Cash by turn</h3>${cashChartSVG(R)}<div class="legend">${R.players.map(p => `<span><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</span>`).join('')}</div><h3>Stats</h3>${statsTableHTML(R, false)}`;
}
function reportHTML(R, shared) {
  const me = R.players.find(p => !p.ai);
  let h = `<div class="card rep"><div class="podium">${R.players.map(p => `<div class="pod r${p.rank}" style="--pc:${p.color}"><span class="pr">${ordinal(p.rank)}</span><b>${esc(p.name)}</b><span class="pc">$${p.cash}</span><small>${p.ai ? 'AI ' + p.level : 'Human'}</small></div>`).join('')}</div>`;
  h += `<p class="mut" style="text-align:center">${R.date} · ${R.n} players · ${R.rounds} turns</p>`;
  h += `<h3>How the game went</h3><ul class="story">${R.story.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
  h += `<h3>Cash by turn</h3>${cashChartSVG(R)}<div class="legend">${R.players.map(p => `<span><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</span>`).join('')}</div>`;
  h += `<h3>Stats</h3>${statsTableHTML(R)}`;
  h += `<h3>Milestones</h3>${R.players.map(p => `<div class="sale"><span class="dot" style="background:${p.color}"></span><b>${esc(p.name)}</b>: ${p.ms.length ? p.ms.map(([k, r]) => `${MS[k] ? MS[k].n : k} <span class="mut">(t${r})</span>`).join(', ') : '<span class="mut">none</span>'}</div>`).join('')}`;
  const mySeat = R.meSeat != null ? R.meSeat : (onlineActive() ? ONLINE.seat : null);
  const focus = mySeat != null && R.players.some(p => p.seat === mySeat) ? R.players.filter(p => p.seat === mySeat) : R.players.filter(p => !p.ai);
  for (const p of (focus.length ? focus : [R.players[0]])) h += `<div class="tip" style="margin-top:12px"><b class="tt">Rundown · ${esc(p.name)}</b><ul>${p.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  h += `<div class="row" style="margin-top:10px"><button class="btn teal" onclick="shareReport()">Share results</button><button class="btn plain" onclick="copySummary()">Copy summary</button></div><div id="shareout" class="mut" style="margin-top:6px;word-break:break-all"></div>`;
  h += shared ? `<button class="btn red wide" onclick="history.replaceState(null,'',location.pathname);UI={};render()">Play Drive-Thru Dynasty</button>` : `<button class="btn red wide" onclick="uiQuit()">New game</button>`;
  UI.curReport = R;
  return h + `</div>`;
}
// ---- sharing: the whole report travels inside the link (#r=...)
async function encodeReport(R) {
  const json = JSON.stringify(R), bytes = new TextEncoder().encode(json);
  let data = bytes, tag = 'j';
  try { if (typeof CompressionStream !== 'undefined') { const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')); data = new Uint8Array(await new Response(cs).arrayBuffer()); tag = 'z'; } } catch (e) { data = bytes; tag = 'j'; }
  let bin = ''; for (let i = 0; i < data.length; i++) bin += String.fromCharCode(data[i]);
  return tag + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function decodeReport(str) {
  const tag = str[0], b64 = str.slice(1).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4)), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  let out = bytes;
  if (tag === 'z') { const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); out = new Uint8Array(await new Response(ds).arrayBuffer()); }
  return JSON.parse(new TextDecoder().decode(out));
}
function summaryText(R) {
  return `Drive-Thru Dynasty (${R.date}, ${R.rounds} turns)\n` + R.players.map(p => `${p.rank}. ${p.name}${p.ai ? ' (AI ' + p.level + ')' : ''}: $${p.cash}, ${p.s.served} houses served, ${p.ms.length} milestones`).join('\n');
}
async function shareReport() {
  const R = UI.curReport; if (!R) return; const out = document.getElementById('shareout');
  const url = `${location.origin}${location.pathname}#r=${await encodeReport(R)}`;
  const text = summaryText(R);
  try { if (navigator.share) { await navigator.share({title:'Drive-Thru Dynasty results', text, url}); if (out) out.textContent = 'Shared.'; return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); if (out) out.textContent = 'Link copied. Anyone who opens it sees this report.'; }
  catch (e) { if (out) out.innerHTML = `Copy this link: <input type="text" style="width:100%" value="${esc(url)}" onclick="this.select()">`; }
}
async function copySummary() {
  const R = UI.curReport, out = document.getElementById('shareout'); if (!R) return;
  try { await navigator.clipboard.writeText(summaryText(R)); if (out) out.textContent = 'Summary copied.'; } catch (e) { if (out) out.innerHTML = `<textarea style="width:100%;height:90px">${esc(summaryText(R))}</textarea>`; }
}
function cloudHTML() {
  if (!cloudOK()) return '';
  const st = {sync:'Syncing…', ok:'Saved online', off:'Offline right now. Results are kept on this device and will upload next time.', idle:'Saved online'}[CLOUD.status];
  return `<div class="cloud"><div class="cloudtop"><div><div class="slabel" style="margin:0">Your results code</div><div class="code">${myCode()}</div></div><button class="btn sm plain" onclick="copyCode()">Copy</button></div>
    <div class="cstat ${CLOUD.status}">${st}</div>
    <p class="mut">Write this code down. On another device, or if your browser is ever cleared, enter it below to bring all your results back.</p>
    ${UI.codeEdit ? `<div class="row"><input id="codein" type="text" maxlength="9" placeholder="ABCD-2345" autocapitalize="characters" autocomplete="off" style="width:130px;text-transform:uppercase"><button class="btn sm teal" onclick="useCode()">Use code</button><button class="btn sm plain" onclick="UI.codeEdit=0;CLOUD.msg='';refreshHist()">Cancel</button></div>` : `<button class="btn sm plain" onclick="UI.codeEdit=1;CLOUD.msg='';refreshHist()">Use a code from another device</button>`}
    ${CLOUD.msg ? `<p class="ok">${esc(CLOUD.msg)}</p>` : ''}</div>`;
}
function historyHTML() {
  const H = loadHistory();
  if (!H.length) return `<div class="card" id="histbox"><h2>Past results &amp; stats</h2><p class="mut">Finish a game and its full report (stats, cash chart, rundown and share link) is saved here. During a game, tap <b>Stats</b> at the top for live numbers.</p>${cloudHTML()}</div>`;
  return `<details class="card" id="histbox" ${UI.histOpen ? 'open' : ''} ontoggle="UI.histOpen=this.open"><summary>Past results &amp; stats (${H.length})</summary>${cloudHTML()}${H.map((R, k) => `<div class="hrow"><button class="btn sm plain" onclick="openHistory(${k})">View</button><span><b>${R.date}</b> · ${esc(R.players[0].name)} won with $${R.players[0].cash} · ${R.players.map(p => esc(p.name)).join(', ')}</span><button class="btn sm plain" title="Delete" onclick="deleteHistory(${k})">✕</button></div>`).join('')}</details>`;
}
function openHistory(k) { const R = loadHistory()[k]; if (R) { UI.viewReport = R; render(); window.scrollTo && window.scrollTo(0, 0); } }
function deleteHistory(k) {
  const H = loadHistory(), R = H[k]; if (!R) return;
  if (typeof confirm === 'function' && cloudOK() && !confirm(`Delete the ${R.date} game? It will be removed from every device using your code.`)) return;
  H.splice(k, 1); setLocalHistory(H); render();
  if (cloudOK()) cloudApi('DELETE', {code:myCode(), id:R.id}).then(() => { CLOUD.status = 'ok'; }, () => { CLOUD.status = 'off'; });
}
async function openSharedFromHash() {
  const m = (location.hash || '').match(/^#r=(.+)$/); if (!m) return;
  try { UI.viewReport = await decodeReport(m[1]); render(); }
  catch (e) { const app = $('#app'); if (app) app.innerHTML += '<div class="card warn">This results link could not be opened. It may have been cut off when it was copied.</div>'; }
}

// ================================================================ INIT
SETUP = {n:4, coach:true, p:[{name:'You', ai:false, level:'medium'}, {name:'Betty', ai:true, level:'easy'}, {name:'Bruno', ai:true, level:'medium'}, {name:'Bea', ai:true, level:'hard'}]};
let rT; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { if (G || UI.viewReport) render(); }, 150); });
render();
openSharedFromHash();
onlineBoot();
cloudSync();
window.addEventListener('hashchange', () => { openSharedFromHash(); onlineBoot(); });
