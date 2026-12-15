const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
test('database rejects same boss and unordered normal/Shiny lineup across authors and metadata',async()=>{
 const db=new PGlite(),users=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
 try{
  await db.exec("create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to public;grant execute on function auth.uid() to public;");
  for(const file of fs.readdirSync(path.join(__dirname,'../supabase/migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',file),'utf8').replace(/^\uFEFF/,''));
  for(const user of users)await db.query('insert into auth.users values($1)',[user]);
  const team=[{id:25,name:'Pikachu',shiny:false,build:'',slot:1},{id:94,name:'Gengar',shiny:false,build:'',slot:6}];
  const save=async(index,members,stage='capture:150',title='Different title')=>{
   await db.exec('begin;set local role authenticated');
   try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[users[index]]);
    const r=await db.query("select community_save($1,$2,'','','build','Different notes',$3::jsonb) id",[stage,title,JSON.stringify(members)]);
    await db.exec('commit');return r.rows[0].id;
   }catch(error){await db.exec('rollback');throw error;}
  };
  const id=await save(0,team);
  await assert.rejects(save(0,team),/đã tồn tại/);
  await assert.rejects(save(1,team.toReversed().map((m,i)=>({...m,slot:i+1,name:'Renamed',build:'Different build'}))),/đã tồn tại/);
  await save(1,team,'capture:384');
  await save(1,team.map((m,i)=>i?m:{...m,shiny:true}));
  await save(1,team.slice(0,1));
  await db.query("update community_private.posts set notes='Updated',status='hidden' where id=$1",[id]);
  await assert.rejects(save(1,team),/đã tồn tại/);
  await db.query('delete from community_private.posts where id=$1',[id]);
  await save(0,team);
  assert.equal((await db.query("select count(*)::int n from pg_indexes where indexname='community_posts_stage_team_unique'")).rows[0].n,1);
 }finally{await db.close();}
});
