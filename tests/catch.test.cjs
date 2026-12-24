const assert=require('node:assert/strict');
const G=require('../extension/game-model.js');
const now=new Date(2026,11,15,12).getTime();
// Game season cycle is three local calendar days, independent of real months.
assert.equal(G.gameSeason(new Date(2026,11,15,2).getTime()).key,'autumn');
assert.equal(G.gameSeason(new Date(2026,11,17,23,59,59).getTime()).key,'autumn');
assert.equal(G.gameSeason(new Date(2026,11,18).getTime()).key,'winter');
assert.equal(G.gameSeason(new Date(2026,11,21).getTime()).key,'spring');
assert.equal(G.gameSeason(now).until,new Date(2026,11,18).getTime());
assert.equal(G.gameSeason(now+12*G.DAY).key,G.gameSeason(now).key);
const route=(name,habitat,weather='rain',extra={})=>({name,sourceName:name,habitat,bg:'prairie',areas:[],wild:true,weather,...extra});
const fixture={encounterVersion:G.ENCOUNTER_VERSION,weather:{slotMs:G.HOUR},chapters:[
 {index:0,region:'kanto',routes:[route('A','a'),route('B','a')]},
 {index:1,region:'kanto',routes:[route('C','c','clear')]},
 {index:2,region:'kanto',routes:[route('D','d')]},
 {index:3,region:'kanto',routes:[route('E','e')]},
 {index:4,region:'kanto',routes:[route('Locked','locked')]}
],habitats:{
 a:{base:{1:20,2:20,3:10,5:5,6:10},night:{3:0},rain:{4:10},'quest:egg':{6:2}},
 c:{base:{10:20},rain:{11:10,12:10,13:10,14:10}},
 d:{base:{20:20,21:20}},e:{base:{30:20}},locked:{base:{40:1,41:1,42:1,43:1,44:1}}
}};
const player={ok:true,unlocked:3,mons:[{id:1,normal:0,shiny:1},{id:2,normal:1,shiny:0},{id:5,normal:0,shiny:0}]};
const seasonal=structuredClone(fixture);
seasonal.habitats.c={base:{10:20},autumn:{58502:10},winter:{58503:10}};
seasonal.chapters[1].region='unova';
const autumnMap=G.catchRecommendations(seasonal,player,now).maps.find(map=>map.loc.chapter===2);
assert.equal(autumnMap.targets.has(58502),true);
assert.equal(autumnMap.targets.has(58503),false,'winter Deerling must wait while game shows autumn');
assert.equal(autumnMap.pokemon.get(58503).available,false);
assert.deepEqual(autumnMap.pokemon.get(58503).conditions,[['winter']]);
const winterMap=G.catchRecommendations(seasonal,player,new Date(2026,11,18,12).getTime()).maps.find(map=>map.loc.chapter===2);
assert.equal(winterMap.targets.has(58503),true);
assert.equal(winterMap.targets.has(58502),false);
const result=G.catchRecommendations(fixture,player,now);
assert.equal(result.maps.length,4);
assert.deepEqual(result.maps.map(m=>m.loc.chapter),[1,3,2,4]);
assert.deepEqual([...result.maps[0].targets.keys()].sort((a,b)=>a-b),[3,4,5]);
assert.deepEqual(result.maps[0].targets.get(4),['A','B']);
assert.equal(result.maps[0].targets.has(6),false,'quest target is excluded');
const clear=result.maps.find(m=>m.loc.chapter===2);
assert.equal(clear.targets.size,1);assert.equal(clear.missing.size,5);
assert.equal(clear.pokemon.get(11).available,false);
assert.equal(clear.pokemon.get(11).rate,null);
assert.equal(clear.pokemon.get(11).futureRate,10/60);
assert.ok(clear.pokemon.get(11).conditions.some(keys=>keys.includes('rain')));
assert.equal(result.maps[0].pokemon.get(4).rate,10/65,'denominator includes owned species and excludes locked quest species');
assert.equal(result.maps[0].pokemon.size,result.maps[0].missing.size);
const exposedCave=structuredClone(fixture);
exposedCave.chapters[1].routes[0].bg='cave';
exposedCave.chapters[1].routes[0].indoorOverride=false;
assert.ok(G.catchRecommendations(exposedCave,player,now).maps.find(m=>m.loc.chapter===2).pokemon.get(11).futureRate>0,'explicit outdoor cave must retain weather conditions');
assert.deepEqual(clear.routes[0].weatherTargets[0].ids,[11,12,13,14]);
assert.equal(G.catchRecommendations(fixture,player,new Date(2026,11,15,23).getTime()).maps.find(m=>m.loc.chapter===1).targets.has(3),false);
assert.match(G.catchRecommendations(null,player).reason,/Đồng bộ/);
assert.match(G.catchRecommendations(fixture,null).reason,/đồng bộ/);
assert.match(G.catchRecommendations(fixture,{...player,unlocked:null}).reason,/map đã mở/);
const unknown=structuredClone(fixture);unknown.weather=null;
assert.equal(G.catchRecommendations(unknown,player,now).maps.find(m=>m.loc.chapter===1).targets.has(4),false);
const unavailable=structuredClone(fixture);unavailable.chapters[0].routes.forEach(r=>r.night=true);
assert.equal(G.catchRecommendations(unavailable,player,now).maps.find(m=>m.loc.chapter===1).targets.size,0);
const special=structuredClone(fixture);special.chapters[0].routes.forEach(r=>r.tide='low');
assert.equal(G.catchRecommendations(special,player,now).maps.some(m=>m.loc.chapter===1),false);
const evolution=structuredClone(fixture);evolution.pokemon={};evolution.evolutions={10:[{to:11,level:20}]};
evolution.chapters[1].routes[0].lv=[2,5];evolution.chapters[1].routes[0].weather='rain';
assert.equal(G.catchRecommendations(evolution,player,now).maps.find(m=>m.loc.chapter===2).targets.has(11),false,'low level evolved habitat maps to its base');
const source='const x={CHAPTERS:['+Array.from({length:13},()=>'{name:"Map",steps:[{kind:"route",name:"Field",areas:["field"],wild:2,lv:[2,5]}]}').join(',')+']};a.HABITATS={"Field|field":{base:{1:20},rain:{7:10}}};a.POKEDEX=[{id:1,baby:!1},{id:7,baby:!1}];a.EVOLUTIONS={1:[{to:2,level:16}]};';
const parsed=G.parsePublicBundle(source,'','https://pokecatch-online.app/bundle/app.abcdef1234.js');
assert.equal(parsed.encounterVersion,G.ENCOUNTER_VERSION);
assert.equal(parsed.habitats['Field|field'].rain[7],10);
assert.equal(parsed.chapters[0].routes[0].habitat,'Field|field');
assert.deepEqual(parsed.chapters[0].routes[0].lv,[2,5]);
assert.equal(parsed.pokemon[1].baby,false);
assert.equal(parsed.evolutions[1][0].to,2);
const iconModel=G.parsePublicBundle(source+';const phases=[{key:"morning",icon:"🌅"},{key:"day",icon:"☀️"},{key:"night",icon:"🌙"}];const seasons=[{key:"spring",icon:"🌸"},{key:"summer",icon:"☀️"},{key:"autumn",icon:"🍂"},{key:"winter",icon:"❄️"}];const weather={WEATHER:{SLOT_MS:36e5,CHANCE:.5,CLIMATES:{field:{rain:1}},TYPES:{rain:{icon:"🌧️"}}}};','','https://pokecatch-online.app/bundle/app.abcdef1234.js');
assert.equal(iconModel.conditionIcons.rain,'🌧️');
assert.equal(iconModel.conditionIcons.night,'🌙');
assert.equal(iconModel.conditionIcons.autumn,'🍂');
console.log('PASS — catch ranking, distinct species, current ownership, locked maps, weather, phases, special conditions, evolution levels and public parser');
module.exports={fixture,player};
