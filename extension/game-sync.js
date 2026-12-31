/* Read-only player summaries; never exports the raw save or account fields. */
(function(){
'use strict';
const extensionAPI=globalThis.browser||globalThis.chrome;
const G=MegaGame;
if(!G.ORIGINS.includes(location.origin))return;
// Reinstall safely after an extension update or a lost message listener.
globalThis.MegaGameSync?.dispose();
let pendingReport,disposed=false;
const weatherSnapshots=new WeakMap();
// The game replaced weather emoji with a pixel sprite indexed by this palette.
const skyIcons=Array.from('🌅☀🌙🌧⛈❄🌨🌪🔆🌫🌋🍃🌬🔮🌸🍂🌊🪨🏠📅🌕🌑🌗🌒');
function readCatchWeather(chapter,now){
 const panel=document.querySelector('#zone-panel .zone-box');
 const place=panel?.querySelector('.zone-head .muted')?.textContent.trim().slice(0,150);
 const weather=panel?.querySelector('.zone-weather');
 const spriteIndex=weather?.querySelector('.sky-ic')?.style.getPropertyValue('--n').trim();
 const pixelIcon=/^\d+$/.test(spriteIndex||'')?skyIcons[Number(spriteIndex)]:null;
 const icon=pixelIcon||weather?.textContent.trim().split(/\s+/,1)[0]?.slice(0,16)||null;
 const zone=place&&Number.isInteger(chapter)&&panel.querySelector('.zone-scroll .zone-grid')
  ?{chapter,place,icon,clear:!weather}:null;
 const dialog=document.querySelector('.fc-modal');
 if(!dialog)return {zone,chapter:null};
 // The game renders the current column for the hour when the dialog opens.
 if(!weatherSnapshots.has(dialog))weatherSnapshots.set(dialog,{until:(Math.floor(now/G.HOUR)+1)*G.HOUR,chapter:null});
 const snapshot=weatherSnapshots.get(dialog);
 if(now>=snapshot.until)return {zone,chapter:null};
 const hour=dialog.querySelector('.fc-ruler .now')?.textContent.match(/\d{1,2}/)?.[0];
 const title=dialog.querySelector('.dc-head h2')?.textContent.split(' · ').at(-1)?.trim().slice(0,150);
 if(title&&hour!=null&&Number(hour)===new Date(now).getHours()){
  const routes=[];
  for(const row of [...dialog.querySelectorAll('.fc-place')].slice(0,40)){
   const cell=row.querySelector('.fc-cell.now');
   const place=row.querySelector('.fc-place-h')?.textContent.trim().slice(0,150);
   if(!cell||!place)continue;
   const weather=[...cell.classList].find(cls=>/^wx-[a-z][a-z0-9_-]*$/.test(cls))?.slice(3)||'clear';
   routes.push({place,weather});
  }
  snapshot.chapter=routes.length?{title,routes,until:snapshot.until}:null;
 }
 return {zone,chapter:snapshot.chapter};
}
async function sendReport(requestId){
 const capturedAt=Date.now();
 try{
  const scripts=[...document.scripts].map(s=>s.src);
  const app=scripts.find(s=>G.allowedAsset(s,'app'))||'';
  const lang=scripts.find(s=>G.allowedAsset(s,'lang'))||'';
  let player;try{
   const raw=localStorage.getItem('gachamon-save-v1');
   let friendCache;
   try{
    const owner=JSON.parse(localStorage.getItem('pokecatch-cloud-user'))?.user;
    if(owner)friendCache={owner,raw:localStorage.getItem('pokecatch-cloud-friends')};
   }catch{}
   player=G.parsePlayer(raw,capturedAt,friendCache);
  }catch{player={ok:false,status:'Không có quyền đọc save trên tab này.'};}
  if(disposed)return {ok:false,requestId,capturedAt};
  player.capturedAt=capturedAt;
  if(player.ok)player.catchWeather=readCatchWeather(player.chapter,capturedAt);
  const result=await extensionAPI.runtime.sendMessage({type:'megadesk-game-observation',app,lang,player,capturedAt});
  return {ok:player.ok&&result?.ok===true,requestId,capturedAt,raidReader:G.RAID_VERSION,weatherReader:true,undergroundReader:G.UNDERGROUND_VERSION,
   resourceReader:G.RESOURCE_LOOP_VERSION,message:player.ok?result?.message:player.status};
 }catch{return {ok:false,requestId,capturedAt,message:'Mất kết nối với tiện ích.'};}
}
function report(fresh=false,requestId){
 // Serialize manual reads, including clicks from different extension windows.
 if(!fresh&&pendingReport)return pendingReport;
 const previous=pendingReport;
 const task=(async()=>{
  if(previous)await previous;
  if(disposed)return {ok:false,requestId};
  return sendReport(requestId);
 })();
 pendingReport=task;
 void task.finally(()=>{if(pendingReport===task)pendingReport=null;});
 return task;
}
function onMessage(message,sender,reply){
 if(message?.type!=='megadesk-read-progress'||sender.id!==extensionAPI.runtime.id)return;
 report(true,message.requestId).then(reply);
 return true;
}
const onVisible=()=>{if(!document.hidden)void report();};
const onPage=()=>void report();
let weatherDialog=document.querySelector('.fc-modal');
const weatherObserver=new MutationObserver(()=>{
 const current=document.querySelector('.fc-modal');
 if(current===weatherDialog)return;
 weatherDialog=current;
 void report();
});
weatherObserver.observe(document.documentElement,{childList:true,subtree:true});
extensionAPI.runtime.onMessage.addListener(onMessage);
const timer=setInterval(()=>void report(),30000);
document.addEventListener('visibilitychange',onVisible);
window.addEventListener('pageshow',onPage);
window.addEventListener('weather',onPage);
window.addEventListener('daytime',onPage);
globalThis.MegaGameSync={dispose(){
 disposed=true;
 clearInterval(timer);
 weatherObserver.disconnect();
 extensionAPI.runtime.onMessage.removeListener(onMessage);
 document.removeEventListener('visibilitychange',onVisible);
 window.removeEventListener('pageshow',onPage);
 window.removeEventListener('weather',onPage);
 window.removeEventListener('daytime',onPage);
}};
void report();
})();
