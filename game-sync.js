/* Read-only player summaries; never exports the raw save or account fields. */
(function(){
'use strict';
const extensionAPI=globalThis.browser||globalThis.chrome;
const G=MegaGame;
if(!G.ORIGINS.includes(location.origin))return;
// Reinstall safely after an extension update or a lost message listener.
globalThis.MegaGameSync?.dispose();
let pendingReport,disposed=false;
async function sendReport(requestId){
 const capturedAt=Date.now();
 try{
  const scripts=[...document.scripts].map(s=>s.src);
  const app=scripts.find(s=>G.allowedAsset(s,'app'))||'';
  const lang=scripts.find(s=>G.allowedAsset(s,'lang'))||'';
  let player;try{player=G.parsePlayer(localStorage.getItem('gachamon-save-v1'));}catch{player={ok:false,status:'Không có quyền đọc save trên tab này.'};}
  if(disposed)return {ok:false,requestId,capturedAt};
  player.capturedAt=capturedAt;
  const result=await extensionAPI.runtime.sendMessage({type:'megadesk-game-observation',app,lang,player,capturedAt});
  return {ok:player.ok&&result?.ok===true,requestId,capturedAt,message:player.ok?result?.message:player.status};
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
extensionAPI.runtime.onMessage.addListener(onMessage);
const timer=setInterval(()=>void report(),30000);
document.addEventListener('visibilitychange',onVisible);
window.addEventListener('pageshow',onPage);
globalThis.MegaGameSync={dispose(){
 disposed=true;
 clearInterval(timer);
 extensionAPI.runtime.onMessage.removeListener(onMessage);
 document.removeEventListener('visibilitychange',onVisible);
 window.removeEventListener('pageshow',onPage);
}};
void report();
})();
