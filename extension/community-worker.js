var extensionAPI=globalThis.browser||globalThis.chrome;
// Imported by the extension service worker; no game save is sent to Supabase.
const communityClient=MegaCommunity.createClient({config:MegaCommunityConfig,storage:extensionAPI.storage.local});
// Keep authentication material out of game content scripts where supported.
if(extensionAPI.storage.local.setAccessLevel)void extensionAPI.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
extensionAPI.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message?.type!=='megadesk-community')return;
 if(sender.id!==extensionAPI.runtime.id||String(sender.url||'').split('#')[0]!==extensionAPI.runtime.getURL('dashboard.html')){
  reply({ok:false,error:'Chỉ dashboard được phép truy cập cộng đồng.'});return;
 }
 const actions={
  status:()=>({configured:communityClient.configured(),apiVersion:2,project:MegaCommunityConfig.url}),
  catalog:()=>communityClient.catalog(),list:()=>communityClient.list(message.args),
  save:()=>communityClient.save(message.args),updateNotes:()=>communityClient.updateNotes(message.id,message.notes),remove:()=>communityClient.remove(message.id),
  rate:()=>communityClient.rate(message.id,message.stars),report:()=>communityClient.report(message.id,message.reason)
 };
 if(!Object.hasOwn(actions,message.action)){reply({ok:false,error:'Thao tác không hợp lệ.'});return;}
 Promise.resolve().then(actions[message.action]).then(data=>reply({ok:true,data}),error=>reply({ok:false,error:error.message,...(error.code?{code:error.code}:{})}));
 return true;
});
