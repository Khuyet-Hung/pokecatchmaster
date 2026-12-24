'use strict';
(function(root){
 const languages=new Map([
  ['vi',{name:'Tiếng Việt',locale:'vi-VN'}],
  ['en',{name:'English',locale:'en-GB'}]
 ]);
 const options=Array.from(languages,([code,{name}])=>[code,name]);
 const catalogs={};
 let loading;
 let legacyKeys;
 let current='vi';
 const normalize=value=>languages.has(value)?value:'vi';
 function load(){
  if(!loading)loading=Promise.all(Array.from(languages.keys(),async language=>{
   const response=await fetch('_locales/'+language+'/messages.json');
   if(!response.ok)throw Error('Could not load locale: '+language);
   return [language,await response.json()];
  })).then(entries=>Object.assign(catalogs,Object.fromEntries(entries))).catch(error=>{loading=undefined;throw error;});
  return loading;
 }
 function message(language,key,...values){
  const entry=catalogs[normalize(language)]?.[key]??catalogs.vi?.[key];
  return entry?.message.replace(/\$([A-Z0-9_]+)\$/gi,(match,name)=>{
   const content=entry.placeholders?.[name.toLowerCase()]?.content;
   return /^\$[1-9]$/.test(content)?String(values[Number(content[1])-1]??match):match;
  });
 }
 const t=(key,...values)=>message(current,key,...values)??key;
 const locale=()=>languages.get(current).locale;
 function apply(document,language){
  const next=normalize(language);
  if(current===next&&document.documentElement.lang===next)return;
  current=next;
  document.documentElement.lang=next;
  for(const [data,attr] of [['i18n',null],['i18n-aria-label','aria-label'],['i18n-title','title'],
   ['i18n-placeholder','placeholder'],['i18n-alt','alt']]){
   for(const node of document.querySelectorAll('[data-'+data+']')){
    const text=t(node.getAttribute('data-'+data));
    if(attr)node.setAttribute(attr,text);else node.textContent=text;
   }
  }
  for(const link of document.querySelectorAll('[data-i18n-issue]')){
   const url=new URL(link.href);
   url.searchParams.set('title',t('web_issue_title'));
   url.searchParams.set('body',t('web_issue_body'));
   link.href=url.href;
  }
 }
 function guide(value){
  const prefix='guide_'+value.id.replace(/[^a-z0-9]+/gi,'_');
  const field=(key,original)=>message(current,prefix+'_'+key)??original;
  return {...value,name:field('name',value.name),title:field('title',value.title),map:field('map',value.map),
   steps:value.steps.map((step,index)=>{
    const part=(key,original)=>field((index+1)+'_'+key,original);
    return {...step,label:part('label',step.label),title:part('title',step.title),detail:part('detail',step.detail),
     places:step.places?.map((place,i)=>part('place_'+(i+1),place))};
   })};
 }
 // Older cached game summaries and RPC responses can contain Vietnamese display text.
 function legacy(value){
  if(current==='vi'||typeof value!=='string')return value;
  legacyKeys??=new Map(Object.entries(catalogs.vi||{}).filter(([key])=>!key.startsWith('guide_')).map(([key,row])=>[row.message,key]));
  const key=legacyKeys.get(value);
  if(key)return message(current,key)??value;
  for(const prefixKey of ['could_not_read_new_progress_showing_previously','could_not_connect_to_community_http','could_not_read']){
   const prefix=catalogs.vi?.[prefixKey]?.message;
   if(prefix&&value.startsWith(prefix))return t(prefixKey)+legacy(value.slice(prefix.length));
  }
  return value;
 }
 const api={options,load,normalize,message,t,locale,apply,guide,legacy};
 if(typeof module==='object'&&module.exports){
  for(const language of languages.keys())catalogs[language]=require('./_locales/'+language+'/messages.json');
  loading=Promise.resolve(catalogs);
  module.exports=api;
 }else root.MegaI18n=api;
})(globalThis);
