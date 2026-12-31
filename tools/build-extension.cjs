// Package the same runtime files for each browser; only the generated manifest differs.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const extensionRoot=path.join(root,'extension');
const dependencies=['i18n.js','reference.js','game-model.js','core.js','supabase-config.js','community.js','community-worker.js'];
function manifestFor(target){
 const manifest=JSON.parse(fs.readFileSync(path.join(extensionRoot,'manifest.json'),'utf8'));
 if(target==='firefox'){
  manifest.background={scripts:[...dependencies,'background.js']};
  manifest.browser_specific_settings={
   gecko:{id:'poke-catch-master@pokecatchmaster',strict_min_version:'140.0',
    data_collection_permissions:{required:['authenticationInfo','personalCommunications']}},
   gecko_android:{strict_min_version:'142.0'}
  };
 }else if(target!=='chrome')throw Error('Unknown target: '+target);
 return manifest;
}
// Start from extension entrypoints and follow local HTML/CSS/worker dependencies.
// Tooling snapshots, old icons and unrelated source files never enter the package.
function runtimeFiles(manifest,sourceRoot=extensionRoot){
 const files=new Set(),pending=['dashboard.html',manifest.action.default_popup,
  ...(manifest.background.scripts||[manifest.background.service_worker]),
  ...manifest.content_scripts.flatMap(script=>[...(script.js||[]),...(script.css||[])]),
  ...Object.values(manifest.icons),...Object.values(manifest.action.default_icon)];
 if(manifest.default_locale){
  for(const locale of fs.readdirSync(path.join(sourceRoot,'_locales'),{withFileTypes:true})){
   if(locale.isDirectory())pending.push('_locales/'+locale.name+'/messages.json');
  }
 }
 const include=(value,from)=>{
  if(!value||/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value))return;
  const local=value.split(/[?#]/)[0];
  pending.push(local.startsWith('/')?local.slice(1):path.posix.join(path.posix.dirname(from),local));
 };
 while(pending.length){
  const file=path.posix.normalize(pending.pop()),absolute=path.resolve(sourceRoot,file);
  if(!absolute.startsWith(path.resolve(sourceRoot)+path.sep))throw Error('Runtime asset outside source: '+file);
  if(files.has(file))continue;
  if(!fs.statSync(absolute).isFile())throw Error('Runtime asset is not a file: '+file);
  files.add(file);
  if(!/\.(?:html|css|js)$/.test(file))continue;
  const text=fs.readFileSync(absolute,'utf8');
  if(file.endsWith('.html'))for(const match of text.matchAll(/<(?:script|link|use)\b[^>]*\b(?:src|href)=["']([^"']+)["']/gi))include(match[1],file);
  if(file.endsWith('.js'))for(const call of text.matchAll(/\bimportScripts\(([^)]*)\)/g))
   for(const match of call[1].matchAll(/["']([^"']+)["']/g))include(match[1],file);
  if(file.endsWith('.css'))for(const match of text.matchAll(/url\(\s*["']?([^"'\s)]+)["']?\s*\)/g))include(match[1],file);
 }
 return [...files].sort();
}
async function build(target){
 const manifest=manifestFor(target),files=runtimeFiles(manifest),output=path.join(root,'dist',target);
 if(path.dirname(output)!==path.join(root,'dist'))throw Error('Build output must stay inside dist.');
 fs.rmSync(output,{recursive:true,force:true});
 // Never copy the repository, tests, dependencies or database tooling into an extension.
 fs.mkdirSync(output,{recursive:true});
 for(const file of files){
  fs.mkdirSync(path.dirname(path.join(output,file)),{recursive:true});
  fs.copyFileSync(path.join(extensionRoot,file),path.join(output,file));
 }
 fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 const webExt=(await import('web-ext')).default;
 const filename=`poke-catch-master-${manifest.version}-${target}${target==='firefox'?'-unsigned.xpi':'.zip'}`;
 const artifactsDir=path.join(root,'releases',target);
 await webExt.cmd.build({sourceDir:output,artifactsDir,filename,overwriteDest:true},{shouldExitProgram:false});
 // Remove only this version's old generated archive from the previous shared location.
 fs.rmSync(path.join(root,'dist',filename),{force:true});
 console.log(`${target}: ${files.length+1} files → ${path.join('releases',target,filename)}`);
 return {output,archive:path.join(artifactsDir,filename)};
}
if(require.main===module){
 const targets=process.argv.slice(2);
 (async()=>{for(const target of targets.length?targets:['chrome','firefox'])await build(target);})()
  .catch(error=>{console.error(error);process.exitCode=1;});
}
module.exports={manifestFor,runtimeFiles,build};
