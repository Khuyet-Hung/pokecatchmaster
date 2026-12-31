const assert=require('node:assert/strict');
const G=require('../extension/game-model.js');
const hour=G.HOUR;
const at=Date.parse('2026-12-14T05:00:00Z');
const observed=[
 [0,'slowbronite'],[0,'gyaradosite'],[1,'altarianite'],[1,'glalitite'],[4,'abomasite'],
 [7,'slowbronite'],[7,'gyaradosite'],[8,'absolite'],[8,'sharpedonite'],[12,'sharpedonite'],[12,'abomasite'],
 [16,'manectite'],[16,'glalitite'],[18,'glalitite'],[20,'pidgeotite'],[20,'sharpedonite'],[21,'gyaradosite'],[22,'glalitite'],[23,'abomasite']
];
// Factual historical test vector: local UTC+7 schedule observed 14/12/2026.
const generated=G.makeRaidEvents(null,at,24).filter(e=>e.start<at+24*hour).map(e=>[(e.start-at)/hour,e.key]);
assert.deepEqual(generated,observed);
// The 29/12 Icicle Badge capture showed about 63 minutes remaining at 16:57 (UTC+7).
const icicleStart=Date.parse('2026-12-29T09:00:00Z');
const icicleCapture=icicleStart+57*60000+1000;
const boostedPlayer=G.parsePlayer(JSON.stringify({adv:{},mons:[],team:[],dex:{},
 buffs:{roam:{at:icicleCapture-60000,until:icicleStart+hour,was:[icicleStart-2*hour,icicleStart-hour]}}}));
const abomasnow=(now,player)=>G.makeRaidEvents(null,now,1,player).find(raid=>raid.key==='abomasite'&&raid.start<=now);
assert.equal(abomasnow(icicleCapture).end,icicleStart+hour);
assert.equal(abomasnow(icicleCapture,boostedPlayer).end-icicleCapture,62*60000+59000);
assert.equal(abomasnow(icicleStart+hour,boostedPlayer).start,icicleStart);
assert.equal(abomasnow(icicleStart+2*hour,boostedPlayer),undefined,'Rowap carries the base raid for only one slot');
assert.equal(abomasnow(icicleCapture,{raidBoosts:[[icicleStart+hour,icicleStart+2*hour]]}).end,icicleStart+hour,'a buff starting at the boundary does not overlap the previous hour');
assert.equal(abomasnow(icicleCapture,{raidBoosts:[boostedPlayer.raidBoosts[1]]}).end,icicleStart+hour);
const icicleChapter={index:55,region:'sinnoh',routes:[{name:'Route 216'}]};
const icicleModel={raidKalos:{available:true,final:100},chapters:Object.assign([],{55:icicleChapter}),
 raidOverrides:{abomasite:{chapter:56,routeIndex:0,weather:'blizzard'}}};
