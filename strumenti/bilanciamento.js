/* LO SGUARDO — simulazioni di bilanciamento
   node strumenti/bilanciamento.js [partite]
   Un giocatore automatico "furbo" (prova tutte le sequenze di carte del turno) gioca migliaia di partite
   e misura: fin dove si arriva, quanto pesa ogni carta, legami, aure, segni, negozio. */
'use strict';
const S = require('../sguardo-regole.js');
const { R, CARDS, COMBOS, STARTER, LUC_MAX } = S;
const def = (c) => CARDS[c.id];
const N = +process.argv[2] || 2000;
const MAX_SED = 40;
R.fxHandler = null;

// ---- giocatore che guarda avanti: prova ogni sequenza di carte del turno e tiene la migliore
function evalState(G, G0) {
  if (G.mode === 'won') return 10000 - G.turno;
  if (G.mode === 'lost') return -10000;
  const atk = R.attackOf(G).dmg;
  let s = (G.emo.t - G0.emo.t) * 1.3;
  s += (G.luc - atk) * 1.6;
  s -= G.emo.r * 0.25;
  s += G.emo.p * 0.15;
  // la lettera in mano vale di piu' col tempo, le aure in mano aiutano il turno dopo
  for (const c of G.hand) { if (def(c).keep) s += 0.6; if (def(c).aura) s += 0.4; }
  if (G.mark && G.mark !== G0.mark) s += 1;
  return s;
}
function bestLine(G, depth) {
  let best = { s: evalState(G, G), seq: [] };
  const rec = (g, seq) => {
    const sc = evalState(g, G);
    if (sc > best.s) best = { s: sc, seq: seq.slice() };
    if (g.mode !== 'play' || g.occhiate <= 0) return;
    for (let i = 0; i < g.hand.length; i++) {
      if (!R.canPlay(g, i)) continue;
      const h = structuredClone(g);
      R.playCard(h, i);
      seq.push(g.hand[i].uid);
      rec(h, seq);
      seq.pop();
    }
  };
  rec(G, []);
  return best.seq;
}
function smartTurn(G, log) {
  const seq = bestLine(G);
  for (const u of seq) {
    const i = G.hand.findIndex((c) => c.uid === u);
    if (i < 0 || !R.canPlay(G, i)) break;
    const c = G.hand[i];
    const before = { t: G.emo.t, r: G.emo.r };
    const e = R.playCard(G, i);
    if (log && e) {
      const L = log.cards[c.id] || (log.cards[c.id] = { n: 0, t: 0, r: 0, wins: 0 });
      L.n++; L.t += Math.min(e.t, G.target) - before.t; L.r += e.r - before.r;
      if (e.win) L.wins++;
      for (const k of e.combos) log.bonds[k] = (log.bonds[k] || 0) + 1;
      if (e.aura.length) log.aura++;
      if (e.copy) log.copies++;
    }
    if (G.mode !== 'play') break;
  }
  if (G.mode === 'play') R.endTurn(G);
}

// ---- negozio: compra la carta che fa salire di piu' il valore del mazzo (lista di preferenze), riposa se serve
let SHOP_PREF = ['verita', 'album', 'lettera', 'carezza', 'urlo', 'promessa', 'insulto', 'ninna', 'respiro', 'diario', 'specchio', 'eco'];
function shopBot(G, mode) {
  if (mode === 'none') return;
  if (G.luc <= 6) { const r = G.shop.findIndex((it) => it.type === 'rest'); if (r >= 0) R.buy(G, r); }
  const cards = G.shop.map((it, i) => [it, i]).filter(([it]) => it.type === 'card');
  if (mode === 'heal') { for (const [it, i] of cards) if (['respiro', 'promessa', 'pacca', 'carezza', 'silenzio'].includes(it.card.id)) R.buy(G, i); return; }
  if (mode === 'random') { for (const [it, i] of S.shuffle(cards)) if (Math.random() < 0.5) R.buy(G, i); return; }
  const pref = SHOP_PREF || [];
  cards.sort((a, b) => (pref.indexOf(a[0].card.id) + 99) % 99 - (pref.indexOf(b[0].card.id) + 99) % 99);
  for (const [it, i] of cards) if (pref.includes(it.card.id) && G.deck.length < 18) R.buy(G, i);
  const weak = G.deck.find((c) => c.id === 'ombra') || G.deck.find((c) => c.id === 'foto');
  if (weak) R.removeCard(G, weak.uid);
}

