// Prepare readable source inputs and reproducible build instructions for AMO reviewers.
const fs=require('node:fs'),path=require('node:path');
const {manifestFor,runtimeFiles}=require('./build-extension.cjs');
async function main(){
 const root=path.resolve(__dirname,'..'),manifest=manifestFor('firefox');
 const stagingRoot=path.join(root,'dist','.staging');
 fs.mkdirSync(stagingRoot,{recursive:true});
 const staging=fs.mkdtempSync(path.join(stagingRoot,'pcm-review-source-'));
 try{
  const files=[...runtimeFiles(manifest).map(file=>path.join('extension',file)),
   'extension/manifest.json','package.json','package-lock.json','tools/build-extension.cjs','tools/package-source.cjs'];
  for(const file of files){
   const destination=path.join(staging,file);fs.mkdirSync(path.dirname(destination),{recursive:true});
   fs.copyFileSync(path.join(root,file),destination);
  }
  fs.writeFileSync(path.join(staging,'README.md'),`# Poke catch master ${manifest.version} — reviewer source

Build environment: Node.js ${process.version} on Windows. The build script supports Linux, macOS and Windows with Node.js >=22.15.0 and npm.

From this directory, run:

    npm ci
    npm run build:firefox
    npm run lint:firefox

The unpacked extension is in dist/firefox/. The package is in releases/firefox/.
JavaScript, HTML, CSS and images are copied byte-for-byte from the included source inputs.
There is no bundling, transpilation, minification or obfuscation. The build script selects reachable assets and generates the Firefox manifest from the Chrome manifest template in extension/.
Reference data snapshots are included. Do not regenerate them from live websites. Building requires no access to the game or Supabase after npm dependencies are installed.

The extension reads a local game-save summary on its declared PokeCatch origins. Public game bundles are fetched as text and parsed without executing their code. Raw game saves and game account credentials are not uploaded. Community contributions use a separate Supabase anonymous session; only user-requested community content/actions are sent. Supabase configuration contains a public key.
`);
  const webExt=(await import('web-ext')).default;
  const filename=`poke-catch-master-${manifest.version}-firefox-source.zip`;
  // The reviewer ZIP keeps the manifest and locales under extension/. Its archive name is fixed.
  await webExt.cmd.build({sourceDir:staging,artifactsDir:path.join(root,'releases','firefox'),filename,overwriteDest:true},
   {shouldExitProgram:false,manifestData:{...manifest,default_locale:undefined}});
  console.log('Reviewer source: '+path.join(root,'releases','firefox',filename));
 }finally{
  fs.rmSync(staging,{recursive:true,force:true});
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
