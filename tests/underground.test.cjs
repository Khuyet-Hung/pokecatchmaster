const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../extension/game-model.js');
const {expeditionEstimates,caveGroups,planCaves,recommendTeams,recommendStartFloors}=require('../extension/underground.js');

const {model,save,time,roster,source,build,pokedex,crowdedShortlist}=require('./underground-fixture.cjs');

test('Underground keeps same-day offers after the game refresh timer expires and resets at Paris midnight',()=>{
 const owner='test-account';
 const raw=JSON.stringify({user:owner,at:Date.parse('2026-03-29T06:30:00Z'),
  friends:[{uid:'lender',status:'accepted',lend:[{u:'offer',id:25,level:100,rank:5}]}]});
 const midnight=Date.parse('2026-03-29T22:00:00Z');
 const read=now=>G.parsePlayer(JSON.stringify(save),now,{owner,raw}).underground.friendLoans;
 assert.equal(read(midnight-1).mons.length,1);
 assert.equal(read(midnight-1).until,midnight);
 assert.equal(read(midnight),undefined);
});

test('Underground loans obey the remaining allowance per friend across caves',()=>{
 const loanModel={...model,underground:{...model.underground,
  regions:model.underground.regions.map(region=>({...region,end:region.key==='sinnoh'?60:20}))}};
 const caves=loanModel.underground.themes.slice(0,2);
 const player=G.parsePlayer(JSON.stringify({...save,mons:Array.from({length:4},(_,i)=>({uid:'own-'+i,id:19,level:40+i}))}),time);
 const loan=(id,group)=>({id,level:100,rank:5,shiny:false,loan:{group,remaining:1}});
 player.underground.friendLoans={mons:[loan(6,0),loan(9,0),loan(25,1)]};
 const teams=planCaves(loanModel,player,caves,2);
 assert.equal(teams.size,2);
 for(const {team} of teams.values())assert.equal(team.filter(mon=>mon.borrowed).length,1);
 assert.deepEqual([...teams.values()].flatMap(({team})=>team.filter(mon=>mon.borrowed)
  .map(mon=>mon.individual.loan.group)).sort(),[0,1]);
 player.underground.friendLoans.mons.pop();
 assert.equal(planCaves(loanModel,player,caves,2).size,1);
 assert.ok([...planCaves(loanModel,{...player,unlocked:59},caves,2).values()]
  .every(({team})=>team.every(mon=>!mon.borrowed)));
});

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

test('Underground shares one Arceus trip per color and excludes Day Care supports from teams',()=>{
 const forms=[493,49301,49302].map((id,index)=>({uid:'arc-'+index,id,level:100,rank:5,shiny:index===2}));
 const support={uid:'support',id:132,level:100,shiny:true};
 const game={...save,mons:[...roster.slice(0,4),...forms],pension:{mons:[
  {mon:{...support,uid:'support-normal',shiny:false},sup:true},{mon:support,sup:true}
 ]}};
 const variantModel={...model,pokemon:{493:{legendary:true}},underground:{...model.underground,species:{
  ...model.underground.species,
  ...Object.fromEntries(forms.map(({id})=>[id,{...model.underground.species[6],name:'Arceus',baseId:493,wild:false}]))
 }}};
 const read=(under=game.under,now=time)=>G.parsePlayer(JSON.stringify({...game,under}),now);
 const player=read(),caves=model.underground.themes.slice(0,2);
 const ditto=player.mons.find(mon=>mon.id===132);
 assert.deepEqual([ditto.normal,ditto.shiny],[1,1]);
 assert.ok(!player.underground.mons.some(mon=>mon.id===132));
 assert.ok(!player.resourceRoster.mons.some(mon=>mon.id===132));
 const teams=planCaves(variantModel,player,caves,2);
 assert.equal(teams.size,2);
 assert.deepEqual([...teams.values()].flatMap(({team})=>team.filter(mon=>mon.individual.arceusGroup)
  .map(mon=>mon.individual.arceusGroup)).sort(),['normal','shiny']);
 assert.deepEqual(read({...game.under,used:{'arc-0':1}}).underground.mons.filter(mon=>mon.arceusGroup)
  .map(mon=>mon.id),[49302]);
 const overnight=read({...game.under,slots:[{bay:0,theme:'dark',mons:[forms[0]]}]},
  Date.parse('2026-12-20T23:00:00Z'));
 assert.deepEqual(overnight.underground.mons.filter(mon=>mon.arceusGroup).map(mon=>mon.id),[49302]);
});

