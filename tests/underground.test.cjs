const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../extension/game-model.js');
const {bestStart,caveGroups,planCaves}=require('../extension/underground.js');

const {model,save,time,roster,source,build,pokedex}=require('./underground-fixture.cjs');

test('Underground sync preserves individual builds and filters game eligibility',()=>{
 const raw={...save,link:{to:'unova',side:'from'},under:{...save.under,used:{fire:true}},
  candy:{run:{mons:[{src:'electric'}]}},mons:[...roster,{uid:'linked',id:58,level:100,reg:'unova'},
   {...roster[4],uid:'water-shiny-2'},{...roster[4],uid:'water-shiny-3'},{...roster[4],uid:'water-shiny-4'}]};
 const today=G.parsePlayer(JSON.stringify(raw),time);
 assert.equal(today.underground.open,true);
 assert.equal(today.underground.best,150);
 assert.deepEqual(today.underground.mons.map(({id,shiny,level,rank})=>[id,shiny,level,rank]),
  [[9,false,100,5],[3,false,100,5],[9,true,47,0],[9,true,47,0],[9,true,47,0],[9,true,47,0]]);
 assert.ok(today.underground.mons.every(mon=>!('uid' in mon)));
 assert.equal(today.mons.find(mon=>mon.id===6).normal,1,'ownership totals still include used Pokémon');
 const tomorrow=G.parsePlayer(JSON.stringify(raw),Date.parse('2026-12-20T23:00:00Z'));
 assert.equal(tomorrow.underground.day,'2026-12-21');
 assert.ok(tomorrow.underground.mons.some(mon=>mon.id===6));
});

test('Underground hides occupied bays and unavailable themes while preserving bay order',()=>{
 const parsed=G.parsePlayer(JSON.stringify(save),time);
 const catalogue=model.underground;
 const {layout}=parsed.underground;
 const keys=themes=>themes.map(theme=>theme.key);
 const four=caveGroups(catalogue,layout);
 assert.deepEqual(keys(four.visible),['flooded','galleries','crystal']);
 assert.equal(four.incomplete,false);
 assert.equal(caveGroups(catalogue,layout,7).remaining,3);
 assert.deepEqual(keys(caveGroups(catalogue,{...layout,extra:0}).visible),[]);
 assert.deepEqual(keys(caveGroups(catalogue,layout,10).visible),[]);
 const partial=caveGroups(catalogue,{...layout,active:[{bay:null,theme:'galleries'}],next:[null,'flooded',null,'crystal']});
 assert.deepEqual(keys(partial.visible),['flooded','crystal']);
 assert.equal(partial.incomplete,true);
 assert.deepEqual(caveGroups(catalogue,null).visible,[]);
});

test('Underground chooses the unlocked start with the highest loot from the guide',()=>{
 const starts=[1,50,75,100,150];
 assert.deepEqual([200,250,300,350,400].map(depth=>bestStart(depth,starts).floor),[1,50,100,150,150]);
 assert.equal(bestStart(400,[1,50,75]).floor,75);
 assert.equal(bestStart(250,[1,25]).floor,25);
 assert.equal(bestStart(100,starts).floor,1);
 const form={id:70001,baseId:25,mega:true,types:['electric'],
  stats:Object.fromEntries(Object.keys(model.underground.species[25].stats).map(stat=>[stat,999]))};
 const player=G.parsePlayer(JSON.stringify({...save,mons:[...roster,{...roster[0],id:form.id,uid:'form'}]}),time);
 const cave=model.underground.themes.find(theme=>theme.key==='flooded');
 const assigned=(best)=>planCaves(model,{...player,underground:{...player.underground,best}},[cave],1,[form]).get(cave.key);
 assert.equal(assigned(150).floor,150);
 assert.equal(assigned(75).floor,75);
 assert.equal(assigned(0).floor,1);
});

test('Underground time mode saves time while giving up at most 2% of loot',()=>{
 const starts=[1,25,50,75,100,150];
 for(const [depth,expected] of [[200,50],[250,100],[300,100],[350,150]]){
  const reward=bestStart(depth,starts),fast=bestStart(depth,starts,'time');
  assert.equal(fast.floor,expected);
  assert.ok(fast.loot>=reward.loot*.98);
  assert.ok(fast.minutes<=reward.minutes);
 }
 assert.equal(bestStart(200,starts,'time').minutes,133);
 assert.equal(bestStart(200,[1],'time').floor,1);
 assert.equal(bestStart(100,starts,'time').floor,1);
});

