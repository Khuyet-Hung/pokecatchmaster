const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const data=require('../supabase/fixtures/community-starter.json');
const stages=require('../tools/community-reference.js').captures;
const dex=new Map(require('../extension/pokedex-reference.js').pokemon.map(mon=>[mon.id,mon]));
test('starter content covers every boss with legal six-member teams and no fake ratings',async()=>{
 assert.equal(data.records.length,stages.length*2);
 assert.equal(new Set(data.records.map(r=>r.title)).size,data.records.length);
 for(const stage of stages){
  const records=data.records.filter(r=>r.stage===stage.id);assert.equal(records.length,2);
  for(const record of records){
   assert.equal(record.team.length,6);
   assert.equal(new Set(record.team.map(x=>dex.get(x.id).baseId)).size,6);
   assert.equal(record.team.filter(x=>dex.get(x.id).legendary).length,record.variant==='ordinary'?0:1);
   assert.equal(record.team.filter(x=>dex.get(x.id).mega).length,record.variant==='ordinary'?0:1);
   assert.ok(record.team.every((x,index)=>x.slot===index+1&&x.shiny===false&&dex.get(x.id).baseId!==dex.get(stage.pokemon_id).baseId));
   assert.ok(record.analysis.every(x=>x.key&&x.power>0&&x.expected>0));
   assert.ok(record.notes.includes('chưa có kết quả thực chiến'));
   assert.ok(record.title.length<=120);assert.ok(record.notes.length<=4000);
  }
 }
 const db=new PGlite();
 try{
  await db.exec("create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;");
  for(const file of fs.readdirSync(path.join(__dirname,'../supabase/migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',file),'utf8').replace(/^\uFEFF/,''));
  await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/fixtures/community-demo.sql'),'utf8'));
  assert.ok((await db.query('select count(*)::int n from community_private.ratings')).rows[0].n>0);
  const sql=fs.readFileSync(path.join(__dirname,'../supabase/fixtures/replace-community-starter.sql'),'utf8');
  await db.exec(sql);await db.exec(sql);
  assert.equal((await db.query('select count(*)::int n from community_private.posts')).rows[0].n,152);
  assert.equal((await db.query('select count(*)::int n from community_private.ratings')).rows[0].n,0);
  assert.equal((await db.query('select count(*)::int n from community_private.reports')).rows[0].n,0);
  assert.equal((await db.query("select count(*)::int n from community_private.posts where title like '[Mẫu] %'")).rows[0].n,0);
  const counts=(await db.query('select stage_id,count(*)::int n from community_private.posts group by stage_id')).rows;
  assert.equal(counts.length,76);assert.ok(counts.every(row=>row.n===2));
 }finally{await db.close();}
});