test('Underground reads battle stat, move data and learn level overrides',()=>{
 const patched=source.replace('a.CONFIG={','a.CONFIG={MOVE_LEVELS:[[200,1]],BASE_STATS:{6:{atk:90}},'+
  'SIGNATURE_POWER:{"new-move":130},MOVE_DATA:{"new-move":{power:100,cat:"spec"}},')
  .replace('a.MOVES={','a.MOVES={"new-move":{type:"fire",power:0,cat:"status"},')
  + 'const sim=k=>s.MOVE_POWER_OVERRIDES[k]??calc(k,{learn:!0}),family={};'+
  'const levels={389:{"leaf-storm":70},6:{"new-move":55}};';
 const catalogue=G.parsePublicBundle(patched,'',build).underground;
 assert.equal(catalogue.species[6].stats.atk,90);
 assert.equal(catalogue.moves['new-move'].power,130);
 assert.equal(catalogue.moves['new-move'].special,true);
 assert.deepEqual(catalogue.species[6].learn.find(([,key])=>key==='new-move'),[55,'new-move']);
});

test('Underground preserves all bays and only recommends teams for available caves',()=>{
 const parsed=G.parsePlayer(JSON.stringify(save),time);
 const catalogue=model.underground;
 const {layout}=parsed.underground;
 const states=({bays})=>bays.map(({state})=>state);
 const keys=themes=>themes.map(theme=>theme.key);
 const four=caveGroups(catalogue,layout,7);
 assert.deepEqual(four.bays.map(({cave})=>cave.key),['dark','flooded','galleries','crystal']);
 assert.deepEqual(states(four),['active','available','available','available']);
 assert.deepEqual(keys(four.available),['flooded','galleries','crystal']);
 assert.equal(four.incomplete,false);
 assert.equal(four.remaining,3);
 const locked=caveGroups(catalogue,{...layout,extra:0});
 assert.deepEqual(states(locked),['active','locked','locked','locked']);
 assert.deepEqual(locked.available,[]);
 const exhausted=caveGroups(catalogue,layout,10);
 assert.deepEqual(states(exhausted),['active','no_trips','no_trips','no_trips']);
 assert.deepEqual(exhausted.available,[]);
 const partial=caveGroups(catalogue,{...layout,active:[{bay:null,theme:'galleries'}],next:[null,'flooded',null,'crystal']});
 assert.deepEqual(states(partial),['active','available','unknown','available']);
 assert.deepEqual(keys(partial.available),['flooded','crystal']);
 assert.equal(partial.incomplete,true);
 assert.deepEqual(states(caveGroups(catalogue,null)),Array(4).fill('unknown'));
});

test('Underground chooses the best reward among floors unlocked by either record',()=>{
 const form={id:70001,baseId:25,mega:true,types:['electric'],
  stats:Object.fromEntries(Object.keys(model.underground.species[25].stats).map(stat=>[stat,999]))};
 const cave=model.underground.themes.find(theme=>theme.key==='flooded');
 const assigned=(top,best)=>{
  const player=G.parsePlayer(JSON.stringify({...save,mons:[...roster,{...roster[0],id:form.id,uid:'form'}],
   under:{...save.under,top,best}}),time);
  const {startOptions,floor}=planCaves(model,player,[cave],1,[form]).get(cave.key);
  assert.equal(floor,startOptions.reduce((a,b)=>a.loot>=b.loot?a:b).floor);
  return startOptions.map(option=>option.floor);
 };
 assert.deepEqual(assigned(150,50),[1,25,50,75,100,150]);
 assert.deepEqual(assigned(undefined,75),[1,25,50,75]);
 assert.deepEqual(assigned(25,75),[1,25,50,75]);
 assert.deepEqual(assigned('invalid',undefined),[1]);
});

test('Underground estimates rewards and time from the parsed expedition rules',()=>{
 const catalogue=model.underground,estimate=expeditionEstimates(catalogue,400);
 const starts=[1,25,50,75,100,150];
 assert.deepEqual(estimate(75,starts).startOptions.map(option=>option.floor),[1,25,50,75]);
 const ms=(start,end)=>Math.round(estimate(end,[start]).minutes*60000);
 // A normal floor uses 25 seconds of wall time from F50, dropping to 5 seconds at F250.
 assert.equal(ms(50,249)-ms(50,248),50200);
 assert.equal(ms(50,250)-ms(50,249),66600); // Includes the guardian and its camp.
 assert.equal(ms(50,400)-ms(50,399),111400); // Two extra wild fights at F400.
 const base=estimate(200,[150]).loot;
 const withoutBonus=expeditionEstimates({...catalogue,expedition:{...catalogue.expedition,startBonus:{}}},400);
 assert.ok(Math.abs(base/withoutBonus(200,[150]).loot-1.3)<.001);
 const supreme=expeditionEstimates({...catalogue,supremeGeodes:true},400);
 assert.ok(supreme(200,[150]).loot>base);
});

