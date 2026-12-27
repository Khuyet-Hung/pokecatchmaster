const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {model,player}=require('./game-model.test.cjs');
// A tiny DOM harness for smoke-testing page construction, not a real Chrome install.
class SimNode{
 constructor(tag=''){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.style={setProperty(){}};this.dataset={};this.classList={toggle(){}};this._text='';this.listeners={};}
 append(...items){for(const item of items){if(item instanceof SimNode)this.children.push(item);else{const text=new SimNode();text.textContent=String(item);this.children.push(text);}}}
 replaceChildren(...items){this.children=[];this.append(...items);}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v);if(k==='data-time')this.dataset.time=String(v);}
 getAttribute(k){return this.attrs[k]??null;}
 removeAttribute(k){delete this.attrs[k];}
 showModal(){this.open=true;}
 close(){this.open=false;}
 addEventListener(k,v){this.listeners[k]=v;}
 focus(){}
 querySelectorAll(selector){const all=this.children.flatMap(e=>[e,...e.querySelectorAll(selector)]);return selector==='[data-raid-key]'?all.filter(e=>e.attrs['data-raid-key']):[];}
 set textContent(s){this._text=String(s||'');this.children=[];}
 get textContent(){return this._text+this.children.map(c=>c?.textContent||'').join(' ');}
}
const nodes=new Map();
const doc={querySelectorAll:()=>[],createElement:t=>new SimNode(t),createElementNS:(_,t)=>new SimNode(t),createTextNode:s=>{const e=new SimNode();e.textContent=s;return e;},getElementById:id=>{if(!nodes.has(id))nodes.set(id,new SimNode('div'));return nodes.get(id);},documentElement:new SimNode('html'),querySelector:()=>null,querySelectorAll:()=>[],activeElement:null};
const context={MegaI18n:require('../extension/i18n.js'),document:doc,Node:SimNode,window:{addEventListener(){},open(){}},location:{hash:''},console,Intl,Date,URL,Blob,setTimeout:()=>0,setInterval:()=>0,queueMicrotask:()=>{},structuredClone};
vm.createContext(context);
for(const f of ['reference.js','game-model.js','core.js','visuals.js','map-reference.js','guide-reference.js','pokedex-reference.js','community-team.js','community-ui.js','underground.js','resource-loop.js','dashboard.js'])vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'..','extension',f),'utf8'),context,{filename:f});
context.fixture={model,player};
vm.runInContext("data[K.model]=fixture.model; data[K.player]=fixture.player; data[K.status]={build:fixture.model.build,state:'ready',diagnostics:fixture.model.diagnostics}; for(const v of Object.keys(views)){view=v;render();if(!document.getElementById('view').children.length)throw Error(v+' not rendered');} ",context);
vm.runInContext("data={};for(const v of Object.keys(views)){view=v;render();if(!document.getElementById('view').children.length)throw Error(v+' missing empty state');}",context);
console.log('PASS — dashboard sections render with and without data (DOM smoke harness)');
vm.runInContext("prefs.settings.graphics=true;let spriteTest=sprite({megaId:73341,name:'Mega Altaria'},52);if(spriteTest.children[0].attrs.src!=='https://pokecatch-online.app/assets/pokemon/73341.png')throw Error('wrong sprite URL');prefs.settings.spriteMode='shiny';if(sprite({id:212},52).children[0].attrs.src!=='https://pokecatch-online.app/assets/pokemon/shiny/212.png')throw Error('shiny view');spriteTest.children[0].listeners.error();if(!spriteTest.children[0].hidden||spriteTest.children[1].hidden)throw Error('fallback');prefs.settings.graphics=false;if(sprite({id:212})!==null||itemIcon('mega')!==null)throw Error('graphics off');prefs.settings.graphics=true;if(!wx('Rain').textContent.includes('Rain'))throw Error('weather text missing');",context);
console.log('PASS — Normal/Shiny choice, image error fallback, graphics off, weather label');
vm.runInContext("const tip=help('Điều kiện Raid');if(tip.attrs.tabindex!=='0'||tip.attrs['aria-label']!=='Điều kiện Raid')throw Error('tooltip inaccessible');if(sprite({id:212}).attrs.title)throw Error('redundant sprite hint');",context);
console.log('PASS — keyboard-accessible help and no redundant sprite title');
vm.runInContext(`
 data[K.model]=fixture.model;data[K.player]=fixture.player;data[K.status]={build:fixture.model.build,state:'ready'};
 view='raid';render();
 if(document.getElementById('header-stats').children.length)throw Error('raid stats should be removed');
 const walk=e=>[e,...e.children.flatMap(walk)];
 if(walk(document.getElementById('view')).some(e=>e.className==='metrics'||e.className==='header-stat'))throw Error('summary duplicated in content');
 for(const state of ['ready','stale'])for(const latest of [null,'new-build']){
  data[K.status]={state,latestBuild:latest};sourceBar();
  const source=document.getElementById('source-status');
  if(source.children.some(e=>e.tagName!=='SPAN'))throw Error('status contains literal null/undefined');
  if(state==='stale'&&!source.textContent.includes('Lỗi đồng bộ'))throw Error('sync error hidden');
  if(latest&&!source.textContent.includes('Bản mới'))throw Error('new build hidden');
 }
 view='pokemon';render();if(!document.getElementById('header-stats').textContent.includes('Shiny'))throw Error('pokemon summary missing');
 view='settings';render();if(document.getElementById('header-stats').children.length)throw Error('stale header summary');
 data={};view='raid';render();if(!document.getElementById('source-status').textContent.includes('Chưa kết nối game'))throw Error('offline state missing');
`,context);
console.log('PASS — compact header summaries, view switching, connection errors and no literal null text');
vm.runInContext(`
 const testStart=Date.UTC(2026,11,14,9);
 prefs.settings.timezone='Asia/Ho_Chi_Minh';
 if(dt(testStart)!=='16:00 14/12')throw Error('date format');
 const timeCell=raidTime({start:testStart,end:testStart+G.HOUR});
 if(timeCell.children[0].textContent!=='16:00-17:00'||timeCell.children[1].textContent!=='14/12')throw Error('raid time layout');
 if(!raidTime({start:Date.UTC(2026,11,14,16),end:Date.UTC(2026,11,14,17)}).children[1].textContent.includes('14/12 → 15/12'))throw Error('midnight date range');
 prefs.settings.timezone='UTC';if(dt(testStart)!=='09:00 14/12')throw Error('UTC format');prefs.settings.timezone='Asia/Ho_Chi_Minh';
 const originalRaidEvents=raidEvents,baseTime=Date.now()+G.HOUR;
 const raidFixture=(name,slot,weather)=>({name,start:baseTime+slot*G.HOUR,end:baseTime+(slot+1)*G.HOUR,megaId:212,region:'Sinnoh',location:'Ch. 56 · Sinnoh Route 216',weather,rate:.03});
 const raidList=[raidFixture('Boss A',0,'Rain'),raidFixture('Boss B',0,'Snow'),raidFixture('Boss C',1,'Storm'),raidFixture('Boss D',2,'Clear'),raidFixture('Boss E',3,'Rain')];
 raidList[2].megaId=73341;raidList[2].location='Chapter 21 · Lake of Rage';
 raidEvents=()=>raidList;featuredRaidKey='';
 try{
  const hero=raidFeatured(),choices=walk(hero).filter(e=>e.tagName==='BUTTON');
  if(hero.tagName!=='DETAILS'||choices.length!==2)throw Error('same-time chooser missing');
  hero.open=true;
  const originalQuery=document.querySelector;document.querySelector=()=>hero;
  if(!interacting())throw Error('open chooser should pause automatic rendering');
  document.querySelector=originalQuery;
  choices[1].listeners.click();
  const selected=document.getElementById('featured-raid').children[0];
  if(selected.open)throw Error('chooser did not close');
  if(!selected.children[0].textContent.includes('Boss B')||selected.children[0].textContent.includes('Boss A'))throw Error('selected boss not shown');
  if(!selected.children[0].textContent.includes('Snow'))throw Error('selected weather not updated');
  if(featuredRaids(raidList).target.name!=='Boss B')throw Error('selection lost on refresh');
  if(featuredRaids(raidList,baseTime+2*G.HOUR).target.name!=='Boss D')throw Error('expired selection not replaced');
  const rows=walk(raidRows()).filter(e=>e.tagName==='TR'&&e.className?.includes('raid-upcoming'));
  if(rows.length!==3||!rows[0].textContent.includes('Tiếp theo')||!rows[2].textContent.includes('Sắp tới'))throw Error('upcoming highlights');
  if(!rows[0].textContent.includes('Sinnoh – Icicle Badge'))throw Error('Raid location missing region and chapter name');
  if(raidFeatured([raidList[0]]).tagName==='DETAILS')throw Error('unnecessary chooser');
  if(featuredRaids([]).target)throw Error('empty schedule');
 }finally{raidEvents=originalRaidEvents;featuredRaidKey='';}
 data[K.model]=fixture.model;data[K.player]=fixture.player;
 for(const v of Object.keys(views)){view=v;render();if(/dự báo|dự đoán/i.test(document.getElementById('view').textContent+document.getElementById('page-help').textContent))throw Error(v+' contains removed wording');}
`,context);
console.log('PASS — date/time layout, same-time Boss collapse selection, retained selection, expiry and table highlights');
vm.runInContext(`
 const savedLoopData=data,savedLoopQuery=q,savedLoopRegion=region;
 try{
  const loopChapters=Array.from({length:8},(_,index)=>({index,region:'kanto',routes:[]}));
  loopChapters[0].routes=[{name:'Route 1',weather:'rain'}];
  loopChapters[7].routes=[{name:'Route 1',weather:'clear'}];
  data={[K.model]:{build:'loop-test',weather:fixture.model.weather,chapters:loopChapters}};
  q='Mega Blastoise';region='';onlyFav=false;
  const loopCard=walk(loopRows()).find(e=>e.className==='data-card loop-card');
  const statuses=walk(loopCard).filter(e=>e.className?.startsWith('loop-status '));
  if(statuses.length!==3||statuses[0].textContent!=='Đúng thời tiết'||statuses[1].textContent!=='Chưa đúng'||statuses[2].textContent!=='Chưa rõ')throw Error('location states were sorted or displayed incorrectly');
  const [visible,extra]=loopCard.children.slice(1,3);
  if(visible.children.length!==2||extra.tagName!=='DETAILS'||'open' in extra.attrs||extra.children[1].children.length!==1)throw Error('expected two visible locations and one collapsed location');
  const [collapse]=extra.children;
  if(!collapse.textContent.includes('Thêm 1 địa điểm'))throw Error('missing expansion label');
  const [mapSummary,mapDetail]=visible.children[1].children[0].children;
  if(mapSummary.textContent.includes('Route 1')||mapSummary.textContent.includes('Clear')||!mapDetail.textContent.includes('Route 1')||!mapDetail.textContent.includes('Hiện tại: Clear'))throw Error('route and weather should appear only in expanded details');
  if(!loopCard.textContent.includes('Rơi đá 1%')||!loopCard.textContent.includes('Sở hữu'))throw Error('farm/ownership labels unclear');
  if(!walk(loopCard).some(e=>e.tagName==='IMG'&&e.attrs.width==='64'))throw Error('Pokemon artwork shrunk');
  const place=walk(loopCard).find(e=>e.className==='loop-place-name');
  if(place.textContent!=='Kanto – Boulder Badge')throw Error('expected region and chapter name in banner');
  const ownershipBadges=walk(loopCard).find(e=>e.className==='count-pills');
  if(ownershipBadges.children.map(e=>e.children[0].textContent).join('/')!=='Normal/Shiny'||
     ownershipBadges.children.some(e=>e.tagName==='BUTTON'||!e.textContent.endsWith('Chưa xác định')||
      e.attrs.tabindex!==undefined||e.attrs.title!==undefined||e.children[1].className!=='sr-only'))throw Error('ownership must show compact labels without a tooltip');
 }finally{data=savedLoopData;q=savedLoopQuery;region=savedLoopRegion;}
`,context);
console.log('PASS — chapter-first banners, expandable location details and separate weather states');
vm.runInContext(`
 const edgeTip=tooltipPosition({left:340,top:750,bottom:770},{width:280,height:100},{width:360,height:800});
 if(parseFloat(edgeTip.left)<8||parseFloat(edgeTip.left)+280>352||parseFloat(edgeTip.top)+100>792)throw Error('tooltip overflows viewport');
 const nextTime=Date.UTC(2026,11,14,13);
 const waiting=nodeLine({chapter:2,region:'Kanto',place:'Route 3',condition:'night'},{known:true,available:false},nextTime,nextTime-G.HOUR);
 if(!waiting.textContent.includes('Từ '+dt(nextTime,false))||waiting.textContent.includes(dateOnly(nextTime))||!waiting.children[0].children[1].textContent.includes('20:00–08:00'))throw Error('same-day time should omit date and put the schedule in details');
 const waitingRain=nodeLine({chapter:1,region:'Kanto',place:'Route 1',condition:'rain'},{known:true,available:false,currentWeather:'Clear'},nextTime,nextTime-G.DAY);
 if(!waitingRain.textContent.includes('Từ '+dt(nextTime)))throw Error('next-day weather should include the date');
 const noRain=nodeLine({chapter:1,region:'Kanto',place:'Route 1',condition:'rain'},{known:true,available:false,currentWeather:'Clear'});
 if(!noRain.children[0].children[1].textContent.includes('Chưa thấy Rain trong 7 ngày tới'))throw Error('missing future weather details');
 const savedOwned=prefs.owned,originalStoneData=data,stone=G.R.loop[0],stoneKey=C.keyOf(stone.name);
 try{
  prefs.owned={[stoneKey]:{normal:true,shiny:true}};
  data={};
  if(!stoneMechanic(stone).includes('Chưa xác định'))throw Error('legacy marks must not supply ownership');
  const syncedStone={normalKnown:true,shinyKnown:true,normal:true};
  data={[K.player]:{ok:true,stones:{[stone.key]:syncedStone}}};
  if(!stoneMechanic(stone).includes('chắc chắn là Shiny'))throw Error('missing-color rule missing');
  const detailBadges=walk(stoneDetail(stone)).find(e=>e.className==='count-pills').children;
  if(!detailBadges[0].textContent.endsWith('Trong túi')||
     !detailBadges[1].textContent.endsWith('Chưa có'))throw Error('stone detail must show both synced states');
  if(stoneMechanic(G.R.raid[0]).includes('chắc chắn là Shiny'))throw Error('farm rule incorrectly applied to Raid');
  syncedStone.normal=false;syncedStone.shiny=true;
  if(!stoneMechanic(stone).includes('chắc chắn là Normal'))throw Error('reverse missing-color rule');
  syncedStone.normal=true;
  if(!stoneMechanic(stone).includes('loại khỏi lượt rơi'))throw Error('completed stone pool rule');
 }finally{prefs.owned=savedOwned;data=originalStoneData;}
`,context);
console.log('PASS — clamped tooltips, next suitable time/weather and distinct farm/Raid stone mechanics');
vm.runInContext(`
 const oldMapData=data,oldGraphics=prefs.settings.graphics;
 try{
  data={};prefs.settings.graphics=true;
  const images=e=>walk(e).filter(c=>c.tagName==='IMG');
  const forest=images(mapBanner({chapter:1,place:'Viridian Forest'},'Forest'));
  const laterForest=images(mapBanner({chapter:8,place:'Viridian Forest'},'Forest'));
  const raidBanner=raidMap({region:'Sinnoh',location:'Chapter 56 · Sinnoh Route 216'});
  const sinnoh=images(raidBanner);
  if(!forest[0]?.attrs.src.endsWith('/12-foret-jade-v2-710x400.webp')||!forest[1]?.attrs.src.endsWith('/still/brock.png')||
     forest[0].attrs.src!==laterForest[0]?.attrs.src||!laterForest[1]?.attrs.src.endsWith('/still/giovanni.png')||
     !sinnoh[0]?.attrs.src.endsWith('/sinnoh-route-216-710x400.webp'))throw Error('map art absent before sync or wrong Gym Leader for chapter');
  if(!raidBanner.className.includes('map-raid')||
     !raidBanner.textContent.includes('Sinnoh – Icicle Badge')||
     raidBanner.textContent.includes('Route 216')||
     walk(raidBanner).some(e=>['DETAILS','SUMMARY'].includes(e.tagName)))throw Error('Raid location should be a plain chapter banner');
  const silver=images(mapBanner({chapter:31,place:'Summit'},'Mt. Silver'));
  const lake=images(raidMap({region:'Johto',location:'Chapter 21 · Lake of Rage'}));
  if(!silver.some(e=>e.attrs.src.endsWith('/still/red.png'))||!lake.some(e=>e.attrs.src.endsWith('/pokemon/shiny/130.png')))throw Error('chapter boss portrait missing');
  data={[K.model]:{build:'cached',chapters:[],mapArt:{places:{forest:'saved'},scenes:{saved:'assets/bg/scenes/saved.webp'}}},[K.status]:{build:'new'}};
  if(!images(mapBanner({place:'Forest'},'Forest'))[0]?.attrs.src.endsWith('/saved.webp'))throw Error('usable cached asset discarded during sync');
  prefs.settings.graphics=false;
  if(images(mapBanner({chapter:1,place:'Viridian Forest'},'Forest')).length)throw Error('map art ignores graphics setting');
 }finally{data=oldMapData;prefs.settings.graphics=oldGraphics;}
`,context);
console.log('PASS — map banners load with missing or stale sync and preserve chapter-specific Gym Leader icons');
vm.runInContext(`
 const previousCreateElement=document.createElement;
 const pixels=new Uint8ClampedArray(12*16*4);
 for(let y=3;y<=13;y++)for(let x=y<7?4:2;x<=(y<7?7:9);x++)pixels[(y*12+x)*4+3]=255;
 let rectangle;
 document.createElement=()=>({toDataURL:()=> 'data:head',getContext:()=>({
  getImageData:()=>({data:pixels}),
  drawImage:(...args)=>{if(args.length===9)rectangle=args.slice(1,5);}
 })});
 try{
  if(trainerHead({},12,16)!=='data:head'||String(rectangle)!=='4,3,4,4')throw Error('portrait crop should follow the visible head and omit the lower body');
 }finally{document.createElement=previousCreateElement;}
`,context);
console.log('PASS — trainer portrait crops the top of the visible sprite');
vm.runInContext(`
 const originalData=data,originalOwned=prefs.owned;
 try{
  prefs.owned={[C.keyOf('Mega Venusaur')]:{normal:true,shiny:true}};
  const stones=Object.fromEntries(G.R.loop.map(x=>[x.key,{normalKnown:true,shinyKnown:true,normal:x.key==='venusaurite'}]));
  data={[K.player]:{ok:true,unlocked:101,kalosLeagueDone:true,mons:[],stoneSpots:{},stones}};
  const now=new Date(2026,11,14,12).getTime();
  const recommendations=farmHighlights(now);
  const cards=walk(recommendations).filter(e=>e.className==='farm-card');
  const forest=cards.find(card=>card.textContent.includes('Viridian Forest'));
  if(cards.length!==3||!forest||!forest.textContent.includes('3 đá còn thiếu')||
     !forest.textContent.includes('Treo đến ')||!forest.textContent.includes('Thiếu Shiny'))throw Error('farm shortlist missing visible route, count, colour or end time');
  const [summary,detail]=forest.children;
  if(forest.tagName!=='DETAILS'||'open' in forest.attrs||summary.tagName!=='SUMMARY'||summary.textContent.includes('Viridian Forest'))throw Error('recommendation should start collapsed with the route only in details');
  if(!detail.textContent.includes('1%')||!detail.textContent.includes('Đang đủ điều kiện farm 3')||
     !walk(detail).some(e=>e.tagName==='IMG'&&e.attrs.src.includes('/assets/pokemon/')))throw Error('expanded recommendation missing a rate, reason or Pokemon sprite');
  forest.listeners.toggle({currentTarget:{isConnected:true,open:true}});
  const reopened=walk(farmHighlights(now)).find(e=>e.className==='farm-card'&&e.textContent.includes('Viridian Forest')&&'open' in e.attrs);
  if(!reopened)throw Error('expanded recommendation closed on automatic refresh');
 }finally{data=originalData;prefs.owned=originalOwned;expandedFarmMaps.clear();}
`,context);
console.log('PASS — recommendations start collapsed and reveal rates, Pokemon art and ranking reasons');
vm.runInContext(`
 const savedData=data,savedFilter=pokemonFilter,savedMode=prefs.settings.spriteMode;
 try{
  data={[K.player]:{ok:true,mons:[
   {id:152,normal:1,shiny:0,team:0},
   {id:153,normal:1,shiny:2,team:1},
   {id:1,normal:0,shiny:1,team:0}
  ]}};
  pokemonFilter='all';prefs.settings.spriteMode='shiny';
  const grid=pokemonRows(),elements=walk(grid);
  const cards=elements.filter(e=>e.className==='pokemon-card');
  const normal=cards.find(e=>e.textContent.includes('No. 152'));
  const shiny=cards.find(e=>e.textContent.includes('No. 153'));
  if(elements.filter(e=>e.className==='pokemon-region').length!==2||
     !elements.some(e=>e.attrs['data-region']==='johto'))throw Error('Pokemon must be grouped by region');
  if(walk(normal).some(e=>e.className==='pokemon-shiny')||
     !walk(normal).some(e=>e.attrs.src?.endsWith('/pokemon/152.png')))throw Error('normal-only card must not imply shiny ownership');
  if(!walk(shiny).some(e=>e.className==='pokemon-shiny'&&e.attrs['aria-label']==='2 Shiny')||
     !walk(shiny).some(e=>e.attrs.src?.endsWith('/pokemon/shiny/153.png')))throw Error('owned shiny marker or artwork missing');
  pokemonFilter='shiny';
  if(walk(pokemonRows()).some(e=>e.textContent==='No. 152'))throw Error('shiny filter includes normal-only Pokemon');
  if('weather' in views)throw Error('standalone weather page still registered');
 }finally{data=savedData;pokemonFilter=savedFilter;prefs.settings.spriteMode=savedMode;}
`,context);
console.log('PASS — Pokémon grid groups regions and only marks owned Shiny Pokémon');
vm.runInContext(`
 q='';group='all';onlyFav=false;view='collection';selectedStone=null;stoneColor='normal';
 const collection=collectionRows(),nodes=walk(collection);
 const slots=nodes.filter(e=>e.className?.startsWith('stone-slot ')||e.className==='stone-slot');
 if(slots.length!==50)throw Error('expected 42 stones and 8 legendary forms');
 const charizard=slots.find(e=>e.textContent.includes('Charizardite X'));
 charizard.listeners.click();
 const picked=walk(document.getElementById('rows')).find(e=>e.className==='stone-detail');
 if(!picked?.textContent.includes('Route 3')||!picked.textContent.includes('Ban đêm'))throw Error('selection must show the stone location and conditions');
 stoneColor='shiny';
 const lucario=stoneDetail(collectionRefs().find(x=>x.key==='lucarionite'));
 if(!lucario.textContent.includes('Tower of Mastery')||lucario.textContent.includes('Cốt truyện'))throw Error('shiny stone must show the correct acquisition route');
`,context);
console.log('PASS — collection slots select locations and show sources for each stone color');
vm.runInContext(`
 const savedGuideQuery=q,savedGuideView=view,savedGuideGraphics=prefs.settings.graphics;
 const guideDialog=$('guide-dialog');
 try{
  for(const query of ['Regigigas','REGIGIGAS','snowpoint temple','  Icicle   Badge  ','Regice','377','đền Snowpoint','den snowpoint']){
   if(matchingGuides(query)[0]?.id!=='regigigas')throw Error('guide lookup failed for '+query);
  }
  if(matchingGuides('Regigigas unknown map').length)throw Error('all search terms must match');
  if(matchingGuides('not-a-pokemon').length)throw Error('unknown search must be empty');
  prefs.settings.graphics=true;view='guides';q='Snowpoint';
  const results=walk(guideRows());
  const result=results.find(e=>e.className==='guide-result');
  if(!result?.textContent.includes('4 bước')||!result.textContent.includes('Snowpoint Temple'))throw Error('guide result lacks location or step count');
  result.listeners.click();
  if(!guideDialog.open)throw Error('guide result did not open modal');
  const [header,tabs,card]=guideDialog.children;
  const [content,controls]=card.children;
  const [previous,next]=controls.children;
  const text=()=>content.textContent;
  const images=()=>walk(content).filter(e=>e.tagName==='IMG');
  if(!previous.disabled||images().length!==3||!text().includes('Registeel'))throw Error('initial trio missing');
  images()[0].listeners.error();
  if(!images()[0].hidden||!text().includes('Regirock'))throw Error('failed image must preserve Pokemon name');
  next.listeners.click();
  if(!text().includes('Icicle Badge')||!text().includes('Snowpoint Temple'))throw Error('temple step missing');
  next.listeners.click();
  if(!text().includes('Show a Pokémon')||images().length!==3)throw Error('door action missing');
  next.listeners.click();
  if(!images()[0]?.attrs.src.endsWith('/pokemon/486.png')||!text().includes('cấp 100')||!next.textContent.includes('Xem lại'))throw Error('catch step missing');
  next.listeners.click();
  if(!previous.disabled||!header.textContent.includes('Bước 1 / 4'))throw Error('restart failed');
  tabs.children[2].listeners.click();
  if(tabs.children[2].attrs['aria-current']!=='step'||!text().includes('Show a Pokémon'))throw Error('step tabs failed');
  previous.listeners.click();
  if(!header.textContent.includes('Bước 2 / 4'))throw Error('previous step failed');
  header.children[2].listeners.click();
  if(guideDialog.open)throw Error('close failed');
  result.listeners.click();
  if(!guideDialog.open||!guideDialog.textContent.includes('Bước 1 / 4'))throw Error('reopen must restart');
  const originalSelector=document.querySelector;
  document.querySelector=selector=>selector.includes('.guide-dialog[open]')?guideDialog:null;
  try{if(!interacting())throw Error('modal must pause background rendering');}finally{document.querySelector=originalSelector;}
  setView('raid');
  if(guideDialog.open)throw Error('navigating away must close modal');
  prefs.settings.graphics=false;openGuide('regigigas');
  if(walk(guideDialog).some(e=>e.tagName==='IMG')||!guideDialog.textContent.includes('Regice'))throw Error('graphics setting not respected');
  guideDialog.close();
  openGuide('missing');
  if(guideDialog.open)throw Error('unknown guide opened');
  view='guides';q='missing';renderRows();
  if(!$('rows').textContent.includes('Không tìm thấy'))throw Error('search empty state missing');
  q='';renderRows();
  if(!$('rows').textContent.includes('Regigigas'))throw Error('cleared search missing results');
 }finally{
  q=savedGuideQuery;view=savedGuideView;prefs.settings.graphics=savedGuideGraphics;guideDialog.close();
 }
`,context);
console.log('PASS — guide search, modal steps, graphics settings, reopen and navigation');
vm.runInContext(`
 {
 const savedGuideQuery=q,savedGuideGraphics=prefs.settings.graphics;
 try{
  prefs.settings.graphics=true;
  if(guideLibrary.length!==29)throw Error('collected guide count');
  if(new Set(guideLibrary.map(guide=>guide.id)).size!==guideLibrary.length)throw Error('duplicate guide IDs');
  for(const guide of guideLibrary){
   if(!guide.name||!guide.map||!guide.region||guide.steps.length<2||guide.steps.length>4)throw Error('incomplete guide '+guide.id);
   if(!guide.pokemon.some(pokemon=>pokemon.id===guide.targetId))throw Error('target missing from guide '+guide.id);
   if(guide.pokemon.some(pokemon=>!pokemon.name||!Number.isInteger(pokemon.id)))throw Error('invalid Pokemon in '+guide.id);
   if(!matchingGuides(guide.name).some(found=>found.id===guide.id)||!matchingGuides(guide.map).some(found=>found.id===guide.id))throw Error('guide is not searchable '+guide.id);
   const automaticRoute=/\\b(?:routes?|chapter|ch\\.)\\s*\\d/i;
   if(automaticRoute.test(guide.map))throw Error('guide card points to an automatic route '+guide.id);
   for(const step of guide.steps){
    if(!step.label||!step.title||!step.detail)throw Error('missing step content '+guide.id);
    if(step.pokemon&&step.places)throw Error('step has conflicting visuals '+guide.id);
    if([step.label,step.title,step.detail,...(step.places||[])].some(value=>automaticRoute.test(value)))throw Error('guide step points to an automatic route '+guide.id);
    if(step.pokemon?.some(id=>!guide.pokemon.some(pokemon=>pokemon.id===id)))throw Error('unknown step Pokemon '+guide.id);
   }
   openGuide(guide.id);
   const dialog=$('guide-dialog'),[header,tabs,card]=dialog.children;
   const [content,controls]=card.children;
   for(let index=0;index<guide.steps.length;index++){
    if(!header.textContent.includes('Bước '+(index+1)+' / '+guide.steps.length)||!content.textContent.includes(guide.steps[index].title))throw Error('wrong step '+guide.id);
    const images=walk(content).filter(node=>node.tagName==='IMG');
    if(images.length!==(guide.steps[index].pokemon?.length||0))throw Error('missing step images '+guide.id);
    controls.children[1].listeners.click();
   }
   if(!header.textContent.includes('Bước 1 /'))throw Error('guide did not restart '+guide.id);
   dialog.close();
  }
  const getGuide=id=>guideLibrary.find(guide=>guide.id===id);
  const spiritomb=getGuide('spiritomb');
  if(spiritomb.steps[0].pokemon.length!==16||new Set(spiritomb.steps[0].pokemon).size!==16||!spiritomb.steps[1].title.includes('108'))throw Error('Spiritomb checklist incomplete');
  openGuide('spiritomb');
  if(!walk($('guide-dialog')).some(node=>node.className==='guide-pokemon-row is-many'&&node.attrs.tabindex==='0'))throw Error('long checklist not keyboard scrollable');
  $('guide-dialog').close();
  const frost=getGuide('rotom-frost');
  if(!frost.steps[1].detail.includes('Blizzard')||frost.steps[1].detail.includes('Snow'))throw Error('Frost must use the first-encounter Blizzard requirement');
  openGuide('red-gyarados');
  const dialog=$('guide-dialog');
  dialog.children[1].children[2].listeners.click();
  if(!walk(dialog).some(node=>node.attrs.src?.endsWith('/pokemon/shiny/130.png')))throw Error('red Gyarados must use Shiny art');
  dialog.close();
  openGuide('shoal-cave');
  if(!dialog.children[0].textContent.includes('Mở Ice Room')||dialog.children[0].textContent.includes('Bắt Shoal'))throw Error('map guide heading incorrect');
  dialog.close();
  for(const query of ['prism scale','108 souls','broken fang','rotom frost','day care','trang non','devon scope']){
   if(!matchingGuides(query).length)throw Error('missing mechanism keyword '+query);
  }
 }finally{q=savedGuideQuery;prefs.settings.graphics=savedGuideGraphics;$('guide-dialog').close();}
 }
`,context);
console.log('PASS — all 29 collected guides, Pokemon references, step navigation and special conditions');
vm.runInContext(`
 {
 const oldData=data,oldView=view,oldQuery=q,oldRegion=region,oldHideOwned=hideOwnedGuides;
 try{
  data={[K.player]:{ok:true,mons:[]}};view='guides';q=region='';hideOwnedGuides=false;
  const cards=()=>walk(guideRows()).filter(node=>node.className==='guide-result');
  const visible=name=>cards().some(card=>card.children.some(node=>node.className==='guide-result-copy'&&node.children[0].textContent===name));
  const guide=id=>guideLibrary.find(entry=>entry.id===id);
  const page=guidesPage();
  const regionSelect=walk(page).find(node=>node.tagName==='SELECT');
  const regions=regionSelect.children.map(option=>option.value);
  if(regions.join('/')!=='/Kanto/Johto/Hoenn/Sinnoh/Unova/Kalos')throw Error('guide region options');
  for(const name of regions.slice(1)){
   regionSelect.listeners.change({target:{value:name}});
   if(region!==name||cards().length!==guideLibrary.filter(entry=>entry.region===name).length)throw Error('region filter '+name);
  }
  region='';
  const synced={ok:true,mons:[{id:486,normal:0,shiny:1},{id:130,normal:1,shiny:0},{id:490,normal:1,shiny:0},{id:703,normal:1,shiny:0},{id:361,normal:1,shiny:0}]};
  data[K.player]=synced;
  const toggle=walk(page).find(node=>node.tagName==='INPUT'&&node.attrs.type==='checkbox');
  toggle.listeners.change({target:{checked:true}});
  if(!hideOwnedGuides||visible('Regigigas')||!visible('Gyarados đỏ')||!visible('Manaphy & Phione')||!visible('Carbink & Diancie')||!visible('Shoal Cave · Ice Room'))throw Error('ownership filter semantics');
  if(!visible('Shiny Manaphy'))throw Error('regular Manaphy must not hide the Shiny guide');
  synced.mons.push({id:130,normal:0,shiny:1},{id:489,normal:0,shiny:1},{id:719,normal:1,shiny:0});
  if(visible('Gyarados đỏ')||visible('Manaphy & Phione')||visible('Carbink & Diancie'))throw Error('updated ownership not applied');
  synced.mons.find(mon=>mon.id===490).shiny=1;
  if(visible('Shiny Manaphy'))throw Error('Shiny Manaphy must hide the Shiny guide');
  if(guideOwned(guide('regigigas'),{ok:true,mons:[{id:486,normal:0,shiny:0}]}))throw Error('zero-count row is not owned');
  for(const unknown of [null,{ok:false,mons:synced.mons},{ok:true}]){
   data[K.player]=unknown;
   if(guideOwned(guide('regigigas'),unknown)||!visible('Regigigas')||!guideRows().textContent.includes('Đồng bộ Pokémon'))throw Error('unknown ownership must retain guides and explain syncing');
  }
  data[K.player]={ok:true,mons:[{id:47901,normal:1,shiny:0}]};
  q='rotom';region='Sinnoh';
  if(cards().length!==6||visible('Rotom Heat')||!visible('Spiritomb'))throw Error('combined search, region and ownership');
  region='Kanto';
  const noResults=guideRows();
  if(!noResults.textContent.includes('Không tìm thấy'))throw Error('combined empty state');
  walk(noResults).find(node=>node.tagName==='BUTTON').listeners.click();
  if(q||region||hideOwnedGuides||cards().length!==guideLibrary.length)throw Error('clear filters must reset every guide filter');
  hideOwnedGuides=true;region='Kalos';setView('raid');
  if(hideOwnedGuides||region)throw Error('guide filters must reset on page navigation');
 }finally{data=oldData;view=oldView;q=oldQuery;region=oldRegion;hideOwnedGuides=oldHideOwned;}
 }
`,context);
console.log('PASS — guide region and ownership filters, combined search and missing sync');
context.catchFixture=require('./catch.test.cjs');
vm.runInContext(`{
 const original=data;
 try{
  data={[K.model]:catchFixture.fixture,[K.player]:catchFixture.player};
  const artworkModel=structuredClone(catchFixture.fixture);
  artworkModel.conditionIcons={rain:'🌧️',night:'🌙',autumn:'🍂'};
  artworkModel.mapArt={version:G.MAP_ART_VERSION,scenes:{1:'assets/bg/scenes/field.webp'}};
  for(const chapter of artworkModel.chapters){chapter.name='Map '+chapter.index;chapter.gym={sprite:'brock'};for(const route of chapter.routes)route.scene=1;}
  data[K.model]=artworkModel;
  const page=catchPage(),cards=walk(page).filter(n=>n.className==='farm-card catch-card');
  if(cards.length!==3||!page.textContent.includes('So sánh các map đã mở'))throw Error('catch recommendations missing');
  if(!page.textContent.includes('Rain')||!page.textContent.includes('Gặp tối đa'))throw Error('catch weather or rate missing');
  if(page.textContent.includes('Chapter ')||page.textContent.includes('Thời tiết theo route')||page.textContent.includes('Xếp hạng theo'))throw Error('catch implementation hints remain');
  if(!walk(page).some(node=>node.className==='game-condition-icon'&&node.textContent==='🌧️'))throw Error('source game icons missing');
  if(walk(page).some(node=>node.tagName==='SVG')||page.textContent.includes('Trong nhà'))throw Error('custom icons or indoor condition remain');
  if(cards.some(card=>!walk(card).some(node=>node.className==='map-backdrop')||!walk(card).some(node=>node.className==='map-gym')))throw Error('all top three maps need backgrounds and leaders');
  const conditions=catchMapConditions(G.catchRecommendations(artworkModel,catchFixture.player).maps[0]);
  if(walk(conditions).filter(node=>node.attrs['data-condition']==='rain').length!==1)throw Error('duplicate map weather');
  catchFilter='pending';
  const pending=catchPage();if(!pending.textContent.includes('Chờ điều kiện')||!pending.textContent.includes('Khi đủ điều kiện'))throw Error('pending targets missing');
  catchFilter='all';if(!catchPage().textContent.includes('Đang đủ điều kiện'))throw Error('all filter hides current targets');
  catchFilter='available';
  cards[0].listeners.toggle({currentTarget:{isConnected:true,open:true}});
  if(!walk(catchPage()).some(n=>n.className==='farm-card catch-card'&&'open' in n.attrs))throw Error('catch expansion lost on refresh');
  data[K.status]={build:'new-build'};
  if(!catchPage().textContent.includes('Cần đồng bộ'))throw Error('stale bundle used for catch ranking');
  data={};if(!catchPage().textContent.includes('đồng bộ'))throw Error('catch missing sync not explained');
 }finally{data=original;catchFilter='available';expandedFarmMaps.clear();}
}`,context);
console.log('PASS — catch top three cards, comparison, weather hints, expansion and stale/empty state');
const popupNodes=new Map(),opened=[];
const popupContext={MegaI18n:require('../extension/i18n.js'),
 MegaGame:{...require('../extension/game-model.js'),makeRaidEvents:()=>[]},
 MegaCore:require('../extension/core.js'),
 MegaVisual:require('../extension/visuals.js'),
 document:{
  createElement:t=>new SimNode(t),documentElement:new SimNode('html'),querySelectorAll:()=>[],
  getElementById:id=>{if(!popupNodes.has(id))popupNodes.set(id,new SimNode());return popupNodes.get(id);}
 },
 chrome:{
  storage:{local:{get:async()=>({})},onChanged:{addListener(){}}},
  runtime:{getURL:path=>path},tabs:{create:({url})=>opened.push(url)}
 },
 setInterval:()=>0,opened
};
vm.createContext(popupContext);
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'..','extension','map-reference.js'),'utf8'),popupContext,{filename:'map-reference.js'});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'..','extension','popup.js'),'utf8'),popupContext,{filename:'popup.js'});
vm.runInContext(`
 const now=Date.now(),prefs={manual:[
  {name:'Raid A',megaId:74601,location:'Chapter 56 · Sinnoh Route 216',region:'Sinnoh',start:now-2000,end:now+1000},
  {name:'Raid B',start:now+3000,end:now+6000},
  {name:'Raid C',start:now+3000,end:now+6000}
 ]};
 const rows=raidPreview(null,prefs,now,String);
 if(rows.length!==3||!rows[0].textContent.includes('Raid A')||!rows[1].textContent.includes('Raid B')||!rows[2].textContent.includes('Raid C'))throw Error('popup must show active and next raid slot');
 const assetUrls=e=>[e.src,...e.children.flatMap(assetUrls)].filter(Boolean);
 const raidAssets=assetUrls(rows[0]);
 if(!raidAssets.some(url=>url.endsWith('/sinnoh-route-216-710x400.webp'))||
    !raidAssets.some(url=>url.endsWith('/pokemon/74601.png'))||raidAssets.some(url=>url.includes('/trainers/')))throw Error('Raid should show its map and Pokémon in place of the leader');
 const lootAt=new Date(2026,11,14,12).getTime();
 const lootPlayer={ok:true,unlocked:101,kalosLeagueDone:true,mons:[]};
 const lootPrefs={owned:Object.fromEntries(G.R.loop.map(x=>[MegaCore.keyOf(x.name),{normal:true,shiny:true}]))};
 if(!farmPreview(null,lootPlayer,lootPrefs,lootAt,String)[0].textContent.includes('Chưa đủ dữ liệu Mega Stone'))throw Error('Loot must explain an incomplete save');
 lootPlayer.stones=Object.fromEntries(G.R.loop.map(x=>[x.key,{normalKnown:true,shinyKnown:true}]));
 const loot=farmPreview(null,lootPlayer,lootPrefs,lootAt,String);
 if(!loot.flatMap(assetUrls).some(url=>url.includes('/trainers/still/'))||
    !loot.flatMap(assetUrls).some(url=>url.includes('/bg/scenes/')))throw Error('Loot should include map art and chapter portrait');
 if(!loot[0].textContent.includes('Hoenn – Knuckle Badge')||loot[0].textContent.includes('Granite Cave')||
    !loot[1].textContent.includes('Kanto – Boulder Badge'))throw Error('Loot should use the same region and map titles as the dashboard');
 if(!farmPreview(null,null,{},now,String)[0].textContent.includes('đồng bộ'))throw Error('farm tab must explain missing progress');
 loaded=true;
 $('popup-loop').onclick();$('dashboard').onclick();
 if($('popup-loop').attrs['aria-pressed']!=='true'||opened.at(-1)!=='dashboard.html#loop')throw Error('farm tab opens the wrong page');
 $('popup-raid').onclick();$('dashboard').onclick();
 if($('popup-raid').attrs['aria-pressed']!=='true'||opened.at(-1)!=='dashboard.html#raid')throw Error('Raid tab opens the wrong page');
 $('popup-settings').onclick();$('dashboard').onclick();
 if($('popup-settings').attrs['aria-pressed']!=='true'||opened.at(-1)!=='dashboard.html#settings'||
    !$('popup-content').textContent.includes('Nhắc Mega Raid'))throw Error('settings tab or quick controls missing');
 $('connection-help').onclick();
 if($('connection-tip').hidden||$('connection-help').attrs['aria-expanded']!=='true')throw Error('connection help unavailable when disconnected');
`,popupContext);
console.log('PASS — popup map art, Boss/leader portraits, settings and connection help');
const checkPopupSettings=vm.runInContext(`(async()=>{
 let saved={settings:{theme:'light',lead:5},owned:{venusaur:{normal:true}}};
 chrome.storage.local.get=async()=>({'megadesk_v2':saved});
 chrome.storage.local.set=async values=>{saved=values.megadesk_v2;};
 saveSetting('theme','dark');
 saveSetting('lead',15);
 await pendingSettings;
 if(saved.settings.theme!=='dark'||saved.settings.lead!==15||!saved.owned.venusaur.normal)throw Error('popup setting must preserve the other preferences');
})()`,popupContext);
checkPopupSettings.then(()=>console.log('PASS — quick settings save without overwriting other preferences')).catch(error=>{console.error(error);process.exitCode=1;});
