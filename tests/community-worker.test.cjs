const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function fixture(){
 let listener;const calls=[],access=[];
 const client={configured:()=>true,catalog:async()=>['stage'],list:async args=>{calls.push(args);return {items:[]};},updateNotes:async(id,notes)=>{calls.push({id,notes});}};
 const runtime={id:'extension-id',getURL:file=>'chrome-extension://extension-id/'+file,onMessage:{addListener:fn=>{listener=fn;}}};
 const local={setAccessLevel:async value=>{access.push(value);}};
 const context={MegaCommunity:{createClient:()=>client},MegaCommunityConfig:{},chrome:{runtime,storage:{local}},console};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../community-worker.js'),'utf8'),context);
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