test('Underground weights later loot by survival and starts each trip with a fresh team',()=>{
 const estimate=expeditionEstimates(model.underground,100);
 const clear=new Float64Array(101).fill(1);
 clear[50]=.5;
 clear[80]=.5;
 const {startOptions:[fromOne,from75]}=estimate(75,[1,75],clear);
 // Half stop before 50, a quarter before 80, and the rest finish 100.
 const expected=estimate(49,[1]).loot*.5+estimate(79,[1]).loot*.25+estimate(100,[1]).loot*.25;
 assert.ok(Math.abs(fromOne.loot-expected)<.011);
 const skipped=(estimate(79,[75]).loot+estimate(100,[75]).loot)/2;
 assert.ok(Math.abs(from75.loot-skipped)<.011);
 assert.ok(from75.minutes>estimate(75,[75]).minutes);
});

test('Underground estimates a full R2 team beyond 75F without giving weak teams a floor minimum',()=>{
 const cave=model.underground.themes.find(theme=>theme.key==='flooded');
 function trip(level,rank){
  const mons=[25,3,9].map((id,i)=>({uid:'member-'+i,id,level,rank,shiny:i>0}));
  const player=G.parsePlayer(JSON.stringify({...save,mons}),time);
  return planCaves(model,player,[cave],1).get(cave.key);
 }
 const strong=trip(100,2),weak=trip(60,0);
 const from75=strong.startOptions.find(option=>option.floor===75);
 assert.ok(strong.depth>100);
 assert.ok(from75.loot>strong.startOptions[0].loot*.5);
 assert.ok(from75.minutes<strong.startOptions[0].minutes);
 assert.ok(weak.depth<75);
 assert.ok(weak.startOptions.every(option=>option.floor<75));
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
 const total=plan=>[...plan.values()].reduce((sum,option)=>sum+option.ratingPoints,0);
 const plan=planCaves(model,player,caves,3);
 assert.equal(plan.size,3);
 assert.deepEqual(plan,planCaves(model,player,caves.toReversed(),3));
 assert.equal(total(plan),Math.max(...caves.map(cave=>total(planCaves(model,player,caves.filter(entry=>entry!==cave),3)))));
 assert.equal(new Set([...plan.values()].flatMap(({team})=>team.map(member=>member.individual))).size,9);
 assert.equal(planCaves(model,player,caves,4).size,4);
 assert.equal(planCaves(model,player,caves,0).size,0);
});

test('Underground moves the best Water Pokémon to Fire when it improves the combined matchup score',()=>{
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
 assert.ok(combined.get(normal.key).ratingPoints+combined.get(fire.key).ratingPoints>normalFirst.ratingPoints+fireSecond.ratingPoints);
});

test('Underground considers spare Pokémon when filling all caves',()=>{
 const builds=[[3,60,3],[26,97,0],[25,82,3],[59,61,4],[394,63,4],[25,76,5],[20,99,5],
  [58,77,2],[19,77,4],[6,63,5],[19,60,2],[19,83,5],[3,91,1]];
 const mons=builds.map(([id,level,rank],i)=>({uid:'mon-'+i,id,level,rank}));
 const player=G.parsePlayer(JSON.stringify({...save,mons}),time);
 const caves=model.underground.themes.filter(cave=>['galleries','flooded','volcanic','dark'].includes(cave.key));
 const plan=[...planCaves(model,player,caves,4).values()];
 assert.equal(plan.length,4);
 const members=plan.flatMap(option=>option.members);
 assert.equal(new Set(members).size,12);
 assert.ok(members.includes(7));
});

