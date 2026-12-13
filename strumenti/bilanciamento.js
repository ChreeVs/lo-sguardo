/* LO SGUARDO — simulazioni: DUE FILE PER UNA LACRIMA
   node strumenti/bilanciamento.js [partite]
   attento = pianifica le due file insieme; avido = il massimo della fila 1, poi il seguito migliore.
   Le mani distribuite hanno sempre almeno una soluzione (TUNE.solvable). */
'use strict';
const S = require('../sguardo-regole.js');
const N = +process.argv[2] || 40;
S.R.fxHandler = null;
const fmt = (r) => `vince ${Math.round(r.winRate * 100)}% | si ferma alla seduta 1/2/3/4: ${r.lostAt.slice(1).join(' / ')}`;
console.log('attento, Ottico furbo :', fmt(S.simulate(N)));
console.log('attento, Ottico a caso:', fmt(S.simulate(N, { shop: 'random' })));
console.log('avido,   Ottico a caso:', fmt(S.simulate(N, { mode: 'greedy', shop: 'random' })));
