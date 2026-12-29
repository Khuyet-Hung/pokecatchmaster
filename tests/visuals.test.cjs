const assert=require('node:assert/strict'),V=require('../extension/visuals.js');
const base='https://pokecatch-online.app/assets/';
assert.equal(V.sprite(73341),base+'pokemon/73341.png');
assert.equal(V.sprite(212,true),base+'pokemon/shiny/212.png');
assert.equal(V.sprite('72481'),base+'pokemon/72481.png');
for(const v of ['https://example.com/a.png','../items/point-card','12/13','12?x=1','12.svg','0','-1',NaN,Infinity,{},null])assert.equal(V.sprite(v),null);
assert.equal(V.icon('mega'),base+'ui/mega-symbol.png');
assert.equal(V.icon('grass'),base+'ui/tallgrass-icon.png');
assert.equal(V.icon('__proto__'),null);
assert.equal(V.icon('https://example.com'),null);
assert.equal(V.weather('Thunderstorm')[1],'storm');
assert.equal(V.weather('Rain')[1],'rain');
assert.equal(V.weather('Chưa xác định')[1],'neutral');
for(const key of ['flooded','volcanic','crystal','dark','ancient','galleries','lush','industrial','frozen','ossuary','hideout','meteor']){
 assert.equal(V.caveArt(key),base+'bg/underground/'+key+'.png');
}
for(const key of ['unknown','../cave','industrial?x=1','https://example.com/a.png',null])assert.equal(V.caveArt(key),null);
// Off-center artwork must stay inside the frame with equal padding on both sides.
const pixels=new Uint8ClampedArray(68*56*4);
for(let y=30;y<=52;y++)for(let x=21;x<=47;x++)pixels[(y*68+x)*4+3]=255;
const fit=V.spriteFit(pixels,68,56),scale=parseFloat(fit.width)/68;
assert.equal(fit.width,'125%');
assert.ok(Math.abs(parseFloat(fit.left)+(21+27/2)*scale-50)<1e-9);
assert.ok(Math.abs(parseFloat(fit.top)+(30+23/2)*scale-50)<1e-9);
assert.equal(V.spriteFit(new Uint8ClampedArray(16),2,2),null);
const opaquePixel=new Uint8ClampedArray([0,0,0,255]);
assert.deepEqual(V.spriteFit(opaquePixel,1,1),{width:'76%',height:'76%',left:'12%',top:'12%'});
assert.deepEqual(V.spriteFit(opaquePixel,1,1,{pokemon:false}),{width:'86%',height:'86%',left:'7%',top:'7%'});
console.log('PASS — sprite URLs, visible artwork fitting, transparent image fallback, weather mapping');
