const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function fixture(target='chrome'){
 let listener;const calls=[],access=[];
 const client={configured:()=>true,catalog:async()=>['stage'],list:async args=>{calls.push(args);return {items:[]};},updateNotes:async(id,notes)=>{calls.push({id,notes});}};
 const origin=target==='firefox'?'moz-extension://extension-id/':'chrome-extension://extension-id/';
 const runtime={id:'extension-id',getURL:file=>origin+file,onMessage:{addListener:fn=>{listener=fn;}}};
 const local=target==='firefox'?{}:{setAccessLevel:async value=>{access.push(value);}};
 const api={runtime,storage:{local}};
 const context={MegaCommunity:{createClient:()=>client},MegaCommunityConfig:{},...(target==='firefox'?{browser:api,chrome:{}}:{chrome:api}),console};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/community-worker.js'),'utf8'),context);
 const send=(sender,message)=>new Promise(resolve=>listener({type:'megadesk-community',...message},sender,resolve));
 return {send,calls,access};
}
test('community worker only accepts its own dashboard, including its hash route',async()=>{
 const {send,calls,access}=fixture();
 for(const sender of [
  {id:'extension-id',url:'https://pokecatch-online.app/'},
  {id:'another-extension',url:'chrome-extension://extension-id/dashboard.html'},
  {id:'extension-id',url:'chrome-extension://extension-id/popup.html'}
 ])assert.equal((await send(sender,{action:'list'})).ok,false);
 assert.equal(calls.length,0);assert.equal(access[0].accessLevel,'TRUSTED_CONTEXTS');
 const result=await send({id:'extension-id',url:'chrome-extension://extension-id/dashboard.html#community'},{action:'list',args:{p_stage:'chapter:1'}});
 assert.equal(result.ok,true);assert.equal(calls[0].p_stage,'chapter:1');
 const status=await send({id:'extension-id',url:'chrome-extension://extension-id/dashboard.html'},{action:'status'});
 assert.equal(status.data.apiVersion,2);
 const updated=await send({id:'extension-id',url:'chrome-extension://extension-id/dashboard.html'},{action:'updateNotes',id:'post',notes:'Notes'});
 assert.equal(updated.ok,true);assert.deepEqual(calls.at(-1),{id:'post',notes:'Notes'});
 assert.equal((await send({id:'extension-id',url:'chrome-extension://extension-id/dashboard.html'},{action:'toString'})).ok,false);
});

test('Firefox community keeps dashboard-only access without Chrome setAccessLevel',async()=>{
 const {send,calls}=fixture('firefox');
 assert.equal((await send({id:'extension-id',url:'https://pokecatch-online.app/'},{action:'list'})).ok,false);
 assert.equal((await send({id:'extension-id',url:'moz-extension://extension-id/dashboard.html#community'},{action:'list',args:{p_stage:'capture:150'}})).ok,true);
 assert.equal(calls[0].p_stage,'capture:150');
});
