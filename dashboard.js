'use strict';
var extensionAPI=globalThis.browser||globalThis.chrome;
const G=MegaGame,C=MegaCore,V=MegaVisual,$=id=>document.getElementById(id);
const K={prefs:'megadesk_v2',player:'megadesk_game_player',model:'megadesk_game_model',link:'megadesk_game_link',status:'megadesk_game_status'};
const storage=extensionAPI?.storage?.local;
const pages={
 raid:['','Mega Raid','Lịch 7 ngày. Kiểm tra điều kiện mở Raid trong game; lịch và phần thưởng thực tế có thể thay đổi.'],
 loop:['','Mega Loop','Địa điểm farm Mega Stone và điều kiện thời gian, thời tiết tham khảo.'],
 catch:['','Pokédex Loop','Top 3 map đã mở có nhiều Pokémon còn thiếu phù hợp với ngày/đêm và thời tiết hiện tại.'],
 legendary:['','Mega Legendary','Vòng Boss hằng tuần, đổi vào thứ Ba theo giờ Paris. Boss thực tế có thể thay đổi.'],
 guides:['','Hướng dẫn','Tìm theo tên Pokémon hoặc địa điểm rồi mở các bước thực hiện.'],
 community:['','Top đội hình','Tìm đội hình thu phục Legendary, chia sẻ cách đánh và đánh giá từ 1 đến 5 sao.'],
 pokemon:['','Pokédex','Đội hình và Pokémon đã đồng bộ từ game, gồm Normal và Shiny.'],
 collection:['','Mega Stones','Theo dõi Mega Stone và dạng Mega đã sở hữu.'],
 settings:['','Cài đặt','Kết nối game, giao diện và thông báo.']
};
let data={},prefs={settings:{theme:'light',accent:'#007e80',lead:5,alerts:false,legendAlerts:false,favoritesOnly:false,skipOwned:true,timezone:'Asia/Ho_Chi_Minh',graphics:true,spriteMode:'auto'},owned:{},favorites:{},notes:{},manual:[]},view='raid',q='',region='',weather='',onlyFav=false,hours=24,group='all',pokemonFilter='all';
let pageDirty=false;
let summaryText='';
let featuredRaidKey='';
let hideOwnedGuides=false;
let catchFilter='available';
let navigationOpen=false;
const interacting=()=>navigationOpen||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)||!!document.querySelector('.raid-chooser[open],.guide-dialog[open]');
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
function itemIcon(key,size=20){return assetImage(V.icon(key),'item-icon',size);}
function wx(label,cls=''){
 const [symbol,tone]=V.weather(label);
 return n('span',{class:'weather-chip wx-'+tone+' '+cls},n('span',{class:'wx-symbol','aria-hidden':'true'},symbol),label||'Clear');
}
function identity(x,sub,size=56){
 return div('mon-identity',sprite(x,size),div('mon-text',n('span',{class:'cell-main'},x.name),sub?n('span',{class:'cell-sub'},sub):null));
}
function stoneLabel(stone){return n('span',{class:'stone-label'},itemIcon('mega',16),stone||'Lịch cá nhân');}

