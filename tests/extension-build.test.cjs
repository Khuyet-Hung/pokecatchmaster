const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {manifestFor,runtimeFiles,build}=require('../tools/build-extension.cjs');
test('browser builds share content scripts, permissions and version; Firefox dependencies exist in order',()=>{
 const chrome=manifestFor('chrome'),firefox=manifestFor('firefox');
 for(const key of ['version','permissions','host_permissions','content_scripts','action'])assert.deepEqual(firefox[key],chrome[key]);
 assert.equal(chrome.background.service_worker,'background.js');
 assert.equal(firefox.background.service_worker,undefined);
 assert.equal(firefox.background.scripts.at(-1),'background.js');
 assert.ok(firefox.background.scripts.indexOf('community.js')<firefox.background.scripts.indexOf('community-worker.js'));
 for(const file of firefox.background.scripts)assert.ok(fs.existsSync(path.join(__dirname,'..','extension',file)),file);
 assert.equal(firefox.browser_specific_settings.gecko_android.strict_min_version,'142.0');
 assert.throws(()=>manifestFor('../invalid'),/Unknown target/);
});

test('runtime dependency list excludes tooling snapshots and unused icons',()=>{
 const chrome=runtimeFiles(manifestFor('chrome')),firefox=runtimeFiles(manifestFor('firefox'));
 assert.deepEqual(chrome,firefox,'both browsers use the same runtime source');
 for(const file of ['dashboard.html','popup.html','community.js','core.js','game-sync.js','styles.css','icons/poke-catch-master-128.png'])assert.ok(chrome.includes(file),file);
 for(const file of ['pixel.css','pcm-pixel.woff2','icons/menu.svg','icons/pattern.svg'])assert.ok(chrome.includes(file),file);
 for(const file of ['community-reference.js','icons/128.png','icons/48.png','tools/build-extension.cjs','tests/game-sync.test.cjs'])assert.ok(!chrome.includes(file),file);
});

function readArchive(file){
 const yauzl=require('yauzl');
 return new Promise((resolve,reject)=>yauzl.open(file,{lazyEntries:true},(error,zip)=>{
  if(error)return reject(error);
  const entries=new Map();
  zip.on('error',reject);zip.on('end',()=>resolve(entries));
  zip.on('entry',entry=>{
   if(entry.fileName.endsWith('/')){zip.readEntry();return;}
   zip.openReadStream(entry,(error,stream)=>{
    if(error)return reject(error);
    const chunks=[];stream.on('error',reject);stream.on('data',chunk=>chunks.push(chunk));
    stream.on('end',()=>{entries.set(entry.fileName,Buffer.concat(chunks));zip.readEntry();});
   });
  });
  zip.readEntry();
 }));
}

test('actual ZIP/XPI contain only reachable runtime files and their own browser manifest',async()=>{
 const root=path.resolve(__dirname,'..');
 for(const target of ['chrome','firefox']){
  const {output,archive}=await build(target),entries=await readArchive(archive);
  const manifest=manifestFor(target),files=runtimeFiles(manifest);
  assert.equal(path.dirname(archive),path.join(root,'releases',target));
  assert.deepEqual([...entries.keys()].sort(),[...files,'manifest.json'].sort());
  assert.deepEqual(JSON.parse(entries.get('manifest.json').toString()),manifest);
  assert.equal(manifest.default_locale,'vi');
  assert.equal(manifest.description,'__MSG_extension_description__');
  const parseLocale=language=>JSON.parse(entries.get('_locales/'+language+'/messages.json'));
  const vietnamese=parseLocale('vi'),english=parseLocale('en');
  assert.deepEqual(Object.keys(vietnamese),Object.keys(english));
  assert.equal(vietnamese.settings.message,'Cài đặt');
  assert.equal(english.settings.message,'Settings');
  for(const file of files){
   assert.ok(entries.get(file).equals(fs.readFileSync(path.join(root,'extension',file))),file+' retains shared source');
   assert.ok(fs.existsSync(path.join(output,file)),file);
  }
  assert.ok(!fs.existsSync(path.join(output,'community-reference.js')),'stale build files removed');
  assert.ok(!fs.existsSync(path.join(root,'dist',path.basename(archive))),'no stale archive beside unpacked builds');
 }
});
