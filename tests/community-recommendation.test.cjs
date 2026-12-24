const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
test('personal score adds exact normal/Shiny ownership and reacts to local sync',()=>{
 let saved={ok:true,mons:[{id:25,normal:1,shiny:0},{id:71501,normal:0,shiny:1}]};
 const context={player:()=>saved,window:{addEventListener(){}}};
 context.MegaI18n=require('../extension/i18n.js');
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/community-team.js'),'utf8')+';globalThis.teams=MegaCommunityTeams;',context);
 const team=context.teams;
 assert.equal(team.ownedCount([{id:25,shiny:false},{id:25,shiny:true},{id:71501,shiny:false},{id:71501,shiny:true}]),2);
 const posts=[{id:'strong',team:[{id:1,shiny:false}],rating_count:10,rating_average:5},
  {id:'owned',team:[{id:25,shiny:false},{id:71501,shiny:true}],rating_count:0}];
 assert.equal(team.recommend(posts)[0].id,'owned');
 assert.equal(team.recommend(posts)[0].recommendation_score,5.5);
 saved={ok:false};assert.equal(team.ownedCount(posts[1].team),null);assert.equal(team.recommend(posts)[0].id,'strong');
 saved={ok:true,mons:[]};assert.equal(team.ownedCount(posts[1].team),0);assert.equal(team.recommend(posts)[0].id,'strong');
 assert.ok(!Object.hasOwn(posts[0],'recommendation_score'),'ranking does not mutate server records');
});
