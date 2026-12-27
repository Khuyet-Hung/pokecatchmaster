const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../extension/game-model.js');
const L=require('../extension/resource-loop.js');
const underground=require('./underground-fixture.cjs');

const story=[
 {name:'Boulder Badge',steps:[{kind:'route',name:'Route 1',item:true},{kind:'gym',badge:'Boulder'}]},
 {name:'Victory Road',steps:[{kind:'route',name:'Cave',item:true},{kind:'route',name:'Night Path',item:true,night:true}]},
 {name:'Elite Four',league:true,steps:[{kind:'route',name:'League',item:true}]},
 {name:'Champion',league:true,steps:[{kind:'gym',badge:'Champion'}]},
 {name:'After the League',reg:'kalos',steps:[{kind:'route',name:'Cave',item:true,tide:'low'}]},
 ...Array.from({length:8},(_,i)=>({name:'Other '+i,reg:'kalos',steps:[]}))
];
const source=`ITEM_EVENT_CHANCE:.7,TIDE_MS:3*36e5,BERRY_BADGES:{"golden-razz-berry":1},
 BERRIES:{"berry-oran":{weight:18}},
 ITEM_TABLE:[...Object.entries(a.CONFIG.PENSION.BERRIES).map(([t,r])=>[r.weight,{item:t,n:1}]),
 [4,{item:"golden-razz-berry",n:1}],[10,{stone:true}]],
 SHOP:[{id:"golden-razz-berry",price:40},{id:"belue-berry",price:250,minFloor:75,ship:"unova"}],
 CHAPTERS:${JSON.stringify(story)}`;
const parse=value=>G.parsePublicBundle(value,'','https://pokecatch-online.app/bundle/app.abcdef1234.js');

test('route berry weights use preceding regional badges and apply route conditions',()=>{
 const model=parse(source),table=model.resourceBerries;
 assert.equal(model.resourceLoopVersion,G.RESOURCE_LOOP_VERSION);
 assert.equal(table.tideMs,10800000);
 assert.deepEqual(model.chapters.slice(0,5).map(ch=>ch.priorBadges),[0,1,1,1,0]);
 const day=L.berryLoops(model.chapters,table,1,'golden-razz-berry','day',null);
 const night=L.berryLoops(model.chapters,table,1,'golden-razz-berry','night',null);
 assert.deepEqual(day.map(row=>row.chapter.name),['Victory Road']);
 assert.equal(day[0].score,.7*4/32);
 assert.equal(night[0].score,2*day[0].score);
 assert.equal(L.berryLoops(model.chapters,table,5,'berry-oran','day',true).some(row=>row.chapter.index===4),true);
 assert.equal(L.berryLoops(model.chapters,table,5,'berry-oran','day',null).some(row=>row.chapter.index===4),false);
 assert.equal(L.berryLoops(model.chapters,table,5,'berry-oran','day',false).some(row=>row.chapter.index===2),false);
 assert.deepEqual(L.berryLoops(model.chapters,table,5,'belue-berry','day',true),[]);
 assert.deepEqual(table.shop[1],{key:'belue-berry',price:250,floor:75,region:'unova',roam:false});
 assert.equal(parse(source.replace('a.CONFIG.PENSION.BERRIES','a.OTHER_BERRIES')).resourceBerries,null);
});

test('gold loops use battle-ready owned forms and model walking, captures and Gym separately',()=>{
 const goldSource='TRAINER_MONEY:t=>30*t,MONEY_GAIN:.9,ACTION_MS:2800,OFFLINE_STEP_MS:1120,SPEED_PACE:{4:2.5},'+
  'BEHIND_MONEY:[.75,.6,.5],LEADER_REPLAY_MONEY:.1,GYM_TRAINERS:{counts:[1],below:[2],damage:.8},';
 const chapters=[
  {name:'Route farm',ace:21,steps:[{kind:'route',name:'Route',lv:[19,20],wild:4,trainers:5,species:[58],pool:[58]}]},
  {name:'Gym farm',ace:30,steps:[{kind:'gym',leader:'Gym',badge:'Boulder',team:[[58,30]],reward:3000}]},
  ...Array.from({length:10},(_,i)=>({name:'Locked '+i,steps:[{kind:'trainer',team:[[59,100]]}]}))
 ];
 const model=parse(underground.source+goldSource+'CHAPTERS:'+JSON.stringify(chapters));
 const player=G.parsePlayer(JSON.stringify({...underground.save,adv:{unlocked:1},
  mons:[{uid:'ready',id:9,level:80,rank:2,shiny:true},{uid:'busy',id:6,level:100},
   {uid:'lent',id:3,level:100,lent:true}],candy:{run:{mons:[{src:'busy'}]}}}));
 assert.deepEqual(player.resourceRoster.mons,[{id:9,level:80,rank:2,shiny:true,region:'kanto'}]);
 assert.equal(model.resourceGold.online,1120);
 const online=L.personalLoops(model,player,{mode:'online',phase:'night',tide:false});
 const offline=L.personalLoops(model,player,{mode:'offline',phase:'night',tide:false});
 assert.equal(online.length,2);
 assert.ok(online[0].money>=online[1].money);
 assert.deepEqual(online[0].team,player.resourceRoster.mons);
 const named=(list,name)=>list.find(row=>row.chapter.name===name);
 assert.ok(named(offline,'Route farm').lap>named(online,'Route farm').lap);
 assert.equal(named(offline,'Route farm').lapMoney,named(online,'Route farm').lapMoney);
 assert.ok(named(offline,'Gym farm').lapMoney<named(online,'Gym farm').lapMoney);
 assert.ok(online.every(row=>Math.abs(row.money*row.lap/3600-row.lapMoney)<1e-8));
});