test('Underground rewards both supporting Pokémon even with an exceptional lead',()=>{
 const cave=model.underground.themes.find(theme=>theme.key==='flooded');
 const species={...model.underground.species,
  25:{...model.underground.species[25],stats:{hp:999,atk:999,def:999,spa:999,spd:999,spe:999}}};
 const mock={...model,underground:{...model.underground,species}};
 const player=(second,third,extra=[])=>G.parsePlayer(JSON.stringify({...save,mons:[
  {uid:'lead',id:25,level:100,rank:5},
  {uid:'first-support',id:9,level:second,rank:5},
  {uid:'second-support',id:3,level:third,rank:5},...extra
 ]}),time);
 const score=p=>planCaves(mock,p,[cave],1).get(cave.key);
 const carried=score(player(1,1)),oneSupport=score(player(95,1)),twoSupports=score(player(95,94));
 assert.ok(carried.depth<=200);
 assert.ok(oneSupport.depth>carried.depth);
 assert.ok(twoSupports.depth>oneSupport.depth);
 assert.ok(twoSupports.loot>oneSupport.loot&&oneSupport.loot>carried.loot);

 const alternatives=[{uid:'higher-level',id:19,level:100,rank:0},{uid:'higher-level-2',id:58,level:100,rank:0}];
 const {team}=score(player(95,94,alternatives));
 assert.ok(team.some(mon=>mon.id===9&&mon.level===95));
 assert.ok(team.some(mon=>mon.id===3&&mon.level===94));
});

test('Underground matches exhaustive matchup scoring for one or two caves',()=>{
 const [first,second]=model.underground.themes;
 const player=G.parsePlayer(JSON.stringify({...save,mons:[...roster,
  {uid:'extra-a',id:58,level:60,rank:5},{uid:'extra-b',id:390,level:93,rank:1},
  {uid:'extra-c',id:394,level:77,rank:2}
 ]}),time);
 const mons=player.underground.mons;
 const triples=[];
 for(let a=0;a<mons.length-2;a++)for(let b=a+1;b<mons.length-1;b++)for(let c=b+1;c<mons.length;c++){
  const members=[a,b,c];
  const subset={...player,underground:{...player.underground,mons:members.map(index=>mons[index])}};
  triples.push({members,scores:[first,second].map(cave=>recommendTeams(model,subset,[cave],1).get(cave.key))});
 }
 const best=scores=>Math.max(...scores);
 const points=options=>options.reduce((rating,option)=>rating+option.ratingPoints,0);
 const single=best(triples.map(({scores})=>points([scores[0]])));
 const paired=best(triples.flatMap(a=>triples.filter(b=>b.members.every(index=>!a.members.includes(index)))
  .map(b=>points([a.scores[0],b.scores[1]]))));
 assert.equal(points([...recommendTeams(model,player,[first],1).values()]),single);
 assert.equal(points([...recommendTeams(model,player,[first,second],2).values()]),paired);
});

test('Underground chooses teams by matchup even without floor depth data',()=>{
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

test('Underground shortlists six by strength per cave and calculates floors without replacing teams',()=>{
 const caves=model.underground.themes.slice(0,4);
 const mons=Array.from({length:24},(_,i)=>({uid:'strong-'+i,id:9,level:100-i,rank:5,shiny:true}));
 mons.unshift({uid:'specialist',id:25,level:70,rank:0});
 const player=G.parsePlayer(JSON.stringify({...save,mons}),time);
 const single=recommendTeams(model,player,[caves[0]],1);
 assert.ok(single.get(caves[0].key).members.every(member=>member.index>=1&&member.index<=6));
 const teams=recommendTeams(model,player,caves,4);
 assert.equal(teams.size,4);
 assert.ok([...teams.values()].every(team=>team.members.every(member=>member.index!==0)));
 assert.equal(new Set([...teams.values()].flatMap(team=>team.members.map(member=>member.index))).size,12);
 const locked={...player,underground:{...player.underground,best:0}};
 const {expedition}=model.underground;
 const changed={...model,underground:{...model.underground,expedition:{...expedition,lootMultiplier:1}}};
 assert.deepEqual(recommendTeams(changed,locked,caves,4),teams);
 const floors=recommendStartFloors(changed,locked,teams);
 for(const [key,team] of teams){
  assert.deepEqual(floors.get(key).members,team.members.map(member=>member.index));
  assert.deepEqual(floors.get(key).startOptions.map(option=>option.floor),[1]);
 }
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

test('Underground fills four caves when the strongest 24 alone can only form two legal teams',()=>{
 const crowded=crowdedShortlist();
 const player=G.parsePlayer(JSON.stringify(crowded.save),time);
 const {available:visible,remaining}=caveGroups(crowded.model.underground,player.underground.layout,player.underground.sent);
 assert.equal(remaining,4);
 const topOnly={...player,underground:{...player.underground,mons:player.underground.mons.slice(0,24)}};
 assert.equal(recommendTeams(crowded.model,topOnly,visible,remaining).size,2);
 const teams=[...recommendTeams(crowded.model,player,visible,remaining).values()];
 assert.equal(teams.length,4);
 assert.ok(teams.every(team=>team.members.filter(member=>member.display.id===9).length===1));
 assert.equal(new Set(teams.flatMap(team=>team.members.map(member=>member.index))).size,12);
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