test('Underground uses inherited moves, form-specific moves, and the game unlock schedule',()=>{
 const dex=pokedex.map(mon=>mon.id===58?{...mon,learn:[[1,'grass-move']]}:mon);
 const data=source.replace(JSON.stringify(pokedex),JSON.stringify(dex))
  .replace('a.CONFIG={','a.CONFIG={MOVE_LEVELS:[[65,15],[80,30],[95,45],[110,65],[1/0,85]],'+
  'MOVE_FLOOR_FROM:100,MOVE_GAP_MAX:20,MOVE_STEP:[4,5],MOVE_RECHARGE:[],MOVE_BLACKLIST:["fire-move"],'+
  'SIGNATURE_POWER:{"electric-move":125},ACC_CURVE:[40,150,80],')+
  ';a.EVOLUTIONS={58:[{to:6,level:30}]};'+
  'a.FORMS=function(){const r={70061:[[50,"electric-move"]]},n={},z=[{id:70061,base:6,types:["fire","electric"],mega:!0}];};'+
  'a.KALOS={megas:[],forms:[{id:6001,base:6,types:["fire"],moves:["water-move"]}]};';
 const {species,moves}=G.parsePublicBundle(data,'',build).underground;
 assert.deepEqual(species[6].learn,[[1,'grass-move']]);
 assert.deepEqual(species[70061].learn,[[1,'grass-move'],[21,'electric-move']]);
 assert.deepEqual(species[6001].learn,[[1,'grass-move'],[21,'water-move']]);
 assert.equal(species[70061].mega,true);
 assert.equal(moves['fire-move'],undefined);
 assert.equal(moves['electric-move'].power,125);
 assert.ok(moves['electric-move'].accuracy<90);
});

test('Underground assigns separate individuals even when their builds are identical',()=>{
 const copies=Array.from({length:6},(_,i)=>({...roster[0],uid:'copy-'+i}));
 const box=G.parsePlayer(JSON.stringify({...save,mons:copies}),time);
 const caves=['flooded','volcanic','crystal'].map(key=>model.underground.themes.find(theme=>theme.key===key));
 const plan=planCaves(model,box,caves,3);
 assert.equal(plan.size,2);
 const assigned=[...plan.values()].flatMap(({team})=>team.map(member=>member.individual));
 assert.equal(assigned.length,6);
 assert.equal(new Set(assigned).size,6);
});

test('Underground finds the best three-cave plan regardless of display order',()=>{
 const extra=[58,390,394,19,20,26,59].map(id=>({uid:'extra-'+id,id,level:60,rank:0}));
 const player=G.parsePlayer(JSON.stringify({...save,mons:[...roster,...extra]}),time);
 const caves=['dark','flooded','galleries','crystal'].map(key=>model.underground.themes.find(theme=>theme.key===key));
 const total=plan=>[...plan.values()].reduce((sum,option)=>sum+option.loot,0);
 const plan=planCaves(model,player,caves,3);
 assert.equal(plan.size,3);
 assert.deepEqual(plan,planCaves(model,player,caves.toReversed(),3));
 assert.equal(total(plan),Math.max(...caves.map(cave=>total(planCaves(model,player,caves.filter(entry=>entry!==cave),3)))));
 assert.equal(new Set([...plan.values()].flatMap(({team})=>team.map(member=>member.individual))).size,9);
 assert.equal(planCaves(model,player,caves,4).size,4);
 assert.equal(planCaves(model,player,caves,0).size,0);
});

test('Underground moves the best Water Pokémon to Fire when it improves the combined loot',()=>{
 const mons=[9,6,3,19,20,25].map((id,i)=>({uid:'mon-'+id,id,level:i===0?100:60,rank:i===0?5:2}));
 const player=G.parsePlayer(JSON.stringify({...save,mons}),time);
 const normal=model.underground.themes.find(theme=>theme.key==='galleries');
 const fire=model.underground.themes.find(theme=>theme.key==='volcanic');
 const normalFirst=planCaves(model,player,[normal],1).get(normal.key);
 assert.ok(normalFirst.team.some(mon=>mon.id===9));
 const assigned=new Set(normalFirst.team.map(member=>member.individual));
 const leftover={...player,underground:{...player.underground,mons:player.underground.mons.filter(mon=>!assigned.has(mon))}};
 const fireSecond=planCaves(model,leftover,[fire],1).get(fire.key);
 const combined=planCaves(model,player,[normal,fire],2);
 assert.ok(combined.get(fire.key).team.some(mon=>mon.id===9));
 assert.ok(combined.get(normal.key).loot+combined.get(fire.key).loot>normalFirst.loot+fireSecond.loot);
});

