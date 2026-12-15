/* Shared icon-based team picker, viewer and local ownership indicators. */
const MegaCommunityTeams=(()=>{
 const normalize=value=>String(value||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
 const publicDex=typeof MegaPokedexReference==='undefined'?[]:MegaPokedexReference.pokemon;
 const byId=new Map(publicDex.map(mon=>[mon.id,mon]));let tooltip=null;
 function icon(paths){
  const element=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))element.setAttribute(key,value);
  for(const d of paths){const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',d);element.append(path);}return element;
 }
 const plus=()=>icon(['M12 5v14M5 12h14']);
 const cross=()=>icon(['m6 6 12 12M18 6 6 18']);
 function ownership(member){
  const saved=player();if(!saved?.ok||!Array.isArray(saved.mons))return null;
  const mon=saved.mons.find(mon=>mon.id===member.id);return !!(member.shiny?mon?.shiny:mon?.normal);
 }
 function ownedCount(team){
  const saved=player();if(!saved?.ok||!Array.isArray(saved.mons))return null;
  return (team||[]).filter(member=>member&&ownership(member)).length;
 }
 function recommend(posts){
  return posts.map(post=>{
   const count=ownedCount(post.team),votes=Number(post.rating_count)||0;
   const score=Number.isFinite(Number(post.score))?Number(post.score):((Number(post.rating_average)||0)*votes+17.5)/(votes+5);
   return {...post,owned_count:count,recommendation_score:score+(count||0),rating_score:score};
  }).sort((a,b)=>b.recommendation_score-a.recommendation_score||b.rating_score-a.rating_score||
   (Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0)||String(a.id).localeCompare(String(b.id)));
 }
 function ownershipText(member){const owned=ownership(member);return owned===null?'Chưa xác định sở hữu — cần đồng bộ game':owned?'Đã sở hữu':'Chưa sở hữu';}
 function ownedIcon(member){
  const owned=ownership(member);return owned===false?null:n('span',{class:'community-owned '+(owned===null?'is-unknown':'is-owned'),role:'img','aria-label':ownershipText(member),title:ownershipText(member)},owned===null?'?':'C');
 }
 function details(member){return byId.get(Number(member.id))||{id:Number(member.id),baseId:Number(member.id),name:member.name||G.nameOf(member.id,storedModel()),types:[],stats:{}};}
 function hideTooltip(){tooltip?.remove();tooltip=null;}
 function showTooltip(anchor,member){
  hideTooltip();const mon=details(member),local=player()?.mons?.find(mon=>mon.id===member.id);
  tooltip=div('community-mon-tooltip',div('community-tip-title',n('strong',{},(member.name||mon.name)+(member.shiny?' · Shiny':''))),
   n('span',{class:'cell-sub'},'#'+member.id+(mon.mega?' · Mega / Primal':'')),div('chip-row',(mon.types||[]).map(typeBadge)),
   div('community-tip-owned',ownedIcon(member),n('span',{},ownershipText(member))),
   local?n('p',{class:'muted'},'Trên máy bạn: '+[local.level?'Lv. tối đa '+local.level:null,local.rank?'Rank tối đa '+local.rank:null].filter(Boolean).join(' · ')):null,
   Object.keys(mon.stats||{}).length?div('community-tip-stats',Object.entries(mon.stats).map(([key,value])=>div('',n('span',{},({hp:'HP',atk:'Atk',def:'Def',spa:'SpA',spd:'SpD',spe:'Spe'})[key]||key),n('strong',{},value)))):null,
   member.build?n('p',{class:'community-note'},member.build):null,mon.statsSource==='base'?n('small',{class:'muted'},'Chỉ số tham khảo của loài gốc.'):null);
  tooltip.setAttribute('role','tooltip');tooltip.id='community-mon-tooltip';(anchor.closest('dialog')||document.body).append(tooltip);
  Object.assign(tooltip.style,tooltipPosition(anchor.getBoundingClientRect(),tooltip.getBoundingClientRect(),{width:document.documentElement.clientWidth,height:document.documentElement.clientHeight}));
 }
 function tile(member,{className='',size=64,onClick,label,selected=false,passive=false,props={}}={}){
  return n(passive?'span':'button',{type:passive?null:'button',class:'community-mon-tile '+className,'aria-label':label||((member.name||details(member).name)+' · '+ownershipText(member)),
   'aria-pressed':!passive&&onClick?String(selected):null,onmouseenter:event=>showTooltip(event.currentTarget,member),onmouseleave:hideTooltip,onfocus:event=>showTooltip(event.currentTarget,member),onblur:hideTooltip,
   onclick:passive?null:event=>{if(onClick){hideTooltip();onClick();}else showTooltip(event.currentTarget,member);},...props},sprite({id:member.id},size,!!member.shiny),member.shiny?n('span',{class:'community-shiny','aria-label':'Shiny'},'✦'):null,ownedIcon(member),!graphics()?n('span',{class:'community-no-art'},'#'+member.id):null);
 }
 function positions(team){
  const slots=Array(6).fill(null);for(const [index,member] of (team||[]).entries()){
   if(!member)continue;const slot=Number.isInteger(member.slot)?member.slot-1:index;if(slot>=0&&slot<6&&!slots[slot])slots[slot]=member;
  }return slots;
 }
 function strip(team,{compact=false,editing=false,active=-1,onSlot,onRemove,onSwap,onOpen,passive=false}={}){
  const slots=editing?team:positions(team);
  return n('div',{class:'community-lineup'+(compact?' is-compact':'')+(editing?' is-editing':''),role:'group','aria-label':'Sáu vị trí đội hình'},slots.map((member,index)=>{
   const props=editing?{'data-slot-index':index,draggable:member?'true':null,
    ondragstart:event=>{if(member)event.dataTransfer.setData('text/plain',String(index));},ondragover:event=>event.preventDefault(),
    ondrop:event=>{event.preventDefault();const from=event.dataTransfer.getData('text/plain');if(/^[0-5]$/.test(from))onSwap(Number(from),index);},
    onkeydown:event=>{if(event.altKey&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();const next=index+(event.key==='ArrowLeft'?-1:1);if(next>=0&&next<6)onSwap(index,next);}}}:{};
   const content=member?tile(member,{className:'community-slot-mon',size:compact?42:88,selected:active===index,passive,
    label:'Vị trí '+(index+1)+': '+member.name+(member.shiny?' Shiny':'')+' · '+ownershipText(member),onClick:editing?()=>onSlot(index):onOpen,props}):
    n(editing?'button':'div',{class:'community-slot-empty',type:editing?'button':null,'aria-label':'Vị trí '+(index+1)+' trống','aria-pressed':editing?String(active===index):null,onclick:editing?()=>onSlot(index):null,...props},plus());
   return div('community-slot-shell'+(active===index?' is-active':''),n('span',{class:'community-position','aria-hidden':'true'},index+1),content,
    editing&&member?n('button',{type:'button',class:'community-slot-remove','aria-label':'Bỏ '+member.name+' khỏi vị trí '+(index+1),onclick:()=>{hideTooltip();onRemove(index);}},cross()):null);
  }));
 }
 function options(){
  const entries=new Map(publicDex.map(mon=>[mon.id,mon]));
  for(const [id,name] of Object.entries(storedModel()?.names||{}))if(!entries.has(Number(id)))entries.set(Number(id),{id:Number(id),baseId:Number(id),name,types:[],stats:{}});
  for(const mon of [...G.R.stones,...G.R.legendary])if(!entries.has(mon.megaId))entries.set(mon.megaId,{id:mon.megaId,baseId:mon.baseId||mon.megaId,name:mon.name,types:mon.types||[],stats:{},mega:true,legendary:G.R.legendary.includes(mon)});
  return [...entries.values()].sort((a,b)=>(a.baseId||a.id)-(b.baseId||b.id)||a.id-b.id);
 }
 const versionBadge=value=>{const version=G.formatGameVersion(value);return n('small',{class:'community-version',title:'Phiên bản game · chỉ đọc'},version?'Phiên bản: '+version:'Chưa xác định phiên bản');};
 function create(dialog,{stage,save,onSaved}){
  const version=G.formatGameVersion(storedModel()?.gameVersion||storedModel()?.build),selected=Array(6).fill(null),pokemon=options();
  let active=Math.max(0,selected.findIndex(member=>!member)),limit=120;const filter={query:'',types:new Set(),form:'',owned:'',regions:new Set()};
  const title=n('input',{required:'',minlength:'3',maxlength:'120',placeholder:'Đặt tên cho đội hình…'});
  const notes=n('textarea',{maxlength:'4000',rows:'2',placeholder:'Cách đánh, kỹ năng hoặc lưu ý khi dùng đội hình…'});
  let shiny=false;
  const error=n('p',{role:'alert',class:'community-form-error'}),slotArea=div('community-slot-area'),grid=div('community-dex-grid'),counter=n('span',{class:'community-selection-count'}),resultCount=n('span',{class:'muted'});
  const submit=n('button',{type:'submit',class:'primary'},'Đăng đội hình');
  function refreshSlots(focus=false){
   const swap=(from,to)=>{[selected[from],selected[to]]=[selected[to],selected[from]];active=to;refreshSlots(true);refreshPicker();};
   slotArea.replaceChildren(strip(selected,{editing:true,active,onSlot:index=>{active=index;refreshSlots(true);},onRemove:index=>{selected[index]=null;active=index;refreshSlots(true);refreshPicker();},onSwap:swap}));
   const count=selected.filter(Boolean).length;counter.textContent=count+' / 6 Pokémon';submit.disabled=count===0;
   if(focus)slotArea.querySelector('[data-slot-index="'+active+'"]')?.focus({preventScroll:true});
  }
  function pick(mon){
   if(selected.some(member=>member?.id===mon.id&&member.shiny===shiny)){error.textContent='Pokémon này đã có trong đội. Có thể thêm một bản thường và một bản Shiny.';return;}
   selected[active]={id:mon.id,name:mon.name,shiny,build:''};
   const next=selected.findIndex((member,index)=>index>active&&!member),first=selected.findIndex(member=>!member);active=next>=0?next:first>=0?first:active;
   error.textContent='';refreshSlots();refreshPicker();
  }
  const more=btn('Xem thêm Pokémon',()=>{limit+=120;refreshPicker();});
  function refreshPicker(){
   hideTooltip();const terms=normalize(filter.query).split(/\s+/).filter(Boolean);
   const matches=pokemon.filter(mon=>terms.every(term=>normalize(mon.name+' #'+mon.id).includes(term))&&(!filter.types.size||mon.types?.some(type=>filter.types.has(type)))&&
    (!filter.form||(filter.form==='mega'?mon.mega:filter.form==='legendary'?mon.legendary:!mon.mega))&&(!filter.regions.size||filter.regions.has(G.pokemonRegion(mon.baseId||mon.id)))&&
    (!filter.owned||(filter.owned==='owned'?ownership({...mon,shiny})===true:ownership({...mon,shiny})===false)));
   resultCount.textContent=matches.length+' / '+pokemon.length+' Pokémon';more.hidden=matches.length<=limit;
   grid.replaceChildren(...(matches.length?matches.slice(0,limit).map(mon=>tile({id:mon.id,name:mon.name,shiny,build:''},{size:56,className:'community-dex-mon',
    selected:selected.some(member=>member?.id===mon.id&&member.shiny===shiny),label:'Thêm '+mon.name+(shiny?' Shiny':'')+' · '+ownershipText({...mon,shiny}),onClick:()=>pick(mon),props:{disabled:selected.some(member=>member?.id===mon.id&&member.shiny===shiny)?'':null}})):
    [n('p',{class:'community-dex-empty'},filter.owned&&!player()?.ok?'Đồng bộ game để lọc Pokémon theo sở hữu.':'Không có Pokémon phù hợp. Thử đổi bộ lọc.')]));
  }
  const change=(key,value)=>{filter[key]=value;limit=120;refreshPicker();};
  const filterButtons=[];
  function filterGroup(label,key,values,multiple=false){
   return n('fieldset',{class:'community-filter-group'},n('legend',{},label),div('community-filter-options',values.map(([value,text,color])=>{
    const rgb=color?.slice(1).match(/../g).map(value=>{const x=parseInt(value,16)/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}),light=rgb?rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722:0;
    const button=n('button',{type:'button',class:'community-filter-chip'+(color?' is-colored':''),'aria-pressed':'false',style:color?{backgroundColor:color,color:light>.179?'#101510':'#ffffff',borderColor:'color-mix(in srgb, '+color+', #000 25%)'}:null,onclick:()=>{
     if(multiple){filter[key].has(value)?filter[key].delete(value):filter[key].add(value);}else filter[key]=filter[key]===value?'':value;
     refreshFilters();limit=120;refreshPicker();
    }},text);filterButtons.push({button,key,value,multiple});return button;
   })));
  }
  function refreshFilters(){for(const {button,key,value,multiple} of filterButtons)button.setAttribute('aria-pressed',String(multiple?filter[key].has(value):filter[key]===value));}
  const search=n('input',{type:'search',placeholder:'Tìm tên Pokémon hoặc #ID…','aria-label':'Tìm Pokémon trong Pokédex',oninput:event=>change('query',event.target.value)});
  const regionColors=['#d83548','#b49219','#21815d','#6165bb','#536171','#356ac8'];
  const filters=n('details',{class:'community-filter-menu'},n('summary',{},icon(['M4 5h16l-6 7v6l-4 2v-8Z']),n('span',{},'Bộ lọc')),
   div('community-filter-panel',div('community-filter-body',filterGroup('Hệ','types',Object.entries(typeColors).map(([key,color])=>[key,key[0].toUpperCase()+key.slice(1),color]),true),
    filterGroup('Vùng','regions',Object.entries(G.REGIONS).map(([key,label],index)=>[key,label,regionColors[index]]),true),
    filterGroup('Dạng','form',[['normal','Cơ bản'],['mega','Mega / Primal'],['legendary','Legendary']]),
    filterGroup('Sở hữu','owned',[['owned','Đã sở hữu'],['missing','Chưa sở hữu']])),
    div('community-filter-footer',btn('Xóa bộ lọc',()=>{filter.types.clear();filter.regions.clear();filter.form='';filter.owned='';filter.query='';search.value='';refreshFilters();limit=120;refreshPicker();},'link-btn'),btn('Xong',()=>{filters.open=false;},'secondary compact'))));
  filters.addEventListener('toggle',()=>{if(filters.open){const available=dialog.getBoundingClientRect().bottom-filters.getBoundingClientRect().bottom-16;filters.querySelector('.community-filter-panel').style.maxHeight=Math.max(100,Math.min(470,available))+'px';}});
  filters.addEventListener('keydown',event=>{if(event.key==='Escape'&&filters.open){event.preventDefault();event.stopPropagation();filters.open=false;filters.querySelector('summary').focus();}});
  const outside=event=>{if(!filters.contains(event.target))filters.open=false;};dialog.addEventListener('click',outside);dialog.addEventListener('close',()=>dialog.removeEventListener('click',outside),{once:true});
  const shinyToggle=btn('Shiny',()=>{shiny=!shiny;shinyToggle.setAttribute('aria-pressed',String(shiny));refreshPicker();},'secondary compact');
  shinyToggle.setAttribute('aria-pressed','false');
  const controls=div('community-dex-filters',search,shinyToggle,filters);
  const useTeam=btn('Dùng đội hiện tại',()=>{
   const team=(player()?.mons||[]).filter(mon=>mon.team).map(mon=>({id:mon.id,name:details(mon).name,shiny:!mon.normal&&!!mon.shiny,build:''})).filter((mon,index,all)=>all.findIndex(other=>other.id===mon.id&&other.shiny===mon.shiny)===index).slice(0,6);
   if(!team.length){error.textContent='Chưa có đội đang dùng trong bản đồng bộ. Hãy đồng bộ game trước.';return;}
   selected.fill(null);team.forEach((member,index)=>{selected[index]=member;});active=team.length<6?team.length:0;refreshSlots();refreshPicker();error.textContent='Đã điền theo dữ liệu gộp theo loài. Kiểm tra lại vị trí trước khi đăng.';
  });
  const form=n('form',{class:'community-builder',onsubmit:async event=>{
   event.preventDefault();if(submit.disabled)return;error.textContent='';hideTooltip();
   try{
    const team=selected.map((member,index)=>member?{id:member.id,name:member.name,shiny:member.shiny,build:member.build||'',slot:index+1}:null).filter(Boolean);
    if(!team.length)throw Error('Chọn ít nhất một Pokémon.');submit.disabled=true;
    if(new Set(team.map(mon=>mon.id+':'+mon.shiny)).size!==team.length)throw Error('Mỗi Pokémon cùng dạng thường/Shiny chỉ được thêm một lần.');
    await save({p_id:null,p_stage:stage.id,p_title:title.value.trim(),p_nickname:'',p_difficulty:'',p_version:version,p_notes:notes.value.trim(),p_team:team});
    dialog.close();await onSaved();
   }catch(failure){error.textContent=failure.message;}finally{submit.disabled=selected.every(member=>!member);}
  }},field('Tiêu đề',title),field('Ghi chú',notes),div('community-builder-heading',n('strong',{},stage.name),counter),slotArea,
   div('community-lineup-toolbar',n('p',{class:'community-lineup-help'},'Chọn vị trí rồi chọn Pokémon bên dưới. Kéo thả hoặc Alt + ← / → để đổi chỗ.'),useTeam),
   div('community-pokedex',div('community-pokedex-heading',n('h3',{},'Pokédex'),resultCount),controls,grid,more),error,
   div('community-builder-footer',n('span',{class:'community-privacy'},'C: đã sở hữu đúng dạng · Sau khi đăng chỉ sửa được ghi chú.'),submit));
  dialog.classList.add('has-community-builder');dialog.addEventListener('close',()=>dialog.classList.remove('has-community-builder'),{once:true});
  dialog.append(form);refreshSlots();refreshPicker();if(!dialog.open)dialog.showModal();
 }
 window.addEventListener('scroll',hideTooltip,{capture:true,passive:true});window.addEventListener('resize',hideTooltip);
 return {strip,versionBadge,create,hideTooltip,ownedCount,recommend};
})();
