/* Underground team ratings use the public encounter tables and a simplified damage model. */
(function(root){
'use strict';
const stats=['hp','atk','def','spa','spd','spe'];
const sum=values=>values.reduce((total,value)=>total+value,0);
const wildBattleSteps=8,guardianBattleSteps=12,campSteps=1;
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
function encounterPools(model,player,theme){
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
 return {regular,guardian};
}
function encounters(model,player,theme,floor){
 const {regular,guardian}=encounterPools(model,player,theme);
 if(!regular.length)return [];
 const catalogue=model.underground,{species}=catalogue;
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
function dispatchCapacity(roster,count,loans=[]){
 const [ordinary,megas,legends,both]=[0,MEGA,LEGENDARY,MEGA|LEGENDARY]
  .map(limits=>roster.filter(member=>member.limits===limits));
 const megaSlots=count-loans.filter(member=>member.limits&MEGA).length;
 const mega=megas.slice(0,megaSlots),legend=legends.slice(0,count);
 // Pair separate restricted forms first to leave room for forms that use both slots.
 const dual=both.slice(0,Math.min(megaSlots-mega.length,count-legend.length));
 const restricted=[...mega,...legend,...dual];
 return [...restricted,...ordinary.slice(0,3*count-restricted.length-loans.length),...loans];
}
function dispatchRoster(owned,loans,limit){
 const candidates=loans.toSorted((a,b)=>a.limits-b.limits);
 const lenderCounts=new Map();
 const available=candidates.filter(({loan})=>{
  const count=lenderCounts.get(loan.group)||0;
  if(count>=loan.remaining)return false;
  lenderCounts.set(loan.group,count+1);
  return true;
 });
 for(let count=Math.min(limit,Math.floor(owned.length/2));count>0;count--){
  // Taking as many loans as possible minimizes the required PC Pokémon. Use ordinary loans first
  // to leave Mega slots available for the strongest possible selection of owned Pokémon.
  const required=dispatchCapacity(owned,count,available.slice(0,count));
  if(required.length===3*count)return {count,required};
 }
 return {count:0,required:[]};
}
function candidatePool(ranked,size,required){
 const strongest=ranked.filter(member=>!member.loan).slice(0,size);
 const loans=ranked.filter(member=>member.loan).slice(0,size);
 const count=required.length/3;
 if(dispatchRoster(strongest,loans,count).count===count){
  const selected=new Set([...strongest,...loans]);
  return ranked.filter(member=>selected.has(member));
 }
 const selected=new Set(required);
 for(const borrowed of [false,true]){
  const available=ranked.filter(member=>Boolean(member.loan)===borrowed);
  const reserved=available.filter(member=>selected.has(member)).length;
  for(const member of available.filter(member=>!selected.has(member)).slice(0,size-reserved))selected.add(member);
 }
 return ranked.filter(member=>selected.has(member));
}
function ownedFighter(catalogue,species,mon){
 return fighter(species,mon.level,catalogue.rankMultiplier**mon.rank*(mon.shiny?1+(mon.shinyBonus??.1):1),mon.taste,mon.ban,catalogue);
}
function extraFights(rules,floor){
 return rules.extraFights*Math.min(1,Math.max(0,(floor-rules.extraFrom)/(rules.extraTo-rules.extraFrom)));
}
function expeditionEstimates(catalogue,maxDepth){
 const rules=catalogue.expedition;
 // Estimate shard value from direct drops and the reference value of an opened geode.
 const geodes=rules.geodeValues.reduceRight((values,value,tier)=>{
  const upgrade=rules.geodeUpgrades[tier]||0;
  values[tier]=value+upgrade*((values[tier+1]??value)-value);
  return values;
 },[]);
 const rollValue=(band,guard)=>{
  let total=0,reward=0;
  for(const {kind,tier,guard:guardDrop,weights} of rules.items){
   if((guard&&!guardDrop)||(tier===4&&!catalogue.supremeGeodes))continue;
   const weight=weights[band];
   const value=kind==='shards'?rules.shards[band]*(guard?rules.shardMultiplier:1):
    kind==='geode'?(geodes[tier]||0):0;
   total+=weight;
   reward+=weight*value;
  }
  return total?reward/total:0;
 };
 const wallLoot=rules.bands.map((_,band)=>rules.wallRolls*rollValue(band,false));
 const guardLoot=rules.bands.map((_,band)=>rules.guardRolls*rollValue(band,true));
 let band=0;
 const floors=Array.from({length:maxDepth+1},(_,floor)=>{
  if(floor>=rules.bands[band+1])band++;
  const guard=floor%rules.guardEvery===0;
  const extra=extraFights(rules,floor);
  // Average battle steps and a full party for wall time. Depth comes from the team matchup model.
  const steps=rules.floorSteps+wildBattleSteps*(1+extra)+rules.camp*campSteps+
   (guard?guardianBattleSteps+campSteps:0);
  return {rollLoot:wallLoot[band]+(guard?guardLoot[band]:0),shards:guard?rules.guardShards[band]:0,
   ms:steps*rules.stepMs};
 });
 return (depth,allowed,clear)=>{
  const options=allowed.filter(floor=>floor<=depth).map(floor=>{
   const multiplier=rules.lootMultiplier*(rules.startBonus[floor]??1);
   const rolls=Math.max(1,Math.min(2,multiplier));
   // Each start skips earlier fights. Weight all later rewards, including the tail beyond mean depth.
   let loot=0,ms=rules.stepMs,survival=1;
   const end=clear?clear.length-1:depth;
   for(let at=floor;at<=end;at++){
    if(clear)survival*=clear[at];
    const step=floors[at];
    loot+=survival*(step.shards*multiplier+step.rollLoot*rolls);
    const wall=at>=rules.deepFrom?rules.deepWallMs:(rules.wallFrom[floor]??rules.wallMs);
    ms+=survival*(step.ms+wall*rules.wallSlow);
   }
   return {floor,loot:Math.round(loot*100)/100,minutes:ms/60000};
  });
  if(!options.length)return;
  const reward=options.reduce((best,option)=>
   option.loot>best.loot||(option.loot===best.loot&&option.minutes<best.minutes)?option:best);
  return {...reward,startOptions:options};
 };
}
// The best matchup leads, with backup and third-member contributions on every matchup.
function contribution(a,b,c){
 const high=Math.max(a,b,c),low=Math.min(a,b,c);
 const middle=Math.max(Math.min(a,b),Math.min(Math.max(a,b),c));
 return (5*high+3*middle+2*low)/10;
}

const expeditionCheckpoints=[90,110,130,150,175,200,230,270,320];
function damageBeforeFainting(member,foe,chart){
 const dealt=damage(member,foe,chart)/foe.stats.hp;
 const received=damage(foe,member,chart)/member.stats.hp;
 const initiative=member.stats.spe>=foe.stats.spe ? .5 : -.5;
 return Math.min(4,dealt*Math.max(1,1/Math.max(.04,received)+initiative));
}

function expeditionRating(stages,a,b,c){
 let score=0,survival=1;
 for(let i=0;i<stages.length;i++){
  const {foes,floors}=stages[i];
  const first=a[i],second=b[i],third=c[i];
  let risk=0;
  for(let j=0;j<foes.length;j++){
   const {guard,weight}=foes[j];
   const total=first[j]+second[j]+third[j];
   const best=Math.max(first[j],second[j],third[j]);
   // Guardians get a full-party heal before combat. Give backups more weight there.
   const power=guard ? .5*best+.5*total : .65*best+.35*total;
   const gap=Math.max(0,(guard?2.1:2.25)-power);
   risk+=weight*(guard?2.8:1.8)*gap*gap;
  }
  // Carry losses forward so strong late matchups cannot erase earlier gaps.
  const next=survival/(1+risk);
  score+=(survival+next)*.5*floors;
  survival=next;
 }
 return Math.round(score*1e6);
}

function caveTeams(model,player,cave,roster){
 const {underground:catalogue}=model;
 const checkpoints=catalogue.depth?expeditionCheckpoints:[undefined];
 const stages=checkpoints.map((floor,i)=>({foes:encounters(model,player,cave,floor),
  floors:i?floor-checkpoints[i-1]:30}));
 if(!stages[0].foes.length)return null;
 const candidates=roster.map(member=>{
  const rate=(fighter,foe)=>catalogue.depth?damageBeforeFainting(fighter,foe,catalogue.chart):
   Math.log1p(matchup(fighter,foe,catalogue.chart));
  const ratings=stages.map(({foes})=>foes.map(({foe})=>member.forms?
   Math.max(...member.forms.map(fighter=>rate(fighter,foe))):rate(member.fighter,foe)));
  const average=sum(ratings.map((row,i)=>sum(row.map((rating,j)=>rating*stages[i].foes[j].weight))))/stages.length;
  return {...member,ratings,average};
 });
 const rate=catalogue.depth?
  (a,b,c)=>expeditionRating(stages,a,b,c):
  (a,b,c)=>Math.round(1e9*sum(stages[0].foes.map(({weight},i)=>weight*contribution(a[0][i],b[0][i],c[0][i]))));
 const options=[];
 for(let i=0;i<candidates.length-2;i++)for(let j=i+1;j<candidates.length-1;j++){
  const a=candidates[i],b=candidates[j];
  if((a.limits&b.limits)||(a.loan&&b.loan))continue;
  for(let k=j+1;k<candidates.length;k++){
   const c=candidates[k];
   if(((a.limits|b.limits)&c.limits)||(c.loan&&(a.loan||b.loan)))continue;
   options.push({members:[a,b,c],score:rate(a.ratings,b.ratings,c.ratings)});
  }
 }
 options.sort((a,b)=>b.score-a.score);
 return {cave,options};
}

function assignTeams(caves,count){
 if(!count)return new Map();
 const eligible=(entry,excluded,borrowed)=>entry.options.find(team=>team.members.every(({index,loan})=>
  !excluded.has(index)&&(!loan||(borrowed?.get(loan.group)||0)<loan.remaining)));
 const initial=caves.map(entry=>({entry,excluded:new Set(),team:entry.options[0]}));
 const rank=choices=>choices.filter(choice=>choice.team).sort((a,b)=>
  b.team.score-a.team.score||a.entry.cave.key.localeCompare(b.entry.cave.key)).slice(0,count);
 const total=choices=>sum(choices.map(choice=>choice.team.score));
 const greedy=[],used=new Set(),borrowed=new Map();
 for(const {entry} of rank(initial)){
  const team=eligible(entry,used,borrowed);
  if(!team)break;
  greedy.push({entry,team});
  for(const {index,loan} of team.members){
   used.add(index);
   if(loan)borrowed.set(loan.group,(borrowed.get(loan.group)||0)+1);
  }
 }
 let best=greedy.length===count?greedy:[];
 let bestScore=best.length?total(best):-1;
 const stack=[initial],seen=new Set();
 while(stack.length){
  const choices=stack.pop(),selected=rank(choices);
  const score=total(selected);
  if(selected.length<count||score<=bestScore)continue;
  const owners=new Map(),lenders=new Map();
  let conflict;
  for(const choice of selected){
   for(const member of choice.team.members){
    const owner=owners.get(member.index);
    const ownerEntry={choice,index:member.index};
    if(owner){conflict=[owner,ownerEntry];break;}
    owners.set(member.index,ownerEntry);
    if(member.loan){
     const {group,remaining}=member.loan;
     const loans=lenders.get(group)||[];
     loans.push(ownerEntry);
     if(loans.length>remaining){conflict=loans;break;}
     lenders.set(group,loans);
    }
   }
   if(conflict)break;
  }
  if(!conflict){
   best=selected;
   bestScore=score;
   continue;
  }
  // A legal assignment must drop at least one contested placement.
  for(const {choice,index} of conflict){
   const excluded=new Set(choice.excluded).add(index);
   const child=choices.with(choices.indexOf(choice),{entry:choice.entry,excluded,team:eligible(choice.entry,excluded)});
   const key=JSON.stringify(child.map(item=>[...item.excluded].sort((a,b)=>a-b)));
   if(!seen.has(key)){seen.add(key);stack.push(child);}
  }
 }
 return new Map(best.map(({entry,team})=>[entry.cave.key,{
  cave:entry.cave,ratingPoints:team.score,rating:team.score/1e9,
  members:team.members.toSorted((a,b)=>b.average-a.average||a.index-b.index)
 }]).sort(([a],[b])=>a.localeCompare(b)));
}

const maxDepth=400;
function estimateTeamDepth(model,player,{cave,members}){
 const {underground:catalogue}=model;
 const rules=catalogue.depth;
 if(!rules)return {depth:1};
 const {regular,guardian}=encounterPools(model,player,cave);
 const cache=new Map();
 function winChance(level,rank,guard){
  const key=level+':'+rank+':'+guard;
  if(cache.has(key))return cache.get(key);
  const multiplier=catalogue.rankMultiplier**rank*(guard?catalogue.guardMultiplier:1);
  const pool=guard?guardian:regular;
  let wins=0;
  for(const id of pool){
   const foe=fighter(catalogue.species[id],level,multiplier,null,null,catalogue);
   let power=0;
   for(const member of members){
    const coverage=member.forms?Math.max(...member.forms.map(fighter=>damageBeforeFainting(fighter,foe,catalogue.chart))):
      damageBeforeFainting(member.fighter,foe,catalogue.chart);
     power+=Math.min(2,coverage);
   }
   // One foe's HP in combined damage is an even fight. Smooth the cutoff for turn order
   // and misses, and cap overkill so a single strong member can't mask weak backups.
   wins+=1-1/(1+power**5);
  }
  const chance=wins/pool.length;
  cache.set(key,chance);
  return chance;
 }
 const clear=new Float64Array(maxDepth+1);
 let survival=1,expected=0;
 for(let floor=1;floor<=maxDepth;floor++){
  const level=Math.min(100,Math.round(rules.level+(floor-1)*rules.step));
  const rank=Math.max(0,Math.min(rules.rankMax,(floor-rules.rankFrom)/rules.rankEvery));
  const low=Math.floor(rank),high=floor<rules.rankFrom?0:Math.min(rules.rankMax,low+1);
  // Wild fights roll between ranks. The guardian always takes the upper rank.
  let wild=winChance(level,low,false);
  if(rank>low)wild+=(rank-low)*(winChance(level,high,false)-wild);
  const extra=extraFights(catalogue.expedition,floor);
  let chance=wild**(1+Math.floor(extra))*(1-extra%1*(1-wild));
  if(floor%rules.guardEvery===0)chance*=winChance(level,high,true);
  clear[floor]=chance;
  survival*=chance;
  expected+=survival;
 }
 return {depth:Math.max(1,Math.round(expected)),clear};
}

function caveGroups(catalogue,layout,sent=0){
 const byKey=new Map(catalogue.themes.map(theme=>[theme.key,theme]));
 if(!layout)return {bays:Array.from({length:4},()=>({state:'unknown'})),available:[],incomplete:true,remaining:0};
 const limit=catalogue.dailyTrips===null?Infinity:catalogue.dailyTrips+sum(catalogue.extraTrips.slice(0,layout.extra));
 const remaining=Math.max(0,Math.floor(limit-sent));
 const count=Math.max(layout.active.length,catalogue.baseSlots+Math.min(layout.extra,catalogue.extraSlots));
 const assigned=Array(count).fill(null),displaced=[];
 for(const slot of layout.active){
  if(slot.bay!=null&&slot.bay<count&&!assigned[slot.bay])assigned[slot.bay]=slot;
  else displaced.push(slot);
 }
 const activeThemes=new Set(layout.active.map(slot=>slot.theme));
 const available=[],seen=new Set(activeThemes);
 const bays=Array.from({length:Math.max(4,count)},(_,bay)=>{
  if(bay>=count)return {state:'locked'};
  const slot=assigned[bay]||displaced.shift();
  if(slot)return {cave:byKey.get(slot.theme),state:'active'};
  const key=layout.next[bay],cave=byKey.get(key);
  if(!cave||seen.has(key))return {state:'unknown'};
  seen.add(key);
  if(remaining)available.push(cave);
  return {cave,state:remaining?'available':'no_trips'};
 });
 const incomplete=bays.some(({cave,state})=>!cave&&state!=='locked');
 return {bays,available,incomplete,remaining};
}
function recommendTeams(model,player,caves,remaining,reference=[]){
 if(!caves.length||!remaining||player.underground.mons.length<2)return new Map();
 const catalogue=model.underground,forms=new Map(reference.map(mon=>[mon.id,mon]));
 const {mons,friendLoans,badges}=player.underground;
 const completed=region=>region&&(player.unlocked>region.end||badges.includes(region.badge));
 const sinnoh=catalogue.regions.find(region=>region.key==='sinnoh');
 const linkTo=friendLoans?.linkTo;
 const loans=completed(sinnoh)&&linkTo!=='kanto'&&linkTo!=='sinnoh'?friendLoans?.mons||[]:[];
 const candidates=[...mons,...loans].flatMap((mon,index)=>{
  const species=ownedSpecies(catalogue,forms,mon.id);
  if(!species)return [];
  const form=forms.get(mon.id),name=model.names?.[mon.id]||form?.name||species.name;
  const {id,level,rank,shiny,loan}=mon;
  const limits=teamLimits(model.pokemon,species,id,form);
  if(loan){
   const dex=species.baseId??form?.baseId??id;
   const region=catalogue.regions.find(({key,dex:[first,last]})=>
    species.region&&!(limits&MEGA)?key===species.region:dex>=first&&dex<=last);
   if((limits&LEGENDARY)||!completed(region))return [];
  }
  return [{index,limits,loan,arceusGroup:mon.arceusGroup,fighter:ownedFighter(catalogue,species,mon),
   display:{id,name,level,rank,shiny,individual:mon,...(loan?{borrowed:true}:{})}}];
 });
 const strength=member=>sum(Object.values(member.fighter.stats));
 const groups=new Map(),roster=[];
 for(const candidate of candidates){
  if(!candidate.arceusGroup){roster.push(candidate);continue;}
  if(!groups.has(candidate.arceusGroup))groups.set(candidate.arceusGroup,[]);
  groups.get(candidate.arceusGroup).push(candidate);
 }
 for(const forms of groups.values()){
  const representative=forms.reduce((best,form)=>strength(form)>strength(best)?form:best);
  roster.push({...representative,forms:forms.map(form=>form.fighter)});
 }
 const ranked=roster.map(member=>({member,score:strength(member)}))
  .sort((a,b)=>b.score-a.score||a.member.index-b.member.index)
  .map(({member})=>member);
 const {count,required}=dispatchRoster(ranked.filter(member=>!member.loan),ranked.filter(member=>member.loan),
  Math.min(remaining,caves.length));
 if(!count)return new Map();
 const pool=candidatePool(ranked,6*caves.length,required);
 const choices=caves.map(cave=>caveTeams(model,player,cave,pool)).filter(Boolean);
 return assignTeams(choices,Math.min(count,choices.length));
}

function teamDisplay({members,rating,ratingPoints}){
 return {members:members.map(member=>member.index),team:members.map(member=>member.display),rating,ratingPoints};
}

function recommendStartFloors(model,player,teams){
 if(!teams.size)return new Map();
 const catalogue=model.underground;
 const unlocked=catalogue.startFloors.filter(floor=>floor===1||floor<=player.underground.best).sort((a,b)=>a-b);
 const estimate=expeditionEstimates(catalogue,maxDepth);
 return new Map([...teams].map(([key,team])=>{
  const {depth,clear}=estimateTeamDepth(model,player,team),start=estimate(depth,unlocked,clear);
  return [key,{...teamDisplay(team),...start,depth,lootPoints:Math.round(start.loot*100)}];
 }));
}

function planCaves(model,player,caves,remaining,reference=[]){
 return recommendStartFloors(model,player,recommendTeams(model,player,caves,remaining,reference));
}
const api={expeditionEstimates,caveGroups,planCaves,recommendTeams,recommendStartFloors,combat:{fighter,damage,ownedFighter,ownedSpecies,teamLimits,teamShortlist}};
if(typeof module!=='undefined')module.exports=api;
else root.MegaUnderground=api;
if(typeof WorkerGlobalScope!=='undefined'&&root instanceof WorkerGlobalScope){
 root.onmessage=({data})=>{
  try{
   if(data?.kind==='resource'){
    if(!root.MegaResourceLoop)importScripts('resource-loop.js');
    root.postMessage({plan:root.MegaResourceLoop.personalLoops(data.model,data.player,data.options).slice(0,3)});
   }else{
    const [model,player,caves,remaining,reference]=data;
    const teams=recommendTeams(model,player,caves,remaining,reference);
    if(teams.size)root.postMessage({plan:new Map([...teams].map(([key,team])=>[key,teamDisplay(team)])),pending:true});
    root.postMessage({plan:recommendStartFloors(model,player,teams)});
   }
  }
  catch{root.postMessage({error:true});}
 };
}
})(globalThis);
