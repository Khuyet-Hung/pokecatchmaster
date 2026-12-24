const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const G=require('../extension/game-model.js');

test('Pokédex Loop in Chrome: filters, fresh ownership, stale data and compact screens',async()=>{
 const root=path.resolve(__dirname,'..','extension');
 const server=http.createServer((request,response)=>{
  const target=path.resolve(root,'.'+new URL(request.url,'http://localhost').pathname);
  if(!target.startsWith(root+path.sep)){response.writeHead(403);response.end();return;}
  fs.readFile(target,(error,body)=>{if(error){response.writeHead(404);response.end();return;}response.setHeader('Content-Type',target.endsWith('.js')?'text/javascript':target.endsWith('.css')?'text/css':'text/html');response.end(body);});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://pokecatch-online.app/**',route=>route.abort());
  await page.addInitScript(({version})=>{
   const model={build:'release-test',encounterVersion:version,weather:{slotMs:3600000},names:{1:'Bulbasaur',4:'Charmander',7:'Squirtle'},habitats:{field:{base:{1:20,4:20},rain:{7:10}}},chapters:[{index:0,region:'kanto',name:'Test map',routes:[{name:'Field',habitat:'field',bg:'prairie',wild:true,weather:'clear',areas:[]}]}]};
   globalThis.releasePlayer={ok:true,unlocked:0,mons:[{id:1,normal:1,shiny:0}]};
   globalThis.chrome={runtime:{sendMessage:async()=>({ok:true})},storage:{local:{get:async()=>({megadesk_v2:{settings:{theme:'dark'}},megadesk_game_model:model,megadesk_game_player:releasePlayer,megadesk_game_status:{build:model.build,state:'ready'}})},onChanged:{addListener(fn){globalThis.releaseStorageChanged=fn;}}}};
  },{version:G.ENCOUNTER_VERSION});
  await page.goto('http://127.0.0.1:'+server.address().port+'/dashboard.html#catch');
  await page.locator('.catch-card').waitFor();
  assert.equal(await page.locator('.catch-card').count(),1);
  await page.locator('.catch-card summary').click();
  assert.match(await page.locator('.catch-targets').textContent(),/Charmander/);
  assert.doesNotMatch(await page.locator('.catch-targets').textContent(),/Bulbasaur|Squirtle/);
  const filter=page.getByRole('combobox',{name:'Pokémon hiển thị'});
  await filter.selectOption('pending');
  assert.match(await page.locator('.catch-targets').textContent(),/Squirtle/);
  assert.doesNotMatch(await page.locator('.catch-targets').textContent(),/Charmander/);
  await page.getByRole('combobox',{name:'Pokémon hiển thị'}).selectOption('all');
  assert.equal(await page.locator('.catch-targets li').count(),2);
  for(const size of [{width:390,height:844},{width:320,height:568},{width:1024,height:480}]){
   await page.setViewportSize(size);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'page fits '+size.width+'px');
   assert.equal(await page.locator('.catch-card').evaluate(el=>el.scrollWidth>el.clientWidth),false,'card fits '+size.width+'px');
   if(size.width<600){
    assert.equal(await page.locator('.catch-table').evaluate(el=>el.scrollWidth>el.clientWidth),false,'comparison shows every column without horizontal scrolling');
    assert.equal(await page.locator('.catch-table tbody tr').first().locator('td').count(),4,'all comparison values remain available');
   }
  }
  await page.locator('h2').first().click();
  await page.evaluate(()=>{
   releasePlayer={...releasePlayer,mons:[...releasePlayer.mons,{id:4,normal:0,shiny:1}]};
   releaseStorageChanged({megadesk_game_player:{newValue:releasePlayer}},'local');
  });
  await page.locator('.catch-page .empty').waitFor();
  assert.match(await page.locator('.catch-page').textContent(),/Chưa có map phù hợp/);
  await page.evaluate(()=>{
   releasePlayer={...releasePlayer,mons:[{id:1,normal:1,shiny:0}]};
   releaseStorageChanged({megadesk_game_player:{newValue:releasePlayer}},'local');
  });
  await page.locator('.catch-card[open]').waitFor();
  assert.equal(await page.getByRole('combobox',{name:'Pokémon hiển thị'}).inputValue(),'all','filter survives synchronization');
  await page.evaluate(()=>releaseStorageChanged({megadesk_game_status:{newValue:{build:'new-game-build',state:'ready'}}},'local'));
  await page.getByText(/Cần đồng bộ bảng Pokémon/).waitFor();
  assert.equal(await page.locator('.catch-card').count(),0,'incompatible model is not reused');
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});
