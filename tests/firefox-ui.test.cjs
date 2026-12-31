const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {firefox}=require('playwright');
const {model,player}=require('./game-model.test.cjs');
const G=require('../extension/game-model.js');
const undergroundFixture=require('./underground-fixture.cjs');

test('Firefox renderer: shared dashboard and popup use browser APIs and fit phone screens',async()=>{
 const root=path.resolve(__dirname,'..'),errors=[];
 const extensionRoot=path.join(root,'extension');
 const server=http.createServer((request,response)=>{
  const target=path.resolve(extensionRoot,'.'+new URL(request.url,'http://localhost').pathname);
  if(!target.startsWith(extensionRoot+path.sep)){response.writeHead(403);response.end();return;}
  fs.readFile(target,(error,body)=>{
   if(error){response.writeHead(404);response.end();return;}
   response.setHeader('Content-Type',target.endsWith('.js')?'text/javascript':target.endsWith('.css')?'text/css':target.endsWith('.svg')?'image/svg+xml':target.endsWith('.woff2')?'font/woff2':target.endsWith('.png')?'image/png':'text/html');
   response.end(body);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await firefox.launch({headless:true});
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  await page.clock.install();
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://pokecatch-online.app/**',route=>route.abort());
  const spritePng=await page.evaluate(()=>{
   const canvas=document.createElement('canvas');
   canvas.width=64;canvas.height=48;
   const context=canvas.getContext('2d');
   context.fillStyle='#187890';
   context.fillRect(32,24,24,16);
   return canvas.toDataURL('image/png').split(',')[1];
  });
  const serveSprite=route=>route.fulfill({contentType:'image/png',headers:{'Access-Control-Allow-Origin':'*'},body:Buffer.from(spritePng,'base64')});
  await page.route('**/assets/pokemon/382.png',serveSprite);
  async function assertSpriteFit(sprite){
   await sprite.waitFor({state:'visible'});
   const fits=await sprite.evaluate(img=>{
    const image=img.getBoundingClientRect(),frame=img.parentElement.getBoundingClientRect();
    const visibleCenterX=image.left+image.width*44/64;
    const visibleCenterY=image.top+image.height*32/48;
    return Math.abs(image.width/frame.width-1.25)<0.01&&
     Math.abs(visibleCenterX-frame.left-frame.width/2)<1&&
     Math.abs(visibleCenterY-frame.top-frame.height/2)<1;
   });
   assert.ok(fits,'off-center Pokémon artwork is centered without exceeding the zoom limit');
  }
  let finishVersionLookup,versionLookups=0;
  const versionGate=new Promise(resolve=>{finishVersionLookup=resolve;});
  const serveVersion=(route,version)=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},body:'CHANGELOG=[{title:"'+version+'"}]'});
  await page.route('**/bundle/app.ef06dd7a47.js',async route=>{versionLookups++;await versionGate;await serveVersion(route,'v0.6.25');});
  await page.route('**/bundle/app.f62bce8f30.js',route=>serveVersion(route,'v0.6.247'));
  await page.route('**/bundle/app.deadbeef01.js',route=>route.fulfill({status:404,headers:{'Access-Control-Allow-Origin':'*'}}));
  await page.addInitScript(({model,player})=>{
   globalThis.testValues={megadesk_game_model:model,megadesk_game_player:player,megadesk_game_status:{build:model.build,state:'ready'},megadesk_v2:{settings:{theme:'light'}}};
   testValues['megadesk_game_version:ef06dd7a47']={retryAfter:Date.now()+3600000};
   globalThis.testOpened=[];globalThis.testCalls=[];
   globalThis.reportFixture={id:'test-team',title:'Đội hình kiểm thử',game_version:'v0.6.25',reported:false,
    team:[{id:25,name:'Pikachu',shiny:false}],rating_count:0,rating_average:0};
   globalThis.unknownVersionFixture={...reportFixture,id:'unknown-build-team',title:'Đội hình chưa rõ phiên bản',game_version:'deadbeef01'};
   globalThis.failReport=true;
   globalThis.chrome={}; // Firefox's Promise APIs must be preferred over the Chrome namespace.
   globalThis.browser={
    storage:{local:{get:async()=>testValues,set:async values=>Object.assign(testValues,values)},onChanged:{addListener(listener){globalThis.testStorageChanged=listener;}}},
    tabs:{create:async options=>testOpened.push(options.url)},
    runtime:{getURL:file=>'moz-extension://test/'+file,sendMessage:async message=>{
     testCalls.push(message);
     if(message.type==='megadesk-legend-calendar')return globalThis.legendCalendarFixture||null;
    if(message.action==='gameVersion')return {ok:false,error:'Thao tác không hợp lệ.'};
     if(message.action==='report'){
      if(failReport)return {ok:false,error:'Lỗi mạng thử nghiệm'};
      reportFixture.reported=true;
      return {ok:true};
     }
     if(message.type==='megadesk-community')return {ok:true,data:message.action==='status'?{configured:true,apiVersion:2,project:'https://cnhaarufkfrlfkhidfib.supabase.co'}:message.action==='catalog'?[
      {id:'test-kyogre',name:'Kyogre',kind:'legendary',encounter_type:'capture',pokemon_id:382,region:'Hoenn',location:'Cave of Origin',post_count:9},
      {id:'legendary:73801',name:'Mega Latias',kind:'legendary',encounter_type:'mega_legendary',pokemon_id:73801,region:'Hoenn',location:'Southern Island',post_count:4},
      {id:'legendary:77191',name:'Mega Diancie',kind:'legendary',encounter_type:'mega_legendary',pokemon_id:77191,region:'Kalos',location:'Reflection Cave',post_count:1},
      ...(globalThis.legendCalendarFixture?.day==='2027-01-05'?
       [{id:'legendary:71501',name:'Mega Mewtwo X',kind:'legendary',encounter_type:'mega_legendary',pokemon_id:71501,region:'Kanto',location:'Cerulean Cave',post_count:1}]:[])
     ]:{total:2,items:[reportFixture,unknownVersionFixture]}};
     return {ok:true,state:'ready',progress:{ok:true}};
    }}
   };
  },{model,player});
  const base='http://127.0.0.1:'+server.address().port;
  const issueRoute='https://github.com/Khuyet-Hung/pokecatchmaster/issues/new?*';
  await page.context().route(issueRoute,route=>route.fulfill({body:'GitHub Issue draft'}));
  async function openBugReport(){
   const link=page.getByRole('link',{name:'Báo lỗi web ↗'});
   assert.ok((await link.boundingBox()).height>=44);
   const [draft]=await Promise.all([page.waitForEvent('popup'),link.tap()]);
   await draft.waitForLoadState();
   assert.match(draft.url(),/^https:\/\/github\.com\/Khuyet-Hung\/pokecatchmaster\/issues\/new\?/i);
   const draftParams=new URL(draft.url()).searchParams;
   assert.match(draftParams.get('title'),/Lỗi web/);
   assert.match(draftParams.get('body'),/Các bước để gặp lỗi/);
   await draft.close();
  }
  await page.route(/\/assets\/(?:ui\/(?:coin-spin-frames|berry-leppa|vs-seeker)|items\/(?:exp-candy-big|starf-berry|belue-berry|point-card))\.png$/,serveSprite);
  await page.goto(base+'/dashboard.html#resources');
  await page.locator('.resource-panel').waitFor({state:'visible'});
  assert.equal(await page.locator('#resource-goal').inputValue(),'mixed');
  const megaViews=['raid','loop','legendary'];
  const megaToggle=page.locator('#mega-toggle');
  async function checkMenuArt(selector){
   const rendered=await page.evaluate(async selector=>{
    const header=document.querySelector('.page-title h1,.popup-head strong');
    const fonts=await document.fonts.load('24px "PCM Pixel"','Đội hình • Hướng dẫn');
    const icons=[...document.querySelectorAll(selector)];
    const textNodes=document.querySelectorAll('body,p,small,label,input,select,option,textarea,button,summary');
    return fonts.length>0 && parseFloat(getComputedStyle(document.body).fontSize)>=16 &&
     getComputedStyle(header).fontFamily.includes('PCM Pixel') &&
     [...textNodes].every(el=>getComputedStyle(el).fontFamily.includes('PCM Pixel')) &&
     icons.length>0 && icons.every(icon=>icon.getBBox().width>0 && icon.getBBox().height>0);
   },selector);
   assert.ok(rendered,selector+' renders the local font and pixel icons in Firefox');
  }
  async function expandMega(){if(await megaToggle.getAttribute('aria-expanded')==='false')await megaToggle.tap();}
  async function selectView(view){
   const drawer=await page.locator('#navigation-toggle').isVisible();
   if(drawer)await page.locator('#navigation-toggle').tap();
   if(megaViews.includes(view))await expandMega();
   await page.locator(`button[data-view="${view}"]`).click();
  }
  await checkMenuArt('#mega-toggle .menu-icon,#nav>button .menu-icon');
  async function checkPixelFields(selector){
   const fields=await page.locator(selector).evaluateAll(elements=>elements.map(el=>{
    const style=getComputedStyle(el);
    return style.fontFamily.includes('PCM Pixel') && style.borderRadius==='0px' &&
     (el.type!=='search'||parseFloat(style.paddingLeft)>=32) &&
     (el.tagName!=='SELECT'||style.backgroundImage!=='none');
   }));
   assert.ok(fields.length && fields.every(Boolean),selector+' uses pixel fields with space for icons');
  }
  await checkPixelFields('#resource-goal');
  for(const mode of ['dark','light']){
   const colors=await page.evaluate(theme=>{
    document.documentElement.dataset.theme=theme;
    return ['#sidebar','#nav button:not(.selected)'].map(selector=>{
     const style=getComputedStyle(document.querySelector(selector));
     return [style.backgroundColor,style.color].map(rgb=>Number(rgb.match(/\d+/)[0]));
    });
   },mode);
   assert.ok(colors.every(([bg,fg])=>mode==='light'?bg>200&&fg<100:bg<100&&fg>200),
    `sidebar and inactive tabs follow ${mode} mode`);
  }
  assert.equal(await megaToggle.getAttribute('aria-expanded'),'false');
  for(const [width,height] of [[320,640],[360,780],[390,844],[650,844],[651,844],[768,844],[844,390],[940,844],[941,844],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.equal(await page.locator('#mega-links [data-view]').count(),3);
   if(width<=940){
    assert.equal(await page.locator('#navigation-toggle').isVisible(),true);
    assert.equal(await page.locator('#sidebar').evaluate(el=>el.inert),true,'closed drawer cannot receive focus');
    assert.equal(await page.locator('.topbar').evaluate(el=>el.getBoundingClientRect().top),0,'navigation does not take space above content');
   }else{
    assert.equal(await page.locator('#navigation-toggle').isVisible(),false);
    assert.equal(await page.locator('#mega-toggle').isVisible(),true,'PC groups Mega too');
    assert.equal(await page.locator('#nav>[data-view="collection"]').isVisible(),true);
   }
   for(const view of ['raid','loop','legendary','guides','catch','resources','community','pokemon','collection','settings']){
    const target=page.locator(`button[data-view="${view}"]`);
    if(width<=940)await page.locator('#navigation-toggle').tap();
    if(megaViews.includes(view)){
     await expandMega();
     await target.scrollIntoViewIfNeeded();
     assert.equal(await target.evaluate(el=>{const rect=el.getBoundingClientRect();return el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));}),true,`${view} is reachable in the Mega group at ${width}px`);
    }
    if(view==='resources'&&width<=940)assert.ok((await target.boundingBox()).height>=44);
    if(width<=940)await target.tap();
    else await target.click();
    await page.waitForFunction(()=>document.getElementById('view').children.length>0);
    assert.equal(await page.locator('#title').textContent(),await target.getAttribute('aria-label'));
    assert.equal(await megaToggle.getAttribute('aria-expanded'),'true','switching pages keeps Mega expanded');
    if(width>940)assert.equal(await page.locator('#mega-links').isVisible(),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${view} fits ${width}px`);
    if(view==='raid')await checkPixelFields('.filters input[type=search],.filters select');
    if(['guides','catch','resources','underground','pokemon','collection'].includes(view)){
     const sections=page.locator('#view .panel,#view .guide-page,#view .pokemon-region');
     const flat=await sections.evaluateAll(nodes=>nodes.every(node=>{
      const style=getComputedStyle(node);
      return style.boxShadow==='none' && style.borderTopWidth==='0px';
     }));
     assert.ok(flat,`${view} has no nested section frames at ${width}px`);
    }
    if(view==='community'){
     const kyogre=page.locator('.community-stage').filter({hasText:'Kyogre'});
     await assertSpriteFit(kyogre.locator('.sprite-fitted'));
    }
    if(width<=650&&view==='catch')assert.ok(await page.locator('.table-wrap').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth)),`${view} has no hidden columns at ${width}px`);
    if(width<=940){
     assert.equal(await page.locator('#navigation-toggle').getAttribute('aria-expanded'),'false');
     assert.equal(await page.locator('#navigation-toggle').evaluate(el=>el===document.activeElement),true,'focus returns to visible menu button');
     assert.equal(await page.locator('#main-content').evaluate(el=>el.inert),false);
    }
   }
  }
  await page.evaluate(()=>{location.hash='resources';});
  await page.locator('.resource-panel').waitFor({state:'visible'});
  await page.evaluate(async ()=>{
   testValues.megadesk_game_player=null;
   await load();
   render();
  });
  await page.getByRole('heading',{name:'Cần đồng bộ game'}).waitFor();
  const resourceChapters=[
   {index:0,region:'kanto',name:'Boulder Badge',routes:[],priorBadges:0,berryRoutes:[{name:'Route 1',day:false,night:false}],
    gold:[{kind:'trainer',team:[[58,3]],power:1}]},
   {index:8,region:'kanto',name:'Victory Road',routes:[{name:'Victory Road',lv:[40,42],species:[19]}],priorBadges:8,
    berryRoutes:[{name:'Victory Road',day:false,night:false}],
    gold:[{kind:'route',route:0,wild:2,trainers:5,classes:[],pool:[58],item:true},{kind:'rest',candyTown:true}]},
   {index:9,region:'kanto',name:'Elite Four: Lorelei',league:true,routes:[]},
   {index:13,region:'kanto',name:'League Champion',league:true,routes:[]},
   {index:83,region:'unova',name:'Giant Chasm',routes:[{name:'Giant Chasm',lv:[25,27],species:[19]}],priorBadges:8,
    berryRoutes:[{name:'Giant Chasm',day:false,night:false}],
    gold:[{kind:'route',route:0,wild:3,trainers:0,classes:[],pool:[],item:true},
     {kind:'rest',candyTown:true},{kind:'rest',candyTown:true}]},
   {index:101,region:'kalos',name:'After the League',routes:[]}
  ];
  const resourceTable={chance:.7,entries:[{key:'berry-oran',badges:0,weight:18},{key:'starf-berry',badges:8,weight:.75}],
   shop:[{key:'belue-berry',price:250,floor:75,region:'unova'}]};
  async function setResources(unlocked){
   await page.evaluate(async ({chapters,table,unlocked,combat})=>{
    const resourceGold={trainer:30,multiplier:.9,online:1120,offline:1120,capture:3,leaderReplay:.1,
     regions:[{key:'kanto',dex:[1,151]}],types:{},behind:[.75],hpBoost:1.1,hpMax:2.5,hpScale:1.5};
    const species={...combat.species,6:{...combat.species[6],mega:true},59:{...combat.species[59],mega:true}};
    const resourceCandy={minMs:120000,chance:1,itemRate:.7,sizes:[1],
     weights:[{id:'expCandy',weight:1,badges:0}],values:{kanto:[{id:'exp-candy-s',xp:600,badges:0}]}};
    testValues.megadesk_game_model={...testValues.megadesk_game_model,chapters,resourceBerries:table,resourceGold,resourceCandy,
     pokemon:{9:{legendary:true},26:{legendary:true}},underground:{...combat,species},gameVersion:'v0.6.312'};
    testValues.megadesk_game_player={...testValues.megadesk_game_player,ok:true,unlocked,
     resourceRoster:{mons:[
      {id:9,level:100,rank:2,shiny:true,region:'kanto'},
      ...[6,3,25,58,19].map(id=>({id,level:40,rank:0,shiny:false,region:'kanto'})),
      ...[26,59].map(id=>({id,level:10,rank:0,shiny:false,region:'kanto'}))
     ],link:null}};
    await load();
    render();
   },{chapters:resourceChapters,table:resourceTable,unlocked,combat:undergroundFixture.model.underground});
  }
  const goal=page.getByLabel('Mục tiêu farm',{exact:true});
  const berry=page.getByRole('button',{name:/^Berry /});
  const berryChoices=page.locator('#resource-berry-options');
  async function chooseBerry(name){
   await berry.click();
   await berryChoices.getByRole('button',{name,exact:true}).click();
   assert.equal(await berryChoices.isVisible(),false);
  }
  const goldMode=page.getByLabel('Chế độ farm',{exact:true});
  const resourceCards=page.locator('.resource-card');
  let resourcePopupFixture;
  async function assertResourceIcon(scope,asset){
   const selector='img[src="https://pokecatch-online.app/assets/'+asset+'"]';
   // The dashboard can replace the image while the resource view refreshes.
   const loaded=await page.waitForFunction(async ({scope,selector})=>{
    const image=document.querySelector(scope)?.querySelector(selector);
    if(!image)return false;
    if(!image.complete)image.scrollIntoView({block:'nearest'});
    if(!image.complete||!image.naturalWidth)return false;
    try{await image.decode();}catch{return false;}
    return image.isConnected;
   },{scope,selector},{timeout:5000});
   await loaded.dispose();
   const icon=page.locator(scope).first().locator(selector);
   assert.equal(await icon.getAttribute('alt'),'');
   return icon;
  }
  // Keep the 30s dashboard refresh from replacing the team mid-interaction
  // while the same resource controls are exercised at five viewport sizes.
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+1000));
  await setResources(13);
  assert.deepEqual(await goal.locator('option').evaluateAll(options=>options.map(option=>option.value)),
   ['mixed','money','candy','berry']);
  await page.getByRole('heading',{name:'3 map nên treo lúc này',exact:true}).waitFor();
  await resourceCards.first().waitFor();
  await goal.selectOption('money');
  await selectView('settings');
  assert.equal(await page.locator('.settings-grid > .panel').count(),2);
  assert.deepEqual(await page.locator('.settings-grid h2').allTextContents(),['Thông báo','Giao diện']);
  assert.equal(await page.getByRole('checkbox',{name:'Ảnh từ game',exact:true}).count(),0);
  assert.equal(await page.locator('.settings-grid input[type=color]').count(),0);
  await page.evaluate(()=>{prefs.settings.accent='#ff00ff';render();});
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()),'#a66b12','legacy custom accent cannot override the fixed palette');
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'settings fit '+width+'px');
   const targets=await page.locator('.settings-grid select,.settings-grid button').evaluateAll(els=>els.map(el=>el.getBoundingClientRect().height));
   assert.ok(targets.every(height=>height>=44),'settings touch targets at '+width+'px');
   await page.getByRole('checkbox',{name:'Nhắc Mega Raid',exact:true}).check();
   assert.equal(await page.evaluate(()=>testValues.megadesk_v2.settings.alerts),true);
   await page.getByRole('checkbox',{name:'Nhắc Mega Raid',exact:true}).uncheck();
   for(const theme of ['dark','light']){
    await page.evaluate(theme=>{prefs.settings.theme=theme;render();},theme);
    await page.evaluate(()=>scrollTo(0,0));
    await page.screenshot({path:path.join(root,'test-results','firefox-settings-'+theme+'-'+width+'.png'),fullPage:true});
   }
  }
  await page.setViewportSize({width:390,height:844});
  await selectView('resources');
  assert.equal(await goal.inputValue(),'mixed');
  await resourceCards.first().waitFor();
  await goal.selectOption('money');
  await resourceCards.first().waitFor();
  assert.equal(await resourceCards.getByRole('heading',{name:'After the League'}).count(),0);
  assert.equal(await resourceCards.first().getByRole('heading',{level:3}).textContent(),'Victory Road');
  assert.match(await resourceCards.first().textContent(),/Tiền\/giờ.*Thời gian\/vòng.*Tiền\/vòng/);
  const goldTile=resourceCards.first().getByRole('button',{name:'Blastoise · Lv. 100 · R2 · Shiny'});
  assert.equal(await goldTile.locator('.underground-mon-rank').textContent(),'R2');
  assert.equal(await goldTile.locator('.underground-mon-level').textContent(),'Lv. 100');
  assert.equal(await goldTile.locator('.underground-mon-shiny').count(),1);
  assert.equal(await goldTile.locator('.shiny-sprite img').count(),1);
  const moneyIcon=await assertResourceIcon('.resource-card','ui/coin-spin-frames.png');
  assert.ok(await moneyIcon.evaluate(image=>image.clientWidth===6*image.parentElement.clientWidth&&
   getComputedStyle(image.parentElement).overflow==='hidden'));
  await goal.selectOption('candy');
  await resourceCards.first().waitFor();
  assert.equal(await resourceCards.first().getByRole('heading',{level:3}).textContent(),'Victory Road');
  await setResources(101);
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.ok(await goal.evaluate(el=>el.getBoundingClientRect().height>=44),`farm goal touch target at ${width}px`);
   await goal.selectOption('money');
   await goldMode.selectOption('online');
   await resourceCards.first().waitFor();
   const onlineLap=await resourceCards.first().locator('dt',{hasText:'Thời gian/vòng'}).locator('..').locator('dd').textContent();
   assert.ok(await goldMode.evaluate(el=>el.getBoundingClientRect().height>=44),`gold mode touch target at ${width}px`);
   await goldMode.selectOption('offline');
   await resourceCards.first().waitFor();
   const offlineLap=await resourceCards.first().locator('dt',{hasText:'Thời gian/vòng'}).locator('..').locator('dd').textContent();
   assert.notEqual(offlineLap,onlineLap);
   const goldTeam=resourceCards.first().locator('.resource-team .underground-team');
   assert.equal(await goldTeam.locator('li').count(),6);
   assert.equal(await goldTeam.getByRole('button',{name:/Raichu|Arcanine/}).count(),0);
   assert.ok(await goldTeam.evaluate(list=>[...list.children].every(item=>
    item.getBoundingClientRect().right<=list.getBoundingClientRect().right+1)));
   if(width===320)assert.ok(await goldTeam.evaluate(list=>list.lastElementChild.offsetTop>list.firstElementChild.offsetTop));
   const goldDetails=resourceCards.first().locator('.underground-mon-details');
   assert.equal(await goldDetails.isVisible(),false);
   assert.ok(await goldTile.evaluate(el=>el.getBoundingClientRect().height>=44));
   if(width===1366)await goldTile.press('Enter');
   else await goldTile.tap();
   assert.equal(await goldTile.getAttribute('aria-controls'),await goldDetails.getAttribute('id'));
   assert.equal(await goldTile.getAttribute('aria-expanded'),'true');
   assert.equal(await goldDetails.getByRole('heading').textContent(),'Blastoise');
   assert.match(await goldDetails.locator('p').textContent(),/#9 · Lv\. 100 · R2 · Shiny/);
   assert.equal(await goldDetails.locator('.type-badge').count(),1);
   assert.deepEqual(await goldDetails.locator('dt').allTextContents(),['HP','Atk','Def','SpA','SpD','Spe']);
   assert.deepEqual(await goldDetails.locator('dd').allTextContents(),Array(6).fill('100'));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(width===390||width===1366)await page.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-gold-loop-'+width+'.png')});
   const otherGoldTile=goldTeam.getByRole('button',{name:'Charizard · Lv. 40 · R0'});
   await otherGoldTile.click();
   assert.equal(await goldTile.getAttribute('aria-expanded'),'false');
   assert.equal(await goldDetails.getByRole('heading').textContent(),'Charizard');
   await otherGoldTile.click();
   assert.equal(await goldDetails.isVisible(),false);
   await goal.selectOption('candy');
   await goldMode.selectOption('online');
   await resourceCards.first().waitFor();
   assert.equal(await resourceCards.first().getByRole('heading',{level:3}).textContent(),'Giant Chasm');
   assert.equal(await resourceCards.first().locator('.resource-team .underground-team li').count(),6);
   const candyLap=resourceCards.first().locator('dt',{hasText:'Thời gian/vòng'}).locator('..').locator('dd');
   const candyOnline=await candyLap.textContent();
   await goldMode.selectOption('offline');
   await resourceCards.first().waitFor();
   assert.notEqual(await candyLap.textContent(),candyOnline);
   assert.deepEqual(await resourceCards.first().locator('.resource-stats dt').allTextContents(),
    ['XP từ kẹo/giờ','Thời gian/vòng','XP từ kẹo/vòng']);
   assert.equal(await resourceCards.first().locator('.resource-team .underground-team li').count(),6);
   assert.equal(await resourceCards.first().getByRole('button',{name:/Blastoise/}).count(),1);
   assert.equal(await resourceCards.locator('dt',{hasText:'XP chiến đấu/giờ'}).count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(width===390)await page.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-candy-loop.png')});
   await goal.selectOption('mixed');
   await page.getByRole('heading',{name:'3 map nên treo lúc này',exact:true}).waitFor();
   assert.equal(await goldMode.isVisible(),true);
   await goldMode.selectOption('online');
   await resourceCards.first().waitFor();
   assert.equal(await resourceCards.count(),3);
   resourcePopupFixture??={
    values:await page.evaluate(()=>testValues),
    now:await page.evaluate(()=>Date.now()),
    titles:await resourceCards.locator('h3').allTextContents()
   };
   const mixedMap=resourceCards.filter({has:page.getByRole('heading',{name:'Victory Road',exact:true})});
   const mixedLap=mixedMap.locator('dt',{hasText:'Thời gian/vòng'}).locator('..').locator('dd');
   const mixedOnline=await mixedLap.textContent();
   await goldMode.selectOption('offline');
   await mixedMap.waitFor();
   assert.notEqual(await mixedLap.textContent(),mixedOnline);
   assert.deepEqual(await mixedMap.locator('.resource-stats dt').allTextContents(),
    ['Tiền/giờ','XP từ kẹo/giờ','Berry/giờ','Thời gian/vòng']);
   assert.equal(await mixedMap.locator('.resource-team .underground-team li').count(),6);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(width===390||width===1366)await page.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-mixed-loop-'+width+'.png')});
   await goal.selectOption('berry');
   if(width===390)await page.evaluate(()=>{document.documentElement.dataset.theme='dark';});
   assert.ok(await berry.evaluate(el=>el.getBoundingClientRect().height>=44),`berry touch target at ${width}px`);
   assert.deepEqual(await berry.evaluate(el=>{
    const actual=getComputedStyle(el),reference=getComputedStyle(document.getElementById('resource-goal'));
    return ['backgroundColor','color','borderColor','borderRadius','fontSize']
     .filter(key=>actual[key]!==reference[key]).map(key=>[key,actual[key],reference[key]]);
   }),[],`berry picker follows the select style at ${width}px`);
   await berry.press('Enter');
   assert.equal(await berryChoices.getByRole('button').count(),2);
   assert.equal(await berryChoices.getByRole('button',{name:'Oran',exact:true}).count(),1);
   assert.equal(await berryChoices.getByRole('button',{name:'Starf',exact:true}).count(),1);
   assert.equal(await berryChoices.locator('button img').count(),2);
   assert.equal(await berryChoices.getByRole('button',{name:'Oran',exact:true}).evaluate(el=>getComputedStyle(el).appearance),'none');
   assert.equal(await page.locator('.resource-shop').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(width===390)await page.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-berry-options.png')});
   await berryChoices.locator(':focus').press('Home');
   assert.ok(await berryChoices.getByRole('button',{name:'Oran',exact:true}).evaluate(el=>el===document.activeElement));
   await berryChoices.locator(':focus').press('ArrowDown');
   assert.ok(await berryChoices.getByRole('button',{name:'Starf',exact:true}).evaluate(el=>el===document.activeElement));
   await berryChoices.locator(':focus').press('Escape');
   assert.equal(await berryChoices.isVisible(),false);
   await chooseBerry('Starf');
   assert.equal(await resourceCards.count(),2);
   assert.deepEqual(await resourceCards.first().locator('.resource-stats dt').allTextContents(),['Berry kỳ vọng/vòng']);
   assert.match(await resourceCards.first().textContent(),/0,028/);
   await assertResourceIcon('#resource-berry','items/starf-berry.png');
   await assertResourceIcon('.resource-card','items/starf-berry.png');
   assert.doesNotMatch(await page.locator('.resource-results').textContent(),/\bnull\b/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(width===390||width===1366)await page.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-resource-loops-'+width+'.png')});
   if(width===390)await page.evaluate(()=>{document.documentElement.dataset.theme='light';});
  }
  await chooseBerry('Oran');
  const unavailableIcon=resourceCards.first().locator('img[src$="/ui/berry-oran.png"]');
  await page.waitForFunction(()=>document.querySelector('.resource-card img[src$="/ui/berry-oran.png"]')?.hidden);
  assert.equal(await unavailableIcon.locator('..').locator('.asset-fallback').isVisible(),true);
  await page.evaluate(()=>{prefs.settings.graphics=false;render();});
  await chooseBerry('Starf');
  assert.equal(await page.locator('.resource-panel .item-icon').count(),0);
  assert.doesNotMatch(await page.locator('.resource-controls').textContent(),/\bnull\b/);
  await page.evaluate(()=>{prefs.settings.graphics=true;});
  await page.evaluate(async ({model,player})=>{
   testValues.megadesk_game_model=model;
   testValues.megadesk_game_player=player;
   await load();
  },{model,player});
  const extraMons=[58,390,394,19,20,26,59].map(id=>({uid:'extra-'+id,id,level:60,rank:0}));
  const undergroundPlayer=G.parsePlayer(JSON.stringify({...undergroundFixture.save,mons:[...undergroundFixture.save.mons,...extraMons],
   under:{...undergroundFixture.save.under,best:25,top:150,slots:[],next:['dark','flooded','galleries','crystal']}}));
  undergroundPlayer.underground.mons.find(mon=>mon.id===25).shiny=true;
  undergroundPlayer.underground.sent=7;
  await selectView('underground');
  await page.clock.resume();
  await page.getByRole('heading',{name:'Cần đồng bộ Underground'}).waitFor();
  async function setUndergroundData(model,player){
   const analyzing=await page.evaluate(async ({model,player})=>{
    Object.assign(testValues,{megadesk_game_model:model,megadesk_game_player:player,megadesk_game_status:{build:model.build,state:'ready'}});
    await load();
    render();
    return document.querySelector('#view [role="status"]')?.textContent;
   },{model,player});
   await page.getByText('Đang phân tích đội Underground…',{exact:true}).waitFor({state:'hidden'});
   await page.getByText('Đã chọn đội. Đang tính tầng xuất phát…',{exact:true}).waitFor({state:'hidden'});
   assert.equal(await page.getByText('Chưa phân tích được đội Underground.',{exact:true}).count(),0);
   return analyzing;
  }
  assert.equal(await setUndergroundData(undergroundFixture.model,undergroundPlayer),'Đang phân tích đội Underground…');
  const visibleCaves=page.locator('.underground-visible .underground-cave');
  assert.deepEqual(await visibleCaves.evaluateAll(caves=>caves.map(cave=>cave.dataset.cave)),['dark','flooded','galleries','crystal']);
  assert.deepEqual(await visibleCaves.locator('.underground-backdrop').evaluateAll(images=>images.map(img=>new URL(img.src).pathname)),
   ['/assets/bg/underground/dark.png','/assets/bg/underground/flooded.png','/assets/bg/underground/galleries.png','/assets/bg/underground/crystal.png']);
  await page.route(/\/assets\/bg\/underground\/(industrial|ossuary)\.png$/,serveSprite);
  const newCaves=[{key:'industrial',name:'Industriels',types:['electric']},{key:'ossuary',name:'Ossuaire',types:['normal']},
   {key:'meteor',name:'Météorite',types:['fire']}];
  await setUndergroundData({...undergroundFixture.model,underground:{...undergroundFixture.model.underground,
   themes:[...undergroundFixture.model.underground.themes,...newCaves]}},
  {...undergroundPlayer,underground:{...undergroundPlayer.underground,
   layout:{...undergroundPlayer.underground.layout,extra:1,next:['industrial','ossuary']}}});
  assert.deepEqual(await page.locator('.underground-visible [data-cave] .underground-cave-title').allTextContents(),['Industrial','Boneyard']);
  assert.deepEqual(await visibleCaves.evaluateAll(caves=>caves.map(cave=>cave.dataset.cave)),
   ['industrial','ossuary',undefined,undefined]);
  assert.equal(await visibleCaves.getByText('Chưa mở khóa',{exact:true}).count(),2);
  await page.waitForFunction(()=>[...document.querySelectorAll('.underground-backdrop')].length===2&&
   [...document.querySelectorAll('.underground-backdrop')].every(image=>image.naturalWidth>0&&!image.hidden));
  assert.deepEqual(await visibleCaves.locator('.underground-backdrop').evaluateAll(images=>images.map(img=>new URL(img.src).pathname)),
   ['/assets/bg/underground/industrial.png','/assets/bg/underground/ossuary.png']);
  await setUndergroundData({...undergroundFixture.model,underground:{...undergroundFixture.model.underground,
   themes:[...undergroundFixture.model.underground.themes,...newCaves]}},
  {...undergroundPlayer,underground:{...undergroundPlayer.underground,
   layout:{...undergroundPlayer.underground.layout,extra:0,next:['meteor']}}});
  await visibleCaves.getByRole('heading',{name:'Meteorite',exact:true}).waitFor();
  await setUndergroundData(undergroundFixture.model,undergroundPlayer);
  const floodedCard=page.locator('.underground-cave[data-cave="flooded"]');
  const names=()=>visibleCaves.locator('.underground-mon').evaluateAll(tiles=>tiles.map(tile=>tile.getAttribute('aria-label')));
  const expectedTeams=await names();
  const rewardMode=page.getByRole('button',{name:'Ưu tiên phần thưởng'});
  const timeMode=page.getByRole('button',{name:'Ưu tiên thời gian'});
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   await selectView('underground');
   assert.equal(await visibleCaves.locator('.underground-mon').count(),9);
   assert.equal(await visibleCaves.locator('.underground-empty-slot').count(),3);
   const unassigned=visibleCaves.filter({hasText:'Không xếp đội cho hang này.'});
   assert.equal(await unassigned.count(),1);
   assert.equal(await unassigned.locator('.underground-mon, .underground-start').count(),0);
   assert.equal(await visibleCaves.getByRole('button',{name:/^(Đề xuất|Reset)$/}).count(),0);
   assert.equal(await visibleCaves.locator('.underground-start').count(),3);
   assert.equal(new Set(await names()).size,9);
   assert.deepEqual(await names(),expectedTeams);
   assert.equal(await rewardMode.count(),0);
   assert.equal(await timeMode.count(),0);
   const cards=await visibleCaves.evaluateAll(nodes=>nodes.map(node=>{
    const {x,y,height}=node.getBoundingClientRect();
    return {x,y,height,sceneHeight:node.querySelector('.underground-cave-scene').getBoundingClientRect().height};
   }));
   const wide=width>=740;
   for(const card of cards)assert.ok(cards.every(other=>other.y!==card.y||other.height===card.height),
    'Underground cards in each row share the same height');
   assert.equal(new Set(cards.map(card=>card.x)).size,wide?2:1);
   assert.equal(new Set(cards.map(card=>card.y)).size,wide?2:4);
   assert.equal(new Set(cards.map(card=>card.sceneHeight)).size,1,
    width+'px cave heights: '+cards.map(card=>card.sceneHeight).join(', '));
   assert.equal(await page.locator('#view input[type=number]').count(),0);
   const shiny=page.getByRole('button',{name:/Pikachu.*Lv\. 100.*R5.*Shiny/});
   const shinyCard=visibleCaves.filter({has:shiny});
   assert.match(await shinyCard.locator('.underground-start').textContent(),/Tầng xuất phát · \d+F/);
   assert.equal(await shiny.locator('.underground-mon-shiny').count(),1);
   assert.equal(await shiny.locator('.pokemon-sprite').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
   const previewShiny=shinyCard.locator('.underground-scene-team .shiny-sprite');
   const backgrounds=await previewShiny.evaluateAll(elements=>elements.map(el=>getComputedStyle(el).backgroundColor));
   assert.ok(backgrounds.length&&backgrounds.every(color=>color==='rgba(0, 0, 0, 0)'));
   await shiny.tap();
   const details=shinyCard.locator('.underground-mon-details');
   await details.getByRole('heading',{name:'Pikachu'}).waitFor();
   assert.match(await details.textContent(),/Lv\. 100 · R5 · Shiny/);
   assert.equal(await details.getByLabel('Chỉ số cơ bản').locator('dd').count(),6);
   assert.equal(await shiny.getAttribute('aria-expanded'),'true');
   await shiny.tap();
   assert.equal(await details.isVisible(),false);
   assert.ok((await shiny.boundingBox()).height>=44,'Underground controls are touch sized at '+width+'px');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(width===390||width===1366)await page.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-underground-grid-'+width+'.png')});
   const picker=visibleCaves.locator('button.underground-start').first();
   const pickerHeight=await picker.evaluate(element=>element.getBoundingClientRect().height);
   assert.ok(pickerHeight>=44,'Underground floor picker is '+pickerHeight+'px tall at '+width+'px');
   await picker.tap();
   const floorList=page.locator('#'+await picker.getAttribute('aria-controls'));
   assert.ok(await floorList.getByRole('row').count()>2);
   assert.equal(await floorList.getByRole('button').count(),0);
   const baseline=floorList.locator('.underground-floor-baseline');
   await baseline.waitFor();
   const rowStyle=row=>row.evaluate(el=>{
    const style=getComputedStyle(el);
    return {border:style.borderTopWidth,radius:style.borderTopLeftRadius,color:style.borderTopColor};
   });
   const normal=await rowStyle(floorList.locator('.underground-floor-row:not(.underground-floor-head, .underground-floor-baseline)').first());
   const highlighted=await rowStyle(baseline);
   assert.equal(normal.border,'1px');
   assert.ok(parseFloat(normal.radius)>0);
   assert.notEqual(highlighted.color,normal.color);
   assert.ok((await baseline.boundingBox()).height>=44);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(width===390||width===1366){
    await floorList.scrollIntoViewIfNeeded();
    await page.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-underground-floors-'+width+'.png')});
   }
   await picker.tap();
   assert.equal(await floorList.isVisible(),false);
   assert.equal(await page.locator('.underground-cave').count(),4);
   if(width===390){
    await setUndergroundData(undergroundFixture.model,{...undergroundPlayer,underground:{...undergroundPlayer.underground,sent:6}});
    assert.equal(await visibleCaves.locator('.underground-mon').count(),12);
    assert.equal(await visibleCaves.locator('.underground-start').count(),4);
    await setUndergroundData(undergroundFixture.model,undergroundPlayer);
    assert.deepEqual(await names(),expectedTeams);
   }
  }
  const floorModel={...undergroundFixture.model,underground:{...undergroundFixture.model.underground,guardMultiplier:1.6}};
  await setUndergroundData(floorModel,undergroundPlayer);
  const crystalCard=page.locator('.underground-cave[data-cave="crystal"]');
  const start=crystalCard.getByRole('button',{name:/Tầng xuất phát/});
  const floorList=crystalCard.locator('.underground-floor-list');
  const originalTeams=await names();
  const otherStarts=visibleCaves.locator(':not([data-cave=crystal]) > .underground-cave-scene .underground-start');
  const otherFloors=await otherStarts.allTextContents();
  assert.match(await start.textContent(),/ · 1F/);
  await start.press('Enter');
  const rowFor=(table,floor)=>table.getByRole('row').filter({has:page.getByRole('rowheader',{name:floor,exact:true})});
  const faster=rowFor(floorList,'50F');
  assert.match(await faster.textContent(),/^50F-[\d,]+%-\d+ phút$/);
  const deltaTones=row=>row.getByRole('cell').evaluateAll(values=>values.map(value=>value.className));
  assert.deepEqual(await deltaTones(faster),['is-costly','is-beneficial']);
  assert.deepEqual(await deltaTones(floorList.locator('.underground-floor-baseline')),['','']);
  await faster.tap();
  assert.match(await start.textContent(),/ · 1F/);
  assert.equal(await start.getAttribute('aria-expanded'),'true');
  assert.equal(await floorList.locator('[tabindex],button,a,input,select').count(),0);
  assert.deepEqual(await names(),originalTeams);
  assert.deepEqual(await otherStarts.allTextContents(),otherFloors);
  await page.evaluate(()=>render());
  assert.match(await start.textContent(),/ · 1F/);
  await start.tap();
  assert.deepEqual(await rowFor(floorList,'1F').getByRole('cell').allTextContents(),['0%','0 phút']);
  await start.tap();
  assert.equal(await floorList.isVisible(),false);
  const rankTwo=[25,3,9].map((id,i)=>({id,level:100,rank:2,shiny:i>0}));
  await setUndergroundData(undergroundFixture.model,{...undergroundPlayer,underground:{...undergroundPlayer.underground,
   mons:rankTwo,layout:{...undergroundPlayer.underground.layout,extra:0,next:['flooded']}}});
  const rankTwoStart=floodedCard.getByRole('button',{name:/Tầng xuất phát/});
  assert.match(await rankTwoStart.textContent(),/ · 1F/);
  await rankTwoStart.tap();
  const from75=rowFor(floodedCard.getByRole('table'),'75F');
  const loss=(await from75.textContent()).match(/^75F-([\d,]+)%-\d+ phút$/);
  assert.ok(loss&&Number(loss[1].replace(',','.'))<50);
  await from75.tap();
  assert.match(await rankTwoStart.textContent(),/ · 1F/);
  assert.equal(await from75.isVisible(),true);
  await setUndergroundData(undergroundFixture.model,{...undergroundPlayer,underground:{...undergroundPlayer.underground,mons:undergroundPlayer.underground.mons.slice(0,2)}});
  assert.equal(await visibleCaves.count(),4);
  assert.equal(await visibleCaves.locator('.underground-empty-slot').count(),12);
  assert.equal(await visibleCaves.locator('.underground-start').count(),0);
  await floodedCard.getByText('Chưa có đủ 3 Pokémon khả dụng có dữ liệu để lập đội.').waitFor();
  await setUndergroundData(undergroundFixture.model,{...undergroundPlayer,underground:{...undergroundPlayer.underground,
   layout:{...undergroundPlayer.underground.layout,extra:0}}});
  assert.equal(await visibleCaves.count(),4);
  assert.equal(await visibleCaves.getByText('Chưa mở khóa',{exact:true}).count(),3);
  const threeBusy={...undergroundPlayer,underground:{...undergroundPlayer.underground,
   layout:{...undergroundPlayer.underground.layout,active:[{bay:0,theme:'dark'},{bay:2,theme:'galleries'},{bay:3,theme:'crystal'}]}}};
  await setUndergroundData(undergroundFixture.model,threeBusy);
  assert.deepEqual(await visibleCaves.evaluateAll(caves=>caves.map(cave=>cave.dataset.cave)),
   ['dark','flooded','galleries','crystal']);
  for(const width of [320,360,390,844,1366]){
   await page.setViewportSize({width,height:width===844?390:844});
   const active=visibleCaves.filter({hasText:'Đang thám hiểm'});
   assert.deepEqual(await active.evaluateAll(caves=>caves.map(cave=>cave.dataset.cave)),['dark','galleries','crystal']);
   assert.equal(await active.locator('.underground-mon, .underground-start').count(),0);
   assert.equal(await floodedCard.locator('button.underground-start').count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  await setUndergroundData(undergroundFixture.model,{...threeBusy,underground:{...threeBusy.underground,sent:10}});
  await floodedCard.getByText('Đã hết lượt hôm nay',{exact:true}).waitFor();
  assert.equal(await visibleCaves.getByText('Đang thám hiểm',{exact:true}).count(),3);
  assert.equal(await visibleCaves.locator('.underground-start').count(),0);
  await setUndergroundData(undergroundFixture.model,{...undergroundPlayer,underground:{...undergroundPlayer.underground,layout:null}});
  assert.equal(await visibleCaves.getByText('Chưa xác nhận được hang',{exact:true}).count(),4);
  await page.getByText('Mở mục Underground trong game rồi bấm Đồng bộ để cập nhật các hang đang hiện.').waitFor();
  const tiedModel={...undergroundFixture.model,underground:{...undergroundFixture.model.underground,depth:null}};
  const tiedPlayer=G.parsePlayer(JSON.stringify({...undergroundFixture.save,
   mons:[...undergroundFixture.roster,{uid:'extra',id:58,level:60,rank:0}],
   under:{...undergroundFixture.save.under,extra:1,slots:[],next:['flooded','volcanic']}}));
  await setUndergroundData(tiedModel,tiedPlayer);
  const volcanicCard=page.locator('.underground-visible .underground-cave[data-cave="volcanic"]');
  assert.equal(await volcanicCard.getByRole('button',{name:/Blastoise.*R5/}).count(),1);
  assert.equal(await floodedCard.getByRole('button',{name:/Blastoise.*R5/}).count(),0);
  assert.equal(new Set(await names()).size,6);
  const matchupMons=[[9,90,4],[25,85,0],[3,60,4],[6,98,2],[19,58,0],[394,88,4],[390,87,4],[58,93,5]]
   .map(([id,level,rank])=>({uid:String(id),id,level,rank}));
  const matchupPlayer=G.parsePlayer(JSON.stringify({...undergroundFixture.save,mons:matchupMons,
   under:{...undergroundFixture.save.under,extra:1,slots:[],next:['flooded','volcanic']}}));
  await setUndergroundData(undergroundFixture.model,matchupPlayer);
  assert.equal(await floodedCard.getByRole('button',{name:/Pikachu.*Lv\. 85/}).count(),1);
  assert.equal(await volcanicCard.getByRole('button',{name:/Blastoise.*Lv\. 90.*R4/}).count(),1);
  assert.equal(await floodedCard.getByRole('button',{name:/Blastoise/}).count(),0);
  assert.equal(new Set(await names()).size,6);
  const limitedSpecies={...tiedModel.underground.species,
   6:{...tiedModel.underground.species[6],mega:true},
   3:{...tiedModel.underground.species[3],mega:true},
   26:{...tiedModel.underground.species[26],mega:true,baseId:9}};
  const limitedModel={...tiedModel,pokemon:{9:{legendary:true},25:{legendary:true}},
   underground:{...tiedModel.underground,species:limitedSpecies}};
  const limitedPlayer={...tiedPlayer,underground:{...tiedPlayer.underground,
   mons:[...tiedPlayer.underground.mons,
    {id:19,level:50,rank:0,shiny:false},{id:26,level:100,rank:5,shiny:false}]}};
  await setUndergroundData(limitedModel,limitedPlayer);
  for(const card of [floodedCard,volcanicCard]){
   assert.equal(await card.locator('.underground-mon').count(),3);
   assert.equal(await card.getByRole('button',{name:/Blastoise|Pikachu/}).count(),1);
   assert.equal(await card.getByRole('button',{name:/Charizard|Venusaur/}).count(),1);
  }
  assert.equal(await visibleCaves.getByRole('button',{name:/Raichu/}).count(),0);
  const crowded=undergroundFixture.crowdedShortlist();
  const crowdedPlayer=G.parsePlayer(JSON.stringify(crowded.save));
  crowdedPlayer.underground.sent=6;
  await setUndergroundData(crowded.model,crowdedPlayer);
  assert.equal(await visibleCaves.count(),4);
  assert.equal(await visibleCaves.locator('.underground-mon').count(),12);
  assert.equal(await visibleCaves.locator('.underground-start').count(),4);
  await page.evaluate(async ({model,player})=>{
   const NativeWorker=window.Worker;
   window.Worker=class extends NativeWorker{
    constructor(url){
     super(url);
     if(url!=='underground.js')return;
     this.addEventListener('message',event=>{
      event.stopImmediatePropagation();
      if(event.data.pending){
       globalThis.showUndergroundTeamsTest=()=>this.onmessage({data:event.data});
       return;
      }
      globalThis.finishUndergroundTest=()=>{
       window.Worker=NativeWorker;
       this.onmessage({data:event.data});
      };
     });
    }
   };
   Object.assign(testValues,{megadesk_game_model:model,megadesk_game_player:player,
    megadesk_game_status:{build:model.build,state:'ready'}});
   await load();
   render();
  },{model:tiedModel,player:tiedPlayer});
  const progressCard=page.locator('.underground-progress');
  const analyzingBar=page.getByRole('progressbar',{name:'Đang phân tích đội Underground…'});
  await analyzingBar.waitFor();
  assert.equal(await visibleCaves.count(),4);
  assert.equal(await analyzingBar.getAttribute('aria-valuenow'),null);
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   const card=await progressCard.boundingBox();
   assert.ok(Math.abs(card.x+card.width/2-width/2)<1);
   assert.ok(Math.abs(card.y+card.height/2-height/2)<1);
   assert.ok(card.x>=16&&card.x+card.width<=width-16);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.equal(await progressCard.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
   if(width===390){
    const theme=await page.evaluate(()=>document.documentElement.dataset.theme);
    for(const mode of ['light','dark']){
     await page.evaluate(value=>{document.documentElement.dataset.theme=value;},mode);
     await page.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-underground-progress-'+mode+'.png')});
    }
    await page.evaluate(value=>{
     if(value===undefined)delete document.documentElement.dataset.theme;
     else document.documentElement.dataset.theme=value;
    },theme);
   }
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await analyzingBar.locator('span').evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>typeof globalThis.showUndergroundTeamsTest==='function'&&typeof globalThis.finishUndergroundTest==='function');
  await page.evaluate(()=>globalThis.showUndergroundTeamsTest());
  const optimizing=page.getByRole('status').filter({hasText:'Đã chọn đội. Đang tính tầng xuất phát…'});
  await optimizing.waitFor();
  await page.getByRole('progressbar',{name:'Đã chọn đội. Đang tính tầng xuất phát…'}).waitFor();
  assert.equal(await visibleCaves.locator('.underground-mon').count(),6);
  assert.equal(await visibleCaves.locator('.underground-start').count(),0);
  assert.equal(await page.evaluate(async ()=>{
   const worker=undergroundPlanCache.worker;
   testValues.megadesk_game_model={...structuredClone(testValues.megadesk_game_model),readAt:Date.now()};
   testValues.megadesk_game_player={...structuredClone(testValues.megadesk_game_player),capturedAt:Date.now()};
   await load();
   render();
   return undergroundPlanCache.worker===worker;
  }),true);
  const firstTile=await visibleCaves.locator('.underground-mon').first().elementHandle();
  const selectedTeams=await names();
  await page.evaluate(()=>globalThis.finishUndergroundTest());
  await optimizing.waitFor({state:'hidden'});
  assert.equal(await progressCard.count(),0);
  assert.equal(await visibleCaves.locator('.underground-mon').count(),6);
  assert.equal(await visibleCaves.locator('.underground-start').count(),2);
  assert.deepEqual(await names(),selectedTeams);
  assert.equal(await firstTile.evaluate(tile=>tile.isConnected),true);

  const supportStats={hp:999,atk:999,def:999,spa:999,spd:999,spe:999};
  const supportModel={...undergroundFixture.model,underground:{...undergroundFixture.model.underground,
   species:{...undergroundFixture.model.underground.species,
    25:{...undergroundFixture.model.underground.species[25],stats:supportStats}}}};
  const supportPlayer=G.parsePlayer(JSON.stringify({...undergroundFixture.save,mons:[
   {uid:'lead',id:25,level:100,rank:5},{uid:'water',id:9,level:95,rank:5},
   {uid:'grass',id:3,level:94,rank:5},{uid:'normal',id:19,level:100,rank:0},
   {uid:'fire',id:58,level:100,rank:0}
  ],under:{...undergroundFixture.save.under,extra:0,slots:[],next:['flooded']}}));
  await setUndergroundData(supportModel,supportPlayer);
  await floodedCard.getByRole('button',{name:/Blastoise.*Lv\. 95/}).waitFor();
  assert.equal(await floodedCard.getByRole('button',{name:/Venusaur.*Lv\. 94/}).count(),1);
  assert.equal(await floodedCard.getByRole('button',{name:/Rattata|Growlithe/}).count(),0);
  const loanModel={...undergroundFixture.model,underground:{...undergroundFixture.model.underground,
   regions:undergroundFixture.model.underground.regions.map(region=>({...region,end:region.key==='sinnoh'?60:20}))}};
  const loanPlayer={...undergroundPlayer,underground:{...undergroundPlayer.underground,
   mons:undergroundPlayer.underground.mons.slice(0,2),
   friendLoans:{until:await page.evaluate(()=>Date.now()+3600000),linkTo:null,
    mons:[{id:25,level:100,rank:5,shiny:true,loan:{group:0,remaining:1}}]}}};
  await setUndergroundData(loanModel,loanPlayer);
  const borrowedTile=visibleCaves.getByRole('button',{name:/Pikachu.*R5.*Shiny.*Bạn bè cho mượn/});
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   await page.mouse.move(0,0);
   assert.equal(await visibleCaves.locator('.underground-mon').count(),3);
   assert.equal(await visibleCaves.getByText('Mượn',{exact:true}).count(),1);
   const row=visibleCaves.locator('.underground-team').filter({has:page.getByRole('button',{name:/Bạn bè cho mượn/})});
   const heights=await row.locator('.underground-mon').evaluateAll(tiles=>tiles.map(tile=>tile.getBoundingClientRect().height));
   assert.equal(new Set(heights).size,1,'Loan and owned tiles share one height at '+width+'px');
   assert.ok(heights[0]>=44);
   const [tile,loan,borrowedColor,ownedColors]=await Promise.all([borrowedTile.boundingBox(),row.locator('.underground-mon-loan').boundingBox(),
    borrowedTile.evaluate(tile=>getComputedStyle(tile).borderTopColor),
    row.locator('.underground-mon:not(.is-borrowed)').evaluateAll(tiles=>tiles.map(tile=>getComputedStyle(tile).borderTopColor))]);
   assert.ok(loan.y>tile.y+tile.height,'Loan label is below the border at '+width+'px');
   assert.ok(Math.abs((tile.x+tile.width/2)-(loan.x+loan.width/2))<1);
   assert.equal(new Set(ownedColors).size,1);
   assert.ok(ownedColors.every(color=>color!==borrowedColor),'Loan and owned tiles have different borders');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(width===390)await row.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-underground-loan.png')});
   await borrowedTile.tap();
   await visibleCaves.locator('.underground-mon-details:not([hidden])').getByText(/Bạn bè cho mượn/).waitFor();
   await borrowedTile.tap();
  }
  await setUndergroundData(loanModel,{...loanPlayer,underground:{...loanPlayer.underground,
   friendLoans:{...loanPlayer.underground.friendLoans,until:1}}});
  assert.equal(await borrowedTile.count(),0);
  assert.equal(await visibleCaves.locator('.underground-mon').count(),0);
  await setUndergroundData(model,player);
  const previousTime=await page.evaluate(()=>Date.now());
  await page.clock.setSystemTime(Date.parse('2026-12-20T17:07:00Z'));
  await page.evaluate(()=>{globalThis.legendCalendarFixture={day:'2026-12-20',bosses:{'2026-12-22':73801}};});
  const legendHero=page.locator('#view .hero');
  const legendTimer=legendHero.locator('[data-time]');
  const legendTeams=legendHero.getByRole('link',{name:'Top đội hình'});
  const otherBosses=page.locator('.legendary-roster .legendary-boss-grid');
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   await selectView('legendary');
   await legendHero.getByRole('heading',{name:'Mega Latias',exact:true}).waitFor();
   assert.equal(await legendHero.count(),1);
   const teamButtonHeight=await legendTeams.evaluate(el=>el.getBoundingClientRect().height);
   assert.ok(teamButtonHeight>=44,`Top đội hình is ${teamButtonHeight}px high at ${width}px`);
   assert.equal(await otherBosses.getByRole('listitem').count(),7);
   const rowColumns=await otherBosses.getByRole('listitem').evaluateAll(rows=>new Set(rows.map(row=>row.getBoundingClientRect().left)).size);
   assert.equal(rowColumns,width<=390?1:2,`Boss roster columns at ${width}px`);
   const cardTeamLinks=otherBosses.getByRole('link',{name:/Top đội hình/});
   assert.equal(await cardTeamLinks.count(),7);
   assert.ok(await cardTeamLinks.evaluateAll(links=>links.every(link=>link.getBoundingClientRect().height>=44)),`Boss team links are touch sized at ${width}px`);
   assert.equal(await otherBosses.getByRole('heading',{name:'Mega Latias',exact:true}).count(),0);
   assert.equal(await otherBosses.getByRole('heading',{name:'Mega Diancie',exact:true}).count(),1);
   assert.equal(await otherBosses.locator('[data-time]').count(),0);
   assert.equal(await page.locator('#view table').count(),0);
   assert.match(await legendHero.textContent(),/Mega Latias.*Southern Island.*Boss kế tiếp/);
   assert.equal(await legendTimer.getAttribute('data-time'),String(Date.parse('2026-12-21T23:00:00Z')));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-legendary-'+width+'.png')});
   if(width===390||width===1366){
    await page.locator('#theme').click();
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
    await page.screenshot({animations:'disabled',path:path.join(root,'test-results','firefox-legendary-dark-'+width+'.png')});
    await page.locator('#theme').click();
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
   }
  }
  await page.setViewportSize({width:390,height:844});
  await legendTeams.tap();
  await page.locator('.community-stage-heading').getByRole('heading',{name:'Mega Latias',exact:true}).waitFor();
  assert.equal(new URL(page.url()).hash,'#community');
  assert.ok(await page.evaluate(()=>testCalls.some(call=>call.action==='list'&&call.args?.p_stage==='legendary:73801')));
  await selectView('legendary');
  await otherBosses.getByRole('link',{name:'Top đội hình · Mega Diancie',exact:true}).tap();
  await page.locator('.community-stage-heading').getByRole('heading',{name:'Mega Diancie',exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>testCalls.some(call=>call.action==='list'&&call.args?.p_stage==='legendary:77191')));
  await page.setViewportSize({width:1366,height:844});
  await page.clock.setSystemTime(Date.parse('2026-12-21T23:00:00Z'));
  await page.evaluate(()=>{globalThis.legendCalendarFixture={day:'2026-12-22',bosses:{'2026-12-22':73801,'2026-12-29':77191}};});
  await selectView('legendary');
  await legendHero.getByRole('heading',{name:'Mega Latias',exact:true}).waitFor();
  assert.equal(await legendTimer.getAttribute('data-time'),String(Date.parse('2026-12-22T23:00:00Z')));
  assert.equal(await legendHero.locator('.chip.active').count(),1);
  assert.equal(await legendHero.getByRole('heading',{name:'Mega Diancie',exact:true}).count(),0);
  await page.clock.setSystemTime(Date.parse('2026-12-22T23:00:00Z'));
  await page.evaluate(()=>{globalThis.legendCalendarFixture={day:'2026-12-23',bosses:{'2026-12-22':73801,'2026-12-29':77191}};});
  await selectView('legendary');
  await legendHero.getByRole('heading',{name:'Mega Diancie',exact:true}).waitFor();
  assert.equal(await legendTimer.getAttribute('data-time'),String(Date.parse('2026-12-28T23:00:00Z')));
  await page.evaluate(()=>{globalThis.legendCalendarFixture=null;});
  await selectView('legendary');
  await legendHero.getByRole('heading',{name:'Chờ công bố',exact:true}).waitFor();
  assert.equal(await legendHero.locator('.map-banner').count(),0);
  assert.equal(await page.locator('#view table').count(),0);
  assert.equal(await otherBosses.getByRole('link',{name:/Top đội hình/}).count(),8);
  await legendTeams.click();
  await page.locator('#community-catalog').getByRole('button',{name:/Mega Latias/}).waitFor();
  assert.equal(await page.locator('.community-stage-heading').count(),0);
  await selectView('legendary');
  const rotation=Date.parse('2027-01-04T23:00:00Z');
  await page.clock.setSystemTime(rotation);
  await page.evaluate(()=>{globalThis.legendCalendarFixture={day:'2027-01-05',bosses:{'2027-01-05':71502}};});
  const scheduledBosses=legendHero.locator('.legendary-week-list');
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   await selectView('legendary');
   await legendHero.getByRole('heading',{name:'Mega Mewtwo Y',exact:true}).waitFor();
   await legendHero.getByRole('heading',{name:'Mega Mewtwo X',exact:true}).waitFor();
   assert.equal(await legendTimer.count(),1);
   assert.equal(await legendTimer.getAttribute('data-time'),String(rotation+24*3600000));
   assert.equal(await otherBosses.getByRole('listitem').count(),6);
   const rows=scheduledBosses.locator(':scope > li');
   assert.equal(await rows.count(),2);
   assert.deepEqual(await rows.getByRole('heading').allTextContents(),['Mega Mewtwo Y','Mega Mewtwo X']);
   assert.equal(await scheduledBosses.locator('[data-time]').count(),0);
   const rowBoxes=await rows.evaluateAll(items=>items.map(item=>{
    const {x,y,width}=item.getBoundingClientRect();
    return {x,y,width,ownership:item.querySelectorAll('.ownership-chip').length,
     linkHeight:item.querySelector('a').getBoundingClientRect().height};
   }));
   assert.equal(rowBoxes[0].x,rowBoxes[1].x);
   assert.equal(rowBoxes[0].width,rowBoxes[1].width);
   assert.ok(rowBoxes[0].y<rowBoxes[1].y);
   assert.ok(rowBoxes.every(row=>row.ownership===2&&row.linkHeight>=44));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(width===390||width===1366)await legendHero.screenshot({path:path.join(root,'test-results','firefox-legendary-group-'+width+'.png')});
  }
  await legendHero.getByRole('link',{name:/Mega Mewtwo X/}).tap();
  await page.locator('.community-stage-heading').getByRole('heading',{name:'Mega Mewtwo X',exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>testCalls.some(call=>call.action==='list'&&call.args?.p_stage==='legendary:71501')));
  await page.evaluate(()=>{globalThis.legendCalendarFixture=null;});
  await page.locator('.community-back').click();
  await page.locator('.community-stage').first().waitFor();
  await selectView('legendary');
  await page.clock.setSystemTime(previousTime);
  await megaToggle.focus();
  await page.keyboard.press('Escape');
  assert.equal(await megaToggle.getAttribute('aria-expanded'),'false');
  await megaToggle.click();
  assert.equal(await page.locator('#mega-links').isVisible(),true);
  await megaToggle.click();
  assert.equal(await page.locator('#mega-links').isVisible(),false);
  await page.setViewportSize({width:390,height:844});
  await page.locator('#navigation-toggle').tap();
  await expandMega();
  await page.screenshot({path:path.join(root,'test-results','firefox-android-mega-menu.png')});
  await page.keyboard.press('Escape');
  assert.equal(await megaToggle.getAttribute('aria-expanded'),'true');
  assert.equal(await page.locator('#navigation-toggle').evaluate(el=>el===document.activeElement),true);
  await page.locator('#navigation-toggle').tap();
  assert.equal(await page.locator('#mega-links').isVisible(),true,'reopening the drawer keeps the group expanded');
  assert.equal(await page.locator('#main-content').evaluate(el=>el.inert),true);
  await page.locator('#navigation-close').focus();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.getByRole('link',{name:'Báo lỗi web ↗'}).evaluate(el=>el===document.activeElement),true,'focus wraps to the last drawer action');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('#navigation-close').evaluate(el=>el===document.activeElement),true);
  await page.locator('#navigation-backdrop').tap({position:{x:380,y:200}});
  assert.equal(await page.locator('#navigation-toggle').getAttribute('aria-expanded'),'false','outside tap closes drawer');
  await page.locator('#navigation-toggle').tap();
  await page.locator('#navigation-close').tap();
  assert.equal(await page.locator('#main-content').evaluate(el=>el.inert),false,'close button restores content interaction');
  await page.locator('#navigation-toggle').tap();
  await page.setViewportSize({width:1366,height:844});
  assert.equal(await page.locator('#sidebar').evaluate(el=>el.inert),false,'desktop sidebar becomes interactive after resize');
  assert.equal(await page.locator('#navigation-backdrop').isVisible(),false,'resize clears drawer backdrop');
  assert.equal(await page.locator('#main-content').evaluate(el=>el.inert),false);
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.locator('#sidebar').evaluate(el=>el.inert),true,'returning to phone starts with drawer closed');
  await page.locator('#navigation-toggle').tap();
  await megaToggle.tap();
  await megaToggle.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('[data-view="raid"]').evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#title').textContent(),'Mega Raid');
  assert.equal(await megaToggle.getAttribute('aria-expanded'),'true');
  for(const view of ['raid','loop','legendary','guides','catch','community','pokemon','collection','settings']){
   await page.evaluate(view=>location.hash=view,view);
   await page.waitForFunction(view=>document.documentElement.dataset.view===view,view);
   const controls=await page.locator('#view .filters input[type=search],#view .filters select,#refresh,#theme').evaluateAll(els=>els.map(el=>({height:el.getBoundingClientRect().height,font:parseFloat(getComputedStyle(el).fontSize),tag:el.tagName})));
   assert.ok(controls.every(control=>control.height>=44),view+' has touch sized controls');
   assert.ok(controls.filter(control=>control.tag!=='BUTTON').every(control=>control.font>=16),view+' inputs avoid phone focus zoom');
  }
  await page.locator('#theme').click();
  assert.equal(await page.evaluate(()=>testValues.megadesk_v2.settings.theme),'dark');
  await page.locator('#refresh').click();
  assert.ok(await page.evaluate(()=>testCalls.some(message=>message.type==='megadesk-refresh')));
  assert.ok(await page.evaluate(()=>testCalls.some(message=>message.type==='megadesk-community')));
  await selectView('guides');
  const manaphySearch=page.locator('#view .filters input[type=search]');
  await manaphySearch.fill('shiny manaphy');
  const shinyManaphy=page.locator('.guide-result').filter({hasText:'Shiny Manaphy'});
  assert.equal(await page.locator('.guide-result').count(),1);
  const guideDialog=page.locator('#guide-dialog');
  const guideViewport=page.viewportSize();
  for(const [width,height] of [[320,640],[360,760],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   await shinyManaphy.click();
   assert.equal(await guideDialog.locator('#guide-title').textContent(),'Nhận Shiny Manaphy');
   await guideDialog.getByText('Ấp thêm 100 trứng sau khi Manaphy nở',{exact:true}).waitFor();
   await guideDialog.locator('.guide-step-tabs button').nth(1).click();
   await guideDialog.getByText(/Sinnoh → GYMS, chọn Beacon Badge, Victory Road hoặc Stark Mountain rồi bấm Replay the Chapter/).waitFor();
   assert.equal(await guideDialog.locator('.guide-visual').isVisible(),false);
   assert.doesNotMatch(await guideDialog.textContent(),/Sea Route|Ch\.\d/);
   assert.equal(await guideDialog.evaluate(dialog=>dialog.scrollWidth>dialog.clientWidth),false);
   if(width===390)await page.screenshot({path:path.join(root,'test-results','firefox-android-guide.png')});
   await guideDialog.locator('.guide-step-tabs button').nth(2).click();
   await guideDialog.getByText(/tất cả Manaphy bạn đang sở hữu đều là Shiny/).waitFor();
   assert.equal(await guideDialog.evaluate(dialog=>dialog.scrollWidth>dialog.clientWidth),false);
   await guideDialog.locator('.guide-close').click();
  }
  await page.setViewportSize(guideViewport);
  await manaphySearch.fill('beacon badge');
  const manaphyPhione=page.locator('.guide-result').filter({hasText:'Manaphy & Phione'});
  await manaphyPhione.click();
  await guideDialog.locator('.guide-step-tabs button').nth(1).click();
  await guideDialog.getByText(/Sinnoh → GYMS, chọn Beacon Badge, Victory Road hoặc Stark Mountain rồi bấm Replay the Chapter/).waitFor();
  assert.equal(await guideDialog.locator('.guide-visual').isVisible(),false);
  await guideDialog.locator('.guide-close').click();
  await manaphySearch.fill('');
  for(const [name,step,choice,width,height] of [
   ['Snorlax',1,'Progress → Kanto → GYMS → Soul Badge',320,640],
   ['Sudowoodo',1,'Progress → Johto → GYMS → Fog Badge',360,760],
   ['Kecleon',1,'Progress → Hoenn → GYMS → Feather Badge',390,844],
   ['Rotom Frost',2,'Progress → Sinnoh → GYMS, chọn Icicle Badge',844,390],
   ['Axew',1,'Progress → Unova → GYMS → Jet Badge',1366,844],
   ['Carbink & Diancie',3,'Chọn Diancie dưới Rumble Badge rồi bấm Fight',320,640]
  ]){
   await page.setViewportSize({width,height});
   await manaphySearch.fill(name);
   await page.locator('.guide-result').filter({hasText:name}).click();
   await guideDialog.locator('.guide-step-tabs button').nth(step-1).click();
   await guideDialog.getByText(choice,{exact:false}).waitFor();
   assert.equal(await guideDialog.evaluate(dialog=>dialog.scrollWidth>dialog.clientWidth),false);
   await guideDialog.locator('.guide-close').click();
  }
  await page.setViewportSize(guideViewport);
  await manaphySearch.fill('');
  await page.setViewportSize({width:320,height:640});
  await page.locator('#navigation-toggle').tap();
  await openBugReport();
  await page.keyboard.press('Escape');
  await selectView('community');
  await page.locator('.community-stage').first().waitFor();
  assert.deepEqual(await page.locator('.community-stage h3').allTextContents(),['Kyogre','Mega Latias','Mega Diancie'],'bosses default to descending team counts');
  // Gate the historical request only in the scenario that releases its response.
  await page.evaluate(()=>{reportFixture.game_version='ef06dd7a47';});
  await page.locator('.community-stage').first().tap();
  const teamCard=page.getByRole('button',{name:'Đội hình kiểm thử',exact:true});
  const openTeam=()=>teamCard.tap();
  const unknownCard=page.getByRole('button',{name:'Đội hình chưa rõ phiên bản',exact:true});
  await unknownCard.tap();
  await page.locator('#community-dialog').getByText('Chưa xác định phiên bản',{exact:true}).waitFor();
  await page.locator('#community-dialog').getByRole('button',{name:'Đóng',exact:true}).tap();
  await openTeam();
  assert.equal(await page.locator('#community-dialog .community-version').textContent(),'Đang tra phiên bản…');
  finishVersionLookup();
  await page.locator('#community-dialog').getByText('Phiên bản: v0.6.25',{exact:true}).waitFor();
  assert.equal(await teamCard.locator('.community-version').textContent(),'Phiên bản: v0.6.25');
  assert.equal(await page.locator('#community-dialog .community-version').textContent(),'Phiên bản: v0.6.25');
  assert.equal(versionLookups,1);
  assert.equal(await page.evaluate(()=>testCalls.some(call=>call.action==='gameVersion')),false);
  assert.equal(await page.evaluate(()=>testValues['megadesk_game_version:ef06dd7a47'].version),'v0.6.25');
  await page.getByRole('button',{name:'Báo cáo đội hình',exact:true}).tap();
  const report=page.locator('#community-report');
  const reason=report.getByLabel('Lý do báo cáo');
  await reason.selectOption('incorrect');
  const send=report.getByRole('button',{name:'Gửi báo cáo'});
  await send.tap();
  await report.getByRole('alert').getByText('Lỗi mạng thử nghiệm').waitFor();
  assert.equal(await reason.inputValue(),'incorrect');
  assert.equal(await report.evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await page.evaluate(()=>{globalThis.failReport=false;});
  await send.tap();
  await page.getByText('Đã gửi báo cáo để quản trị viên xem xét.').waitFor();
  assert.deepEqual(await page.evaluate(()=>testCalls.filter(call=>call.action==='report').map(call=>[call.id,call.reason])),[
   ['test-team','incorrect'],['test-team','incorrect']
  ]);
  await openTeam();
  assert.equal(await page.getByRole('button',{name:'Bạn đã báo cáo đội hình này.'}).isDisabled(),true);
  await page.locator('#community-dialog').getByRole('button',{name:'Đóng',exact:true}).tap();
  await page.locator('.community-stage-heading').getByRole('button',{name:'Chia sẻ đội hình',exact:true}).tap();
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.equal(await page.locator('#community-dialog').evaluate(el=>el.scrollWidth>el.clientWidth),false,'team builder fits '+width+'px');
   assert.equal(await page.locator('#community-dialog .community-version').textContent(),'Phiên bản: v0.6.249');
   const filterMenu=page.locator('.community-filter-menu');
   await filterMenu.locator('summary').tap();
   const typeChip=filterMenu.getByRole('button',{name:'Fighting',exact:true});
   await typeChip.tap();
   assert.equal(await typeChip.getAttribute('aria-pressed'),'true');
   assert.ok(await typeChip.evaluate(el=>getComputedStyle(el,'::after').content!=='none' &&
    el.offsetHeight>=(matchMedia('(pointer: coarse), (max-width: 700px)').matches?44:36)));
   assert.ok(await filterMenu.locator('.community-filter-body').evaluate(el=>
    el.scrollWidth<=el.clientWidth && el.clientHeight>=44),`filter options fit at ${width}px`);
   await filterMenu.getByRole('button',{name:'Xóa bộ lọc',exact:true}).tap();
   assert.equal(await typeChip.getAttribute('aria-pressed'),'false');
   await filterMenu.getByRole('button',{name:'Xong',exact:true}).tap();
   await page.screenshot({path:path.join(root,'test-results','firefox-version-'+width+'.png')});
   const publish=page.locator('.community-builder-footer>.primary');
   await publish.scrollIntoViewIfNeeded();
   assert.equal(await publish.isVisible(),true,'publish remains reachable');
   assert.equal(await publish.isDisabled(),true,'empty teams cannot be published at '+width+'px');
   if(width<=390)assert.ok((await publish.boundingBox()).height>=44);
  }
  await page.setViewportSize({width:390,height:844});
  const teamBuilder=page.locator('.community-builder');
  const dexSearch=teamBuilder.getByRole('searchbox',{name:'Tìm Pokémon trong Pokédex'});
  const teamError=teamBuilder.locator('.community-form-error');
  const slots=teamBuilder.locator('.community-slot-mon');
  const pick=async (id,name)=>{
   await dexSearch.fill('#'+id);
   const tile=teamBuilder.getByRole('button',{name:'Thêm '+name+' ·',exact:false});
   const appearance=await tile.evaluate(el=>({classes:[...el.classList],border:getComputedStyle(el).borderTopColor,background:getComputedStyle(el).backgroundImage}));
   assert.ok((await tile.boundingBox()).height>=44);
   await tile.tap();
   return appearance;
  };
  const gold=await pick(150,'Mewtwo');
  assert.ok(gold.classes.includes('is-legendary')&&!gold.classes.includes('is-mega'));
  assert.notEqual(gold.border,'rgba(0, 0, 0, 0)');
  await pick(144,'Articuno');
  await teamError.filter({hasText:'Mỗi đội chỉ được có tối đa 1 Legendary hoặc Mythical.'}).waitFor();
  assert.equal(await slots.count(),1);
  const rainbow=await pick(70061,'Mega Charizard X');
  assert.ok(rainbow.classes.includes('is-mega')&&rainbow.background.includes('linear-gradient'));
  await page.locator('#community-dialog').screenshot({path:path.join(root,'test-results','firefox-team-borders.png')});
  await pick(70062,'Mega Charizard Y');
  await teamBuilder.getByRole('button',{name:/^Vị trí 2: Mega Charizard Y/}).waitFor();
  assert.equal(await teamError.textContent(),'');
  assert.equal(await slots.count(),2);
  await teamBuilder.getByRole('button',{name:/^Vị trí 1: Mewtwo/}).tap();
  await pick(144,'Articuno');
  await teamBuilder.getByRole('button',{name:/^Vị trí 1: Articuno/}).waitFor();
  await teamBuilder.getByRole('button',{name:'Bỏ Mega Charizard Y khỏi vị trí 2',exact:true}).tap();
  await pick(71501,'Mega Mewtwo X');
  await teamError.filter({hasText:'Mỗi đội chỉ được có tối đa 1 Legendary hoặc Mythical.'}).waitFor();
  await teamBuilder.getByRole('button',{name:/^Vị trí 1: Articuno/}).tap();
  await pick(71501,'Mega Mewtwo X');
  assert.equal(await teamBuilder.locator('.community-slot-mon.is-legendary.is-mega').count(),1);
  await pick(70061,'Mega Charizard X');
  await teamBuilder.getByRole('button',{name:/^Vị trí 1: Mega Charizard X/}).waitFor();
  assert.equal(await teamError.textContent(),'');
  await pick(71501,'Mega Mewtwo X');
  const priorPlayer=await page.evaluate(async()=>{
   const previous=testValues.megadesk_game_player;
   testValues.megadesk_game_player={ok:true,mons:[144,150].map(id=>({id,normal:true,team:true}))};
   await load();return previous;
  });
  await teamBuilder.getByRole('button',{name:'Dùng đội hiện tại'}).tap();
  await teamError.filter({hasText:'Mỗi đội chỉ được có tối đa 1 Legendary hoặc Mythical.'}).waitFor();
  assert.equal(await slots.count(),1);
  await page.evaluate(async previous=>{testValues.megadesk_game_player=previous;await load();},priorPlayer);
  await teamBuilder.getByText('Bộ lọc',{exact:true}).tap();
  const formFilter=teamBuilder.locator('.community-filter-panel');
  await formFilter.getByRole('button',{name:'Legendary',exact:true}).tap();
  await formFilter.getByRole('button',{name:'Xong',exact:true}).tap();
  await dexSearch.fill('Pikachu');
  await teamBuilder.locator('.community-dex-empty').waitFor();
  await teamBuilder.getByText('Bộ lọc',{exact:true}).tap();
  await formFilter.getByRole('button',{name:'Xóa bộ lọc',exact:true}).tap();
  await formFilter.getByRole('button',{name:'Xong',exact:true}).tap();
  await dexSearch.fill('zzzx-no-pokemon');
  await teamBuilder.locator('.community-dex-empty').waitFor();
  await pick(25,'Pikachu');
  await teamBuilder.getByRole('button',{name:'Shiny',exact:true}).tap();
  await pick(25,'Pikachu Shiny');
  const publishTeam=page.getByRole('button',{name:'Đăng đội hình',exact:true});
  assert.equal(await publishTeam.isDisabled(),true,'three Pokémon are insufficient');
  await pick(1,'Bulbasaur Shiny');
  await pick(4,'Charmander Shiny');
  assert.equal(await publishTeam.isDisabled(),true,'five Pokémon are insufficient');
  await pick(7,'Squirtle Shiny');
  assert.equal(await publishTeam.isEnabled(),true,'six Pokémon enable publishing');
  await teamBuilder.getByRole('button',{name:'Bỏ Squirtle khỏi vị trí 6',exact:true}).tap();
  assert.equal(await publishTeam.isDisabled(),true,'removing a Pokémon disables publishing again');
  await pick(7,'Squirtle Shiny');
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.equal(await publishTeam.isEnabled(),true);
   assert.equal(await teamBuilder.evaluate(el=>el.scrollWidth>el.clientWidth),false);
   await page.locator('#community-dialog').screenshot({path:path.join(root,'test-results','firefox-full-team-'+width+'.png')});
  }
  await page.getByPlaceholder('Đặt tên cho đội hình…').fill('Firefox version team');
  await page.getByRole('button',{name:'Đăng đội hình',exact:true}).click();
  await page.waitForFunction(()=>testCalls.some(call=>call.action==='save'));
  const savedTeam=await page.evaluate(()=>testCalls.find(call=>call.action==='save').args);
  assert.equal(savedTeam.p_version,'v0.6.249');
  assert.deepEqual(savedTeam.p_team.map(({id,shiny,slot})=>[id,shiny,slot]),[[71501,false,1],[25,false,2],[25,true,3],[1,true,4],[4,true,5],[7,true,6]]);
  await page.locator('.community-stage-heading').getByRole('button',{name:'Chia sẻ đội hình',exact:true}).click();
  await page.evaluate(()=>{testValues.megadesk_game_model={...testValues.megadesk_game_model,build:'f62bce8f30',gameVersion:undefined};});
  await page.locator('#community-dialog').evaluate(el=>el.close());
  await page.locator('.community-stage-heading').getByRole('button',{name:'Chia sẻ đội hình',exact:true}).click();
  await page.locator('#community-dialog').getByText('Phiên bản: v0.6.247',{exact:true}).waitFor();
  assert.equal(await page.locator('#community-dialog .community-version').textContent(),'Phiên bản: v0.6.247');
  await page.locator('#community-dialog').evaluate(el=>el.close());
  const farmTime=new Date(2026,11,16,12);
  await page.clock.setSystemTime(farmTime);
  const raid=await page.evaluate(async()=>{
   const event=raidEvents().find(event=>event.key);
   testValues.megadesk_game_player={ok:true,mons:[],stones:{[event.key]:{normal:true,shinyKnown:true}}};
   await load();
   return event;
  });
  await selectView('raid');
  const raidSearch=page.getByRole('searchbox',{name:'Tìm kiếm'});
  await raidSearch.fill(raid.stone);
  const raidOwnership=page.locator('.raid-boss-cell .count-pills').first();
  assert.deepEqual(await raidOwnership.locator('.ownership-chip').allTextContents(),['Normal · Trong túi','Shiny · Chưa có']);
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.equal(await raidOwnership.isVisible(),true);
   assert.equal(await raidOwnership.evaluate(el=>el.scrollWidth>el.clientWidth),false,`Raid ownership fits ${width}px`);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Mega Raid fits ${width}px`);
   if(width===320)await raidOwnership.locator('xpath=ancestor::tr').screenshot({path:path.join(root,'test-results','firefox-raid-ownership.png')});
  }
  await page.evaluate(async key=>{
   testValues.megadesk_game_player.stones[key]={usedShiny:true};
   await load();renderRows();
  },raid.key);
  assert.deepEqual(await raidOwnership.locator('.ownership-chip').allTextContents(),['Normal · Chưa xác định','Shiny · Đã tiến hóa']);
  await raidSearch.fill('');
  await raidSearch.blur();
  await page.evaluate(stone=>{
   const table=document.querySelector('.raid-table');
   const rows=[...table.querySelectorAll('tbody tr')];
   const affected=rows.find(row=>row.querySelector('.stone-label').textContent.endsWith(stone));
   const unaffected=rows.find(row=>!row.querySelector('.stone-label').textContent.endsWith(stone));
   const countdown=unaffected.querySelector('[data-time]');
   globalThis.raidBefore={table,rows,affected,unaffected,countdown,count:countdown.textContent,
    featured:document.querySelector('#featured-raid').firstElementChild,search:document.querySelector('input[type=search]')};
  },raid.stone);
  await page.clock.fastForward(30_000);
  assert.deepEqual(await page.evaluate(()=>{
   const rows=[...document.querySelectorAll('.raid-table tbody tr')];
   return {table:document.querySelector('.raid-table')===raidBefore.table,
    rows:rows.length===raidBefore.rows.length&&rows.every((row,index)=>row===raidBefore.rows[index]),
    featured:document.querySelector('#featured-raid').firstElementChild===raidBefore.featured,
    search:document.querySelector('input[type=search]')===raidBefore.search,
    countdown:raidBefore.countdown.isConnected&&raidBefore.countdown.textContent!==raidBefore.count};
  }),{table:true,rows:true,featured:true,search:true,countdown:true});
  await page.evaluate(key=>{
   const player=testValues.megadesk_game_player;
   testStorageChanged({megadesk_game_player:{newValue:{...player,capturedAt:Date.now()}}},'local');
   if(!raidBefore.rows.every(row=>row.isConnected))throw Error('A timestamp-only sync replaced Raid rows');
   player.stones[key]={normalKnown:true,shiny:true};
   testStorageChanged({megadesk_game_player:{newValue:player}},'local');
  },raid.key);
  assert.deepEqual(await page.evaluate(stone=>{
   const row=[...document.querySelectorAll('.raid-table tbody tr')].find(row=>row.querySelector('.stone-label').textContent.endsWith(stone));
   return {updated:!raidBefore.affected.isConnected&&row.textContent.includes('Shiny · Trong túi'),
    retained:raidBefore.unaffected.isConnected&&raidBefore.countdown.isConnected};
  },raid.stone),{updated:true,retained:true});
  const nextRaid=await page.evaluate(()=>raidEvents().find(event=>event.start>Date.now()));
  await page.clock.setSystemTime(nextRaid.start-1000);
  await page.clock.fastForward(30_000);
  await page.waitForFunction(event=>[...document.querySelectorAll('.raid-live')].some(row=>
   row.textContent.includes(event.name)&&row.querySelector('[data-time]').dataset.time===String(event.end)),nextRaid);
  assert.equal(await page.evaluate(()=>document.querySelector('.raid-table')===raidBefore.table),true);
  await page.clock.setFixedTime(farmTime);
  const farmPlayer={ok:true,unlocked:101,kalosLeagueDone:true,mons:[],stones:{
   venusaurite:{normalKnown:true,shinyKnown:true},
   heracronite:{normalKnown:true,shinyKnown:true},
   mawilite:{normal:true,shinyKnown:true}
  }};
  await page.evaluate(async player=>{testValues.megadesk_game_player=player;await load();},farmPlayer);
  await selectView('loop');
  const farmCards=page.locator('.farm-card');
  const firstFarmCard=farmCards.first();
  assert.equal(await farmCards.count(),3);
  assert.match(await firstFarmCard.locator('summary').textContent(),/Kanto.*2 đá còn thiếu/);
  const heracrossCard=farmCards.filter({hasText:'Heracronite'});
  assert.equal(await heracrossCard.count(),1);
  assert.equal(await heracrossCard.locator('.farm-route').textContent(),'Route 33');
  assert.match(await farmCards.nth(2).locator('summary').textContent(),/Hoenn.*1 đá còn thiếu/);
  async function checkLoopRows(){
   const rows=await page.locator('.loop-card').evaluateAll(cards=>{
    const groups=new Map();
    for(const card of cards){
     const {top,bottom}=card.getBoundingClientRect();
     const footer=card.querySelector('.loop-footer').getBoundingClientRect();
     if(!groups.has(top))groups.set(top,[]);
     groups.get(top).push({bottom,footer:footer.top});
    }
    return [...groups.values()];
   });
   assert.ok(rows.some(row=>row.length>1),'multiple targets share a row');
   for(const row of rows){
    assert.ok(row.every(card=>Math.abs(card.bottom-row[0].bottom)<1 &&
     Math.abs(card.footer-row[0].footer)<1),'Mega Loop cards and footers align within each row');
   }
  }
  await page.setViewportSize({width:1366,height:844});
  await checkLoopRows();
  const moreLocations=page.locator('.loop-more summary').first();
  const loopHeights=()=>page.locator('.loop-card').evaluateAll(cards=>cards.map(card=>card.offsetHeight));
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   const initial=await loopHeights();
   for(const trigger of [moreLocations,page.locator('.loop-card .location-map-details > summary').first()]){
    const index=await trigger.evaluate(el=>[...document.querySelectorAll('.loop-card')].indexOf(el.closest('.loop-card')));
    await trigger.click();
    await page.locator('.card-grid.has-expanded-card').waitFor();
    const expanded=await loopHeights();
    assert.ok(expanded[index]>initial[index],`selected target grows at ${width}px`);
    expanded[index]=initial[index];
    assert.deepEqual(expanded,initial,`other targets keep their height at ${width}px`);
    await trigger.click();
    await page.locator('.card-grid.has-expanded-card').waitFor({state:'detached'});
    assert.deepEqual(await loopHeights(),initial);
   }
  }
  await checkLoopRows();
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   const summary=firstFarmCard.locator('summary');
   const siblingHeight=()=>farmCards.nth(1).evaluate(card=>getComputedStyle(card).height);
   const beforeOpen=await siblingHeight();
   assert.ok((await summary.boundingBox()).height>=44);
   await summary.tap();
   assert.equal(await siblingHeight(),beforeOpen,'opening one map keeps its sibling height');
   assert.equal(await firstFarmCard.locator('.farm-detail').isVisible(),true);
   assert.match(await firstFarmCard.locator('.farm-detail').textContent(),/Venusaurite.*Thiếu Normal \+ Shiny/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Mega Loop fits ${width}px`);
   await summary.tap();
  }
  const houndoomPlayer={...farmPlayer,stones:{houndoominite:{normalKnown:true,shinyKnown:true}}};
  await page.evaluate(async player=>{testValues.megadesk_game_player=player;await load();render();},houndoomPlayer);
  const houndoomCard=page.locator('.loop-card').filter({hasText:'Houndoominite'});
  const johtoLocations=houndoomCard.locator('.loop-locations > li').filter({
   has:page.locator('.loop-map-detail strong').filter({hasText:/^(Basement|Radio Tower)$/})
  });
  const houndoomFarm=farmCards.filter({hasText:'Houndoominite'});
  assert.equal(await houndoomFarm.count(),0);
  assert.equal(await johtoLocations.locator('.loop-status.pending').count(),2);
  const safariTime=new Date(2026,11,16,21);
  await page.clock.setFixedTime(safariTime);
  await page.evaluate(()=>render());
  assert.equal(await houndoomFarm.count(),1);
  assert.equal(await houndoomFarm.locator('.farm-route').textContent(),'Basement');
  assert.equal(await johtoLocations.locator('.loop-status.ready').count(),2);
  assert.deepEqual(await johtoLocations.locator('.loop-map-detail strong').allTextContents(),['Basement','Radio Tower']);
  for(const title of await johtoLocations.locator('.loop-place-name').allTextContents())assert.match(title,/^Johto/);
  assert.match(await houndoomCard.locator('.loop-drop').textContent(),/1\.5%/);
  const safariPlayer={...farmPlayer,stones:{
   tyranitarite:{normalKnown:true,shinyKnown:true},
   mawilite:{normal:true,shinyKnown:true}
  }};
  await page.clock.setFixedTime(safariTime);
  await page.evaluate(async player=>{testValues.megadesk_game_player=player;await load();render();},safariPlayer);
  const safariCard=farmCards.filter({hasText:'Kalos – Friend Safari'});
  assert.equal(await safariCard.count(),1);
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   const summary=safariCard.locator('summary');
   assert.match(await summary.textContent(),/3 đá còn thiếu/);
   assert.ok((await summary.boundingBox()).height>=44);
   await summary.tap();
   const detail=safariCard.locator('.farm-detail');
   assert.equal(await detail.isVisible(),true);
   assert.match(await detail.textContent(),/Tyranitarite.*Thiếu Normal \+ Shiny.*Mawilite.*Thiếu Shiny/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Friend Safari dashboard fits ${width}px`);
   await summary.tap();
  }
  // Bug Badge must use the game's current weather even when a forecast predicts sun.
  const [morning,clearMorning,daylight,rainAtNoon,harshSunlight]=await page.evaluate(()=>
   [[8,59],[9,0],[10,0],[12,0],[17,0]].map(([h,m])=>+new Date(2026,11,17,h,m)));
  await page.clock.setFixedTime(morning);
  await page.evaluate(async ()=>{
   const catchModel={build:'kalos-weather',encounterVersion:MegaGame.ENCOUNTER_VERSION,
    names:{10:'Caterpie',355:'Duskull',515:'Panpour',633:'Deino',653:'Fennekin'},
    weather:{slotMs:MegaGame.HOUR,chance:0,climates:{prairie:{rain:1}},types:{sun:{icon:'🔆'},storm:{icon:'⛈️'}}},
    conditionIcons:{sun:'🔆'},
    chapters:[{index:76,region:'unova',name:'Victory Road',routes:[
     {name:'Route 10',bg:'prairie',habitat:'route-10',wild:true},
     {name:'Victory Road',bg:'cave',habitat:'victory-road',wild:true}
    ]},{index:84,region:'kalos',name:'Bug Badge',weather:'sun',routes:[
     {name:'Santalune Forest',bg:'forest',habitat:'forest',wild:true,climate:{rain:3,sun:1,storm:.5}}
    ]}],
    habitats:{'route-10':{base:{505:5}},'victory-road':{base:{633:5}},forest:{base:{664:20},morning:{10:5},night:{355:5},rain:{515:5},sun:{653:1.8}}}
   };
   Object.assign(testValues,{megadesk_game_model:catchModel,megadesk_game_status:{build:catchModel.build,state:'ready'},
    megadesk_game_player:{ok:true,chapter:84,unlocked:84,mons:[]}});
   await load();
  });
  await selectView('catch');
  const catchPopupFixture=await page.evaluate(()=>{
   const model=testValues.megadesk_game_model;
   const augmented={...model,chapters:[{index:0,name:'Boulder Badge',region:'kanto',
    routes:[{name:'Route 1',habitat:'first-route',wild:true}]},...model.chapters],
    habitats:{...model.habitats,'first-route':{base:{19:5}}}};
   const values={...testValues,megadesk_game_model:augmented};
   const now=Date.now();
   const titles=MegaGame.catchRecommendations(augmented,values.megadesk_game_player,now).maps
    .filter(map=>map.targets.size>0).slice(0,3).map(map=>megaMapTitle(map.loc,augmented));
   return {values,now,titles};
  });
  const catchCard=page.locator('.catch-card').filter({hasText:'Bug Badge'});
  const victoryCard=page.locator('.catch-card').filter({hasText:'Victory Road'});
  const catchHeight=()=>catchCard.evaluate(card=>getComputedStyle(card).height);
  const closedHeight=await catchHeight();
  await victoryCard.locator('summary').click();
  assert.equal(await catchHeight(),closedHeight,'closed catch map retains its own height');
  assert.match(await victoryCard.locator('[data-forecast][data-condition="clear"]').innerText(),/Clear skies$/);
  assert.doesNotMatch(await victoryCard.innerText(),/ước tính/i);
  assert.match(await victoryCard.locator('.catch-targets').innerText(),/Deino.*Đang đủ điều kiện/s);
  await victoryCard.locator('summary').click();
  const catchSummary=catchCard.locator('summary');
  const catchConditions=catchCard.locator('.catch-conditions');
  const catchPicker=page.getByLabel('Pokémon hiển thị');
  const fennekin=catchCard.locator('.catch-targets li').filter({has:page.getByText('Fennekin',{exact:true})});
  assert.match(await catchConditions.locator('[data-forecast]').textContent(),/Harsh sunlight$/);
  assert.equal(await fennekin.count(),0,'a sunny forecast alone cannot make a target available');
  const gamePage=await browser.newPage();
  gamePage.on('pageerror',error=>errors.push(error.message));
  const gameUrl='https://pokecatch-online.app/pcm-weather-test';
  await gamePage.route(gameUrl,route=>route.fulfill({body:'<!doctype html><main></main>',contentType:'text/html'}));
  await gamePage.clock.setFixedTime(Date.parse('2026-12-17T09:00:00Z'));
  await gamePage.addInitScript(()=>{
   const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',dateStyle:'short'}).format(Date.now());
   localStorage.setItem('gachamon-save-v1',JSON.stringify({adv:{unlocked:84,chapter:84},mons:[],team:[],dex:{},
    fl:{day,used:{'f:lender:spent':1}},under:{day,used:{'f:lender:spent':1}}}));
   localStorage.setItem('pokecatch-cloud-user',JSON.stringify({user:'owner'}));
   localStorage.setItem('pokecatch-cloud-friends',JSON.stringify({user:'owner',at:Date.now()-4*3600000,
    friends:[{uid:'lender',name:'Private name',status:'accepted',lend:[
     {u:'spent',id:6,level:100,rank:5},{u:'ready',id:25,level:100,rank:5,shiny:true,sb:15}]}]}));
   globalThis.browser={runtime:{onMessage:{addListener(){},removeListener(){}},sendMessage:async report=>{
    globalThis.weatherReport=report;
    return {ok:true};
   }}};
  });
  await gamePage.goto(gameUrl);
  for(const file of ['reference.js','game-model.js','game-sync.js'])await gamePage.addScriptTag({path:path.join(extensionRoot,file)});
  await gamePage.waitForFunction(()=>!!globalThis.weatherReport);
  const friendReport=await gamePage.evaluate(()=>({
   picker:document.querySelector('#evt-lend')!==null,loans:weatherReport.player.underground.friendLoans
  }));
  assert.equal(friendReport.picker,false);
  assert.equal(friendReport.loans.until,Date.parse('2026-12-17T23:00:00Z'));
  assert.deepEqual(friendReport.loans.mons,[{id:25,level:100,rank:5,shiny:true,shinyBonus:.15,loan:{group:0,remaining:2}}]);
  await gamePage.evaluate(()=>{
   localStorage.setItem('pokecatch-cloud-user',JSON.stringify({user:'other-account'}));
   window.dispatchEvent(new Event('daytime'));
  });
  await gamePage.waitForFunction(()=>!weatherReport.player.underground.friendLoans);
  async function syncGameWeather(time,weather,source='dialog'){
   await gamePage.clock.setFixedTime(time);
   const report=await gamePage.evaluate(async ({weather,source})=>{
    const hour=new Date().getHours();
    const place='Santalune Forest';
    globalThis.weatherReport=null;
    if(weather!==null)document.querySelector('main').innerHTML=source==='dialog'
     ?`<div class="fc-modal"><div class="dc-head"><h2>Weather · Bug Badge</h2></div>
      <div class="fc-ruler"><span class="now">${hour} h</span></div>
      <div class="fc-place"><div class="fc-place-h">${place}</div>
      <div class="fc-grid"><span class="fc-cell now${weather==='clear'?'':' wx-'+weather}"></span><span class="fc-cell wx-${weather==='clear'?'rain':'sun'}"></span></div></div></div>`
     :`<div id="zone-panel"><div class="zone-box"><div class="zone-head"><span class="muted">${place}</span></div>
      ${weather==='sun'?'<div class="zone-weather now"><i class="sky-ic" style="--n:8" aria-hidden="true"></i></div>':
       weather==='unknown'?'<div class="zone-weather now"><i class="sky-ic" style="--n:99" aria-hidden="true"></i></div>':''}
      <div class="zone-scroll"><div class="zone-grid"></div></div></div></div>`;
    if(weather===null)document.querySelector('.fc-ruler .now')?.classList.remove('now');
    if(source==='zone'||weather===null)window.dispatchEvent(new Event('weather'));
    const deadline=performance.now()+3000;
    while(!globalThis.weatherReport&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));
    if(!globalThis.weatherReport)throw Error('Game weather report did not arrive');
    return weatherReport;
   },{weather,source});
   assert.equal(report.type,'megadesk-game-observation');
   if(source==='zone'&&weather==='sun')assert.equal(report.player.catchWeather.zone.icon,'🔆');
   if(source==='zone'&&weather==='unknown')assert.deepEqual(
    {icon:report.player.catchWeather.zone.icon,clear:report.player.catchWeather.zone.clear},{icon:null,clear:false});
   await page.evaluate(player=>{
    testValues.megadesk_game_player=player;
    testStorageChanged({megadesk_game_player:{newValue:player}},'local');
   },report.player);
  }
  await syncGameWeather(morning,'storm');
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.ok((await catchSummary.boundingBox()).height>=44);
   if(width<=650)assert.ok((await catchPicker.boundingBox()).height>=44);
   await catchSummary.tap();
   assert.match(await catchConditions.innerText(),/Thunderstorm.*Buổi sáng/s);
   assert.equal(await fennekin.count(),0,'Fennekin stays out of current targets during the morning thunderstorm');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Catch fits ${width}px`);
   await catchSummary.tap();
  }
  await catchSummary.tap();
  await catchPicker.selectOption('all');
  await catchPicker.focus();
  assert.match(await fennekin.innerText(),/Harsh sunlight.*Chờ điều kiện/s);
  const duskull=catchCard.locator('.catch-targets li').filter({has:page.getByText('Duskull',{exact:true})});
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   await duskull.scrollIntoViewIfNeeded();
   assert.match(await duskull.innerText(),/Duskull.*Ban đêm/s);
   assert.doesNotMatch(await duskull.innerText(),/#355/);
   const copy=await duskull.locator('.catch-mon-copy').boundingBox();
   const rate=await duskull.locator('.catch-mon-rate').boundingBox();
   assert.ok(copy.x+copy.width<=rate.x && rate.y<copy.y+copy.height, 'name and rate share a row at '+width+'px');
   assert.equal(await duskull.evaluate(row=>row.scrollWidth>row.clientWidth),false, 'Pokémon row fits at '+width+'px');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await duskull.screenshot({path:path.join(root,'test-results','firefox-catch-duskull-'+width+'.png')});
  }
  const morningTarget=catchCard.locator('.catch-targets li').filter({has:page.getByText('Caterpie',{exact:true})});
  const rainTarget=catchCard.locator('.catch-targets li').filter({has:page.getByText('Panpour',{exact:true})});
  assert.match(await morningTarget.innerText(),/Buổi sáng.*Đang đủ điều kiện/s);
  for(const [time,weather,phase] of [[clearMorning,'clear','morning'],[daylight,'clear','day'],[rainAtNoon,'rain','day'],[harshSunlight,'sun','day']]){
   await page.clock.setFixedTime(time);
   if(time===daylight){
    await syncGameWeather(time,null);
    assert.match(await catchConditions.locator('[data-forecast]').textContent(),/Harsh sunlight/,'the previous Now column expires at the hour boundary');
   }
   await syncGameWeather(time,weather,time===clearMorning||time===rainAtNoon?'dialog':'zone');
   assert.equal(await catchConditions.locator('[data-condition="'+weather+'"]').count(),1);
   assert.equal(await catchConditions.locator('[data-condition="'+phase+'"]').count(),1);
   assert.equal(await catchPicker.evaluate(el=>document.activeElement===el),true);
   assert.equal(await catchPicker.inputValue(),'all');
   assert.equal(await catchCard.locator('.farm-detail').isVisible(),true);
   assert.match(await fennekin.innerText(),weather==='sun'?/Harsh sunlight.*Đang đủ điều kiện/s:/Harsh sunlight.*Chờ điều kiện/s);
   assert.match(await morningTarget.innerText(),phase==='morning'?/Đang đủ điều kiện/:/Chờ điều kiện/);
   assert.match(await rainTarget.innerText(),weather==='rain'?/Đang đủ điều kiện/:/Chờ điều kiện/);
   if(time===clearMorning){
    assert.match(await catchConditions.innerText(),/Clear skies.*Buổi sáng/s);
    const sameHour=time+120_000;
    await page.clock.setFixedTime(sameHour);
    await syncGameWeather(sameHour,null);
    assert.match(await catchConditions.locator('[data-condition="clear"]').textContent(),/Clear skies/,'the Now observation remains valid when browsing later hours');
    assert.equal(await catchConditions.locator('[data-condition="unknown"]').count(),0);
    await page.setViewportSize({width:320,height:640});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Clear skies fits at 320px');
   }
  }
  assert.match(await catchConditions.innerText(),/Harsh sunlight.*Ban ngày/s);
  await syncGameWeather(harshSunlight,'unknown','zone');
  await syncGameWeather(harshSunlight,'sun','zone');
  await page.clock.setFixedTime(harshSunlight+120_000);
  await page.clock.fastForward(30_000);
  assert.match(await catchConditions.locator('[data-forecast]').textContent(),/Harsh sunlight$/);
  assert.match(await fennekin.innerText(),/Chờ điều kiện/);
  await page.evaluate(()=>{
   const model={...testValues.megadesk_game_model,weather:null};
   testStorageChanged({megadesk_game_model:{newValue:model}},'local');
  });
  assert.equal(await catchConditions.locator('[data-condition="unknown"]').count(),1);
  const icicleStart=Date.parse('2026-12-29T09:00:00Z');
  const icicleNow=Date.parse('2026-12-29T09:57:01Z');
  await page.clock.setFixedTime(icicleNow);
  await selectView('raid');
  const abomasnowRaid=page.locator('.raid-live').filter({hasText:'Mega Abomasnow'});
  const raidDeadline=abomasnowRaid.locator('[data-time]');
  assert.equal(await raidDeadline.getAttribute('data-time'),String(icicleStart+G.HOUR));
  await gamePage.clock.setFixedTime(icicleNow);
  const buffReport=await gamePage.evaluate(async until=>{
   const save=JSON.parse(localStorage.getItem('gachamon-save-v1'));
   save.buffs={roam:{at:Date.now()-60_000,until}};
   localStorage.setItem('gachamon-save-v1',JSON.stringify(save));
   globalThis.weatherReport=null;
   window.dispatchEvent(new Event('weather'));
   const deadline=performance.now()+3000;
   while(!globalThis.weatherReport&&performance.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));
   return globalThis.weatherReport;
  },icicleStart+G.HOUR);
  assert.deepEqual(buffReport.player.raidBoosts,[[icicleNow-60_000,icicleStart+G.HOUR]]);
  await page.evaluate(player=>testStorageChanged({megadesk_game_player:{newValue:player}},'local'),buffReport.player);
  assert.equal(await raidDeadline.getAttribute('data-time'),String(icicleStart+2*G.HOUR));
  assert.equal(await raidDeadline.textContent(),'01:02:59');
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`extended Mega Raid fits ${width}px`);
   const chooser=page.locator('#featured-raid summary');
   await chooser.click();
   await page.locator('#featured-raid .raid-choice').filter({hasText:'Mega Abomasnow'}).click();
   assert.equal(await page.locator('#featured-raid .hero-timer [data-time]').getAttribute('data-time'),String(icicleStart+2*G.HOUR));
  }
  const raidWeather=page.locator('#raid-weather');
  await raidWeather.selectOption('Storm');
  assert.equal(await abomasnowRaid.count(),0);
  await raidWeather.selectOption('Blizzard');
  assert.equal(await abomasnowRaid.count(),1);
  await raidWeather.selectOption('');
  await page.clock.setFixedTime(icicleStart+G.HOUR);
  await page.clock.fastForward(1000);
  assert.equal(await raidDeadline.getAttribute('data-time'),String(icicleStart+2*G.HOUR));
  await page.clock.setFixedTime(icicleStart+2*G.HOUR);
  await page.clock.fastForward(1000);
  assert.equal(await abomasnowRaid.count(),0);
  await gamePage.close();
  await page.setViewportSize({width:320,height:640});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Harsh sunlight fits at 320px');
  await page.evaluate(async()=>{for(const key of Object.keys(testValues))delete testValues[key];await load();render();});
  for(const view of ['raid','loop','legendary','guides','catch','community','pokemon','collection','settings']){
   await page.evaluate(view=>location.hash=view,view);
   await page.waitForFunction(view=>document.documentElement.dataset.view===view,view);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,view+' fits without game data');
  }
  await page.evaluate(()=>location.hash='community');
  await page.locator('.community-stage-heading').getByRole('button',{name:'Chia sẻ đội hình',exact:true}).click();
  assert.equal(await page.locator('#community-dialog .community-version').textContent(),'Chưa xác định phiên bản');
  await page.locator('#community-dialog').evaluate(el=>el.close());
  await page.route('**/assets/trainers/still/**',serveSprite);
  await page.clock.setFixedTime(farmTime);
  await page.goto(base+'/popup.html');
  assert.deepEqual(await page.locator('.popup-tabs button').evaluateAll(tabs=>tabs.map(tab=>tab.getAttribute('aria-label'))),
   ['Mega Loop','Pokédex Loop','Loop tài nguyên','Cài đặt']);
  assert.equal(await page.locator('.popup-tabs [aria-pressed=true]').getAttribute('aria-label'),'Mega Loop');
  await checkMenuArt('.popup-tabs .menu-icon');
  await page.evaluate(async player=>{testValues.megadesk_game_player=player;await load();},farmPlayer);
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390]]){
   await page.setViewportSize({width,height});
   await page.locator('.popup-avatar[data-loaded]').first().waitFor({state:'visible'});
   for(const [view,label] of [['catch','Mở Pokédex Loop'],['resources','Mở Loop tài nguyên'],['settings','Mở cài đặt đầy đủ'],['loop','Mở Mega Loop']]){
    const tab=page.locator('#popup-'+view);
    const box=await tab.boundingBox();
    assert.ok(box.height>=44&&box.width>=44);
    assert.equal((await tab.textContent()).trim(),'');
    assert.equal(await tab.locator('svg[aria-hidden=true]').isVisible(),true);
    await tab.tap();
    assert.equal(await page.locator('.popup-tabs [aria-pressed=true]').getAttribute('id'),'popup-'+view);
    if(view==='settings')await checkPixelFields('.popup-setting select');
    assert.equal(await page.locator('#dashboard').textContent(),label);
    assert.equal(await page.locator('#popup-content').isVisible(),true);
    await page.locator('#dashboard').tap();
    assert.equal(await page.evaluate(()=>testOpened.at(-1)),'moz-extension://test/dashboard.html#'+view);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,view+' popup fits '+width+'px');
   }
  }
  await page.route('**/assets/bg/scenes/popup-map-*.webp',serveSprite);
  for(const [view,fixture] of [['catch',catchPopupFixture],['resources',resourcePopupFixture]]){
   assert.equal(fixture.titles.length,3);
   await page.clock.setFixedTime(fixture.now);
   await page.evaluate(async values=>{
    const model=values.megadesk_game_model;
    const places=Object.fromEntries(model.chapters.map(ch=>[ch.name.toLowerCase().replace(/[^a-z0-9]/g,''),ch.index]));
    const scenes=Object.fromEntries(model.chapters.map(ch=>[ch.index,'assets/bg/scenes/popup-map-'+ch.index+'.webp']));
    Object.assign(testValues,values,{megadesk_game_model:{...model,mapArt:{places,scenes}}});
    await load();
   },fixture.values);
   await page.locator('#popup-'+view).tap();
   const rows=page.locator('.popup-row');
   await rows.nth(2).waitFor();
   assert.deepEqual(await rows.locator('.popup-row-title').allTextContents(),fixture.titles);
   const backgrounds=rows.locator('img.popup-map-art[data-loaded]');
   await backgrounds.nth(2).waitFor();
   assert.equal(await backgrounds.count(),3);
   const sources=await backgrounds.evaluateAll(imgs=>imgs.map(img=>img.src));
   assert.equal(new Set(sources).size,3);
   for(const src of sources)assert.match(src,/^https:\/\/pokecatch-online\.app\/assets\/bg\/scenes\/popup-map-\d+\.webp$/);
   for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
    await page.setViewportSize({width,height});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,view+' rows fit '+width+'px');
    for(const text of await rows.allTextContents()){
     assert.match(text,view==='catch'?/loài có thể gặp lúc này/:/Tiền\/giờ.*XP từ kẹo\/giờ.*Berry\/giờ/);
    }
   }
  }
  await page.evaluate(async()=>{
   const BrowserWorker=window.Worker;
   try{
    window.Worker=class{constructor(){throw Error('Fixture worker unavailable');}};
    testValues.megadesk_game_model={...testValues.megadesk_game_model};
    await load();
   }finally{window.Worker=BrowserWorker;}
  });
  await page.locator('#popup-content .is-error').filter({hasText:'Chưa tính được map đề xuất. Hãy đồng bộ và thử lại.'}).waitFor();
  await page.clock.setFixedTime(safariTime);
  await page.evaluate(async ({player,model})=>{
   Object.assign(testValues,{megadesk_game_player:player,megadesk_game_model:model,megadesk_game_status:{build:model.build,state:'ready'}});
   await load();
  },{player:safariPlayer,model});
  await page.locator('#popup-loop').tap();
  const mobileSafariRow=page.locator('.popup-row').filter({hasText:'Kalos – Friend Safari'});
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390]]){
   await page.setViewportSize({width,height});
   assert.equal(await mobileSafariRow.isVisible(),true);
   assert.equal(await mobileSafariRow.locator('.popup-row-label').textContent(),'3 đá còn thiếu');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Friend Safari popup fits ${width}px`);
  }
  await page.setViewportSize({width:320,height:640});
  await page.clock.setFixedTime(farmTime);
  await page.evaluate(async player=>{testValues.megadesk_game_player=player;await load();},player);
  await openBugReport();
  const desktopPopup=await browser.newPage({viewport:{width:1366,height:844}});
  desktopPopup.on('pageerror',error=>errors.push(error.message));
  await desktopPopup.addInitScript(()=>{globalThis.browser={storage:{local:{get:async()=>({})},onChanged:{addListener(){}}}};});
  await desktopPopup.goto(base+'/popup.html');
  assert.equal((await desktopPopup.locator('body').boundingBox()).width,420);
  for(const view of ['catch','resources','settings','loop']){
   await desktopPopup.locator('#popup-'+view).click();
   assert.equal(await desktopPopup.locator('.popup-tabs [aria-pressed=true]').getAttribute('id'),'popup-'+view);
   if(view==='catch'||view==='resources'){
    assert.match(await desktopPopup.locator('#popup-content').textContent(),/PokeCatch để đồng bộ/);
   }
   assert.equal(await desktopPopup.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  await desktopPopup.locator('#popup-loop').click();
  assert.match(await desktopPopup.locator('#popup-content').textContent(),/tiến độ|đồng bộ/i);
  await desktopPopup.clock.setFixedTime(farmTime);
  await desktopPopup.evaluate(async player=>{
   browser.storage.local.get=async()=>({megadesk_game_player:player});
   await load();
  },farmPlayer);
  assert.deepEqual(await desktopPopup.locator('.popup-row-label').allTextContents(),['2 đá còn thiếu','2 đá còn thiếu']);
  assert.match(await desktopPopup.locator('.popup-row-title').first().textContent(),/Kanto/);
  assert.match(await desktopPopup.locator('.popup-row-title').nth(1).textContent(),/Johto.*Hive Badge/);
  await desktopPopup.clock.setFixedTime(safariTime);
  await desktopPopup.evaluate(async player=>{
   browser.storage.local.get=async()=>({megadesk_game_player:player});
   await load();
  },safariPlayer);
  const safariRow=desktopPopup.locator('.popup-row').filter({hasText:'Kalos – Friend Safari'});
  assert.equal(await safariRow.isVisible(),true);
  assert.equal(await safariRow.locator('.popup-row-label').textContent(),'3 đá còn thiếu');
  assert.equal(await desktopPopup.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Friend Safari popup fits desktop');
  await desktopPopup.close();
  await page.locator('#dashboard').click();
  assert.match(await page.evaluate(()=>testOpened.at(-1)),/^moz-extension:\/\/test\/dashboard.html#/);
  await page.screenshot({path:path.join(root,'test-results','firefox-android-popup.png')});
  const languageContext=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
  await languageContext.route('https://pokecatch-online.app/**',route=>route.abort());
  await languageContext.addInitScript(()=>{
   const key='pcm-test-preferences';
   const defaults={settings:{theme:'dark',lead:15},favorites:{pikachu:true}};
   const read=()=>JSON.parse(localStorage.getItem(key))||defaults;
   globalThis.browser={storage:{local:{get:async()=>({megadesk_v2:read()}),set:async values=>{
    localStorage.setItem(key,JSON.stringify(values.megadesk_v2));
   }},onChanged:{addListener(listener){addEventListener('storage',event=>{
    if(event.key===key)listener({megadesk_v2:{newValue:read()}},'local');
   });}}},runtime:{sendMessage:async()=>({ok:true})}};
  });
  const localizedDashboard=await languageContext.newPage();
  const localizedPopup=await languageContext.newPage();
  for(const localizedPage of [localizedDashboard,localizedPopup])localizedPage.on('pageerror',error=>errors.push(error.message));
  await localizedDashboard.goto(base+'/dashboard.html#settings');
  await localizedPopup.goto(base+'/popup.html');
  await localizedDashboard.locator('#language').waitFor();
  assert.equal(await localizedDashboard.locator('#language').inputValue(),'vi');
  await localizedPopup.getByRole('button',{name:'Cài đặt',exact:true}).click();
  await localizedDashboard.locator('#language').selectOption('en');
  await localizedDashboard.getByRole('heading',{name:'Settings',exact:true}).waitFor();
  await localizedPopup.getByRole('button',{name:'Open full settings',exact:true}).waitFor();
  assert.equal(await localizedPopup.locator('html').getAttribute('lang'),'en');
  assert.deepEqual(await localizedPopup.locator('.popup-tabs button').evaluateAll(tabs=>tabs.map(tab=>tab.getAttribute('aria-label'))),
   ['Mega Loop','Pokédex Loop','Resource Loops','Settings']);
  assert.match(await localizedPopup.locator('#popup-content').innerText(),/Mega Raid reminders/);
  await localizedDashboard.getByRole('button',{name:'Test notification',exact:true}).click();
  await localizedDashboard.getByText('Test notification sent.',{exact:true}).waitFor();
  await localizedDashboard.reload();
  await localizedDashboard.locator('#language').waitFor();
  assert.equal(await localizedDashboard.locator('#language').inputValue(),'en');
  assert.deepEqual(await localizedDashboard.locator('.settings-grid h2').allTextContents(),['Notifications','Appearance'],'settings stay useful without game data');
  assert.equal(await localizedDashboard.getByRole('heading',{name:'Game connection',exact:true}).count(),0);
  assert.equal(await localizedDashboard.getByRole('checkbox',{name:'Game images',exact:true}).count(),0);
  assert.equal(await localizedDashboard.locator('.settings-grid input[type=color]').count(),0);
  await localizedDashboard.evaluate(()=>{prefs.settings.accent='#ff00ff';render();});
  await localizedPopup.evaluate(()=>{data.megadesk_v2.settings.accent='#ff00ff';render();});
  for(const target of [localizedDashboard,localizedPopup])assert.equal(await target.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()),'#a66b12');
  assert.deepEqual(await localizedDashboard.evaluate(()=>JSON.parse(localStorage.getItem('pcm-test-preferences'))),
   {settings:{theme:'dark',lead:15,language:'en'},favorites:{pikachu:true}});
  const headerLanguage=localizedDashboard.locator('.topbar').getByRole('combobox',{name:'Language',exact:true});
  assert.deepEqual(await headerLanguage.locator('option').allTextContents(),['Tiếng Việt','English']);
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   for(const localizedPage of [localizedDashboard,localizedPopup]){
    await localizedPage.setViewportSize({width,height});
    assert.equal(await localizedPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'English fits '+width+'px');
   }
   const headerSelect=await headerLanguage.boundingBox();
   const chip=await localizedDashboard.locator('.topbar-language-face').boundingBox();
   const theme=await localizedDashboard.locator('#theme').boundingBox();
   assert.ok(chip.width<=44&&Math.abs(chip.height-theme.height)<=1,'language button matches toolbar controls at '+width+'px');
   if(width<=400){
    const header=await localizedDashboard.locator('.topbar').boundingBox();
    const navigation=await localizedDashboard.locator('#navigation-toggle').boundingBox();
    assert.ok(header.height<=84,'mobile header avoids a second row of controls');
    assert.ok(Math.abs((chip.y+chip.height/2)-(navigation.y+navigation.height/2))<=1,'mobile controls share a row');
   }
   assert.ok(Math.abs((chip.y+chip.height/2)-(theme.y+theme.height/2))<=1,'language chip aligns with theme at '+width+'px');
   const languageSelect=await localizedPopup.getByRole('combobox',{name:'Language',exact:true}).boundingBox();
   assert.ok(headerSelect.width>=44&&headerSelect.height>=44,'header language target at '+width+'px');
   assert.ok(languageSelect.width>=44&&languageSelect.height>=44,'settings language target at '+width+'px');
  }
  await localizedDashboard.setViewportSize({width:320,height:640});
  await localizedDashboard.getByRole('button',{name:'Open navigation menu'}).tap();
  await localizedDashboard.getByRole('button',{name:'Guides',exact:true}).tap();
  const guideSearch=localizedDashboard.getByRole('searchbox',{name:'Search',exact:true});
  assert.equal(await guideSearch.getAttribute('placeholder'),'Search Pokémon or map names…');
  await guideSearch.fill('Regigigas');
  await localizedDashboard.getByRole('button',{name:'Guide to Regigigas at Snowpoint Temple'}).tap();
  await localizedDashboard.getByText('Put all three Regis in your party',{exact:true}).waitFor();
  await localizedDashboard.getByRole('button',{name:'Next →',exact:true}).tap();
  await localizedDashboard.getByText('Read the inscription at Snowpoint Temple',{exact:true}).waitFor();
  await localizedDashboard.getByText('Select Snowpoint Temple below Icicle Badge and click Read the inscription.',{exact:false}).waitFor();
  assert.equal(await localizedDashboard.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await localizedDashboard.getByRole('button',{name:'Close guide',exact:true}).tap();
  await localizedDashboard.evaluate(()=>location.hash='settings');
  await localizedPopup.setViewportSize({width:320,height:640});
  await headerLanguage.focus();
  await headerLanguage.selectOption('vi');
  await localizedPopup.getByRole('button',{name:'Mở cài đặt đầy đủ',exact:true}).waitFor();
  await localizedDashboard.locator('.topbar').getByRole('combobox',{name:'Ngôn ngữ',exact:true}).waitFor();
  assert.equal(await localizedDashboard.locator('#header-language').evaluate(el=>el===document.activeElement),true);
  assert.equal(await localizedDashboard.locator('#language').inputValue(),'vi');
  assert.equal(await localizedDashboard.locator('#header-language-code').innerText(),'VI');
  const languageSetting=localizedPopup.getByRole('combobox',{name:'Ngôn ngữ',exact:true});
  await languageSetting.focus();
  await languageSetting.selectOption('en');
  await localizedPopup.getByRole('combobox',{name:'Language',exact:true}).waitFor();
  await headerLanguage.waitFor();
  assert.equal(await localizedDashboard.locator('#language').inputValue(),'en');
  assert.equal(await headerLanguage.inputValue(),'en');
  assert.equal(await localizedDashboard.locator('#header-language-code').innerText(),'EN');
  assert.equal(await localizedDashboard.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Dashboard header fits at 320px');
  await localizedDashboard.screenshot({path:path.join(root,'test-results','firefox-dashboard-language-320.png')});
  assert.equal(await localizedPopup.getByRole('combobox',{name:'Language',exact:true}).evaluate(el=>el===document.activeElement),true);
  assert.equal(await localizedPopup.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Language controls fit at 320px');
  await localizedPopup.screenshot({path:path.join(root,'test-results','firefox-popup-language-320.png')});
  await localizedPopup.reload();
  await localizedPopup.getByRole('button',{name:'Settings',exact:true}).tap();
  assert.equal(await localizedPopup.getByRole('combobox',{name:'Language',exact:true}).inputValue(),'en');
  await languageContext.close();
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});


test('Firefox Top teams: six members required and bosses ranked by team count',async()=>{
 const root=path.resolve(__dirname,'..'),errors=[],extensionRoot=path.join(root,'extension');
 const server=http.createServer((request,response)=>{
  const target=path.resolve(extensionRoot,'.'+new URL(request.url,'http://localhost').pathname);
  if(!target.startsWith(extensionRoot+path.sep)){response.writeHead(403);response.end();return;}
  fs.readFile(target,(error,body)=>{
   if(error){response.writeHead(404);response.end();return;}
   response.setHeader('Content-Type',target.endsWith('.js')?'text/javascript':target.endsWith('.css')?'text/css':'text/html');response.end(body);
  });
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await firefox.launch({headless:true});
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  page.setDefaultTimeout(10000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://pokecatch-online.app/**',route=>route.abort());
  await page.addInitScript(()=>{
   globalThis.featureCalls=[];
   globalThis.featureMons=[1,4].map(id=>({id,normal:1,team:1}));
   const stages=[['Arceus',493,0],['Kyogre',382,'3'],['Rayquaza',384,12],['Mewtwo',150,12]].map(([name,id,post_count])=>({id:'capture:'+id,name,pokemon_id:id,post_count,kind:'legendary',encounter_type:'capture'}));
   globalThis.browser={storage:{local:{get:async()=>({megadesk_v2:{settings:{theme:'dark'}},megadesk_game_model:{names:{},gameVersion:'v0.6.249'},megadesk_game_player:{ok:true,mons:featureMons}}),set:async()=>{}},onChanged:{addListener(){}}},runtime:{sendMessage:async message=>{
    featureCalls.push(message);
    if(message.action==='status')return {ok:true,data:{configured:true,apiVersion:2,project:'https://cnhaarufkfrlfkhidfib.supabase.co'}};
    if(message.action==='catalog')return {ok:true,data:stages};
    if(message.action==='list')return {ok:true,data:{items:[],total:0}};
    return {ok:true,data:null};
   }}};
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/dashboard.html#community');
  await page.locator('.community-stage').first().waitFor();
  const expected=['Mewtwo','Rayquaza','Kyogre','Arceus'];
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.deepEqual(await page.locator('.community-stage h3').allTextContents(),expected);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  const search=page.getByRole('searchbox',{name:'Tìm boss Legendary'});
  await search.fill('zzz-no-boss');assert.equal(await page.locator('.community-stage').count(),0);
  await search.fill('');assert.deepEqual(await page.locator('.community-stage h3').allTextContents(),expected);
  await page.locator('.community-stage').first().click();
  await page.locator('.community-stage-heading').getByRole('button',{name:'Chia sẻ đội hình',exact:true}).click();
  const builder=page.locator('.community-builder'),publish=builder.getByRole('button',{name:'Đăng đội hình',exact:true});
  const dexSearch=builder.getByRole('searchbox',{name:'Tìm Pokémon trong Pokédex'});
  const pick=async(id,name)=>{await dexSearch.fill('#'+id);await builder.getByRole('button',{name:new RegExp('^Thêm '+name+' ·')}).click();};
  assert.equal(await publish.isDisabled(),true);
  await pick(70061,'Mega Charizard X');
  await pick(70062,'Mega Charizard Y');
  await builder.getByRole('button',{name:/^Vị trí 1: Mega Charizard Y/}).waitFor();
  assert.equal(await builder.locator('.community-slot-mon').count(),1);
  await pick(73821,'Primal Kyogre');
  await builder.getByRole('button',{name:/^Vị trí 1: Primal Kyogre/}).waitFor();
  await pick(73831,'Primal Groudon');
  await builder.getByRole('button',{name:/^Vị trí 1: Primal Groudon/}).waitFor();
  assert.equal(await builder.locator('.community-form-error').textContent(),'');
  await pick(70061,'Mega Charizard X');
  await builder.getByRole('button',{name:/^Vị trí 1: Mega Charizard X/}).waitFor();
  const originalMons=await page.evaluate(async()=>{
   const previous=featureMons;featureMons=[70061,1,70062].map(id=>({id,normal:1,team:1}));await load();return previous;
  });
  await builder.getByRole('button',{name:'Dùng đội hiện tại'}).click();
  await builder.getByRole('button',{name:/^Vị trí 1: Mega Charizard Y/}).waitFor();
  assert.equal(await builder.locator('.community-slot-mon.is-mega').count(),1);
  assert.doesNotMatch(await builder.locator('.community-form-error').textContent(),/Mỗi đội chỉ được có tối đa 1 Mega/);
  await page.evaluate(async mons=>{featureMons=mons;await load();},originalMons);
  await builder.getByLabel('Tiêu đề',{exact:true}).fill('Đội hình đủ sáu');
  await builder.getByRole('button',{name:'Dùng đội hiện tại'}).click();
  assert.equal(await builder.locator('.community-slot-mon').count(),2);
  assert.equal(await publish.isDisabled(),true,'importing an incomplete team keeps publishing disabled');
  for(const [id,name] of [[7,'Squirtle'],[10,'Caterpie'],[13,'Weedle']])await pick(id,name);
  assert.equal(await publish.isDisabled(),true,'five members cannot publish');
  await builder.evaluate(form=>form.requestSubmit());
  assert.equal(await page.evaluate(()=>featureCalls.filter(call=>call.action==='save').length),0);
  await pick(16,'Pidgey');
  await pick(70061,'Mega Charizard X');
  await builder.getByRole('button',{name:/^Vị trí 1: Bulbasaur/}).click();
  await pick(70062,'Mega Charizard Y');
  await builder.getByRole('button',{name:/^Vị trí 6: Mega Charizard Y/}).waitFor();
  assert.equal(await builder.locator('.community-slot-mon').count(),6,'replacement preserves a full team');
  assert.equal(await publish.isEnabled(),true);
  await builder.getByRole('button',{name:/^Vị trí 1: Bulbasaur/}).waitFor();
  assert.equal(await builder.locator('.community-form-error').textContent(),'');
  await builder.getByRole('button',{name:/^Vị trí 6: Mega Charizard Y/}).click();
  await pick(16,'Pidgey');
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.equal(await publish.isEnabled(),true);
   const shiny=builder.getByRole('button',{name:'Shiny',exact:true}),filter=builder.locator('.community-filter-menu>summary');
   const shape=locator=>locator.evaluate(el=>{const style=getComputedStyle(el);return [style.clipPath,style.borderRadius,style.borderWidth,el.getBoundingClientRect().height];});
   assert.deepEqual(await shape(shiny),await shape(filter),'Shiny and filter share their shape and height at '+width+'px');
   await shiny.click();await shiny.click();
   await filter.click();
   await builder.locator('.community-filter-panel').getByRole('button',{name:'Xong',exact:true}).click();
   await shiny.hover();await page.mouse.move(0,0);
   await publish.scrollIntoViewIfNeeded();
   if(width<=390)assert.ok((await publish.boundingBox()).height>=44);
   assert.equal(await builder.evaluate(el=>el.scrollWidth>el.clientWidth),false);
   await page.locator('#community-dialog').screenshot({path:path.join(root,'test-results','firefox-six-members-'+width+'.png')});
  }
  await builder.getByRole('button',{name:'Bỏ Pidgey khỏi vị trí 6',exact:true}).click();
  assert.equal(await publish.isDisabled(),true);
  await pick(16,'Pidgey');
  await publish.click();
  await page.waitForFunction(()=>featureCalls.some(call=>call.action==='save'));
  const saved=await page.evaluate(()=>featureCalls.find(call=>call.action==='save').args.p_team);
  assert.deepEqual(saved.map(member=>member.id),[1,4,7,10,13,16]);
  assert.deepEqual(saved.map(member=>member.slot),[1,2,3,4,5,6]);
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});
