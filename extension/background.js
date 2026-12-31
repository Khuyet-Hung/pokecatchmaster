'use strict';
// Chrome loads dependencies in its worker; Firefox preloads the same files in background.scripts.
if(typeof importScripts==='function'){
 importScripts('i18n.js','reference.js','game-model.js','core.js');
 importScripts('supabase-config.js','community.js','community-worker.js');
}
var extensionAPI=globalThis.browser||globalThis.chrome;
// Refresh the toolbar icon when the worker loads, including after an extension reload.
void extensionAPI.action.setIcon({path:{16:'icons/poke-catch-master-16.png',32:'icons/poke-catch-master-32.png',48:'icons/poke-catch-master-48.png',128:'icons/poke-catch-master-128.png'}}).catch(error=>console.warn('PCM toolbar icon:',error.message));
const G=MegaGame, C=MegaCore;
const K={prefs:'megadesk_v2',player:'megadesk_game_player',model:'megadesk_game_model',link:'megadesk_game_link',status:'megadesk_game_status',sent:'megadesk_v2_sent'};
const freshPrefs=()=>({version:2,settings:{theme:'light',lead:5,alerts:false,legendAlerts:false,favoritesOnly:false,skipOwned:true,timezone:'Asia/Ho_Chi_Minh'},owned:{},favorites:{},notes:{},manual:[]});
async function preferences(){
 const x=await extensionAPI.storage.local.get([K.prefs,'megadesk']);if(x[K.prefs])return x[K.prefs];
 const d=freshPrefs(),old=x.megadesk;
 if(old){d.settings={...d.settings,...old.settings};d.owned=old.owned||{};d.favorites=old.favorites||{};d.notes=old.notes||{};d.manual=(old.events||[]).filter(e=>e.source==='manual');}
 await extensionAPI.storage.local.set({[K.prefs]:d});return d;
}
async function ensureAlarms(){
 for(const [name,period] of [['md2-tick',1],['md2-refresh',30]]){
  if(!await extensionAPI.alarms.get(name))await extensionAPI.alarms.create(name,{periodInMinutes:period});
 }
}
let refreshing;
async function refreshModel(force=false){
 if(refreshing)return refreshing;
 refreshing=(async()=>{
  const old=await extensionAPI.storage.local.get([K.link,K.model,K.status]);
  const link=old[K.link]||{},prev=old[K.model],last=old[K.status]||{};
  const now=Date.now();let app=G.allowedAsset(link.app,'app')?link.app:'',lang=G.allowedAsset(link.lang,'lang')?link.lang:'';
  let bootInfo={},bootErr='';
  // Latest boot only when not just seeing a tab, on forced refresh, or 30 minutes have elapsed.
  if(force||!app||now-(last.checkedAt||0)>29*60000){
   try{const boot=await G.publicText('https://pokecatch-online.app/boot.js','boot',2000000);bootInfo=G.findBootAssets(boot);}
   catch(e){bootErr=e.message;}
   if(!app||now-(link.at||0)>2*60000){app=bootInfo.app||app;lang=bootInfo.lang||lang;}
  }
  const build=G.assetBuild(app),latestBuild=G.assetBuild(bootInfo.app||'')||last.latestBuild||'';
  if(!app){const st={...last,state:'reference',checkedAt:now,error:bootErr||'Mở trang game một lần để extension nhận URL bundle đang dùng.',latestBuild};await extensionAPI.storage.local.set({[K.status]:st});return st;}
  if(!force&&prev?.build===build&&prev.recognized&&typeof prev.gameVersion==='string'&&prev.raidVersion===G.RAID_VERSION&&prev.encounterVersion===G.ENCOUNTER_VERSION&&prev.undergroundVersion===G.UNDERGROUND_VERSION&&prev.resourceLoopVersion===G.RESOURCE_LOOP_VERSION&&prev.mapArt?.version===G.MAP_ART_VERSION&&now-(prev.readAt||0)<6*G.HOUR){
   const st={state:'ready',checkedAt:now,build,latestBuild,diagnostics:prev.diagnostics,refOnly:!prev.raidConfig,error:bootErr||''};await extensionAPI.storage.local.set({[K.status]:st});return st;
  }
  try{
  const srcPromise=G.publicText(app,'app');
  const langPromise=lang?G.publicText(lang,'lang').catch(()=> ''):Promise.resolve('');
   const [src,language]=await Promise.all([srcPromise,langPromise]);
   const model=G.parsePublicBundle(src,language,app);
   if(!model.recognized)throw Error('Đã tải bundle nhưng không nhận diện được schema dữ liệu công khai.');
   const st={state:'ready',checkedAt:now,build:model.build,latestBuild,diagnostics:model.diagnostics,refOnly:!model.raidConfig,error:bootErr||''};
   await extensionAPI.storage.local.set({[K.model]:model,[K.status]:st});return st;
  }catch(e){
   const st={state:prev?'stale':'reference',checkedAt:now,build,latestBuild,error:String(e.message||e).slice(0,200),refOnly:!prev?.raidConfig};
   await extensionAPI.storage.local.set({[K.status]:st});return st;
  }
 })();
 try{return await refreshing;}finally{refreshing=null;}
}
let observations=Promise.resolve();
function observe(m,sender){
 const task=observations.then(()=>storeObservation(m,sender));
 observations=task.catch(()=>{});
 return task;
}
async function storeObservation(m,sender){
 let origin;try{origin=new URL(sender.url||sender.tab?.url||'').origin;}catch{}
 if(!G.ORIGINS.includes(origin)||sender.frameId!==0)return {ok:false};
 const capturedAt=Number(m.capturedAt);
 if(!Number.isFinite(capturedAt)||capturedAt<=0||capturedAt>Date.now()+5000)return {ok:false,message:'Thời điểm đọc tiến độ không hợp lệ.'};
 const player={...(m.player&&typeof m.player.ok==='boolean'?m.player:{ok:false,status:'Không có tóm tắt save.'}),capturedAt,origin};
 const old=await extensionAPI.storage.local.get([K.link,K.model,K.player,K.status]);
 const prevLink=old[K.link]||{},link={app:G.allowedAsset(m.app,'app')?m.app:prevLink.app||'',lang:G.allowedAsset(m.lang,'lang')?m.lang:prevLink.lang||'',at:Date.now(),origin};
 // Avoid overwriting valid data from an active game tab with an empty startup/redirect tab.
 const saved=old[K.player];
 if(saved?.ok&&saved.capturedAt>capturedAt)return {ok:false,message:'Bỏ qua bản đọc cũ hơn tiến độ đã lưu.'};
 if(saved?.resourceRoster&&player.ok&&!player.resourceRoster)return {ok:false,message:'Tab game cần cập nhật bộ đọc đội hình.'};
 const write={[K.link]:link};if(player.ok||!saved?.ok)write[K.player]=player;
 await extensionAPI.storage.local.set(write);
 if(link.app&&(typeof old[K.model]?.gameVersion!=='string'||old[K.model]?.raidVersion!==G.RAID_VERSION||old[K.model]?.encounterVersion!==G.ENCOUNTER_VERSION||old[K.model]?.undergroundVersion!==G.UNDERGROUND_VERSION||old[K.model]?.resourceLoopVersion!==G.RESOURCE_LOOP_VERSION||old[K.model]?.mapArt?.version!==G.MAP_ART_VERSION||old[K.model].build!==G.assetBuild(link.app)||Date.now()-(old[K.status]?.checkedAt||0)>29*60000))void refreshModel(false);
 return {ok:true};
}
function syncTimeout(task){
 let timer;
 return Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Tab game chưa phản hồi.')),8000);})]).finally(()=>clearTimeout(timer));
}
async function refreshPlayer(){
 const tabs=await extensionAPI.tabs.query({url:G.ORIGINS.map(origin=>origin+'/*')});
 let detail='';
 for(const tab of tabs.sort((a,b)=>Number(b.active)-Number(a.active)||(b.lastAccessed||0)-(a.lastAccessed||0))){
  const startedAt=Date.now(),requestId=crypto.randomUUID();
  const read=()=>syncTimeout(extensionAPI.tabs.sendMessage(tab.id,{type:'megadesk-read-progress',requestId},{frameId:0}));
  const fresh=result=>result?.raidReader===G.RAID_VERSION&&result.weatherReader===true&&result.undergroundReader===G.UNDERGROUND_VERSION&&
   result.resourceReader===G.RESOURCE_LOOP_VERSION&&result.requestId===requestId&&Number.isFinite(result.capturedAt)&&result.capturedAt>=startedAt;
  try{
   let result;
   try{result=await read();}catch{ /* Restore the reader below without reloading the game. */ }
   if(!fresh(result)){
    await syncTimeout(extensionAPI.scripting.executeScript({target:{tabId:tab.id,frameIds:[0]},world:'ISOLATED',files:['reference.js','game-model.js','game-sync.js']}));
    result=await read();
   }
   if(fresh(result)&&result.ok)return {ok:true,capturedAt:result.capturedAt};
   detail=fresh(result)?result.message||'Không đọc được save hiện tại.':'Không nhận được bản đọc mới từ game.';
  }catch(e){detail=e.message;}
 }
 return {ok:false,message:tabs.length?'Chưa lấy được tiến độ mới. Đang hiển thị bản lưu trước đó. '+detail:'Mở PokeCatch để đồng bộ tiến độ. Đang hiển thị bản lưu trước đó nếu có.'};
}