test('candy loops rank repeatable drops using shop XP, town cooldown and the selected mode',()=>{
 const rules='TRAINER_MONEY:t=>30*t,MONEY_GAIN:.9,ACTION_MS:2800,OFFLINE_STEP_MS:1120,SPEED_PACE:{4:2.5},'+
  'EXP_CANDY_MULT:.6,XP_GROWTH_FROM:10,XP_GROWTH_EXTRA:1,PACE:{firstMin:10,lastMin:400,chapters:14},REGION_XP:{sinnoh:1.35},'+
  'EXP_CANDIES:{"exp-candy-s":{badges:0,xp:1000},"exp-candy-big":{badges:8,xp:1000000}},'+
  'TOWNS:["Town"],TOWN_EVENT:{minMs:15000,chance:1,weights:{item:1},itemWeights:{expCandy:1},candySizes:[1]},';
 const chapters=[
  {name:'Town replay',steps:[{kind:'heal',name:'Town'},{kind:'heal',name:'Town'}]},
  {name:'Wild road',steps:[{kind:'route',name:'Road',lv:[10,10],wild:5,species:[58]},
   {kind:'find',item:'exp-candy-s',n:2}]},
  {name:'Story gift',steps:[{kind:'find',item:'exp-candy-big',once:'gift'}]},
  {name:'Locked',steps:[{kind:'find',item:'exp-candy-big',n:3}]},
  ...Array.from({length:9},(_,index)=>({name:'Future '+index,steps:[]}))
 ];
 const combat=underground.source.replace('key:"kanto",dex:','key:"kanto",ace:[14,8],dex:')
  .replace('key:"sinnoh",dex:','key:"sinnoh",ace:[14,8],dex:');
 const model=parse(combat+rules+'CHAPTERS:'+JSON.stringify(chapters));
 assert.equal(model.resourceCandy.values.kanto.find(candy=>candy.id==='exp-candy-s').xp,600);
 assert.equal(model.resourceCandy.values.sinnoh.find(candy=>candy.id==='exp-candy-s').xp,810);
 const player=G.parsePlayer(JSON.stringify({...underground.save,adv:{unlocked:2},mons:[{uid:'owned',id:9,level:100}]}));
 const options={goal:'candy',phase:'night',tide:false};
 const online=L.personalLoops(model,player,{...options,mode:'online'});
 const offline=L.personalLoops(model,player,{...options,mode:'offline'});
 assert.deepEqual(new Set(online.map(row=>row.chapter.name)),new Set(['Wild road','Town replay']));
 assert.ok(online[0].candy>=online[1].candy);
 const named=(list,name)=>list.find(row=>row.chapter.name===name);
 const wildOnline=named(online,'Wild road'),wildOffline=named(offline,'Wild road');
 assert.equal(wildOnline.lapCandy,1200);
 assert.equal(wildOffline.lapCandy,1200);
 assert.ok(wildOffline.lap>wildOnline.lap);
 assert.ok(wildOnline.candy>wildOffline.candy);
 assert.equal(named(online,'Town replay').lapCandy,1200/Math.ceil(15000/(3*1120)));
 assert.equal(wildOnline.team[0].id,9);
 assert.ok(online.every(row=>Math.abs(row.candy*row.lap/3600-row.lapCandy)<1e-8));
});

