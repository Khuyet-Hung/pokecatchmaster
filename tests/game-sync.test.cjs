const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const playerKey='megadesk_game_player';
const save=shiny=>JSON.stringify({adv:{unlocked:101},mons:[],team:[],dex:{},mega:{g:{beedrillite:[1,0]},s:shiny?{beedrillite:[1,0]}:{}}});
const settle=async()=>{for(let i=0;i<25;i++)await Promise.resolve();};
function fixture(target='chrome'){
 const values={},listeners=[],tabListeners=new Set(),intervals=new Set(),events=new Map();
 let raw=save(false),injections=0,readError=false,denied=false,legacy=false,request=0,hold;
 const hook=()=>({addListener(){}});
 const runtime={id:'own-extension',onMessage:{addListener:fn=>listeners.push(fn)},onInstalled:hook(),onStartup:hook(),getURL:file=>'chrome-extension://own-extension/'+file};
 const local={get:async keys=>Object.fromEntries(keys.filter(k=>k in values).map(k=>[k,structuredClone(values[k])])),set:async changes=>Object.assign(values,structuredClone(changes))};
 const chrome={runtime,storage:{local,onChanged:hook()},action:{setIcon:async()=>{}},alarms:{onAlarm:hook()},notifications:{onClicked:hook()},tabs:{query:async()=>[{id:7,active:true,url:'https://pokecatch-online.app/'}],sendMessage:async(id,message)=>{
  if(legacy)return {ok:true};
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
 const worker=vm.createContext({...api,console,URL,Date,AbortController,TextDecoder,setTimeout,clearTimeout,crypto:{randomUUID:()=>String(++request)}});
 if(target==='firefox'){
  const {manifestFor}=require('../tools/build-extension.cjs');
  for(const file of manifestFor('firefox').background.scripts)vm.runInContext(source(file),worker,{filename:file});
 }else{
  worker.importScripts=(...files)=>{for(const file of files)if(['reference.js','game-model.js','core.js'].includes(file))vm.runInContext(source(file),worker,{filename:file});};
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
 }},document:{scripts:[],hidden:false,addEventListener:add,removeEventListener:remove},window:{addEventListener:add,removeEventListener:remove},setInterval:fn=>{intervals.add(fn);return fn;},clearInterval:fn=>intervals.delete(fn)});
 const install=()=>{for(const file of ['reference.js','game-model.js','game-sync.js'])vm.runInContext(source(file),tab,{filename:file});};
 const refresh=()=>vm.runInContext('refreshPlayer()',worker);
 const observe=(capturedAt,shiny)=>{worker.payload={capturedAt,player:{ok:true,stones:{beedrillite:{normal:true,shiny}}}};return vm.runInContext("observe(payload,{url:'https://pokecatch-online.app/',frameId:0})",worker);};
 return {values,tabListeners,intervals,events,install,refresh,observe,
 refreshModel:()=>vm.runInContext('refreshModel(false)',worker),
 setBundle:bundle=>{worker.fetch=async url=>({ok:true,url,headers:{get:()=>null},text:async()=>url.endsWith('/boot.js')?'app.abcdef1234.js':bundle});},setRaw:value=>{raw=value;},shiny:()=>{raw=save(true);},failRead:()=>{readError=true;},deny:()=>{denied=true;},legacy:()=>{legacy=true;},hold:promise=>{hold=promise;},injections:()=>injections};
}
test('missing content script is repaired and Shiny stone is synced without any Pokemon or tab reload',async()=>{
 const f=fixture();f.shiny();const result=await f.refresh();
 assert.equal(result.ok,true);assert.equal(f.injections(),1);
 assert.equal(f.values[playerKey].stones.beedrillite.shiny,true);
 assert.equal(f.values[playerKey].mons.length,0);
 await f.refresh();assert.equal(f.injections(),1,'healthy reader is reused');
});
test('a pre-update reader returning an uncorrelated success is replaced',async()=>{
 const f=fixture();f.legacy();f.shiny();assert.equal((await f.refresh()).ok,true);assert.equal(f.injections(),1);
 assert.equal(f.values[playerKey].stones.beedrillite.shiny,true);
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
 const f=fixture(target),G=require('../game-model.js');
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
