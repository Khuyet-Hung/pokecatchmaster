const assert = require('node:assert/strict');
const G = require('../extension/game-model.js');
const beedrill = G.R.loop.find(record => record.key === 'beedrillite');
const now = new Date(2026, 11, 15, 12).getTime();
function sync(g, s) {
 return G.parsePlayer(JSON.stringify({
  adv: {unlocked: 101}, mons: [], team: [], dex: {},
  mega: {g: g ? {beedrillite: g} : {}, s: s ? {beedrillite: s} : {}}
 }));
}
function missing(player) {
 return G.farmRecommendations(null, player, now, [beedrill])
  .slice(0, 1).flatMap(map => [...map.targets.values()].map(target => target.missing));
}
// No base Pokemon, Mega form or dex registration: inventory alone is sufficient.
for (const pair of [[1, 0], [0, 1]]) {
 const normal = sync(pair, null);
 assert.deepEqual(G.stoneOwnership(normal, beedrill), {normal: true, shiny: false});
 assert.deepEqual(missing(normal), [['Shiny']]);
 const shiny = sync(null, pair);
 assert.deepEqual(G.stoneOwnership(shiny, beedrill), {normal: false, shiny: true});
 assert.deepEqual(missing(shiny), [['Normal']]);
 assert.deepEqual(missing(sync(pair, pair)), []);
}
// A fresh sync after receiving a Shiny stone must remove that missing colour.
assert.deepEqual(missing(sync([1, 0], null)), [['Shiny']]);
assert.deepEqual(missing(sync([1, 0], [1, 0])), []);
console.log('PASS — Beedrill stones count per colour before owning Pokemon or Mega evolution; fresh Shiny sync clears farm target');
