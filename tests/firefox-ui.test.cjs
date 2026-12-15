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
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://pokecatch-online.app/**',route=>route.abort());
  await page.addInitScript(({model,player})=>{
   globalThis.testValues={megadesk_game_model:model,megadesk_game_player:player,megadesk_game_status:{build:model.build,state:'ready'},megadesk_v2:{settings:{theme:'light'}}};
   globalThis.testOpened=[];globalThis.testCalls=[];
   globalThis.chrome={}; // Firefox's Promise APIs must be preferred over the Chrome namespace.
   globalThis.browser={
    storage:{local:{get:async()=>testValues,set:async values=>Object.assign(testValues,values)},onChanged:{addListener(){}}},
    tabs:{create:async options=>testOpened.push(options.url)},
    runtime:{getURL:file=>'moz-extension://test/'+file,sendMessage:async message=>{
     testCalls.push(message);
     if(message.type==='megadesk-community')return {ok:true,data:message.action==='status'?{configured:true,apiVersion:2,project:'https://cnhaarufkfrlfkhidfib.supabase.co'}:message.action==='catalog'?[{id:'test-kyogre',name:'Kyogre',kind:'legendary',encounter_type:'capture',pokemon_id:382,region:'Hoenn',location:'Cave of Origin',post_count:0}]:{total:0,items:[]}};
     return {ok:true,state:'ready',progress:{ok:true}};
    }}
   };
  },{model,player});
  const base='http://127.0.0.1:'+server.address().port;
  await page.goto(base+'/dashboard.html');
  const megaViews=['raid','loop','legendary'];
  async function selectView(view){
   const drawer=await page.locator('#navigation-toggle').isVisible();
   if(drawer)await page.locator('#navigation-toggle').tap();
   if(megaViews.includes(view))await page.locator('#mega-toggle').click();
   await page.locator(`button[data-view="${view}"]`).click();
  }
  for(const [width,height] of [[320,640],[360,780],[390,844],[650,844],[651,844],[768,844],[844,390],[940,844],[941,844],[1366,844]]){
   await page.setViewportSize({width,height});
   assert.equal(await page.locator('#mega-links [data-view]').count(),3);
   assert.equal(await page.locator('#mega-links').isVisible(),false);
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
    if(width<=940)await page.locator('#navigation-toggle').tap();
    if(megaViews.includes(view)){
     await page.locator('#mega-toggle').tap();
     assert.equal(await page.locator(`button[data-view="${view}"]`).evaluate(el=>{const rect=el.getBoundingClientRect();return el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));}),true,'dropdown renders above content without clipping');
    }
    if(width<=940)await page.locator(`button[data-view="${view}"]`).tap();
    else await page.locator(`button[data-view="${view}"]`).click();
    await page.waitForFunction(()=>document.getElementById('view').children.length>0);
    assert.equal(await page.locator('#title').textContent(),await page.locator(`button[data-view="${view}"]`).getAttribute('aria-label'));
    assert.equal(await page.locator('#mega-toggle').getAttribute('aria-expanded'),'false');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${view} fits ${width}px`);
    if(width<=650&&['legendary','catch'].includes(view))assert.ok(await page.locator('.table-wrap').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth)),`${view} has no hidden columns at ${width}px`);
    if(width<=940){
     assert.equal(await page.locator('#navigation-toggle').getAttribute('aria-expanded'),'false');
     assert.equal(await page.locator('#navigation-toggle').evaluate(el=>el===document.activeElement),true,'focus returns to visible menu button');
     assert.equal(await page.locator('#main-content').evaluate(el=>el.inert),false);
    }
   }
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('#navigation-toggle').tap();
  await page.locator('#mega-toggle').tap();
  await page.screenshot({path:path.join(root,'test-results','firefox-android-mega-menu.png')});
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#mega-toggle').getAttribute('aria-expanded'),'false');
  assert.equal(await page.locator('#navigation-toggle').evaluate(el=>el===document.activeElement),true);
  await page.locator('#navigation-toggle').tap();
  assert.equal(await page.locator('#main-content').evaluate(el=>el.inert),true);
  await page.locator('#navigation-close').focus();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.locator('#open-game').evaluate(el=>el===document.activeElement),true,'focus wraps inside drawer');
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
  await page.locator('#mega-toggle').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('[data-view="raid"]').evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#title').textContent(),'Mega Raid');
  assert.equal(await page.locator('#mega-toggle').getAttribute('aria-expanded'),'false');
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
  await selectView('community');
  await page.locator('.community-stage').first().tap();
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
  assert.equal(await page.locator('#community-dialog .community-version').textContent(),'Phiên bản: v0.6.247');
  await page.locator('#community-dialog').evaluate(el=>el.close());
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
  for(const width of [320,360,390]){
   await page.setViewportSize({width,height:640});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`popup fits ${width}px`);
  }
  await page.locator('#dashboard').click();
  assert.match(await page.evaluate(()=>testOpened.at(-1)),/^moz-extension:\/\/test\/dashboard.html#/);
  await page.screenshot({path:path.join(root,'test-results','firefox-android-popup.png')});
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});