test('candy loops fill the team even if a faster lap crosses a town cooldown boundary',()=>{
 const ids=[3,6,9,25,20,59],foes=[6,9,3];
 const model={underground:underground.model.underground,
  chapters:[{index:0,region:'kanto',name:'Victory Road',priorBadges:0,
   routes:foes.map(id=>({lv:[45,45],species:[id]})),
   gold:[{kind:'rest',candyTown:true},
    ...foes.map((_,route)=>({kind:'route',route,wild:5,trainers:0,classes:[],pool:[]}))]}],
  resourceGold:{trainer:30,multiplier:.9,online:1120,offline:1120,capture:3,
   regions:[{key:'kanto',dex:[1,151]}],types:{},behind:[.75],hpBoost:1.1,hpMax:2.5,hpScale:1.5},
  resourceCandy:{minMs:120000,chance:1,itemRate:.7,sizes:[1],weights:[{id:'expCandy',weight:1,badges:0}],
   values:{kanto:[{id:'exp-candy-s',xp:600,badges:0}]}}};
 const player={unlocked:0,resourceRoster:{mons:ids.map(id=>({id,level:55,rank:0,shiny:false,region:'kanto'}))}};
 const [row]=L.personalLoops(model,player,{goal:'candy',mode:'online',phase:'night',tide:false});
 assert.equal(row.team.length,6);
 assert.deepEqual(new Set(row.team.map(mon=>mon.id)),new Set(ids));
 assert.ok(Math.abs(row.candy*row.lap/3600-row.lapCandy)<1e-8);
});

test('mixed loops rank each unlocked map once by three equally weighted rates for its team',()=>{
 const chapter=(index,name,steps,routes=[])=>({index,region:'kanto',name,gold:steps,routes,priorBadges:8});
 const pickup={kind:'route',route:0,wild:2,trainers:0,classes:[],pool:[],item:true};
 const route={lv:[5,5],species:[58],night:true};
 const money={kind:'cash',money:2000},candy={kind:'rest',candyItem:'exp-candy-s',count:2};
 const model={underground:underground.model.underground,
  chapters:[chapter(0,'Balanced',[money,candy,pickup],[route]),chapter(1,'Money',[{...money,money:4000}]),
   chapter(2,'Candy',[{...candy,count:3}]),chapter(3,'Locked',[{...money,money:1e6},candy,pickup],[route])],
  resourceGold:{trainer:30,multiplier:.9,online:1120,offline:1120,capture:3,
   regions:[{key:'kanto',dex:[1,151]}],types:{},behind:[.75],hpBoost:1.1,hpMax:2.5,hpScale:1.5},
  resourceCandy:{minMs:120000,chance:1,values:{kanto:[{id:'exp-candy-s',xp:600,badges:0}]}},
  resourceBerries:{chance:.5,entries:[{key:'berry-oran',weight:3,badges:0},{key:'starf-berry',weight:1,badges:8},
   {key:'',weight:4,badges:0,money:100}]}};
 const player={unlocked:2,resourceRoster:{mons:[{id:9,level:100,rank:0,shiny:false,region:'kanto'}]}};
 const options={goal:'mixed',mode:'online',phase:'night',tide:false};
 const calculation=(overrides={})=>L.personalLoops(model,player,{...options,...overrides});
 const online=calculation(),[balanced]=online;
 assert.equal(balanced.chapter.name,'Balanced');
 assert.equal(online.length,3);
 assert.equal(new Set(online.map(row=>row.chapter.index)).size,3);
 assert.ok(online.every(row=>row.chapter.index<=player.unlocked&&row.team[0].id===9));
 const rateKeys=['money','candy','berry'];
 const peaks=rateKeys.map(key=>Math.max(...online.map(row=>row[key])));
 for(const row of online){
  const score=100/3*rateKeys.reduce((sum,key,i)=>sum+row[key]/peaks[i],0);
  assert.ok(Math.abs(row.score-score)<1e-9);
 }
 assert.ok(Math.abs(balanced.berry*balanced.lap/3600-.25)<1e-9);
 assert.ok(Math.abs(balanced.money*balanced.lap/3600-1822.5)<1e-9);
 assert.ok(Math.abs(balanced.candy*balanced.lap/3600-1200)<1e-9);
 const offline=calculation({mode:'offline'}).find(row=>row.chapter.name==='Balanced');
 assert.ok(offline.lap>balanced.lap&&offline.berry<balanced.berry);
 assert.ok(calculation({phase:'day'}).every(row=>row.berry===0&&Number.isFinite(row.score)));
});
