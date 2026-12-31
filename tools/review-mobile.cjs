const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium,firefox}=require('playwright');
const {model,player}=require('../tests/game-model.test.cjs');
const root=path.resolve(__dirname,'..');
const extensionRoot=path.join(root,'extension');
const width=Number(process.argv.find(arg=>arg.startsWith('--width='))?.split('=')[1])||390;
const variant=process.argv.includes('--dark')?'dark':process.argv.includes('--empty')?'empty':'light';
const output=path.join(root,'test-results','mobile-review',width+'-'+variant);
fs.mkdirSync(output,{recursive:true});
const server=http.createServer((req,res)=>{
 const file=path.resolve(extensionRoot,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(extensionRoot+path.sep)){res.writeHead(403);res.end();return;}
 fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.woff2')?'font/woff2':file.endsWith('.png')?'image/png':'text/html');res.end(data);});
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const engine=process.argv.includes('--firefox')?firefox:chromium;
 const browser=await engine.launch({headless:true,...(engine===chromium?{channel:'chrome'}:{})});
 try{
  const page=await browser.newPage({viewport:{width,height:width>1000?900:844},hasTouch:true});
  await page.route('https://pokecatch-online.app/**',route=>route.abort());
  await page.addInitScript(({model,player,dark,empty})=>{
   globalThis.browser={storage:{local:{get:async()=>({megadesk_v2:{settings:{theme:dark?'dark':'light'}},...(!empty?{megadesk_game_model:model,megadesk_game_player:player,megadesk_game_status:{build:model.build,state:'ready'}}:{})}),set:async()=>{}},onChanged:{addListener(){}}},runtime:{sendMessage:async message=>({ok:true,data:message.action==='status'?{configured:true,apiVersion:2,project:'https://cnhaarufkfrlfkhidfib.supabase.co'}:[]})}};
  },{model,player,dark:variant==='dark',empty:variant==='empty'});
  await page.goto('http://127.0.0.1:'+server.address().port+'/dashboard.html');
  if(process.argv.includes('--menu')){
   if(width<=940)await page.locator('#navigation-toggle').tap();
   await page.locator('#mega-toggle').tap();
   await page.screenshot({path:path.join(output,'menu.png'),animations:'disabled'});
   await page.keyboard.press('Escape');
  }
  for(const view of ['raid','loop','legendary','guides','catch','community','pokemon','collection','settings']){
   await page.evaluate(view=>location.hash=view,view);
   await page.waitForFunction(view=>document.documentElement.dataset.view===view,view);
   await page.screenshot({path:path.join(output,view+'.png'),animations:'disabled'});
   console.log(view,JSON.stringify(await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,navHeight:document.querySelector('.sidebar').offsetHeight,smallControls:[...document.querySelectorAll('#view button,#view input,#view select')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&r.height<40}).length}))));
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});
