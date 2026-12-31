/* Poke catch master v2 — independent read-only data adapter and prediction functions.
   Game bundles are parsed only as bounded literals; never executed/evaluated.
   No game sprites, game engine, credentials, or complete save is stored. */
(function(root){
'use strict';
const R=root.MegaReference || (typeof require==='function'?require('./reference.js'):null);
const HOUR=3600000, DAY=24*HOUR, MAX_SOURCE=14_000_000;
const RAID_VERSION=3;
const ORIGINS=['https://pokecatch-online.app','https://pokecatch-online.netlify.app'];
const REGIONS={kanto:'Kanto',johto:'Johto',hoenn:'Hoenn',sinnoh:'Sinnoh',unova:'Unova',kalos:'Kalos'};
const WEATHER={gale:'Gale',rain:'Rain',storm:'Storm',snow:'Snow',blizzard:'Blizzard',sun:'Sun',fog:'Fog',breeze:'Breeze',clear:'Clear',day:'Ban ngày',night:'Ban đêm',any:'Mọi giờ'};
const KNOWN=[...R.stones,...R.legendary];
const byId=new Map(KNOWN.map(x=>[x.megaId,x]));
const own=(obj,k)=>obj!=null&&Object.prototype.hasOwnProperty.call(obj,k);
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const finite=(x,min=0,max=Infinity)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const str=(v,n=150)=>typeof v==='string'?v.slice(0,n):'';
const slug=v=>String(v||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const safeObject=()=>Object.create(null);

function allowedAsset(url,kind='app'){
 try{
  const u=new URL(url);if(!ORIGINS.includes(u.origin)||u.username||u.password||u.search||u.hash)return false;
  return kind==='app'?/^\/bundle\/app\.[a-z0-9]{6,32}\.js$/i.test(u.pathname):kind==='lang'?/^\/bundle\/lang-en\.[a-z0-9]{6,32}\.js$/i.test(u.pathname):u.pathname==='/boot.js';
 }catch{return false;}
}
function assetBuild(url){return allowedAsset(url,'app')?new URL(url).pathname.match(/app\.([a-z0-9]+)\.js/i)[1]:'';}
function isGameBuild(value){return typeof value==='string'&&/^[a-z0-9]{6,32}$/i.test(value);}
function formatGameVersion(value){
 return typeof value==='string'&&/^v?\d+\.\d+\.\d+$/.test(value)?'v'+value.replace(/^v/,''):'';
}
function parseGameVersion(source){
 // CONFIG.VERSION reads CHANGELOG[0].title. Read only that bounded header, never execute it.
 const header=/\bCHANGELOG\s*=\s*\[\s*\{([^{}]{0,512}?)\btitle\s*:\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/.exec(source);
 const title=header?decodeString(header[2]):'';
 return formatGameVersion(/v(\d+(?:\.\d+)+)/.exec(title||'')?.[1]);
}
async function publicText(url,kind,max=MAX_SOURCE){
 if(!allowedAsset(url,kind))throw Error('URL tài nguyên ngoài phạm vi cho phép.');
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),18000);
 try{
  const r=await fetch(url,{credentials:'omit',redirect:'error',cache:'no-cache',signal:ctl.signal});
  if(!r.ok||!allowedAsset(r.url,kind))throw Error('Không đọc được '+kind+' (HTTP '+r.status+').');
  const len=Number(r.headers.get('content-length'));if(len>max)throw Error('Tài nguyên lớn quá giới hạn.');
  if(!r.body){const t=await r.text();if(t.length>max)throw Error('Tài nguyên lớn quá giới hạn.');return t;}
  const reader=r.body.getReader(),decoder=new TextDecoder();let size=0,text='';
  while(true){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>max){await reader.cancel();throw Error('Tài nguyên lớn quá giới hạn.');}text+=decoder.decode(x.value,{stream:true});}
  return text+decoder.decode();
 }finally{clearTimeout(timer);}
}
async function loadGameBuildVersion(build,storage,model){
 if(!isGameBuild(build))return '';
 const key='megadesk_game_version:'+build;
 const data=await storage?.get([key]).catch(()=>({}));
 let version=formatGameVersion(data?.[key]?.version);
 if(version)return version;
 if(model?.build===build)version=formatGameVersion(model.gameVersion);
 for(const origin of ORIGINS){
  if(version)break;
  const source=await publicText(origin+'/bundle/app.'+build+'.js','app').catch(()=> '');
  version=parseGameVersion(source);
 }
 if(version)await storage?.set({[key]:{version}}).catch(()=>{});
 return version;
}
function findBootAssets(boot,origin='https://pokecatch-online.app'){
 if(typeof boot!=='string'||boot.length>2_000_000||!ORIGINS.includes(origin))return {};
 const result={};for(const [kind,p] of [['app',/\bapp\.[a-z0-9]{6,32}\.js\b/i],['lang',/\blang-en\.[a-z0-9]{6,32}\.js\b/i]]){
  const name=boot.match(p)?.[0];if(name){const url=origin+'/bundle/'+name;if(allowedAsset(url,kind))result[kind]=url;}
 }
 return result;
}

/* Read a balanced data literal without executing any input. */
function endOfBlock(text,start,max=MAX_SOURCE){
 const open='{[(',close='}])',stack=[];let quote='',escaped=false;
 for(let i=start;i<text.length&&i-start<max;i++){
  const c=text[i];if(quote){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c===quote)quote='';continue;}
  if(c==='"'||c==="'"||c==='`'){quote=c;continue;}
  if(open.includes(c))stack.push(c);
  else if(close.includes(c)){if(!stack.length||open.indexOf(stack.pop())!==close.indexOf(c))return -1;if(!stack.length)return i+1;}
 }
 return -1;
}
function splitTop(s,separator=',',maxParts=20000){
 const out=[];let quote='',escaped=false,start=0,depth=0;
 for(let i=0;i<s.length;i++){
  const c=s[i];if(quote){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c===quote)quote='';continue;}
  if(c==='"'||c==="'"||c==='`'){quote=c;continue;}
  if('{[('.includes(c))depth++;else if('}])'.includes(c))depth--;
  else if(c===separator&&depth===0){out.push(s.slice(start,i));start=i+1;if(out.length>=maxParts)throw Error('Dữ liệu quá lớn');}
 }
 out.push(s.slice(start));return out;
}
function decodeString(s){
 if(s[0]==='"'){try{return JSON.parse(s);}catch{}}
 // Permit quoted string escape sequences only; template interpolation is rejected.
 if(s[0]!=="'"&&s[0]!=='"')return undefined;
 if(s.at(-1)!==s[0])return undefined;
 return s.slice(1,-1).replace(/\\(u[\da-fA-F]{4}|x[\da-fA-F]{2}|[nrtbfv\\'"])/g,(_,x)=>{
   if(x[0]==='u'||x[0]==='x')return String.fromCharCode(parseInt(x.slice(1),16));
   return ({n:'\n',r:'\r',t:'\t',b:'\b',f:'\f',v:'\v'})[x]??x;
 });
}
function numberOnly(s){
 if(/^[+-]?(?:0x[\da-f]+|(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)$/i.test(s))return Number(s);
 const parts=s.split(/([*/])/).map(x=>x.trim());
 if(parts.length>1&&parts.length<9&&parts.length%2===1&&parts.every((x,i)=>i%2?/^[*/]$/.test(x):/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x))){
  let v=Number(parts[0]);for(let i=1;i<parts.length;i+=2)v=parts[i]==='*'?v*Number(parts[i+1]):v/Number(parts[i+1]);return Number.isFinite(v)?v:undefined;
 }
 return undefined;
}
function literal(value,depth=0){
 const s=String(value).trim();if(depth>24||!s||s.length>MAX_SOURCE)return undefined;
 if(s==='true'||s==='!0')return true;if(s==='false'||s==='!1')return false;if(s==='null')return null;
 if(s[0]==='"'||s[0]==="'")return decodeString(s);
 const n=numberOnly(s);if(n!==undefined)return n;
 if((s[0]==='{'||s[0]==='[')&&endOfBlock(s,0)===s.length){
  const fields=splitTop(s.slice(1,-1));
  if(s[0]==='[')return fields.filter(x=>x.trim()).map(x=>literal(x,depth+1)??null);
  const out=safeObject();for(const field of fields){
   let pair=splitTop(field,':',100);if(pair.length<2)continue;
   const keyText=pair.shift().trim();let key=keyText[0]==='"'||keyText[0]==="'"?decodeString(keyText):/^[\w$-]+$/.test(keyText)?keyText:undefined;
   if(typeof key!=='string'||key==='__proto__'||key==='prototype'||key==='constructor')continue;
   const x=literal(pair.join(':'),depth+1);if(x!==undefined)out[key]=x;
  }
  return out;
 }
 return undefined; // unknown expression/reference/function; no execution.
}
function candidates(source,pattern,bracket,limit=12){
 const output=[];let match;pattern.lastIndex=0;
 while((match=pattern.exec(source))&&output.length<limit){const at=match.index+match[0].lastIndexOf(bracket);const end=endOfBlock(source,at);if(end>at){try{const x=literal(source.slice(at,end));if(x!==undefined)output.push(x);}catch{}}
 if(!pattern.global)break;
 }return output;
}
const numericMap=x=>{const o=safeObject();if(isObj(x))for(const [k,v] of Object.entries(x))if(/^[a-z][a-z0-9_-]*$/i.test(k)&&finite(v,0,1e5))o[k]=v;return o;};
function weatherConfig(raw){
 if(!isObj(raw)||!isObj(raw.CLIMATES)||!finite(raw.CHANCE,0,1)||!finite(raw.SLOT_MS,60000,DAY))return null;
 const climates=safeObject();for(const [k,v] of Object.entries(raw.CLIMATES)){const t=numericMap(v);if(Object.keys(t).length)climates[k]=t;}
 if(!Object.keys(climates).length)return null;
 const types=safeObject();for(const [k,v] of Object.entries(raw.TYPES||{}))if(isObj(v))types[k]={daylight:v.daylight===true||v.daylight===1,icon:str(v.icon,16)};
 return {slotMs:raw.SLOT_MS,chance:raw.CHANCE,climates,regionOff:raw.REGION_OFF||{},regionWeights:raw.REGION_WEIGHTS||{},translate:raw.TRANSLATE||{},types};
}
function parseNames(lang){
 if(typeof lang!=='string'||!lang||lang.length>MAX_SOURCE)return {names:{},dictionary:{}};
 const names=safeObject(),dictionary=safeObject();
 const objects=candidates(lang,/(?:I18N_DATA\s*(?:\[\s*["']en["']\s*\]|\.en)\s*=\s*|["']?pokemon["']?\s*:\s*)\{/g,'{',10);
 for(const o of objects){
  const p=isObj(o?.pokemon)?o.pokemon:o;
  if(!isObj(p))continue;
  for(const [id,v] of Object.entries(p))if(/^\d{1,7}$/.test(id)){const n=Array.isArray(v)?v[0]:typeof v==='string'?v:v?.name;if(typeof n==='string'&&n.length<80)names[id]=n;}
 }
 for(const o of candidates(lang,/(?:I18N\s*(?:\[\s*["']en["']\s*\]|\.en)\s*=\s*|I18N\s*\|\|\s*\{\}\)\.en\s*=\s*|["']en["']\s*:\s*)\{/g,'{',10)){
  if(isObj(o))for(const [key,v] of Object.entries(o))if(typeof v==='string'&&key.length<=120&&v.length<=120)dictionary[key]=v;
 }
 return {names,dictionary};
}
const mapPath=/^assets\/bg\/scenes\/[\w-]+\.webp$/;
const trainerId=/^[\w-]+$/;
const MAP_ART_VERSION=2;
const ENCOUNTER_VERSION=3, UNDERGROUND_VERSION=9, RESOURCE_LOOP_VERSION=3;
const terrainScenes={prairie:1,forest:12,cave:15,mountain:'johto-sentier-montagne',beach:9,pier:6,lake:4,sea:10,town:40};
const legendaryScenes={
 71501:'mewtwo-mega-x-grotte-inconnue',71502:'mewtwo-mega-y-grotte-inconnue',
 73811:'latios-mega-ile-du-sud',73801:'latias-mega-ile-du-sud',
 73841:'rayquaza-mega-pilier-celeste',77191:'diancie-mega-grotte-diamants',
 73821:'kyogre-primo-grotte-origine',73831:'groudon-primo-grotte-origine'
};
function parseMapArt(source,translate){
 const scenes=safeObject(),places=safeObject(),regional=safeObject();
 const start=source.indexOf('.SCENES=');
 const bodyStart=source.indexOf('=>{',start);
 if(start<0||bodyStart<0||bodyStart-start>80)return {scenes,places,regional};
 const end=endOfBlock(source,bodyStart+2);
 if(end<0)return {scenes,places,regional};
 const body=source.slice(bodyStart,end);
 for(const hit of body.matchAll(/(?:[,\{;])(?:[\w$]+\[)?(?:"([\w-]+)"|([\w-]+))\]?\s*[:=]\{src:"(assets\/bg\/scenes\/[\w-]+\.webp)"/g)){
  scenes[hit[1]||hit[2]]=hit[3];
 }
 const sceneLists=safeObject();
 for(const hit of body.matchAll(/(?:const |[,;])([\w$]+)=(\[(?:"[\w-]+"(?:,|(?=\])))+\])/g)){
  const at=hit.index+hit[0].indexOf('[');
  sceneLists[hit[1]]=literal(body.slice(at,endOfBlock(body,at)));
 }
 const registerScenes=(ids,prefix='')=>{
  for(const id of ids||[]){
   if(typeof id!=='string'||!trainerId.test(id))continue;
   const key=prefix+id;
   if(!own(scenes,key))scenes[key]='assets/bg/scenes/'+key+'-710x400.webp';
  }
 };
 // Read the literal lists behind the game's generated filenames without running its loops.
 for(const hit of body.matchAll(/of\[\[([\w$]+),![01]\],\[([\w$]+),![01]\]\]\)\s*for\(const [\w$]+ of [\w$]+\)[\w$]+\["([\w-]+-)"\+[\w$]+\]=\{src:`assets\/bg\/scenes\//g)){
  registerScenes(sceneLists[hit[1]],hit[3]);
  registerScenes(sceneLists[hit[2]],hit[3]);
 }
 for(const hit of body.matchAll(/for\(const [\w$]+ of(\[(?:"[\w-]+"(?:,|(?=\])))+\])\)[\w$]+\[[\w$]+\]=\{src:`assets\/bg\/scenes\//g)){
  const at=hit.index+hit[0].indexOf('[');
  registerScenes(literal(body.slice(at,endOfBlock(body,at))));
 }
 const addPlaces=(target,entries,prefix='')=>{
  for(const [name,id] of Object.entries(entries||{})){
   const sceneId=prefix?prefix+id:id;
   if(!own(scenes,sceneId))continue;
   target[slug(name)]=sceneId;target[slug(translate(name))]=sceneId;
  }
 };
 const dictionary=name=>{
  const escaped=name.replace(/[$]/g,'\\$');
  const match=new RegExp('(?:const |[,;])'+escaped+'\\s*=\\s*\\{').exec(body);
  const at=match?match.index+match[0].length-1:-1;
  return at>=0?literal(body.slice(at,endOfBlock(body,at))):null;
 };
 const placesName=body.match(/return\{catalog:[\w$]+,places:([\w$]+)/)?.[1];
 if(placesName)addPlaces(places,dictionary(placesName));
 for(const hit of body.matchAll(/\.reg==="([a-z]+)"\)\{const [\w$]+=\{/g)){
  const at=hit.index+hit[0].length-1;
  const entries=regional[hit[1]]||(regional[hit[1]]=safeObject());
  addPlaces(entries,literal(body.slice(at,endOfBlock(body,at))));
 }
 for(const hit of body.matchAll(/\.reg==="(unova|kalos)"\)\{.{0,1000}?\|\|([\w$]+)\[[\w$]+\.name\|\|[\w$]+\.zone\]/g)){
  addPlaces(regional[hit[1]]||(regional[hit[1]]=safeObject()),dictionary(hit[2]));
 }
 for(const hit of body.matchAll(/\["johto-"\+([\w$]+)\[/g)){
  addPlaces(regional.johto||(regional.johto=safeObject()),dictionary(hit[1]),'johto-');
 }
 return {scenes,places,regional};
}
function mapArtFor(model,loc){
 const chapter=Number.isInteger(loc.chapter)?model?.chapters?.[loc.chapter-1]:null;
 const route=chapter?matchRoute(model,loc).route:null;
 const art=model?.mapArt;
 const region=chapter?.region||slug(loc.region);
 const names=[route?.sourceName,route?.name,loc.place].filter(Boolean).map(slug);
 const routeNumber=loc.place?.match(/\bRoutes?\s+(\d+)/i)?.[1];
 const numbered=routeNumber&&region?region+'-route-'+routeNumber:null;
 const regional=names.map(name=>art?.regional?.[region]?.[name]).find(id=>id!=null);
 const global=names.map(name=>art?.places?.[name]).find(id=>id!=null);
 const isOtherRoute=region&&region!=='kanto'&&routeNumber;
 const globalMatchesRegion=typeof global==='string'&&global.startsWith((region==='unova'?'unys':region)+'-');
 const mapped=regional??(art?.scenes?.[numbered]?numbered:null)??(!isOtherRoute||globalMatchesRegion?global:null);
 const sceneId=loc.scene??route?.scene??legendaryScenes[loc.megaId]??mapped;
 const scene=art?.scenes?.[sceneId]||art?.scenes?.[terrainScenes[route?.bg]];
 return {scene:mapPath.test(scene||'')?scene:null,gym:chapter?.gym||null,portrait:chapter?.portrait||null,chapterName:chapter?.name||''};
}
const BATTLE_STATS=['hp','atk','def','spa','spd','spe'];
function undergroundForms(source){
 const prefix=/\.FORMS\s*=\s*function\s*\(\)\s*\{\s*const\s+/.exec(source);
 if(!prefix)return {forms:[],additions:{},replacements:{}};
 let offset=prefix.index+prefix[0].length;
 const read=()=>{
  const assignment=/^\s*,?\s*[\w$]+\s*=\s*/.exec(source.slice(offset,offset+80));
  if(!assignment)return undefined;
  const start=offset+assignment[0].length,end=endOfBlock(source,start);
  if(end<=start)return undefined;
  offset=end;
  return literal(source.slice(start,end));
 };
 const additions=read()||{},replacements=read()||{},base=read();
 const kalos=candidates(source,/\.KALOS\s*=\s*\{/g,'{',2).find(data=>Array.isArray(data?.megas));
 const generated=[];
 const formsSource=source.slice(prefix.index,offset);
 for(const match of formsSource.matchAll(/\[\s*\[\s*["']/g)){
  const end=endOfBlock(formsSource,match.index);
  const body=formsSource.slice(end,end+310);
  const transform=/^\.(?:map|flatMap)\(\(\[[^\]]+\],\s*[\w$]+\)\s*=>\s*(?:\(\{|\[\{)\s*id\s*:\s*(47901|49301|58501|64901)\s*\+/.exec(body);
  if(!transform)continue;
  const rows=literal(formsSource.slice(match.index,end));
  if(!Array.isArray(rows))continue;
  const start=Number(transform[1]);
  rows.forEach((row,index)=>{
   if(!Array.isArray(row))return;
   const [label,name,type,move]=row,id=start+index;
   if(start===47901){
    const stats=candidates(body,/\bstats\s*:\s*\{/g,'{',1)[0];
    generated.push({id,base:479,form:name,types:['electric',type],move,stats});
   }else if(start===49301)generated.push({id,base:493,form:name,types:[label],plate:label});
   else if(start===58501){
    const evolved=58601+index,types=['normal','grass'];
    generated.push({id,base:585,form:name,types,evo:[{to:evolved,level:34}]},{id:evolved,base:586,form:name,types});
   }else generated.push({id,base:649,form:name,types:['bug','steel'],techno:type});
  });
 }
 return {additions,replacements,forms:[...(Array.isArray(base)?base:[]),...generated,...(kalos?.forms||[]),
  ...(kalos?.megas||[]).map(form=>({...form,mega:true}))]};
}
function undergroundMovePower(key,move,config,learn){
 const override=learn?config.MOVE_POWER_OVERRIDES?.[key]:config.SIGNATURE_POWER?.[key]??config.MOVE_POWER_OVERRIDES?.[key];
 if(finite(override,0,999))return override;
 const hits=config.MULTI_HIT?.[key];
 if(Array.isArray(hits))return hits.reduce((total,value)=>total+(Number(value)||0),0);
 const power=finite(move?.power,0,999)?move.power:0;
 if(hits==='2-5')return power*(config.MULTI_HIT_ODDS||[]).reduce((total,chance,i)=>total+chance*(i+2),0);
 return power*(finite(hits,1,10)?hits:1);
}
function undergroundLearnsets(species,moves,config,evolutions,forms,replacements,patches,statusMoves){
 const learnPower=key=>undergroundMovePower(key,moves[key],config,true);
 const blacklist=new Set(config.MOVE_BLACKLIST||[]),recharge=new Set(config.MOVE_RECHARGE||[]);
 const regular=key=>learnPower(key)>0&&config.MOVE_POWER_OVERRIDES?.[key]==null&&!blacklist.has(key);
 const previous=new Map();
 for(const [id,list] of Object.entries(evolutions)){
  for(const evo of Array.isArray(list)?list:[]){
   if(!previous.has(evo?.to)&&!patches.family[id]?.includes(evo?.to))previous.set(evo.to,{id:Number(id),level:evo.level});
  }
 }
 for(const [id,list] of Object.entries(patches.family)){
  for(const to of list)if(!previous.has(to))previous.set(to,{id:Number(id)});
 }
 const lineage=id=>{
  const parents=[],seen=new Set([id]);
  for(let parent=previous.get(id);parent&&species[parent.id]&&!seen.has(parent.id);parent=previous.get(parent.id)){
   parents.push(parent);seen.add(parent.id);
  }
  return parents;
 };
 const stageLevel=id=>{
  const parent=previous.get(id)||(!forms.get(id)?.mega&&previous.get(forms.get(id)?.base));
  if(!parent)return 0;
  if(parent.level>1)return parent.level;
  let level=0;
  for(const entry of [...lineage(parent.id).reverse(),parent])level=entry.level>1?entry.level:Math.max(20,level+10);
  return level;
 };
 const families=new Map();
 for(const [id,mon] of Object.entries(species)){
  const base=forms.get(+id)?.base??+id,root=lineage(base).at(-1)?.id??base;
  for(const [,key] of mon.learn){
   if(!families.has(key))families.set(key,new Set());
   families.get(key).add(root);
  }
 }
 const levels=Array.isArray(config.MOVE_LEVELS)?config.MOVE_LEVELS:[];
 const [minStep,maxStep]=Array.isArray(config.MOVE_STEP)?config.MOVE_STEP:[0,0];
 const gap=finite(config.MOVE_GAP_MAX,1,100)?config.MOVE_GAP_MAX:100;
 const unlockFloor=key=>{
  const power=learnPower(key);
  return power>=config.MOVE_FLOOR_FROM?(levels.find(row=>Array.isArray(row)&&power<=(row[0]??Infinity))?.[1]||0):0;
 };
 const result=safeObject();
 for(const [rawId,mon] of Object.entries(species)){
  const id=Number(rawId),form=forms.get(id);
  const strength=key=>learnPower(key)*mon.stats[moves[key].cat==='phys'?'atk':'spa'];
  const skip=new Set(patches.remove[id]||[]);
  const seen=new Set(mon.learn.map(([,key])=>key));
  const learn=mon.learn.filter(([,key])=>!skip.has(key)).map(([level,key])=>({level,key,origin:id}));
  const familyStart=form&&(form.mega||(!previous.has(id)&&!own(replacements,id)))?form.base:id;
  if(!patches.special.has(id)){
   for(const parent of lineage(familyStart)){
    for(const [level,key] of species[parent.id].learn){
     if(seen.has(key))continue;
     learn.push({level,key,origin:parent.id});seen.add(key);
    }
   }
  }
  const entries=learn.filter(({key})=>!recharge.has(key));
  const byType=new Map(),obsolete=new Set();
  for(const move of entries){
   move.original=move.level;
   if(move.level>0)move.level=Math.max(move.level,unlockFloor(move.key));
   if(!regular(move.key))continue;
   const type=moves[move.key].type;
   if(!byType.has(type))byType.set(type,[]);
   byType.get(type).push(move);
  }
  const byStrength=(a,b)=>strength(a.key)-strength(b.key);
  for(const group of byType.values()){
   const progression=[];
   let best=0;
   for(const move of group.filter(entry=>entry.level>0).sort((a,b)=>a.level-b.level||byStrength(a,b))){
    if(strength(move.key)>best){best=strength(move.key);progression.push(move);continue;}
    if(families.get(move.key)?.size>1&&!patches.keep[id]?.includes(move.key)){obsolete.add(move);continue;}
    const tail=[...progression.slice(progression.findIndex(entry=>byStrength(entry,move)>0)),move];
    const times=tail.map(entry=>entry.level).sort((a,b)=>a-b);
    const keys=[...tail].sort(byStrength).map(({key,origin})=>({key,origin}));
    tail.forEach((entry,i)=>Object.assign(entry,keys[i],{level:times[i]}));
    progression.push(move);
   }
   for(const move of group.filter(entry=>entry.level===0).sort(byStrength)){
    const position=progression.findIndex(entry=>byStrength(entry,move)>0);
    const before=progression[(position<0?progression.length:position)-1],after=progression[position];
    move.level=before&&after?Math.round((before.level+after.level)/2):before?Math.min(100,before.level+5):
     after?Math.max(1,after.level-5):stageLevel(move.origin);
    progression.splice(position<0?progression.length:position,0,move);
   }
  }
  for(const move of entries)move.level=Math.max(move.level||stageLevel(move.origin),unlockFloor(move.key));
  const usable=entries.filter(move=>!obsolete.has(move)&&!blacklist.has(move.key));
  const attacks=usable.filter(move=>learnPower(move.key)>0);
  let last=0;
  for(const move of [...attacks].sort((a,b)=>a.level-b.level||a.original-b.original||byStrength(a,b))){
   if(last)move.level=Math.min(move.level,last+gap);
   last=move.level;
  }
  for(const [type] of byType){
   const ordered=attacks.filter(move=>moves[move.key].type===type&&regular(move.key));
   const times=ordered.map(move=>move.level).sort((a,b)=>a-b);
   ordered.sort((a,b)=>byStrength(a,b)||a.level-b.level).forEach((move,i)=>{move.level=times[i];});
  }
  const schedule=usable.filter(move=>learnPower(move.key)>0||own(statusMoves,move.key))
   .sort((a,b)=>a.level-b.level||Number(learnPower(b.key)>0)-Number(learnPower(a.key)>0)||byStrength(a,b));
  if(Number.isInteger(minStep)&&Number.isInteger(maxStep)&&minStep>=1&&minStep<=maxStep&&maxStep<=20){
   const steps=[i=>minStep+(Math.imul(id*64+i,2654435761)>>>16)%(maxStep-minStep+1),
    ...Array.from({length:minStep},(_,i)=>()=>minStep-i)];
   for(const [index,step] of steps.entries()){
    let prior=-Infinity;
    const times=schedule.map((move,i)=>prior=Math.max(move.level,prior+step(i)));
    if(times.at(-1)<=100||index===steps.length-1){schedule.forEach((move,i)=>{move.level=times[i];});break;}
   }
   last=0;
   schedule.forEach((move,i)=>{
    if(learnPower(move.key)<=0)return;
    if(last&&move.level>last+gap){
     const prior=schedule[i-1]?.level??0;
     move.level=Math.max(prior+Math.min(minStep,move.level-prior),last+gap);
    }
    last=move.level;
   });
  }
  if(patches.special.has(id)){
   const keys=new Set(attacks.map(move=>move.key));
   for(const [level,key] of result[previous.get(id)?.id]||[])if(!keys.has(key))attacks.push({level,key});
  }
  const pinned=patches.levels[id];
  for(const [key,level] of Object.entries(pinned||((form?.mega&&patches.levels[form.base])||{}))){
   if(!finite(level,1,100)||!moves[key]||blacklist.has(key)||learnPower(key)<=0)continue;
   const existing=attacks.find(move=>move.key===key);
   if(existing){if(!form?.mega||pinned)existing.level=level;}
   else if(!form?.mega||pinned||!attacks.some(move=>move.level<=level&&regular(move.key)&&
    moves[move.key].type===moves[key].type&&strength(move.key)>=strength(key)))attacks.push({level,key});
  }
  result[id]=attacks.sort((a,b)=>a.level-b.level).map(({level,key})=>[level,key]);
 }
 return result;
}
function undergroundExpedition(config){
 const loot=config.LOOT,timing=config.EXTRA_FIGHTS,bands=loot?.BANDS;
 const numbers=(values,length,min,max)=>Array.isArray(values)&&values.length===length&&values.every(value=>finite(value,min,max));
 if(!Array.isArray(bands)||!bands.length||bands.length>32||bands[0]!==1||
  !bands.every((floor,i)=>Number.isInteger(floor)&&finite(floor,1,2000)&&(!i||floor>bands[i-1]))||
  !numbers(loot.SHARDS,bands.length,0,1000)||!numbers(loot.GUARD_SHARDS,bands.length,0,1000)||
  !numbers(config.GEM_PRICE,5,1,1e7)||!numbers(config.GEODE_UP,3,0,1)||
  !Array.isArray(loot.ITEMS)||!loot.ITEMS.length||loot.ITEMS.length>100||
  !['WALL_ROLLS','GUARD_ROLLS','GUARD_MULT'].every(key=>finite(loot[key],1,100))||
  !finite(config.LOOT_MULT,.01,2)||!finite(config.CAMP,0,1)||
  !finite(config.STEP_MS,1,60000)||!finite(config.FLOOR_EXTRA,0,100)||!finite(config.WALL_MS,1,600000)||
  !numbers(config.WALL_SLOW,4,.01,10)||!finite(config.WALL_DEEP?.FROM,1,2000)||
  !finite(config.WALL_DEEP?.MS,1,600000)||!finite(config.GUARD_EVERY,1,100)||
  !finite(timing?.FROM,1,2000)||!finite(timing?.TO,timing.FROM+1,2000)||!finite(timing?.MAX,0,20))return null;
 const items=loot.ITEMS.filter(item=>numbers(item?.w,bands.length,0,1e6)).map(item=>({
  kind:item.kind==='shards'||item.kind==='geode'?item.kind:'other',
  tier:Number.isInteger(item.tier)&&finite(item.tier,0,4)?item.tier:null,guard:item.guard===true,weights:item.w
 }));
 return {bands,items,shards:loot.SHARDS,guardShards:loot.GUARD_SHARDS,shardMultiplier:loot.GUARD_MULT,
  wallRolls:loot.WALL_ROLLS,guardRolls:loot.GUARD_ROLLS,lootMultiplier:config.LOOT_MULT,
  geodeValues:config.GEM_PRICE,geodeUpgrades:config.GEODE_UP,guardEvery:config.GUARD_EVERY,
  startBonus:numericMapByFloor(config.START_BONUS,2),camp:config.CAMP,stepMs:config.STEP_MS,floorSteps:config.FLOOR_EXTRA,
  wallMs:config.WALL_MS,wallFrom:numericMapByFloor(config.WALL_FROM,600000),wallSlow:config.WALL_SLOW[3],
  deepFrom:config.WALL_DEEP.FROM,deepWallMs:config.WALL_DEEP.MS,
  extraFrom:timing.FROM,extraTo:timing.TO,extraFights:timing.MAX};
}
function numericMapByFloor(raw,max){
 return Object.fromEntries(Object.entries(raw||{}).filter(([key,value])=>/^\d{1,4}$/.test(key)&&finite(value,.01,max)));
}
function undergroundCatalogue(source, dex, regions, chapterData, evolutions){
 const config=candidates(source,/\bUNDERGROUND\s*:\s*\{/g,'{',3).find(x=>Array.isArray(x?.THEMES));
 const chart=candidates(source,/\.TYPE_CHART\s*=\s*\{/g,'{',3).find(x=>isObj(x?.normal)&&isObj(x?.fire));
 if(!chart||!dex.length||config?.TEAM!==3||
  !['GUARD_MULT','GUARD_POOL','RANK_STAT'].every(key=>finite(config[key],.001,2000)))return null;
 const expedition=undergroundExpedition(config);
 if(!expedition)return null;
 const themes=config.THEMES.filter(x=>/^[a-z]{1,24}$/.test(x?.key||'')&&Array.isArray(x.types)&&x.types.length&&x.types.every(type=>own(chart,type)))
  .map(x=>({key:x.key,name:str(x.name),types:x.types}));
 if(!themes.length)return null;
 const species=safeObject();
 const moveConfig=candidates(source,/\.CONFIG\s*=\s*\{/g,'{',3).find(data=>Array.isArray(data?.MOVE_LEVELS))||{};
 const rawMoves=candidates(source,/\.MOVES\s*=\s*\{/g,'{',3).find(x=>x?.tackle)||safeObject();
 for(const [key,patch] of Object.entries(moveConfig.MOVE_DATA||{})){
  if(!own(rawMoves,key)||!isObj(patch))continue;
  if(finite(patch.power,0,999))rawMoves[key].power=patch.power;
  if(finite(patch.acc,1,100))rawMoves[key].acc=patch.acc;
  if(['phys','spec','status'].includes(patch.cat))rawMoves[key].cat=patch.cat;
 }
 const statusMoves=candidates(source,/\.STATUS\s*=\s*function\s*\(\)\s*\{\s*const\s+[\w$]+\s*=\s*\{/g,'{',1)[0]||{};
 const readLearn=learn=>(Array.isArray(learn)?learn:[]).filter(pair=>Array.isArray(pair)&&finite(pair[0],0,100)&&
  typeof pair[1]==='string'&&own(rawMoves,pair[1])).map(([level,key])=>[level,key]);
 const {forms,additions,replacements}=undergroundForms(source);
 const formById=new Map();
 for(const mon of dex){
  if(!Number.isSafeInteger(mon?.id)||!Array.isArray(mon.types)||!mon.types.length||!mon.types.every(type=>own(chart,type))||
   !BATTLE_STATS.every(stat=>finite(mon.stats?.[stat],1,999)))continue;
  species[mon.id]={name:str(mon.name),types:mon.types,stats:Object.fromEntries(BATTLE_STATS.map(stat=>{
   const override=moveConfig.BASE_STATS?.[mon.id]?.[stat];
   return [stat,finite(override,1,999)?override:mon.stats[stat]];
  })),
   wild:!(mon.baby||mon.legendary||mon.mythical||mon.unique),
   learn:readLearn(mon.learn)};
 }
 const formEvolutions={...evolutions};
 for(const form of forms){
  const base=species[form?.base];
  if(!base||!Number.isSafeInteger(form.id)||!Array.isArray(form.types)||!form.types.length||!form.types.every(type=>own(chart,type)))continue;
  const stats=BATTLE_STATS.every(stat=>finite(form.stats?.[stat],1,999))?form.stats:base.stats;
  let learn=own(replacements,form.id)?readLearn(replacements[form.id]):base.learn;
  const formMoves=[form.move,...(Array.isArray(form.moves)?form.moves:[])].filter(key=>typeof key==='string'&&own(rawMoves,key));
  if(formMoves.length)learn=[...base.learn,...formMoves.map(key=>[50,key])];
  const signature=form.plate?'judgment':form.techno?'techno-blast':null;
  if(signature&&own(rawMoves,signature)){
   const type=form.plate||form.techno,key=signature+'-'+type;
   rawMoves[key]={...rawMoves[signature],type};
   learn=learn.map(([level,move])=>[level,move===signature?key:move]);
  }
  if(form.mega)learn=[...learn,...readLearn(additions[form.id])];
  species[form.id]={name:str(form.form)||base.name,baseId:form.base,types:form.types,stats,wild:false,mega:!!form.mega,learn,
   ...(own(REGIONS,form.region)?{region:form.region}:{})};
  formById.set(form.id,form);
  if(Array.isArray(form.evo))formEvolutions[form.id]=form.evo;
 }
 // The current bundle makes additional learnset adjustments before computing the level schedule.
 const patchSection=/\.MOVE_POWER_OVERRIDES\s*\[[^\]]+\]\s*\?\?\s*[\w$]+\([^,]+,\s*\{\s*learn\s*:\s*(?:!0|true)\s*\}\s*\)\s*,\s*[\w$]+\s*=\s*\{/.exec(source);
 const patchSource=patchSection?source.slice(patchSection.index,patchSection.index+10000):'';
 const family=patchSection?literal(patchSource.slice(patchSection[0].length-1,endOfBlock(patchSource,patchSection[0].length-1)))||{}:{};
 const injected=candidates(patchSource,/\bconst\s+[\w$]+\s*=\s*\{\s*360\s*:/g,'{',1)[0]||{};
 const keep=candidates(patchSource,/\bconst\s+[\w$]+\s*=\s*\{\s*379\s*:/g,'{',1)[0]||{};
 const special=new Set(candidates(patchSource,/\bnew Set\s*\(\s*\[/g,'[',1)[0]||[]);
 const remove=candidates(patchSource,/\bnew Set\s*\(\s*\[[^\]]*\]\s*\)\s*,\s*[\w$]+\s*=\s*\{/g,'{',1)[0]||{};
 const levels=candidates(patchSource,/\b[\w$]+\s*=\s*\{(?=\s*389\s*:\s*\{\s*["']leaf-storm["']\s*:)/g,'{',1)[0]||{};
 for(const [id,list] of Object.entries(injected))if(species[id])species[id].learn=[...species[id].learn,...readLearn(list)];
 if(/\.learn\s*=\s*\w+\.learn\.filter\([^;]*?["']moonblast["']\)/.test(patchSource)){
  for(const mon of Object.values(species))if(mon.baseId===671&&!mon.mega)mon.learn=mon.learn.filter(([,key])=>key!=='moonblast');
  if(species[671])species[671].learn=species[671].learn.filter(([,key])=>key!=='moonblast');
 }
 const inheritedAddition=/\.learn\s*=\s*\[\s*\.\.\.[\w$]+\.learn\s*,\s*(\[\s*36\s*,\s*["']giga-drain["']\s*\]\s*,\s*\[\s*54\s*,\s*["']energy-ball["']\s*\])/.exec(patchSource);
 if(inheritedAddition){
  const extra=readLearn(literal('['+inheritedAddition[1]+']'));
  for(const mon of Object.values(species))if(mon.baseId===669&&!mon.mega)mon.learn=[...mon.learn,...extra];
  if(species[669])species[669].learn=[...species[669].learn,...extra];
 }
 const learnsets=undergroundLearnsets(species,rawMoves,moveConfig,formEvolutions,formById,replacements,
  {family,keep,remove,special,levels},statusMoves);
 for(const [id,mon] of Object.entries(species))mon.learn=learnsets[id];
 const moves=safeObject();
 const bans=new Set(moveConfig.MOVE_BLACKLIST||[]);
 const curve=moveConfig.ACC_CURVE;
 for(const [key,move] of Object.entries(rawMoves)){
  const power=undergroundMovePower(key,move,moveConfig,false);
  if(!bans.has(key)&&power>0&&['phys','spec'].includes(move?.cat)&&own(chart,move.type)){
   const accuracy=Array.isArray(curve)&&curve[1]>curve[0]&&finite(curve[2],1,100)
    ?100-(100-curve[2])*Math.min(1,Math.max(0,(power-curve[0])/(curve[1]-curve[0])))
    :finite(move.acc,1,100)?move.acc:100;
   moves[key]={type:move.type,power,accuracy,special:move.cat==='spec'};
  }
 }
 return {version:UNDERGROUND_VERSION,themes,chart,species,moves,expedition,
  supremeGeodes:regions.some(region=>region?.key==='kalos'&&!region.wip),
  baseSlots:Number.isInteger(config.SLOTS)&&finite(config.SLOTS,1,6)?config.SLOTS:1,
  extraSlots:Array.isArray(config.SLOT_BUY)?Math.min(5,config.SLOT_BUY.length):0,
  guardMultiplier:config.GUARD_MULT,guardPool:config.GUARD_POOL,rankMultiplier:config.RANK_STAT,
  dailyTrips:finite(config.PER_DAY,1,100)?config.PER_DAY:null,
  extraTrips:Array.isArray(config.PER_BOUGHT)?config.PER_BOUGHT.slice(0,6).map(value=>finite(value,0,10)?value:0):[],
  startFloors:[1,...(Array.isArray(config.START_FLOORS)?config.START_FLOORS.filter(value=>Number.isInteger(value)&&finite(value,2,2000)):[])],
  depth:['LV0','STEP','GUARD_EVERY'].every(key=>finite(config[key],.001,100))&&
   finite(config.FOE_RANKS?.FROM,1,2000)&&finite(config.FOE_RANKS?.EVERY,1,2000)&&finite(config.RANK_MAX,1,20)
   ?{level:config.LV0,step:config.STEP,guardEvery:config.GUARD_EVERY,rankFrom:config.FOE_RANKS.FROM,
    rankEvery:config.FOE_RANKS.EVERY,rankMax:config.RANK_MAX}:null,
  regions:regions.filter(r=>r?.key in REGIONS&&Array.isArray(r.dex)&&!r.follows).map(r=>{
   const chapters=chapterData.map((chapter,index)=>({chapter,index})).filter(({chapter})=>isObj(chapter)&&(chapter.reg||'kanto')===r.key);
   const last=(chapters.findLast(({chapter})=>chapter.league)||chapters.at(-1));
   return {key:r.key,dex:r.dex,end:last?.index,badge:last?.chapter.steps?.find(x=>x?.kind==='gym'&&x.champion)?.badge};
  })};
}
function resourceBerryTable(source){
 const chance=literal(/\bITEM_EVENT_CHANCE\s*:\s*([^,}]+)/.exec(source)?.[1]);
 const tideMs=literal(/\bTIDE_MS\s*:\s*([^,}]+)/.exec(source)?.[1]);
 const badges=candidates(source,/\bBERRY_BADGES\s*:\s*\{/g,'{',1)[0];
 const firstBerries=candidates(source,/\bBERRIES\s*:\s*\{\s*["']berry-oran["']/g,'{',1)[0];
 const items=candidates(source,/\bITEM_TABLE\s*:\s*\[/g,'[',1)[0];
 if(!finite(chance,0,1)||!isObj(badges)||!Array.isArray(items))return null;
 // The first table entry expands the Day Care berries.
 const expansion=/\bITEM_TABLE\s*:\s*\[\s*\.\.\.Object\.entries\([\w$]+\.CONFIG\.PENSION\.BERRIES\)\.map\(\(\[\w+,\w+\]\)\s*=>\s*\[\w+\.weight,\s*\{item:\w+,\s*n:1\}\]\)/;
 const rows=items[0]===null&&isObj(firstBerries)&&expansion.test(source)
  ?[...Object.entries(firstBerries).map(([item,data])=>[data?.weight,{item,n:1}]),...items.slice(1)]
  :items;
 if(!rows.length||rows.some(row=>!Array.isArray(row)||!finite(row[0],0,1e6)||!isObj(row[1])||
  (row[1].item?(row[1].n!==1||!finite(badges[row[1].item]??0,0,20)):(!row[1].money&&!row[1].stone))))return null;
 const entries=rows.map(([weight,loot])=>({key:str(loot.item),weight,badges:badges[loot.item]||0,
  ...(goldMoney(loot.money)>0?{money:goldMoney(loot.money)}:{})}));
 const tower=candidates(source,/\bSHOP\s*:\s*\[\s*\{\s*id\s*:\s*["']golden-razz-berry["']/g,'[',1)[0]||[];
 const shop=tower.filter(row=>typeof row?.id==='string'&&row.id.includes('berry')&&finite(row.price,1))
  .map(row=>({key:row.id,price:row.price,floor:finite(row.minFloor,1)?row.minFloor:null,region:str(row.region||row.ship),roam:row.roam===true}));
 return {entries,chance,tideMs:finite(tideMs,60000,DAY)?tideMs:null,shop};
}
function goldMoney(value){
 return finite(value,0,1e7)?value:Array.isArray(value)&&value.length===2&&value.every(n=>finite(n,0,1e7))
  ?(value[0]+value[1])/2:0;
}
function resourceGoldRules(source,regions){
 const get=key=>literal(new RegExp('\\b'+key+'\\s*:\\s*([^,}]+)').exec(source)?.[1]);
 const object=key=>candidates(source,new RegExp('\\b'+key+'\\s*:\\s*\\{','g'),'{',1)[0];
 const trainer=Number(/\bTRAINER_MONEY\s*:\s*([\w$]+)\s*=>\s*(\d+(?:\.\d+)?)\s*\*\s*\1\b/.exec(source)?.[2]);
 const multiplier=get('MONEY_GAIN'),action=get('ACTION_MS'),offline=get('OFFLINE_STEP_MS');
 const speed=object('SPEED_PACE')?.[4];
 if(!finite(trainer,1,1000)||!finite(multiplier,.01,10)||!finite(action,100,30000)||
  !finite(offline,100,30000)||!finite(speed,1,20))return null;
 const behind=candidates(source,/\bBEHIND_MONEY\s*:\s*\[/g,'[',1)[0];
 const gym=object('GYM_TRAINERS'),league=object('LEAGUE_TRAINERS');
 const classes=candidates(source,/\bTRAINER_CLASSES\s*:\s*\[/g,'[',1)[0]||[];
 return {trainer,multiplier,online:action/speed,offline,capture:3,
  gym,league,leaderReplay:get('LEADER_REPLAY_MONEY')??.1,
  behind:Array.isArray(behind)&&behind.length&&behind.every(v=>finite(v,.01,1))?behind:[.75,.6,.5],
  regions:regions.filter(r=>own(REGIONS,r?.key)&&Array.isArray(r.dex)&&!r.follows).map(r=>({key:r.key,dex:r.dex})),
  types:Object.fromEntries(classes.filter(row=>typeof row?.sprite==='string'&&Array.isArray(row.types)).map(row=>[row.sprite,row.types])),
  hpScale:get('HP_LEVEL_SCALE')??1.5,hpMax:get('HP_LEVEL_MAX')??2.5,hpBoost:get('HP_BOOST')??1.1};
}
function resourceCandyRules(source,regions){
 const get=key=>literal(new RegExp('\\b'+key+'\\s*:\\s*([^,}]+)').exec(source)?.[1]);
 const object=key=>candidates(source,new RegExp('\\b'+key+'\\s*:\\s*\\{','g'),'{',1)[0];
 const items=Object.entries(object('EXP_CANDIES')||{}).filter(([id,row])=>id.startsWith('exp-candy-')&&
  finite(row?.xp,1,1e8)&&finite(row.badges,0,20)).sort((a,b)=>b[1].badges-a[1].badges);
 const towns=candidates(source,/\bTOWNS\s*:\s*\[/g,'[',1)[0];
 const town=object('TOWN_EVENT'),berryBadges=object('BERRY_BADGES')||{};
 const weightTotal=Object.values(town?.weights||{}).reduce((sum,weight)=>sum+weight,0);
 const multiplier=get('EXP_CANDY_MULT'),regionXP=object('REGION_XP')||{};
 const pace=object('PACE'),growthFrom=get('XP_GROWTH_FROM'),growthExtra=get('XP_GROWTH_EXTRA');
 const kanto=regions.find(region=>region.key==='kanto');
 if(!items.length||!Array.isArray(towns)||!kanto?.ace||!finite(multiplier,0,10)||!finite(town?.chance,0,1)||
  !finite(town?.minMs,0,3600000)||!finite(town?.weights?.item,1)||!finite(weightTotal,1)||
  !finite(town?.itemWeights?.expCandy,1)||!Array.isArray(town.candySizes)||!town.candySizes.length||
  !town.candySizes.every(weight=>finite(weight,1))||!finite(pace?.firstMin,1)||!finite(pace?.lastMin,pace.firstMin)||
  !finite(pace?.chapters,2)||!finite(growthFrom,1)||!finite(growthExtra,.01))return null;
 const chapterGrowth=(pace.lastMin/pace.firstMin)**(1/(pace.chapters-1));
 const bands=[{from:growthFrom,step:kanto.ace[1]},...regions.filter(region=>region.base&&region.ace)
  .map(region=>({from:region.base,step:region.ace[1]}))].sort((a,b)=>a.from-b.from);
 const scale=(region,badges)=>{
  const level=region.ace[0]+region.ace[1]*badges;
  // The shop values candy at each size's badge level in the active region.
  const growth=bands.reduce((result,{from,step},i)=>result*(chapterGrowth**(1/step)*growthExtra)**(
   Math.max(0,Math.min(level,bands[i+1]?.from??Infinity)-from)),1);
  return Math.floor(.8*level**2.4+10)*growth*(regionXP[region.key]??region.xp??1);
 };
 return {towns,minMs:town.minMs,chance:town.chance,itemRate:town.weights.item/weightTotal,
  sizes:town.candySizes,bigBadges:items.find(([id])=>id==='exp-candy-big')?.[1].badges??8,
  weights:Object.entries(town.itemWeights).filter(([,weight])=>finite(weight,0))
   .map(([id,weight])=>({id,weight,badges:berryBadges[id]??0})),
  hordeRegion:object('HORDE')?.REGION,
  values:Object.fromEntries(regions.filter(region=>region.key&&region.ace).map(region=>[region.key,
   items.map(([id,{xp,badges}])=>({id,badges,xp:Math.round(xp*multiplier*scale(region,badges)/scale(kanto,badges))}))]))};
}
function resourceGoldSteps(steps,ace,leagueTeams,candy,chapter){
 let route=0;
 const cleanId=id=>Number.isInteger(id)&&finite(id,1,9999999);
 const heals=steps.filter(step=>step?.kind==='heal');
 const towns=new Set(chapter.league?[]:heals.filter(step=>candy?.towns.includes(step.name)).map(step=>step.name));
 const fallbackTown=candy&&!chapter.league&&!towns.size&&chapter.priorBadges>=candy.bigBadges?heals[0]:null;
 return steps.flatMap(step=>{
  if(step?.kind==='route'&&typeof step.name==='string')return [{kind:'route',route:route++,
   wild:finite(step.wild,0,100)?step.wild:0,trainers:finite(step.trainers,0,100)?step.trainers:0,
   item:step.item===true,classes:Array.isArray(step.classes)?step.classes.filter(key=>typeof key==='string'):[],
   pool:Array.isArray(step.pool)?step.pool.filter(cleanId):[],
   ...(Array.isArray(leagueTeams)?{leagueTeams:leagueTeams.map(entry=>(Array.isArray(entry?.team)?entry.team:[]).filter(cleanId))}:{})}];
  if(step?.kind==='heal'||step?.kind==='berry')return [{kind:'rest',
   ...(step.kind==='heal'&&(towns.delete(step.name)||step===fallbackTown)?{candyTown:true}:{})}];
  if(step?.kind==='find'&&!step.once&&goldMoney(step.money)>0)return [{kind:'cash',money:goldMoney(step.money)}];
  if(step?.kind==='find'&&!step.once&&/^exp-candy-/.test(step.item||''))return [{kind:'rest',candyItem:step.item,
   count:finite(step.n,1,999)?step.n:1}];
  if(step?.kind==='static'&&!step.once&&cleanId(step.id)){
   const level=[step.level,step.lv,ace].find(value=>finite(value,1,100))||5;
   return [{kind:'static',team:[[step.id,level]],power:finite(step.power,.25,5)?step.power:1,nocatch:!!step.nocatch}];
  }
  if(!['trainer','gym'].includes(step?.kind))return [];
  const team=(Array.isArray(step.team)?step.team:[]).filter(pair=>Array.isArray(pair)&&cleanId(pair[0])&&finite(pair[1],1,100));
  if(!team.length)return [];
  return [{kind:step.kind,team,ace:step.ace??ace,badge:str(step.badge),champion:!!step.champion,
   power:finite(step.power,.25,5)?step.power:1,reward:goldMoney(step.reward)}];
 });
}
function parsePublicBundle(source,lang='',scriptUrl=''){
 if(typeof source!=='string'||source.length<10||source.length>MAX_SOURCE)throw Error('Bundle game trống hoặc vượt giới hạn.');
 if(!allowedAsset(scriptUrl,'app'))throw Error('Không phải URL bundle đã cho phép.');
 const versions=assetBuild(scriptUrl),{names,dictionary}=parseNames(lang);
 const translate=s=>str(dictionary[s]||s);
 const configs=candidates(source,/\bMEGA_CHAPTER\s*:\s*\{/g,'{');
 const config=configs.find(x=>finite(x?.EVENT,0,1)&&finite(x?.GEM,0,1)&&finite(x?.SHINY,0,1));
 const wc=candidates(source,/\bWEATHER\s*:\s*\{/g,'{',16).map(weatherConfig).find(Boolean)||null;
 const conditionIcons={};
 for(const list of candidates(source,/\[\s*\{\s*key\s*:\s*["'](?:morning|spring)["']/g,'[',4))for(const entry of list){
  if(typeof entry?.key==='string'&&typeof entry.icon==='string')conditionIcons[entry.key]=str(entry.icon,16);
 }
 for(const [key,type] of Object.entries(wc?.types||{}))if(type.icon)conditionIcons[key]=type.icon;
 const habitats=candidates(source,/\bHABITATS\s*=\s*\{/g,'{',2).find(isObj)||{};
 const encounters=candidates(source,/\bENCOUNTERS\s*=\s*\{/g,'{',2).find(isObj)||{};
 const evolutions=candidates(source,/\bEVOLUTIONS\s*=\s*\{/g,'{',2).find(isObj)||{};
 const pokemon={};
 const dex=candidates(source,/\bPOKEDEX\s*=\s*\[/g,'[',2).find(Array.isArray)||[];
 for(const mon of dex){
  if(Number.isInteger(mon?.id))pokemon[mon.id]={baby:!!mon.baby,legendary:!!(mon.legendary||mon.mythical)};
 }
 const regions=candidates(source,/\bREGIONS\s*:\s*\[\s*\{\s*key\s*:/g,'[',3).find(Array.isArray)||[];
 const resourceGold=resourceGoldRules(source,regions);
 const resourceCandy=resourceGold?resourceCandyRules(source,regions):null;
 const leagueTeams=resourceGold?candidates(source,/\.LEAGUE_TEAMS\s*=\s*\{/g,'{',1)[0]:null;
 const roamer=candidates(source,/MIN_LEVEL\s*:\s*100\s*,\s*WEATHER\s*:\s*\{/g,'{',3).find(isObj)||{};
 let inherited='kanto';const chapData=candidates(source,/\bCHAPTERS\s*:\s*\[/g,'[',3).find(x=>Array.isArray(x)&&x.length>10&&x.some(v=>Array.isArray(v?.steps)))||[];
 const priorBadges={};
 const chapters=chapData.map((ch,i)=>{
  if(!isObj(ch))return {index:i,name:'Chapter '+(i+1),region:inherited,routes:[]};
  if(typeof ch.reg==='string'&&ch.reg in REGIONS)inherited=ch.reg;
  const region=regions.find(r=>r.key===inherited);
  const aceAt=index=>{
   const raw=chapData[index];if(!raw||!region?.ace)return null;
   return raw.ace??region.ace[0]+region.ace[1]*chapData.slice(0,index).filter(c=>(c?.reg||'kanto')===inherited&&c.ace==null).length+(raw.aceUp||0);
  };
  const ace=aceAt(i),band=ch.lv||(ace==null?null:[(i>chapData.findIndex(c=>(c?.reg||'kanto')===inherited)?aceAt(i-1):null)??(region?.base||0)+2,ace-1]);
  const routeSteps=Array.isArray(ch.steps)?ch.steps.filter(s=>s?.kind==='route'&&typeof s.name==='string'):[];
  const routes=routeSteps.map((s,ri)=>{
   const r={sourceName:str(s.name),name:translate(s.name),bg:str(s.bg),scene:typeof s.scene==='number'||typeof s.scene==='string'?s.scene:null,indoor:!!s.indoor,climate:typeof s.climate==='string'?str(s.climate):isObj(s.climate)?numericMap(s.climate):null};
   if(own(s,'weather')&&(typeof s.weather==='string'||s.weather===null))r.weather=s.weather;
   r.areas=Array.isArray(s.areas)?s.areas.filter(x=>typeof x==='string'):[];
   r.indoorOverride=typeof s.indoor==='boolean'?s.indoor:null;
   r.species=Array.isArray(s.species)?s.species.filter(Number.isInteger):[];
   r.habitat=str(s.habitat)||[s.name,r.areas.length?r.areas.join('+'):r.species.length?'species':''].join('|');
   r.wild=s.wild!==0;r.day=!!s.day;r.night=!!s.night;
   r.tide=str(s.tide);r.veil=!!s.veil;
   r.lv=s.lv||(band?[Math.round(band[0]+(band[1]-band[0])/routeSteps.length*ri),Math.max(Math.round(band[0]+(band[1]-band[0])/routeSteps.length*ri)+1,Math.round(band[0]+(band[1]-band[0])/routeSteps.length*(ri+1)))]:null);
   return r;
  });
  const o={index:i,name:translate(ch.name)||'Chapter '+(i+1),region:inherited,day:!!ch.day,routes};
  const gym=Array.isArray(ch.steps)&&!ch.league?ch.steps.find(s=>s?.kind==='gym'&&s.badge&&!s.champion&&typeof s.sprite==='string'&&trainerId.test(s.sprite)):null;
  if(gym)o.gym={sprite:gym.sprite,name:translate(gym.leader||gym.name||'')};
  const steps=Array.isArray(ch.steps)?ch.steps:[];
  o.league=!!ch.league;
  o.priorBadges=priorBadges[inherited]||0;
  if(resourceGold){
   const leader=o.league?steps.findLast(step=>step?.kind==='gym')?.leader:null;
   o.gold=resourceGoldSteps(steps,ace,leader?leagueTeams?.[inherited+':'+leader]:null,resourceCandy,o);
  }
  if(steps.some(s=>s?.kind==='gym'&&s.badge))priorBadges[inherited]=o.priorBadges+1;
  if(!o.league)o.berryRoutes=routeSteps.filter(s=>s.item===true).map(s=>({
   name:translate(s.name),day:!!s.day,night:!!s.night,tide:str(s.tide)
  }));
  const boss=steps.findLast(s=>s?.kind==='gym');
  const encounter=steps.findLast(s=>s?.kind==='static');
  const featured=boss||encounter||steps.findLast(s=>s?.kind==='trainer'&&s.team);
  const pokemon=featured?.boss??(featured?.kind==='static'?featured.id:null);
  if(Number.isInteger(pokemon)&&pokemon>0)o.portrait={pokemon,shiny:featured.shiny===true};
  else if(typeof featured?.sprite==='string'&&trainerId.test(featured.sprite)){
   o.portrait={sprite:featured.sprite,name:translate(featured.leader||featured.name||''),gym:featured===gym};
  }
  if(typeof ch.weather==='string'||Array.isArray(ch.weather))o.weather=ch.weather;
  return o;
 });
 let defs=[];
 for(const a of [...candidates(source,/\bRAIDS\s*:\s*\[/g,'[',10),...candidates(source,/\[\s*\{\s*key\s*:\s*["'](?:slowbronite|pidgeotite)["']\s*,\s*mega\s*:\s*\d+\s*,\s*reg\s*:/g,'[',8)]){
  if(Array.isArray(a)){const matches=a.filter(x=>typeof x?.key==='string'&&R.raid.some(f=>f.key===x.key)&&finite(x.mega,1,1000000));if(matches.length>defs.length)defs=matches;}
 }
 const raidOverrides={};
 for(const d of defs){
  const chapterIndex=chapData.findIndex(ch=>(ch?.reg||'kanto')===d.reg&&ch?.name===d.chapter);
  const places=Array.isArray(d.at)?d.at:[];
  const routeIndex=chapters[chapterIndex]?.routes.findIndex(route=>places.includes(route.sourceName));
  const weather=d.when??d.weather;
  raidOverrides[d.key]={megaId:d.mega,...(typeof weather==='string'?{weather}:{}),
   ...(chapterIndex>=0?{chapter:chapterIndex+1,routeIndex}:{}),...(finite(d.gem,0,1)?{dropRate:d.gem}:{}),
   ...(typeof d.shiny==='boolean'?{shinyOnly:d.shiny}:{})};
 }
 const kalos=regions.find(region=>region.key==='kalos');
 const kalosLeague=chapters.filter(ch=>ch.region==='kalos'&&ch.league);
 const kalosFinal=kalosLeague.at(-1)?.index;
 const underground=undergroundCatalogue(source,dex,regions,chapData,evolutions);
 const recognized=Boolean(config||wc||chapters.length||Object.keys(names).length||underground);
 return {build:versions,gameVersion:parseGameVersion(source),readAt:Date.now(),recognized,raidVersion:RAID_VERSION,encounterVersion:ENCOUNTER_VERSION,undergroundVersion:UNDERGROUND_VERSION,underground,conditionIcons,habitats,encounters,evolutions,pokemon,mapArt:{...parseMapArt(source,translate),version:MAP_ART_VERSION},raidConfig:config?{window:config.EVENT,drop:config.GEM,shiny:config.SHINY,hashMarker:source.includes('mraid:')}:null,raidOverrides,raidKalos:kalos?{available:!kalos.wip,final:kalosFinal??null}:null,weather:wc,chapters,roamingWeather:roamer,names,
  resourceLoopVersion:RESOURCE_LOOP_VERSION,resourceBerries:resourceBerryTable(source),resourceGold,resourceCandy,
  diagnostics:{raidConfig:!!config,hashMarker:source.includes('mraid:'),raidDefinitions:defs.length,weather:!!wc,chapters:chapters.length,names:Object.keys(names).length}};
}

/* Independent reimplementation of the documented FNV-1a + avalanche formula. */
function clockHash(input){
 let x=2166136261;for(let i=0;i<input.length;i++){x=Math.imul(x^input.charCodeAt(i),16777619);}
 x=Math.imul(x^(x>>>16),2246822507);x=Math.imul(x^(x>>>13),3266489909);
 return ((x^(x>>>16))>>>0)/4294967296;
}
function oddRoll(key,slot,limit,mx){
 let run=0;for(let i=0;i<mx;i++){if(clockHash(key(slot-i))>=limit)break;run++;}return run%2===1;
}
function isRaidOpen(key,slot,threshold=R.reference.window){return oddRoll(i=>'mraid:'+key+'|'+i,slot,threshold,16);}
function raids(model={}){
 const cfg=model?.raidConfig||R.reference;
 return R.raid.map(x=>{
  const over=model?.raidOverrides?.[x.key]||{};
  return {...x,...over,weather:WEATHER[over.weather]||over.weather||x.weather,dropRate:over.dropRate??(x.shinyOnly?1:cfg.drop),shinyRate:x.shinyOnly?1:cfg.shiny,source:model?.raidConfig?'Cấu hình từ game; lịch tính theo công thức':'Tham chiếu công thức; chưa đọc cấu hình live'};
 });
}
function makeRaidEvents(model,now=Date.now(),hours=168,player=null){
 const config=model?.raidConfig||R.reference,slotMs=model?.weather?.slotMs||HOUR;
 const current=Math.floor(now/slotMs),last=Math.floor((now+Math.max(1,Math.min(168,hours))*HOUR)/slotMs);
 const boosts=player?.raidBoosts||[],events=[];
 const kalos=model?.raidKalos,unlocked=player?.unlocked;
 if(kalos?.available===false||Number.isInteger(kalos?.final)&&Number.isInteger(unlocked)&&
  unlocked<=kalos.final&&player.kalosLeagueDone===false)return events;
 const activeChapter=model?.chapters?.[player?.chapter];
 const currentPhase=phase(now,activeChapter?.day&&unlocked<=activeChapter.index);
 for(const r of raids(model)){
  if(Number.isInteger(unlocked)&&r.chapter-1>unlocked)continue;
  const stone=player?.stones?.[r.key];
  if(r.shinyOnly&&(stone?.shiny||stone?.usedShiny))continue;
  const natural=r.weather==='Rain'?'rain':r.weather==='Snow'?'snow':null;
  const ch=model?.chapters?.[r.chapter-1];
  const route=ch?.routes?.[r.routeIndex];
  const required=Object.keys(WEATHER).find(key=>WEATHER[key]===r.weather);
  const roamer=player?.roam?.find(entry=>entry.chapter===ch?.index&&entry.until>now);
  const showsRaid=slot=>{
   if(slot===current&&roamer)return false;
   if(!required)return true;
   if(own(route,'weather'))return route.weather===required;
   if(route?.indoor)return false;
   const fixed=Array.isArray(ch?.weather)?ch.weather[slot%ch.weather.length]:ch?.weather;
   return !fixed||fixed===required;
  };
  const base=new Map();
  const baseOpen=slot=>{
   if(!base.has(slot))base.set(slot,isRaidOpen(r.key,slot,config.window)||
    !!(natural&&route&&model.weather&&rollWeather(model.weather,ch,route,slot,slot===current?currentPhase:phase(slot*slotMs))===natural));
   return base.get(slot);
  };
  // An extended slot is followed by a full hour off, even if a base slot opens then.
  const extensions=new Map();
  const extended=slot=>{
   if(!extensions.has(slot))extensions.set(slot,!baseOpen(slot)&&baseOpen(slot-1)&&
    boosts.some(([start,end])=>start<slot*slotMs&&end>(slot-1)*slotMs)&&!extended(slot-2));
   return extensions.get(slot);
  };
  const open=slot=>baseOpen(slot)?!extended(slot-1):extended(slot);
  for(let slot=current-12;slot<=last;){
   if(!open(slot)){slot++;continue;}
   const first=slot;
   while(slot<=last+12&&open(slot))slot++;
   if(slot<=current)continue;
   // The game checks the chapter card separately from the schedule used for its timer.
   // A roaming Pokémon takes the card, and fixed weather takes priority over raid weather.
   let visible=Math.max(first,current);
   while(visible<slot&&!showsRaid(visible))visible++;
   if(visible>=slot||visible>last)continue;
   const start=(visible===current?first:visible)*slotMs,end=Math.min(slot,visible+13)*slotMs;
   events.push({id:'game:raid:'+r.key+':'+start,name:r.name,key:r.key,megaId:r.megaId,stone:r.stone,category:'raid',start,end,location:'Chapter '+r.chapter+' · '+r.location,region:r.region,weather:r.weather,rate:r.dropRate,shinyRate:r.shinyRate,shinyOnly:r.shinyOnly,source:'game-forecast',configLive:!!model?.raidConfig});
  }
 }
 return events.sort((a,b)=>a.start-b.start);
}
function phase(ms,force=false){if(force)return 'day';const h=new Date(ms).getHours();return h<8||h>=20?'night':h<10?'morning':'day';}
function routeClimate(route,region,c){
 if(!route||route.indoor||!c)return null;
 let src=(typeof route.climate==='string'?c.climates?.[route.climate]:route.climate)||c.climates?.[route.bg];
 if(!isObj(src))return null;const out={...numericMap(src)};
 for(const k of Array.isArray(c.regionOff?.[region])?c.regionOff[region]:[])delete out[k];
 for(const map of [c.regionWeights?.[region]?.all,c.regionWeights?.[region]?.[route.bg]])if(isObj(map))for(const [k,m] of Object.entries(map))if(out[k]>0&&finite(m,0,1e4))out[k]*=m;
 return Object.keys(out).length?out:null;
}
function forecastWeather(model,ch,route,ms,player=null){
 const c=model?.weather;
 if(!c||!ch||!route)return {known:false,value:null,why:'Thiếu cấu hình weather hoặc route'};
 if(own(route,'weather'))return {known:true,value:route.weather,why:'Thời tiết cố định của route'};
 const ownClimate=routeClimate(route,ch.region,c);
 if(!ownClimate)return {known:true,value:null,why:route.indoor?'Trong nhà':'Không có climate'};
 const slot=Math.floor(ms/c.slotMs),p=phase(ms,ch.day&&player?.unlocked!==null&&player?.unlocked<=ch.index);
 if(ch.weather)return {known:true,value:Array.isArray(ch.weather)?ch.weather[((slot%ch.weather.length)+ch.weather.length)%ch.weather.length]:ch.weather,why:'Thời tiết cố định của chapter'};
 const special=player?.roam?.find(r=>r.chapter===ch.index&&r.until>ms);
 if(special&&typeof model.roamingWeather?.[special.id]==='string')return {known:true,value:model.roamingWeather[special.id],why:'Roamer đang hoạt động'};
 return {known:true,value:rollWeather(c,ch,route,slot,p,ownClimate),why:'Tính theo thời gian'};
}
function rollWeather(c,ch,route,slot,p,ownClimate=routeClimate(route,ch.region,c)){
 if(!ownClimate||!oddRoll(i=>'ch'+ch.index+'|'+i,slot,c.chance,64))return null;
 const weights={};
 for(const rr of ch.routes){const w=routeClimate(rr,ch.region,c);if(w)for(const [key,v] of Object.entries(w))weights[key]=(weights[key]||0)+v;}
 const available=Object.entries(Object.keys(weights).length?weights:ownClimate).filter(([key,v])=>v>0&&!(p==='night'&&c.types?.[key]?.daylight));
 if(!available.length)return null;
 const total=available.reduce((sum,[,v])=>sum+v,0);const roll=clockHash(slot+'|ch'+ch.index)*total;let accumulated=0,selected=available[0][0];
 for(const [key,v] of available){accumulated+=v;if(roll<=accumulated){selected=key;break;}}
 const supports=k=>ownClimate[k]>0&&!(p==='night'&&c.types?.[k]?.daylight);
 const translated=Array.isArray(c.translate?.[selected])?c.translate[selected].find(supports):null;
 return supports(selected)?selected:translated||null;
}
function matchRoute(model,loc){
 const ch=model?.chapters?.[loc.chapter-1];if(!ch)return {ch:null,route:null};const key=slug(loc.place);
 const route=ch.routes.find(r=>slug(r.name)===key||slug(r.sourceName)===key)||ch.routes.find(r=>key&&slug(r.name).length>=5&&(key.includes(slug(r.name))||slug(r.name).includes(key)));
 return {ch,route:route||null};
}
function checkCondition(model,loc,now,player){
 const cond=loc.condition||'any';if(cond==='any')return {available:true,known:true,label:'Mọi giờ (còn phụ thuộc số lần gặp)'};if(cond==='day'||cond==='night'){const current=phase(now);return {known:true,available:cond==='day'?current!=='night':current==='night',label:WEATHER[cond]};}
 const {ch,route}=matchRoute(model,loc);
 if(!route)return {known:false,available:false,label:(WEATHER[cond]||cond)+' · chưa khớp route trong bundle'};
 const w=forecastWeather(model,ch,route,now,player);
 return {known:w.known,available:w.known&&w.value===cond,currentWeather:w.known?(WEATHER[w.value]||w.value||'Clear'):null,label:(WEATHER[cond]||cond)+' · hiện tại '+(w.known?(WEATHER[w.value]||w.value||'Clear'):'chưa xác định')};
}
function conditionTransition(model,loc,now,player,available){
 const cond=loc.condition||'any';
 if(cond==='any')return null;
 if(cond==='day'||cond==='night'){
  const next=new Date(now);next.setHours((cond==='day')!==available?8:20,0,0,0);
  if(+next<=now)next.setDate(next.getDate()+1);
  return +next;
 }
 const step=model?.weather?.slotMs;if(!finite(step,60000,DAY))return null;
 const end=now+7*DAY,times=new Set();
 for(let t=(Math.floor(now/step)+1)*step;t<=end;t+=step)times.add(t);
 // Local phase boundaries and roaming expiry can change weather inside a slot.
 for(let day=0;day<=7;day++)for(const hour of [8,10,20]){const t=new Date(now);t.setDate(t.getDate()+day);t.setHours(hour,0,0,0);if(+t>now&&+t<=end)times.add(+t);}
 for(const r of player?.roam||[])if(r.chapter===loc.chapter-1&&r.until>now&&r.until<=end)times.add(r.until);
 for(const t of [...times].sort((a,b)=>a-b)){
  const next=checkCondition(model,loc,t,player);
  if(next.known?next.available!==available:available)return t;
 }
 return null;
}
function nextConditionTime(model,loc,now,player){
 const current=checkCondition(model,loc,now,player);
 return current.known&&!current.available?conditionTransition(model,loc,now,player,false):null;
}
function activeConditionEnd(model,loc,now,player){
 return conditionTransition(model,loc,now,player,true);
}
function kalosFarmUnlocked(player){
 if(!player?.ok)return null;
 if(typeof player.kalosLeagueDone==='boolean')return player.kalosLeagueDone;
 // In earlier summaries only progression beyond the champion confirms a clear.
 return player.unlocked>100?true:null;
}
function farmRecommendations(model,player,now=Date.now(),records=R.loop){
 if(kalosFarmUnlocked(player)!==true)return [];
 const maps=new Map(),team=new Set((player.mons||[]).filter(mon=>mon.team>0).map(mon=>byId.get(mon.id)?.baseId??mon.id));
 for(const record of records){
  const owned=stoneOwnership(player,record);
  const missing=[];
  if(owned.normal===false)missing.push('Normal');
  if(owned.shiny===false)missing.push('Shiny');
  const uncertainSpot=record.kind==='spot'&&(owned.normal===null||owned.shiny===null);
  if(!missing.length&&!uncertainSpot)continue;
  if(record.kind==='spot'){
   const required=record.teamIds??(record.key==='galladite'?[475,282]:[record.baseId]);
   if(!required.every(id=>team.has(id))||!player.stoneSpots||player.stoneSpots[record.key]?.waiting)continue;
  }
  for(const loc of record.locations){
   if(Number.isInteger(player.unlocked)&&loc.chapter>player.unlocked+1)continue;
   const condition=checkCondition(model,loc,now,player);
   if(!condition.known||!condition.available)continue;
   const key=[loc.chapter,slug(loc.region),slug(loc.place)].join(':');
   if(!maps.has(key))maps.set(key,{loc,targets:new Map(),missingCount:0,spotExamined:false,until:null,weatherLimited:false});
   const map=maps.get(key);
   if(record.kind==='spot'){
    // The game tests the first eligible Team Spot at a location before its cooldown.
    if(map.spotExamined)continue;
    map.spotExamined=true;
    if(!missing.length||player.stoneSpots[record.key]?.battlesLeft>0)continue;
   }
   if(map.targets.has(record.key))continue;
   const end=activeConditionEnd(model,loc,now,player);
   if(end!=null)map.until=Math.min(map.until??Infinity,end);
   const cond=loc.condition||'any';
   if(cond!=='any'&&cond!=='day'&&cond!=='night')map.weatherLimited=true;
   map.targets.set(record.key,{record,missing});
   map.missingCount+=missing.length;
  }
 }
 const ranked=[...maps.values()].filter(map=>map.missingCount).sort((a,b)=>
  b.missingCount-a.missingCount||
  (b.until??Infinity)-(a.until??Infinity)||
  a.loc.chapter-b.loc.chapter||a.loc.place.localeCompare(b.loc.place)
 );
 const seenTargets=new Set(),shortlist=[];
 for(const map of ranked){
  const key=JSON.stringify([...map.targets.keys()].sort());
  if(seenTargets.has(key))continue;
  seenTargets.add(key);
  shortlist.push(map);
  if(shortlist.length===3)break;
 }
 return shortlist;
}
function habitatSpecies(model,ch,route,habitat,id,previous){
 const cap={kanto:151,johto:251,hoenn:386,sinnoh:493,unova:649,kalos:721}[ch.region]||721;
 const base=id>10000?Math.floor(id/100):id;
 if(base>cap||model.pokemon?.[id]?.legendary||(model.pokemon?.[id]?.baby&&!habitat.allow?.includes(id)))return null;
 let stages=0,cursor=id;
 for(let guard=0;guard<10&&previous[cursor]&&!model.pokemon?.[previous[cursor].from]?.baby;guard++){stages++;cursor=previous[cursor].from;}
 const offset=habitat.lv?.[id]??stages*2;
 let max=Array.isArray(route.lv)?route.lv[1]+offset:null;
 if(max==null){const rows=(route.areas||[]).flatMap(area=>model.encounters?.[area]||[]).filter(row=>row[0]===id);if(rows.length)max=Math.max(...rows.map(row=>row[2]))+offset;}
 for(let guard=0;guard<10&&max!=null&&previous[id]?.level>1&&max<previous[id].level&&!model.pokemon?.[previous[id].from]?.baby;guard++){
  id=previous[id].from;max=Array.isArray(route.lv)?route.lv[1]+(habitat.lv?.[id]??Math.max(0,--stages)*2):max;
 }
 return id;
}
const HABITAT_SEASONS=['spring','summer','autumn','winter'];
// DAYTIME.season in the game advances every three local calendar days.
function gameSeason(ms=Date.now()){
 const date=new Date(ms),day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/DAY);
 const cycle=Math.floor(day/3),end=new Date((cycle+1)*3*DAY);
 return {key:HABITAT_SEASONS[((cycle%4)+4)%4],until:new Date(end.getUTCFullYear(),end.getUTCMonth(),end.getUTCDate()).getTime()};
}
function habitatPool(model,ch,route,habitat,previous,state){
 const flags=new Set(state.indoor?[]:[state.phase,state.season,...(state.phase==='morning'?['day']:[]),...(state.known&&state.weather?[state.weather]:[])]);
 const weights={...habitat.base},blocked=new Set(),seasonal=new Map(),pool=new Map();
 for(const [condition,values] of Object.entries(habitat)){
  if(['base','lv','allow'].includes(condition)||!isObj(values))continue;
  if(condition.startsWith('quest:')){for(const id of Object.keys(values))blocked.add(id);continue;}
  for(const [id,value] of Object.entries(values)){
   if(HABITAT_SEASONS.includes(condition)&&value>0){if(!seasonal.has(id))seasonal.set(id,[]);seasonal.get(id).push(condition);}
   if(flags.has(condition)){if(value===0)blocked.add(id);weights[id]=habitat.base[id]>0?(weights[id]||0)*value/habitat.base[id]:value;}
  }
 }
 for(const [id,seasons] of seasonal)if(!seasons.includes(state.season))blocked.add(id);
 const open=(!route.night||state.phase==='night')&&(!route.day||state.phase!=='night');
 for(const [raw,w] of Object.entries(weights)){
  if(!open||!(w>0)||blocked.has(raw))continue;
  if(!state.known&&!state.indoor&&[...state.weatherKeys].some(key=>habitat[key]?.[raw]===0))continue;
  const id=habitatSpecies(model,ch,route,habitat,Number(raw),previous);if(id==null)continue;
  const conditions=[];
  if(route.night||route.day||(!state.indoor&&['day','night','morning'].some(k=>own(habitat[k],raw))))conditions.push(state.phase);
  if(!state.indoor&&!(habitat.base[raw]>0)&&state.weather&&habitat[state.weather]?.[raw]>0)conditions.push(state.weather);
  if(seasonal.has(raw))conditions.push(state.season);
  if(!conditions.length)conditions.push('any');
  if(!pool.has(id))pool.set(id,{weight:0,conditions:[]});
  const entry=pool.get(id);entry.weight+=w;
  if(!entry.conditions.some(c=>c.join('|')===conditions.join('|')))entry.conditions.push(conditions);
 }
 const total=[...pool.values()].reduce((sum,entry)=>sum+entry.weight,0);
 for(const entry of pool.values())entry.rate=total?entry.weight/total:0;
 return pool;
}
function currentCatchWeather(model,ch,route,now,player){
 const captured=player.capturedAt;
 if(player.catchWeather&&finite(captured,now-90000,now)&&Math.floor(now/HOUR)===Math.floor(captured/HOUR)){
  const {zone,chapter}=player.catchWeather;
  const matches=place=>!!place&&[route.name,route.sourceName].some(name=>slug(name)===slug(place));
  if(zone?.chapter===ch.index&&matches(zone.place)){
   if(zone.clear===true)return {known:true,value:'clear'};
   const iconKey=icon=>icon?.replace(/\uFE0F/g,'');
   const key=Object.keys(model.weather?.types||{}).find(key=>iconKey(model.weather.types[key].icon)===iconKey(zone.icon));
   if(key)return {known:true,value:key};
  }
  // The chapter dialog can omit a route's fixed weather override.
  if(!own(route,'weather')&&chapter?.until>now&&slug(chapter.title)===slug(ch.name)){
   const sample=chapter.routes.find(entry=>matches(entry.place));
   if(sample)return {known:true,value:sample.weather};
  }
 }
 return model.weather&&own(route,'weather')?{known:true,value:route.weather}:{known:false,value:null};
}
// Distinct missing species in public habitat tables; special encounters are excluded.
function catchRecommendations(model,player,now=Date.now()){
 const result={maps:[],skipped:0,reason:''};
 if(!player?.ok||!Array.isArray(player.mons)){result.reason='Mở hoặc tải lại PokeCatch để đồng bộ Pokémon và tiến độ.';return result;}
 if(!Number.isInteger(player.unlocked)){result.reason='Chưa xác định được các map đã mở. Hãy đồng bộ lại game.';return result;}
 if(model?.encounterVersion!==ENCOUNTER_VERSION||!Object.keys(model.habitats||{}).length){result.reason='Cần đồng bộ bảng Pokémon theo map. Bấm Đồng bộ sau khi tải lại tiện ích.';return result;}
 const owned=new Set(player.mons.filter(m=>m.normal>0||m.shiny>0).map(m=>m.id));
 const previous={};for(const [from,evos] of Object.entries(model.evolutions||{}))for(const evo of evos)if(Number.isInteger(evo?.to))previous[evo.to]={from:Number(from),level:evo.level};
 const season=gameSeason(now).key;
 const weatherKeys=new Set([...Object.keys(WEATHER).filter(k=>!['day','night','any'].includes(k)),...Object.keys(model.weather?.types||{})]);
 for(const ch of model.chapters||[]){
  if(ch.index>player.unlocked)continue;
  const targets=new Map(),all=new Set(),routes=[],pokemon=new Map();
  const currentPhase=phase(now,ch.day&&player.unlocked<=ch.index);
  for(const route of ch.routes||[]){
   if(!route.wild)continue;
   const habitat=model.habitats[route.habitat];
   if(!habitat?.base||route.tide||route.veil||/friend-safari/.test(route.habitat)){result.skipped++;continue;}
   const indoor=typeof route.indoorOverride==='boolean'?route.indoorOverride:route.indoor||/^(cave|gym|pokecenter)/.test(route.bg)||route.areas?.length&&route.areas.every(a=>/cave|tunnel|tower|mansion|well|ruins|ice-path|underground|mt-moon/.test(a));
   const weatherNow=currentCatchWeather(model,ch,route,now,player);
   const potential=new Set(Object.keys(habitat.base));
   for(const [condition,values] of Object.entries(habitat)){
    if(['base','lv','allow'].includes(condition)||condition.startsWith('quest:')||!isObj(values))continue;
    for(const [id,value] of Object.entries(values))if(value>0)potential.add(id);
   }
   const normalized=id=>habitatSpecies(model,ch,route,habitat,Number(id),previous);
   const missing=[...new Set([...potential].map(normalized))].filter(id=>Number.isInteger(id)&&!owned.has(id));
   for(const id of missing)all.add(id);
   const state={phase:currentPhase,weather:weatherNow.value||'clear',season,known:weatherNow.known,indoor:!!indoor,weatherKeys};
   const current=habitatPool(model,ch,route,habitat,previous,state);
   const available=[...current.keys()].filter(id=>!owned.has(id));
   for(const id of missing)if(!pokemon.has(id))pokemon.set(id,{id,available:false,rate:null,conditions:[],futureRate:null});
   const merge=(id,entry,active)=>{
    const mon=pokemon.get(id);if(!mon)return;
    if(active){mon.available=true;if(weatherNow.known||indoor)mon.rate=Math.max(mon.rate||0,entry.rate);}
    else mon.futureRate=Math.max(mon.futureRate||0,entry.rate);
    for(const keys of entry.conditions)if(!mon.conditions.some(c=>c.join('|')===keys.join('|')))mon.conditions.push(keys);
   };
   for(const [id,entry] of current)merge(id,entry,true);
   // Evaluate alternate conditions as conditional pools, not as a forecast.
   const phases=indoor?[currentPhase]:[...new Set([currentPhase,'day','night','morning'])];
   const weathers=indoor?[state.weather]:[...new Set([state.weather,...Object.keys(habitat).filter(k=>weatherKeys.has(k))])];
   const seasons=[...new Set([season,...Object.keys(habitat).filter(k=>HABITAT_SEASONS.includes(k))])];
   for(const ph of phases)for(const weather of weathers)for(const ss of seasons){
    if(ph===currentPhase&&weather===state.weather&&ss===season)continue;
    const alternate=habitatPool(model,ch,route,habitat,previous,{...state,phase:ph,weather,season:ss,known:true});
    for(const [id,entry] of alternate)if(!current.has(id))merge(id,entry,false);
   }
   for(const [condition,values] of Object.entries(habitat))if(condition.startsWith('quest:'))for(const raw of Object.keys(values)){
    const mon=pokemon.get(normalized(raw));if(mon&&!mon.available&&!mon.conditions.length)mon.conditions.push(['quest']);
   }
   const loc={chapter:ch.index+1,region:REGIONS[ch.region],place:route.name};
   for(const id of available){if(!targets.has(id))targets.set(id,[]);targets.get(id).push(route.name);}
   const weatherTargets=Object.entries(habitat).filter(([condition])=>weatherKeys.has(condition)).map(([condition,values])=>({condition,ids:[...new Set(Object.entries(values).filter(([,w])=>w>0).map(([id])=>normalized(id)))].filter(id=>Number.isInteger(id)&&!owned.has(id))})).filter(entry=>entry.ids.length);
   const forecast=weatherNow.known||indoor?null:forecastWeather(model,ch,route,now,player);
   routes.push({loc,available,missing,weatherTargets,weather:weatherNow.known?state.weather:'unknown',
    forecast:forecast?.known?forecast.value||'clear':null,phase:indoor?'indoor':currentPhase});
  }
  for(const mon of pokemon.values()){
   if(mon.conditions.some(keys=>keys.length===1&&keys[0]==='any')){mon.conditions=[['any']];continue;}
   const groups=new Map();
   for(const keys of mon.conditions){
    const rest=keys.filter(k=>!['day','night','morning'].includes(k)),key=rest.join('|');
    if(!groups.has(key))groups.set(key,{rest,phases:new Set()});
    const group=groups.get(key);for(const k of keys)if(['day','night','morning'].includes(k))group.phases.add(k);
   }
   mon.conditions=[...groups.values()].flatMap(({rest,phases})=>{
    if(phases.has('day'))phases.delete('morning');
    if(phases.has('day')&&phases.has('night')||!phases.size)return [rest.length?rest:['any']];
    return [...phases].map(ph=>[ph,...rest]);
   });
  }
  if(all.size)result.maps.push({loc:{chapter:ch.index+1,region:REGIONS[ch.region],place:ch.name},targets,missing:all,routes,pokemon,season});
 }
 result.maps.sort((a,b)=>b.targets.size-a.targets.size||b.missing.size-a.missing.size||a.loc.chapter-b.loc.chapter);
 return result;
}
/* Legendary raids use the public game calendar and Paris time, including DST. */
function calendarParts(ms,tz='Europe/Paris'){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(ms);
 return Object.fromEntries(p.filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
}
function localMidnight(y,m,d,tz='Europe/Paris'){
 const desired=Date.UTC(y,m-1,d);let guess=desired;
 for(let i=0;i<4;i++){const a=calendarParts(guess,tz);const got=Date.UTC(a.year,a.month-1,a.day,a.hour,a.minute,a.second);guess+=desired-got;}
 return guess;
}
const calendarDate=day=>new Date(day).toISOString().slice(0,10);
function parisDay(now){
 const p=calendarParts(now);
 return Date.UTC(p.year,p.month-1,p.day);
}
function parisMidnight(day){
 const date=new Date(day);
 return localMidnight(date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDate());
}
const legendaryRaidGroups=[[71501,71502],[73801,73811],[73821,73831,73841],[77191]];
function legendWeeks(now=Date.now(),count=8,calendar=null){
 const today=parisDay(now),weekday=new Date(today).getUTCDay();
 const first=today+((2-weekday+7)%7)*DAY;
 return Array.from({length:count},(_,i)=>{
  const day=first+i*7*DAY,week=calendarDate(day);
  const id=calendar?.day===calendarDate(today)?calendar.bosses?.[week]:null;
  const boss=R.legendary.find(record=>record.megaId===id);
  // The 31 December update replaced the single encounter with a group.
  const group=week>='2026-12-31'?legendaryRaidGroups.find(ids=>ids.includes(id)):null;
  const bosses=boss?[boss,...(group||[]).filter(other=>other!==id).map(other=>byId.get(other))]:[];
  return {...boss,bosses,start:parisMidnight(day),end:parisMidnight(day+DAY)};
 });
}
async function fetchLegendCalendar(now=Date.now(),fetchFile=fetch){
 const today=parisDay(now),day=calendarDate(today);
 const response=await fetchFile('https://qglircqqrtgdvxawisoz.supabase.co/storage/v1/object/public/day/'+day+'.json',{
  credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)
 });
 if(!response.ok)return null;
 const file=await response.json();
 if(file?.v!==1||file.day!==day)return null;
 const weekday=new Date(today).getUTCDay();
 const current=today-((weekday-2+7)%7)*DAY;
 const bosses={};
 for(const [entry,date] of [[file.mega,current],[file.megaNext,current+7*DAY]]){
  const week=calendarDate(date);
  const raw=entry?.boss;
  const id=typeof raw==='string'&&/^[1-9]\d*$/.test(raw)?Number(raw):raw;
  if(entry?.week===week&&R.legendary.some(boss=>boss.megaId===id))bosses[week]=id;
 }
 return {day,bosses};
}

function combatProfile(mon,id,level){
 const profile={id,level,rank:finite(mon.rank,0,5)?Math.floor(mon.rank):0,shiny:mon.shiny===true||mon.shiny===1};
 if(isObj(mon.taste))profile.taste={down:BATTLE_STATS.includes(mon.taste.h)?mon.taste.h:null,
  up:Object.fromEntries(BATTLE_STATS.filter(stat=>finite(mon.taste.up?.[stat],0,25)).map(stat=>[stat,mon.taste.up[stat]]))};
 if(Array.isArray(mon.ban)&&mon.ban.length)profile.ban=mon.ban.filter(key=>typeof key==='string'&&key.length<=64).slice(0,150).sort();
 return profile;
}
function resourceRoster(save){
 const region=value=>value==='kanto2'?'johto':own(REGIONS,value)?value:'kanto';
 const busy=new Set((Array.isArray(save.candy?.run?.mons)?save.candy.run.mons:[]).map(mon=>String(mon?.src)));
 const mons=[],seen=new Set(),copies=new Set();
 for(const mon of save.mons.slice(0,100000)){
  const id=Number(mon?.id),level=Number(mon?.level??mon?.lv),uid=String(mon?.uid??'');
  if(!Number.isSafeInteger(id)||!finite(id,1,9999999)||!Number.isInteger(level)||!finite(level,1,100)||
   !uid||mon.lent||seen.has(uid)||busy.has(uid))continue;
  seen.add(uid);
  const entry={...combatProfile(mon,id,level),region:region(mon.reg)};
  const signature=JSON.stringify(entry);
  if(copies.has(signature))continue;
  copies.add(signature);
  mons.push(entry);
 }
 const link=save.link&&own(REGIONS,save.link.to)?{to:save.link.to,from:region(save.link.from)}:null;
 return {mons,link};
}
function arceusGroup(mon){
 const id=Number(mon?.id);
 return id===493||id>=49301&&id<=49317?(mon.shiny===true||mon.shiny===1?'shiny':'normal'):null;
}
function undergroundPlayer(save,now){
 const today=calendarDate(parisDay(now));
 const used=save.under?.day===today&&isObj(save.under.used)?save.under.used:{};
 const active=Array.isArray(save.under?.slots)?save.under.slots.slice(0,6):[];
 const arceusAway=new Set([
  ...active.flatMap(slot=>Array.isArray(slot?.mons)?slot.mons:[]),
  ...save.mons.filter(mon=>mon?.uid!=null&&own(used,mon.uid)&&used[mon.uid])
 ].map(arceusGroup).filter(Boolean));
 const busy=new Set((Array.isArray(save.candy?.run?.mons)?save.candy.run.mons:[]).map(mon=>String(mon?.src)));
 const link=save.link;
 const region=value=>value==='kanto2'?'johto':own(REGIONS,value)?value:'kanto';
 const badges=(Array.isArray(save.adv.badges)?save.adv.badges:[]).filter(x=>typeof x==='string'&&x.length<=80).slice(0,150);
 const mons=[],seen=new Set(),copies=new Map();
 for(const mon of save.mons.slice(0,100000)){
  const id=Number(mon?.id),level=Number(mon?.level??mon?.lv),uid=String(mon?.uid??'');
  if(mon?.lent||!Number.isSafeInteger(id)||!finite(id,1,9999999)||!Number.isInteger(level)||!finite(level,1,100)||!uid||seen.has(uid))continue;
  seen.add(uid);
  const group=arceusGroup(mon);
  if((own(used,uid)&&used[uid])||arceusAway.has(group)||busy.has(uid)||(link&&((region(mon.reg)===link.to)!==(region('sinnoh')===link.to))))continue;
  const profile={...combatProfile(mon,id,level),...(group?{arceusGroup:group}:{})};
  // Six bays of three is the largest set of simultaneous suggestions.
  const signature=JSON.stringify(profile),count=copies.get(signature)||0;
  if(count>=18)continue;
  copies.set(signature,count+1);
  mons.push(profile);
 }
 const themeKey=value=>typeof value==='string'&&/^[a-z]{1,24}$/.test(value)?value:null;
 const layout={extra:Number.isInteger(save.under?.extra)&&finite(save.under.extra,0,10)?save.under.extra:0,
  next:Array.from({length:6},(_,bay)=>themeKey(save.under?.next?.[bay])),
  active:active.map(slot=>({
   bay:Number.isInteger(slot?.bay)&&finite(slot.bay,0,5)?slot.bay:null,theme:themeKey(slot?.theme)
  })).filter((slot,index)=>isObj(save.under.slots[index]))};
 const best=Math.max(...[save.under?.top,save.under?.best].map(floor=>finite(floor,0,10000)?floor:0));
 const sent=save.under?.day===today&&finite(save.under.sent,0,100)?save.under.sent:0;
 return {version:UNDERGROUND_VERSION,day:today,badges,open:badges.includes('Forêt'),layout,best,sent,mons};
}
function undergroundFriendLoans(save,now,{owner,raw}={}){
 // The game stores its own friends cache. Keep account and Pokémon identifiers in this read only.
 if(typeof owner!=='string'||!owner||typeof raw!=='string'||raw.length>1000000)return null;
 let cache;try{cache=JSON.parse(raw);}catch{return null;}
 const today=parisDay(now);
 // The game's three-hour timer controls refreshes, while offers stay usable for the Paris day.
 if(cache?.user!==owner||!Array.isArray(cache.friends)||!finite(cache.at,parisMidnight(today),now))return null;
 const day=calendarDate(today);
 const used=new Set([
  ...[save.fl,save.under].flatMap(state=>state?.day===day&&isObj(state.used)?
   Object.keys(state.used).filter(key=>state.used[key]&&key.startsWith('f:')):[]),
  ...(Array.isArray(save.under?.slots)?save.under.slots.slice(0,6).flatMap(slot=>Array.isArray(slot?.team)?slot.team:[]):[])
 ]);
 const usage=new Map();
 for(const key of used){
  const lender=typeof key==='string'&&/^f:([\w-]{1,128}):/.exec(key)?.[1];
  if(lender)usage.set(lender,(usage.get(lender)||0)+1);
 }
 const mons=[],lenders=new Set();
 for(const friend of cache.friends.slice(0,100)){
  if(friend?.status!=='accepted'||typeof friend.uid!=='string'||!trainerId.test(friend.uid)||
   friend.uid.length>128||lenders.has(friend.uid)||!Array.isArray(friend.lend))continue;
  const group=lenders.size;
  lenders.add(friend.uid);
  const remaining=Math.max(0,3-(usage.get(friend.uid)||0));
  if(!remaining)continue;
  const seen=new Set();
  for(const mon of friend.lend.slice(0,12)){
   if(typeof mon?.u!=='string'||!trainerId.test(mon.u)||mon.u.length>128||
    !Number.isSafeInteger(mon.id)||!finite(mon.id,1,9999999)||
    !Number.isInteger(mon.level)||!finite(mon.level,1,100)||seen.has(mon.u)||used.has('f:'+friend.uid+':'+mon.u))continue;
   seen.add(mon.u);
   mons.push({...combatProfile(mon,mon.id,mon.level),
    ...(mon.shiny&&finite(mon.sb,0,100)?{shinyBonus:mon.sb/100}:{}),loan:{group,remaining}});
  }
 }
 const linkTo=own(REGIONS,save.link?.to)?save.link.to:null;
 return {until:parisMidnight(today+DAY),linkTo,mons};
}
/* Data minimization: capture only player summary, no raw save or account/token fields. */
function parsePlayer(raw,capturedAt=Date.now(),friendCache){
 if(typeof raw!=='string'||!raw||raw.length>20_000_000)return {ok:false,status:'Không thấy save local hoặc save quá lớn.'};
 let s;try{s=JSON.parse(raw);}catch{return {ok:false,status:'Không đọc được JSON save.'};}
 if(!isObj(s)||!isObj(s.adv)||!Array.isArray(s.mons)||!isObj(s.dex)||!Array.isArray(s.team))return {ok:false,status:'Schema save chưa tương thích (adv, mons, dex, team).'};
 const pension=Array.isArray(s.pension?.mons)?s.pension.mons.map(x=>x?.mon||x):[],under=Array.isArray(s.under?.slots)?s.under.slots.flatMap(x=>Array.isArray(x?.mons)?x.mons:[]):[];
 const boxes=[s.mons,pension,under],counts=safeObject(),teamIds=new Set(s.team.map(String)),seenUids=new Set();
 const record=(mon,pc)=>{
  const id=Number(mon?.id);if(mon?.lent||!Number.isSafeInteger(id)||id<=0||id>9999999)return;
  if(mon.uid!=null){const uid=String(mon.uid);if(seenUids.has(uid))return;seenUids.add(uid);}
  const row=counts[id]||(counts[id]={id,normal:0,shiny:0,level:0,rank:0,team:0});
  row[mon.shiny===true||mon.shiny===1?'shiny':'normal']++;
  if(finite(Number(mon.level??mon.lv),0,10000))row.level=Math.max(row.level,Number(mon.level??mon.lv));
  if(finite(Number(mon.rank),0,100))row.rank=Math.max(row.rank,Number(mon.rank));
  if(pc&&mon.uid!=null&&teamIds.has(String(mon.uid)))row.team++;
 };
 for(const [i,box] of boxes.entries())for(const mon of box.slice(0,100000))record(mon,i===0);
 const dex=safeObject();for(const [id,v] of Object.entries(s.dex)){if(/^\d{1,7}$/.test(id)&&isObj(v)&&Number(v.caught)>0)dex[id]=true;}
 const tracked=KNOWN.filter(r=>r.key);
 const containers=[s.items,s.bag,s.megaStones,s.mega?.stones,s.stones,s.mega].filter(isObj);
 // PokeCatch initializes mega and each color lazily on the first inventory read.
 // Preserve uncertainty for older saves that only expose alternative item stores.
 const stoneKeys=new Set(tracked.flatMap(({key})=>{
  const name=slug(key);
  return [name,'shiny'+name,name+'shiny','normal'+name,name+'normal'];
 }));
 const hasLegacyStones=s.megaStones!=null||s.stones!=null||
  containers.some(container=>Object.keys(container).some(key=>stoneKeys.has(slug(key))));
 const defaultEmpty=isObj(s.mega)||(s.mega==null&&!hasLegacyStones);
 function shape(value){
  if(value==null)return 'trống';
  if(Array.isArray(value))return 'mảng('+value.length+')';
  return isObj(value)?'bảng('+Object.keys(value).length+')':typeof value;
 }
 function inventoryShape(value){
  if(!isObj(value))return shape(value);
  const sample=Object.values(value)[0];
  return shape(value)+(sample===undefined?'':'/'+shape(sample));
 }
 const inventoryInfo=['mega '+shape(s.mega),'g '+inventoryShape(s.mega?.g),'s '+inventoryShape(s.mega?.s),
  ...['megaStones','stones','items','bag'].filter(key=>s[key]!=null).map(key=>key+' '+inventoryShape(s[key]))].join(' · ');
 function colorInventory(color){
  const value=s.mega?.[color];
  if(isObj(value))return value;
  return value==null&&defaultEmpty?{}:null;
 }
 const normalInventory=colorInventory('g');
 const shinyInventory=colorInventory('s');
 function inventoryKnows(inventory,key){
  if(!inventory)return false;
  // The game uses sparse inventories. An omitted key is empty only when its inventory exists.
  if(!own(inventory,key))return true;
  const pair=inventory[key];
  return Array.isArray(pair)&&pair.length>=2&&finite(pair[0],0,Infinity)&&finite(pair[1],0,Infinity);
 }
 const stones=safeObject();let recognizedInventory=0;
 function positive(v){return v===true||(typeof v==='number'&&v>0)||(isObj(v)&&typeof v.count==='number'&&v.count>0);}
 for(const r of tracked){let normal=false,shiny=false,seen=false;const key=slug(r.key);
  for(const container of containers){for(const [external,v] of Object.entries(container)){
   const k=slug(external);
   if(k===key){seen=true;if(isObj(v)){if(own(v,'normal')||own(v,'shiny')){normal=normal||positive(v.normal);shiny=shiny||positive(v.shiny);}else normal=normal||positive(v);}else normal=normal||positive(v);}
   else if(k==='shiny'+key||k===key+'shiny'){seen=true;shiny=shiny||positive(v);}
   else if(k==='normal'+key||k===key+'normal'){seen=true;normal=normal||positive(v);}
  }}
  // Mega inventory stores [available stones, stones used to evolve] per color.
  const normalPair=normalInventory?.[r.key];
  const shinyPair=shinyInventory?.[r.key];
  if(Array.isArray(normalPair)){seen=true;normal=normal||positive(normalPair[0]);}
  if(Array.isArray(shinyPair)){seen=true;shiny=shiny||positive(shinyPair[0]);}
  if(seen)recognizedInventory++;
  stones[r.key]={normal,shiny,seen,normalKnown:inventoryKnows(normalInventory,r.key),shinyKnown:inventoryKnows(shinyInventory,r.key),usedNormal:Array.isArray(normalPair)&&positive(normalPair[1]),usedShiny:Array.isArray(shinyPair)&&positive(shinyPair[1]),formNormal:!!counts[r.megaId]?.normal,formShiny:!!counts[r.megaId]?.shiny,registered:!!dex[r.megaId]};
 }
 const roam=[];for(const [id,r] of Object.entries(s.roam?.at||{})){if(/^\d{1,7}$/.test(id)&&finite(Number(r?.ch),0,10000)&&finite(Number(r?.until),0,9e15))roam.push({id,chapter:Number(r.ch),until:Number(r.until)});}
 const buff=s.buffs?.roam;
 const raidBoosts=buff&&!(buff.side==='from'&&s.link?.side==='to')
  ?[[buff.at??buff.until-8*HOUR,buff.until],buff.was].filter(range=>Array.isArray(range)&&finite(range[0])&&finite(range[1])&&range[0]<range[1]).map(range=>range.slice(0,2)):[];
 const unlocked=finite(Number(s.adv.unlocked),0,10000)?Number(s.adv.unlocked):null;
 const kalosLeagueDone=unlocked>100||(Array.isArray(s.adv.badges)&&s.adv.badges.includes('Maître Kalos'));
 const goldRoster=resourceRoster(s);
 const stoneSpots=safeObject(),battles=Math.max(0,Math.floor(Number(s.stats?.battles)||0));
 for(const {key,kind} of R.loop)if(kind==='spot'){
  const last=s.mega?.qb?.[key];
  const waiting=(isObj(s.mega?.wait)&&own(s.mega.wait,key))||s.mega?.spot?.key===key;
  const battlesLeft=finite(last,0,battles)?Math.max(0,15-(battles-last)):0;
  stoneSpots[key]={waiting,battlesLeft};
 }
 const underground=undergroundPlayer(s,capturedAt);
 const friendLoans=undergroundFriendLoans(s,capturedAt,friendCache);
 if(friendLoans)underground.friendLoans=friendLoans;
 return {ok:true,status:'Đã đọc save cục bộ',capturedAt,raidReader:RAID_VERSION,resourceRoster:goldRoster,underground,chapter:finite(Number(s.adv.chapter),0,10000)?Number(s.adv.chapter):null,unlocked,kalosLeagueDone,stoneSpots,mons:Object.values(counts).sort((a,b)=>a.id-b.id),dexCount:Object.keys(dex).length,registeredMegaIds:KNOWN.map(x=>x.megaId).filter(id=>dex[id]),stones,recognizedInventory,inventoryInfo,roam,raidBoosts};
}
function nameOf(id,model){return model?.names?.[id]||byId.get(Number(id))?.name||'#'+id;}
function pokemonRegion(id){
 const dex=byId.get(id)?.baseId??id;
 if(!Number.isInteger(dex)||dex<1||dex>721)return 'other';
 if(dex<=151)return 'kanto';
 if(dex<=251)return 'johto';
 if(dex<=386)return 'hoenn';
 if(dex<=493)return 'sinnoh';
 if(dex<=649)return 'unova';
 return 'kalos';
}
function stoneEvidence(player,record){
 const s=player?.stones?.[record.key];const mon=player?.mons?.find(m=>m.id===record.megaId);
 return {normal:!!(s?.normal||s?.usedNormal||s?.formNormal||mon?.normal),shiny:!!(s?.shiny||s?.usedShiny||s?.formShiny||mon?.shiny),stoneNormal:!!s?.normal,stoneShiny:!!s?.shiny,usedNormal:!!s?.usedNormal,usedShiny:!!s?.usedShiny,formNormal:!!(s?.formNormal||mon?.normal),formShiny:!!(s?.formShiny||mon?.shiny),registered:!!s?.registered||!!player?.registeredMegaIds?.includes(record.megaId),recognized:!!s?.seen};
}
function stoneOwnership(player,record){
 if(!player?.ok)return {normal:null,shiny:null};
 const stone=player.stones?.[record.key];
 const found=stoneEvidence(player,record);
 const hasMegaRoster=record.group==='legendary'&&Array.isArray(player.mons);
 return {
  normal:found.normal?true:stone?.normalKnown===true||hasMegaRoster?false:null,
  shiny:found.shiny?true:stone?.shinyKnown===true||hasMegaRoster?false:null
 };
}
function farmEmptyMessage(player,translate=text=>text){
 const unlocked=kalosFarmUnlocked(player);
 if(unlocked===null)return translate('Mở PokeCatch để đồng bộ tiến độ và túi Mega Stone.');
 if(unlocked===false)return translate('Vượt Liên đoàn Kalos để mở farm Mega Stone.');
 const states=R.loop.flatMap(record=>Object.values(stoneOwnership(player,record)));
 if(states.includes(null)){
  const counts=['normal','shiny'].map(color=>R.loop.filter(record=>stoneOwnership(player,record)[color]!==null).length);
  const detail=player.inventoryInfo||translate('Chưa nhận bản đọc mới từ tab game.');
  return translate('Chưa đủ dữ liệu Mega Stone. Đã xác định Normal ')+counts[0]+'/'+R.loop.length+
   translate(' và Shiny ')+counts[1]+'/'+R.loop.length+translate('. Cấu trúc túi đá: ')+detail;
 }
 if(!states.includes(false))return translate('Bạn đã có đủ đá Normal và Shiny trong Map Loop.');
 return translate('Hiện chưa có điểm farm đủ điều kiện cho các đá còn thiếu.');
}
const api={R,HOUR,DAY,ORIGINS,REGIONS,WEATHER,MAP_ART_VERSION,ENCOUNTER_VERSION,UNDERGROUND_VERSION,gameSeason,catchRecommendations,allowedAsset,assetBuild,isGameBuild,formatGameVersion,parseGameVersion,publicText,loadGameBuildVersion,findBootAssets,literal,parsePublicBundle,mapArtFor,clockHash,isRaidOpen,raids,makeRaidEvents,forecastWeather,matchRoute,checkCondition,nextConditionTime,activeConditionEnd,kalosFarmUnlocked,farmRecommendations,farmEmptyMessage,legendWeeks,parisDay,fetchLegendCalendar,phase,parsePlayer,nameOf,pokemonRegion,stoneEvidence,stoneOwnership};
api.RESOURCE_LOOP_VERSION=RESOURCE_LOOP_VERSION;
api.RAID_VERSION=RAID_VERSION;
root.MegaGame=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
