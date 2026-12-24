// Explicit replacement seed. Reads public game literals without executing game code.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const G=require('../extension/game-model.js'),{literalAt}=require('./community-catalog.cjs');
const reference=require('./community-reference.js'),dex=require('../extension/pokedex-reference.js').pokemon;
const byId=new Map(dex.map(mon=>[mon.id,mon]));
const root=path.join(__dirname,'../supabase/fixtures');
const quote=value=>"'"+String(value).replaceAll("'","''")+"'";
const userId=n=>'b41c2026-1215-4000-8000-'+String(n).padStart(12,'0');
const postId=n=>'8f152026-1215-4000-8000-'+String(n).padStart(12,'0');
async function main(){
 const sourcePath=process.argv[2];
 const source=sourcePath?fs.readFileSync(sourcePath,'utf8'):await (async()=>{
  const boot=G.findBootAssets(await(await fetch('https://pokecatch-online.app/boot.js')).text());
  if(!G.allowedAsset(boot.app,'app'))throw Error('Unknown source');
  return (await fetch(boot.app)).text();
 })();
 const literal=key=>{const p=source.indexOf(key);assert.ok(p>=0,key);return literalAt(source,p+key.length);};
 const bases=literal('POKEDEX='),moves=literal('a.MOVES='),chart=literal('a.TYPE_CHART=');
 const evolutions=literal('a.EVOLUTIONS='),parent=new Map();
 for(const [from,steps] of Object.entries(evolutions))for(const step of steps)if(!parent.has(step.to))parent.set(step.to,Number(from));
 parent.set(233,137);parent.set(474,233);
 const signature=literal('SIGNATURE_POWER:'),overrides=literal('MOVE_POWER_OVERRIDES:'),multi=literal('MULTI_HIT:'),blacklist=new Set(literal('MOVE_BLACKLIST:'));
 const tipStart=source.indexOf('he={',1400000);assert.ok(tipStart>0,'Review tip-table location when the game build changes');
 const tips=literalAt(source,tipStart+3);
 const zones=literalAt(source,source.search(/\[\{id:145,weather:/)).filter(Boolean);
 const megas=literalAt(source,source.search(/\[\{mega:!0,zone:/));
 const world=literalAt(source,source.search(/\{id:493,wb:!0,arena:/));
 const baseMap=new Map(bases.map(x=>[x.id,x]));
 const power=key=>{
  const raw=signature[key]??overrides[key]??moves[key]?.power??0,hits=multi[key];
  return hits==null?raw:Array.isArray(hits)?hits.reduce((a,b)=>a+b,0):hits==='2-5'?raw*3.1:raw*hits;
 };
 const eff=(type,types)=>Math.min(4,types.reduce((v,t)=>v*(chart[type]?.[t]??1),1));
 const stats=mon=>Object.fromEntries(Object.entries(mon.stats).map(([k,v])=>[k,k==='hp'?2*v+110:2*v+5]));
 const ownMoves=mon=>{
  const raw=[],seen=new Set();let id=mon.baseId||mon.id;
  // Game merges level-up moves from evolution ancestors. No assumed TMs or mainline move sets.
  while(baseMap.has(id)&&!seen.has(id)){
   seen.add(id);raw.push(...baseMap.get(id).learn.filter(([,key])=>id!==671||key!=='moonblast'));
   if(id===669)raw.push([36,'giga-drain'],[54,'energy-ball']);id=parent.get(id);
  }
  return [...new Set(raw.filter(([lv,key])=>lv<=100&&!blacklist.has(key)&&power(key)>0).map(([,key])=>key))];
 };
 const attack=(att,def,only)=>{
  const a=stats(att),d=stats(def);
  return (only?[only]:ownMoves(att)).filter(key=>moves[key]).map(key=>{
   const m=moves[key],p=power(key),accuracy=(100-20*Math.min(1,Math.max(0,p-40)/110))/100;
   const effectiveness=eff(m.type,def.types);
   const expected=((42*p*(m.cat==='phys'?a.atk:a.spa)/Math.max(1,m.cat==='phys'?d.def:d.spd)/50)+2)*accuracy*(att.types.includes(m.type)?1.5:1)*effectiveness;
   return {key,type:m.type,expected,effectiveness,power:p};
  }).sort((a,b)=>b.expected-a.expected)[0]||{key:'',type:'',expected:0,effectiveness:0,power:0};
 };
 const records=[];
 for(const [bossIndex,stage] of reference.captures.entries()){
  const boss=byId.get(stage.pokemon_id);assert.ok(boss,stage.name);
  const zone=megas.find(x=>x.id===boss.id)||zones.find(x=>x.id===boss.id||x.forms?.includes(boss.id))||(boss.id===493?world:null)||{};
  const originalTips=zone.tips||tips[boss.id]||tips[boss.baseId]||[];
  const supported=mon=>mon&&mon.baseId!==boss.baseId&&mon.id!==boss.id&&ownMoves(mon).length&&mon.id!==132&&attack(mon,boss).expected>0;
  const pool=dex.filter(supported);
  const scores=new Map();
  function score(mon){
   if(scores.has(mon.id))return scores.get(mon.id);
   const dealt=attack(mon,boss),incoming=attack(boss,mon);
   const counter=zone.counter&&eff(moves[zone.counter]?.type,mon.types)>0?attack(boss,mon,zone.counter):incoming;
   const burst=zone.burst&&eff(moves[zone.burst]?.type,mon.types)>0?attack(boss,mon,zone.burst):incoming;
   const hurt=Math.max(1,incoming.expected/6+.3*counter.expected+6/8*burst.expected);
   const result=dealt.expected*(stats(mon).hp*2.5/hurt);scores.set(mon.id,result);return result;
  }
  const ranked=pool.slice().sort((a,b)=>score(b)-score(a)||a.id-b.id);
  const preferred=originalTips.map(id=>byId.get(id)).filter(supported);
  const ordinary=[...preferred,...ranked].filter(mon=>!mon.legendary&&!mon.mega);
  const unique=mons=>mons.filter((m,i,all)=>all.findIndex(x=>x.baseId===m.baseId)===i);
  const normals=unique(ordinary);
  const plain=normals.slice(0,6);
  const legend=preferred.find(mon=>mon.legendary&&!mon.mega)||ranked.find(mon=>mon.legendary&&!mon.mega);
  // Prefer the game's explicit Mega tip. Otherwise evaluate legal Mega forms from its suggested families.
  const tipBases=new Set(preferred.map(x=>x.baseId));
  const mega=preferred.find(mon=>mon.mega&&!mon.legendary)||
   ranked.find(mon=>mon.mega&&!mon.legendary&&tipBases.has(mon.baseId))||
   ranked.find(mon=>mon.mega&&!mon.legendary);
  const stronger=unique([mega,legend,...normals]).slice(0,6);
  for(const [variant,team] of [plain,stronger].entries()){
   assert.equal(team.length,6,stage.name);
   assert.ok(team.filter(x=>x.legendary).length<=1);
   assert.ok(team.filter(x=>x.mega).length<=1);
   assert.equal(new Set(team.map(x=>x.id)).size,6);
   const lead=team[0].name;
   const names=[
    [stage.name+' - đội thường dễ ghép','Thử '+stage.name+' với '+lead],
    ['Đội sáu con cho '+stage.name,lead+' dẫn đội đánh '+stage.name],
    ['Không cần Mega vẫn có đội đánh '+stage.name,stage.name+' - dành slot cho '+lead],
    ['Ghép đội thường đi '+stage.name,'Đánh '+stage.name+' cùng '+lead],
    [stage.name+' - ưu tiên sống lâu hơn',lead+' và một slot Legendary cho '+stage.name],
    ['Đội tham khảo để thử sức '+stage.name,stage.name+' - thêm Mega cho đủ lực']
   ];
   const details=team.map(mon=>({id:mon.id,name:mon.name,mega:mon.mega,legendary:mon.legendary,...attack(mon,boss),officialTip:originalTips.includes(mon.id)}));
   const lines=[
    variant?'Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.':'Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.',
    originalTips.length?'Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.':'Chọn theo hệ, chỉ số và chiêu học của boss trong PokeCatch.',
    'Tham khảo ở Lv.100. '+team.map(mon=>mon.name+': '+attack(mon,boss).key).join('; ')+'.',
    'Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.',
    boss.id===493?'Arceus ở đây là lượt thu phục World Boss hệ Normal trong danh mục; cần hoàn thành điều kiện mở trận của game.':zone.burst?'Lưu ý chiêu bùng nổ của boss: '+zone.burst+'.':'',
    'Đội hình tham khảo khởi tạo từ dữ liệu game '+reference.build+', chưa có kết quả thực chiến hoặc đánh giá người chơi.'
   ].filter(Boolean);
   records.push({id:postId(records.length+1),author:userId((bossIndex*2+variant)%16+1),stage:stage.id,boss:stage.name,title:names[bossIndex%names.length][variant],notes:lines.join('\n'),variant:variant?'mega-legendary':'ordinary',team:team.map((m,i)=>({id:m.id,name:m.name,shiny:false,build:'',slot:i+1})),analysis:details,tipSource:zone.tips?'MEGA_ZONES.tips':originalTips.length?'ELITE_TIPS':'game combat data'});
  }
 }
 assert.equal(records.length,reference.captures.length*2);
 const data={build:reference.build,source:'https://pokecatch-online.app/bundle/app.'+reference.build+'.js',method:'Game-native boss tips, filtered to six distinct species and at most one Legendary/Mythical and one Mega/Primal. Supplemental Mega choices use level-up moves including evolution ancestors and an approximate Lv100 damage/survival score. Not a battle simulation or a win guarantee.',records};
 fs.mkdirSync(root,{recursive:true});
 fs.writeFileSync(path.join(root,'community-starter.json'),JSON.stringify(data,null,2)+'\n');
 let sql='-- USER-AUTHORIZED FULL COMMUNITY CONTENT REPLACEMENT.\n-- Preserves boss catalogue and existing authentication accounts. Creates no ratings.\nbegin;\n';
 sql+="do $$ begin if (select count(*) from public.community_stages where active and kind='legendary')<>"+reference.captures.length+" then raise exception 'Boss catalogue changed; review the seed before replacing data.';end if;end $$;\n";
 sql+='delete from community_private.posts;\ndelete from community_private.actions;\n';
 for(let n=1;n<=16;n++)sql+="insert into auth.users(id) values("+quote(userId(n))+") on conflict(id) do nothing;\n";
 sql+='insert into community_private.posts(id,author_id,stage_id,title,game_version,notes,team) values\n';
 sql+=records.map(r=>'('+[r.id,r.author,r.stage,r.title,reference.build,r.notes,JSON.stringify(r.team)].map(quote).join(',')+'::jsonb)').join(',\n')+';\n';
 sql+="do $$ begin if (select count(*) from community_private.posts)<>"+records.length+" or exists(select 1 from community_private.ratings) or exists(select 1 from community_private.reports) then raise exception 'Replacement validation failed';end if;end $$;\ncommit;\n";
 fs.writeFileSync(path.join(root,'replace-community-starter.sql'),sql);
 console.log(JSON.stringify({bosses:reference.captures.length,teams:records.length,ratings:0,bytes:sql.length,examples:records.filter(r=>['capture:150','legendary:73841','capture:493'].includes(r.stage)).map(r=>({boss:r.boss,title:r.title,team:r.team.map(x=>x.name)}))},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1});