test('Underground revisits the shortlist allocation using spare Pokémon and other teams',()=>{
 const builds=[[3,60,3],[26,97,0],[25,82,3],[59,61,4],[394,63,4],[25,76,5],[20,99,5],
  [58,77,2],[19,77,4],[6,63,5],[19,60,2],[19,83,5],[3,91,1]];
 const mons=builds.map(([id,level,rank],i)=>({uid:'mon-'+i,id,level,rank}));
 const player=G.parsePlayer(JSON.stringify({...save,mons}),time);
 const caves=model.underground.themes.filter(cave=>['galleries','flooded','volcanic','dark'].includes(cave.key));
 const plan=[...planCaves(model,player,caves,4).values()];
 assert.equal(plan.length,4);
 const members=plan.flatMap(option=>option.members);
 assert.equal(new Set(members).size,12);
 assert.ok(members.includes(7),'the original shortlist assignment left this Pokémon unused');
 assert.ok(plan.reduce((total,option)=>total+option.loot,0)>=2608,'the original assignment scored 2529');
});

test('Underground breaks total-loot ties by total matchup score across caves',()=>{
 const mock={...model,underground:{...model.underground,depth:null}};
 const player=G.parsePlayer(JSON.stringify({...save,mons:[...roster,{uid:'extra',id:58,level:60,rank:0}]}),time);
 const [flooded,volcanic]=mock.underground.themes;
 const mons=player.underground.mons;
 const score=(team,cave)=>planCaves(mock,{...player,underground:{...player.underground,mons:team}},[cave],1).get(cave.key);
 const totals=[];
 for(let i=0;i<mons.length-2;i++)for(let j=i+1;j<mons.length-1;j++)for(let k=j+1;k<mons.length;k++){
  const team=[mons[i],mons[j],mons[k]];
  const a=score(team,flooded),b=score(mons.filter(mon=>!team.includes(mon)),volcanic);
  totals.push({loot:a.loot+b.loot,rating:a.rating+b.rating});
 }
 const plan=[...planCaves(mock,player,[flooded,volcanic],2).values()];
 assert.equal(plan.length,2);
 assert.equal(new Set(plan.flatMap(({team})=>team.map(member=>member.individual))).size,6);
 assert.equal(new Set(totals.map(total=>total.loot)).size,1);
 assert.ok(Math.abs(plan[0].rating+plan[1].rating-Math.max(...totals.map(total=>total.rating)))<1e-10);
});

test('Underground counts Legendary forms against both limits when they are Mega',()=>{
 const cave=model.underground.themes.find(theme=>theme.key==='flooded');
 const mock={...model,pokemon:{9:{legendary:true}}};
 const form={...model.underground.species[9],id:70091,baseId:9,mega:true};
 const mons=[{...roster[0],id:form.id},roster[1],roster[2]];
 const player=G.parsePlayer(JSON.stringify({...save,mons}),time);
 assert.equal(planCaves(mock,player,[cave],1,[form]).size,0);
 const withOrdinary={...player,underground:{...player.underground,mons:[
  ...player.underground.mons,{id:25,level:70,rank:0,shiny:false}
 ]}};
 const {team}=planCaves(mock,withOrdinary,[cave],1,[form]).get(cave.key);
 assert.equal(team.length,3);
 assert.equal(team.filter(member=>[9,form.id].includes(member.id)).length,1);
});

test('Underground uses at most one Mega or Primal form per team',()=>{
 const reference=[70001,70002,70003].map(id=>({...model.underground.species[25],id,baseId:25,mega:true}));
 const mons=[...reference.map(({id})=>({uid:'form-'+id,id,level:100,rank:5})),...roster];
 const player=G.parsePlayer(JSON.stringify({...save,mons}),time);
 const cave=model.underground.themes.find(theme=>theme.key==='flooded');
 const {team}=planCaves(model,player,[cave],1,reference).get(cave.key);
 assert.equal(team.length,3);
 assert.equal(team.filter(member=>member.id>=70001).length,1);
});
