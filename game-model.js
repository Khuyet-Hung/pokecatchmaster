/* Poke catch master v2 — independent read-only data adapter and prediction functions.
   Game bundles are parsed only as bounded literals; never executed/evaluated.
   No game sprites, game engine, credentials, or complete save is stored. */
(function(root){
'use strict';
const R=root.MegaReference || (typeof require==='function'?require('./reference.js'):null);
const HOUR=3600000, DAY=24*HOUR, MAX_SOURCE=14_000_000;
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
const ENCOUNTER_VERSION=3;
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
 for(const mon of candidates(source,/\bPOKEDEX\s*=\s*\[/g,'[',2).find(Array.isArray)||[]){
  if(Number.isInteger(mon?.id))pokemon[mon.id]={baby:!!mon.baby,legendary:!!(mon.legendary||mon.mythical)};
 }
 const regions=candidates(source,/\bREGIONS\s*:\s*\[\s*\{\s*key\s*:/g,'[',3).find(Array.isArray)||[];
 const roamer=candidates(source,/MIN_LEVEL\s*:\s*100\s*,\s*WEATHER\s*:\s*\{/g,'{',3).find(isObj)||{};
 let inherited='kanto';const chapData=candidates(source,/\bCHAPTERS\s*:\s*\[/g,'[',3).find(x=>Array.isArray(x)&&x.length>10&&x.some(v=>Array.isArray(v?.steps)))||[];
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
 for(const a of [...candidates(source,/\bRAIDS\s*:\s*\[/g,'[',10),...candidates(source,/\[\s*\{\s*key\s*:\s*["']pidgeotite["']/g,'[',8)]){
  if(Array.isArray(a)){const matches=a.filter(x=>typeof x?.key==='string'&&R.raid.some(f=>f.key===x.key)&&finite(x.mega,1,1000000));if(matches.length>defs.length)defs=matches;}
 }
 const raidOverrides={};
 for(const d of defs)raidOverrides[d.key]={megaId:d.mega,...(typeof d.weather==='string'?{weather:d.weather}:{}),...(finite(d.gem,0,1)?{dropRate:d.gem}:{}),...(typeof d.shiny==='boolean'?{shinyOnly:d.shiny}:{})};
 const recognized=Boolean(config||wc||chapters.length||Object.keys(names).length);
 return {build:versions,gameVersion:parseGameVersion(source),readAt:Date.now(),recognized,encounterVersion:ENCOUNTER_VERSION,conditionIcons,habitats,encounters,evolutions,pokemon,mapArt:{...parseMapArt(source,translate),version:MAP_ART_VERSION},raidConfig:config?{window:config.EVENT,drop:config.GEM,shiny:config.SHINY,hashMarker:source.includes('mraid:')}:null,raidOverrides,weather:wc,chapters,roamingWeather:roamer,names,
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
function makeRaidEvents(model,now=Date.now(),hours=168){
 const d=model?.raidConfig||R.reference,defs=raids(model),start=Math.floor(now/HOUR),until=start+Math.max(1,Math.min(168,hours));const events=[];
 for(let slot=start;slot<=until;slot++)for(const r of defs)if(isRaidOpen(r.key,slot,d.window)){
  const startTime=slot*HOUR;events.push({id:'game:raid:'+r.key+':'+startTime,name:r.name,key:r.key,megaId:r.megaId,stone:r.stone,category:'raid',start:startTime,end:startTime+HOUR,location:'Chapter '+r.chapter+' · '+r.location,region:r.region,weather:r.weather,rate:r.dropRate,shinyRate:r.shinyRate,shinyOnly:r.shinyOnly,source:'game-forecast',configLive:!!model?.raidConfig});
 }
 return events;
}
function phase(ms,force=false){if(force)return 'day';const h=new Date(ms).getHours();return h<8||h>=20?'night':h<10?'morning':'day';}
function routeClimate(route,region,c){
 if(!route||route.indoor||!c)return null;
 let src=(typeof route.climate==='string'?c.climates[route.climate]:route.climate)||c.climates[route.bg];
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
 if(!oddRoll(i=>'ch'+ch.index+'|'+i,slot,c.chance,64))return {known:true,value:null,why:'Tính theo thời gian'};
 const weights={};
 for(const rr of ch.routes){const w=routeClimate(rr,ch.region,c);if(w)for(const [key,v] of Object.entries(w))weights[key]=(weights[key]||0)+v;}
 const available=Object.entries(Object.keys(weights).length?weights:ownClimate).filter(([key,v])=>v>0&&!(p==='night'&&c.types?.[key]?.daylight));
 if(!available.length)return {known:true,value:null,why:'Tính theo thời gian'};
 const total=available.reduce((sum,[,v])=>sum+v,0);const roll=clockHash(slot+'|ch'+ch.index)*total;let accumulated=0,selected=available[0][0];
 for(const [key,v] of available){accumulated+=v;if(roll<=accumulated){selected=key;break;}}
 const supports=k=>ownClimate[k]>0&&!(p==='night'&&c.types?.[k]?.daylight);
 const translated=Array.isArray(c.translate?.[selected])?c.translate[selected].find(supports):null;
 return {known:true,value:supports(selected)?selected:translated||null,why:'Tính theo thời gian'};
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
   if(slug(loc.place)==='friendsafari'||(Number.isInteger(player.unlocked)&&loc.chapter>player.unlocked+1))continue;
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
 return [...maps.values()].filter(map=>map.missingCount).sort((a,b)=>
  b.missingCount-a.missingCount||
  (b.until??Infinity)-(a.until??Infinity)||
  a.loc.chapter-b.loc.chapter||a.loc.place.localeCompare(b.loc.place)
 ).slice(0,3);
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
 const flags=new Set(state.indoor?[]:[state.phase,state.season,...(state.phase==='morning'?['day']:[]),...(state.weather?[state.weather]:[])]);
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
  if(!state.known&&!state.indoor&&Object.entries(habitat).some(([k,v])=>own(WEATHER,k)&&!['day','night','any'].includes(k)&&own(v,raw)))continue;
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
// Distinct missing species in public habitat tables; special encounters are excluded.
function catchRecommendations(model,player,now=Date.now()){
 const result={maps:[],skipped:0,reason:''};
 if(!player?.ok||!Array.isArray(player.mons)){result.reason='Mở hoặc tải lại PokeCatch để đồng bộ Pokémon và tiến độ.';return result;}
 if(!Number.isInteger(player.unlocked)){result.reason='Chưa xác định được các map đã mở. Hãy đồng bộ lại game.';return result;}
 if(model?.encounterVersion!==ENCOUNTER_VERSION||!Object.keys(model.habitats||{}).length){result.reason='Cần đồng bộ bảng Pokémon theo map. Bấm Đồng bộ sau khi tải lại tiện ích.';return result;}
 const owned=new Set(player.mons.filter(m=>m.normal>0||m.shiny>0).map(m=>m.id));
 const previous={};for(const [from,evos] of Object.entries(model.evolutions||{}))for(const evo of evos)if(Number.isInteger(evo?.to))previous[evo.to]={from:Number(from),level:evo.level};
 for(const ch of model.chapters||[]){
  if(ch.index>player.unlocked)continue;
  const targets=new Map(),all=new Set(),routes=[],pokemon=new Map();
  const currentPhase=phase(now,ch.day&&player.unlocked<=ch.index);
  const season=gameSeason(now).key;
  for(const route of ch.routes||[]){
   if(!route.wild)continue;
   const habitat=model.habitats[route.habitat];
   if(!habitat?.base||route.tide||route.veil||/friend-safari/.test(route.habitat)){result.skipped++;continue;}
   const indoor=typeof route.indoorOverride==='boolean'?route.indoorOverride:route.indoor||/^(cave|gym|pokecenter)/.test(route.bg)||route.areas?.length&&route.areas.every(a=>/cave|tunnel|tower|mansion|well|ruins|ice-path|underground|mt-moon/.test(a));
   const forecast=forecastWeather(model,ch,route,now,player);
   const potential=new Set(Object.keys(habitat.base));
   for(const [condition,values] of Object.entries(habitat)){
    if(['base','lv','allow'].includes(condition)||condition.startsWith('quest:')||!isObj(values))continue;
    for(const [id,value] of Object.entries(values))if(value>0)potential.add(id);
   }
   const normalized=id=>habitatSpecies(model,ch,route,habitat,Number(id),previous);
   const missing=[...new Set([...potential].map(normalized))].filter(id=>Number.isInteger(id)&&!owned.has(id));
   for(const id of missing)all.add(id);
   const state={phase:currentPhase,weather:forecast.value||'clear',season,known:forecast.known,indoor:!!indoor};
   const current=habitatPool(model,ch,route,habitat,previous,state);
   const available=[...current.keys()].filter(id=>!owned.has(id));
   for(const id of missing)if(!pokemon.has(id))pokemon.set(id,{id,available:false,rate:null,conditions:[],futureRate:null});
   const merge=(id,entry,active)=>{
    const mon=pokemon.get(id);if(!mon)return;
    if(active){mon.available=true;if(forecast.known||indoor)mon.rate=Math.max(mon.rate||0,entry.rate);}
    else mon.futureRate=Math.max(mon.futureRate||0,entry.rate);
    for(const keys of entry.conditions)if(!mon.conditions.some(c=>c.join('|')===keys.join('|')))mon.conditions.push(keys);
   };
   for(const [id,entry] of current)merge(id,entry,true);
   // Evaluate alternate conditions as conditional pools, not as a forecast.
   const phases=indoor?[currentPhase]:[...new Set([currentPhase,'day','night','morning'])];
   const weathers=indoor?[state.weather]:[...new Set([state.weather,...Object.keys(habitat).filter(k=>own(WEATHER,k)&&!['day','night','any'].includes(k))])];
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
   const weatherTargets=Object.entries(habitat).filter(([condition])=>condition in WEATHER&&!['day','night','any'].includes(condition)).map(([condition,values])=>({condition,ids:[...new Set(Object.entries(values).filter(([,w])=>w>0).map(([id])=>normalized(id)))].filter(id=>Number.isInteger(id)&&!owned.has(id))})).filter(entry=>entry.ids.length);
   routes.push({loc,available,missing,weatherTargets,weather:forecast.known?WEATHER[forecast.value]||forecast.value||'Clear':'Chưa rõ',phase:indoor?'Trong nhà':currentPhase});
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
  if(all.size)result.maps.push({loc:{chapter:ch.index+1,region:REGIONS[ch.region],place:ch.name},targets,missing:all,routes,pokemon});
 }
 result.maps.sort((a,b)=>b.targets.size-a.targets.size||b.missing.size-a.missing.size||a.loc.chapter-b.loc.chapter);
 return result;
}
/* Tuesday weekly prediction uses the Paris calendar and respects DST. */
function calendarParts(ms,tz='Europe/Paris'){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(ms);
 return Object.fromEntries(p.filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
}
function localMidnight(y,m,d,tz='Europe/Paris'){
 const desired=Date.UTC(y,m-1,d);let guess=desired;
 for(let i=0;i<4;i++){const a=calendarParts(guess,tz);const got=Date.UTC(a.year,a.month-1,a.day,a.hour,a.minute,a.second);guess+=desired-got;}
 return guess;
}
function legendWeeks(now=Date.now(),count=8){
 const p=calendarParts(now),today=Date.UTC(p.year,p.month-1,p.day),weekday=new Date(today).getUTCDay();
 let first=today+((2-weekday+7)%7)*DAY;
 const anchor=Date.UTC(2026,11,1);
 const out=[];
 for(let i=0;i<count;i++){const day=first+i*7*DAY,dt=new Date(day),endDate=new Date(day+DAY),rotation=((Math.floor((day-anchor)/(7*DAY))%8)+8)%8,boss=R.legendary[rotation];
  out.push({...boss,start:localMidnight(dt.getUTCFullYear(),dt.getUTCMonth()+1,dt.getUTCDate()),end:localMidnight(endDate.getUTCFullYear(),endDate.getUTCMonth()+1,endDate.getUTCDate()),source:'rotation-prediction'});
 }
 return out;
}

/* Data minimization: capture only player summary, no raw save or account/token fields. */
function parsePlayer(raw){
 if(typeof raw!=='string'||!raw||raw.length>20_000_000)return {ok:false,status:'Không thấy save local hoặc save quá lớn.'};
 let s;try{s=JSON.parse(raw);}catch{return {ok:false,status:'Không đọc được JSON save.'};}
 if(!isObj(s)||!isObj(s.adv)||!Array.isArray(s.mons)||!isObj(s.dex)||!Array.isArray(s.team))return {ok:false,status:'Schema save chưa tương thích (adv, mons, dex, team).'};
 const pension=Array.isArray(s.pension?.mons)?s.pension.mons.map(x=>x?.mon||x):[],under=Array.isArray(s.under?.slots)?s.under.slots.flatMap(x=>Array.isArray(x?.mons)?x.mons:[]):[];
 const boxes=[s.mons,pension,under],counts=safeObject(),teamIds=new Set(s.team.map(String)),seenUids=new Set();
 const record=(mon,pc)=>{
  const id=Number(mon?.id);if(!Number.isSafeInteger(id)||id<=0||id>9999999)return;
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
 const unlocked=finite(Number(s.adv.unlocked),0,10000)?Number(s.adv.unlocked):null;
 const kalosLeagueDone=unlocked>100||(Array.isArray(s.adv.badges)&&s.adv.badges.includes('Maître Kalos'));
 const stoneSpots=safeObject(),battles=Math.max(0,Math.floor(Number(s.stats?.battles)||0));
 for(const {key,kind} of R.loop)if(kind==='spot'){
  const last=s.mega?.qb?.[key];
  const waiting=(isObj(s.mega?.wait)&&own(s.mega.wait,key))||s.mega?.spot?.key===key;
  const battlesLeft=finite(last,0,battles)?Math.max(0,15-(battles-last)):0;
  stoneSpots[key]={waiting,battlesLeft};
 }
 return {ok:true,status:'Đã đọc save cục bộ',capturedAt:Date.now(),chapter:finite(Number(s.adv.chapter),0,10000)?Number(s.adv.chapter):null,unlocked,kalosLeagueDone,stoneSpots,mons:Object.values(counts).sort((a,b)=>a.id-b.id),dexCount:Object.keys(dex).length,registeredMegaIds:KNOWN.map(x=>x.megaId).filter(id=>dex[id]),stones,recognizedInventory,inventoryInfo,roam};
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
function farmEmptyMessage(player){
 const unlocked=kalosFarmUnlocked(player);
 if(unlocked===null)return 'Mở PokeCatch để đồng bộ tiến độ và túi Mega Stone.';
 if(unlocked===false)return 'Vượt Liên đoàn Kalos để mở farm Mega Stone.';
 const states=R.loop.flatMap(record=>Object.values(stoneOwnership(player,record)));
 if(states.includes(null)){
  const counts=['normal','shiny'].map(color=>R.loop.filter(record=>stoneOwnership(player,record)[color]!==null).length);
  const detail=player.inventoryInfo||'Chưa nhận bản đọc mới từ tab game.';
  return 'Chưa đủ dữ liệu Mega Stone. Đã xác định Normal '+counts[0]+'/'+R.loop.length+' và Shiny '+counts[1]+'/'+R.loop.length+'. Cấu trúc túi đá: '+detail;
 }
 if(!states.includes(false))return 'Bạn đã có đủ đá Normal và Shiny trong Map Loop.';
 return 'Hiện chưa có điểm farm đủ điều kiện cho các đá còn thiếu.';
}
const api={R,HOUR,DAY,ORIGINS,REGIONS,WEATHER,MAP_ART_VERSION,ENCOUNTER_VERSION,gameSeason,catchRecommendations,allowedAsset,assetBuild,isGameBuild,formatGameVersion,parseGameVersion,publicText,loadGameBuildVersion,findBootAssets,literal,parsePublicBundle,mapArtFor,clockHash,isRaidOpen,raids,makeRaidEvents,forecastWeather,matchRoute,checkCondition,nextConditionTime,activeConditionEnd,kalosFarmUnlocked,farmRecommendations,farmEmptyMessage,legendWeeks,phase,parsePlayer,nameOf,pokemonRegion,stoneEvidence,stoneOwnership};
root.MegaGame=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
