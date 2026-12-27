/* Underground team ratings use the public encounter tables and a simplified damage model. */
(function(root){
'use strict';
const stats=['hp','atk','def','spa','spd','spe'];
const sum=values=>values.reduce((total,value)=>total+value,0);
// Starting-floor guide (16 Dec): [loot per trip in shard equivalents, minutes].
const guideStarts=[1,50,75,100,150];
const guideRows=[
 [[1750,203],[1720,133],[1670,104],[1590,78],[1190,29]],
 [[2720,253],[2740,176],[2730,142],[2710,112],[2450,54]],
 [[3690,310],[3760,223],[3800,186],[3820,152],[3700,82]],
 [[4660,377],[4770,282],[4860,241],[4930,203],[4960,122]],
 [[5620,453],[5790,351],[5920,305],[6040,264],[6220,170]]
];
function battleStats(species,level,multiplier,taste){
 return Object.fromEntries(stats.map(stat=>{
  const bonus=Math.min(25,taste?.up?.[stat]||0)/25;
  const flavor=1+.2*(.6*(1-(1-bonus)**2)+.4*bonus)-(taste?.down===stat ? .2 : 0);
  const extra=stat==='hp'?level+10:5;
  return [stat,Math.floor((Math.floor(2*species.stats[stat]*level/100)+extra)*multiplier*(stat==='hp'?1:flavor))];
 }));
}
function fighter(species,level,multiplier,taste,ban,catalogue){
 const available=species.learn.filter(([required,key])=>required<=level&&catalogue.moves[key]);
 const enabled=available.filter(([,key])=>!ban?.includes(key));
 const moves=(enabled.length?enabled:available).map(([,key])=>catalogue.moves[key]);
 const struggle=catalogue.moves.struggle||{type:'normal',power:50,accuracy:100,special:false};
 return {level,types:species.types,stats:battleStats(species,level,multiplier,taste),moves:moves.length?moves:[struggle]};
}
function damage(attacker,defender,chart){
 let best=0;
 for(const move of attacker.moves){
  const attack=attacker.stats[move.special?'spa':'atk'],defense=defender.stats[move.special?'spd':'def'];
  const effectiveness=defender.types.reduce((value,type)=>value*(chart[move.type]?.[type]??1),1);
  const stab=attacker.types.includes(move.type)?1.5:1;
  best=Math.max(best,((2*attacker.level/5+2)*move.power*attack/defense/50+2)*stab*effectiveness*move.accuracy/100);
 }
 return best;
}
function matchup(member,foe,chart){
 const hitsToWin=foe.stats.hp/Math.max(.01,damage(member,foe,chart));
 const hitsToLose=member.stats.hp/Math.max(.01,damage(foe,member,chart));
 const firstHit=member.stats.spe>=foe.stats.spe ? 1 : 0;
 // Bounded so one easy fight doesn't hide a gap elsewhere.
 return Math.min(3,(hitsToLose+firstHit)/Math.max(1,hitsToWin));
}
function encounters(model,player,theme,floor){
 const catalogue=model.underground,{species,regions}=catalogue;
 const lastDex=Math.max(151,...regions.filter(r=>player.unlocked>r.end||player.underground.badges.includes(r.badge)).map(r=>r.dex[1]));
 const [guardMin,guardMax]=regions.find(r=>r.key==='sinnoh')?.dex||[387,493];
 const pool=(min,max)=>Object.keys(species).map(Number).filter(id=>{
  const mon=species[id];
  return id>=min&&id<=max&&mon.wild&&mon.types.some(type=>theme.types.includes(type))&&
   !model.evolutions?.[id]?.some(evo=>evo?.to<=max&&species[evo.to]);
 });
 const wild=pool(1,lastDex);
 const bst=id=>sum(Object.values(species[id].stats));
 const guards=pool(guardMin,guardMax).sort((a,b)=>bst(b)-bst(a)||a-b).slice(0,catalogue.guardPool);
 const regular=wild.length?wild:guards,guardian=guards.length?guards:regular;
 if(!regular.length)return [];
 const create=(ids,guard)=>{
  const depth=catalogue.depth;
  const at=floor===undefined?undefined:guard?Math.ceil(floor/depth.guardEvery)*depth.guardEvery:floor;
  const level=at===undefined?100:Math.min(100,Math.round(depth.level+(at-1)*depth.step));
  const rank=at===undefined||at<depth.rankFrom?0:Math.min(depth.rankMax,(at-depth.rankFrom)/depth.rankEvery+(guard?1:0));
  const multiplier=(guard?catalogue.guardMultiplier:1)*catalogue.rankMultiplier**rank;
  return ids.map(id=>({foe:fighter(species[id],level,multiplier,null,null,catalogue),weight:.5/ids.length,guard}));
 };
 return [...create(regular,false),...create(guardian,true)];
}
function ownedSpecies(catalogue,forms,id){
 const form=forms.get(id);
 return catalogue.species[id]||
  (form&&stats.every(stat=>form.stats?.[stat]>0)?{...form,learn:catalogue.species[form.baseId]?.learn||[]}:null);
}
// A Legendary Mega uses both team slots.
const MEGA=1,LEGENDARY=2;
function teamLimits(pokemon,species,id,form){
 const baseId=species.baseId??form?.baseId;
 const legendary=species.legendary||form?.legendary||pokemon?.[id]?.legendary||pokemon?.[baseId]?.legendary;
 return (species.mega||form?.mega?MEGA:0)|(legendary?LEGENDARY:0);
}
function teamShortlist(entries,size,perGroup){
 const shortlist=new Set(entries.slice(0,size));
 for(const limits of [0,MEGA,LEGENDARY,MEGA|LEGENDARY]){
  for(const member of entries.filter(entry=>entry.limits===limits).slice(0,perGroup))shortlist.add(member);
 }
 return shortlist;
}
function legalTriple([a,b,c]){
 return !(a.limits&b.limits||a.limits&c.limits||b.limits&c.limits);
}
function fallbackTeams(roster,limit){
 const [ordinary,megas,legends,both]=[0,MEGA,LEGENDARY,MEGA|LEGENDARY]
  .map(limits=>roster.filter(member=>member.limits===limits).map(member=>member.index));
 for(let count=Math.min(limit,Math.floor(roster.length/3));count>0;count--){
  const megaCount=Math.min(count,megas.length),legendCount=Math.min(count,legends.length);
  // Pair separate Megas and Legendaries first. Dual forms can fill teams with both slots free.
  const bothStart=Math.max(megaCount,legendCount),bothCount=Math.min(count-bothStart,both.length);
  if(ordinary.length+megaCount+legendCount+bothCount<3*count)continue;
  let nextOrdinary=0;
  return Array.from({length:count},(_,i)=>{
   const team=[];
   if(i<legendCount)team.push(legends[i]);
   if(i<megaCount)team.push(megas[i]);
   if(i>=bothStart&&i-bothStart<bothCount)team.push(both[i-bothStart]);
   const start=nextOrdinary;
   nextOrdinary+=3-team.length;
   return [...ordinary.slice(start,nextOrdinary),...team];
  });
 }
 return [];
}
function ownedFighter(catalogue,species,mon){
 return fighter(species,mon.level,catalogue.rankMultiplier**mon.rank*(mon.shiny?1.1:1),mon.taste,mon.ban,catalogue);
}
function bestStart(depth,allowed,mode='reward'){
 const index=(Math.max(200,Math.min(depth,400))-200)/50;
 const lower=guideRows[Math.floor(index)],upper=guideRows[Math.ceil(index)],fraction=index%1;
 const options=allowed.flatMap(floor=>{
  if(floor>Math.min(depth,guideStarts.at(-1)))return [];
  const end=guideStarts.findIndex(start=>start>=floor);
  const begin=floor===guideStarts[end]?end:end-1;
  const weight=begin===end?0:(floor-guideStarts[begin])/(guideStarts[end]-guideStarts[begin]);
  const estimate=column=>{
   const from=lower[begin][column]+fraction*(upper[begin][column]-lower[begin][column]);
   const to=lower[end][column]+fraction*(upper[end][column]-lower[end][column]);
   return from+weight*(to-from);
  };
  // Below the first guide row, scale by the fraction of floors the team can traverse.
  const scale=Math.min(1,(depth-floor+1)/(200-floor+1));
  return [{floor,loot:Math.round(estimate(0)*scale),minutes:estimate(1)*scale}];
 });
 const reward=options.sort((a,b)=>b.loot-a.loot||a.minutes-b.minutes)[0];
 if(mode!=='time'||!reward)return reward;
 return options.filter(option=>option.loot>=reward.loot*.98)
  .sort((a,b)=>a.minutes-b.minutes||b.loot-a.loot)[0];
}
const sampleFloors=[1,...Array.from({length:16},(_,i)=>(i+1)*25)];
function matchupDepth(member,levels,chart,index,threshold){
 let previousFloor=1,previousRating=0;
 for(let i=0;i<sampleFloors.length;i++){
  const floor=sampleFloors[i],rating=matchup(member,levels[i][index].foe,chart);
  if(rating<threshold){
   if(i===0)return 0;
   return Math.floor(previousFloor+(floor-previousFloor)*(previousRating-threshold)/(previousRating-rating));
  }
  previousFloor=floor;
  previousRating=rating;
 }
 return 400;
}
function teamDepth(team,foes){
 const [a,b,c]=team;
 const coverage=foes.map((_,i)=>Math.max(a.depths[i],b.depths[i],c.depths[i]));
 let lower=1,upper=400;
 while(lower<upper){
  const middle=Math.ceil((lower+upper)/2);
  let uncovered=0;
  for(let i=0;i<foes.length&&uncovered<=.050001;i++)if(coverage[i]<middle)uncovered+=foes[i].weight;
  if(uncovered<=.050001)lower=middle;
  else upper=middle-1;
 }
 return lower;
}
function caveOptions(model,player,cave,roster,baseline,starts){
 const catalogue=model.underground,chart=catalogue.chart;
 const foes=encounters(model,player,cave,catalogue.depth?200:undefined);
 if(!foes.length)return null;
 const candidates=roster.map(entry=>{
  const ratings=foes.map(({foe})=>matchup(entry.fighter,foe,chart));
  return {...entry,ratings,average:sum(ratings.map((value,i)=>value*foes[i].weight))};
 }).sort((a,b)=>b.average-a.average||a.index-b.index);
 const shortlist=teamShortlist(candidates,14,3);
 // Keep specialists even when their overall matchup average is lower.
 const counters=new Map();
 for(let i=0;i<foes.length;i++){
  const best=candidates.reduce((a,b)=>a.ratings[i]>=b.ratings[i]?a:b);
  counters.set(best,(counters.get(best)||0)+foes[i].weight);
 }
 for(const [candidate] of [...counters].sort((a,b)=>b[1]-a[1]).slice(0,6))shortlist.add(candidate);
 const pool=[...shortlist],byIndex=new Map(candidates.map(candidate=>[candidate.index,candidate]));
 const fallback=baseline.map(team=>team.map(index=>byIndex.get(index)));
 const levels=catalogue.depth?sampleFloors.map(floor=>encounters(model,player,cave,floor)):null;
 const score=team=>{
  if(levels)for(const member of team)
   member.depths??=foes.map(({guard},i)=>matchupDepth(member.fighter,levels,chart,i,guard?1.35:1.6));
  const [a,b,c]=team;
  const rating=sum(foes.map(({weight},i)=>{
   const best=Math.max(a.ratings[i],b.ratings[i],c.ratings[i]);
   return (Math.log1p(best)+.16*Math.log1p(a.ratings[i]+b.ratings[i]+c.ratings[i]-best))*weight;
  }));
  const depth=levels?teamDepth(team,foes):1;
  return {...starts[depth],rating,members:team.map(member=>member.index),
   team:[...team].sort((x,y)=>y.average-x.average).map(member=>member.display)};
 };
 function* triples(entries){
  for(let i=0;i<entries.length-2;i++)for(let j=i+1;j<entries.length-1;j++)for(let k=j+1;k<entries.length;k++){
   const team=[entries[i],entries[j],entries[k]];
   if(legalTriple(team))yield score(team);
  }
 }
 const options=[...triples(pool)].sort((a,b)=>b.loot-a.loot||b.rating-a.rating);
 // Keep strong teams plus alternatives that can leave a contested individual free for another cave.
 const preferred=options.slice(0,24);
 for(const index of new Set(options.slice(0,6).flatMap(option=>option.members))){
  const alternative=options.find(option=>!option.members.includes(index));
  if(alternative&&!preferred.includes(alternative))preferred.push(alternative);
 }
 const seen=new Set();
 const retained=[...preferred,...fallback.map(score)].sort((a,b)=>b.loot-a.loot||b.rating-a.rating).filter(option=>{
  const key=[...option.members].sort((a,b)=>a-b).join(',');
  if(seen.has(key))return false;
  seen.add(key);
  return true;
 });
 const evaluate=indices=>{
  const team=indices.map(index=>byIndex.get(index));
  return legalTriple(team)?score(team):null;
 };
 function* alternatives(used,incumbent){
  const available=candidates.filter(candidate=>!used.has(candidate.index));
  const local=teamShortlist(available,14,3);
  for(const candidate of pool)if(!used.has(candidate.index))local.add(candidate);
  yield* triples([...local]);
  if(!incumbent)return;
  // Try every eligible individual, including those outside both shortlists.
  for(const candidate of available){
   if(incumbent.members.includes(candidate.index))continue;
   for(let slot=0;slot<3;slot++){
    const option=evaluate(incumbent.members.with(slot,candidate.index));
    if(option)yield option;
   }
  }
 }
 return {cave,options:retained,evaluate,alternatives};
}
const improves=(loot,rating)=>loot>0||(loot===0&&rating>1e-10);
function bestAllocation(caves,count){
 const used=new Set(),selected=[];
 let best=[],bestLoot=-1,bestRating=-Infinity;
 const better=(loot,rating)=>improves(loot-bestLoot,rating-bestRating);
 function visit(index,loot,rating){
  const needed=count-selected.length;
  if(!needed){
   if(better(loot,rating)){bestLoot=loot;bestRating=rating;best=[...selected];}
   return;
  }
  const fits=option=>option.members.every(member=>!used.has(member));
  const ceilings=caves.slice(index).map(({options})=>options.find(fits)).filter(Boolean)
   .sort((a,b)=>b.loot-a.loot||b.rating-a.rating).slice(0,needed);
  if(ceilings.length<needed||!better(loot+sum(ceilings.map(option=>option.loot)),rating+sum(ceilings.map(option=>option.rating))))return;
  const {cave,options}=caves[index];
  for(const option of options){
   if(!fits(option))continue;
   option.members.forEach(member=>used.add(member));
   selected.push([cave.key,option]);
   visit(index+1,loot+option.loot,rating+option.rating);
   selected.pop();
   option.members.forEach(member=>used.delete(member));
  }
  if(caves.length-index>needed)visit(index+1,loot,rating);
 }
 visit(0,0,0);
 return new Map(best);
}
function refineAllocation(plan,caves){
 const byKey=new Map(caves.map(entry=>[entry.cave.key,entry]));
 // Improve the whole dispatch after the initial search. Each accepted change raises
 // total loot or, at equal loot, total matchup score.
 while(plan.size){
  const entries=[...plan],used=new Set(entries.flatMap(([,option])=>option.members));
  let best=null,bestLoot=0,bestRating=0;
  const consider=(before,after,change)=>{
   const loot=sum(after.map(option=>option.loot))-sum(before.map(option=>option.loot));
   const rating=sum(after.map(option=>option.rating))-sum(before.map(option=>option.rating));
   if(improves(loot-bestLoot,rating-bestRating)){best=change;bestLoot=loot;bestRating=rating;}
  };
  for(const [key,option] of entries){
   const reserved=new Set(used);
   option.members.forEach(index=>reserved.delete(index));
   for(const entry of caves){
    const nextKey=entry.cave.key;
    if(nextKey!==key&&plan.has(nextKey))continue;
    for(const candidate of entry.alternatives(reserved,nextKey===key?option:null))
     consider([option],[candidate],{remove:key,entries:[[nextKey,candidate]]});
   }
  }
  for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
   const [aKey,a]=entries[i],[bKey,b]=entries[j];
   const members=[...a.members,...b.members];
   for(let x=0;x<4;x++)for(let y=x+1;y<5;y++)for(let z=y+1;z<6;z++){
    const first=byKey.get(aKey).evaluate([members[x],members[y],members[z]]);
    const second=byKey.get(bKey).evaluate(members.filter((_,index)=>index!==x&&index!==y&&index!==z));
    if(first&&second)consider([a,b],[first,second],{entries:[[aKey,first],[bKey,second]]});
   }
  }
  if(!best)break;
  if(best.remove)plan.delete(best.remove);
  for(const [key,option] of best.entries)plan.set(key,option);
 }
 return plan;
}
function caveGroups(catalogue,layout,sent=0){
 const byKey=new Map(catalogue.themes.map(theme=>[theme.key,theme]));
 if(!layout)return {visible:[],incomplete:true,remaining:0};
 const limit=catalogue.dailyTrips===null?Infinity:catalogue.dailyTrips+sum(catalogue.extraTrips.slice(0,layout.extra));
 const remaining=Math.max(0,Math.floor(limit-sent));
 if(!remaining)return {visible:[],incomplete:false,remaining};
 const count=Math.min(byKey.size,Math.max(layout.active.length,catalogue.baseSlots+Math.min(layout.extra,catalogue.extraSlots)));
 const assigned=Array(count).fill(null),displaced=[];
 for(const slot of layout.active){
  if(slot.bay!=null&&slot.bay<count&&!assigned[slot.bay])assigned[slot.bay]=slot;
  else displaced.push(slot);
 }
 const activeThemes=new Set(layout.active.map(slot=>slot.theme));
 const keys=assigned.flatMap((slot,bay)=>{
  if(slot||displaced.shift())return [];
  return [layout.next[bay]];
 });
 const visible=[...new Set(keys.filter(key=>byKey.has(key)&&!activeThemes.has(key)))].map(key=>byKey.get(key));
 return {visible,incomplete:visible.length<keys.length,remaining};
}
function planCaves(model,player,caves,remaining,reference=[]){
 if(!caves.length||!remaining||player.underground.mons.length<3)return new Map();
 const catalogue=model.underground,forms=new Map(reference.map(mon=>[mon.id,mon]));
 const roster=player.underground.mons.flatMap((mon,index)=>{
  const species=ownedSpecies(catalogue,forms,mon.id);
  if(!species)return [];
  const form=forms.get(mon.id),name=model.names?.[mon.id]||form?.name||species.name;
  const {id,level,rank,shiny}=mon;
  return [{index,limits:teamLimits(model.pokemon,species,mon.id,form),fighter:ownedFighter(catalogue,species,mon),display:{id,name,level,rank,shiny,individual:mon}}];
 });
 const baseline=fallbackTeams(roster,Math.min(remaining,caves.length));
 if(!baseline.length)return new Map();
 const unlocked=catalogue.startFloors.filter(floor=>floor===1||floor<=player.underground.best);
 const starts=Array.from({length:401},(_,index)=>{
  const depth=Math.max(1,index);
  return {...bestStart(depth,unlocked),timeFloor:bestStart(depth,unlocked,'time').floor};
 });
 const options=caves.map(cave=>caveOptions(model,player,cave,roster,baseline,starts))
  .filter(entry=>entry?.options.length).sort((a,b)=>a.options.length-b.options.length||
   a.cave.key.localeCompare(b.cave.key));
 const plan=refineAllocation(bestAllocation(options,Math.min(baseline.length,options.length)),options);
 return new Map([...plan].sort(([a],[b])=>a.localeCompare(b)));
}
const api={bestStart,caveGroups,planCaves,combat:{fighter,damage,ownedFighter,ownedSpecies,teamLimits,teamShortlist}};
if(typeof module!=='undefined')module.exports=api;
else root.MegaUnderground=api;
if(typeof WorkerGlobalScope!=='undefined'&&root instanceof WorkerGlobalScope){
 root.onmessage=({data})=>{
  try{
   if(data?.kind==='resource'){
    if(!root.MegaResourceLoop)importScripts('resource-loop.js');
    root.postMessage({plan:root.MegaResourceLoop.personalLoops(data.model,data.player,data.options).slice(0,3)});
   }else root.postMessage({plan:planCaves(...data)});
  }
  catch{root.postMessage({error:true});}
 };
}
})(globalThis);
