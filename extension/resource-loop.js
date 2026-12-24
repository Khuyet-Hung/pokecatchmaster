/* Reference benchmarks from the Auto-Replay Farming Guide (v0.6.2, 04653a29e3). */
(function(root){
'use strict';
const benchmarks=[
 // Region, chapter in English/French (null for the whole League), money, battle XP, candy XP, lap seconds.
 ['kalos',['After the League','Après la Ligue'],1150000,null,null,137],
 ['kalos',['Team Flare'],1110000,null,null],
 ['unova',['Legend Badge','Badge Mythe'],980000,null,null],
 ['unova',['Giant Chasm','Grotte Cyclopéenne'],740000,33000000,22000000,139],
 ['sinnoh',['Stark Mountain','Mont Abrupt'],870000,40000000,13000000,147],
 ['kanto',['Victory Road','Route Victoire'],910000,24000000,17000000],
 ['kanto',null,460000,73000000,0],
 ['johto',null,460000,71000000,0],
 ['unova',null,470000,66000000,0],
 ['kalos',null,790000,64000000,0],
 ['hoenn',null,450000,64000000,0],
 ['sinnoh',null,470000,63000000,0],
 ['sinnoh',['Galactic HQ','QG Galaxie'],930000,null,null],
 ['johto',['Mt. Silver','Mont Argenté'],910000,null,null],
 ['sinnoh',['Beacon Badge','Badge Phare'],870000,null,null],
 ['kalos',['Iceberg Badge','Badge Iceberg'],870000,null,null]
];

function benchmarkLoops(chapters,unlocked,goal){
 const rows=[];
 for(const [region,names,money,xp,candy,lap] of benchmarks){
  const matches=chapters.filter(ch=>ch.region===region&&(names?names.includes(ch.name):ch.league));
  if(!matches.length||matches.some(ch=>ch.index>unlocked))continue;
  rows.push({chapter:matches[0],league:!names,money,xp,candy,lap});
 }
 const metrics=['money','xp','candy'];
 const eligible=rows.filter(row=>goal==='mixed'?metrics.every(key=>row[key]!=null):row[goal]>0);
 const peaks=Object.fromEntries(metrics.map((key,index)=>[key,Math.max(...benchmarks.map(row=>row[index+2]||0))]));
 for(const row of eligible)row.score=goal==='mixed'?metrics.reduce((sum,key)=>sum+row[key]/peaks[key],0)/metrics.length:row[goal];
 return eligible.sort((a,b)=>b.score-a.score||a.chapter.index-b.chapter.index);
}

function berryLoops(chapters,table,unlocked,key,phase,tide){
 if(!table)return [];
 const rows=[];
 for(const chapter of chapters){
  if(chapter.index>unlocked||!chapter.berryRoutes?.length)continue;
  const drops=table.entries.filter(entry=>entry.badges<=chapter.priorBadges);
  const weight=drops.find(entry=>entry.key===key)?.weight;
  if(!weight)continue;
  const total=drops.reduce((sum,entry)=>sum+entry.weight,0);
  const routes=chapter.berryRoutes.filter(route=>(!route.tide||(tide!=null&&(route.tide==='low')===tide))&&
   (!(route.day||route.night)||(phase==='night')===route.night));
  if(routes.length)rows.push({chapter,routes,score:routes.length*table.chance*weight/total});
 }
 return rows.sort((a,b)=>b.score-a.score||a.chapter.index-b.chapter.index);
}

const api={benchmarkLoops,berryLoops};
root.MegaResourceLoop=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
