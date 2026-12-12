/* LO SGUARDO — simulazioni di bilanciamento (numeri + carte emozione)
   node strumenti/bilanciamento.js [partite] [base|carte]
   Il giocatore automatico attento prova tutte le combinazioni di carte del turno e tiene la migliore;
   quello ingenuo gioca i numeri piu' alti. (Le partite lunghe sono lente: per prove veloci usa 30 partite.) Le manopole sono in TUNE dentro sguardo-regole.js. */
'use strict';
const S = require('../sguardo-regole.js');
const N = +process.argv[2] || 200;
const prova = process.argv[3] || 'base';
S.R.fxHandler = null;
const fmt = (r) => `mediana seduta ${r.median} (q25 ${r.q25}, q75 ${r.q75}, max ${r.max}) | arriva alla 10: ${Math.round(r.reach10 * 100)}% | esplosioni ${r.explosionsPerRun} | nascosto ${r.hidesPerRun} | legami ${r.combosPerRun}`;

if (prova === 'base') {
  console.log('attento, negozio furbo  :', fmt(S.simulate(N)));
  console.log('attento, negozio a caso :', fmt(S.simulate(N, 40, { shop: 'random' })));
  console.log('attento, senza negozio  :', fmt(S.simulate(N, 40, { shop: 'none' })));
  console.log('ingenuo, negozio a caso :', fmt(S.simulate(N, 40, { naive: true, shop: 'random' })));
}
if (prova === 'carte') {
  // ogni emozione: due copie nel mazzo iniziale, senza negozio
  const base = S.simulate(N, 40, { shop: 'none' }).median;
  console.log('mazzo iniziale, senza negozio: mediana', base);
  const rows = [];
  for (const id of Object.keys(S.JOLLY).concat(['c6', 'r6', 'c9'])) {
    let tot = 0;
    const r = S.simulate(N, 40, { shop: 'none', extra: [id, id], mean: true });
    tot = r.median;
    rows.push([S.CARDS[id].name + (S.CARDS[id].num ? ' (' + S.CARDS[id].fam + ')' : ''), tot]);
  }
  rows.sort((a, b) => b[1] - a[1]);
  for (const [n, v] of rows) console.log(n.padEnd(30), v);
}
