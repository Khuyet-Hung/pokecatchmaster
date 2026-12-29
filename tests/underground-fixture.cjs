const G=require('../extension/game-model.js');
const stats={hp:100,atk:100,def:100,spa:100,spd:100,spe:100};
const species=[
 [6,'Charizard','fire'],[9,'Blastoise','water'],[3,'Venusaur','grass'],[25,'Pikachu','electric'],
 [58,'Growlithe','fire'],[390,'Chimchar','fire'],[394,'Prinplup','water'],[19,'Rattata','normal'],
 [20,'Raticate','normal'],[26,'Raichu','electric'],[59,'Arcanine','fire']
].map(([id,name,type])=>({id,name,types:[type],stats,learn:[[1,type+'-move']]}));
const chart={normal:{},fire:{fire:.5,water:.5,grass:2},water:{fire:2,water:.5,grass:.5},
 grass:{fire:.5,water:2,grass:.5},electric:{water:2,grass:.5}};
const config={TEAM:3,SLOTS:1,SLOT_BUY:[150,500,1000],PER_DAY:8,PER_BOUGHT:[1,1,0],
 START_FLOORS:[25,50,75,100,150],LV0:30,STEP:.7,GUARD_EVERY:10,RANK_MAX:5,FOE_RANKS:{FROM:100,EVERY:50},
 LOOT_MULT:1.2,START_BONUS:{50:1.05,75:1.1,100:1.15,150:1.3},
 CAMP:.17,STEP_MS:2800,FLOOR_EXTRA:.83,WALL_MS:30000,WALL_SLOW:[1.8,1.8,1.2,1],
 WALL_FROM:{25:28000,50:25000,75:22000,100:18000,150:10000},WALL_DEEP:{FROM:250,MS:5000},
 EXTRA_FIGHTS:{FROM:250,TO:400,MAX:2},GEM_PRICE:[100,170,340,1000,5000],GEODE_UP:[.1,.06,.03],
 LOOT:{BANDS:[1,25,50,75,100,150,200],SHARDS:[1,1,1,1,2,2,2],GUARD_SHARDS:[1,1,1,1,2,3,3],
  GUARD_MULT:3,WALL_ROLLS:2,GUARD_ROLLS:2,ITEMS:[
   {kind:'money',w:[800,765,730,709.5,653,617,617]},
   {kind:'shards',w:[20,20,20,20,20,20,20]},
   {kind:'geode',tier:0,guard:true,w:[3.2,2.8,2,2,1,1,1]},
   {kind:'geode',tier:1,guard:true,w:[.6,2,2.8,3.2,2.8,2.8,2.8]},
   {kind:'geode',tier:2,guard:true,w:[0,0,1,1.6,2.8,3.4,3.4]},
   {kind:'geode',tier:3,guard:true,w:[0,0,0,0,.9,2.4,2.4]},
   {kind:'geode',tier:4,guard:true,w:[0,0,0,0,0,.1,.3]}
  ]},
 GUARD_MULT:2,GUARD_POOL:10,RANK_STAT:1.15,
 THEMES:[{key:'flooded',name:'Inondés',types:['water']},{key:'volcanic',name:'Volcaniques',types:['fire']},
 {key:'crystal',name:'Cristaux',types:['water']},{key:'dark',name:'Obscurs',types:['electric']},
 {key:'ancient',name:'Anciens',types:['grass']},{key:'galleries',name:'Galeries',types:['normal']}]};
const moves=Object.fromEntries(Object.keys(chart).map(type=>[type+'-move',{type,power:75,acc:100,cat:'spec'}]));
moves.tackle={type:'normal',power:40,acc:100,cat:'phys'};
const source='a.POKEDEX='+JSON.stringify(species)+';a.TYPE_CHART='+JSON.stringify(chart)+';a.MOVES='+JSON.stringify(moves)+
 ';a.CONFIG={UNDERGROUND:'+JSON.stringify(config)+',REGIONS:[{key:"kanto",dex:[1,151]},{key:"sinnoh",dex:[387,493]}]};';
const build='https://pokecatch-online.app/bundle/app.1234567890.js';
const model=G.parsePublicBundle(source,'',build);
const time=Date.parse('2026-12-20T19:00:00Z');
const roster=[
 {uid:'fire',id:6,level:100,rank:5}, {uid:'water',id:9,level:100,rank:5},
 {uid:'grass',id:3,level:100,rank:5}, {uid:'electric',id:25,level:100,rank:5},
 {uid:'water-shiny',id:9,level:47,rank:0,shiny:true}
];
const save={adv:{unlocked:64,badges:['Forêt']},mons:roster,dex:{},team:[],under:{best:150,day:'2026-12-20',used:{},extra:3,next:{0:'ancient',1:'flooded',2:'galleries',3:'crystal'},slots:[{bay:0,theme:'dark'}]}};

function crowdedShortlist(){
 const restrictedModel={...model,pokemon:{9:{legendary:true}},underground:{...model.underground,
  species:{...model.underground.species,9:{...model.underground.species[9],mega:true}}}};
 const restricted=Array.from({length:20},(_,i)=>({uid:'restricted-'+i,id:9,level:100,rank:5,shiny:i>=10}));
 const ordinary=Array.from({length:8},(_,i)=>({uid:'ordinary-'+i,id:19,level:40-i,rank:0}));
 const crowdedSave={...save,mons:[...restricted,...ordinary],under:{...save.under,sent:6,slots:[],
  next:['flooded','volcanic','crystal','dark']}};
 return {model:restrictedModel,save:crowdedSave};
}

module.exports={model,save,time,roster,source,build,pokedex:species,crowdedShortlist};
