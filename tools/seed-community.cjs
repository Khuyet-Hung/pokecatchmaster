// Refresh the bundled capture-boss catalogue from public data, or emit its SQL seed.
// node tools/seed-community.cjs --live --reference
// node tools/seed-community.cjs > supabase/migrations/202612150004_capture_catalog.sql
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const G=require('../extension/game-model.js'),{buildCaptureCatalog}=require('./community-catalog.cjs');
const quote=value=>"'"+String(value??'').replace(/'/g,"''")+"'";
async function main(){
 let reference;
 if(process.argv.includes('--live')){
  const get=async url=>{const response=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!response.ok)throw Error('HTTP '+response.status);return response.text();};
  const boot=G.findBootAssets(await get('https://pokecatch-online.app/boot.js'));
  if(!G.allowedAsset(boot.app,'app')||!G.allowedAsset(boot.lang,'lang'))throw Error('Không tìm thấy bundle game hợp lệ.');
  const [app,lang]=await Promise.all([get(boot.app),get(boot.lang)]),model=G.parsePublicBundle(app,lang,boot.app);
  reference={build:model.build,captures:buildCaptureCatalog(app,lang,model)};
 }else{
  const context={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'community-reference.js'),'utf8'),context);reference=context.MegaCommunityReference;
 }
 if(process.argv.includes('--reference')){
  if(!process.argv.includes('--live'))throw Error('Cần --live để cập nhật dữ liệu tham khảo.');
  fs.writeFileSync(path.join(__dirname,'community-reference.js'),'// Minimal capture-boss reference from public game build '+reference.build+'. No game code is executed.\n'+
   '(function(root){root.MegaCommunityReference='+JSON.stringify(reference,null,2)+';if(typeof module!=="undefined")module.exports=root.MegaCommunityReference;})(globalThis);\n');
  console.log('Updated '+reference.captures.length+' capture bosses.');return;
 }
 console.log('-- Capture bosses from public game build '+reference.build+'.');
 console.log('begin;');
 // Archive removed categories without deleting community posts.
 console.log("update public.community_stages set active=false where kind in ('chapter','raid') or encounter_type='raid';");
 console.log('insert into public.community_stages(id,name,kind,region,search_text,pokemon_id,location,encounter_type,active) values');
 console.log(reference.captures.map(stage=>' ('+[stage.id,stage.name,stage.kind,stage.region,stage.search_text].map(quote).concat(stage.pokemon_id,quote(stage.location),quote(stage.encounter_type),'true').join(',')+')').join(',\n'));
 console.log('on conflict(id) do update set name=excluded.name,kind=excluded.kind,region=excluded.region,search_text=excluded.search_text,pokemon_id=excluded.pokemon_id,location=excluded.location,encounter_type=excluded.encounter_type,active=true;');
 console.log('commit;');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
