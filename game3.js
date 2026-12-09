'use strict';
// Drive-Thru Dynasty add-on: Strategy Coach — short, situation-aware pointers for new players.

(function () {
  const css = `
.tip{position:relative;background:#fff6d6;border:3px solid var(--ink);border-left:10px solid var(--teal);border-radius:10px;padding:8px 30px 8px 10px;margin:10px 0;font-size:13.5px;line-height:1.35;box-shadow:3px 3px 0 var(--ink)}
.tip b.tt{display:block;font:15px/1.1 "Alfa Slab One",Georgia,serif;color:var(--teal);margin-bottom:3px}
.tip ul{margin:4px 0 0 16px;padding:0}
.tip li{margin:2px 0}
.tip .tx{position:absolute;top:4px;right:6px;border:0;background:none;font:800 18px Archivo,sans-serif;color:var(--mut);cursor:pointer;padding:2px 4px}
.tip .toff{font-size:11px;color:var(--mut);text-decoration:underline;cursor:pointer;background:none;border:0;padding:0;margin-top:4px}
`;
  const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
})();

if (SETUP && SETUP.coach === undefined) SETUP.coach = true;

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

// ---------------- wire in
const _newGame3 = newGame;
newGame = function (cfg) { _newGame3(cfg); G.coach = !!SETUP.coach; save(); render(); };
const _panelHTML3 = panelHTML;
panelHTML = function (hp) {
  const h = _panelHTML3(hp);
  if (!G || !G.coach || UI.handoff) return h;
  let p = hp;
  if (!p && G.phase === 'summary') p = G.players.find(x => !x.ai);
  return p ? coachHTML(p) + h : h;
};
const _setupHTML3 = setupHTML;
setupHTML = function () {
  const h = _setupHTML3();
  const tog = `<div class="row" style="padding:10px 0"><b>Strategy coach</b><button class="chip ${SETUP.coach ? 'on' : ''}" onclick="SETUP.coach=true;render()">On</button><button class="chip ${!SETUP.coach ? 'on' : ''}" onclick="SETUP.coach=false;render()">Off</button><span class="mut">Short tips each step to learn the game and its strategy.</span></div>`;
  return h.replace('<button class="btn red wide" onclick="newGame(', tog + '<button class="btn red wide" onclick="newGame(');
};
const _overlayHTML3 = overlayHTML;
overlayHTML = function () {
  const h = _overlayHTML3();
  if (UI.menu && G) return h.replace('<button class="btn wide" onclick="UI.menu=0;render()">Back to game</button>', `<button class="btn ${G.coach ? 'teal' : 'plain'} wide" onclick="G.coach=!G.coach;UI.coachHide=0;save();render()">Strategy coach: ${G.coach ? 'On' : 'Off'}</button><button class="btn wide" onclick="UI.menu=0;render()">Back to game</button>`);
  return h;
};
render();
