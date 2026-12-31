'use strict';
var extensionAPI=globalThis.browser||globalThis.chrome;
const G=MegaGame,C=MegaCore,V=MegaVisual,$=id=>document.getElementById(id);
const K={prefs:'megadesk_v2',player:'megadesk_game_player',model:'megadesk_game_model',link:'megadesk_game_link',status:'megadesk_game_status'};
const storage=extensionAPI?.storage?.local;
const {t,legacy}=MegaI18n;
const pages=()=>({
 raid:['','Mega Raid',t('7_day_schedule_check_mega_raid_requirements')],
 loop:['','Mega Loop',t('mega_stone_farming_locations_and_their_time')],
 catch:['','Pokédex Loop',t('top_3_unlocked_maps_with_the_most')],
 resources:['',t('resource_loop_title'),t('resource_loop_help')],
 legendary:['','Mega Legendary',t('weekly_boss_rotation_resets_on_tuesday_paris')],
 guides:['',t('guides'),t('search_by_pokemon_or_location_then_open')],
 underground:['','Underground',t('underground_estimate')],
 community:['',t('top_teams'),t('find_teams_for_catching_legendary_pokemon_share')],
 pokemon:['','Pokédex',t('teams_and_pokemon_synced_from_the_game')],
 collection:['','Mega Stones',t('track_your_mega_stones_and_owned_mega')],
 settings:['',t('settings'),t('game_connection_appearance_and_notifications')]
});
let data={},prefs={settings:{theme:'light',lead:5,alerts:false,legendAlerts:false,favoritesOnly:false,skipOwned:true,timezone:'Asia/Ho_Chi_Minh',graphics:true,spriteMode:'auto'},owned:{},favorites:{},notes:{},manual:[]},view='raid',q='',region='',weather='',onlyFav=false,hours=24,group='all',pokemonFilter='all';
let pageDirty=false;
let summaryText='';
let featuredRaidKey='';
let hideOwnedGuides=false;
let catchFilter='available';
let navigationOpen=false;
const interacting=()=>navigationOpen||(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)&&document.activeElement?.id!=='catch-filter')||!!document.querySelector('.raid-chooser[open],.guide-dialog[open],.resource-berry-picker [aria-expanded="true"]');
function n(tag,props={},...children){const e=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(v==null)continue;if(k==='class')e.className=v;else if(k==='checked')e.checked=!!v;else if(k==='value')e.value=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='text')e.textContent=v;else if(k==='style')Object.assign(e.style,v);else e.setAttribute(k,v);}for(const a of children.flat(Infinity))if(a!=null)e.append(a instanceof Node?a:document.createTextNode(String(a)));return e;}
const div=(cls,...c)=>n('div',{class:cls},...c);
const btn=(label,fn,cls='secondary')=>n('button',{class:cls,type:'button',onclick:fn},label);
const chip=(label,cls='')=>n('span',{class:'chip '+cls},label);
// Type colors declared by PokeCatch in its public TYPES catalogue.
const typeColors=Object.freeze({
 normal:'#A8A77A',fire:'#EE8130',water:'#6390F0',grass:'#7AC74C',electric:'#F7D02C',
 ice:'#96D9D6',fighting:'#C22E28',poison:'#A33EA1',ground:'#E2BF65',flying:'#A98FF3',
 psychic:'#F95587',bug:'#A6B91A',rock:'#B6A136',ghost:'#735797',dragon:'#6F35FC',
 dark:'#705746',steel:'#B7B7CE',fairy:'#D685AD'
});
function typeBadge(type){
 const key=String(type).toLowerCase();
 if(!Object.hasOwn(typeColors,key))return chip(type);
 return n('span',{class:'type-badge','data-type':key,style:{backgroundColor:typeColors[key]}},key[0].toUpperCase()+key.slice(1));
}
const muted=t=>n('span',{class:'muted'},t);
const graphics=()=>prefs.settings.graphics!==false;
const spriteFits=new Map();
function fitSprite(img,url){
 if(!spriteFits.has(url))spriteFits.set(url,(async()=>{
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('Sprite unavailable');
  const bitmap=await createImageBitmap(await response.blob());
  try{const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);return V.spriteFit(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);}finally{bitmap.close();}
 })().catch(()=>null));
 void spriteFits.get(url).then(fit=>{if(fit){Object.assign(img.style,fit);img.classList.add('sprite-fitted');}});
}
function assetImage(url,cls,size,label=''){
 if(!graphics()||!url)return null;
 const wrap=n('span',{class:cls+' asset-frame','aria-hidden':'true'});wrap.style.setProperty('--asset-size',size+'px');
 const fallback=n('span',{class:'asset-fallback',hidden:'',text:'—'});
 const img=n('img',{width:size,height:size,alt:'',loading:size>=86?'eager':'lazy',decoding:'async',referrerpolicy:'no-referrer',onload:()=>{if(cls.includes('pokemon-sprite'))fitSprite(img,url);},onerror:()=>{img.hidden=true;fallback.hidden=false;},src:url});
 if(label)wrap.setAttribute('title',label);
 wrap.append(img,fallback);return wrap;
}
function sprite(x,size=64,forceShiny){
 const mode=prefs.settings.spriteMode||'auto',id=x.megaId??x.id??x.baseId;
 const shiny=forceShiny??(mode==='shiny'||(mode==='auto'&&(x.shinyOnly===true||!!x.shiny&&!x.normal)));
 return assetImage(V.sprite(id,shiny),'pokemon-sprite'+(shiny?' shiny-sprite':''),size);
}
function compactTeam(team,catalogue,detailsId){
 const details=n('div',{class:'underground-mon-details',hidden:'',id:detailsId});
 const labels={hp:'HP',atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe'};
 const tiles=team.map(mon=>{
  const level='Lv. '+mon.level,rank='R'+mon.rank;
  const meta=[level,rank,mon.shiny?'Shiny':null,mon.borrowed?t('underground_borrowed_detail'):null].filter(Boolean).join(' · ');
  const tile=n('button',{type:'button',class:mon.borrowed?'underground-mon is-borrowed':'underground-mon','aria-expanded':'false','aria-controls':detailsId,
   'aria-label':mon.name+' · '+meta,onclick:()=>{
    const open=tile.getAttribute('aria-expanded')!=='true';
    for(const other of tiles)other.setAttribute('aria-expanded',String(open&&other===tile));
    details.hidden=!open;
    if(!open){details.replaceChildren();return;}
    const species=catalogue.species[mon.id]||MegaPokedexReference.pokemon.find(entry=>entry.id===mon.id);
    const stats=Object.entries(species?.stats||{}).filter(([key])=>Object.hasOwn(labels,key));
    details.replaceChildren(n('h3',{},mon.name),n('p',{class:'muted'},'#'+mon.id+' · '+meta),
     div('underground-cave-types',(species?.types||[]).map(typeBadge)));
    if(stats.length)details.append(n('dl',{class:'underground-stats','aria-label':t('underground_base_stats')},
     stats.map(([key,value])=>div('',n('dt',{},labels[key]),n('dd',{},value)))));
   }},
   n('span',{class:'underground-mon-rank'},rank),
   mon.shiny?n('span',{class:'underground-mon-shiny','aria-hidden':'true'}):null,
   sprite(mon,34,mon.shiny)||n('span',{class:'underground-no-art'},'#'+mon.id),
   n('span',{class:'underground-mon-level'},level));
  return tile;
 });
 const members=n('ul',{class:'underground-team'},tiles.map((tile,index)=>n('li',{},tile,
  team[index].borrowed?n('span',{class:'underground-mon-loan','aria-hidden':'true'},t('underground_borrowed')):null)));
 return {members,details};
}
function itemIcon(key,size=20){return assetImage(V.icon(key),'item-icon',size);}
function wx(label,cls=''){
 const [symbol,tone]=V.weather(label);
 return n('span',{class:'weather-chip wx-'+tone+' '+cls},n('span',{class:'wx-symbol','aria-hidden':'true'},symbol),label||'Clear');
}
function identity(x,sub,size=56){
 return div('mon-identity',sprite(x,size),div('mon-text',n('span',{class:'cell-main'},x.name),sub?n('span',{class:'cell-sub'},sub):null));
}
function stoneLabel(stone){return n('span',{class:'stone-label'},itemIcon('mega',16),stone||t('personal_schedule'));}

const player=()=>data[K.player]||null;
const storedModel=()=>data[K.model]||null;
function model(){const m=storedModel(),s=data[K.status];return s?.build&&s.build!==m?.build?null:m;}
const status=()=>data[K.status]||{};
const gameOpen=()=>player()?.ok&&Date.now()-(player()?.capturedAt||0)<90000;
function dt(ms,full=true){
 if(!Number.isFinite(ms))return '—';const zone=['Asia/Ho_Chi_Minh','UTC'].includes(prefs.settings.timezone)?prefs.settings.timezone:undefined;
 const parts=Object.fromEntries(new Intl.DateTimeFormat(MegaI18n.locale(),{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23',day:'2-digit',month:'2-digit'}).formatToParts(ms).map(p=>[p.type,p.value]));
 return parts.hour+':'+parts.minute+(full?' '+parts.day+'/'+parts.month:'');
}
function dateOnly(ms){return Number.isFinite(ms)?dt(ms).split(' ')[1]:'—';}
function raidTime(e){const first=dateOnly(e.start),last=dateOnly(e.end);return div('raid-time',n('span',{class:'cell-main'},dt(e.start,false)+'-'+dt(e.end,false)),n('span',{class:'cell-sub'},first===last?first:first+' → '+last));}
function raidLocation(e){return (e.location||t('personal_schedule')).replace(/\bCh\.\s*(\d+)/g,'Chapter $1');}
function locationFromRaid(event){
 const match=raidLocation(event).match(/^Chapter (\d+) · (.+)$/);
 const prefix=event.region?event.region+' ':'';
 const place=match?.[2]||raidLocation(event);
 return {
  chapter:match?Number(match[1]):null,
  region:event.region,
  place:prefix&&place.startsWith(prefix)?place.slice(prefix.length):place,
  scene:event.megaId===74481?'kalos-tour-maitrise':null
 };
}
function mapTitle(location){
 return megaMapTitle(location,storedModel());
}
const trainerHeadCache=new Map();
function trainerHead(source,width,height){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const context=canvas.getContext('2d');
 context.drawImage(source,0,0);
 const pixels=context.getImageData(0,0,width,height).data;
 let top=height,bottom=-1;
 for(let y=0;y<height;y++){
  for(let x=0;x<width;x++)if(pixels[(y*width+x)*4+3]>24){
   top=Math.min(top,y);bottom=y;
   break;
  }
 }
 if(bottom<top)return null;
 const headHeight=Math.max(1,Math.round((bottom-top+1)*0.37));
 let left=width,right=-1;
 for(let y=top;y<top+headHeight;y++){
  for(let x=0;x<width;x++)if(pixels[(y*width+x)*4+3]>24){
   left=Math.min(left,x);right=Math.max(right,x);
  }
 }
 const headWidth=right-left+1;
 const size=Math.max(headWidth,headHeight)+2;
 const crop=document.createElement('canvas');
 crop.width=size;crop.height=size;
 crop.getContext('2d').drawImage(canvas,left,top,headWidth,headHeight,Math.floor((size-headWidth)/2),Math.floor((size-headHeight)/2),headWidth,headHeight);
 return crop.toDataURL();
}
async function loadStaticPortrait(img,spriteId,sourceUrl){
 try{
  const response=await fetch('https://pokecatch-online.app/assets/trainers/'+spriteId+'.png',{credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)return;
  const bitmap=await createImageBitmap(await response.blob());
  try{
   const head=trainerHead(bitmap,bitmap.width,bitmap.height);
   if(head){
    trainerHeadCache.set(sourceUrl,head);
    img.src=head;
    img.hidden=false;
   }
  }finally{bitmap.close();}
 }catch{
  // Keep the empty frame hidden if the game has no downloadable portrait.
 }
}
function mapBanner(location,content,{compact=false,raid=false,tag='div',title}={}){
 const catalogue=storedModel();
 const keyName=String(location.place||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
 const key=location.chapter?location.chapter+':'+keyName:location.megaId?'mega:'+location.megaId:keyName;
 const art=graphics()?G.mapArtFor(catalogue,location):{};
 const referenceScene=graphics()?MegaMapReference.locations[key]:null;
 const scene=art.scene||(referenceScene?'assets/bg/scenes/'+referenceScene:null);
 const syncedChapter=catalogue?.mapArt?.version===G.MAP_ART_VERSION&&catalogue.chapters?.[location.chapter-1];
 const referencePortrait=graphics()&&!syncedChapter?MegaMapReference.portraits[location.chapter]:null;
 const portrait=art.portrait||referencePortrait||art.gym;
 const trainer=portrait?.sprite&&/^[\w-]+$/.test(portrait.sprite)?portrait.sprite:null;
 const origin='https://pokecatch-online.app/';
 const image=(src,className,label,fallback)=>n('img',{
  class:className,alt:'',title:label,loading:'lazy',decoding:'async',referrerpolicy:'no-referrer',
  crossorigin:fallback?'anonymous':null,
  onload:({currentTarget})=>{
   currentTarget.setAttribute('data-loaded','');
   if(!fallback||currentTarget.src!==src)return;
   try{
    const head=trainerHead(currentTarget,currentTarget.naturalWidth,currentTarget.naturalHeight);
    if(head){
     trainerHeadCache.set(src,head);
     currentTarget.src=head;
    }
   }catch{/* Leave the original still portrait visible if pixel access is unavailable. */}
  },
  onerror:({currentTarget})=>{
   currentTarget.hidden=true;
   if(fallback&&currentTarget.src===src)void loadStaticPortrait(currentTarget,fallback,src);
  },src:trainerHeadCache.get(src)||src
 });
 const face=trainer?image(origin+'assets/trainers/still/'+trainer+'.png','map-gym',portrait.name,trainer)
  :portrait?.pokemon?image(V.sprite(portrait.pokemon,portrait.shiny),'map-gym',t('chapter_pokemon')):null;
 return n(tag,{class:'map-banner'+(compact?' map-compact':'')+(raid?' map-raid':''),title},
  scene?image(origin+scene,'map-backdrop'):null,
  face?n('span',{class:'map-gym-frame'},face):null,
  div('map-copy',content));
}
const expandedMapDetails=new Set();
function mapDetails(loc,scope,status,detail){
 const key=JSON.stringify([scope,loc.chapter,loc.place]);
 const summary=mapBanner(loc,n('span',{class:'loop-location'},
  n('span',{class:'loop-place-name'},mapTitle(loc)),status,
  n('span',{class:'loop-location-chevron','aria-hidden':'true'},'▸')),
  {tag:'summary',compact:true});
 return n('details',{
  class:'location-map-details',open:expandedMapDetails.has(key)?'':null,
  ontoggle:({currentTarget})=>{
   if(!currentTarget.isConnected)return;
   if(currentTarget.open)expandedMapDetails.add(key);
   else expandedMapDetails.delete(key);
  }
 },summary,div('loop-map-detail',n('strong',{},loc.place),detail?n('span',{},detail):null));
}
function raidMap(event){
 const loc=locationFromRaid(event);
 return mapBanner(loc,n('span',{class:'cell-main'},loc.chapter?mapTitle(loc):loc.place),{raid:true});
}
function legendaryMap(event){
 return mapBanner({place:event.location,megaId:event.megaId},n('span',{class:'cell-main'},event.location));
}
function timer(ms,roundUp=false){const s=Math.max(0,(roundUp?Math.ceil:Math.floor)(ms/1000));return (s>=86400?Math.floor(s/86400)+'n ':'')+[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':');}
const timerNode=(ms,raid=false)=>n('span',{'data-time':ms,...(raid?{'data-raid-time':''}:{})},timer(ms-Date.now(),raid));
function tick(){const now=Date.now();$('clock').textContent=dt(now)+' · '+(prefs.settings.timezone==='Asia/Ho_Chi_Minh'?'UTC+7':prefs.settings.timezone==='UTC'?'UTC':t('device_time'));document.querySelectorAll('[data-time]').forEach(e=>e.textContent=timer(+e.dataset.time-now,e.hasAttribute('data-raid-time')));}
function notice(t='',bad=false){$('notice').textContent=t;$('notice').className='notice'+(bad?' error':'');}
function tooltipPosition(anchor,box,viewport){
 const left=Math.max(8,Math.min(anchor.left,viewport.width-box.width-8));
 const below=anchor.bottom+6;
 return {left:left+'px',top:Math.max(8,Math.min(below+box.height<=viewport.height-8?below:anchor.top-box.height-6,viewport.height-box.height-8))+'px',right:'auto',bottom:'auto'};
}
function positionHelp(tip){
 const bubble=tip.querySelector('.tooltip');if(!bubble)return;
 Object.assign(bubble.style,tooltipPosition(tip.getBoundingClientRect(),bubble.getBoundingClientRect(),{width:document.documentElement.clientWidth,height:document.documentElement.clientHeight}));
}
function help(text,symbol='ⓘ'){return n('span',{class:'help-tip',tabindex:'0',role:'note','aria-label':text,onmouseenter:e=>positionHelp(e.currentTarget),onfocus:e=>positionHelp(e.currentTarget)},n('span',{'aria-hidden':'true'},symbol),n('span',{class:'tooltip','aria-hidden':'true'},text));}
function metric(label,value,caption){return n('span',{class:'header-stat',title:caption||'',tabindex:'0','aria-label':label+': '+(value instanceof Node?value.textContent:value)+(caption?'. '+caption:'')},n('span',{class:'stat-label'},label+' '),n('strong',{class:'stat-value'},value));}
function headerMetrics(...items){$('header-stats').replaceChildren(...items);summaryText=items.map(e=>e.textContent).join(' · ');return null;}
function block(title,desc,body,extra){return div('panel',div('panel-head',div('panel-title',n('h2',{},title),desc?help(desc):null),extra),body);}
function empty(title,desc,action){return div('empty',n('h3',{},title),n('p',{},desc),action||btn(t('open_game'),openGame,'primary'));}
function tableRow(headers,cells,props){return n('tr',{...props,role:'row'},cells.map((cell,index)=>n('td',{role:'cell','data-label':headers[index]},cell)));}
function table(headers,rows,rowProps=[],className=''){
 return n('div',{class:('table-wrap '+className).trim(),tabindex:'0',role:'region','aria-label':t('results')},
  n('table',{role:'table'},
   n('thead',{role:'rowgroup'},n('tr',{role:'row'},headers.map(text=>n('th',{scope:'col',role:'columnheader'},text)))),
   n('tbody',{role:'rowgroup'},rows.map((cells,i)=>tableRow(headers,cells,rowProps[i])))));
}
function select(values,current,onchange){const e=n('select',{'aria-label':values[0]?.[1]||t('select'),onchange:ev=>onchange(ev.target.value)},values.map(([v,t])=>n('option',{value:v},t)));e.value=String(current);return e;}
const check=(label,checked,change)=>n('label',{class:'check-row'},n('input',{type:'checkbox',checked,onchange:e=>change(e.target.checked)}),n('span',{},label));
const field=(label,control,description)=>{control.id=control.id||'field-'+Math.random().toString(36).slice(2);return div('field',div('field-label',n('label',{for:control.id},label),description?help(description):null),control);};
const favor=(x)=>!!(prefs.favorites?.[C.keyOf(x.name)]||prefs.favorites?.[x.key]);
function fav(x){const b=btn(favor(x)?'★':'☆',()=>{const k=C.keyOf(x.name);prefs.favorites[k]=!favor(x);void save();},'star '+(favor(x)?'on':''));b.setAttribute('aria-label',(favor(x)?t('unpin'):t('pin_pokemon'))+x.name);b.setAttribute('title',favor(x)?t('unpin_2'):t('pin'));return b;}
function evidence(record){return G.stoneEvidence(player(),record);}
function isOwned(record){return G.stoneOwnership(player(),record);}
function stoneMechanic(x){
 if(x.group==='legendary')return t('legendary_raids_award_the_mega_form_directly');
 const owned=isOwned(x),state=owned.normal&&owned.shiny?t('you_have_both_normal_and_shiny_stones'):owned.normal?t('you_have_the_normal_stone_but_still'):owned.shiny?t('you_have_the_shiny_stone_but_still'):t('no_normal_or_shiny_stone_recorded');
 if(owned.normal===null||owned.shiny===null)return t('ownership_is_uncertain_open_pokecatch_to_sync');
 if(x.shinyOnly)return state+t('this_raid_only_drops_shiny_stones');
 if(G.R.loop.some(r=>r.key===x.key)){
  const rule=owned.normal&&owned.shiny?t('you_have_both_variants_so_this_stone'):owned.normal?t('the_next_drop_of_this_stone_is'):owned.shiny?t('the_next_drop_of_this_stone_is_2'):t('when_this_stone_drops_90_normal_10');
  return state+' '+rule+t('applies_to_regular_farming_and_team_spots');
 }
 if(x.sources?.length&&!x.sources.includes('chapter_raid'))return state+t('see_how_to_obtain_each_variant_below');
 return state+t('in_a_mega_raid_the_stone_matches');
}
function stoneStatuses(x,showState=false){
 const found=evidence(x),owned=isOwned(x);
 const status=(color,label)=>{
  const value=owned[color];
  let state=t('unknown');
  if(value===false)state=t('not_owned');
  if(value===true)state=x.group==='legendary'?t('owned'):found['stone'+label]?t('in_inventory'):t('evolved');
  const style=value===true?'active':value===null?'is-unknown':'';
  return n('span',{class:'chip ownership-chip '+style},label,n('span',{class:showState?null:'sr-only'},' · '+state));
 };
 return div('count-pills',status('normal','Normal'),status('shiny','Shiny'));
}
function match(x){return !q||JSON.stringify(x).toLowerCase().includes(q.toLowerCase());}
function filters(items=[],placeholder=t('search_pokemon_stones_or_maps')){
 return div('filters',n('input',{type:'search',placeholder,value:q,'aria-label':t('search'),oninput:e=>{q=e.target.value;renderRows();}}),...items);
}
function rerow(k,v){switch(k){case'region':region=v;break;case'weather':weather=v;break;case'group':group=v;break;case'pokemon':pokemonFilter=v;break;case'favorite':onlyFav=v;break;case'hours':hours=Number(v);break;}renderRows();}
function renderRows(){const e=$('rows');if(!e)return;if(view==='raid'){raidRows(e);return;}const funcs={loop:loopRows,pokemon:pokemonRows,collection:collectionRows,guides:guideRows};e.replaceChildren(funcs[view]?.()||div(''));}
function sourceBar(){
 const p=player(),m=model(),s=status();const live=gameOpen(),newBuild=s.latestBuild&&storedModel()?.build&&s.latestBuild!==storedModel().build;
 const connection=live?t('syncing'):p?.ok?t('progress_saved'):t('game_disconnected');
 const state=connection+(s.state==='stale'?t('the_last_update_failed'):'')+(newBuild?t('a_new_game_version_is_available'):'');
 $('source-status').className='connection-status '+(s.state==='stale'?'is-error':live?'is-live':'is-idle');
 $('source-status').replaceChildren(...[
   help(state+(summaryText?'. '+summaryText:'')+'. Raid: '+(m?.raidConfig?t('game_configuration'):t('reference_formula'))+t('weather_2')+(m?.weather&&m.chapters?.length?t('data_available'):t('data_incomplete'))+t('version')+(G.formatGameVersion(m?.gameVersion||m?.build)||t('not_received'))+(p?.ok?t('updated')+dt(p.capturedAt):t('open_the_game_to_sync_progress')),s.state==='stale'?t('sync_error'):connection),
   newBuild?chip(t('new_build'),'warn'):null,
 ].filter(Boolean));
}
function raidEvents(now=Date.now()){return [...G.makeRaidEvents(model(),now,168,player()),...(prefs.manual||[])].filter(e=>e.end>now).sort((a,b)=>a.start-b.start||a.name.localeCompare(b.name));}
let raidRefreshAt=Infinity;
function trackRaidTransition(events,now){
 const slotMs=model()?.weather?.slotMs||G.HOUR;
 raidRefreshAt=(Math.floor(now/slotMs)+1)*slotMs;
 for(const {start,end} of events)raidRefreshAt=Math.min(raidRefreshAt,start>now?start:end);
 for(const {until} of player()?.roam||[])if(until>now)raidRefreshAt=Math.min(raidRefreshAt,until);
}
const raidHeaders=()=>[t('opens_at'),'Boss / Mega Stone',t('location'),t('weather_drop_rate'),t('status'),t('pin')];
const raidRowSignatures=new WeakMap(),raidFeaturedSignatures=new WeakMap();
function raidBossCell(event,stone){
 return div('raid-boss-cell',identity(event,stoneLabel(event.stone)),stone?stoneStatuses(stone,true):null);
}
function raidEventPresentation(event){
 const loc=locationFromRaid(event),catalogue=storedModel();
 return [event,graphics(),prefs.settings.spriteMode,prefs.settings.timezone,mapTitle(loc),
  graphics()?G.mapArtFor(catalogue,loc):null,catalogue?.mapArt?.version];
}
function raidRows(container=null,now=Date.now(),all=raidEvents(now)){
 const events=all.filter(e=>e.start<now+hours*G.HOUR&&match(e)&&(!region||e.region===region)&&(!weather||e.weather===weather)&&(!onlyFav||favor(e)));
 const current=container?.firstElementChild;
 if(!events.length){
  if(current?.classList.contains('raid-empty'))return current;
  const message=div('raid-empty',empty(t('no_matching_raid_times'),t('try_a_different_filter_or_time_range'),btn(t('clear_filters'),()=>{q=region=weather='';onlyFav=false;render();})));
  container?.replaceChildren(message);
  return message;
 }
 const upcoming=new Set(events.filter(e=>e.start>now).slice(0,3)),nextStart=[...upcoming][0]?.start;
 const schedule=current?.classList.contains('raid-table')?current:table(raidHeaders(),[],[],'raid-table');
 const body=schedule.children[0].children[1],previous=new Map();
 for(const row of body.children){
  const signature=raidRowSignatures.get(row);
  if(!previous.has(signature))previous.set(signature,[]);
  previous.get(signature).push(row);
 }
 const rows=events.map(e=>{
  const active=e.start<=now,next=upcoming.has(e),first=next&&e.start===nextStart;
  const label=active?t('open_now'):first?t('next'):next?t('upcoming'):t('opening_soon');
  const stone=e.key?e:G.R.raid.find(raid=>raid.stone===e.stone);
  const found=stone?evidence(stone):null;
  const signature=JSON.stringify([raidEventPresentation(e),label,favor(e),stone?isOwned(stone):null,found?.stoneNormal,found?.stoneShiny]);
  const existing=previous.get(signature)?.shift();
  if(existing)return existing;
  const row=tableRow(raidHeaders(),[
   raidTime(e),raidBossCell(e,stone),raidMap(e),
   div('',e.weather?wx(e.weather):muted('—'),n('span',{class:'cell-sub'},e.rate!=null?(e.shinyOnly?'Shiny · ': '')+(e.rate*100).toFixed(1)+t('per_win'):t('manual_schedule'))),
   div('',chip(label,active?'active':next?'upcoming':''),div('cell-sub',timerNode(active?e.end:e.start,e.source==='game-forecast'))),fav(e)
  ],{class:active?'raid-live':first?'raid-upcoming raid-next':next?'raid-upcoming':''});
  raidRowSignatures.set(row,signature);
  return row;
 });
 if(schedule===current){
  const keep=new Set(rows);
  for(const row of [...body.children])if(!keep.has(row))row.remove();
  rows.forEach((row,index)=>{if(body.children[index]!==row)body.insertBefore(row,body.children[index]??null);});
 }else{
  body.append(...rows);
  container?.replaceChildren(schedule);
 }
 return schedule;
}
const raidKey=e=>e.source==='game-forecast'?e.id:JSON.stringify([e.name,e.start,e.end,e.megaId??e.id??null]);
function featuredRaids(all,now=Date.now()){
 const available=all.filter(e=>e.end>now),first=available.find(e=>e.start<=now)||available[0];
 const target=available.find(e=>raidKey(e)===featuredRaidKey)||first;
 const choices=target?available.filter(e=>target.start<=now?e.start<=now:e.start===target.start):[];
 featuredRaidKey=target?raidKey(target):'';
 return {choices,target};
}
function selectFeaturedRaid(key){
 featuredRaidKey=key;$('featured-raid').replaceChildren(raidFeatured());
 $('featured-raid').querySelector?.('summary')?.focus();
}
function raidFeatured(all=raidEvents(),now=Date.now(),current=null){
 const {choices,target}=featuredRaids(all,now),ongoing=target&&target.start<=now;
 const label=ongoing?t('open_now'):target?.start===all.find(e=>e.start>now)?.start?t('next'):t('selected');
 const signature=JSON.stringify([featuredRaidKey,label,choices.map(raidEventPresentation)]);
 if(current&&raidFeaturedSignatures.get(current)===signature)return current;
 const heading=div('raid-feature-heading',n('h2',{title:target?.name||''},target?.name||t('waiting_for_data')),choices.length>1?n('span',{class:'raid-choice-count'},choices.length+t('bosses_at_the_same_time'),n('span',{class:'raid-chevron','aria-hidden':'true'},'⌄')):null);
 const content=[div('hero-identity',target?sprite(target,64):null,div('hero-copy',heading,target?raidMap(target):n('p',{},t('no_matching_raids')),target?.weather?div('hero-weather',wx(target.weather)):null)),target?div('hero-sub',chip(label,ongoing?'active':'upcoming'),div('hero-timer',timerNode(ongoing?target.end:target.start,target.source==='game-forecast')),ongoing?t('ends_in'):t('starts_in')):null];
 if(choices.length<2){const hero=div('hero raid-feature-single',content);raidFeaturedSignatures.set(hero,signature);return hero;}
 const summary=n('summary',{class:'hero raid-feature-toggle','aria-label':t('choose_a_boss_at_this_time_selected')+target.name},content);
 const details=n('details',{class:'raid-chooser',onkeydown:e=>{if(e.key==='Escape'){e.currentTarget.open=false;summary.focus();}}},summary,
  div('raid-choice-list',choices.map(e=>n('button',{type:'button',class:'raid-choice'+(raidKey(e)===featuredRaidKey?' selected':''),'aria-pressed':String(raidKey(e)===featuredRaidKey),onclick:()=>selectFeaturedRaid(raidKey(e))},identity(e,stoneLabel(e.stone),48),div('raid-choice-meta',raidTime(e),e.weather?wx(e.weather):null),n('span',{class:'raid-choice-check','aria-hidden':'true'},raidKey(e)===featuredRaidKey?'✓':'')))));
 raidFeaturedSignatures.set(details,signature);
 return details;
}
function raidCaption(m){
 return t('schedule_calculated_from_the_game_formula_mega')+(m?.raidConfig?t('threshold')+(m.raidConfig.window*100).toFixed(1)+t('version_2')+(G.formatGameVersion(m.gameVersion||m.build)||t('unknown_2')):t('reference_threshold_7_5_the_current_version'));
}
function raidWeatherSelect(options){
 const field=select([['',t('all_weather')],...options.map(value=>[value,value])],weather,v=>rerow('weather',v));
 field.id='raid-weather';
 return field;
}
function raidPage(){
 const now=Date.now(),all=raidEvents(now),m=model();
 trackRaidTransition(all,now);
 return div('',n('div',{id:'featured-raid'},raidFeatured(all,now)),
 block(t('raid_schedule'),raidCaption(m),div('',filters([select([['24',t('24_hours')],['48',t('48_hours')],['168',t('7_days')]],String(hours),v=>rerow('hours',v)),select([['',t('all_regions')],...Object.values(G.REGIONS).map(v=>[v,v])],region,v=>rerow('region',v)),raidWeatherSelect([...new Set(G.raids(m).map(r=>r.weather))]),check(t('pinned_only'),onlyFav,v=>rerow('favorite',v))]),n('div',{id:'rows'},raidRows(null,now,all)))));
}
const expandedLoopCards=new Set();
// Measure the normal, aligned row without closing any native details elements.
function sizeLoopCards(grid){
 if(!grid?.isConnected)return;
 grid.classList.remove('has-expanded-card');
 if(!grid.querySelector('details[open]'))return;
 grid.classList.add('measure-collapsed');
 const gaps=Array.from(grid.children,card=>getComputedStyle(card.querySelector('.loop-footer')).marginTop);
 grid.classList.remove('measure-collapsed');
 Array.from(grid.children).forEach((card,i)=>card.style.setProperty('--footer-gap',gaps[i]));
 grid.classList.add('has-expanded-card');
}
window.addEventListener('resize',()=>sizeLoopCards(document.querySelector('[data-view="loop"] #rows .card-grid')));
function loopRows(){
 const now=Date.now(),rows=G.R.loop.filter(x=>match(x)&&(!onlyFav||favor(x))&&(!region||x.locations.some(l=>l.region===region))),m=model(),p=player();
 if(!rows.length)return empty(t('no_matches'),t('change_your_search_or_filters'),btn(t('clear_filters'),()=>{q=region='';onlyFav=false;render();}));
 const grid=div('card-grid',rows.map(x=>{
  const locations=x.locations.filter(l=>!region||l.region===region);
  const ranked=locations.map(loc=>{
   const condition=G.checkCondition(m,loc,now,p);
   const nextAt=condition.known&&!condition.available?G.nextConditionTime(m,loc,now,p):null;
   return {loc,condition,nextAt,rank:condition.available?0:nextAt??Infinity};
  }).sort((a,b)=>a.rank-b.rank||Number(b.condition.known)-Number(a.condition.known));
  const locationList=entries=>n('ul',{class:'loop-locations','aria-label':t('farming_locations')},
   entries.map(({loc,condition,nextAt})=>nodeLine(loc,condition,nextAt,now,x.key)));
  const extra=ranked.length-2;
  const extraLocations=extra>0?n('details',{
   class:'loop-more',open:expandedLoopCards.has(x.key)?'':null,
   ontoggle:({currentTarget})=>{
    if(!currentTarget.isConnected)return;
    if(currentTarget.open)expandedLoopCards.add(x.key);
    else expandedLoopCards.delete(x.key);
   }
  },n('summary',{},n('span',{class:'loop-show-more'},t('show')+extra+t('more_locations')),n('span',{class:'loop-show-less'},t('show_less'))),locationList(ranked.slice(2))):null;
  return div('data-card loop-card',div('card-head',identity(x,stoneLabel(x.stone),64),fav(x)),
   locationList(ranked.slice(0,2)),extraLocations,
   x.team?div('loop-team',n('span',{},t('required_team')),n('strong',{},x.team)):null,
   div('loop-footer',
    div('loop-drop',n('span',{},t('stone_drops')+Number((x.rate*100).toFixed(2))+'%'),help(t('estimated_rate_per_eligible_attempt_actual_drops'))),
    div('loop-owned',div('loop-owned-label',n('span',{},t('ownership')),help(stoneMechanic(x))),stoneStatuses(x))));
 }));
 grid.addEventListener('toggle',()=>sizeLoopCards(grid),true);
 return grid;
}
function nodeLine(loc,c,nextAt=null,now=Date.now(),cardKey=''){
 const cond=loc.condition||'any',timed=cond==='day'||cond==='night',weathered=!timed&&cond!=='any';
 const required=legacy(G.WEATHER[cond]||cond);
 let status=t('any_time'),detail=t('depends_on_the_encounter_and_unlock_requirements');
 if(cond!=='any'){
  status=!c.known?t('unknown_3'):timed?t('on_time'):t('correct_weather');
  if(c.known&&!c.available)status=nextAt?t('from')+dt(nextAt,dateOnly(nextAt)!==dateOnly(now)):t('conditions_unmet');
  if(timed)detail=required+' · '+(cond==='day'?'08:00–20:00':'20:00–08:00')+t('device_time_2');
  if(weathered)detail=!c.known?t('requires')+required+t('no_weather_data_for_this_location')
   :t('requires')+required+t('current_2')+(c.currentWeather||'Clear')+'.'+(!c.available&&!nextAt?t('no')+required+t('expected_in_the_next_7_days'):'');
 }
 const tone=c.available?'ready':c.known?'pending':'unknown';
 return n('li',{},mapDetails(loc,JSON.stringify(['loop',cardKey,cond]),n('span',{class:'loop-status '+tone},status),detail));
}
const expandedFarmMaps=new Set();
function farmRecommendationCard(map,now){
 const key=JSON.stringify([map.loc.region,map.loc.chapter,map.loc.place]);
 const count=map.missingCount+t('missing_stones');
 const end=map.until!=null?t('farm_until')+dt(map.until,dateOnly(map.until)!==dateOnly(now))
  :map.weatherLimited?t('no_change_expected_in_7_days'):t('any_time');
 const summary=n('summary',{class:'farm-summary'},
  mapBanner(map.loc,div('farm-summary-title',n('h3',{},megaFarmMapTitle(map.loc,storedModel())),
   n('span',{class:'farm-chevron','aria-hidden':'true'},'▸')),{compact:true}),
  div('farm-card-meta',n('span',{class:'farm-card-count'},count),n('span',{class:'farm-end'},end)));
 const sharedCharizard=map.targets.has('charizardite-x')&&map.targets.has('charizardite-y');
 const stones=[...map.targets.values()].map(({record,missing})=>{
  const rate=new Intl.NumberFormat(MegaI18n.locale(),{style:'percent',maximumFractionDigits:2}).format(record.rate);
  const sharedRoll=sharedCharizard&&record.key.startsWith('charizardite-');
  return n('li',{},sprite(record,44),
   div('farm-stone-name',stoneLabel(record.stone),record.team?n('small',{},t('team')+record.team):null),
   div('farm-stone-meta',n('strong',{},rate+(sharedRoll?t('shared_rolls'):'')),n('span',{class:'farm-missing'},t('missing')+missing.join(' + '))));
 });
 return n('details',{
  class:'farm-card',open:expandedFarmMaps.has(key)?'':null,
  ontoggle:({currentTarget})=>{
   if(!currentTarget.isConnected)return;
   if(currentTarget.open)expandedFarmMaps.add(key);
   else expandedFarmMaps.delete(key);
  }
 },summary,div('farm-detail',
  n('strong',{class:'farm-route'},map.loc.place),
  n('p',{class:'farm-reason'},t('currently_eligible_to_farm')+count+t('here_ties_favor_the_spot_that_stays')),
  div('farm-rate-label',t('estimated_drop_rate_per_eligible_attempt')),
  n('ul',{class:'farm-stones'},stones),
  sharedCharizard?n('p',{class:'farm-reason'},t('charizardite_x_and_y_share_a_drop')):null));
}
function farmHighlights(now=Date.now()){
 const p=player(),maps=G.farmRecommendations(model(),p,now);
 const explanation=t('ranks_spots_by_how_many_missing_stones');
 if(!maps.length)return block(t('best_spots_to_farm_now'),explanation,div('farm-empty',G.farmEmptyMessage(p,legacy)));
 return block(t('best_spots_to_farm_now'),explanation,div('farm-grid',maps.map(map=>farmRecommendationCard(map,now))));
}
function loopPage(){
 return div('',farmHighlights(),block(t('22_farming_targets'),t('locations_and_rates_are_estimates_day_and'),div('',filters([select([['',t('all_regions')],...Object.values(G.REGIONS).map(v=>[v,v])],region,v=>rerow('region',v)),check(t('pinned_only'),onlyFav,v=>rerow('favorite',v))]),n('div',{id:'rows'},loopRows()))));
}
const berryLabels={
 'berry-oran':'Oran','berry-pecha':'Pecha','berry-sitrus':'Sitrus','cheri-berry':'Cheri',
 'golden-razz-berry':'Golden Razz','bluk-berry':'Bluk','nanab-berry':'Nanab','enigma-berry':'Enigma',
 'pinap-berry':'Pinap','lansat-berry':'Lansat','starf-berry':'Starf','rowap-berry':'Rowap',
 'belue-berry':'Belue','pomeg-berry':'Pomeg'
};
const resourceIcons={money:'money',candy:'expCandy',berry:'berry'};
function resourceIcon(key){
 return assetImage(V.icon(key),key==='money'?'item-icon resource-money-icon':'item-icon',22);
}
const resourceGoals=['mixed','money','candy','berry'];
let resourceGoal=resourceGoals[0],resourceBerry='starf-berry',resourceMode='online';
function resourcePage(){
 const current=model(),progress=player(),unlocked=progress?.ok?progress.unlocked:null;
 const heading=n('span');
 const format=(value,options)=>new Intl.NumberFormat(MegaI18n.locale(),options).format(value);
 const berryTable=current?.resourceBerries;
 const berryOptions=Object.entries(berryLabels).filter(([key])=>
  berryTable?.entries.some(row=>row.key===key&&row.weight>0));
 if(berryOptions.length&&!berryOptions.some(([key])=>key===resourceBerry))resourceBerry=berryOptions[0][0];
 const results=div('resource-results');
 results.setAttribute('aria-live','polite');
 const goalIcon=n('span',{class:'resource-select-icon'},resourceIcon(resourceIcons[resourceGoal]));
 const goalSelect=select(resourceGoals.map(key=>[key,t('resource_goal_'+key)]),resourceGoal,value=>{
  resourceGoal=value;
  goalIcon.replaceChildren(...[resourceIcon(resourceIcons[value])].filter(Boolean));
  berryField.hidden=value!=='berry'||!berryOptions.length;
  closeBerryPicker();
  modeField.hidden=value==='berry';
  updateResults();
 });
 goalSelect.id='resource-goal';
 goalSelect.removeAttribute('aria-label');
 const berryChoices=n('div',{class:'resource-berry-options',id:'resource-berry-options',hidden:''});
 const berryButton=n('button',{type:'button',id:'resource-berry','aria-expanded':'false',
  'aria-controls':berryChoices.id,'aria-labelledby':'resource-berry-label resource-berry-value',onclick:()=>{
   if(!berryChoices.hidden){closeBerryPicker();return;}
   berryButton.setAttribute('aria-expanded','true');
   berryChoices.hidden=false;
   berryChoices.querySelector('[aria-pressed="true"]')?.focus();
  }});
 function closeBerryPicker(){
  berryChoices.hidden=true;
  berryButton.setAttribute('aria-expanded','false');
 }
 function showBerryChoice(){
  berryButton.replaceChildren(resourceIcon(resourceBerry)||document.createTextNode(''),
   n('span',{id:'resource-berry-value'},berryLabels[resourceBerry]),
   n('span',{class:'resource-berry-chevron','aria-hidden':'true'}));
 }
 showBerryChoice();
 const berryButtons=berryOptions.map(([key,label])=>n('button',{type:'button','aria-pressed':String(key===resourceBerry),
  onclick:()=>{
   resourceBerry=key;
   berryButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(berryOptions[i][0]===key)));
   showBerryChoice();
   closeBerryPicker();
   berryButton.focus();
   updateResults();
  }},resourceIcon(key),label));
 berryChoices.append(...berryButtons);
 const berryPicker=n('div',{class:'resource-berry-picker',onfocusout:event=>{
  if(!event.currentTarget.contains(event.relatedTarget))closeBerryPicker();
 },onkeydown:event=>{
  if(berryChoices.hidden)return;
  if(event.key==='Escape'){
   event.preventDefault();
   closeBerryPicker();
   berryButton.focus();
   return;
  }
  const index=berryButtons.indexOf(event.target);
  const next={ArrowDown:index+1,ArrowUp:index<0?berryButtons.length-1:index-1,Home:0,End:berryButtons.length-1}[event.key];
  if(next==null)return;
  event.preventDefault();
  berryButtons[Math.max(0,Math.min(next,berryButtons.length-1))]?.focus();
 }},berryButton,berryChoices);
 const berryField=n('div',{class:'field',hidden:resourceGoal!=='berry'||!berryOptions.length?'':null},
  n('label',{id:'resource-berry-label',for:berryButton.id},t('resource_goal_berry')),berryPicker);
 const modeSelect=select([['online',t('resource_gold_online')],['offline',t('resource_gold_offline')]],resourceMode,value=>{
  resourceMode=value;
  updateResults();
 });
 modeSelect.id='resource-mode';
 modeSelect.removeAttribute('aria-label');
 const modeField=n('div',{class:'field',hidden:resourceGoal==='berry'?'':null},
  n('label',{for:modeSelect.id},t('resource_gold_mode')),modeSelect);
 function card(row){
  const {chapter,league}=row;
  const regionName=G.REGIONS[chapter.region]||chapter.region;
  const title=league?t('resource_league',regionName):chapter.name;
  const place=row.routes?.[0]?.name||chapter.routes?.[0]?.name||chapter.name;
  const routeNames=[...new Set(row.routes?.map(route=>route.name))];
  let teamSection=null;
  if(row.team?.length){
   const team=row.team.map(mon=>({...mon,
    name:current.names?.[mon.id]||current.underground.species[mon.id]?.name||G.nameOf(mon.id,current)}));
   const {members,details}=compactTeam(team,current.underground,'resource-details-'+chapter.index);
   teamSection=div('resource-team',n('h4',{},t('resource_gold_team')),members,details);
  }
  const cell=(label,value,icon)=>div('',n('dt',{},label),n('dd',{},resourceIcon(icon),value));
  const amount=value=>format(value,{notation:'compact',maximumFractionDigits:2});
  const stats=resourceGoal==='berry'?[
   cell(t('resource_berries_lap'),format(row.score,{maximumFractionDigits:3}),resourceBerry)
  ]:[
   ...['money','candy','berry'].filter(key=>row[key]!=null).map(key=>
    cell(t('resource_rate_'+key),(key==='money'?'₽':'')+amount(row[key]),resourceIcons[key])),
   row.lap?cell(t('resource_lap_time'),format(row.lap,{maximumFractionDigits:1})+' s'):null,
   row.lapMoney!=null?cell(t('resource_gold_lap'),'₽'+amount(row.lapMoney)):null,
   row.lapCandy!=null?cell(t('resource_candy_lap'),amount(row.lapCandy)):null
  ];
  return n('article',{class:'data-card resource-card'},
   mapBanner({chapter:chapter.index+1,place,region:regionName},
    div('resource-card-title',n('h3',{},title),muted(league?t('resource_entire_league'):regionName)),{compact:true}),
   n('dl',{class:'resource-stats'},stats),
   teamSection,
   routeNames.length&&!(routeNames.length===1&&routeNames[0]===chapter.name)
    ?n('p',{class:'muted resource-route-list'},routeNames.join(' · ')):null);
 }
 let resultRequest=0;
 function updateResults(){
  const request=++resultRequest;
  const mixed=resourceGoal==='mixed';
  heading.textContent=t(mixed?'top_3_maps_to_farm_now':'resource_recommendations');
  if(!current?.chapters?.length||!Number.isInteger(unlocked)){
   results.replaceChildren(empty(t('resource_sync_title'),t('resource_sync_body')));
   return;
  }
  if(resourceGoal==='berry'&&!berryTable){
   results.replaceChildren(empty(t('resource_sync_title'),t('resource_missing_table')));
   return;
  }
  const now=Date.now();
  const options=MegaResourceLoop.conditions(current,now,resourceGoal,resourceMode);
  if(resourceGoal!=='berry'){
   const candy=resourceGoal==='candy',label=key=>t((mixed?'resource_mixed_':candy?'resource_candy_':'resource_gold_')+key);
   const note=n('p',{class:'muted resource-source'},label('source'));
   if(!current.resourceGold||!current.underground||!progress?.resourceRoster||
    ((candy||mixed)&&!current.resourceCandy)||(mixed&&!berryTable)){
    results.replaceChildren(empty(t('resource_sync_title'),label('sync')));
    return;
   }
   if(!progress.resourceRoster.mons.length){
    results.replaceChildren(note,n('p',{class:'farm-empty'},t('resource_gold_no_team')));
    return;
   }
   results.replaceChildren(note,n('p',{class:'farm-empty'},label('calculating')));
   MegaResourceLoop.plan(current,progress,options).then(rows=>{
    if(request!==resultRequest||!results.isConnected)return;
    results.replaceChildren(note,rows.length?div('resource-grid',rows.map(card)):
     n('p',{class:'farm-empty'},label('no_maps')));
   }).catch(()=>{
    if(request===resultRequest&&results.isConnected)results.replaceChildren(note,n('p',{class:'farm-empty'},label('error')));
   });
   return;
  }
  const rows=MegaResourceLoop.berryLoops(current.chapters,berryTable,unlocked,resourceBerry,options.phase,options.tide);
  results.replaceChildren(n('p',{class:'muted resource-source'},t('resource_berry_source',current.gameVersion||current.build)),
   rows.length?div('resource-grid',rows.slice(0,3).map(card)):n('p',{class:'farm-empty'},t('resource_no_berries')));
 }
 updateResults();
 return block(heading,null,div('resource-panel',
  div('resource-controls',div('field',n('label',{for:goalSelect.id},t('resource_goal')),
   div('resource-select',goalSelect,goalIcon)),modeField,berryField),results));
}
let legendCalendar=null,legendCalendarPending=false;
async function refreshLegendCalendar(){
 if(!storage||legendCalendarPending)return;
 legendCalendarPending=true;
 try{
  const calendar=await extensionAPI.runtime.sendMessage({type:'megadesk-legend-calendar'});
  if(JSON.stringify(calendar)!==JSON.stringify(legendCalendar)){
   legendCalendar=calendar;
   if(view==='legendary'){
    if(interacting())pageDirty=true;
    else render();
   }
  }
 }catch{/* Keep the current view if the extension worker is unavailable. */}
 finally{legendCalendarPending=false;}
}
function legendaryTeamsLink(boss,cls,includeBossName=false){
 const label=t('top_teams');
 return n('a',{href:'#community',class:cls,'aria-label':includeBossName?label+' · '+boss.name:null,onclick:event=>{
  if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  MegaCommunityUI.openMegaBoss(boss.megaId);
  setView('community');
 }},label);
}
function legendPage(){
 void refreshLegendCalendar();
 const now=Date.now(),[raid]=G.legendWeeks(now,1,legendCalendar);
 const active=raid.start<=now;
 const scheduled=new Set(raid.bosses.map(boss=>boss.megaId));
 const others=G.R.legendary.filter(boss=>!scheduled.has(boss.megaId)).sort((a,b)=>a.name.localeCompare(b.name,MegaI18n.locale()));
 const bossRow=boss=>n('li',{class:'legendary-boss-row'},
  n('div',{class:'legendary-boss-art','aria-hidden':'true'},mapBanner({place:boss.location,megaId:boss.megaId},sprite(boss,48))),
  div('legendary-boss-info',n('h3',{},boss.name),n('span',{class:'legendary-boss-location'},boss.location),
   div('chip-row',boss.types.map(typeBadge)),scheduled.has(boss.megaId)?stoneStatuses(boss):null),
  legendaryTeamsLink(boss,'legendary-boss-teams',true));
 const status=chip(t(active?'open_now':'next_week_s_boss'),active?'active':'upcoming');
 const countdown=div('hero-timer',timerNode(active?raid.end:raid.start));
 const timeLabel=t(active?'ends_in':'starts_in');
 const summary=raid.bosses.length>1
  ?div('hero legendary-week',
   div('legendary-week-header',status,div('hero-sub',countdown,timeLabel)),
   n('ul',{class:'legendary-boss-grid legendary-week-list',role:'list'},raid.bosses.map(bossRow)))
  :div('hero legendary-hero',
   div('hero-identity',raid.megaId?sprite(raid,64):null,div('hero-copy',n('h2',{},raid.name||t('legendary_awaiting_announcement')),raid.megaId?legendaryMap(raid):null,raid.megaId?stoneStatuses(raid):null)),
   div('hero-sub',status,countdown,timeLabel),
   legendaryTeamsLink(raid,'primary legendary-teams-link'));
 return div('',summary,
  n('section',{class:'legendary-roster','aria-labelledby':'legendary-roster-title'},
   n('h2',{id:'legendary-roster-title'},t(raid.megaId?'other_mega_legendary_bosses':'mega_legendary_bosses')),
   n('ul',{class:'legendary-boss-grid',role:'list'},others.map(bossRow))));
}
function pokemonRows(){
 const p=player();if(!p?.ok)return empty(t('no_progress_data'),p?.status||t('open_or_reload_the_game_to_sync'));
 const currentModel=model();
 const list=p.mons.map(x=>({...x,name:G.nameOf(x.id,currentModel)}))
  .filter(x=>match(x)&&(pokemonFilter==='all'||(pokemonFilter==='shiny'?x.shiny:x.team)))
  .sort((a,b)=>a.id-b.id);
 if(!list.length)return empty(t('no_matching_pokemon'),t('try_another_filter'),btn(t('clear_filters_2'),()=>{q='';pokemonFilter='all';render();}));
 const groups=new Map();
 for(const mon of list){
  const key=G.pokemonRegion(mon.id);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(mon);
 }
 return div('pokemon-regions',[...Object.keys(G.REGIONS),'other'].filter(key=>groups.has(key)).map(key=>{
  const mons=groups.get(key);
  return n('section',{class:'pokemon-region','data-region':key},
   div('pokemon-region-head',n('h3',{},G.REGIONS[key]||t('other')),n('span',{},mons.length+t('species'))),
   n('ul',{class:'pokemon-grid'},mons.map(pokemonCard)));
 }));
}
function pokemonCard(mon){
 const stats=['Normal '+mon.normal,'Shiny '+mon.shiny,mon.level?t('max_level')+mon.level:null,
  mon.rank?t('max_rank')+mon.rank:null,mon.team?t('in_team'):null].filter(Boolean).join(' · ');
 const showShiny=mon.shiny>0&&(pokemonFilter==='shiny'||!mon.normal||prefs.settings.spriteMode==='shiny');
 return n('li',{class:'pokemon-card',title:mon.name+' · '+stats},
  mon.shiny>0?n('span',{class:'pokemon-shiny',title:mon.shiny+' Shiny','aria-label':mon.shiny+' Shiny'},'✦',mon.shiny>1?' ×'+mon.shiny:''):null,
  sprite(mon,80,showShiny),n('span',{class:'pokemon-number'},'No. '+mon.id),
  n('strong',{class:'pokemon-name'},mon.name),
  n('span',{class:'pokemon-meta'},[mon.level?'Lv. '+mon.level:null,mon.rank?'Rank '+mon.rank:null,mon.team?t('in_team'):null].filter(Boolean).join(' · ')));
}
function catchCondition(key,forecast=false){
 const labels={clear:'Clear skies',sun:'Harsh sunlight',storm:'Thunderstorm',day:t('day'),night:t('night'),morning:t('morning'),any:t('any_time'),spring:t('spring'),summer:t('summer'),autumn:t('autumn'),winter:t('winter'),indoor:t('indoors'),quest:t('special_mission'),unknown:t('unknown_3')};
 const label=labels[key]||legacy(G.WEATHER[key]||key);
 const [symbol,weatherTone]=V.weather(key);
 const tone=key==='morning'?'sun':weatherTone;
 const icon=model()?.conditionIcons?.[key]||(key==='morning'?'🌅':symbol==='·'?null:symbol);
 return n('span',{class:'weather-chip condition-chip wx-'+tone,'data-condition':key,'data-forecast':forecast?'true':null},icon?n('span',{class:'game-condition-icon','aria-hidden':'true'},icon):null,label);
}
function catchMapBanner(map,content){
 const candidates=[map.loc,...map.routes.map(r=>r.loc)];
 const loc=candidates.find(loc=>G.mapArtFor(model(),loc).scene||MegaMapReference.locations[loc.chapter+':'+String(loc.place).toLowerCase().replace(/[^a-z0-9]/g,'')])||map.loc;
 return mapBanner(loc,content,{compact:true});
}
function catchMapConditions(map){
 const conditions=new Map();
 for(const route of map.routes){
  if(route.phase==='indoor')continue;
  const weather=route.forecast||route.weather;
  if(!route.forecast||!conditions.has(weather))conditions.set(weather,!!route.forecast);
  conditions.set(route.phase,false);
 }
 conditions.set(map.season,false);
 return div('chip-row catch-conditions',[...conditions].map(([key,forecast])=>catchCondition(key,forecast)));
}
function catchPokemonList(map,m){
 const mons=[...map.pokemon.values()].filter(mon=>catchFilter==='all'||(catchFilter==='pending'?!mon.available:mon.available));
 if(!mons.length)return n('p',{class:'catch-empty'},catchFilter==='pending'?t('no_pokemon_awaiting_conditions'):t('no_matching_pokemon_2'));
 mons.sort((a,b)=>Number(b.available)-Number(a.available)||(b.rate??b.futureRate??0)-(a.rate??a.futureRate??0)||a.id-b.id);
 const percent=value=>new Intl.NumberFormat(MegaI18n.locale(),{style:'percent',maximumFractionDigits:2}).format(value);
 return n('ul',{class:'catch-targets'},mons.map(mon=>n('li',{class:mon.available?'':'catch-pending'},sprite({id:mon.id},40,false),
  div('catch-mon-copy',n('strong',{},G.nameOf(mon.id,m)),
   div('catch-mon-conditions',mon.conditions.length?mon.conditions.map((keys,index)=>n('span',{class:'catch-condition-alternative'},index?muted(t('or')):null,keys.map(key=>catchCondition(key)))):catchCondition('unknown'))),
  div('catch-mon-rate',n('span',{},mon.available?t('conditions_met'):t('waiting_for_conditions')),
   n('strong',{},(mon.available?mon.rate:mon.futureRate)!=null?t('up_to')+percent(mon.available?mon.rate:mon.futureRate):t('rate_unknown')),
   mon.available?null:n('small',{},t('when_eligible'))))));
}
function catchPage(){
 const now=Date.now(),m=model(),p=player(),ranking=G.catchRecommendations(m,p,now);
 if(ranking.reason)return empty(t('not_enough_data_for_map_recommendations'),legacy(ranking.reason),btn(t('sync'),refresh,'primary'));
 const top=ranking.maps.filter(map=>map.targets.size>0).slice(0,3);
 const cards=top.map((map,index)=>{
  const key='catch:'+map.loc.chapter;
  return n('details',{class:'farm-card catch-card',open:expandedFarmMaps.has(key)?'':null,ontoggle:({currentTarget})=>{
   if(!currentTarget.isConnected)return;
   if(currentTarget.open)expandedFarmMaps.add(key);else expandedFarmMaps.delete(key);
  }},n('summary',{class:'farm-summary'},
   catchMapBanner(map,div('farm-summary-title',n('h3',{},'#'+(index+1)+' · '+mapTitle(map.loc)),n('span',{class:'farm-chevron','aria-hidden':'true'},'▸'))),
   div('farm-card-meta',n('strong',{},map.targets.size+t('species_available_now')),muted(map.missing.size+t('missing_species_on_this_map')))),
  div('farm-detail',
   catchMapConditions(map),catchPokemonList(map,m)));
 });
 const filter=select([['available',t('available_now')],['pending',t('conditions_unmet_2')],['all',t('all_missing_pokemon')]],catchFilter,value=>{catchFilter=value;refreshDashboard();});
 filter.id='catch-filter';
 filter.setAttribute('aria-label',t('pokemon_to_show'));
 return div('catch-page',block(t('top_3_maps_to_farm_now'),null,
  div('catch-results',top.length?div('farm-grid',cards):empty(t('no_suitable_maps_right_now'),t('check_again_when_the_time_phase_or'))),
  n('label',{class:'catch-filter'},n('span',{},t('show_2')),filter)),
  div('catch-comparison',block(t('compare_unlocked_maps'),null,
   ranking.maps.length?table(['Map',t('available_now'),t('total_missing_species'),t('current_conditions')],ranking.maps.map(map=>[
    catchMapBanner(map,n('strong',{},mapTitle(map.loc))),
    chip(map.targets.size+t('species'),map.targets.size?'active':''),map.missing.size+t('species'),
    catchMapConditions(map)
   ]),[],'catch-table'):muted(t('you_have_all_pokemon_in_the_available')))));
}
function pokemonPage(){
 const p=player(),total=p?.ok?p.mons.reduce((a,x)=>a+x.normal+x.shiny,0):'—',shiny=p?.ok?p.mons.reduce((a,x)=>a+x.shiny,0):'—';
 return div('',headerMetrics(metric('Pokémon',total,t('pokemon_synced_from_your_team_pc_day')),metric('Shiny',shiny,t('total_shiny_pokemon_synced')),metric('Pokédex',p?.ok?p.dexCount:'—',t('number_of_registered_pokedex_species'))),block(t('pokemon_collection'),p?.ok?t('updated_2')+dt(p.capturedAt)+t('chapter_join')+(p.chapter==null?'—':p.chapter+1)+t('unlock_level')+(p.unlocked==null?'—':p.unlocked+1):t('sync_while_the_game_is_open'),div('',filters([select([['all',t('all')],['shiny',t('has_shiny')],['team',t('in_team')]],pokemonFilter,v=>rerow('pokemon',v))],t('search_by_name_or_id')),n('div',{id:'rows'},pokemonRows()))),null);
}
let selectedStone=null,stoneColor='normal';
const storyStones=()=>({
 venusaurite:t('ch_86_at_sycamore_s_lab_choose'),
 'charizardite-x':t('ch_86_at_sycamore_s_lab_choose_2'),
 'charizardite-y':t('ch_86_at_sycamore_s_lab_choose_3'),
 blastoisinite:t('ch_86_at_sycamore_s_lab_choose_4'),
 mawilite:t('ch_87_at_connecting_cave_defeat_mega'),
 lucarionite:t('ch_90_at_the_tower_of_mastery'),
 tyranitarite:t('ch_96_at_victory_road_defeat_mega')
});
const otherStoneSources=()=>({
 alakazite:['Lumiose City · Game Corner',t('play_coin_pusher_after_the_kalos_league')],
 kangaskhanite:['Day Care',t('hatch_a_kangaskhan_of_the_variant_that')],
 gardevoirite:['Underground',t('own_a_final_form_gardevoir_at_rank')],
 salamencite:['Underground',t('own_a_final_form_salamence_at_rank')],
 garchompite:['Underground',t('own_a_final_form_garchomp_at_rank')],
 metagrossite:['Battle Tower',t('reach_floor_165_for_normal_or_floor')],
 audinite:['Day Care',t('place_a_matching_audino_in_day_care')]
});
function collectionRefs(){
 const raids=G.raids(model());
 return [...G.R.stones.map(stone=>{
  const raid=raids.find(r=>r.key===stone.key),loop=G.R.loop.find(r=>r.key===stone.key);
  const sources=[raid?'chapter_raid':null,loop?'loop':null,stone.source].filter(Boolean);
  return {...stone,megaId:raid?.megaId??stone.megaId,raid,loop,sources};
 }),...G.R.legendary.map(x=>({...x,group:'legendary'}))];
}
function stoneSources(x){
 if(x.group==='legendary')return [legendaryMap(x),muted(t('obtain_the_mega_form_directly_from_a'))];
 const entries=[];
 if(x.raid&&(!x.raid.shinyOnly||stoneColor==='shiny')){
  entries.push(mapBanner({...x.raid,place:x.raid.location,scene:x.raid.shinyOnly?'kalos-tour-maitrise':null},
   div('',n('strong',{},'Mega Raid · '+x.raid.location),n('span',{class:'cell-sub'},[x.raid.weather,Number((x.raid.dropRate*100).toFixed(2))+t('per_win_2')].join(' · ')))));
 }
 if(x.loop){
  entries.push(...x.loop.locations.map(loc=>{
   const requirement=legacy(G.WEATHER[loc.condition||'any']||loc.condition);
   return mapBanner(loc,div('',n('strong',{},mapTitle(loc)),n('span',{class:'cell-sub'},loc.place+' · '+requirement+(x.loop.team?t('team_2')+x.loop.team:''))),{compact:true});
  }));
 }
 const story=storyStones()[x.key];
 if(stoneColor==='normal'&&story)entries.push(div('stone-source-row',n('strong',{},t('story')),muted(story)));
 const source=otherStoneSources()[x.key]||(x.sources?.includes('geode')?['Underground · Supreme Geode',t('after_the_kalos_league_open_a_supreme')]:null);
 if(source)entries.push(div('stone-source-row',n('strong',{},source[0]),muted(source[1])));
 return entries.length?entries:[muted(t('no_known_source_for_this_stone_variant'))];
}
function stoneDetail(x){
 const capital=stoneColor==='shiny'?'Shiny':'Normal',k=C.keyOf(x.name);
 return div('stone-detail',
  div('stone-detail-main',sprite(x,132,stoneColor==='shiny'),div('stone-detail-info',
   div('stone-detail-title',n('h3',{},x.name),fav(x)),
   n('div',{class:'chip-row'},(x.types||[]).map(typeBadge)),
   div('stone-detail-state',stoneLabel(x.stone),help(stoneMechanic(x))),
   stoneStatuses(x),
   n('input',{type:'text',placeholder:t('notes'),value:prefs.notes[k]||'','aria-label':t('notes_for')+x.name,onchange:ev=>{prefs.notes[k]=ev.target.value;void save(false);}}))),
  div('stone-sources',n('h4',{},x.group==='legendary'?t('encounter_location'):t('how_to_get_it')+capital),stoneSources(x)));
}
function collectionRows(){
 const refs=collectionRefs();
 const entries=refs.filter(x=>match(x)&&(!onlyFav||favor(x))&&(group==='all'||(group==='legendary'?x.group==='legendary':x.sources?.includes(group==='raid'?'chapter_raid':group))));
 if(!entries.length)return empty(t('no_matching_stones'),t('try_another_filter_2'),btn(t('clear_filters'),()=>{q='';group='all';onlyFav=false;render();}));
 const picked=entries.find(x=>x.megaId===selectedStone)||entries[0];
 const slot=x=>{
  const owned=isOwned(x)[stoneColor],selected=x===picked;
  return n('button',{type:'button',id:'stone-slot-'+x.megaId,class:'stone-slot'+(owned?' is-owned':'')+(selected?' is-selected':''),
   'aria-pressed':String(selected),onclick:()=>{selectedStone=x.megaId;renderRows();$('stone-slot-'+x.megaId)?.focus({preventScroll:true});}},
   n('span',{class:'stone-slot-art'},sprite(x,40,stoneColor==='shiny'),owned?n('span',{class:'stone-slot-check','aria-label':t('owned_2')},'✓'):null),
   n('span',{class:'stone-slot-name'},x.group==='legendary'?x.name:x.stone));
 };
 const regular=entries.filter(x=>x.group!=='legendary'),legendary=entries.filter(x=>x.group==='legendary');
 const totals=refs.filter(x=>x.group!=='legendary');
 const progress=color=>{
  const states=totals.map(x=>isOwned(x)[color]);
  const confirmed=states.filter(value=>value===true).length;
  if(states.includes(null))return confirmed?confirmed+t('confirmed'):t('unknown');
  return confirmed+' / '+states.length;
 };
 return div('stone-collection',
  div('stone-color-tabs',['normal','shiny'].map(color=>n('button',{type:'button',id:'stone-tab-'+color,'aria-pressed':String(stoneColor===color),
   onclick:()=>{selectedStone=picked.megaId;stoneColor=color;renderRows();$('stone-tab-'+color)?.focus({preventScroll:true});}},
   color==='normal'?'Normal':'Shiny',n('span',{},progress(color))))),
  stoneDetail(picked),
  regular.length?div('stone-grid',regular.map(slot)):null,
  legendary.length?div('stone-legendary',n('h3',{},'Legendary Mega'),div('stone-grid',legendary.map(slot))):null);
}
function collectionPage(){
 return block(t('mega_stone_collection'),t('select_a_slot_to_see_how_to'),div('',
  filters([select([['all',t('all_sources')],['raid','Mega Raid'],['loop','Mega Loop'],['legendary','Mega Legendary']],group,v=>rerow('group',v)),check(t('pinned_only'),onlyFav,v=>rerow('favorite',v))],t('search_mega_stones_or_pokemon')),
  n('div',{id:'rows'},collectionRows())));
}
const guideLibrary=MegaGuideReference.guides;
function normalizeGuideSearch(value){
 return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim();
}
function matchingGuides(query){
 const terms=normalizeGuideSearch(query).split(/\s+/).filter(Boolean);
 return guideLibrary.filter(guide=>{
  const translated=MegaI18n.guide(guide);
  const text=normalizeGuideSearch([
   translated.name,translated.map,guide.name,guide.map,guide.region,...guide.aliases,
   ...guide.pokemon.map(pokemon=>pokemon.name+' '+pokemon.id)
  ].join(' '));
  return terms.every(term=>text.includes(term));
 });
}
function guideOwned(guide,p){
 if(!p?.ok||!Array.isArray(p.mons))return false;
 const ids=guide.ownershipIds||[guide.targetId];
 return ids.length>0&&ids.every(id=>p.mons.some(mon=>mon.id===id&&
  (guide.shiny===true?mon.shiny>0:mon.normal>0||mon.shiny>0)));
}
function guideRows(){
 const p=player();
 const guides=matchingGuides(q).filter(guide=>(!region||guide.region===region)&&(!hideOwnedGuides||!guideOwned(guide,p))).map(MegaI18n.guide);
 if(!guides.length)return empty(t('no_guides_found'),t('try_changing_your_search_or_filters'),btn(t('clear_filters'),()=>{q=region='';hideOwnedGuides=false;render();}));
 return div('guide-results',
  hideOwnedGuides&&(!p?.ok||!Array.isArray(p.mons))?div('guide-filter-status',t('sync_your_pokemon_to_identify_completed_guides')):null,
  div('guide-grid',guides.map(guide=>n('button',{
  type:'button',class:'guide-result','aria-label':t('guide_to_1_at_2',guide.name,guide.map),
  onclick:()=>openGuide(guide.id)
 },sprite({id:guide.targetId},56,guide.shiny===true),
 div('guide-result-copy',n('strong',{},guide.name),n('span',{},guide.region+' · '+guide.map)),
 n('span',{class:'guide-result-steps'},guide.steps.length+t('steps')),
 n('span',{class:'guide-result-arrow','aria-hidden':'true'},'→')))));
}
function guidesPage(){
 return div('guide-page',filters([
  select([['',t('all_regions_2')],...Object.values(G.REGIONS).map(name=>[name,name])],region,value=>rerow('region',value)),
  check(t('hide_owned'),hideOwnedGuides,value=>{hideOwnedGuides=value;renderRows();})
 ],t('search_pokemon_or_map_names')),n('div',{id:'rows','aria-live':'polite'},guideRows()));
}
function guideVisual(guide,step){
 if(step.pokemon){
  const many=step.pokemon.length>3;
  const size=many?48:step.pokemon.length===1?88:72;
  return n('div',{class:'guide-pokemon-row'+(many?' is-many':''),tabindex:many?'0':null,
   'aria-label':many?t('related_pokemon'):null},step.pokemon.map(id=>{
    const pokemon=guide.pokemon.find(pokemon=>pokemon.id===id);
    return n('figure',{},sprite(pokemon,size,step.shiny===true),n('figcaption',{},pokemon.name));
   }));
 }
 return div('guide-route',step.places.map((place,index)=>[
  index?n('span',{class:'guide-route-arrow','aria-hidden':'true'},'→'):null,
  n('span',{class:'guide-place'},place)
 ]));
}
function openGuide(id){
 const entry=guideLibrary.find(guide=>guide.id===id);
 if(!entry)return;
 const guide=MegaI18n.guide(entry);
 const dialog=$('guide-dialog');
 let current=0;
 const count=n('span',{class:'guide-count'});
 const close=btn('×',()=>dialog.close(),'guide-close');
 close.setAttribute('aria-label',t('close_guide'));
 const heading=n('h3',{id:'guide-step-title'});
 const detail=n('p',{class:'guide-detail'});
 const visual=div('guide-visual');
 const previous=btn(t('back'),()=>showStep(current-1),'secondary');
 const next=btn(t('next_2'),()=>showStep((current+1)%guide.steps.length),'primary');
 const tabs=guide.steps.map((step,index)=>n('button',{
  type:'button',class:'guide-step-tab',onclick:()=>showStep(index),
  'aria-label':t('step')+(index+1)+' · '+step.label
 },step.label));
 function showStep(index){
  current=Math.max(0,Math.min(index,guide.steps.length-1));
  const step=guide.steps[current];
  count.textContent=t('step')+(current+1)+' / '+guide.steps.length;
  heading.textContent=step.title;
  detail.textContent=step.detail;
  visual.replaceChildren(...(step.pokemon||step.places?[guideVisual(guide,step)]:[]));
  previous.disabled=current===0;
  next.textContent=current===guide.steps.length-1?t('start_over'):t('next_2');
  tabs.forEach((tab,index)=>{
   if(index===current)tab.setAttribute('aria-current','step');
   else tab.removeAttribute('aria-current');
  });
 }
 dialog.replaceChildren(
  div('guide-dialog-header',n('h2',{id:'guide-title'},guide.title||t('catch')+guide.name),count,close),
  n('nav',{class:'guide-step-tabs','aria-label':t('guide_steps_for')+guide.name},tabs),
  n('section',{class:'guide-step-card','aria-labelledby':'guide-step-title'},
   n('div',{class:'guide-step-content','aria-live':'polite','aria-atomic':'true'},visual,heading,detail),
   div('guide-controls',previous,next)));
 showStep(0);
 if(!dialog.open)dialog.showModal();
}
let undergroundPlanCache,undergroundModelCache;
function undergroundProgress(label){
 const status=n('p',{id:'underground-progress-label',role:'status'},t(label));
 const track=n('div',{class:'underground-progress-track',role:'progressbar','aria-labelledby':status.id},
  n('span',{'aria-hidden':'true'}));
 return div('underground-progress',status,track);
}
function attachUndergroundFloors(plan){
 const view=$('view'),progress=view.querySelector('.underground-progress');
 const cards=[...view.querySelectorAll('.underground-cave')];
 if(!progress||!cards.length||cards.some(card=>card.querySelector('.underground-start')))return false;
 for(const card of cards){
  const key=card.dataset.cave,suggestion=plan.get(key);
  if(!suggestion)continue;
  const {start,list}=undergroundFloorComparison(suggestion,key);
  card.querySelector('.underground-cave-info').append(start);
  if(list)card.querySelector('.underground-lineup').before(list);
 }
 progress.remove();
 return true;
}
function undergroundFloorComparison(suggestion,caveKey){
 const label=t('underground_start_floor');
 const options=suggestion.startOptions;
 const floorLabel=label+' · '+suggestion.floor+'F';
 if(options.length===1)return {start:n('span',{class:'chip underground-start'},floorLabel)};

 const id='underground-floors-'+caveKey;
 const start=n('button',{type:'button',class:'secondary underground-start','aria-expanded':'false','aria-controls':id},
  n('span',{},floorLabel),n('span',{'aria-hidden':'true'},'▾'));
 const percent=new Intl.NumberFormat(MegaI18n.locale(),{style:'percent',maximumFractionDigits:2,signDisplay:'exceptZero'});
 const minutes=new Intl.NumberFormat(MegaI18n.locale(),{style:'unit',unit:'minute',unitDisplay:'short',
  maximumFractionDigits:0,signDisplay:'exceptZero'});

 function delta(value,format,beneficialSign){
  const parts=format.formatToParts(value);
  const sign=parts.find(part=>part.type==='plusSign'||part.type==='minusSign');
  const tone=sign?(sign.type===beneficialSign?'is-beneficial':'is-costly'):null;
  return n('span',{role:'cell',class:tone},parts.map(part=>part.value).join(''));
 }

 const list=n('div',{id,class:'underground-floor-list',hidden:'',role:'table','aria-label':floorLabel},
  n('div',{role:'row',class:'underground-floor-row underground-floor-head'},
   ['underground_floor','underground_reward_delta','underground_time_delta'].map(key=>n('span',{role:'columnheader'},t(key)))),
  options.map(option=>{
   const reward=delta((option.loot-suggestion.loot)/suggestion.loot,percent,'plusSign');
   const time=delta(option.minutes-suggestion.minutes,minutes,'minusSign');
   const baseline=option.floor===suggestion.floor;
   return n('div',{role:'row',class:'underground-floor-row'+(baseline?' underground-floor-baseline':'')},
    n('strong',{role:'rowheader'},option.floor+'F'),reward,time);
  }));
 start.addEventListener('click',()=>{
  const open=list.hidden;
  list.hidden=!open;
  start.setAttribute('aria-expanded',String(open));
 });
 return {start,list};
}
function undergroundPage(){
 const current=model();
 const catalogue=current?.underground;
 const p=player(),progress=p?.underground,now=Date.now();
 if(catalogue?.version!==G.UNDERGROUND_VERSION||progress?.version!==G.UNDERGROUND_VERSION||progress.day!==new Date(G.parisDay(now)).toISOString().slice(0,10))
  return block(t('underground_teams'),null,empty(t('underground_sync_needed'),t('underground_sync_detail'),btn(t('sync'),refresh,'primary')));
 const roster=progress.friendLoans?.until<=now?{...progress,friendLoans:null}:progress;
 const {bays,available,incomplete,remaining}=MegaUnderground.caveGroups(catalogue,roster.layout,roster.sent);
 const snapshot=JSON.stringify([p.unlocked,roster]);
 if(undergroundModelCache?.source!==current){
  const input={underground:catalogue,evolutions:current.evolutions,names:current.names,pokemon:current.pokemon};
  undergroundModelCache={source:current,input,key:JSON.stringify(input)};
 }
 const {input,key}=undergroundModelCache;
 if(undergroundPlanCache?.key!==key||undergroundPlanCache?.snapshot!==snapshot){
  undergroundPlanCache?.worker?.terminate();
  const result={key,snapshot,plan:new Map(),loanUntil:roster.friendLoans?.until};
  undergroundPlanCache=result;
  if(roster.open&&available.length&&(roster.mons.length>=3||(roster.mons.length===2&&roster.friendLoans?.mons.length))){
   const args=[input,
    {unlocked:p.unlocked,underground:roster},available,remaining,MegaPokedexReference.pokemon];
   if(typeof Worker==='undefined')result.plan=MegaUnderground.planCaves(...args);
   else{
    const receive=({plan,error,pending=false})=>{
     if(undergroundPlanCache!==result)return;
     const teamsVisible=!pending&&!error&&result.plan?.size&&view==='underground';
     if(!pending){
      result.worker?.terminate();
      result.worker=null;
     }
     result.plan=plan;
     result.error=error;
     if(teamsVisible&&attachUndergroundFloors(plan))return;
     if(view==='underground')render();
    };
    try{
     result.plan=null;
     result.worker=new Worker('underground.js');
     result.worker.onmessage=({data})=>receive(data);
     result.worker.onerror=()=>receive({error:true});
     result.worker.onmessageerror=()=>receive({error:true});
     result.worker.postMessage(args);
    }catch{
     result.worker?.terminate();
     result.worker=null;
     result.error=true;
    }
   }
  }
 }
 const {plan,error,worker}=undergroundPlanCache;
 const caveName=cave=>MegaI18n.message(document.documentElement.lang,'underground_cave_'+cave.key)||cave.name;
 function caveArt(cave){
  const src=graphics()?V.caveArt(cave.key):null;
  return src?n('img',{class:'underground-backdrop',src,alt:'',loading:'lazy',decoding:'async',referrerpolicy:'no-referrer',
   onerror:event=>{event.currentTarget.hidden=true;}}):null;
 }
 function caveCard({cave,state},bay){
  const suggestion=state==='available'?plan?.get(cave.key):null;
  const preview=div('underground-scene-team',suggestion?.team.map(mon=>sprite(mon,58,mon.shiny)).filter(Boolean));
  preview.setAttribute('aria-hidden','true');
  const {start,list}=suggestion?.startOptions?undergroundFloorComparison(suggestion,cave.key):{};
  const title=cave?caveName(cave):t('underground_cave')+' '+(bay+1);
  const info=div('underground-cave-info',n('h3',{class:'underground-cave-title'},title),
   cave?div('underground-cave-types',cave.types.map(typeBadge)):null,start);
  const {members,details}=compactTeam(suggestion?.team||[],catalogue,'underground-details-'+bay);
  if(state==='available'&&!suggestion&&plan&&!error)
   members.append(...Array.from({length:3},()=>n('li',{class:'underground-empty-slot','aria-hidden':'true'},'+')));
  const status=state!=='available'?'underground_cave_'+state:
   !suggestion&&plan&&!error?(plan.size?'underground_unassigned':'underground_few_pokemon'):null;
  return n('article',{class:'underground-cave','data-cave':cave?.key},
   div('underground-cave-scene',cave?caveArt(cave):null,info,preview),list,
   div('underground-lineup',members,status?n('p',{class:'muted'},t(status)):null),details);
 }
 const content=roster.open?[
  worker?undergroundProgress(plan?'underground_optimizing':'underground_analyzing'):null,
  error?div('inline-actions',
   n('p',{class:'muted',role:'status'},t('underground_analysis_failed')),
   btn(t('retry'),()=>{undergroundPlanCache=null;render();},'secondary')):null,
  div('underground-caves underground-visible',bays.map(caveCard)),
  incomplete?n('p',{class:'muted'},t('underground_caves_unconfirmed')):null
 ]:[n('p',{class:'muted'},t('underground_badge_required'))];
 return block(t('underground_teams'),null,div('underground-content',content));
}
function settingsPage(){
 const s=prefs.settings;
 const toggle=(k,l,desc)=>{const control=check('',s[k],v=>{s[k]=v;void save();});control.children[0].setAttribute('aria-label',l);return div('field-row',div('field-label',n('strong',{},l),desc?help(desc):null),control);};
 const language=select(MegaI18n.options,MegaI18n.normalize(s.language),saveLanguage);
 language.id='language';language.setAttribute('aria-label',t('language'));
 return div('settings-grid',
  block(t('notifications'),t('checks_every_minute_while_the_browser_is'),div('settings-form',toggle('alerts',t('mega_raid_reminders'),t('remind_me_when_a_mega_raid_is')),field(t('remind_before_2'),select([['0',t('on_time')],['1',t('1_minute')],['5',t('5_minutes')],['10',t('10_minutes')],['15',t('15_minutes')],['30',t('30_minutes')],['60',t('60_minutes')]],String(s.lead),v=>{s.lead=+v;void save();})),toggle('legendAlerts',t('legendary_reminders'),t('remind_me_when_the_weekly_boss_changes')),toggle('favoritesOnly',t('pinned_pokemon_only'),t('only_send_reminders_for_pinned_targets')),toggle('skipOwned',t('skip_owned_targets'),t('use_ownership_data_synced_from_the_game')),btn(t('test_notification'),async()=>{try{const x=await extensionAPI.runtime.sendMessage({type:'megadesk-test-notification'});notice(x?.ok?t('test_notification_sent'):legacy(x?.error)||t('unable_to_send'),!x?.ok);}catch(e){notice(e.message,true);}}))),
  block(t('appearance'),t('these_settings_only_affect_the_extension'),div('settings-form',field(t('pokemon_images'),select([['auto',t('automatic')],['normal','Normal'],['shiny','Shiny']],s.spriteMode||'auto',v=>{s.spriteMode=v;void save();}),t('the_shiny_count_column_always_shows_a')),field(t('appearance'),select([['light',t('light')],['dark',t('dark')]],s.theme,v=>{s.theme=v;void save();})),field(t('language'),language),field(t('display_time_zone'),select([['Asia/Ho_Chi_Minh',t('vietnam_utc_7')],['UTC','UTC'],['local',t('device_time')]],s.timezone,v=>{s.timezone=v;void save();})),btn(t('export_settings'),()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(prefs,null,2)],{type:'application/json'}));n('a',{href:u,download:'poke-catch-master-preferences.json'}).click();setTimeout(()=>URL.revokeObjectURL(u),500);}))));
}
const views={raid:raidPage,loop:loopPage,catch:catchPage,resources:resourcePage,legendary:legendPage,guides:guidesPage,underground:undergroundPage,community:MegaCommunityUI.page,pokemon:pokemonPage,collection:collectionPage,settings:settingsPage};
function applyAppearance(){
 document.documentElement.dataset.theme=prefs.settings.theme;
 $('theme').setAttribute('aria-pressed',String(prefs.settings.theme==='dark'));
}
function render(){
 const language=MegaI18n.normalize(prefs.settings.language);
 MegaI18n.apply(document,language);
 const languageSelect=$('header-language');
 languageSelect.value=language;
 languageSelect.disabled=false;
 $('header-language-code').textContent=language.toUpperCase();
 applyAppearance();
 document.documentElement.dataset.view=view;
 const pageLabels=pages();
 const a=pageLabels[view];$('title').textContent=a[1];$('page-help').replaceChildren(help(a[2]));
 $('nav').querySelectorAll('[data-view]').forEach(b=>{
  const selected=b.dataset.view===view;
  b.classList.toggle('selected',selected);
  const label=pageLabels[b.dataset.view]?.[1]||b.textContent;
  b.setAttribute('title',label);
  b.setAttribute('aria-label',label);
  b.setAttribute('aria-current',selected?'page':'false');
 });
 $('mega-toggle').classList.toggle('selected',['raid','loop','legendary'].includes(view));
 headerMetrics();$('view').replaceChildren(views[view]());sourceBar();tick();
}
function refreshDashboard(){
 if(view==='catch'&&document.activeElement?.id==='catch-filter'){
  const next=catchPage();
  if(next.classList.contains('catch-page')){
   for(const selector of ['.catch-results','.catch-comparison']){
    $('view').querySelector(selector).replaceWith(next.querySelector(selector));
   }
   applyAppearance();headerMetrics();sourceBar();tick();
   return;
  }
 }
 const featured=view==='raid'?$('featured-raid'):null;
 if(!featured?.firstElementChild){render();return;}
 const now=Date.now(),all=raidEvents(now),m=model();
 trackRaidTransition(all,now);
 const current=featured.firstElementChild,next=raidFeatured(all,now,current);
 if(next!==current)featured.replaceChildren(next);
 raidRows($('rows'),now,all);
 const caption=raidCaption(m),tip=$('view').querySelector('.panel-title .help-tip');
 if(tip&&tip.getAttribute('aria-label')!==caption)tip.replaceWith(help(caption));
 const field=$('raid-weather'),options=[...new Set(G.raids(m).map(r=>r.weather))];
 if(JSON.stringify([...field.options].slice(1).map(option=>option.value))!==JSON.stringify(options))field.replaceWith(raidWeatherSelect(options));
 applyAppearance();sourceBar();tick();
}
function setView(v){
 if(!views[v])return;
 if($('guide-dialog').open)$('guide-dialog').close();
 if($('community-dialog').open)$('community-dialog').close();
 if(v==='resources'&&view!==v)resourceGoal=resourceGoals[0];
 view=v;q=region=weather='';onlyFav=false;hideOwnedGuides=false;hours=24;group='all';pokemonFilter='all';
 if(location.hash!=='#'+v)location.hash=v;
 notice();render();
}
async function saveLanguage(value){
 const restoreSettingsFocus=document.activeElement?.id==='language';
 const language=MegaI18n.normalize(value);
 try{
  if(storage){
   const current=(await extensionAPI.storage.local.get(K.prefs))[K.prefs]||prefs;
   const next={...current,settings:{...current.settings,language}};
   await extensionAPI.storage.local.set({[K.prefs]:next});
   prefs={...prefs,...next,settings:{...prefs.settings,...next.settings}};
  }else prefs.settings.language=language;
  notice();
 }catch{notice(t('could_not_save_settings_try_again'),true);}
 render();
 if(restoreSettingsFocus)$('language')?.focus();
}
async function save(r=true){if(storage)await extensionAPI.storage.local.set({[K.prefs]:prefs});if(r)refreshDashboard();}
function openGame(){if(storage)extensionAPI.tabs.create({url:'https://pokecatch-online.app/'});else window.open('https://pokecatch-online.app/','_blank','noopener');}
async function refresh(){const b=$('refresh');b.disabled=true;notice(t('syncing_game_data'));try{if(!storage)throw Error(t('open_this_page_in_the_extension'));const r=await extensionAPI.runtime.sendMessage({type:'megadesk-refresh'});await load();refreshDashboard();notice(legacy(r?.progress?.message||r?.error)||(r?.progress?.ok?t('game_progress_synced'):t('open_pokecatch_to_sync_progress')),!!r?.error||r?.progress?.ok===false);}catch(e){notice(e.message,true);}finally{b.disabled=false;}}
async function load(){if(storage){data=await extensionAPI.storage.local.get(Object.values(K));const p=data[K.prefs];if(p)prefs={...prefs,...p,settings:{...prefs.settings,...p.settings,language:MegaI18n.normalize(p.settings?.language)}};}}
const navigationMedia=window.matchMedia?.('(max-width:940px)');
function closeNavigation(restoreFocus=true){
 navigationOpen=false;
 document.body.classList.remove('navigation-open');
 $('main-content').inert=false;
 $('navigation-backdrop').hidden=true;
 $('navigation-toggle').setAttribute('aria-expanded','false');
 $('sidebar').removeAttribute('role');
 $('sidebar').removeAttribute('aria-modal');
 if(restoreFocus&&navigationMedia?.matches)$('navigation-toggle').focus({preventScroll:true});
 $('sidebar').inert=!!navigationMedia?.matches;
 if(navigationMedia?.matches)$('sidebar').setAttribute('aria-hidden','true');
 else $('sidebar').removeAttribute('aria-hidden');
}
function openNavigation(){
 if(!navigationMedia?.matches)return;
 navigationOpen=true;
 $('sidebar').inert=false;
 $('sidebar').removeAttribute('aria-hidden');
 $('sidebar').setAttribute('role','dialog');
 $('sidebar').setAttribute('aria-modal','true');
 $('navigation-toggle').setAttribute('aria-expanded','true');
 $('navigation-backdrop').hidden=false;
 document.body.classList.add('navigation-open');
 $('navigation-close').focus({preventScroll:true});
 $('main-content').inert=true;
}
$('navigation-toggle').addEventListener('click',openNavigation);
$('navigation-close').addEventListener('click',()=>closeNavigation());
$('navigation-backdrop').addEventListener('click',()=>closeNavigation());
if(navigationMedia){
 closeNavigation(false);
 navigationMedia.addEventListener('change',()=>{
  const focusWasInNavigation=$('sidebar').contains(document.activeElement)||document.activeElement===$('navigation-toggle');
  closeNavigation(false);
  if(focusWasInNavigation)(navigationMedia.matches?$('navigation-toggle'):$('mega-toggle')).focus({preventScroll:true});
 });
}
$('mega-toggle').addEventListener('click',()=>{
 const toggle=$('mega-toggle');
 toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
});
$('nav').addEventListener('click',e=>{
 const b=e.target.closest('button[data-view]');
 if(!b)return;
 setView(b.dataset.view);
 if(navigationOpen)closeNavigation();
});
window.addEventListener('keydown',e=>{
 if(navigationOpen){
  if(e.key==='Escape'){closeNavigation();e.preventDefault();return;}
  if(e.key==='Tab'){
   const controls=[...$('sidebar').querySelectorAll('a[href],button:not([disabled])')].filter(el=>el.getClientRects().length);
   const first=controls[0],last=controls.at(-1);
   if(e.shiftKey&&document.activeElement===first){last.focus();e.preventDefault();}
   else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault();}
  }
 }
 const toggle=$('mega-toggle');
 if(e.key==='Escape'&&$('mega-nav').contains(document.activeElement)&&toggle.getAttribute('aria-expanded')==='true'){
  toggle.setAttribute('aria-expanded','false');toggle.focus({preventScroll:true});e.preventDefault();
 }
});
const headerLanguage=$('header-language');
headerLanguage.replaceChildren(...MegaI18n.options.map(([value,label])=>n('option',{value},label)));
headerLanguage.onchange=()=>void saveLanguage(headerLanguage.value);
$('open-game').onclick=()=>{if(navigationOpen)closeNavigation();openGame();};$('refresh').onclick=refresh;$('theme').onclick=()=>{prefs.settings.theme=prefs.settings.theme==='dark'?'light':'dark';void save();};
window.addEventListener('hashchange',()=>{const v=location.hash.slice(1);if(views[v]&&v!==view){if(navigationOpen)closeNavigation();setView(v);}});
window.addEventListener('resize',()=>document.querySelectorAll('.help-tip:hover,.help-tip:focus').forEach(positionHelp));
window.addEventListener('scroll',()=>document.querySelectorAll('.help-tip:hover,.help-tip:focus').forEach(positionHelp),{capture:true,passive:true});
if(storage)extensionAPI.storage.onChanged.addListener((c,area)=>{
 if(area!=='local')return;
 const changed=Object.values(K).filter(k=>c[k]);
 if(!changed.length)return;
 for(const k of changed)data[k]=c[k].newValue;
 const previousLanguage=MegaI18n.normalize(prefs.settings.language);
 if(c[K.prefs]){
  const next=c[K.prefs].newValue;
  prefs={...prefs,...next,settings:{...prefs.settings,...next?.settings,language:MegaI18n.normalize(next?.settings?.language)}};
 }
 if(previousLanguage!==MegaI18n.normalize(prefs.settings.language)){
  if($('guide-dialog').open)$('guide-dialog').close();
  if($('community-dialog').open)$('community-dialog').close();
  notice();render();
 }else if(interacting()){pageDirty=true;sourceBar();}else refreshDashboard();
});
(async()=>{
 await Promise.all([load(),MegaI18n.load()]);
 view=views[location.hash.slice(1)]?location.hash.slice(1):'raid';render();
 if(view==='raid'&&storage&&(!gameOpen()||player()?.raidReader!==G.RAID_VERSION||model()?.raidVersion!==G.RAID_VERSION)){
  void extensionAPI.runtime.sendMessage({type:'megadesk-restore-raid-sync'}).catch(()=>{});
 }
 setInterval(()=>{if(view==='raid'&&Date.now()>=raidRefreshAt&&!interacting())refreshDashboard();else tick();},1000);
 setInterval(()=>{
  const loansExpired=view==='underground'&&undergroundPlanCache?.loanUntil<=Date.now();
  if(!interacting()&&(loansExpired||view==='raid'||view==='loop'||view==='catch'||view==='resources'||view==='legendary'||pageDirty)){
   pageDirty=false;
   refreshDashboard();
  }
 },30000);
})();
