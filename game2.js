'use strict';
// Drive-Thru Dynasty add-ons: company org chart view, and undoing a misclicked hire (rules-legal only).

// ---------------- styles
(function () {
  const css = `
.org{overflow-x:auto;padding:6px 2px 4px}
.org .otop,.org .orow{display:flex;justify-content:center;gap:10px;min-width:max-content;margin:0 auto}
.org .orow{border-top:3px solid var(--ink);padding-top:12px;margin-top:12px;position:relative}
.org .ocol{display:flex;flex-direction:column;align-items:center;gap:6px;position:relative}
.org .ocol:before{content:"";position:absolute;top:-15px;left:50%;height:12px;border-left:3px solid var(--ink)}
.org .osub{display:flex;flex-direction:column;gap:5px;padding:2px 0 0 10px;border-left:3px solid var(--ink);margin-left:14px;align-self:flex-start}
.org .ob{width:98px;padding:5px 6px;border:2px solid var(--ink);border-top:7px solid var(--lc,var(--ink));border-radius:6px;background:#fff;font-size:11px;font-weight:800;line-height:1.15;text-align:center}
.org .ob i{display:block;font-style:normal;color:var(--red);font-size:10px}
.org .ob.empty{border-style:dashed;border-top-width:2px;color:var(--mut);background:transparent;font-weight:600}
.org .ob.ceo{width:130px;background:var(--ink);color:#fff;border-top-color:var(--red);font-size:13px;position:relative}
.org .ob.ceo small{display:block;font-weight:600;font-size:10px;opacity:.85}
.org .ob.mgr{background:#efe7d6}
.org .oside{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-top:12px;font-size:12px;font-weight:800}
.org .oside .ob{width:auto;opacity:.8}
.org .ofoot{text-align:center;font-size:12px;color:var(--mut);margin-top:8px}
.hired{display:flex;align-items:center;gap:6px;margin:4px 0}
`;
  const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
})();

// ---------------- org chart
const ORG_SHORT = {mt:'Mgmt Trainee', jvp:'Junior VP', vp:'Vice President', svp:'Senior VP', evp:'Executive VP', recruit:'Recruiting Girl', recmgr:'Recruiting Mgr', hrdir:'HR Director', trainer:'Trainer', coach:'Coach', guru:'Guru', kt:'Kitchen Trainee', bcook:'Burger Cook', bchef:'Burger Chef', pcook:'Pizza Cook', pchef:'Pizza Chef', errand:'Errand Boy', cart:'Cart Operator', truck:'Truck Driver', zep:'Zeppelin Pilot', mkt:'Marketing Trainee', campmgr:'Campaign Mgr', brandmgr:'Brand Mgr', branddir:'Brand Director', pricing:'Pricing Mgr', discount:'Discount Mgr', luxury:'Luxuries Mgr', waitress:'Waitress', cfo:'CFO', nbd:'New Business Dev.', local:'Local Mgr', regional:'Regional Mgr'};
const oname = t => ORG_SHORT[t] || E[t].n;
function liveAssign(p) {
  const a = {};
  for (const e of p.emps) { if (e.t === 'ceo' || e.st === 'busy') continue; a[e.u] = e.st === 'work' ? e.boss : 'beach'; }
  return a;
}
function orgChartHTML(p, assign) {
  const a = assign || liveAssign(p);
  const box = (e, cls) => `<div class="ob${cls ? ' ' + cls : ''}" style="--lc:${LINES[E[e.t].line][1]}">${oname(e.t)}${salaried(e.t) ? '<i>$5</i>' : ''}</div>`;
  const empty = n => Array.from({length:Math.max(0, n)}, () => '<div class="ob empty">open slot</div>').join('');
  const under = b => p.emps.filter(e => e.t !== 'ceo' && e.st !== 'busy' && String(a[e.u]) === String(b));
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
  const beach = p.emps.filter(e => e.t !== 'ceo' && e.st !== 'busy' && (a[e.u] === 'beach' || a[e.u] == null));
  const busy = p.emps.filter(e => e.st === 'busy');
  if (beach.length) h += `<div class="oside">Beach:${beach.map(e => box(e)).join('')}</div>`;
  if (busy.length) h += `<div class="oside">On campaigns:${busy.map(e => { const c = G.camps.find(c => c.u === e.u); return box(e).replace('</div>', `<i style="color:var(--mut)">#${c ? c.no : '?'}</i></div>`); }).join('')}</div>`;
  h += `<div class="ofoot">${err ? `<span class="warn">${err}</span>` : `${openSlotsFor(p, a)} open slot${openSlotsFor(p, a) === 1 ? '' : 's'} for turn order`}</div></div>`;
  return h;
}

// ---------------- hiring with undo
function hire(p, t) {
  const T = G.T; if (hiresLeft() <= 0 || !E[t].entry || !canTake(p, t)) return false;
  const from = T.hiresBasic > 0 ? 'basic' : 'mgr';
  if (from === 'basic') T.hiresBasic--; else T.hiresMgr--;
  const before = p.emps.map(x => x.u), had = has(p, 'hire3');
  const e = addEmp(p, t); T.hired++; log(`${p.name} hired a ${E[t].n}`, p.i);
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
  p.emps = p.emps.filter(x => x !== e); G.supply[e.t]++;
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

// ---------------- wire into the existing screens
const _restructureHTML = restructureHTML;
restructureHTML = function (p) {
  const h = _restructureHTML(p);
  return h.replace('<div class="row">', `<h3>Company chart (preview)</h3>${orgChartHTML(p, UI.assign)}<div class="row">`);
};
const _workHTML = workHTML;
workHTML = function (p) {
  let h = _workHTML(p);
  if (!G.T || G.T.p !== p.i) return h;
  const chart = `<details style="margin:6px 0"><summary>Company chart</summary>${orgChartHTML(p)}</details>`;
  h = h.replace('<div class="row">', chart + '<div class="row">');
  if (stepName() === 'recruit') {
    const list = G.T.hiredList || [];
    let extra = '';
    if (list.length) {
      extra = `<h3>Hired this turn</h3>` + list.map(r => `<div class="hired"><span class="chip flat"><span class="dot" style="background:${LINES[E[r.t].line][1]}"></span>${E[r.t].n}</span><button class="btn sm plain" onclick="uiUndoHire(${r.u})">Undo</button></div>`).join('') +
        `<p class="mut">Misclick? Undo gives the hire back so you can pick a different entry-level employee. Undo is only possible until you move on to training.</p>`;
    }
    const k = h.lastIndexOf('<button class="btn red wide"');
    if (k >= 0) h = h.slice(0, k) + extra + h.slice(k);
  }
  return h;
};
const _overlayHTML = overlayHTML;
overlayHTML = function () {
  const h = _overlayHTML();
  if (UI.view != null && !UI.rules && !UI.menu && G) return h.replace('<h3>Staff</h3>', `<h3>Company chart</h3>${orgChartHTML(P(UI.view))}<h3>Staff</h3>`);
  return h;
};
render();
