/* Automatically reads a small local summary while PokeCatch is open.
   Never clicks buttons, writes localStorage, reads auth keys, or transmits to an external host. */
(function(){
'use strict';
const G=MegaGame;
if(!G.ORIGINS.includes(location.origin))return;
let pendingReport;
async function sendReport(){
 try{
  const scripts=[...document.scripts].map(s=>s.src);
  const app=scripts.find(s=>G.allowedAsset(s,'app'))||'';
  const lang=scripts.find(s=>G.allowedAsset(s,'lang'))||'';
  let player;try{player=G.parsePlayer(localStorage.getItem('gachamon-save-v1'));}catch{player={ok:false,status:'Không có quyền đọc save trên tab này.'};}
  const result=await chrome.runtime.sendMessage({type:'megadesk-game-observation',app,lang,player,capturedAt:Date.now()});
  return {ok:player.ok&&result?.ok===true};
 }catch{return {ok:false};}
}
function report(){
 if(!pendingReport)pendingReport=sendReport().finally(()=>{pendingReport=null;});
 return pendingReport;
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message?.type!=='megadesk-read-progress'||sender.id!==chrome.runtime.id)return;
 report().then(reply);
 return true;
});
void report();
setInterval(report,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void report();});
window.addEventListener('pageshow',report);
})();