let legendCalendar;
function loadLegendCalendar(now=Date.now()){
 const day=G.parisDay(now);
 if(legendCalendar?.day===day&&now<legendCalendar.retryAt)return legendCalendar.result;
 const result=G.fetchLegendCalendar(now).catch(()=>null);
 legendCalendar={day,retryAt:now+60000,result};
 return result;
}

let checking=false;
async function checkAlerts(){
 if(checking)return;checking=true;
 try{
  const prefs=await preferences();if(!prefs.settings.alerts)return;
  const r=await extensionAPI.storage.local.get([K.model,K.player,K.sent,K.status,K.link]);const now=Date.now(),model=r[K.model],p=r[K.player],st=r[K.status]||{},sent=r[K.sent]||{};
  // Never use yesterday's config as though it were confirmed for a changed build.
  const currentModel=(st.build&&model?.build!==st.build)?null:model;
  const lead=Math.max(0,Math.min(60,Number(prefs.settings.lead)||0))*60000;
  const defs=G.raids(currentModel),all=[...G.makeRaidEvents(currentModel,now,3,p),...(prefs.manual||[])];
  if(prefs.settings.legendAlerts){
   const [window]=G.legendWeeks(now,1);
   if(window.start<=now+lead&&window.start>now-90000){
    const calendar=await loadLegendCalendar(now);
    const [raid]=G.legendWeeks(now,1,calendar);
    for(const boss of raid.bosses)all.push({...boss,start:raid.start,end:raid.end,
     id:'legend:'+boss.megaId+':'+raid.start,category:'legendary'});
   }
  }
  const due=all.filter(e=>{
   if(!e.id||sent[e.id]||!Number.isFinite(e.start)||e.start>now+lead||e.start<=now-90000||e.end<=now)return false;
   const name=C.keyOf(e.name),fav=!!(prefs.favorites?.[name]||prefs.favorites?.[e.key]);if(prefs.settings.favoritesOnly&&!fav)return false;
   const d=defs.find(a=>a.key===e.key),owned=d?G.stoneOwnership(p,d):{};
   if(prefs.settings.skipOwned&&(d?.shinyOnly?owned.shiny:owned.normal&&owned.shiny))return false;
   return true;
  });
  for(const id of Object.keys(sent))if(sent[id]<now-9*G.DAY)delete sent[id];
  if(due.length){
   const mins=Math.max(0,Math.ceil((due[0].start-now)/60000));
   await MegaI18n.load();
   const language=prefs.settings.language;
   const translate=(key,...values)=>MegaI18n.message(language,key,...values);
   const legendaryNames=due.filter(event=>event.category==='legendary').map(event=>event.name);
    const names=due.filter(event=>event.category!=='legendary').map(event=>event.name);
    if(legendaryNames.length)names.unshift(legendaryNames.join(' · '));
    await extensionAPI.notifications.create('md2-'+now,{type:'basic',iconUrl:'icons/poke-catch-master-128.png',title:mins?translate('mega_raid_in_1_min',mins):translate('mega_raid_is_open'),message:names.slice(0,4).join(' · '),contextMessage:translate('poke_catch_master_mega_raid_schedule'),priority:1});
   for(const e of due)sent[e.id]=now;await extensionAPI.storage.local.set({[K.sent]:sent});
  }
 }catch(e){console.warn('Poke catch master alert:',e.message);}finally{checking=false;}
}
let restoringGame;
function restoreGameConnection(){
 if(restoringGame)return restoringGame;
 restoringGame=(async()=>{
  try{await refreshPlayer();}catch(error){console.warn('Poke catch master sync:',error.message);}
  return refreshModel(false);
 })().finally(()=>{restoringGame=null;});
 return restoringGame;
}
extensionAPI.runtime.onInstalled.addListener(()=>{void preferences();void ensureAlarms();return restoreGameConnection();});
extensionAPI.runtime.onStartup.addListener(()=>{void ensureAlarms();return restoreGameConnection().then(checkAlerts);});
extensionAPI.alarms.onAlarm.addListener(a=>{if(a.name==='md2-tick')void checkAlerts();else if(a.name==='md2-refresh')void refreshModel(false);});
extensionAPI.storage.onChanged.addListener((x,area)=>{if(area==='local'&&x[K.prefs]){void ensureAlarms();void checkAlerts();}});
extensionAPI.notifications.onClicked.addListener(id=>{if(id.startsWith('md2-'))extensionAPI.tabs.create({url:extensionAPI.runtime.getURL('dashboard.html')});});
extensionAPI.runtime.onMessage.addListener((m,sender,reply)=>{
 if(m?.type==='megadesk-game-observation'){observe(m,sender).then(reply,e=>reply({ok:false,error:e.message}));return true;}
 if(m?.type==='megadesk-legend-calendar'){loadLegendCalendar().then(reply);return true;}
 if(m?.type==='megadesk-restore-raid-sync'){
  if(sender.url?.split(/[?#]/,1)[0]!==extensionAPI.runtime.getURL('dashboard.html'))return false;
  restoreGameConnection().then(()=>reply({ok:true}),()=>reply({ok:false}));
  return true;
 }
 if(m?.type==='megadesk-refresh'){
  (async()=>{
   const progress=await refreshPlayer();
   try{return {...await refreshModel(true),progress};}
   catch(e){return {state:'error',error:e.message,progress};}
  })().then(reply,e=>reply({state:'error',error:e.message}));
  return true;
 }
 if(m?.type==='megadesk-test-notification'){
  (async()=>{
   const [prefs]=await Promise.all([preferences(),MegaI18n.load()]);
   const language=prefs.settings.language;
   await extensionAPI.notifications.create('md2-test',{type:'basic',iconUrl:'icons/poke-catch-master-128.png',
    title:MegaI18n.message(language,'poke_catch_master_test'),message:MegaI18n.message(language,'extension_notifications_are_working')});
  })().then(()=>reply({ok:true}),e=>reply({ok:false,error:e.message}));return true;
 }
});
