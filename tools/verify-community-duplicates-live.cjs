// Explicit live opt-in: two anonymous clients race to publish one temporary lineup, then clean it up.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
if(process.env.PCM_VERIFY_COMMUNITY_LIVE!=='1')throw Error('Explicit live opt-in required');
const context={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/supabase-config.js'),'utf8'),context);
const make=()=>{const data={};return require('../extension/community.js').createClient({config:context.MegaCommunityConfig,storage:{get:async key=>({[key]:data[key]}),set:async value=>Object.assign(data,value)}});};
async function main(){
 const clients=[make(),make()],created=[];
 const args={p_stage:'capture:150',p_title:'PCM duplicate verification '+Date.now(),p_nickname:'',p_difficulty:'',p_version:'verification',p_notes:'Temporary duplicate check',p_team:[{id:25,name:'Pikachu',shiny:false,build:'',slot:1},{id:94,name:'Gengar',shiny:true,build:'',slot:6}]};
 try{
  const outcomes=await Promise.allSettled(clients.map((client,i)=>client.save({...args,p_title:args.p_title+' '+i,p_notes:'Different notes '+i,p_team:i?args.p_team.toReversed().map((mon,index)=>({...mon,slot:index+1})):args.p_team})));
  outcomes.forEach((outcome,index)=>{if(outcome.status==='fulfilled')created.push({client:clients[index],id:outcome.value});});
  assert.equal(created.length,1,'only one concurrent duplicate insert succeeds');
  assert.match(outcomes.find(result=>result.status==='rejected').reason.message,/đã tồn tại/);
  await assert.rejects(clients[0].save({...args,p_title:'Renamed duplicate'}),/đã tồn tại/);
  console.log(JSON.stringify({passed:true,concurrentSuccesses:1,duplicatesRejected:true,ratingsCreated:0}));
 }finally{for(const post of created)await post.client.remove(post.id);}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
