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
  const playerId='63f8a139-242c-4fd3-97be-8441dc8d0b11',postId='c9502bdb-7141-4d15-ab61-f322dd2c6dcb';
  await db.query('insert into auth.users(id) values ($1)',[playerId]);
  await db.query(`insert into community_private.posts(id,author_id,stage_id,title,game_version,team)
   select $1,$2,stage_id,title,game_version,'[{"id":25,"name":"Pikachu","shiny":false,"build":""}]'::jsonb
   from community_private.posts where id=$3`,[postId,playerId,data.records[0].id]);
  const cleanup=fs.readFileSync(path.join(__dirname,'../supabase/fixtures/remove-generated-teams.sql'),'utf8');
  assert.equal(Number((await db.query(cleanup)).rows[0].removed_fixture_posts),152);
  assert.deepEqual((await db.query('select id from community_private.posts')).rows,[{id:postId}]);
  assert.equal(Number((await db.query(cleanup)).rows[0].removed_fixture_posts),0);
 }finally{await db.close();}
});