const activeIcicle=(model,player)=>G.makeRaidEvents(model,icicleCapture,1,player).find(raid=>raid.key==='abomasite'&&raid.start<=icicleCapture);
assert.ok(activeIcicle(icicleModel,{unlocked:100,kalosLeagueDone:true}),'the champion badge unlocks raid cards before the next chapter');
assert.equal(activeIcicle(icicleModel,{unlocked:100,kalosLeagueDone:false}),undefined);
assert.equal(activeIcicle(icicleModel,{unlocked:54}),undefined);
assert.equal(activeIcicle(icicleModel,{roam:[{chapter:55,until:icicleCapture+1}]}),undefined,'the roamer owns the chapter card');
icicleChapter.weather='snow';
assert.equal(activeIcicle(icicleModel),undefined,'chapter weather wins over raid weather');
icicleChapter.routes[0].weather='blizzard';
assert.ok(activeIcicle(icicleModel),'fixed route weather wins over chapter weather');
const lucario=G.makeRaidEvents(null,icicleCapture,168).find(raid=>raid.key==='lucarionite');
assert.ok(lucario);
assert.equal(G.makeRaidEvents(null,lucario.start,1,{stones:{lucarionite:{usedShiny:true}}}).some(raid=>raid.key==='lucarionite'),false);
const historicalLegend={day:'2026-12-14',bosses:{'2026-12-15':73821}};
assert.equal(G.legendWeeks(at,1,historicalLegend)[0].name,'Primal Kyogre');
const nextLegend={day:'2026-12-20',bosses:{'2026-12-22':73801}};
const beforeLegend=Date.parse('2026-12-20T17:07:00Z');
const [upcoming,following]=G.legendWeeks(beforeLegend,2,nextLegend);
assert.equal(upcoming.name,'Mega Latias');
assert.equal(upcoming.start,Date.parse('2026-12-21T23:00:00Z'));
assert.equal(upcoming.end,Date.parse('2026-12-22T23:00:00Z'));
assert.equal(following.megaId,undefined);
assert.equal(G.legendWeeks(Date.parse('2026-12-20T23:00:00Z'),1,nextLegend)[0].megaId,undefined,'a stale DayFile does not supply a boss');
assert.equal(G.legendWeeks(at,1)[0].start,Date.parse('2026-12-14T23:00:00Z'));
const summer=G.legendWeeks(Date.parse('2027-03-29T20:00:00Z'),1)[0];
assert.equal(summer.start,Date.parse('2027-03-29T22:00:00Z'));
const patchDay=Date.parse('2026-12-31T14:00:00Z');
const [newYear]=G.legendWeeks(patchDay,1,{day:'2026-12-31',bosses:{'2027-01-05':71502}});
assert.deepEqual(newYear.bosses.map(({megaId})=>megaId),[71502,71501]);
const [hoennRaid]=G.legendWeeks(patchDay,1,{day:'2026-12-31',bosses:{'2027-01-05':73831}});
assert.deepEqual(hoennRaid.bosses.map(({megaId})=>megaId),[73831,73821,73841]);
assert.equal(G.allowedAsset('https://pokecatch-online.app/bundle/app.abc1234567.js','app'),true);
assert.equal(G.allowedAsset('https://pokecatch-online.app.evil.invalid/bundle/app.abc1234567.js','app'),false);
assert.equal(G.allowedAsset('https://pokecatch-online.app/bundle/app.abc1234567.js?token=abc','app'),false);
assert.equal(G.findBootAssets('const x="app.abcdef1234.js", y="lang-en.0123456789.js"').lang,'https://pokecatch-online.app/bundle/lang-en.0123456789.js');
assert.equal(G.literal('globalThis.bad()'),undefined);
assert.deepEqual(JSON.parse(JSON.stringify(G.literal('{n:!0,rate:.075,ms:60*60*1e3,str:"x",a:[1,"ok",unknownCall()]}'))),{n:true,rate:.075,ms:3600000,str:'x',a:[1,'ok',null]});
const chapters=Array.from({length:13},(_,i)=>'{name:"Chapter '+i+'",reg:"kanto",steps:[{kind:"route",name:"Route Test",bg:"field",climate:"field"},{kind:"trainer",team:unresolvedHelper()}]}').join(',');
const app='game.CHANGELOG=[{date:"2026-12-15",title:"🐛 v0.6.249 · Correctifs",md:`notes`}];const test={MEGA_CHAPTER:{EVENT:.075,GEM:.03,SHINY:.1}, WEATHER:{SLOT_MS:36e5,CHANCE:.5,CLIMATES:{field:{rain:2,sun:1}},REGION_OFF:{kanto:["sun"]},REGION_WEIGHTS:{},TRANSLATE:{},TYPES:{rain:{daylight:!1},sun:{daylight:!0}}},CHAPTERS:['+chapters+'],RAIDS:[{key:"pidgeotite",mega:70181,weather:"gale",gem:.03}]};let marker="mraid:";';
const lang='window.I18N_DATA["en"]={pokemon:{1:["Bulbasaur"],70181:["Mega Pidgeot"]}};window.I18N["en"]={"Route Test":"Route Example"};';
const model=G.parsePublicBundle(app,lang,'https://pokecatch-online.app/bundle/app.abcdef1234.js');
assert.equal(model.gameVersion,'v0.6.249');
assert.equal(model.build,'abcdef1234');
assert.equal(G.parseGameVersion("x.CHANGELOG = [{title: 'v0.6.250', md: 'v9.9.9'}]"),'v0.6.250');
assert.equal(G.parseGameVersion('const unrelated="v9.9.9"; CHANGELOG=[{title:"No version",md:"v1.2.3"}]'),'');
assert.equal(G.parseGameVersion('CHANGELOG=[{title:dangerousCall()},{title:"v1.2.3"}]'),'');
assert.equal(G.parseGameVersion('const version="v0.6.249"'),'');
assert.equal(G.formatGameVersion('ef06dd7a47'),'');
assert.equal(G.isGameBuild('ef06dd7a47'),true);
assert.equal(G.isGameBuild('../bundle/app.ef06dd7a47.js'),false);
assert.equal(G.formatGameVersion('unknownhash'),'');
assert.equal(G.formatGameVersion('0.6.249'),'v0.6.249');
assert.equal(model.diagnostics.raidConfig,true);assert.equal(model.raidConfig.window,.075);assert.equal(model.diagnostics.hashMarker,true);assert.equal(model.diagnostics.raidDefinitions,1);
assert.equal(model.diagnostics.chapters,13);assert.equal(model.diagnostics.weather,true);assert.equal(model.names['1'],'Bulbasaur');assert.equal(model.chapters[0].routes[0].name,'Route Example');
const chapterRaidSource=app.replace('EVENT:.075','EVENT:0')+
 ';const raidList=[{key:"slowbronite",mega:70801,reg:"kanto",chapter:"Chapter 4",at:["Route Test"],when:"rain"},{key:"abomasite",mega:74601,reg:"kanto",chapter:"Chapter 4",at:["Route Test"],when:"blizzard"}];';
