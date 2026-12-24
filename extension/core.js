/* Independent data model. No game code or API credentials are used. */
(function (root) {
  'use strict';
  const SOURCE = 'https://pokecatch-mega-vn.netlify.app/';
  const GAME = 'https://pokecatch-online.app/';
  const HOUR = 3600000;
  const REGIONS = ['Kanto','Johto','Hoenn','Sinnoh','Kalos','Any Region'];
  const WEATHER = ['Thunderstorm','Blizzard','Gale','Rain','Snow','Breeze','Clear','Fog','None','Any'];
  const TYPES = ['Normal','Fire','Water','Electric','Grass','Ice','Fighting','Poison','Ground','Flying','Psychic','Bug','Rock','Ghost','Dragon','Dark','Steel','Fairy'];
  const clean = s => String(s ?? '').replace(/\uFE0F/g,'').replace(/\s+/g,' ').trim();
  const linesOf = text => String(text || '').split(/\r?\n/).map(clean).filter(Boolean);
  const normalizeName = s => clean(s).replace(/^[\s✓✨★]+|[\s✓✨★]+$/gu,'');
  const regionOf = s => REGIONS.find(r => new RegExp('\\b'+r+'\\b','i').test(s || '')) || '';
  const weatherOf = s => WEATHER.find(w => new RegExp('\\b'+w+'\\b','i').test(s || '')) || '';
  const keyOf = s => normalizeName(s).toLowerCase();
  const defaults = () => ({version:1,events:[],catalog:{},rankings:[],imports:{},owned:{},favorites:{},notes:{},settings:{theme:'light',accent:'#007e80',lead:5,alerts:false,favoritesOnly:false,skipOwned:true,timezone:'Asia/Ho_Chi_Minh'}});
  const idOf = e => [keyOf(e.name),Number(e.start),e.category||'raid'].join('|');
  const validEvent = e => e && typeof e.name==='string' && e.name.trim() && Number.isFinite(e.start) && Number.isFinite(e.end) && e.end>e.start;
  function event(e) {
    if(!e||typeof e!=='object')return null;
    const value = { name: normalizeName(e.name), start:Number(e.start), end:Number(e.end), category:e.category || 'raid', stone:clean(e.stone), location:clean(e.location), region:clean(e.region)||regionOf(e.location), weather:clean(e.weather), source:clean(e.source)||'manual' };
    value.id=idOf(value);
    return validEvent(value)?value:null;
  }
  function dedupeEvents(events) {
    const m=new Map();
    for(const e of events || []) {const x=event(e);if(x)m.set(x.id,x);}
    return [...m.values()].sort((a,b)=>a.start-b.start||a.name.localeCompare(b.name));
  }
  function parseRange(text, captured=Date.now(), offset=420) {
    const m=String(text).match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s*(?:[·,]\s*)?(\d{1,2}):(\d{2})\s*[–—-]\s*(?:(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s*)?(\d{1,2}):(\d{2})/);
    if(!m)return null;
    const [,d,mo,yr,h,min,d2,mo2,yr2,h2,min2]=m;
    if(+d<1||+d>31||+mo<1||+mo>12||+h>23||+min>59||+h2>23||+min2>59)return null;
    const local=new Date(captured+offset*60000);
    let year=yr?+yr:local.getUTCFullYear();
    let start=Date.UTC(year,+mo-1,+d,+h,+min)-offset*60000;
    if(!yr&&start<captured-180*24*HOUR){year++;start=Date.UTC(year,+mo-1,+d,+h,+min)-offset*60000;}
    if(!yr&&start>captured+180*24*HOUR){year--;start=Date.UTC(year,+mo-1,+d,+h,+min)-offset*60000;}
    let end=Date.UTC(yr2?+yr2:year,mo2?+mo2-1:+mo-1,d2?+d2:+d,+h2,+min2)-offset*60000;
    if(d2 && end<start&&!yr2)end=Date.UTC(year+1,+mo2-1,+d2,+h2,+min2)-offset*60000;
    if(!d2&&end<=start)end+=24*HOUR;
    return end>start?{start,end}:null;
  }
  function parseRaid(row, captured, offset) {
    const ls=linesOf(row.text), stamp=parseRange(row.text,captured,offset);
    if(!stamp)return null;
    let name=normalizeName(row.name || '');
    const line=ls.find(l=>name&&l.includes(name)&&l.includes('('));
    const stone=line?.match(/\(([^)]+)\)/)?.[1]||'';
    if(!name&&line)name=normalizeName(line.split('(')[0]);
    if(!name)return null;
    const location=ls.filter(l=>REGIONS.some(r=>l.startsWith(r+' -'))).join(' / ');
    const weather=ls.map(weatherOf).find(Boolean)||'';
    return event({name,stone,location,weather,...stamp,category:'raid',source:'Mega VN'});
  }
  function parseCatalog(row, category) {
    const name=normalizeName(row.name);if(!name)return null;
    const ls=linesOf(row.text), rank=ls.map(l=>l.match(/^(?:.*?\s)?#(\d{1,2})$/)?.[1]).find(Boolean);
    const stone=ls.find(l=>/^(?:Meteor|(?:Shiny )?[A-Za-z][A-Za-z\s-]*(?:ite(?: [XY])?|Orb))$/i.test(l) && !l.includes('Mega '))||'';
    const location=ls.filter(l=>REGIONS.some(r=>l.includes(r+' -'))).map(l=>l.replace(/^📍\s*/u,'').split(' · HP')[0]).slice(0,10);
    const stats={};for(let i=0;i<ls.length-1;i++)if(['HP','ATK','DEF','SPA','SPD','SPE','BST'].includes(ls[i])&&/^\d+$/.test(ls[i+1]))stats[ls[i]]=+ls[i+1];
    const rates={};for(let i=0;i<ls.length-1;i++)if(/^(Tổng|Đá Thường|Đá Shiny)/.test(ls[i])&&/%/.test(ls[i+1]))rates[ls[i].replace('✨','').trim()]=ls[i+1];
    const condition=ls.filter(l=>/Any time|Rơi khi gặp|\bDay\b|\bNight\b|Team Spot|cooldown|Mở lại:|Đang có|Đang ban|24\/7/i.test(l)).filter(l=>l.length<350).slice(0,6);
    let status=ls.find(l=>/Có thể nhận|Chưa đến giờ|Đang mở bây giờ|Đã hết thời gian|Thứ 3 tới|Tuần #/.test(l))||'';
    const headerEnd=ls.findIndex(l=>l.includes('Lv. 100')||l==='HP');
    const types=category==='legendary'?ls.slice(0,headerEnd<0?7:headerEnd).filter(l=>TYPES.includes(l)):[];
    const moveStart=ls.findIndex(l=>l==='Chiêu thức:'||l==='Chiêu thức');
    const moveEnd=ls.findIndex((l,i)=>i>moveStart&&/Điểm yếu|ĐIỂM YẾU/i.test(l));
    const moves=moveStart>=0?ls.slice(moveStart+1,moveEnd<0?moveStart+7:moveEnd).slice(0,10):[];
    const matchups={};let current='';
    for(const line of ls){if(/^(Nhận|Kháng|Miễn nhiễm) ×/i.test(line)){current=line.replace(/:$/,'');matchups[current]=[];}else if(current&&TYPES.includes(line))matchups[current].push(line);else if(current)current='';}
    return {name,category,stone,location,region:regionOf(location.join(' ')),weather:ls.map(weatherOf).find(Boolean)||'',rank:rank?Number(rank):null,stats,rates,condition,status,types,moves,matchups,captured:Date.now(),source:'Mega VN'};
  }
  function parseRanking(row) {
    const ls=linesOf(row.text), n=ls.find(l=>/^#\d+$/.test(l));if(!n||!row.name)return null;
    return {name:normalizeName(row.name),rank:+n.slice(1),category:ls.find(l=>['Raid 1h','Map Loop','Geode / Shop','Legendary Raid','Underground'].includes(l))||'',types:ls.filter(l=>TYPES.includes(l)),rarity:ls.find(l=>['Common','Uncommon','Rare','Epic','Legendary','Supreme'].includes(l))||''};
  }
  function applySnapshot(state,snap) {
    const s=Object.assign(defaults(),state), cat=snap.category;
    const capture=Number(snap.captured)||Date.now();
    let events=[];
    if(cat==='raid'){
      events=(snap.rows||[]).map(r=>parseRaid(r,capture,snap.offset)).filter(Boolean);
      // Keep other sources, and merge horizon imports by event identity. Deleted predictions may remain until expiry.
      s.events=dedupeEvents([...s.events.filter(e=>e.end>capture-24*HOUR),...events]);
      for(const e of events){const k=keyOf(e.name);s.catalog[k]={...s.catalog[k],name:e.name,category:'raid',stone:e.stone,location:[e.location].filter(Boolean),weather:e.weather,source:'Mega VN'};}
    }
    if(['raid','loop','legendary'].includes(cat))for(const raw of snap.catalog||[]){const entry=parseCatalog(raw,cat);if(entry){entry.captured=capture; const k=keyOf(entry.name);const old=s.catalog[k]||{};s.catalog[k]={...old,...entry,stone:entry.stone||old.stone||'',location:entry.location.length?entry.location:old.location||[],weather:entry.weather||old.weather||''};}}
    if(cat==='ranking')s.rankings=(snap.rows||[]).map(parseRanking).filter(Boolean).sort((a,b)=>a.rank-b.rank);
    s.imports[cat]={at:capture,count:cat==='raid'?events.length:cat==='ranking'?s.rankings.length:(snap.catalog||[]).length,build:clean(snap.build),source:'Mega VN'};
    return s;
  }
  const unescapeICS=s=>String(s||'').replace(/\\[nN]/g,'\n').replace(/\\([,;\\])/g,'$1');
  function icsDate(value,params='') {
    const m=value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z|[+-]\d{4})?$/);if(!m)return NaN;
    const [,y,mo,d,h,mi,se,z]=m;let t=Date.UTC(+y,+mo-1,+d,+h,+mi,+(se||0));
    if(z==='Z')return t;
    if(z&&/^[+-]/.test(z)){const offset=(+z.slice(1,3)*60+ +z.slice(3))*60000;return t-(z[0]==='+'?offset:-offset);}
    const tz=params.match(/TZID=([^;:]+)/)?.[1];
    if(tz&&tz!=='Asia/Ho_Chi_Minh'&&tz!=='Asia/Bangkok'&&tz!=='Etc/UTC'&&tz!=='UTC')return NaN;
    return t-((tz==='Etc/UTC'||tz==='UTC')?0:420)*60000;
  }
  function parseICS(raw) {
    const blocks=String(raw).replace(/\r?\n[ \t]/g,'').match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g)||[];
    return dedupeEvents(blocks.map(b=>{
      const f={};for(const l of b.split(/\r?\n/)){const at=l.indexOf(':');if(at<0)continue;const left=l.slice(0,at),name=left.split(';')[0];f[name]={params:left,value:unescapeICS(l.slice(at+1))};}
      const desc=f.DESCRIPTION?.value||'',title=f.SUMMARY?.value||'', loc=f.LOCATION?.value||'', match=title.match(/((?:Mega|Primal)\s+[A-Za-z0-9 -]+?)(?=\s*\(|\s*[·–—]|$)/i);
      const name=normalizeName(match?.[1]||title);
      const start=icsDate(f.DTSTART?.value||'',f.DTSTART?.params||'');const end=f.DTEND?icsDate(f.DTEND.value,f.DTEND.params):start+HOUR;
      return event({name,start,end,location:loc||desc.split('\n').find(l=>regionOf(l))||'',stone:title.match(/\(([^)]+)\)/)?.[1]||'',weather:weatherOf(desc+' '+title),source:'ICS',category:'raid'});
    }).filter(Boolean));
  }
  function stats(s,now=Date.now()) {const entries=Object.values(s.catalog||{});return {active:s.events.filter(e=>e.start<=now&&e.end>now).length,upcoming:s.events.filter(e=>e.start>now).length,owned:entries.reduce((n,e)=>n+Number(!!s.owned[keyOf(e.name)]?.normal)+Number(!!s.owned[keyOf(e.name)]?.shiny),0),total:entries.length*2};}
  function dueEvents(s,now=Date.now(),sent={}) {if(!s.settings.alerts)return []; const lead=Math.min(60,Math.max(0,Number(s.settings.lead)||0))*60000;
    return s.events.filter(e=>validEvent(e)&&e.start<=now+lead&&e.start>now-90000&&e.end>now&&!sent[e.id]&&(!s.settings.favoritesOnly||s.favorites[keyOf(e.name)])&&(!s.settings.skipOwned||!(s.owned[keyOf(e.name)]?.normal&&s.owned[keyOf(e.name)]?.shiny)));
  }
  root.MegaCore={SOURCE,GAME,HOUR,REGIONS,WEATHER,clean,keyOf,normalizeName,defaults,event,dedupeEvents,parseRange,parseRaid,parseCatalog,parseRanking,applySnapshot,parseICS,stats,dueEvents};
  if(typeof module!=='undefined')module.exports=root.MegaCore;
})(typeof globalThis!=='undefined'?globalThis:this);
