// Read-only live verification of the starter content. Does not create users, posts or ratings.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const expected=require('../supabase/fixtures/community-starter.json'),dex=new Map(require('../extension/pokedex-reference.js').pokemon.map(x=>[x.id,x]));
const context={};vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../extension/supabase-config.js'),'utf8'),context);
const api=require('../extension/community.js').createClient({config:context.MegaCommunityConfig,storage:{get:async()=>({}),set:async()=>{}}});
async function main(){
 const catalog=await api.catalog();assert.equal(catalog.length,76);
 const found=[];
 // Small bounded concurrency so verification does not flood the API.
 for(let offset=0;offset<catalog.length;offset+=4){
  const batch=await Promise.all(catalog.slice(offset,offset+4).map(async stage=>{
   const result=await api.list({p_stage:stage.id,p_sort:'newest',p_page:0,p_difficulty:''});
   assert.equal(Number(result.total),2,stage.name);assert.equal(result.items.length,2);
   for(const post of result.items){
    const original=expected.records.find(x=>x.id===post.id);assert.ok(original,'unexpected old post');
    assert.equal(post.title,original.title);assert.equal(post.notes.replace(/\r\n/g,'\n'),original.notes);assert.deepEqual(post.team,original.team);
    assert.equal(Number(post.rating_count),0);assert.equal(Number(post.rating_average),0);
    assert.equal(post.team.length,6);
    assert.ok(post.team.filter(x=>dex.get(x.id).legendary).length<=1);assert.ok(post.team.filter(x=>dex.get(x.id).mega).length<=1);
    assert.ok(!post.title.startsWith('[Mẫu]'));
   }
   return result.items.map(x=>x.id);
  }));found.push(...batch.flat());
 }
 assert.equal(found.length,152);assert.equal(new Set(found).size,152);
 console.log(JSON.stringify({passed:true,project:context.MegaCommunityConfig.url,bosses:76,teams:152,teamsPerBoss:2,ratings:0,oldPosts:0,checked:'All titles, notes and six-member lineups match the reviewed seed'}));
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