const chapterRaidModel=G.parsePublicBundle(chapterRaidSource,lang,'https://pokecatch-online.app/bundle/app.abcdef1234.js');
assert.deepEqual(chapterRaidModel.raidOverrides.slowbronite,{megaId:70801,weather:'rain',chapter:5,routeIndex:0});
chapterRaidModel.weather.climates.field={rain:1};
const naturalRaids=G.makeRaidEvents(chapterRaidModel,at,24);
assert.ok(naturalRaids.length>0);
assert.ok(naturalRaids.every(raid=>raid.key==='slowbronite'));
const rainWindows=G.makeRaidEvents(chapterRaidModel,at,168);
const beforeGap=rainWindows.find((raid,i)=>rainWindows[i+1]?.start===raid.end+hour);
assert.ok(beforeGap,'fixture includes a one-hour gap between natural rain raids');
const rowapForecast=G.makeRaidEvents(chapterRaidModel,beforeGap.end-hour,5,
 {raidBoosts:[[beforeGap.end-hour,beforeGap.end+3*hour]]});
assert.equal(rowapForecast.find(raid=>raid.key==='slowbronite').end,beforeGap.end+hour);
assert.ok(rowapForecast.every(raid=>raid.key!=='slowbronite'||raid.end<=beforeGap.end+hour||raid.start>=beforeGap.end+2*hour),
 'the natural raid slot after a Rowap extension must stay closed');
