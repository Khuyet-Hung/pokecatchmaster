const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const G=require('../extension/game-model.js');
const source=file=>fs.readFileSync(path.join(__dirname,'..','extension',file),'utf8');
const playerKey='megadesk_game_player';
const save=shiny=>JSON.stringify({adv:{unlocked:101},mons:[],team:[],dex:{},mega:{g:{beedrillite:[1,0]},s:shiny?{beedrillite:[1,0]}:{}}});
const settle=async()=>{for(let i=0;i<25;i++)await Promise.resolve();};
function fixture(target='chrome',values={},now=Date.now){
 const notifications=[];
 const listeners=[],tabListeners=new Set(),intervals=new Set(),events=new Map();
 let onInstalled;
 let raw=save(false),injections=0,readError=false,denied=false,legacy=false,request=0,hold;
 const hook=()=>({addListener(){}});
 const runtime={id:'own-extension',onMessage:{addListener:fn=>listeners.push(fn)},onInstalled:{addListener:fn=>{onInstalled=fn;}},onStartup:hook(),getURL:file=>'chrome-extension://own-extension/'+file};
 const local={get:async keys=>Object.fromEntries(keys.filter(k=>k in values).map(k=>[k,structuredClone(values[k])])),set:async changes=>Object.assign(values,structuredClone(changes))};
 const chrome={runtime,storage:{local,onChanged:hook()},action:{setIcon:async()=>{}},alarms:{onAlarm:hook(),get:async()=>null,create:async()=>{}},notifications:{onClicked:hook(),create:async (id,data)=>notifications.push({id,...data})},tabs:{query:async()=>[{id:7,active:true,url:'https://pokecatch-online.app/'}],sendMessage:async(id,message)=>{
  if(legacy)return {ok:true,requestId:message.requestId,capturedAt:Date.now(),
   ...(legacy==='resources'?{weatherReader:true,undergroundReader:G.UNDERGROUND_VERSION}:null)};
  const listener=[...tabListeners][0];
  if(!listener)throw Error('Receiving end does not exist.');
  return new Promise(resolve=>listener(message,{id:runtime.id},resolve));
 }},scripting:{executeScript:async args=>{
  assert.equal(args.target.tabId,7);assert.deepEqual(Array.from(args.target.frameIds),[0]);assert.equal(args.world,'ISOLATED');
  if(denied)throw Error('Không có quyền truy cập tab game.');
  injections++;legacy=false;
  for(const file of args.files)vm.runInContext(source(file),tab,{filename:file});
  return [{frameId:0}];
 }}};
 const api=target==='firefox'?{browser:chrome,chrome:{}}:{chrome};
 const workerDate=class extends Date{static now(){return now();}};
 const worker=vm.createContext({...api,console,URL,Date:workerDate,AbortSignal,AbortController,TextDecoder,setTimeout,clearTimeout,fetch:async url=>({ok:true,json:async()=>JSON.parse(source(url))}),crypto:{randomUUID:()=>String(++request)}});
 if(target==='firefox'){
  const {manifestFor}=require('../tools/build-extension.cjs');
  for(const file of manifestFor('firefox').background.scripts)vm.runInContext(source(file),worker,{filename:file});
 }else{
  worker.importScripts=(...files)=>{for(const file of files)if(['i18n.js','reference.js','game-model.js','core.js'].includes(file))vm.runInContext(source(file),worker,{filename:file});};
  vm.runInContext(source('background.js'),worker,{filename:'background.js'});
 }
 const tabRuntime={id:runtime.id,onMessage:{addListener:fn=>tabListeners.add(fn),removeListener:fn=>tabListeners.delete(fn)},sendMessage:async message=>{
  if(hold){const wait=hold;hold=null;await wait;}
  return new Promise(resolve=>{for(const listener of listeners)listener(message,{id:runtime.id,url:'https://pokecatch-online.app/',tab:{id:7},frameId:0},resolve);});
 }};
 const add=(name,fn)=>{if(!events.has(name))events.set(name,new Set());events.get(name).add(fn);};
 const remove=(name,fn)=>events.get(name)?.delete(fn);
 const tab=vm.createContext({...(target==='firefox'?{browser:{runtime:tabRuntime},chrome:{}}:{chrome:{runtime:tabRuntime}}),console,Date,location:{origin:'https://pokecatch-online.app'},localStorage:{getItem:key=>{
  assert.equal(key,'gachamon-save-v1');if(readError)throw Error('denied');return raw;
 }},document:{scripts:[],hidden:false,documentElement:{},querySelector:()=>null,addEventListener:add,removeEventListener:remove},MutationObserver:class{observe(){}disconnect(){}},window:{addEventListener:add,removeEventListener:remove},setInterval:fn=>{intervals.add(fn);return fn;},clearInterval:fn=>intervals.delete(fn)});
 const install=()=>{for(const file of ['reference.js','game-model.js','game-sync.js'])vm.runInContext(source(file),tab,{filename:file});};
 const refresh=()=>vm.runInContext('refreshPlayer()',worker);
 const observe=(capturedAt,shiny)=>{worker.payload={capturedAt,player:{ok:true,stones:{beedrillite:{normal:true,shiny}}}};return vm.runInContext("observe(payload,{url:'https://pokecatch-online.app/',frameId:0})",worker);};
 return {values,tabListeners,intervals,events,install,refresh,observe,notifications,update:()=>onInstalled({reason:'update'}),
 checkAlerts:()=>vm.runInContext('checkAlerts()',worker),
 sendMessage:message=>new Promise(resolve=>{for(const listener of listeners)listener(message,{},resolve);}),
 gameVersion:build=>vm.runInContext('(build,model)=>G.loadGameBuildVersion(build,extensionAPI.storage.local,model)',worker)(build,values.megadesk_game_model),
 setFetch:fetch=>{worker.fetch=fetch;},
 refreshModel:()=>vm.runInContext('refreshModel(false)',worker),
 setBundle:bundle=>{worker.fetch=async url=>({ok:true,url,headers:{get:()=>null},text:async()=>url.endsWith('/boot.js')?'app.abcdef1234.js':bundle});},setRaw:value=>{raw=value;},shiny:()=>{raw=save(true);},failRead:()=>{readError=true;},deny:()=>{denied=true;},legacy:(value=true)=>{legacy=value;},hold:promise=>{hold=promise;},injections:()=>injections};
}
test('Firefox Legendary reminder and dashboard use the same validated DayFile',async()=>{
 let time=Date.parse('2026-12-21T22:56:00Z');
 const values={megadesk_v2:{settings:{alerts:true,legendAlerts:true,favoritesOnly:true,lead:5},favorites:{'mega latias':true}}};
 const f=fixture('firefox',values,()=>time);
 const requests=[];
 f.setFetch(async(url,options)=>{
  if(url.startsWith('_locales/'))return {ok:true,json:async()=>JSON.parse(source(url))};
  requests.push(url);
  assert.equal(options.credentials,'omit');
  const day=url.slice(-15,-5);
  return {ok:true,json:async()=>({v:1,day,mega:{week:'2026-12-22',boss:77191},megaNext:{week:'2026-12-22',boss:'73801'}})};
 });
 const upcoming=await f.sendMessage({type:'megadesk-legend-calendar'});
 assert.deepEqual(structuredClone(upcoming),{day:'2026-12-21',bosses:{'2026-12-22':73801}});
 await f.checkAlerts();
 assert.deepEqual(f.notifications.map(n=>n.message),['Mega Latias']);
 assert.deepEqual(requests,['https://qglircqqrtgdvxawisoz.supabase.co/storage/v1/object/public/day/2026-12-21.json']);
 time=Date.parse('2026-12-21T23:00:00Z');
 f.setFetch(async()=>({ok:true,json:async()=>({v:1,day:'2026-12-21',mega:{week:'2026-12-22',boss:77191}})}));
 assert.equal(await f.sendMessage({type:'megadesk-legend-calendar'}),null,'reject a response for the previous Paris day');
 await f.checkAlerts();
 assert.equal(f.notifications.length,1);
});
test('Firefox combines the Legendary group into one reminder and respects boss favorites',async()=>{
 const at=Date.parse('2027-01-04T22:56:00Z');
 for(const favoritesOnly of [false,true]){
  const values={megadesk_game_model:{raidKalos:{available:false}},
   megadesk_v2:{settings:{alerts:true,legendAlerts:true,favoritesOnly,lead:5},favorites:{'mega mewtwo x':true}}};
  const f=fixture('firefox',values,()=>at);
  f.setFetch(async url=>({ok:true,json:async()=>url.startsWith('_locales/')?JSON.parse(source(url)):
   {v:1,day:'2027-01-04',megaNext:{week:'2027-01-05',boss:71502}}}));
  await f.checkAlerts();
  await f.checkAlerts();
  assert.deepEqual(f.notifications.map(notification=>notification.message),
   [favoritesOnly?'Mega Mewtwo X':'Mega Mewtwo Y · Mega Mewtwo X']);
 }
});
test('historical build lookup recovers from an old failure entry and reuses its persistent cache',async()=>{
 const f=fixture('firefox'),requests=[];
 const bundle='CHANGELOG=[{title:"🐛 v0.6.25 · Correctifs",md:"after v0.6.249"}]';
 f.values.megadesk_game_model={build:'currentbuild',gameVersion:'v0.6.99'};
 f.values['megadesk_game_version:ef06dd7a47']={retryAfter:Date.now()+3600000};
 f.setFetch(async(url,options)=>{
  requests.push(url);
  assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
  return {ok:true,url,headers:{get:()=>null},text:async()=>bundle};
 });
 assert.equal(await f.gameVersion('ef06dd7a47'),'v0.6.25');
 assert.equal(await f.gameVersion('ef06dd7a47'),'v0.6.25');
 assert.deepEqual(requests,['https://pokecatch-online.app/bundle/app.ef06dd7a47.js']);
 const restarted=fixture('firefox',f.values);
 restarted.setFetch(async()=>{throw Error('A cached build should not need the network');});
 assert.equal(await restarted.gameVersion('ef06dd7a47'),'v0.6.25');
 assert.equal(await restarted.gameVersion('currentbuild'),'v0.6.99');
});
test('unavailable historical builds stay unknown without persisting the failure',async()=>{
 const f=fixture('firefox'),requests=[];
 f.setFetch(async url=>{requests.push(url);return {ok:false,status:404,url};});
 assert.equal(await f.gameVersion('../abcdef'),'');
 assert.deepEqual(requests,[]);
 assert.equal(await f.gameVersion('deadbeef01'),'');
 assert.equal(f.values['megadesk_game_version:deadbeef01'],undefined);
 assert.deepEqual(requests,[
  'https://pokecatch-online.app/bundle/app.deadbeef01.js',
  'https://pokecatch-online.netlify.app/bundle/app.deadbeef01.js'
 ]);
});
test('missing content script is repaired and Shiny stone is synced without any Pokemon or tab reload',async()=>{
 const f=fixture();f.shiny();const result=await f.refresh();
 assert.equal(result.ok,true);assert.equal(f.injections(),1);
 assert.equal(f.values[playerKey].stones.beedrillite.shiny,true);
 assert.equal(f.values[playerKey].mons.length,0);
 await f.refresh();assert.equal(f.injections(),1,'healthy reader is reused');
});
test('a pre-update reader without weather sync is replaced even when the response is correlated',async()=>{
 const f=fixture();f.legacy();f.shiny();assert.equal((await f.refresh()).ok,true);assert.equal(f.injections(),1);
 assert.equal(f.values[playerKey].stones.beedrillite.shiny,true);
});
test('Firefox extension update restores active Rowap data from an already-open game tab',async()=>{
 const capture=Date.now();
 const f=fixture('firefox');
 f.setBundle('const config={MEGA_CHAPTER:{EVENT:.075,GEM:.03,SHINY:.1}};');
 f.setRaw(JSON.stringify({adv:{unlocked:101},mons:[],team:[],dex:{},
  buffs:{roam:{at:capture-60_000,until:capture+G.HOUR}}}));
 await f.update();
 assert.equal(f.injections(),1);
 assert.deepEqual(f.values[playerKey].raidBoosts,[[capture-60_000,capture+G.HOUR]]);
 assert.equal(f.values.megadesk_game_model.raidVersion,G.RAID_VERSION);
});
test('manual sync replaces a correlated reader that lacks the gold farming roster',async()=>{
 const f=fixture('firefox');
 f.legacy('resources');
 f.setRaw(JSON.stringify({adv:{unlocked:10},mons:[{uid:'local-mon',id:9,level:55}],team:[],dex:{}}));
 assert.equal((await f.refresh()).ok,true);
 assert.equal(f.injections(),1);
 assert.deepEqual(f.values[playerKey].resourceRoster.mons,[{id:9,level:55,rank:0,shiny:false,region:'kanto'}]);
});
test('manual sync reads after an in-flight automatic report instead of reusing it',async()=>{
 const f=fixture();let release;f.hold(new Promise(resolve=>{release=resolve;}));f.install();await settle();
 f.shiny();const manual=f.refresh();release();assert.equal((await manual).ok,true);
 assert.equal(f.values[playerKey].stones.beedrillite.shiny,true);
 assert.equal(f.injections(),0);
});
test('simultaneous manual requests each get a correlated fresh response',async()=>{
 const f=fixture();f.install();await settle();f.shiny();
 const results=await Promise.all([f.refresh(),f.refresh()]);assert.ok(results.every(r=>r.ok));assert.equal(f.injections(),0);
});
test('reinjection removes old timers and listeners',async()=>{
 const f=fixture();f.install();await settle();f.install();await settle();
 assert.equal(f.tabListeners.size,1);assert.equal(f.intervals.size,1);
 assert.equal(f.events.get('pageshow').size,1);assert.equal(f.events.get('visibilitychange').size,1);
});
test('late observations cannot overwrite newer data or relabel its capture time',async()=>{
 const f=fixture(),now=Date.now();await Promise.all([f.observe(now,true),f.observe(now-10000,false)]);
 assert.equal(f.values[playerKey].stones.beedrillite.shiny,true);assert.equal(f.values[playerKey].capturedAt,now);
});
test('read failure is explicit and preserves the last valid summary with its old timestamp',async()=>{
 const f=fixture();f.install();await settle();const saved=structuredClone(f.values[playerKey]);f.failRead();
 const result=await f.refresh();assert.equal(result.ok,false);assert.match(result.message,/Chưa lấy được tiến độ mới/);
 assert.deepEqual(f.values[playerKey],saved);
});
test('injection denial never reports stale progress as a successful refresh',async()=>{
 const f=fixture();f.deny();const result=await f.refresh();assert.equal(result.ok,false);
 assert.match(result.message,/bản lưu trước đó/);assert.match(result.message,/Không có quyền/);
 assert.equal(f.values[playerKey],undefined);
});
test('manifest includes scripting for repair on the two existing game origins',()=>{
 const manifest=JSON.parse(source('manifest.json'));assert.ok(manifest.permissions.includes('scripting'));
 for(const origin of manifest.content_scripts[0].matches)assert.ok(manifest.host_permissions.includes(origin));
});

