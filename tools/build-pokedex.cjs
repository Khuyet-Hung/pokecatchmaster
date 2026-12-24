// Minimal public species/form metadata for the community icon picker.
const fs=require('node:fs'),path=require('node:path'),G=require('../extension/game-model.js');
const {literalAt}=require('./community-catalog.cjs');
async function main(){
 const get=async url=>{const response=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!response.ok)throw Error('HTTP '+response.status);return response.text();};
 const boot=G.findBootAssets(await get('https://pokecatch-online.app/boot.js'));
 if(!G.allowedAsset(boot.app,'app')||!G.allowedAsset(boot.lang,'lang'))throw Error('Bundle không hợp lệ.');
 const [source,language]=await Promise.all([get(boot.app),get(boot.lang)]),model=G.parsePublicBundle(source,language,boot.app);
 const baseMatch=source.match(/\bPOKEDEX\s*=\s*\[/),formsMatch=source.match(/\[\{base:3,slug:/);
 const bases=literalAt(source,baseMatch?baseMatch.index+baseMatch[0].lastIndexOf('['):-1);
 const forms=literalAt(source,formsMatch?.index??-1).filter(Boolean);
 const byId=new Map(),known=new Map([...G.R.stones,...G.R.legendary].map(mon=>[mon.megaId,mon.name]));
 const captures=require('./community-reference.js').captures;
 const statsOf=value=>Object.fromEntries(['hp','atk','def','spa','spd','spe'].filter(key=>Number.isFinite(value?.[key])).map(key=>[key,value[key]]));
 for(const mon of bases){
  if(!Number.isInteger(mon?.id)||!model.names[mon.id])continue;
  byId.set(mon.id,{id:mon.id,baseId:mon.id,name:model.names[mon.id],types:mon.types||[],stats:statsOf(mon.stats),mega:false,legendary:!!(mon.legendary||mon.mythical)});
 }
 for(const form of forms){
  const base=byId.get(form.base);if(!base||!Number.isInteger(form.id))continue;
  const capture=captures.find(mon=>mon.pokemon_id===form.id),mega=known.has(form.id)||/mega|primo|primal/i.test(form.slug||'');
  const name=known.get(form.id)||capture?.name||base.name+' ('+(form.form||form.slug)+')';
  byId.set(form.id,{...base,id:form.id,baseId:base.id,name,types:form.types||base.types,stats:form.stats?statsOf(form.stats):base.stats,statsSource:form.stats?'form':'base',mega});
 }
 for(const capture of captures)if(!byId.has(capture.pokemon_id)){
  const base=byId.get(Math.floor(capture.pokemon_id/100));if(base)byId.set(capture.pokemon_id,{...base,id:capture.pokemon_id,baseId:base.id,name:capture.name,statsSource:'base'});
 }
 if(bases.length<700||![70031,71501,73841].every(id=>byId.has(id)))throw Error('Pokédex thiếu dữ liệu hoặc dạng Mega.');
 const pokemon=[...byId.values()].sort((a,b)=>a.baseId-b.baseId||a.id-b.id);
 fs.writeFileSync(path.join(__dirname,'../extension/pokedex-reference.js'),'// Minimal public Pokédex metadata from build '+model.build+'. No game code or save data.\n'+
  '(function(root){root.MegaPokedexReference='+JSON.stringify({build:model.build,pokemon})+';if(typeof module!=="undefined")module.exports=root.MegaPokedexReference;})(globalThis);\n');
 console.log(JSON.stringify({pokemon:pokemon.length,mega:pokemon.filter(mon=>mon.mega).length,build:model.build}));
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
