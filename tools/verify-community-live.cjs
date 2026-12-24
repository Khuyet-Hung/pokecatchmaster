// Explicit opt-in only: creates two temporary anonymous identities and one test post.
// Deletes the test post in finally; writes only test user IDs (never tokens) to a local receipt.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createClient}=require('../extension/community.js');
if(process.env.PCM_VERIFY_COMMUNITY_LIVE!=='1')throw Error('Set PCM_VERIFY_COMMUNITY_LIVE=1 to run against the configured project.');
const context={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/supabase-config.js'),'utf8'),context);
const config=context.MegaCommunityConfig;
const receipt={project:config.url,startedAt:new Date().toISOString(),users:[],post:null,checks:[],postRemoved:false};
const receiptPath=process.env.PCM_LIVE_RECEIPT||path.join(__dirname,'..','test-results','pcm-community-live-verification.json');
function persist(){
 fs.mkdirSync(path.dirname(receiptPath),{recursive:true});
 fs.writeFileSync(receiptPath,JSON.stringify(receipt,null,2));
}
function client(){
 const values={};
 return createClient({config,storage:{get:async key=>({[key]:values[key]}),set:async data=>Object.assign(values,data)},fetch:async(url,options)=>{
  const response=await fetch(url,options);
  if(url.endsWith('/auth/v1/signup')&&response.ok){const result=await response.clone().json();assert.equal(result.user.is_anonymous,true);receipt.users.push(result.user.id);persist();}
  return response;
 }});
}
async function main(){
 const owner=client(),viewer=client(),guest=client();let id;
 try{
  const catalog=await guest.catalog();assert.ok(catalog.length>=60);assert.ok(catalog.every(stage=>stage.kind==='legendary'&&stage.encounter_type!=='raid'&&stage.pokemon_id>0));
  for(const id of [150,384,493])assert.ok(catalog.some(stage=>stage.pokemon_id===id));
  receipt.stageCount=catalog.length;receipt.checks.push('public capture-boss catalogue');
  const args={p_stage:'capture:150',p_title:'PCM verification '+Date.now(),p_nickname:'',p_difficulty:'',p_version:'integration-test',p_notes:'Initial notes',p_team:[{id:25,name:'Pikachu',build:'',shiny:false,slot:1},{id:25,name:'Pikachu',build:'',shiny:true,slot:2}]};
  id=await owner.save(args);receipt.post=id;persist();receipt.checks.push('anonymous signup and publish');
  const list=identity=>identity.list({p_stage:'capture:150',p_sort:'newest',p_page:0,p_difficulty:''});
  let result=await list(owner);assert.equal(result.items.find(post=>post.id===id).is_owner,true);
  let created=result.items.find(post=>post.id===id);
  assert.deepEqual(created.team.map(mon=>mon.shiny),[false,true]);assert.equal(created.notes,'Initial notes');
  await assert.rejects(owner.save({...args,p_team:args.p_team.map(mon=>({...mon,shiny:false}))}),/chỉ được thêm một lần/);
  await assert.rejects(owner.save({...args,p_team:args.p_team.map(mon=>({...mon,shiny:true}))}),/chỉ được thêm một lần/);
  receipt.checks.push('normal and Shiny pair retained; duplicate variants rejected');
  await assert.rejects(viewer.updateNotes(id,'Not allowed'),/không có quyền/);
  await assert.rejects(owner.updateNotes(id,'x'.repeat(4001)),/4000/);
  await owner.updateNotes(id,'Updated notes');
  created=(await list(owner)).items.find(post=>post.id===id);
  assert.equal(created.notes,'Updated notes');assert.deepEqual(created.team,args.p_team);assert.equal(created.title,args.p_title);assert.equal(created.game_version,args.p_version);
  await owner.updateNotes(id,'');assert.equal((await list(owner)).items.find(post=>post.id===id).notes,'');
  receipt.checks.push('owner notes update and clear; ownership and length enforced; team unchanged');
  await assert.rejects(owner.rate(id,5),/bài của mình/);receipt.checks.push('self rating blocked');
  await viewer.rate(id,5);await viewer.rate(id,4);
  result=await list(viewer);let post=result.items.find(post=>post.id===id);
  assert.equal(Number(post.rating_count),1);assert.equal(Number(post.rating_average),4);assert.equal(post.my_rating,4);assert.ok(!('author_id' in post));
  receipt.checks.push('one mutable star rating and private IDs');
  await assert.rejects(viewer.save({...args,p_id:id}),/đã đăng không thể sửa/);
  await assert.rejects(viewer.remove(id),/không có quyền xóa/);receipt.checks.push('cross identity edit and delete blocked');
  await viewer.report(id,'incorrect');await viewer.report(id,'spam');
  assert.equal((await list(viewer)).items.find(post=>post.id===id).reported,true);receipt.checks.push('report');
  await viewer.rate(id,null);post=(await list(viewer)).items.find(post=>post.id===id);assert.equal(Number(post.rating_count),0);assert.equal(post.my_rating,null);receipt.checks.push('remove rating');
  await assert.rejects(owner.save({...args,p_id:id}),/đã đăng không thể sửa/);receipt.checks.push('owner edit blocked');
  receipt.passed=true;
 }finally{
  if(id){await owner.remove(id);receipt.postRemoved=true;assert.ok(!(await guest.list({p_stage:'capture:150',p_sort:'newest',p_page:0,p_difficulty:''})).items.some(post=>post.id===id));receipt.checks.push('owner delete and public cleanup');}
  receipt.finishedAt=new Date().toISOString();persist();
 }
 console.log(JSON.stringify({passed:receipt.passed,stageCount:receipt.stageCount,checks:receipt.checks,testPostRemoved:receipt.postRemoved,receipt:receiptPath}));
}
main().catch(error=>{persist();console.error(error.message);process.exitCode=1;});