test('Firefox event page and content script sync through browser APIs without a service worker',async()=>{
 const f=fixture('firefox');f.shiny();
 assert.equal((await f.refresh()).ok,true);
 assert.equal(f.values[playerKey].stones.beedrillite.shiny,true);
 assert.equal(f.injections(),1);
 await f.refresh();assert.equal(f.injections(),1,'Firefox reuses its working content script');
 f.install();await settle();
 assert.equal(f.tabListeners.size,1);assert.equal(f.intervals.size,1);
 f.failRead();assert.equal((await f.refresh()).ok,false);
 assert.equal(f.values[playerKey].stones.beedrillite.shiny,true,'failed read preserves last valid summary');
});

for(const target of ['chrome','firefox'])test(target+': old cached models are reparsed to capture the game version',async()=>{
 const f=fixture(target),G=require('../extension/game-model.js');
 const old={build:'abcdef1234',recognized:true,encounterVersion:G.ENCOUNTER_VERSION,mapArt:{version:G.MAP_ART_VERSION},readAt:Date.now()};
 f.values.megadesk_game_model=old;
 f.values.megadesk_game_link={app:'https://pokecatch-online.app/bundle/app.abcdef1234.js',at:Date.now()};
 f.values.megadesk_game_status={checkedAt:Date.now()};
 f.setBundle('game.CHANGELOG=[{title:"🐛 v0.6.249 · Correctifs"}]; const cfg={MEGA_CHAPTER:{EVENT:.075,GEM:.03,SHINY:.1}};');
 assert.equal((await f.refreshModel()).state,'ready');
 assert.equal(f.values.megadesk_game_model.gameVersion,'v0.6.249');
 assert.equal(f.values.megadesk_game_model.build,old.build,'hash remains the cache identity');
 f.setBundle('unrecognized bundle');
 assert.equal((await f.refreshModel()).state,'ready','upgraded model can use cache');
});

for(const target of ['chrome','firefox'])test(target+': Raid notifications follow the saved language',async()=>{
 const now=Date.now();
 const f=fixture(target,{megadesk_v2:{settings:{alerts:true,lead:5},manual:[
  {id:'vi',name:'Mega Venusaur',start:now+240000,end:now+600000}
 ]}});
 await f.checkAlerts();
 assert.match(f.notifications[0].title,/^Mega Raid sau \d+ phút$/);
 f.values.megadesk_v2.settings.language='en';
 f.values.megadesk_v2.manual=[{id:'en',name:'Mega Charizard',start:now+180000,end:now+600000}];
 await f.checkAlerts();
 assert.match(f.notifications[1].title,/^Mega Raid in \d+ min$/);
 assert.equal(f.notifications[1].message,'Mega Charizard');
 assert.equal((await f.sendMessage({type:'megadesk-test-notification'})).ok,true);
 assert.equal(f.notifications[2].message,'Extension notifications are working.');
});