const sceneFixture=';game.SCENES=(()=>{const a={1:{src:"assets/bg/scenes/field.webp"}};a["sinnoh-route-216"]={src:"assets/bg/scenes/snow.webp"};const c=["summit"],d=["cave"];for(const[x,y]of[[c,!1],[d,!0]])for(const z of x)a["hoenn-"+z]={src:`assets/bg/scenes/hoenn-${z}-710x400.webp`,indoor:y};const b={"Route Test":1};return{catalog:a,places:b}})();';
const artModel=G.parsePublicBundle(app.replace('{kind:"trainer",team:unresolvedHelper()}', '{kind:"gym",leader:"Brock",sprite:"brock",badge:"Boulder"}')+sceneFixture,lang,'https://pokecatch-online.app/bundle/app.abcdef1234.js');
assert.deepEqual(G.mapArtFor(artModel,{chapter:1,place:'Route Example'}),{scene:'assets/bg/scenes/field.webp',gym:{sprite:'brock',name:'Brock'},portrait:{sprite:'brock',name:'Brock',gym:true},chapterName:'Chapter 0'});
assert.equal(G.mapArtFor(artModel,{region:'Sinnoh',place:'Route 216'}).scene,'assets/bg/scenes/snow.webp');
assert.equal(G.mapArtFor(artModel,{scene:'hoenn-summit'}).scene,'assets/bg/scenes/hoenn-summit-710x400.webp');
assert.equal(G.mapArtFor(artModel,{place:'Unknown location'}).scene,null);
const ch=model.chapters[0],route=ch.routes[0];let truth=false;
for(let slot=100;slot<300;slot++){const out=G.forecastWeather(model,ch,route,slot*hour);assert.equal(out.known,true);assert.ok(out.value===null||out.value==='rain');if(out.value==='rain')truth=true;}
assert.ok(truth,'Weather fixture should contain rain windows');
const fixedWeatherModel={weather:model.weather,chapters:[{index:0,region:'kanto',routes:[{name:'Route Fixed',weather:'rain'}]},{index:1,region:'kanto',routes:[{name:'Route Fixed',weather:'clear'}]}]};
const rainyLocation={chapter:1,place:'Route Fixed',condition:'rain'};
const matchedWeather=G.checkCondition(fixedWeatherModel,rainyLocation,at,null);
assert.equal(matchedWeather.available,true);assert.equal(matchedWeather.currentWeather,'Rain');
const mismatchedWeather=G.checkCondition(fixedWeatherModel,{...rainyLocation,chapter:2},at,null);
assert.equal(mismatchedWeather.available,false);assert.equal(mismatchedWeather.known,true);assert.equal(mismatchedWeather.currentWeather,'Clear');
assert.equal(G.checkCondition(fixedWeatherModel,{...rainyLocation,chapter:3},at,null).known,false);
const beforeDay=new Date(2026,11,14,7,30).getTime(),beforeNight=new Date(2026,11,14,12,15).getTime();
assert.equal(G.nextConditionTime(null,{condition:'day'},beforeDay,null),new Date(2026,11,14,8).getTime());
assert.equal(G.nextConditionTime(null,{condition:'night'},beforeNight,null),new Date(2026,11,14,20).getTime());
assert.equal(G.nextConditionTime(null,{condition:'day'},new Date(2026,11,14,23).getTime(),null),new Date(2026,11,15,8).getTime());
assert.equal(G.nextConditionTime(null,{condition:'day'},beforeNight,null),null);
const weatherCycle={weather:model.weather,chapters:[{index:0,region:'kanto',routes:[{name:'Route Cycle',climate:'field'}],weather:['clear','rain']}]};
assert.equal(G.nextConditionTime(weatherCycle,{chapter:1,place:'Route Cycle',condition:'rain'},100*hour+15*60000,null),101*hour);
assert.equal(G.activeConditionEnd(weatherCycle,{chapter:1,place:'Route Cycle',condition:'rain'},101*hour,null),102*hour);
const midday=new Date(2026,11,14,12).getTime(),nightStart=new Date(2026,11,14,20).getTime();
const farmPlayer={ok:true,unlocked:101,mons:[{id:94,team:1}],stoneSpots:{gengarite:{waiting:false,battlesLeft:0}}};
const loc=(place,condition='day',chapter=1)=>({chapter,region:'Kanto',place,condition});
const target=(key,locations,extra={})=>({key,locations,kind:'wild',...extra});
const candidates=[
 target('normalOwned',[loc('Forest'),loc('Forest')]),
 target('shinyOwned',[loc('Forest','any')]),
 target('completed',[loc('Forest')]),
 target('neighbor',[loc('Another route')]),
 target('otherChapter',[loc('Forest','day',2)]),
 target('offHours',[loc('Forest','night')]),
 target('unknownWeather',[loc('Forest','rain')]),
 target('gengarite',[loc('Forest','any')],{kind:'spot',baseId:94}),
 target('unknownOwnership',[loc('Forest')]),
 target('oneColorKnown',[loc('Forest')]),
];
farmPlayer.stones=Object.fromEntries(candidates.map(({key})=>[key,{
 normalKnown:key!=='unknownOwnership'&&key!=='oneColorKnown',
 shinyKnown:key!=='unknownOwnership',
 normal:key==='normalOwned'||key==='completed',
 shiny:key==='shinyOwned'||key==='completed'
}]));
const shortlist=G.farmRecommendations(null,farmPlayer,midday,candidates);
assert.equal(shortlist.length,3);
assert.equal(shortlist[0].loc.place,'Forest');
assert.equal(shortlist[0].until,nightStart);
assert.deepEqual([...shortlist[0].targets].map(([key,value])=>[key,value.missing]),[
 ['normalOwned',['Shiny']],['shinyOwned',['Normal']],['gengarite',['Normal','Shiny']],['oneColorKnown',['Shiny']],
]);
assert.equal(shortlist[2].loc.chapter,2);
assert.equal(G.farmRecommendations(null,{...farmPlayer,unlocked:98},midday,candidates).length,0);
assert.equal(G.farmRecommendations(null,{...farmPlayer,stoneSpots:{gengarite:{battlesLeft:3}}},midday,candidates)[0].targets.has('gengarite'),false);
assert.equal(G.farmRecommendations(null,{...farmPlayer,mons:[]},midday,candidates)[0].targets.has('gengarite'),false);
const uncertainSpot=target('unknownOwnership',[loc('Forest','any')],{kind:'spot',baseId:94});
assert.equal(G.farmRecommendations(null,farmPlayer,midday,[uncertainSpot,...candidates])[0].targets.has('gengarite'),false);
const safariPlayer={ok:true,unlocked:101,kalosLeagueDone:true,stones:{
 tyranitarite:{normalKnown:true,shinyKnown:true},
 mawilite:{normal:true,shinyKnown:true}
}};
const safariMaps=(player,now)=>G.farmRecommendations(null,player,now);
const safari=safariMaps(safariPlayer,nightStart)[0];
assert.equal(safari.loc.place,'Friend Safari');
assert.equal(safari.until,new Date(2026,11,15,8).getTime());
assert.deepEqual([...safari.targets].map(([key,{missing}])=>[key,missing]),[
 ['tyranitarite',['Normal','Shiny']],['mawilite',['Shiny']]
]);
assert.ok(!safariMaps(safariPlayer,midday).some(map=>map.loc.place==='Friend Safari'));
assert.ok(!safariMaps({...safariPlayer,unlocked:100},nightStart).some(map=>map.loc.place==='Friend Safari'));
assert.equal(G.nextConditionTime(fixedWeatherModel,{...rainyLocation,chapter:2},at,null),null);
assert.equal(G.nextConditionTime(fixedWeatherModel,{...rainyLocation,chapter:3},at,null),null);
const daylightModel={weather:{...model.weather,slotMs:G.DAY,regionOff:{},climates:{field:{sun:1}},types:{sun:{daylight:true}}},chapters:[{index:0,region:'kanto',routes:[{name:'Route Daylight',climate:'field'}]}]};
let sunnyMorning;
for(let day=14;day<45;day++){const t=new Date(2026,11,day,8).getTime();if(G.forecastWeather(daylightModel,daylightModel.chapters[0],daylightModel.chapters[0].routes[0],t).value==='sun'){sunnyMorning=t;break;}}
assert.ok(sunnyMorning);const beforeSun=new Date(sunnyMorning);beforeSun.setHours(2);
assert.equal(G.nextConditionTime(daylightModel,{chapter:1,place:'Route Daylight',condition:'sun'},+beforeSun,null),sunnyMorning);
const roamingModel={weather:{...model.weather,climates:{field:{rain:1}}},chapters:[{index:0,region:'kanto',routes:[{name:'Route Roamer',climate:'field'}]}],roamingWeather:{243:'sun'}};
let roamerNow;
for(let day=14;day<45;day++){const t=new Date(2026,11,day,12,5).getTime();if(G.forecastWeather(roamingModel,roamingModel.chapters[0],roamingModel.chapters[0].routes[0],t).value==='rain'){roamerNow=t;break;}}
assert.ok(roamerNow);const roamerUntil=roamerNow+17*60000;
assert.equal(G.nextConditionTime(roamingModel,{chapter:1,place:'Route Roamer',condition:'rain'},roamerNow,{roam:[{chapter:0,id:243,until:roamerUntil}]}),roamerUntil);
const mock=JSON.stringify({adv:{chapter:2,unlocked:90},team:['my-team-id'],mons:[{id:1,level:10,rank:1,shiny:false,uid:'my-team-id'},{id:70181,level:100,rank:5,shiny:true,uid:'hidden-uid'}],dex:{1:{caught:3},70181:{caught:1}},items:{pidgeotite:1,'shiny-slowbronite':1},pension:{mons:[{mon:{id:1,shiny:true,level:12}}]},auth:{token:'DO_NOT_COPY'},email:'DO_NOT_COPY',roam:{at:{243:{ch:2,until:at+hour}}}});
const player=G.parsePlayer(mock);assert.equal(player.ok,true);assert.equal(player.mons.length,2);assert.equal(player.dexCount,2);assert.equal(player.mons.find(x=>x.id===1).shiny,1);assert.equal(player.mons.find(x=>x.id===1).team,1);
const postLeague=JSON.parse(mock);postLeague.adv.unlocked=100;postLeague.adv.badges=['Maître Kalos'];postLeague.stats={battles:24};postLeague.mega={wait:{banettite:0},qb:{gengarite:20}};
const farmSave=G.parsePlayer(JSON.stringify(postLeague));
const ordinaryBag={...postLeague,items:{potion:4},bag:{}};
delete ordinaryBag.mega;
const ordinaryPlayer=G.parsePlayer(JSON.stringify(ordinaryBag));
assert.deepEqual(G.stoneOwnership(ordinaryPlayer,G.R.loop[0]),{normal:false,shiny:false});
assert.ok(G.farmRecommendations(null,ordinaryPlayer,new Date(2026,11,14,23,16).getTime()).length);
assert.deepEqual(G.stoneOwnership(farmSave,G.R.loop[0]),{normal:false,shiny:false});
assert.ok(G.farmRecommendations(null,farmSave,new Date(2026,11,14,23,16).getTime()).length);
assert.equal(G.kalosFarmUnlocked(farmSave),true);
assert.deepEqual(farmSave.stoneSpots.gengarite,{waiting:false,battlesLeft:11});
assert.equal(farmSave.stoneSpots.banettite.waiting,true);
const evidence=G.stoneEvidence(player,G.R.raid[0]);assert.equal(evidence.normal,true);assert.equal(evidence.shiny,true);assert.equal(evidence.stoneNormal,true);assert.equal(evidence.formShiny,true);
assert.equal(new Set(G.R.stones.map(x=>x.key)).size,42);
const inventory=JSON.parse(mock);
inventory.mega={g:{alakazite:[0,1]},s:{alakazite:[1,0]}};
const alakaziteRecord=G.R.stones.find(x=>x.key==='alakazite');
const venusaurite=G.R.stones.find(x=>x.key==='venusaurite');
const synced=G.parsePlayer(JSON.stringify(inventory));
const alakazite=G.stoneEvidence(synced,alakaziteRecord);
assert.deepEqual(G.stoneOwnership(synced,alakaziteRecord),{normal:true,shiny:true});
assert.deepEqual(G.stoneOwnership(synced,venusaurite),{normal:false,shiny:false});
assert.deepEqual(G.stoneOwnership(player,venusaurite),{normal:null,shiny:null});
assert.deepEqual(G.stoneOwnership(player,G.R.raid[0]),{normal:true,shiny:true});
inventory.mega={g:{venusaurite:[0]},s:{}};
assert.deepEqual(G.stoneOwnership(G.parsePlayer(JSON.stringify(inventory)),venusaurite),{normal:null,shiny:false});
assert.equal(alakazite.normal,true);
assert.equal(alakazite.usedNormal,true);
assert.equal(alakazite.stoneNormal,false);
assert.equal(alakazite.stoneShiny,true);
assert.equal(player.stones.slowbronite.shiny,true);assert.equal(JSON.stringify(player).includes('DO_NOT_COPY'),false);assert.equal(JSON.stringify(player).includes('hidden-uid'),false);assert.equal(JSON.stringify(player).includes('my-team-id'),false);
assert.equal(G.parsePlayer('{"auth":{"token":"x"}}').ok,false);
assert.equal(G.parsePlayer('not JSON').ok,false);
assert.equal(G.nameOf(70181,model),'Mega Pidgeot');
assert.equal(G.nameOf(123456,model),'#123456');
console.log('PASS — 19 observed Raid slots, UTC rollover, Paris Legendary/DST, safe literal parser, direct bundle fixture, weather, save minimization, URL boundary');
module.exports={model,player};
