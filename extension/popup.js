'use strict';
var extensionAPI=globalThis.browser||globalThis.chrome;
const G=MegaGame,$=id=>document.getElementById(id);
const {t,legacy}=MegaI18n;
const keys=['megadesk_game_player','megadesk_game_model','megadesk_game_status','megadesk_v2'];
let tab='raid',data={},loaded=false,loadId=0;
const gameOrigin='https://pokecatch-online.app/';
let settingsLayout='',pendingSettings=Promise.resolve();
function node(tag,text='',className=''){
 const element=document.createElement(tag);
 element.textContent=text;
 element.className=className;
 return element;
}
function popupImage(url,className){
 const image=node('img','',className);
 image.alt='';
 image.referrerPolicy='no-referrer';
 if(className==='popup-avatar')image.crossOrigin='anonymous';
 image.onload=()=>{
  image.setAttribute('data-loaded','');
  if(className!=='popup-avatar')return;
  try{
   const canvas=document.createElement('canvas');
   canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
   const context=canvas.getContext('2d');
   context.drawImage(image,0,0);
   const fit=MegaVisual.spriteFit(context.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height,
    {pokemon:url.startsWith(gameOrigin+'assets/pokemon/')});
   if(fit)Object.assign(image.style,fit,{objectFit:'fill'});
  }catch{/* The original image still fits inside its frame. */}
 };
 image.onerror=()=>{image.hidden=true;};
 image.src=url;
 return image;
}
function mapImages(model,location){
 const art=G.mapArtFor(model,location);
 const name=String(location.place||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
 const fallback=MegaMapReference.locations[location.chapter+':'+name];
 const scene=art.scene||(fallback?'assets/bg/scenes/'+fallback:null);
 const portrait=art.portrait||MegaMapReference.portraits[location.chapter]||art.gym;
 const leader=portrait?.sprite&&/^[\w-]+$/.test(portrait.sprite)?gameOrigin+'assets/trainers/still/'+portrait.sprite+'.png'
  :portrait?.pokemon?MegaVisual.sprite(portrait.pokemon,portrait.shiny):null;
 return {background:scene?gameOrigin+scene:null,leader};
}
function row(label,title,sub,images={}){
 const element=node('div','','popup-row');
 const name=node('strong',title,'popup-row-title');
 name.title=title;
 const text=node('div','','popup-row-copy');
 text.append(node('span',label,'popup-row-label'),name,node('span',sub,'popup-row-sub'));
 if(images.background)element.append(popupImage(images.background,'popup-map-art'));
 if(images.avatar){
  const frame=node('span','','popup-avatar-frame');
  frame.append(popupImage(images.avatar,'popup-avatar'));
  element.append(frame);
 }
 element.append(text);
 return element;
}
function raidRow(event,model,prefs,label,sub){
 const location=/^(?:Chapter|Ch\.)\s+(\d+) · (.+)$/.exec(event.location||'');
 const prefix=event.region?event.region+' ':'';
 const route=location?.[2]||event.location||'';
 const place=prefix&&route.startsWith(prefix)?route.slice(prefix.length):route;
 const map=prefs.settings?.graphics!==false?mapImages(model,{chapter:Number(location?.[1]),place,region:event.region,scene:event.megaId===74481?'kalos-tour-maitrise':null}):{};
 return row(label,event.name,sub,{background:map.background,avatar:prefs.settings?.graphics!==false?MegaVisual.sprite(event.megaId,event.shinyOnly):null});
}
function timeLabel(ms,now,zone){
 const options={timeZone:zone,day:'2-digit',month:'2-digit'};
 const date=new Intl.DateTimeFormat(MegaI18n.locale(),options);
 const time=new Intl.DateTimeFormat(MegaI18n.locale(),{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ms);
 return date.format(ms)===date.format(now)?time:time+' '+date.format(ms);
}
function raidPreview(model,prefs,now,when){
 const events=[...G.makeRaidEvents(model,now,168),...(prefs.manual||[])]
  .filter(event=>Number.isFinite(event.start)&&event.end>now)
  .sort((a,b)=>a.start-b.start);
 const active=events.filter(event=>event.start<=now);
 const next=events.find(event=>event.start>now);
 const result=[];
 for(const event of active.slice(0,2))result.push(raidRow(event,model,prefs,t('open_now'),t('ends')+when(event.end)));
 if(active.length>2)result.push(node('p','+'+(active.length-2)+t('currently_open_raids'),'popup-overflow'));
 if(next){
  const group=events.filter(event=>event.start===next.start);
  for(const event of group.slice(0,2))result.push(raidRow(event,model,prefs,t('next'),t('opens_at_2')+when(event.start)));
  if(group.length>2)result.push(node('p','+'+(group.length-2)+t('raids_at_the_same_time'),'popup-overflow'));
 }
 return result.length?result:[node('p',t('no_upcoming_raids'),'popup-empty')];
}
function farmPreview(model,player,prefs,now,when){
 const maps=G.farmRecommendations(model,player,now);
 return maps.length?maps.slice(0,2).map(map=>{
  const art=prefs.settings?.graphics!==false?mapImages(model,map.loc):{};
  return row(map.missingCount+t('missing_stones'),megaFarmMapTitle(map.loc,model),
   map.until!=null?t('farm_until')+when(map.until):map.weatherLimited?t('no_weather_change_expected_in_7_days'):t('any_time'),
   {background:art.background,avatar:art.leader});
 }):[node('p',G.farmEmptyMessage(player,legacy),'popup-empty')];
}
function saveSetting(key,value){
 pendingSettings=pendingSettings.then(async()=>{
  const current=(await extensionAPI.storage.local.get(keys[3]))[keys[3]]||{};
  const next={...current,settings:{...current.settings,[key]:value}};
  await extensionAPI.storage.local.set({[keys[3]]:next});
  await load();
 }).catch(()=>{notice(t('could_not_save_settings_try_again'),true);void load().catch(()=>{});});
}
function settingRow(label,control){
 const wrapper=node('label','','popup-setting');
 wrapper.append(node('span',label),control);
 return wrapper;
}
function settingsPreview(settings,language){
 const languageSelect=node('select','','popup-language-select');
 languageSelect.id='popup-language-setting';
 for(const [value,label] of MegaI18n.options){
  const option=node('option',label);option.value=value;languageSelect.append(option);
 }
 languageSelect.value=language;
 languageSelect.onchange=()=>saveSetting('language',languageSelect.value);
 const theme=node('select');
 const themes=[['light',t('light')],['dark',t('dark')]];
 for(const [value,label] of themes){const option=node('option',label);option.value=value;theme.append(option);}
 theme.value=settings.theme||'light';
 theme.onchange=()=>saveSetting('theme',theme.value);
 const alerts=node('input');alerts.type='checkbox';alerts.checked=!!settings.alerts;
 alerts.onchange=()=>saveSetting('alerts',alerts.checked);
 const lead=node('select');
 for(const value of [0,1,5,10,15,30,60]){
  const option=node('option',value?value+t('min'):t('on_time'));
  option.value=String(value);lead.append(option);
 }
 lead.value=String(settings.lead??5);lead.disabled=!settings.alerts;
 lead.onchange=()=>saveSetting('lead',Number(lead.value));
 return [settingRow(t('appearance'),theme),settingRow(t('language'),languageSelect),settingRow(t('mega_raid_reminders'),alerts),settingRow(t('remind_before'),lead)];
}
function render(){
 const [player,stored,status,prefs={}]=keys.map(key=>data[key]);
 const model=status?.build&&status.build!==stored?.build?null:stored;
 const settings=prefs.settings||{},language=MegaI18n.normalize(settings.language);
 MegaI18n.apply(document,language);
 document.documentElement.dataset.theme=settings.theme||'light';
 if(settings.accent)document.documentElement.style.setProperty('--accent',settings.accent);
 const now=Date.now(),zone=settings.timezone==='local'?undefined:settings.timezone==='UTC'?'UTC':'Asia/Ho_Chi_Minh';
 const when=ms=>timeLabel(ms,now,zone);
 const live=player?.ok&&now-player.capturedAt<90000;
 $('status').textContent=!loaded?t('loading'):live?t('connected'):player?.ok?t('progress_saved_2'):t('disconnected');
 $('status').className='popup-connection'+(live?' is-live':'');
 $('connection-help').disabled=live||!loaded;
 $('connection-tip').hidden=live||!loaded;
 if(live)$('connection-help').setAttribute('aria-expanded','false');
 for(const target of ['raid','loop','settings'])$('popup-'+target).setAttribute('aria-pressed',String(tab===target));
 $('dashboard').textContent={raid:t('open_mega_raid'),loop:t('open_mega_loop'),settings:t('open_full_settings')}[tab];
 if(!loaded)return;
 if(tab==='settings'){
  const layout=JSON.stringify([settings.theme,settings.alerts,settings.lead,language]);
  if(settingsLayout!==layout){
   const restoreFocus=document.activeElement?.id==='popup-language-setting';
   $('popup-content').replaceChildren(...settingsPreview(settings,language));
   settingsLayout=layout;
   if(restoreFocus)$('popup-language-setting').focus();
  }
 }else{
  settingsLayout='';
  $('popup-content').replaceChildren(...(tab==='raid'?raidPreview(model,prefs,now,when):farmPreview(model,player,prefs,now,when)));
 }
}
async function load(){
 const id=++loadId;
 const [next]=await Promise.all([extensionAPI.storage.local.get(keys),MegaI18n.load()]);
 if(id!==loadId)return;
 data=next;
 loaded=true;
 render();
}
function notice(message,isError=false){
 const details=$('details');
 details.textContent=message;
 details.classList.toggle('is-error',isError);
 details.hidden=!message;
}
$('popup-raid').onclick=()=>{tab='raid';render();};
$('popup-loop').onclick=()=>{tab='loop';render();};
$('popup-settings').onclick=()=>{tab='settings';render();};
$('connection-help').onclick=()=>{
 const button=$('connection-help');
 button.setAttribute('aria-expanded',String(button.getAttribute('aria-expanded')!=='true'));
};
$('connection-help').onkeydown=event=>{
 if(event.key==='Escape')$('connection-help').setAttribute('aria-expanded','false');
};
$('dashboard').onclick=()=>extensionAPI.tabs.create({url:extensionAPI.runtime.getURL('dashboard.html#'+tab)});
$('game').onclick=()=>extensionAPI.tabs.create({url:'https://pokecatch-online.app/'});
$('refresh').onclick=async()=>{
 const button=$('refresh');
 button.disabled=true;
 notice(t('syncing_2'));
 try{
  const result=await extensionAPI.runtime.sendMessage({type:'megadesk-refresh'});
  await load();
  notice(legacy(result?.progress?.message)||(result?.error?t('could_not_update_the_raid_schedule'):result?.progress?.ok?t('game_progress_synced'):t('open_pokecatch_to_sync_progress')),!!result?.error||result?.progress?.ok===false);
 }catch{notice(t('sync_failed_try_again'),true);}
 finally{button.disabled=false;}
};
const refreshPopup=()=>void load().catch(()=>notice(t('could_not_read_poke_catch_master_data'),true));
extensionAPI.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&keys.some(key=>changes[key]))refreshPopup();});
refreshPopup();
setInterval(render,30000);