const player=()=>data[K.player]||null;
const storedModel=()=>data[K.model]||null;
function model(){const m=storedModel(),s=data[K.status];return s?.build&&s.build!==m?.build?null:m;}
const status=()=>data[K.status]||{};
const gameOpen=()=>player()?.ok&&Date.now()-(player()?.capturedAt||0)<90000;
function dt(ms,full=true){
 if(!Number.isFinite(ms))return '—';const zone=['Asia/Ho_Chi_Minh','UTC'].includes(prefs.settings.timezone)?prefs.settings.timezone:undefined;
 const parts=Object.fromEntries(new Intl.DateTimeFormat('vi-VN',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23',day:'2-digit',month:'2-digit'}).formatToParts(ms).map(p=>[p.type,p.value]));
 return parts.hour+':'+parts.minute+(full?' '+parts.day+'/'+parts.month:'');
}
function dateOnly(ms){return Number.isFinite(ms)?dt(ms).split(' ')[1]:'—';}
function raidTime(e){const first=dateOnly(e.start),last=dateOnly(e.end);return div('raid-time',n('span',{class:'cell-main'},dt(e.start,false)+'-'+dt(e.end,false)),n('span',{class:'cell-sub'},first===last?first:first+' → '+last));}
function raidLocation(e){return (e.location||'Lịch cá nhân').replace(/\bCh\.\s*(\d+)/g,'Chapter $1');}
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
  :portrait?.pokemon?image(V.sprite(portrait.pokemon,portrait.shiny),'map-gym','Pokémon của chương'):null;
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
function timer(ms){const s=Math.max(0,Math.floor(ms/1000));return (s>=86400?Math.floor(s/86400)+'n ':'')+[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':');}
const timerNode=ms=>n('span',{'data-time':ms},timer(ms-Date.now()));
function tick(){const now=Date.now();$('clock').textContent=dt(now)+' · '+(prefs.settings.timezone==='Asia/Ho_Chi_Minh'?'UTC+7':prefs.settings.timezone==='UTC'?'UTC':'Giờ máy');document.querySelectorAll('[data-time]').forEach(e=>e.textContent=timer(+e.dataset.time-now));}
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
function empty(title,desc,action){return div('empty',n('h3',{},title),n('p',{},desc),action||btn('Mở game',openGame,'primary'));}
function tableRow(headers,cells,props){return n('tr',{...props,role:'row'},cells.map((cell,index)=>n('td',{role:'cell','data-label':headers[index]},cell)));}
function table(headers,rows,rowProps=[],className=''){
 return n('div',{class:('table-wrap '+className).trim(),tabindex:'0',role:'region','aria-label':'Danh sách kết quả'},
  n('table',{role:'table'},
   n('thead',{role:'rowgroup'},n('tr',{role:'row'},headers.map(text=>n('th',{scope:'col',role:'columnheader'},text)))),
   n('tbody',{role:'rowgroup'},rows.map((cells,i)=>tableRow(headers,cells,rowProps[i])))));
}
function select(values,current,onchange){const e=n('select',{'aria-label':values[0]?.[1]||'Chọn',onchange:ev=>onchange(ev.target.value)},values.map(([v,t])=>n('option',{value:v},t)));e.value=String(current);return e;}
const check=(label,checked,change)=>n('label',{class:'check-row'},n('input',{type:'checkbox',checked,onchange:e=>change(e.target.checked)}),n('span',{},label));
const field=(label,control,description)=>{control.id=control.id||'field-'+Math.random().toString(36).slice(2);return div('field',div('field-label',n('label',{for:control.id},label),description?help(description):null),control);};
const favor=(x)=>!!(prefs.favorites?.[C.keyOf(x.name)]||prefs.favorites?.[x.key]);
function fav(x){const b=btn(favor(x)?'★':'☆',()=>{const k=C.keyOf(x.name);prefs.favorites[k]=!favor(x);void save();},'star '+(favor(x)?'on':''));b.setAttribute('aria-label',(favor(x)?'Bỏ ghim ':'Ghim ')+x.name);b.setAttribute('title',favor(x)?'Bỏ ghim':'Ghim');return b;}
function evidence(record){return G.stoneEvidence(player(),record);}
function isOwned(record){return G.stoneOwnership(player(),record);}
function stoneMechanic(x){
 if(x.group==='legendary')return 'Raid Legendary trao trực tiếp dạng Mega. Trạng thái Normal/Shiny lấy từ Pokémon đã đồng bộ.';
 const owned=isOwned(x),state=owned.normal&&owned.shiny?'Đã có cả đá Normal và Shiny.':owned.normal?'Đã có đá Normal, chưa có đá Shiny.':owned.shiny?'Đã có đá Shiny, chưa có đá Normal.':'Chưa ghi nhận đá Normal hoặc Shiny.';
 if(owned.normal===null||owned.shiny===null)return 'Chưa xác định đủ trạng thái. Mở PokeCatch để đồng bộ túi Mega Stone.';
 if(x.shinyOnly)return state+' Raid này chỉ rơi đá Shiny.';
 if(G.R.loop.some(r=>r.key===x.key)){
  const rule=owned.normal&&owned.shiny?'Đã đủ hai màu; đá này được loại khỏi lượt rơi.':owned.normal?'Lần rơi tiếp theo của đá này chắc chắn là Shiny.':owned.shiny?'Lần rơi tiếp theo của đá này chắc chắn là Normal.':'Khi đá này rơi: 90% Normal, 10% Shiny.';
  return state+' '+rule+' Áp dụng cho farm thường/Team Spot; không có nghĩa trận tiếp theo chắc chắn rơi đá.';
 }
 if(x.sources?.length&&!x.sources.includes('chapter_raid'))return state+' Xem cách lấy đá theo từng màu bên dưới.';
 return state+' Với Mega Raid, đá rơi theo màu Boss; màu đã có không được đổi thành màu còn thiếu.';
}
function stoneStatuses(x,showState=false){
 const found=evidence(x),owned=isOwned(x);
 const status=(color,label)=>{
  const value=owned[color];
  let state='Chưa xác định';
  if(value===false)state='Chưa có';
  if(value===true)state=x.group==='legendary'?'Đã sở hữu':found['stone'+label]?'Trong túi':'Đã tiến hóa';
  const style=value===true?'active':value===null?'is-unknown':'';
  return n('span',{class:'chip ownership-chip '+style},label,n('span',{class:showState?null:'sr-only'},' · '+state));
 };
 return div('count-pills',status('normal','Normal'),status('shiny','Shiny'));
}
function match(x){return !q||JSON.stringify(x).toLowerCase().includes(q.toLowerCase());}
function filters(items=[],placeholder='Tìm Pokémon, đá, map…'){
 return div('filters',n('input',{type:'search',placeholder,value:q,'aria-label':'Tìm kiếm',oninput:e=>{q=e.target.value;renderRows();}}),...items);
}
function rerow(k,v){switch(k){case'region':region=v;break;case'weather':weather=v;break;case'group':group=v;break;case'pokemon':pokemonFilter=v;break;case'favorite':onlyFav=v;break;case'hours':hours=Number(v);break;}renderRows();}
function renderRows(){const e=$('rows');if(!e)return;if(view==='raid'){raidRows(e);return;}const funcs={loop:loopRows,pokemon:pokemonRows,collection:collectionRows,guides:guideRows};e.replaceChildren(funcs[view]?.()||div(''));}
function sourceBar(){
 const p=player(),m=model(),s=status();const live=gameOpen(),newBuild=s.latestBuild&&storedModel()?.build&&s.latestBuild!==storedModel().build;
 const connection=live?'Đang đồng bộ':p?.ok?'Tiến độ đã lưu':'Chưa kết nối game';
 const state=connection+(s.state==='stale'?'. Lần cập nhật gần nhất bị lỗi':'')+(newBuild?'. Có phiên bản game mới':'');
 $('source-status').className='connection-status '+(s.state==='stale'?'is-error':live?'is-live':'is-idle');
 $('source-status').replaceChildren(...[
   help(state+(summaryText?'. '+summaryText:'')+'. Raid: '+(m?.raidConfig?'cấu hình từ game':'công thức tham khảo')+'. Thời tiết: '+(m?.weather&&m.chapters?.length?'đã có dữ liệu':'chưa đủ dữ liệu')+'. Phiên bản: '+(G.formatGameVersion(m?.gameVersion||m?.build)||'chưa nhận')+(p?.ok?'. Cập nhật: '+dt(p.capturedAt):'. Mở game để đồng bộ tiến độ.'),s.state==='stale'?'Lỗi đồng bộ':connection),
   newBuild?chip('Bản mới','warn'):null,
 ].filter(Boolean));
}
function raidEvents(now=Date.now()){return [...G.makeRaidEvents(model(),now,168),...(prefs.manual||[])].filter(e=>e.end>now).sort((a,b)=>a.start-b.start||a.name.localeCompare(b.name));}
const raidHeaders=['Giờ mở','Boss / Mega Stone','Vị trí','Thời tiết / tỷ lệ rơi','Trạng thái','Ghim'];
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
  const message=div('raid-empty',empty('Không có khung Raid phù hợp','Hãy thử đổi bộ lọc hoặc khoảng thời gian.',btn('Bỏ lọc',()=>{q=region=weather='';onlyFav=false;render();})));
  container?.replaceChildren(message);
  return message;
 }
 const upcoming=new Set(events.filter(e=>e.start>now).slice(0,3)),nextStart=[...upcoming][0]?.start;
 const schedule=current?.classList.contains('raid-table')?current:table(raidHeaders,[],[],'raid-table');
 const body=schedule.children[0].children[1],previous=new Map();
 for(const row of body.children){
  const signature=raidRowSignatures.get(row);
  if(!previous.has(signature))previous.set(signature,[]);
  previous.get(signature).push(row);
 }
 const rows=events.map(e=>{
  const active=e.start<=now,next=upcoming.has(e),first=next&&e.start===nextStart;
  const label=active?'Đang mở':first?'Tiếp theo':next?'Sắp tới':'Sắp mở';
  const stone=e.key?e:G.R.raid.find(raid=>raid.stone===e.stone);
  const found=stone?evidence(stone):null;
  const signature=JSON.stringify([raidEventPresentation(e),label,favor(e),stone?isOwned(stone):null,found?.stoneNormal,found?.stoneShiny]);
  const existing=previous.get(signature)?.shift();
  if(existing)return existing;
  const row=tableRow(raidHeaders,[
   raidTime(e),raidBossCell(e,stone),raidMap(e),
   div('',e.weather?wx(e.weather):muted('—'),n('span',{class:'cell-sub'},e.rate!=null?(e.shinyOnly?'Shiny · ': '')+(e.rate*100).toFixed(1)+'% / trận thắng':'Lịch tự thêm')),
   div('',chip(label,active?'active':next?'upcoming':''),div('cell-sub',timerNode(active?e.end:e.start))),fav(e)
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
const raidKey=e=>JSON.stringify([e.name,e.start,e.end,e.megaId??e.id??null]);
function featuredRaids(all,now=Date.now()){
 const available=all.filter(e=>e.end>now),first=available.find(e=>e.start<=now)||available[0];
 const target=available.find(e=>raidKey(e)===featuredRaidKey)||first;
 const choices=target?available.filter(e=>e.start===target.start):[];
 featuredRaidKey=target?raidKey(target):'';
 return {choices,target};
}
function selectFeaturedRaid(key){
 featuredRaidKey=key;$('featured-raid').replaceChildren(raidFeatured());
 $('featured-raid').querySelector?.('summary')?.focus();
}
function raidFeatured(all=raidEvents(),now=Date.now(),current=null){
 const {choices,target}=featuredRaids(all,now),ongoing=target&&target.start<=now;
 const label=ongoing?'Đang mở':target?.start===all.find(e=>e.start>now)?.start?'Tiếp theo':'Đã chọn';
 const signature=JSON.stringify([featuredRaidKey,label,choices.map(raidEventPresentation)]);
 if(current&&raidFeaturedSignatures.get(current)===signature)return current;
 const heading=div('raid-feature-heading',n('h2',{title:target?.name||''},target?.name||'Đang chờ dữ liệu'),choices.length>1?n('span',{class:'raid-choice-count'},choices.length+' Boss cùng giờ',n('span',{class:'raid-chevron','aria-hidden':'true'},'⌄')):null);
 const content=[div('hero-identity',target?sprite(target,64):null,div('hero-copy',heading,target?raidMap(target):n('p',{},'Không có Raid phù hợp.'),target?.weather?div('hero-weather',wx(target.weather)):null)),target?div('hero-sub',chip(label,ongoing?'active':'upcoming'),div('hero-timer',timerNode(ongoing?target.end:target.start)),ongoing?'Kết thúc sau':'Bắt đầu sau'):null];
 if(choices.length<2){const hero=div('hero raid-feature-single',content);raidFeaturedSignatures.set(hero,signature);return hero;}
 const summary=n('summary',{class:'hero raid-feature-toggle','aria-label':'Chọn Boss cùng giờ. Đang chọn '+target.name},content);
 const details=n('details',{class:'raid-chooser',onkeydown:e=>{if(e.key==='Escape'){e.currentTarget.open=false;summary.focus();}}},summary,
  div('raid-choice-list',choices.map(e=>n('button',{type:'button',class:'raid-choice'+(raidKey(e)===featuredRaidKey?' selected':''),'aria-pressed':String(raidKey(e)===featuredRaidKey),onclick:()=>selectFeaturedRaid(raidKey(e))},identity(e,stoneLabel(e.stone),48),div('raid-choice-meta',raidTime(e),e.weather?wx(e.weather):null),n('span',{class:'raid-choice-check','aria-hidden':'true'},raidKey(e)===featuredRaidKey?'✓':'')))));
 raidFeaturedSignatures.set(details,signature);
 return details;
}
function raidCaption(m){
 return 'Lịch tính từ công thức game. Cần mở khóa Mega Raid; Boss Shiny và tỷ lệ rơi không đảm bảo. Lucario kết thúc sau khi nhận Shiny Lucarionite. '+(m?.raidConfig?'Ngưỡng '+(m.raidConfig.window*100).toFixed(1)+'% · phiên bản '+(G.formatGameVersion(m.gameVersion||m.build)||'chưa xác định'):'Ngưỡng tham khảo 7,5%; chưa xác minh phiên bản hiện tại.');
}
function raidWeatherSelect(options){
 const field=select([['','Mọi thời tiết'],...options.map(value=>[value,value])],weather,v=>rerow('weather',v));
 field.id='raid-weather';
 return field;
}
function raidPage(){
 const now=Date.now(),all=raidEvents(now),m=model();
 return div('',n('div',{id:'featured-raid'},raidFeatured(all,now)),
 block('Lịch Raid',raidCaption(m),div('',filters([select([['24','24 giờ'],['48','48 giờ'],['168','7 ngày']],String(hours),v=>rerow('hours',v)),select([['','Mọi vùng'],...Object.values(G.REGIONS).map(v=>[v,v])],region,v=>rerow('region',v)),raidWeatherSelect([...new Set(G.raids(m).map(r=>r.weather))]),check('Chỉ đã ghim',onlyFav,v=>rerow('favorite',v))]),n('div',{id:'rows'},raidRows(null,now,all)))));
}
const expandedLoopCards=new Set();
function loopRows(){
 const now=Date.now(),rows=G.R.loop.filter(x=>match(x)&&(!onlyFav||favor(x))&&(!region||x.locations.some(l=>l.region===region))),m=model(),p=player();
 if(!rows.length)return empty('Không có mục phù hợp','Đổi từ khóa hoặc bộ lọc.',btn('Bỏ lọc',()=>{q=region='';onlyFav=false;render();}));
 return div('card-grid',rows.map(x=>{
  const locations=x.locations.filter(l=>!region||l.region===region);
  const ranked=locations.map(loc=>{
   const condition=G.checkCondition(m,loc,now,p);
   const nextAt=condition.known&&!condition.available?G.nextConditionTime(m,loc,now,p):null;
   return {loc,condition,nextAt,rank:condition.available?0:nextAt??Infinity};
  }).sort((a,b)=>a.rank-b.rank||Number(b.condition.known)-Number(a.condition.known));
  const locationList=entries=>n('ul',{class:'loop-locations','aria-label':'Địa điểm farm'},
   entries.map(({loc,condition,nextAt})=>nodeLine(loc,condition,nextAt,now,x.key)));
  const extra=ranked.length-2;
  const extraLocations=extra>0?n('details',{
   class:'loop-more',open:expandedLoopCards.has(x.key)?'':null,
   ontoggle:({currentTarget})=>{
    if(!currentTarget.isConnected)return;
    if(currentTarget.open)expandedLoopCards.add(x.key);
    else expandedLoopCards.delete(x.key);
   }
  },n('summary',{},n('span',{class:'loop-show-more'},'Thêm '+extra+' địa điểm'),n('span',{class:'loop-show-less'},'Thu gọn')),locationList(ranked.slice(2))):null;
  return div('data-card loop-card',div('card-head',identity(x,stoneLabel(x.stone),64),fav(x)),
   locationList(ranked.slice(0,2)),extraLocations,
   x.team?div('loop-team',n('span',{},'Đội hình cần: '),n('strong',{},x.team)):null,
   div('loop-footer',
    div('loop-drop',n('span',{},'Rơi đá '+Number((x.rate*100).toFixed(2))+'%'),help('Tỷ lệ tham khảo cho mỗi lượt đủ điều kiện, còn phụ thuộc lượt gặp và điều kiện mở khóa trong game.')),
    div('loop-owned',div('loop-owned-label',n('span',{},'Sở hữu'),help(stoneMechanic(x))),stoneStatuses(x))));
 }));
}
function nodeLine(loc,c,nextAt=null,now=Date.now(),cardKey=''){
 const cond=loc.condition||'any',timed=cond==='day'||cond==='night',weathered=!timed&&cond!=='any';
 const required=G.WEATHER[cond]||cond;
 let status='Mọi giờ',detail='Còn phụ thuộc lượt gặp và điều kiện mở khóa.';
 if(cond!=='any'){
  status=!c.known?'Chưa rõ':timed?'Đúng giờ':'Đúng thời tiết';
  if(c.known&&!c.available)status=nextAt?'Từ '+dt(nextAt,dateOnly(nextAt)!==dateOnly(now)):'Chưa đúng';
  if(timed)detail=required+' · '+(cond==='day'?'08:00–20:00':'20:00–08:00')+' theo giờ máy.';
  if(weathered)detail=!c.known?'Cần '+required+'. Chưa có dữ liệu thời tiết cho địa điểm này.'
   :'Cần '+required+'. Hiện tại: '+(c.currentWeather||'Clear')+'.'+(!c.available&&!nextAt?' Chưa thấy '+required+' trong 7 ngày tới.':'');
 }
 const tone=c.available?'ready':c.known?'pending':'unknown';
 return n('li',{},mapDetails(loc,JSON.stringify(['loop',cardKey,cond]),n('span',{class:'loop-status '+tone},status),detail));
}
const expandedFarmMaps=new Set();
function farmRecommendationCard(map,now){
 const key=JSON.stringify([map.loc.region,map.loc.chapter,map.loc.place]);
 const count=map.missingCount+' đá còn thiếu';
 const end=map.until!=null?'Treo đến '+dt(map.until,dateOnly(map.until)!==dateOnly(now))
  :map.weatherLimited?'Chưa thấy đổi trong 7 ngày':'Mọi giờ';
 const summary=n('summary',{class:'farm-summary'},
  mapBanner(map.loc,div('farm-summary-title',n('h3',{},mapTitle(map.loc)),
   n('span',{class:'farm-chevron','aria-hidden':'true'},'▸')),{compact:true}),
  div('farm-card-meta',n('span',{class:'farm-card-count'},count),n('span',{class:'farm-end'},end)));
 const sharedCharizard=map.targets.has('charizardite-x')&&map.targets.has('charizardite-y');
 const stones=[...map.targets.values()].map(({record,missing})=>{
  const rate=new Intl.NumberFormat('vi-VN',{style:'percent',maximumFractionDigits:2}).format(record.rate);
  const sharedRoll=sharedCharizard&&record.key.startsWith('charizardite-');
  return n('li',{},sprite(record,44),
   div('farm-stone-name',stoneLabel(record.stone),record.team?n('small',{},'Đội hình: '+record.team):null),
   div('farm-stone-meta',n('strong',{},rate+(sharedRoll?' lượt chung':'')),n('span',{class:'farm-missing'},'Thiếu '+missing.join(' + '))));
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
  n('p',{class:'farm-reason'},'Đang đủ điều kiện farm '+count+' tại điểm này. Khi bằng số đá, điểm còn đủ điều kiện lâu hơn được xếp trước.'),
  div('farm-rate-label','Tỷ lệ rơi tham khảo mỗi lượt đủ điều kiện'),
  n('ul',{class:'farm-stones'},stones),
  sharedCharizard?n('p',{class:'farm-reason'},'Charizardite X và Y dùng chung một lượt xét rơi.'):null));
}
function farmHighlights(now=Date.now()){
 const p=player(),maps=G.farmRecommendations(model(),p,now);
 const explanation='Xếp theo số đá còn thiếu có thể farm tại cùng một điểm. Mỗi bản Normal và Shiny tính một đá. Khi bằng số đá, ưu tiên điểm còn đủ điều kiện lâu hơn. Team Spot dùng đội hình và lượt chờ đã đồng bộ. Bảng không tính Friend Safari.';
 if(!maps.length)return block('Nên treo máy lúc này',explanation,div('farm-empty',G.farmEmptyMessage(p)));
 return block('Nên treo máy lúc này',explanation,div('farm-grid',maps.map(map=>farmRecommendationCard(map,now))));
}
function loopPage(){
 return div('',farmHighlights(),block('22 mục tiêu farm','Địa điểm và tỷ lệ rơi mang tính tham khảo. Giờ ngày/đêm tự cập nhật; chỉ hiển thị thời tiết khi có dữ liệu. Cần kiểm tra thêm điều kiện Safari trong game.',div('',filters([select([['','Mọi vùng'],...Object.values(G.REGIONS).map(v=>[v,v])],region,v=>rerow('region',v)),check('Chỉ đã ghim',onlyFav,v=>rerow('favorite',v))]),n('div',{id:'rows'},loopRows()))));
}
function legendPage(){
 const list=G.legendWeeks(),p=player(),now=Date.now(),next=list[0];
 return div('',div('hero',div('hero-identity',sprite(next,64),div('hero-copy',n('h2',{},next.name),legendaryMap(next))),div('hero-sub',chip('Boss tuần tới','upcoming'),div('hero-timer',timerNode(next.start)),next.start<=now?'Đã bắt đầu':'Bắt đầu sau')),
  block('Lịch 8 tuần','Boss đổi lúc 00:00 thứ Ba theo giờ Paris. Lịch theo vòng 8 tuần từ 01/12/2026; Boss thực tế có thể thay đổi.',
   table(['Boss','Thời gian','Địa điểm','Hệ','Pokémon gốc','Ghim'],list.map(x=>[
    identity(x,stoneLabel(x.stone)),
    div('',n('span',{class:'cell-main'},dt(x.start)),n('span',{class:'cell-sub'},'đến '+dt(x.end))),
    legendaryMap(x),div('chip-row',x.types.map(typeBadge)),
    p?.ok?(p.mons.some(m=>m.id===x.baseId)?chip('Đã sở hữu','active'):muted('Chưa ghi nhận')):muted('Chưa đồng bộ'),fav(x)
   ]),[],'legend-table')));
}
function pokemonRows(){
 const p=player();if(!p?.ok)return empty('Chưa có tiến độ',p?.status||'Mở hoặc tải lại game để đồng bộ Pokémon.');
 const currentModel=model();
 const list=p.mons.map(x=>({...x,name:G.nameOf(x.id,currentModel)}))
  .filter(x=>match(x)&&(pokemonFilter==='all'||(pokemonFilter==='shiny'?x.shiny:x.team)))
  .sort((a,b)=>a.id-b.id);
 if(!list.length)return empty('Không có Pokémon phù hợp','Thử bộ lọc khác.',btn('Xóa bộ lọc',()=>{q='';pokemonFilter='all';render();}));
 const groups=new Map();
 for(const mon of list){
  const key=G.pokemonRegion(mon.id);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(mon);
 }
 return div('pokemon-regions',[...Object.keys(G.REGIONS),'other'].filter(key=>groups.has(key)).map(key=>{
  const mons=groups.get(key);
  return n('section',{class:'pokemon-region','data-region':key},
   div('pokemon-region-head',n('h3',{},G.REGIONS[key]||'Khác'),n('span',{},mons.length+' loài')),
   n('ul',{class:'pokemon-grid'},mons.map(pokemonCard)));
 }));
}
function pokemonCard(mon){
 const stats=['Normal '+mon.normal,'Shiny '+mon.shiny,mon.level?'Level tối đa '+mon.level:null,
  mon.rank?'Rank tối đa '+mon.rank:null,mon.team?'Trong đội':null].filter(Boolean).join(' · ');
 const showShiny=mon.shiny>0&&(pokemonFilter==='shiny'||!mon.normal||prefs.settings.spriteMode==='shiny');
 return n('li',{class:'pokemon-card',title:mon.name+' · '+stats},
  mon.shiny>0?n('span',{class:'pokemon-shiny',title:mon.shiny+' Shiny','aria-label':mon.shiny+' Shiny'},'✦',mon.shiny>1?' ×'+mon.shiny:''):null,
  sprite(mon,80,showShiny),n('span',{class:'pokemon-number'},'No. '+mon.id),
  n('strong',{class:'pokemon-name'},mon.name),
  n('span',{class:'pokemon-meta'},[mon.level?'Lv. '+mon.level:null,mon.rank?'Rank '+mon.rank:null,mon.team?'Trong đội':null].filter(Boolean).join(' · ')));
}
function catchCondition(key){
 const labels={day:'Ban ngày',night:'Ban đêm',morning:'Buổi sáng',any:'Mọi giờ',spring:'Mùa xuân',summer:'Mùa hè',autumn:'Mùa thu',winter:'Mùa đông',indoor:'Trong nhà',quest:'Nhiệm vụ đặc biệt',unknown:'Chưa rõ'};
 const label=labels[key]||G.WEATHER[key]||key;
 const tone=key==='morning'?'sun':V.weather(key)[1];
 const icon=model()?.conditionIcons?.[key];
 return n('span',{class:'weather-chip condition-chip wx-'+tone,'data-condition':key},icon?n('span',{class:'game-condition-icon','aria-hidden':'true'},icon):null,label);
}
function catchMapBanner(map,content){
 const candidates=[map.loc,...map.routes.map(r=>r.loc)];
 const loc=candidates.find(loc=>G.mapArtFor(model(),loc).scene||MegaMapReference.locations[loc.chapter+':'+String(loc.place).toLowerCase().replace(/[^a-z0-9]/g,'')])||map.loc;
 return mapBanner(loc,content,{compact:true});
}
function catchMapConditions(map){
 const keys=new Set();
 for(const route of map.routes){
  if(route.phase==='Trong nhà')continue;
  keys.add(route.weather==='Chưa rõ'?'unknown':route.weather.toLowerCase());keys.add(route.phase);
 }
 keys.add(G.gameSeason().key);
 return div('chip-row catch-conditions',[...keys].map(catchCondition));
}
function catchPokemonList(map,m){
 const mons=[...map.pokemon.values()].filter(mon=>catchFilter==='all'||(catchFilter==='pending'?!mon.available:mon.available));
 if(!mons.length)return n('p',{class:'catch-empty'},catchFilter==='pending'?'Không có Pokémon chờ điều kiện.':'Không có Pokémon phù hợp.');
 mons.sort((a,b)=>Number(b.available)-Number(a.available)||(b.rate??b.futureRate??0)-(a.rate??a.futureRate??0)||a.id-b.id);
 const percent=value=>new Intl.NumberFormat('vi-VN',{style:'percent',maximumFractionDigits:2}).format(value);
 return n('ul',{class:'catch-targets'},mons.map(mon=>n('li',{class:mon.available?'':'catch-pending'},sprite({id:mon.id},44,false),
  div('catch-mon-copy',n('strong',{},G.nameOf(mon.id,m)),n('small',{},'#'+mon.id),
   div('catch-mon-conditions',mon.conditions.length?mon.conditions.map((keys,index)=>n('span',{class:'catch-condition-alternative'},index?muted('hoặc'):null,keys.map(catchCondition))):catchCondition('unknown'))),
  div('catch-mon-rate',n('span',{},mon.available?'Đang đủ điều kiện':'Chờ điều kiện'),
   n('strong',{},(mon.available?mon.rate:mon.futureRate)!=null?'Gặp tối đa '+percent(mon.available?mon.rate:mon.futureRate):'Chưa rõ tỉ lệ'),
   mon.available?null:n('small',{},'Khi đủ điều kiện')))));
}
function catchPage(){
 const now=Date.now(),m=model(),p=player(),ranking=G.catchRecommendations(m,p,now);
 if(ranking.reason)return empty('Chưa đủ dữ liệu đề xuất map',ranking.reason,btn('Đồng bộ',refresh,'primary'));
 const top=ranking.maps.filter(map=>map.targets.size>0).slice(0,3);
 const cards=top.map((map,index)=>{
  const key='catch:'+map.loc.chapter;
  return n('details',{class:'farm-card catch-card',open:expandedFarmMaps.has(key)?'':null,ontoggle:({currentTarget})=>{
   if(!currentTarget.isConnected)return;
   if(currentTarget.open)expandedFarmMaps.add(key);else expandedFarmMaps.delete(key);
  }},n('summary',{class:'farm-summary'},
   catchMapBanner(map,div('farm-summary-title',n('h3',{},'#'+(index+1)+' · '+mapTitle(map.loc)),n('span',{class:'farm-chevron','aria-hidden':'true'},'▸'))),
   div('farm-card-meta',n('strong',{},map.targets.size+' loài có thể gặp lúc này'),muted(map.missing.size+' loài còn thiếu trên map'))),
  div('farm-detail',
   catchMapConditions(map),catchPokemonList(map,m)));
 });
 const filter=select([['available','Có thể gặp lúc này'],['pending','Chưa đủ điều kiện'],['all','Tất cả Pokémon còn thiếu']],catchFilter,value=>{catchFilter=value;render();});
 filter.setAttribute('aria-label','Pokémon hiển thị');
 return div('catch-page',block('3 map nên treo lúc này',null,
  top.length?div('farm-grid',cards):empty('Chưa có map phù hợp lúc này','Kiểm tra lại khi ngày/đêm hoặc thời tiết thay đổi.'),
  n('label',{class:'catch-filter'},n('span',{},'Hiển thị'),filter)),
  block('So sánh các map đã mở',null,
   ranking.maps.length?table(['Map','Có thể gặp lúc này','Tổng loài còn thiếu','Điều kiện hiện tại'],ranking.maps.map(map=>[
    catchMapBanner(map,n('strong',{},mapTitle(map.loc))),
    chip(map.targets.size+' loài',map.targets.size?'active':''),map.missing.size+' loài',
    catchMapConditions(map)
   ]),[],'catch-table'):muted('Không còn Pokémon thiếu trong các bảng phân bố đã đọc.')));
}
function pokemonPage(){
 const p=player(),total=p?.ok?p.mons.reduce((a,x)=>a+x.normal+x.shiny,0):'—',shiny=p?.ok?p.mons.reduce((a,x)=>a+x.shiny,0):'—';
 return div('',headerMetrics(metric('Pokémon',total,'Các Pokémon đã đồng bộ từ Team, PC, Day Care và Underground'),metric('Shiny',shiny,'Tổng cá thể Shiny đã đồng bộ'),metric('Pokédex',p?.ok?p.dexCount:'—','Số loài đã đăng ký trong Pokédex')),block('Bộ sưu tập Pokémon',p?.ok?'Cập nhật '+dt(p.capturedAt)+' · Chapter '+(p.chapter==null?'—':p.chapter+1)+' · mức mở khóa '+(p.unlocked==null?'—':p.unlocked+1):'Đồng bộ khi game đang mở',div('',filters([select([['all','Tất cả'],['shiny','Có Shiny'],['team','Trong đội']],pokemonFilter,v=>rerow('pokemon',v))],'Tìm theo tên hoặc ID…'),n('div',{id:'rows'},pokemonRows()))),null);
}
let selectedStone=null,stoneColor='normal';
const storyStones={
 venusaurite:'Ch. 86 · Phòng lab Sycamore, chọn Bulbasaur và thắng trận.',
 'charizardite-x':'Ch. 86 · Phòng lab Sycamore, chọn Charmander và lấy đá X.',
 'charizardite-y':'Ch. 86 · Phòng lab Sycamore, chọn Charmander và lấy đá Y.',
 blastoisinite:'Ch. 86 · Phòng lab Sycamore, chọn Squirtle và thắng trận.',
 mawilite:'Ch. 87 · Connecting Cave, thắng Mega Mawile.',
 lucarionite:'Ch. 90 · Tower of Mastery, thắng trận với Korrina.',
 tyranitarite:'Ch. 96 · Victory Road, thắng Mega Tyranitar.'
};
const otherStoneSources={
 alakazite:['Lumiose City · Game Corner','Coin Pusher sau Liên đoàn Kalos. Đá xuất hiện ở lượt thả hợp lệ thứ 2.000; đẩy vào ô thưởng để nhận.'],
 kangaskhanite:['Day Care','Ấp nở Kangaskhan cùng màu với đá cần lấy.'],
 gardevoirite:['Underground','Sở hữu Gardevoir dạng cuối ở Rank 5, cùng màu với đá cần lấy.'],
 salamencite:['Underground','Sở hữu Salamence dạng cuối ở Rank 5, cùng màu với đá cần lấy.'],
 garchompite:['Underground','Sở hữu Garchomp dạng cuối ở Rank 5, cùng màu với đá cần lấy.'],
 metagrossite:['Battle Tower','Đạt tầng 165 để nhận Normal, tầng 200 để nhận Shiny.'],
 audinite:['Day Care','Để Audino cùng màu trong Day Care và ấp nở 25 trứng sau Liên đoàn Kalos.']
};
function collectionRefs(){
 const raids=G.raids(model());
 return [...G.R.stones.map(stone=>{
  const raid=raids.find(r=>r.key===stone.key),loop=G.R.loop.find(r=>r.key===stone.key);
  const sources=[raid?'chapter_raid':null,loop?'loop':null,stone.source].filter(Boolean);
  return {...stone,megaId:raid?.megaId??stone.megaId,raid,loop,sources};
 }),...G.R.legendary.map(x=>({...x,group:'legendary'}))];
}
function stoneSources(x){
 if(x.group==='legendary')return [legendaryMap(x),muted('Nhận dạng Mega trực tiếp qua Legendary Raid.')];
 const entries=[];
 if(x.raid&&(!x.raid.shinyOnly||stoneColor==='shiny')){
  entries.push(mapBanner({...x.raid,place:x.raid.location,scene:x.raid.shinyOnly?'kalos-tour-maitrise':null},
   div('',n('strong',{},'Mega Raid · '+x.raid.location),n('span',{class:'cell-sub'},[x.raid.weather,Number((x.raid.dropRate*100).toFixed(2))+'% sau khi thắng'].join(' · ')))));
 }
 if(x.loop){
  entries.push(...x.loop.locations.map(loc=>{
   const requirement=G.WEATHER[loc.condition||'any']||loc.condition;
   return mapBanner(loc,div('',n('strong',{},mapTitle(loc)),n('span',{class:'cell-sub'},loc.place+' · '+requirement+(x.loop.team?' · Đội hình: '+x.loop.team:''))),{compact:true});
  }));
 }
 if(stoneColor==='normal'&&storyStones[x.key])entries.push(div('stone-source-row',n('strong',{},'Cốt truyện'),muted(storyStones[x.key])));
 const source=otherStoneSources[x.key]||(x.sources?.includes('geode')?['Underground · Supreme Geode','Sau Liên đoàn Kalos, mở Supreme Geode từ tầng 150 trở đi. Lượt rơi 10% dùng chung cho ba loại đá còn thiếu trong nhóm.']:null);
 if(source)entries.push(div('stone-source-row',n('strong',{},source[0]),muted(source[1])));
 return entries.length?entries:[muted('Chưa có nguồn được ghi nhận cho màu đá này.')];
}
function stoneDetail(x){
 const capital=stoneColor==='shiny'?'Shiny':'Normal',k=C.keyOf(x.name);
 return div('stone-detail',
  div('stone-detail-main',sprite(x,132,stoneColor==='shiny'),div('stone-detail-info',
   div('stone-detail-title',n('h3',{},x.name),fav(x)),
   n('div',{class:'chip-row'},(x.types||[]).map(typeBadge)),
   div('stone-detail-state',stoneLabel(x.stone),help(stoneMechanic(x))),
   stoneStatuses(x),
   n('input',{type:'text',placeholder:'Ghi chú…',value:prefs.notes[k]||'','aria-label':'Ghi chú '+x.name,onchange:ev=>{prefs.notes[k]=ev.target.value;void save(false);}}))),
  div('stone-sources',n('h4',{},x.group==='legendary'?'Nơi gặp':'Cách lấy · '+capital),stoneSources(x)));
}
function collectionRows(){
 const refs=collectionRefs();
 const entries=refs.filter(x=>match(x)&&(!onlyFav||favor(x))&&(group==='all'||(group==='legendary'?x.group==='legendary':x.sources?.includes(group==='raid'?'chapter_raid':group))));
 if(!entries.length)return empty('Không có đá phù hợp','Thử đổi bộ lọc.',btn('Bỏ lọc',()=>{q='';group='all';onlyFav=false;render();}));
 const picked=entries.find(x=>x.megaId===selectedStone)||entries[0];
 const slot=x=>{
  const owned=isOwned(x)[stoneColor],selected=x===picked;
  return n('button',{type:'button',id:'stone-slot-'+x.megaId,class:'stone-slot'+(owned?' is-owned':'')+(selected?' is-selected':''),
   'aria-pressed':String(selected),onclick:()=>{selectedStone=x.megaId;renderRows();$('stone-slot-'+x.megaId)?.focus({preventScroll:true});}},
   n('span',{class:'stone-slot-art'},sprite(x,40,stoneColor==='shiny'),owned?n('span',{class:'stone-slot-check','aria-label':'Đã có'},'✓'):null),
   n('span',{class:'stone-slot-name'},x.group==='legendary'?x.name:x.stone));
 };
 const regular=entries.filter(x=>x.group!=='legendary'),legendary=entries.filter(x=>x.group==='legendary');
 const totals=refs.filter(x=>x.group!=='legendary');
 const progress=color=>{
  const states=totals.map(x=>isOwned(x)[color]);
  const confirmed=states.filter(value=>value===true).length;
  if(states.includes(null))return confirmed?confirmed+' đã xác nhận':'Chưa xác định';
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
 return block('Bộ sưu tập Mega Stone','Chọn một ô để xem cách lấy và tiến độ của từng màu.',div('',
  filters([select([['all','Mọi nguồn'],['raid','Mega Raid'],['loop','Mega Loop'],['legendary','Mega Legendary']],group,v=>rerow('group',v)),check('Chỉ đã ghim',onlyFav,v=>rerow('favorite',v))],'Tìm Mega Stone hoặc Pokémon…'),
  n('div',{id:'rows'},collectionRows())));
}
const guideLibrary=MegaGuideReference.guides;
function normalizeGuideSearch(value){
 return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim();
}
function matchingGuides(query){
 const terms=normalizeGuideSearch(query).split(/\s+/).filter(Boolean);
 return guideLibrary.filter(guide=>{
  const text=normalizeGuideSearch([
   guide.name,guide.map,guide.region,...guide.aliases,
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
 const guides=matchingGuides(q).filter(guide=>(!region||guide.region===region)&&(!hideOwnedGuides||!guideOwned(guide,p)));
 if(!guides.length)return empty('Không tìm thấy hướng dẫn','Thử đổi từ khóa hoặc bộ lọc.',btn('Bỏ lọc',()=>{q=region='';hideOwnedGuides=false;render();}));
 return div('guide-results',
  hideOwnedGuides&&(!p?.ok||!Array.isArray(p.mons))?div('guide-filter-status','Đồng bộ Pokémon để xác định hướng dẫn đã có.'):null,
  div('guide-grid',guides.map(guide=>n('button',{
  type:'button',class:'guide-result','aria-label':'Hướng dẫn '+guide.name+' tại '+guide.map,
  onclick:()=>openGuide(guide.id)
 },sprite({id:guide.targetId},56,guide.shiny===true),
 div('guide-result-copy',n('strong',{},guide.name),n('span',{},guide.region+' · '+guide.map)),
 n('span',{class:'guide-result-steps'},guide.steps.length+' bước'),
 n('span',{class:'guide-result-arrow','aria-hidden':'true'},'→')))));
}
function guidesPage(){
 return div('guide-page',filters([
  select([['','Tất cả vùng'],...Object.values(G.REGIONS).map(name=>[name,name])],region,value=>rerow('region',value)),
  check('Ẩn đã có',hideOwnedGuides,value=>{hideOwnedGuides=value;renderRows();})
 ],'Tìm tên Pokémon hoặc map…'),n('div',{id:'rows','aria-live':'polite'},guideRows()));
}
function guideVisual(guide,step){
 if(step.pokemon){
  const many=step.pokemon.length>3;
  const size=many?48:step.pokemon.length===1?88:72;
  return n('div',{class:'guide-pokemon-row'+(many?' is-many':''),tabindex:many?'0':null,
   'aria-label':many?'Các Pokémon liên quan':null},step.pokemon.map(id=>{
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
 const guide=guideLibrary.find(guide=>guide.id===id);
 if(!guide)return;
 const dialog=$('guide-dialog');
 let current=0;
 const count=n('span',{class:'guide-count'});
 const close=btn('×',()=>dialog.close(),'guide-close');
 close.setAttribute('aria-label','Đóng hướng dẫn');
 const heading=n('h3',{id:'guide-step-title'});
 const detail=n('p',{class:'guide-detail'});
 const visual=div('guide-visual');
 const previous=btn('← Quay lại',()=>showStep(current-1),'secondary');
 const next=btn('Tiếp theo →',()=>showStep((current+1)%guide.steps.length),'primary');
 const tabs=guide.steps.map((step,index)=>n('button',{
  type:'button',class:'guide-step-tab',onclick:()=>showStep(index),
  'aria-label':'Bước '+(index+1)+' · '+step.label
 },step.label));
 function showStep(index){
  current=Math.max(0,Math.min(index,guide.steps.length-1));
  const step=guide.steps[current];
  count.textContent='Bước '+(current+1)+' / '+guide.steps.length;
  heading.textContent=step.title;
  detail.textContent=step.detail;
  visual.replaceChildren(guideVisual(guide,step));
  previous.disabled=current===0;
  next.textContent=current===guide.steps.length-1?'Xem lại từ đầu ↺':'Tiếp theo →';
  tabs.forEach((tab,index)=>{
   if(index===current)tab.setAttribute('aria-current','step');
   else tab.removeAttribute('aria-current');
  });
 }
 dialog.replaceChildren(
  div('guide-dialog-header',n('h2',{id:'guide-title'},guide.title||'Bắt '+guide.name),count,close),
  n('nav',{class:'guide-step-tabs','aria-label':'Các bước hướng dẫn '+guide.name},tabs),
  n('section',{class:'guide-step-card','aria-labelledby':'guide-step-title'},
   n('div',{class:'guide-step-content','aria-live':'polite','aria-atomic':'true'},visual,heading,detail),
   div('guide-controls',previous,next)));
 showStep(0);
 if(!dialog.open)dialog.showModal();
}
function settingsPage(){
 const s=prefs.settings,m=storedModel(),st=status(),p=player(),d=m?.diagnostics||{};
 const toggle=(k,l,desc)=>{const control=check('',k==='graphics'?graphics():s[k],v=>{s[k]=v;void save();});control.children[0].setAttribute('aria-label',l);return div('field-row',div('field-label',n('strong',{},l),desc?help(desc):null),control);};
 const diagnostic=(label,value)=>div('field-row',n('strong',{},label),chip(String(value)));
 return div('settings-grid',
  block('Kết nối game','Mở hoặc tải lại game, rồi chờ khoảng 30 giây.',div('settings-form',diagnostic('Tiến độ',gameOpen()?'Đang cập nhật':p?.ok?'Tiến độ đã lưu':'Chưa nhận'),diagnostic('Phiên bản đã đồng bộ',G.formatGameVersion(m?.gameVersion||m?.build)||'—'),diagnostic('Mã build đã đồng bộ',m?.build||'—'),diagnostic('Mã build mới',st.latestBuild||'—'),diagnostic('Cấu hình Raid',d.raidConfig?'Có':'Chưa'),diagnostic('Dấu mốc hash',d.hashMarker?'Có':'Chưa'),diagnostic('Định nghĩa Raid nhận diện',d.raidDefinitions||0),diagnostic('Cấu hình thời tiết',d.weather?'Có':'Chưa'),diagnostic('Số Chapter',d.chapters||0),diagnostic('Tên Pokémon',d.names||0),st.error?div('source-warning',muted(st.error)):null,div('inline-actions',btn('Mở game',openGame,'primary'),btn('Đồng bộ',refresh)))),
  block('Thông báo','Kiểm tra mỗi phút khi trình duyệt hoạt động. Android có thể trì hoãn nhắc giờ khi chạy nền.',div('settings-form',toggle('alerts','Nhắc Mega Raid','Nhắc giờ mở Mega Raid theo lịch.'),field('Báo trước',select([['0','Đúng giờ'],['1','1 phút'],['5','5 phút'],['10','10 phút'],['15','15 phút'],['30','30 phút'],['60','60 phút']],String(s.lead),v=>{s.lead=+v;void save();})),toggle('legendAlerts','Nhắc Legendary','Nhắc theo lịch Boss hằng tuần.'),toggle('favoritesOnly','Chỉ Pokémon đã ghim','Chỉ nhắc các mục tiêu đã ghim.'),toggle('skipOwned','Bỏ qua mục đã sở hữu','Dùng trạng thái sở hữu đã đồng bộ từ game.'),btn('Thử thông báo',async()=>{try{const x=await extensionAPI.runtime.sendMessage({type:'megadesk-test-notification'});notice(x?.ok?'Đã gửi thông báo thử.':x?.error||'Không gửi được.',!x?.ok);}catch(e){notice(e.message,true);}}))),
  block('Giao diện','Tùy chỉnh không ảnh hưởng game.',div('settings-form',toggle('graphics','Ảnh từ game','Hiển thị ảnh Pokémon và vật phẩm từ PokeCatch. Tắt để ngừng tải ảnh.'),field('Ảnh Pokémon',select([['auto','Tự động'],['normal','Normal'],['shiny','Shiny']],s.spriteMode||'auto',v=>{s.spriteMode=v;void save();}),'Cột số lượng Shiny luôn minh họa cá thể Shiny.'),field('Giao diện',select([['light','Sáng'],['dark','Tối']],s.theme,v=>{s.theme=v;void save();})),field('Màu nhấn',n('input',{type:'color',value:s.accent,onchange:e=>{s.accent=e.target.value;void save();}})),field('Múi giờ hiển thị',select([['Asia/Ho_Chi_Minh','Việt Nam UTC+7'],['UTC','UTC'],['local','Giờ máy']],s.timezone,v=>{s.timezone=v;void save();})),btn('Xuất cài đặt',()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(prefs,null,2)],{type:'application/json'}));n('a',{href:u,download:'poke-catch-master-preferences.json'}).click();setTimeout(()=>URL.revokeObjectURL(u),500);}))),
  block('Quyền riêng tư & giới hạn','Chỉ hỗ trợ thông tin. Không tự chơi, không đăng nhập game hoặc ghi save.',div('settings-form',n('p',{},'Extension đọc duy nhất save local gachamon-save-v1 để tạo bản tóm tắt; không lưu raw save, token hay tài khoản game. Script game công khai được tải không kèm cookie và phân tích như văn bản; không thực thi.'),n('p',{},'Cộng đồng dùng danh tính Supabase ẩn danh, lưu phiên riêng trong extension trên từng trình duyệt. Chỉ đội hình và nội dung bạn chủ động gửi được chia sẻ; không tự tải dữ liệu game lên cộng đồng. Xóa dữ liệu extension có thể mất quyền sửa bài.'),n('p',{class:'muted'},'Nguồn tham khảo: công thức Raid và dữ kiện chapter/stone được đối chiếu với tài liệu cộng đồng, được ghi rõ nếu chưa đọc được game build. Top Mega là bảng chấm điểm mô phỏng cộng đồng, không phải data trực tiếp; v2 không tự gán xếp hạng đó.'),n('p',{class:'muted'},'Game có thể đổi schema. Mở tab game, tải lại sau khi cập nhật extension; nếu chưa nhận đủ, xem mục chẩn đoán bên trên.'))));
}
const views={raid:raidPage,loop:loopPage,catch:catchPage,legendary:legendPage,guides:guidesPage,community:MegaCommunityUI.page,pokemon:pokemonPage,collection:collectionPage,settings:settingsPage};
function applyAppearance(){
 document.documentElement.dataset.theme=prefs.settings.theme;document.documentElement.style.setProperty('--accent',prefs.settings.accent);
 $('theme').setAttribute('aria-pressed',String(prefs.settings.theme==='dark'));
}
function render(){
 applyAppearance();
 document.documentElement.dataset.view=view;
 const a=pages[view];$('title').textContent=a[1];$('page-help').replaceChildren(help(a[2]));
 $('nav').querySelectorAll('[data-view]').forEach(b=>{
  const selected=b.dataset.view===view;
  b.classList.toggle('selected',selected);
  b.setAttribute('aria-current',selected?'page':'false');
 });
 $('mega-toggle').classList.toggle('selected',['raid','loop','legendary'].includes(view));
 headerMetrics();$('view').replaceChildren(views[view]());sourceBar();tick();
}
function refreshDashboard(){
 const featured=view==='raid'?$('featured-raid'):null;
 if(!featured?.firstElementChild){render();return;}
 const now=Date.now(),all=raidEvents(now),m=model();
 const current=featured.firstElementChild,next=raidFeatured(all,now,current);
 if(next!==current)featured.replaceChildren(next);
 raidRows($('rows'),now,all);
 const caption=raidCaption(m),tip=$('view').querySelector('.panel-title .help-tip');
 if(tip&&tip.getAttribute('aria-label')!==caption)tip.replaceWith(help(caption));
 const field=$('raid-weather'),options=[...new Set(G.raids(m).map(r=>r.weather))];
 if(JSON.stringify([...field.options].slice(1).map(option=>option.value))!==JSON.stringify(options))field.replaceWith(raidWeatherSelect(options));
 applyAppearance();sourceBar();tick();
}
function setView(v){if(!views[v])return;if($('guide-dialog').open)$('guide-dialog').close();if($('community-dialog').open)$('community-dialog').close();view=v;q=region=weather='';onlyFav=false;hideOwnedGuides=false;hours=24;group='all';pokemonFilter='all';if(location.hash!=='#'+v)location.hash=v;notice();render();}
async function save(r=true){if(storage)await extensionAPI.storage.local.set({[K.prefs]:prefs});if(r)refreshDashboard();}
function openGame(){if(storage)extensionAPI.tabs.create({url:'https://pokecatch-online.app/'});else window.open('https://pokecatch-online.app/','_blank','noopener');}
async function refresh(){const b=$('refresh');b.disabled=true;notice('Đang đồng bộ dữ liệu game…');try{if(!storage)throw Error('Hãy chạy trong extension.');const r=await extensionAPI.runtime.sendMessage({type:'megadesk-refresh'});await load();refreshDashboard();notice(r?.progress?.message||r?.error||(r?.progress?.ok?'Đã đồng bộ tiến độ game.':'Mở PokeCatch để đồng bộ tiến độ.'),!!r?.error||r?.progress?.ok===false);}catch(e){notice(e.message,true);}finally{b.disabled=false;}}
async function load(){if(storage){data=await extensionAPI.storage.local.get(Object.values(K));const p=data[K.prefs];if(p)prefs={...prefs,...p,settings:{...prefs.settings,...p.settings}};}}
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
$('nav').querySelectorAll('[data-view]').forEach(b=>{b.setAttribute('title',pages[b.dataset.view]?.[1]||b.textContent);b.setAttribute('aria-label',pages[b.dataset.view]?.[1]||b.textContent);});
$('open-game').onclick=()=>{if(navigationOpen)closeNavigation();openGame();};$('refresh').onclick=refresh;$('theme').onclick=()=>{prefs.settings.theme=prefs.settings.theme==='dark'?'light':'dark';void save();};
window.addEventListener('hashchange',()=>{const v=location.hash.slice(1);if(views[v]&&v!==view){if(navigationOpen)closeNavigation();setView(v);}});
window.addEventListener('resize',()=>document.querySelectorAll('.help-tip:hover,.help-tip:focus').forEach(positionHelp));
window.addEventListener('scroll',()=>document.querySelectorAll('.help-tip:hover,.help-tip:focus').forEach(positionHelp),{capture:true,passive:true});
if(storage)extensionAPI.storage.onChanged.addListener((c,area)=>{
 if(area!=='local')return;
 const changed=Object.values(K).filter(k=>c[k]);
 if(!changed.length)return;
 for(const k of changed)data[k]=c[k].newValue;
 if(c[K.prefs])prefs={...prefs,...c[K.prefs].newValue,settings:{...prefs.settings,...c[K.prefs].newValue?.settings}};
 if(interacting()){pageDirty=true;sourceBar();}else refreshDashboard();
});
(async()=>{await load();view=views[location.hash.slice(1)]?location.hash.slice(1):'raid';render();setInterval(tick,1000);setInterval(()=>{if(!interacting()&&(view==='raid'||view==='loop'||view==='catch'||view==='legendary'||pageDirty)){pageDirty=false;refreshDashboard();}},30000);})();
