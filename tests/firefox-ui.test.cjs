const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {firefox}=require('playwright');
const {model,player}=require('./game-model.test.cjs');

test('Firefox renderer: shared dashboard and popup use browser APIs and fit phone screens',async()=>{
 const root=path.resolve(__dirname,'..'),errors=[];
 const server=http.createServer((request,response)=>{
  const target=path.resolve(root,'.'+new URL(request.url,'http://localhost').pathname);
  if(!target.startsWith(root+path.sep)){response.writeHead(403);response.end();return;}
  fs.readFile(target,(error,body)=>{
   if(error){response.writeHead(404);response.end();return;}
   response.setHeader('Content-Type',target.endsWith('.js')?'text/javascript':target.endsWith('.css')?'text/css':target.endsWith('.png')?'image/png':'text/html');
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
   globalThis.reportFixture={id:'test-team',title:'Đội hình kiểm thử',game_version:'ef06dd7a47',reported:false,
    team:[{id:25,name:'Pikachu',shiny:false}],rating_count:0,rating_average:0};
   globalThis.unknownVersionFixture={...reportFixture,id:'unknown-build-team',title:'Đội hình chưa rõ phiên bản',game_version:'deadbeef01'};
   globalThis.failReport=true;
   globalThis.chrome={}; // Firefox's Promise APIs must be preferred over the Chrome namespace.
   globalThis.browser={
    storage:{local:{get:async()=>testValues,set:async values=>Object.assign(testValues,values)},onChanged:{addListener(listener){globalThis.testStorageChanged=listener;}}},
    tabs:{create:async options=>testOpened.push(options.url)},
    runtime:{getURL:file=>'moz-extension://test/'+file,sendMessage:async message=>{
     testCalls.push(message);
     if(message.action==='gameVersion')return {ok:false,error:'Thao tác không hợp lệ.'};
     if(message.action==='report'){
      if(failReport)return {ok:false,error:'Lỗi mạng thử nghiệm'};
      reportFixture.reported=true;
      return {ok:true};
     }
     if(message.type==='megadesk-community')return {ok:true,data:message.action==='status'?{configured:true,apiVersion:2,project:'https://cnhaarufkfrlfkhidfib.supabase.co'}:message.action==='catalog'?[{id:'test-kyogre',name:'Kyogre',kind:'legendary',encounter_type:'capture',pokemon_id:382,region:'Hoenn',location:'Cave of Origin',post_count:2}]:{total:2,items:[reportFixture,unknownVersionFixture]}};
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
  await page.goto(base+'/dashboard.html');
  const megaViews=['raid','loop','legendary'];
  const megaToggle=page.locator('#mega-toggle');
  async function expandMega(){if(await megaToggle.getAttribute('aria-expanded')==='false')await megaToggle.tap();}
  async function selectView(view){
   const drawer=await page.locator('#navigation-toggle').isVisible();
   if(drawer)await page.locator('#navigation-toggle').tap();
   if(megaViews.includes(view))await expandMega();
   await page.locator(`button[data-view="${view}"]`).click();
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
   for(const view of ['raid','loop','legendary','guides','catch','community','pokemon','collection','settings']){
    const target=page.locator(`button[data-view="${view}"]`);
    if(width<=940)await page.locator('#navigation-toggle').tap();
    if(megaViews.includes(view)){
     await expandMega();
     await target.scrollIntoViewIfNeeded();
     assert.equal(await target.evaluate(el=>{const rect=el.getBoundingClientRect();return el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));}),true,`${view} is reachable in the Mega group at ${width}px`);
    }
    if(width<=940)await target.tap();
    else await target.click();
    await page.waitForFunction(()=>document.getElementById('view').children.length>0);
    assert.equal(await page.locator('#title').textContent(),await target.getAttribute('aria-label'));
    assert.equal(await megaToggle.getAttribute('aria-expanded'),'true','switching pages keeps Mega expanded');
    if(width>940)assert.equal(await page.locator('#mega-links').isVisible(),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${view} fits ${width}px`);
    if(width<=650&&['legendary','catch'].includes(view))assert.ok(await page.locator('.table-wrap').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth)),`${view} has no hidden columns at ${width}px`);
    if(width<=940){
     assert.equal(await page.locator('#navigation-toggle').getAttribute('aria-expanded'),'false');
     assert.equal(await page.locator('#navigation-toggle').evaluate(el=>el===document.activeElement),true,'focus returns to visible menu button');
     assert.equal(await page.locator('#main-content').evaluate(el=>el.inert),false);
    }
   }
  }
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
  await page.locator('.guide-result').first().click();
  assert.equal(await page.locator('#guide-dialog').evaluate(dialog=>dialog.open),true);
  await page.screenshot({path:path.join(root,'test-results','firefox-android-guide.png')});
  await page.locator('.guide-close').click();
  await page.setViewportSize({width:320,height:640});
  await page.locator('#navigation-toggle').tap();
  await openBugReport();
  await page.keyboard.press('Escape');
  await selectView('community');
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
   await page.screenshot({path:path.join(root,'test-results','firefox-version-'+width+'.png')});
   const publish=page.locator('.community-builder-footer>.primary');
   await publish.scrollIntoViewIfNeeded();
   assert.equal(await publish.isVisible(),true,'publish remains reachable');
  }
  await page.getByPlaceholder('Đặt tên cho đội hình…').fill('Firefox version team');
  await page.getByRole('searchbox',{name:'Tìm Pokémon trong Pokédex'}).fill('#1');
  await page.locator('.community-dex-mon').first().click();
  await page.getByRole('button',{name:'Đăng đội hình',exact:true}).click();
  await page.waitForFunction(()=>testCalls.some(call=>call.action==='save'));
  assert.equal(await page.evaluate(()=>testCalls.find(call=>call.action==='save').args.p_version),'v0.6.249');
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
   mawilite:{normal:true,shinyKnown:true}
  }};
  await page.evaluate(async player=>{testValues.megadesk_game_player=player;await load();},farmPlayer);
  await selectView('loop');
  const farmCards=page.locator('.farm-card');
  const firstFarmCard=farmCards.first();
  assert.equal(await farmCards.count(),3);
  assert.match(await firstFarmCard.locator('summary').textContent(),/Kanto.*2 đá còn thiếu/);
  assert.match(await farmCards.nth(2).locator('summary').textContent(),/Hoenn.*1 đá còn thiếu/);
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390],[1366,844]]){
   await page.setViewportSize({width,height});
   const summary=firstFarmCard.locator('summary');
   assert.ok((await summary.boundingBox()).height>=44);
   await summary.tap();
   assert.equal(await firstFarmCard.locator('.farm-detail').isVisible(),true);
   assert.match(await firstFarmCard.locator('.farm-detail').textContent(),/Venusaurite.*Thiếu Normal \+ Shiny/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Mega Loop fits ${width}px`);
   await summary.tap();
  }
  await page.setViewportSize({width:320,height:640});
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
  await page.goto(base+'/popup.html');
  for(const [width,height] of [[320,640],[360,780],[390,844],[844,390]]){
   await page.setViewportSize({width,height});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`popup fits ${width}px`);
  }
  await page.setViewportSize({width:320,height:640});
  await openBugReport();
  const desktopPopup=await browser.newPage({viewport:{width:1366,height:844}});
  desktopPopup.on('pageerror',error=>errors.push(error.message));
  await desktopPopup.addInitScript(()=>{globalThis.browser={storage:{local:{get:async()=>({})},onChanged:{addListener(){}}}};});
  await desktopPopup.goto(base+'/popup.html');
  assert.equal((await desktopPopup.locator('body').boundingBox()).width,420);
  await desktopPopup.locator('#popup-loop').click();
  assert.match(await desktopPopup.locator('#popup-content').textContent(),/tiến độ|đồng bộ/i);
  await desktopPopup.clock.setFixedTime(farmTime);
  await desktopPopup.evaluate(async player=>{
   browser.storage.local.get=async()=>({megadesk_game_player:player});
   await load();
  },farmPlayer);
  assert.deepEqual(await desktopPopup.locator('.popup-row-label').allTextContents(),['2 đá còn thiếu','2 đá còn thiếu']);
  assert.match(await desktopPopup.locator('.popup-row-title').first().textContent(),/Kanto/);
  await desktopPopup.close();
  await page.locator('#dashboard').click();
  assert.match(await page.evaluate(()=>testOpened.at(-1)),/^moz-extension:\/\/test\/dashboard.html#/);
  await page.screenshot({path:path.join(root,'test-results','firefox-android-popup.png')});
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});
