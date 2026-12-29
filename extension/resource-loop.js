(function(root){
'use strict';
const mixedMetrics=['money','candy','berry'];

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

function goldRoutePool(habitat,route,phase,season){
 const weights={...habitat?.base};
 if(!route.indoor){
  for(const key of [season,phase==='morning'?'day':phase,phase==='morning'?phase:null,route.weather]){
   if(key&&habitat?.[key])Object.assign(weights,habitat[key]);
  }
 }
 for(const id of route.species||[])weights[id]??=1;
 return Object.entries(weights).filter(([,weight])=>weight>0).map(([id,weight])=>[Number(id),weight])
  .sort((a,b)=>b[1]-a[1]).slice(0,8);
}

function townCandyXp(context,chapter){
 const {rules,values,badges,regions}=context;
 const available=values.filter(candy=>candy.badges<=Math.min(badges,chapter.priorBadges));
 const sizes=rules.sizes.slice(0,available.length);
 const sizeWeight=sizes.reduce((sum,weight)=>sum+weight,0);
 if(!sizeWeight)return 0;
 const weights=rules.weights.filter(row=>row.badges<=chapter.priorBadges&&
  (row.id!=='rowap-berry'||regions.has('unova'))&&
  (row.id!=='pomeg-berry'||regions.has(rules.hordeRegion)));
 const itemWeight=weights.reduce((sum,row)=>sum+row.weight,0);
 const candyWeight=weights.find(row=>row.id==='expCandy')?.weight||0;
 const xp=sizes.reduce((sum,weight,i)=>sum+weight*available[i].xp,0)/sizeWeight;
 // A town candy drop contains between one and three candies.
 return itemWeight?2*xp*rules.itemRate*candyWeight/itemWeight:0;
}

function loopPlan(model,chapters,conditions,offline,progress,unlocked,candy,mixed){
 const {resourceGold:rules,resourceBerries,underground:{species}}=model;
 const {season,tide}=conditions;
 const battles=[],drops=[];
 const addDrop=(xp,town=false,berries=0)=>{
  if(xp>0||berries>0)drops.push({xp,town,berries,after:battles.length});
 };
 let steps=1,cash=0;
 for(const chapter of chapters){
  const phase=chapter.day&&chapter.index===unlocked?'day':conditions.phase;
  const regionIndex=rules.regions.findIndex(r=>r.key===chapter.region);
  const distance=progress-regionIndex;
  const discount=regionIndex>=0&&distance>0?rules.behind[Math.min(distance,rules.behind.length)-1]:1;
  const [min,max]=rules.regions[regionIndex]?.dex||[1,9999999];
  const regional=Object.keys(species).map(Number).filter(id=>id>=min&&id<=max&&species[id].wild);
  const pool=(ids,types,level)=>{
   const eligible=(ids.length?ids:regional).filter(id=>species[id]&&
    (ids.length||!(model.evolutions?.[id]||[]).some(evo=>species[evo?.to]&&evo?.level<=level))&&
    (!types.length||species[id].types.some(type=>types.includes(type))));
   const from=eligible.length?eligible:regional;
   const size=Math.min(8,from.length);
   return Array.from({length:size},(_,i)=>[from[Math.floor((i+.5)*from.length/size)],1]);
  };
  const add=(count,party,payout,foes,level,power=1,capture=false)=>{
   const valid=foes.filter(([id])=>species[id]);
   const weight=valid.reduce((sum,[,w])=>sum+w,0);
   if(count>0&&weight>0)battles.push({count,party,payout,level,power,capture,
    foes:valid.map(([id,w,lv])=>({id,weight:w/weight,level:lv||level}))});
  };
  for(const step of chapter.gold){
   if(step.kind==='rest'||step.kind==='cash'){
    steps++;
    if(step.kind==='cash')cash+=step.money*rules.multiplier;
    if(candy&&step.candyTown)addDrop(townCandyXp(candy,chapter),true);
    if(candy&&step.candyItem)addDrop((candy.byId[step.candyItem]||0)*step.count);
    continue;
   }
   if(step.kind==='route'){
    const route=chapter.routes[step.route];
    if(!route||(route.night&&phase!=='night')||(route.day&&phase==='night')||
     (route.tide&&(tide===null||(route.tide==='low')!==tide)))continue;
    const [low,high]=route.lv||[5,7];
    const level=Math.max(1,Math.min(100,Math.round((low+high)/2)));
    const trainerLevel=Math.min(100,level+1);
    const types=[...new Set(step.classes.flatMap(key=>rules.types[key]||[]))];
    if(chapter.league&&Array.isArray(rules.league?.below)){
     const ace=chapter.gold.find(entry=>entry.kind==='gym')?.ace??trainerLevel;
     rules.league.below.forEach((below,i)=>{
      const lv=Math.max(1,ace-below),ids=step.leagueTeams?.[i]||[];
      const pay=rules.trainer*lv*rules.multiplier*discount*(rules.league.moneyWon??.5);
      add(1,ids.length||rules.league.sizes?.[i]||2,pay,pool(ids,ids.length?[]:types,lv),lv);
     });
     continue;
    }
    const known=goldRoutePool(model.habitats?.[route.habitat],route,phase,season);
    add(step.wild,1,0,known.length?known:pool([],[],level),level,1,true);
    const pay=rules.trainer*trainerLevel*rules.multiplier*discount*(chapter.league?(rules.league?.moneyWon??.5):1);
    add(step.trainers,1.3+Math.min(.95,trainerLevel/65),pay,pool(step.pool,types,trainerLevel),trainerLevel);
    if(step.item&&resourceBerries){
     const entries=resourceBerries.entries.filter(entry=>entry.badges<=chapter.priorBadges);
     const weight=entries.reduce((sum,entry)=>sum+entry.weight,0);
     if(weight){
      const chance=resourceBerries.chance/weight;
      cash+=rules.multiplier*chance*entries.reduce((sum,entry)=>sum+entry.weight*(entry.money||0),0);
      const xp=candy?chance*entries.reduce((sum,entry)=>sum+entry.weight*(candy.byId[entry.key]||0),0):0;
      const berries=mixed?chance*entries.reduce((sum,entry)=>sum+(/(?:^berry-|-berry$)/.test(entry.key)?entry.weight:0),0):0;
      addDrop(xp,false,berries);
     }
     steps+=resourceBerries.chance;
    }
    continue;
   }
   if(step.kind==='gym'&&step.badge&&!step.champion&&!chapter.league){
    const counts=rules.gym?.counts||[1,2,2,3];
    for(let i=0;i<(counts[Math.min(chapter.priorBadges,counts.length-1)]||0);i++){
     const level=Math.max(1,(step.ace||step.team.at(-1)[1])-(rules.gym?.below?.[i]??2));
     add(1,i?2:1,rules.trainer*level*rules.multiplier*discount,step.team.map(([id])=>[id,1]),level,rules.gym?.damage??.8);
    }
   }
   if(step.kind==='gym'&&offline)break;
   const level=Math.max(...step.team.map(([,lv])=>lv));
   const payout=step.kind==='gym'?step.reward*rules.leaderReplay*(chapter.league?(rules.league?.reward??1):1)
    :step.kind==='trainer'?rules.trainer*level:0;
   add(1,step.team.length,payout*rules.multiplier*discount,
    step.team.map(([id,lv])=>[id,1,lv]),level,step.power,step.kind==='static'&&!step.nocatch);
  }
 }
 return {battles,steps,cash,drops};
}

function loopFight(member,foe,chart,damage){
 const outgoing=damage(member,foe,chart),incoming=damage(foe,member,chart);
 const turns=Math.min(16,Math.max(1,Math.ceil(foe.stats.hp/Math.max(1,outgoing))));
 const retaliations=turns-(member.stats.spe>=foe.stats.spe?1:0);
 const pressure=retaliations*incoming/member.stats.hp;
 return {steps:turns+.35*retaliations+.4+Math.min(6,pressure),
  win:outgoing<=0?0:Math.min(1,1/Math.max(1,pressure))};
}

function loopTeamSearch(plan,candidates,matchup,tick,captureSteps,candyRules){
 const {battles,steps,cash,drops}=plan;
 const townCount=drops.filter(drop=>drop.town).length;
 const townChance=candyRules?.chance??0;
 const spawn=1-(1-townChance)**townCount;
 const foes=battles.flatMap(battle=>battle.foes.map(foe=>({...foe,power:battle.power})));
 const rows=candidates.map(member=>({member,fights:foes.map(foe=>matchup(member,foe))}));
 function evaluate(fights){
  let at=0,time=steps,money=cash,reach=1,dropIndex=0,candyXp=0,townXp=0,berry=0;
  for(let index=0;index<=battles.length;index++){
   while(drops[dropIndex]?.after===index){
    const {xp,town,berries}=drops[dropIndex++];
    if(town)townXp+=xp*reach*townChance;
    else candyXp+=xp*reach;
    berry+=berries*reach;
   }
   const battle=battles[index];
   if(!battle)break;
   let cost=0,win=0;
   for(const {weight} of battle.foes){
    const fight=fights[at++];
    cost+=fight.steps*weight;
    win+=fight.win*weight;
   }
   time+=battle.count*(1.35+(cost+.65*(1-win))*battle.party+
    (battle.capture?(captureSteps+.5)*win:0));
   const wins=win**battle.party;
   money+=battle.count*battle.payout*wins;
   if(drops.length)reach*=wins**battle.count;
  }
  // The cooldown is checked when the next replay is generated.
  const wait=townCount?Math.max(0,Math.ceil(candyRules.minMs/(time*tick))-1):0;
  const fraction=1/(1+wait*spawn);
  const lap=(time+townCount*townChance*fraction)*tick/1000;
  const lapCandy=candyXp+townXp*fraction,perHour=3600/lap;
  return {lap,lapMoney:money,lapCandy,money:money*perHour,candy:lapCandy*perHour,berry:berry*perHour};
 }
 return score=>chooseLoopTeam(rows,evaluate,score);
}

function chooseLoopTeam(rows,evaluate,score){
 let best=[],result=null;
 const team=[],ids=new Set();
 let limits=0;
 while(team.length<6){
  let choice=null;
  for(const {member,fights} of rows){
   if(ids.has(member.mon.id)||(member.limits&limits))continue;
   const merged=fights.map((fight,i)=>{
    const previous=best[i];
    return !previous||fight.steps/Math.max(.04,fight.win)<previous.steps/Math.max(.04,previous.win)?fight:previous;
   });
   const estimate=evaluate(merged);
   const points=score(estimate);
   if(!choice||points>choice.points)choice={member,merged,estimate,points};
  }
  if(!choice)break;
  team.push(choice.member);
  limits|=choice.member.limits;
  ids.add(choice.member.mon.id);
  best=choice.merged;
  result=choice.estimate;
 }
 return result?{...result,team:team.map(entry=>entry.mon)}:null;
}

function mixedScore(rows){
 const peaks=mixedMetrics.map(key=>rows.reduce((max,row)=>Math.max(max,row[key]),0));
 return row=>100*mixedMetrics.reduce((sum,key,i)=>sum+(peaks[i]>0?row[key]/peaks[i]:0),0)/mixedMetrics.length;
}

function mixedLoops(maps){
 // Try specialist teams first, then balance the team using the same scale across maps.
 const startingScore=mixedScore(maps.flatMap(map=>map.estimates));
 for(const map of maps)map.estimates.push(map.search(startingScore));
 const score=mixedScore(maps.flatMap(map=>map.estimates));
 return maps.flatMap(({chapter,league,estimates})=>{
  const [best]=estimates.sort((a,b)=>score(b)-score(a));
  const points=score(best);
  return points>0?[{chapter,league,team:best.team,lap:best.lap,money:best.money,candy:best.candy,berry:best.berry,score:points}]:[];
 }).sort((a,b)=>b.score-a.score||a.chapter.index-b.chapter.index);
}

function personalLoops(model,player,{goal='money',mode,phase,season,tide}){
 const rules=model?.resourceGold,catalogue=model?.underground,roster=player?.resourceRoster;
 if(!rules||!catalogue||!roster?.mons?.length||!Number.isInteger(player.unlocked))return [];
 const mixed=goal==='mixed';
 const candyRules=goal==='candy'||mixed?model.resourceCandy:null;
 if((goal!=='money'&&!candyRules)||(mixed&&!model.resourceBerries))return [];
 const combat=(root.MegaUnderground||(typeof require==='function'?require('./underground.js'):null))?.combat;
 if(!combat)return [];
 const forms=new Map(),offline=mode==='offline',tick=offline?rules.offline:rules.online;
 const owned=roster.mons.flatMap(mon=>{
  const species=combat.ownedSpecies(catalogue,forms,mon.id);
  if(!species)return [];
  const fighter=combat.ownedFighter(catalogue,species,mon);
  return [{mon,limits:combat.teamLimits(model.pokemon,species,mon.id),fighter, strength:Object.values(fighter.stats).reduce((sum,v)=>sum+v,0)}];
 }).sort((a,b)=>b.strength-a.strength);
 const available=model.chapters.filter(ch=>ch.index<=player.unlocked&&Array.isArray(ch.gold));
 const latest=[...available].reverse().find(ch=>rules.regions.some(r=>r.key===ch.region));
 const byRegion=new Map(),foeCache=new Map(),fightCache=new Map();
 const regionBadges=new Map();
 const opened=new Set(available.map(ch=>ch.region));
 for(const chapter of available){
  if(chapter.index<player.unlocked&&chapter.gold.some(step=>step.kind==='gym'&&step.badge)){
   regionBadges.set(chapter.region,(regionBadges.get(chapter.region)||0)+1);
  }
 }
 const matchup=(member,foe)=>{
  const key=foe.id+'|'+foe.level+'|'+foe.power;
  if(!foeCache.has(key)){
   const fighter=combat.fighter(catalogue.species[foe.id],foe.level,foe.power,null,null,catalogue);
   fighter.stats.hp*=rules.hpBoost*Math.min(rules.hpMax,1+rules.hpScale*foe.level/100);
   foeCache.set(key,fighter);
  }
  if(!fightCache.has(member))fightCache.set(member,new Map());
  const fights=fightCache.get(member);
  if(!fights.has(key))fights.set(key,loopFight(member.fighter,foeCache.get(key),catalogue.chart,combat.damage));
  return fights.get(key);
 };
 const result=[];
 for(const chapter of available){
  const league=chapter.league?model.chapters.filter(ch=>ch.league&&ch.region===chapter.region):null;
  if(league&&(league[0]!==chapter||league.some(ch=>ch.index>player.unlocked||!Array.isArray(ch.gold))))continue;
  if(league&&offline&&league.at(-1).index===player.unlocked&&!(chapter.region==='kalos'&&player.kalosLeagueDone))continue;
  const key=roster.link?chapter.region===roster.link.to?'to':'from':'all';
  if(!byRegion.has(key)){
   const allowed=owned.filter(entry=>key==='all'||(entry.mon.region===roster.link.to)===(key==='to'));
   const distinct=new Map();
   for(const entry of allowed)if(!distinct.has(entry.mon.id))distinct.set(entry.mon.id,entry);
   byRegion.set(key,[...combat.teamShortlist([...distinct.values()],24,6)]);
  }
  const team=byRegion.get(key);
  if(!team.length)continue;
  const activeRegion=key==='from'?roster.link.from:latest?.region;
  const progress=rules.regions.findIndex(r=>r.key===activeRegion);
  const values=candyRules?.values[activeRegion]||candyRules?.values.kanto;
  const candy=values?{rules:candyRules,values,regions:opened,badges:regionBadges.get(activeRegion)||0,
   byId:Object.fromEntries(values.map(row=>[row.id,row.xp]))}:null;
  const plan=loopPlan(model,league||[chapter],{phase,season,tide},offline,progress,player.unlocked,candy,mixed);
  const pays=plan.cash>0||plan.battles.some(battle=>battle.payout>0);
  if(!((goal!=='candy'&&pays)||(candyRules&&plan.drops.length)))continue;
  const search=loopTeamSearch(plan,team,matchup,tick,offline?rules.capture:0,candyRules);
  if(mixed){
   result.push({chapter,league:!!league,search,estimates:mixedMetrics.map(key=>search(row=>row[key]))});
   continue;
  }
  const estimate=search(row=>row[goal]);
  if(estimate[goal]<=0)continue;
  const {lap,team:members,money,candy:xp,lapMoney,lapCandy}=estimate;
  result.push({chapter,league:!!league,lap,team:members,...(goal==='money'?{money,lapMoney}:{candy:xp,lapCandy})});
 }
 if(mixed)return mixedLoops(result);
 return result.sort((a,b)=>b[goal]-a[goal]||a.chapter.index-b.chapter.index);
}

function conditions(model,now,goal,mode){
 const tideMs=model.resourceBerries?.tideMs;
 return {goal,mode,phase:root.MegaGame.phase(now),season:root.MegaGame.gameSeason(now).key,
  tide:tideMs?Math.floor(now/tideMs)%2===0:null};
}
let resourcePlanCache;
function plan(current,progress,options){
 if(resourcePlanCache?.current!==current||resourcePlanCache?.progress!==progress)resourcePlanCache={current,progress,plans:new Map()};
 const {plans}=resourcePlanCache,key=JSON.stringify(options);
 if(!plans.has(key)){
  const task=new Promise((resolve,reject)=>{
   const worker=new Worker('underground.js');
   const finish=(value,error)=>{
    clearTimeout(timeout);
    worker.terminate();
    if(error)reject(Error('Resource loop estimate unavailable'));
    else resolve(value);
   };
   const timeout=setTimeout(()=>finish(null,true),15000);
   worker.onmessage=({data})=>finish(data.plan,data.error||!Array.isArray(data.plan));
   worker.onerror=event=>{event.preventDefault();finish(null,true);};
   try{
    const {chapters,resourceGold,resourceCandy,resourceBerries,habitats,evolutions,underground,pokemon}=current;
    const {resourceRoster,unlocked,kalosLeagueDone}=progress;
    worker.postMessage({kind:'resource',model:{chapters,resourceGold,resourceCandy,resourceBerries,habitats,evolutions,underground,pokemon},
     player:{resourceRoster,unlocked,kalosLeagueDone},options});
   }catch{finish(null,true);}
  });
  plans.set(key,task);
  task.catch(()=>plans.delete(key));
 }
 return plans.get(key);
}

const api={berryLoops,personalLoops,conditions,plan};
root.MegaResourceLoop=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
