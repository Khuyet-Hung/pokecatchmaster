// Read bounded data literals from the public game bundle; never execute game code.
const G=require('../extension/game-model.js');
function literalAt(source,start){
 if(start<0)throw Error('Không tìm thấy cấu hình Legendary.');
 const stack=[],opens='{[(',closes='}])';let quote='',escaped=false;
 for(let index=start;index<source.length&&index-start<14000000;index++){
  const char=source[index];
  if(quote){if(escaped)escaped=false;else if(char==='\\')escaped=true;else if(char===quote)quote='';continue;}
  if(['"',"'",'`'].includes(char)){quote=char;continue;}
  if(opens.includes(char))stack.push(char);
  else if(closes.includes(char)){
   if(opens.indexOf(stack.pop())!==closes.indexOf(char))throw Error('Cấu hình Legendary không cân bằng.');
   if(!stack.length)return G.literal(source.slice(start,index+1));
  }
 }
 throw Error('Không đọc được cấu hình Legendary.');
}
const formNames={38601:'Deoxys (Attack)',38602:'Deoxys (Defense)',38603:'Deoxys (Speed)',48701:'Giratina (Origin)',
 49201:'Shaymin (Sky)',64101:'Tornadus (Therian)',64201:'Thundurus (Therian)',64501:'Landorus (Therian)',
 64601:'Black Kyurem',64602:'White Kyurem',64801:'Meloetta (Pirouette)',64901:'Genesect (Douse)',64902:'Genesect (Shock)',
 64903:'Genesect (Burn)',64904:'Genesect (Chill)',72001:'Hoopa (Unbound)'};
function buildCaptureCatalog(source,language,model){
 const dictionary={};
 for(const match of language.matchAll(/(?:I18N\s*(?:\[\s*["']en["']\s*\]|\.en)\s*=\s*|I18N\s*\|\|\s*\{\}\)\.en\s*=\s*)\{/g)){
  const values=literalAt(language,match.index+match[0].lastIndexOf('{'));
  for(const [key,value] of Object.entries(values||{}))if(typeof value==='string')dictionary[key]=value;
 }
 const translate=value=>dictionary[value]||value||'';
 const match=source.match(/\[\{id:145,weather:["']storm["'],hp:/);
 const zones=literalAt(source,match?.index??-1);
 if(!Array.isArray(zones)||!zones.some(zone=>zone?.id===384))throw Error('Danh sách Legendary thiếu Rayquaza.');
 const worldMatch=source.match(/\{id:493,wb:!0,arena:/);
 const worldBoss=literalAt(source,worldMatch?.index??-1);
 const rows=new Map();
 const add=(zone,type='capture',id=zone.id)=>{
  const name=formNames[id]||model.names[id]||G.R.legendary.find(mon=>mon.megaId===id)?.name;
  if(!Number.isInteger(id)||!name||!G.REGIONS[zone.region])throw Error('Không nhận diện được Legendary '+id+'.');
  const location=translate(zone.zone),aliases=[id===150?'mewto':null,id===493?'arcues':null].filter(Boolean);
  rows.set(id,{id:(type==='mega_legendary'?'legendary:':'capture:')+id,name,kind:'legendary',pokemon_id:id,region:G.REGIONS[zone.region],location,encounter_type:type,
   search_text:[name,location,zone.zone,zone.title&&translate(zone.title),zone.near&&translate(zone.near),...aliases,'#'+id].filter(Boolean).join(' ')});
 };
 for(const zone of zones.filter(Boolean)){
  if(!zone.id||zone.mega||zone.nocatch)continue;
  add(zone);
  for(const form of zone.forms||[])if(form!==zone.id)add(zone,'capture',form);
 }
 // Two source map expressions expand real encounter variants, not arbitrary code.
 const genesect=zones.find(zone=>zone?.id===649);
 if(genesect&&source.includes('id:64901+'))for(const id of [64901,64902,64903,64904])add(genesect,'capture',id);
 const landorus=zones.find(zone=>zone?.id===645);
 if(landorus&&/id:\w+\*100\+1,title:["']Reflet du Miroir Sacré/.test(source))for(const id of [64101,64201,64501])add(landorus,'capture',id);
 add(worldBoss,'world_boss');
 const megaMatch=source.match(/\[\{mega:!0,zone:/);
 const megas=literalAt(source,megaMatch?.index??-1);
 if(!Array.isArray(megas)||megas.length!==8)throw Error('Không đọc được nhóm Mega Legendary.');
 for(const mega of megas)add(mega,'mega_legendary');
 const roamingMatch=source.match(/\bROAMING:\{/);
 const roaming=literalAt(source,roamingMatch?roamingMatch.index+roamingMatch[0].lastIndexOf('{'):-1);
 if(!Array.isArray(roaming?.GROUPS))throw Error('Không đọc được Legendary lang thang.');
 for(const group of roaming.GROUPS)for(const id of group.ids||[]){
  if(rows.has(id))continue;
  const region=group.regions?.[0];add({id,region,zone:'Roaming · '+G.REGIONS[region]},'roaming');
 }
 for(const id of [150,384,493])if(!rows.has(id))throw Error('Thiếu boss cần thiết '+id+'.');
 return [...rows.values()].sort((a,b)=>a.pokemon_id-b.pokemon_id);
}
module.exports={literalAt,buildCaptureCatalog};