function run(opts = {}) {
  const runs = opts.runs || N;
  const reached = [];
  const log = { cards: {}, bonds: {}, aura: 0, copies: 0 };
  const perSed = {}; // seduta -> {turns, dmg, n, lucEnd}
  const st = { explosions: 0, hides: 0, turns: 0, lacrime: 0 };
  for (let k = 0; k < runs; k++) {
    const G = R.newRun();
    if (opts.extra) for (const id of opts.extra) G.deck.push(S.mk(id));
    if (opts.extra) R.startSeduta(G, 1);
    let guard = 0;
    let sedStart = { turns: 0, dmg: 0 };
    while (G.mode !== 'lost' && G.seduta < MAX_SED && guard++ < 5000) {
      if (G.mode === 'play') smartTurn(G, opts.log ? log : null);
      else if (G.mode === 'won') {
        const P = perSed[G.seduta] || (perSed[G.seduta] = { n: 0, turns: 0, dmg: 0, luc: 0 });
        P.n++; P.turns += G.stats.turns - sedStart.turns + 1; P.dmg += G.stats.damage - sedStart.dmg; P.luc += G.luc;
        sedStart = { turns: G.stats.turns + 1, dmg: G.stats.damage };
        R.afterWin(G);
        if (G.mode === 'shop') { shopBot(G, opts.shop || 'smart'); R.leaveShop(G); }
      }
    }
    reached.push(G.seduta);
    st.explosions += G.stats.explosions; st.hides += G.stats.hides; st.turns += G.stats.turns; st.lacrime += G.lacrime;
  }
  reached.sort((a, b) => a - b);
  const q = (f) => reached[Math.floor(f * (reached.length - 1))];
  const surv = (n) => +(reached.filter((x) => x >= n).length / runs * 100).toFixed(0);
  return { q10: q(0.1), q25: q(0.25), median: q(0.5), q75: q(0.75), q90: q(0.9), max: reached[reached.length - 1],
    surv: { 2: surv(2), 3: surv(3), 5: surv(5), 8: surv(8), 10: surv(10), 15: surv(15), 20: surv(20) },
    expl: +(st.explosions / runs).toFixed(2), hides: +(st.hides / runs).toFixed(2), log, perSed };
}

module.exports = { run, smartTurn, set pref(p) { SHOP_PREF = p; } };

if (require.main === module) {
  const t0 = Date.now();
  const what = process.argv[3] || 'base';
  if (what === 'base') {
    const r = run({ log: true });
    console.log('BASE', JSON.stringify({ ...r, log: undefined, perSed: undefined }));
    console.log('per seduta (turni medi, danno medio, lucidita\' a fine seduta):');
    for (const n of Object.keys(r.perSed).slice(0, 16)) { const P = r.perSed[n]; console.log(`  ${n}: turni ${(P.turns / P.n).toFixed(1)}  danno ${(P.dmg / P.n).toFixed(1)}  luc ${(P.luc / P.n).toFixed(1)}  (${P.n})`); }
    const cs = Object.entries(r.log.cards).sort((a, b) => b[1].t / b[1].n - a[1].t / a[1].n);
    console.log('carte (giocate, tristezza media, rabbia media, vittorie):');
    for (const [id, L] of cs) console.log(`  ${id.padEnd(12)} ${String(L.n).padStart(7)}  t ${(L.t / L.n).toFixed(2)}  r ${(L.r / L.n).toFixed(2)}  win ${L.wins}`);
    console.log('legami', JSON.stringify(r.log.bonds), 'aure', r.log.aura, 'copie', r.log.copies);
  } else if (what === 'carte') {
    // forza di ogni carta: mazzo iniziale + 2 copie della carta, niente negozio
    const base = run({ runs: N, shop: 'none' });
    console.log('senza negozio, mazzo iniziale:', base.median, 'q25', base.q25, 'q75', base.q75);
    const res = [];
    for (const id of Object.keys(CARDS)) { const r = run({ runs: N, shop: 'none', extra: [id, id] }); res.push([id, r.median, r.q25, r.q75, r.surv[8]]); }
    res.sort((a, b) => b[1] - a[1] || b[4] - a[4]);
    for (const [id, m, a, b, s8] of res) console.log(`  +2 ${id.padEnd(12)} mediana ${m}  (q25 ${a}, q75 ${b})  arriva alla 8: ${s8}%`);
  } else if (what === 'negozio') {
    for (const m of ['none', 'random', 'heal', 'smart']) { const r = run({ runs: N, shop: m }); console.log(m.padEnd(7), 'mediana', r.median, 'q25', r.q25, 'q75', r.q75, 'q90', r.q90); }
  }
  console.error(`(${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}
