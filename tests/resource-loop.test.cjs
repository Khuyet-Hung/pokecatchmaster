const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../extension/game-model.js');
const L=require('../extension/resource-loop.js');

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

test('reference ranks include unlocked loops only and treat a League as one loop',()=>{
 const {chapters}=parse(source);
 assert.equal(L.benchmarkLoops(chapters,2,'xp')[0].chapter.name,'Victory Road');
 assert.equal(L.benchmarkLoops(chapters,3,'xp')[0].league,true);
 assert.deepEqual(L.benchmarkLoops(chapters,0,'money'),[]);
 assert.equal(L.benchmarkLoops(chapters,4,'money')[0].chapter.name,'After the League');
 assert.deepEqual(L.benchmarkLoops(chapters,4,'mixed').map(row=>row.chapter.name),['Victory Road','Elite Four']);
});
