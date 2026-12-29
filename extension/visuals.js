// Remote references to public game assets. No game artwork is included in the package.
// Paths follow actual image URLs observed in the game's rendered interface.
// Unknown IDs and missing files gracefully fall back to text.
(function(root){
'use strict';
const origin='https://pokecatch-online.app/assets/';
const icons=Object.freeze({
 mega:'ui/mega-symbol.png',grass:'ui/tallgrass-icon.png',coin:'ui/coin-case.png',points:'items/point-card.png',event:'items/event-shard.png',
 money:'ui/coin-spin-frames.png',battleXp:'ui/vs-seeker.png',expCandy:'items/exp-candy-big.png',berry:'ui/berry-leppa.png',
 'berry-oran':'ui/berry-oran.png','berry-pecha':'ui/berry-pecha.png','berry-sitrus':'ui/berry-sitrus.png',
 'cheri-berry':'items/cheri-berry.png','golden-razz-berry':'items/golden-razz-berry.png','bluk-berry':'items/bluk-berry.png',
 'nanab-berry':'items/nanab-berry.png','enigma-berry':'items/enigma-berry.png','pinap-berry':'items/pinap-berry.png',
 'lansat-berry':'items/lansat-berry.png','starf-berry':'items/starf-berry.png','rowap-berry':'items/rowap-berry.png',
 'belue-berry':'items/belue-berry.png','pomeg-berry':'items/pomeg-berry.png'
});
function sprite(id,shiny=false){
 const v=typeof id==='number'?String(id):typeof id==='string'?id:'';
 if(!/^[1-9][0-9]{0,7}$/.test(v))return null;
 return origin+'pokemon/'+(shiny===true?'shiny/':'')+v+'.png';
}
function icon(name){return Object.prototype.hasOwnProperty.call(icons,name)?origin+icons[name]:null;}
const weatherMap=Object.freeze({
 clear:['🌤️','clear'],sun:['☀️','sun'],sunny:['☀️','sun'],gale:['💨','wind'],breeze:['🍃','wind'],rain:['🌧️','rain'],storm:['⛈️','storm'],thunderstorm:['⛈️','storm'],snow:['🌨️','snow'],blizzard:['❄️','snow'],fog:['🌫️','fog'],night:['🌙','night'],'ban đêm':['🌙','night'],day:['☀️','sun'],'ban ngày':['☀️','sun'],any:['🕒','neutral'],'mọi giờ':['🕒','neutral']
});
function weather(value){const v=typeof value==='string'?value.trim().toLowerCase():'';return Object.prototype.hasOwnProperty.call(weatherMap,v)?weatherMap[v]:['·','neutral'];}
// Center the visible pixels and limit Pokémon zoom relative to object-fit: contain.
function spriteFit(pixels,width,height,{pokemon=true}={}){
 let left=width,top=height,right=-1,bottom=-1;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(pixels[(y*width+x)*4+3]>8){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 if(right<left)return null;
 const visibleSize=Math.max(right-left+1,bottom-top+1);
 const scale=pokemon?Math.min(76/visibleSize,125/Math.max(width,height)):86/visibleSize;
 return {width:width*scale+'%',height:height*scale+'%',left:50-(left+(right-left+1)/2)*scale+'%',top:50-(top+(bottom-top+1)/2)*scale+'%'};
}
const caves=new Set([
 'flooded','volcanic','crystal','dark','ancient','galleries',
 'lush','industrial','frozen','ossuary','hideout','meteor'
]);
function caveArt(key){return caves.has(key)?origin+'bg/underground/'+key+'.png':null;}
const api={sprite,icon,weather,spriteFit,caveArt};
root.MegaVisual=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
