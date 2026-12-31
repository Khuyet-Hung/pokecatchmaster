/* Dashboard community view. Shared DOM helpers are defined in dashboard.js. */
const MegaCommunityUI=(()=>{
 const {t,legacy}=MegaI18n;
 const state={started:false,configured:false,loading:false,error:'',catalog:[],stage:null,items:[],recommendations:null,total:0,page:0,sort:'recommended',query:'',busy:false,sequence:0};
 const versionRequests=new Map();
 let catalogRequest,requestedMegaId;
 const errorMessages=new Map([
  ['PGRST202','supabase_is_missing_the_community_schema_run'],
  ['anonymous_provider_disabled','anonymous_sign_ins_are_disabled_in_supabase'],
  ['rate_limited','too_many_requests_try_again_shortly']
 ]);
 const normalize=value=>String(value||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
 async function call(action,values={}){
  const extensionAPI=globalThis.browser||globalThis.chrome;
  if(!extensionAPI?.runtime?.sendMessage)throw Error(t('open_community_in_the_poke_catch_master'));
  if(action==='save'||action==='updateNotes'){
   const status=await extensionAPI.runtime.sendMessage({type:'megadesk-community',action:'status'});
   if(!status?.ok||status.data?.apiVersion!==2||status.data?.project!==MegaCommunityConfig.url)
    throw Error(t('the_extension_background_is_out_of_date'));
  }
  const response=await extensionAPI.runtime.sendMessage({type:'megadesk-community',action,...values});
  if(!response?.ok){
   const key=errorMessages.get(response?.code);
   throw Error(key?t(key):legacy(response?.error)||t('could_not_connect_to_community_reload_the'));
  }
  return response.data;
 }
 function repaint(){if(view==='community')render();}
 function loadCatalog(){
  if(catalogRequest)return catalogRequest;
  state.loading=true;state.error='';
  catalogRequest=(async()=>{
   try{
    const status=await call('status');state.configured=status.configured;
    if(!status.configured)throw Error(t('supabase_is_not_configured_for_community'));
    state.catalog=(await call('catalog')).filter(stage=>stage.kind==='legendary'&&stage.active!==false&&['capture','roaming','world_boss','mega_legendary'].includes(stage.encounter_type))
     .sort((a,b)=>(Number(b.post_count)||0)-(Number(a.post_count)||0)||a.name.localeCompare(b.name,MegaI18n.locale(),{numeric:true}));
   }catch(error){state.error=error.message;}
   finally{catalogRequest=null;state.loading=false;}
   if(!state.error&&selectRequestedMega())return;
   repaint();
  })();
  repaint();
  return catalogRequest;
 }
 function selectRequestedMega(){
  const id=requestedMegaId;
  requestedMegaId=null;
  const stage=state.catalog.find(entry=>entry.encounter_type==='mega_legendary'&&entry.pokemon_id===id);
  if(!stage)return false;
  choose(stage);
  return true;
 }
 function openMegaBoss(id){
  state.sequence++;
  state.stage=null;state.items=[];state.recommendations=null;state.query='';state.loading=false;
  requestedMegaId=id;
  if(catalogRequest){state.loading=true;return;}
  if(!state.error&&selectRequestedMega())return;
  requestedMegaId=id;
  state.started=true;
  void loadCatalog();
 }
 async function loadPosts(){
  const sequence=++state.sequence;state.loading=true;state.error='';repaint();
  try{
   const stage=state.stage.id,sort=state.sort;
   const args={p_stage:stage,p_sort:sort,p_page:sort==='recommended'?0:state.page,p_difficulty:''};
   const result=await call('list',{args});
   if(sequence!==state.sequence)return;
   state.total=Number(result.total);state.recommendations=null;
   if(sort==='recommended'){
    const posts=[...result.items],pages=Math.ceil(state.total/20);
    // Rank the entire boss catalogue locally before slicing pages. Ownership never leaves this device.
    for(let page=1;page<pages;page+=4){
     const batch=await Promise.all(Array.from({length:Math.min(4,pages-page)},(_,index)=>call('list',{args:{...args,p_page:page+index}})));
     if(sequence!==state.sequence)return;
     for(const part of batch)posts.push(...part.items);
    }
    state.recommendations=posts;rankRecommended();
   }else state.items=result.items;
   if(!state.items.length&&state.page>0){state.page--;return await loadPosts();}
  }catch(error){if(sequence===state.sequence)state.error=error.message;}
  finally{if(sequence===state.sequence){state.loading=false;repaint();}}
 }
 function rankRecommended(){
  if(state.sort==='recommended'&&state.recommendations)
   state.items=MegaCommunityTeams.recommend(state.recommendations).slice(state.page*20,(state.page+1)*20);
 }
 async function removePost(id){
  if(state.busy)return;state.busy=true;
  $('community-dialog').close();
  try{await call('remove',{id});await loadPosts();notice(t('changes_saved'));}
  catch(error){notice(error.message,true);}
  finally{state.busy=false;}
 }
 function choose(stage){state.stage=stage;state.page=0;state.items=[];state.recommendations=null;void loadPosts();}
 const encounterLabel=stage=>({capture:t('catch_2'),roaming:t('roaming_legendary'),world_boss:'World Boss',mega_legendary:'Mega Legendary'}[stage.encounter_type]||'Legendary');
 function bossIdentity(stage,size=88){
  return div('community-boss-identity',sprite({id:stage.pokemon_id},size,false),div('community-boss-copy',chip(encounterLabel(stage)),n('h3',{},stage.name),muted([stage.region,stage.location].filter(Boolean).join(' · '))));
 }
 function catalogueRows(){
  const terms=normalize(state.query).split(/\s+/).filter(Boolean);
  const matches=state.catalog.filter(stage=>terms.every(term=>normalize([stage.name,stage.region,stage.location,stage.search_text].join(' ')).includes(term)));
  const target=$('community-catalog');
  target.replaceChildren(...(matches.length?matches.map(stage=>n('button',{type:'button',class:'community-stage',onclick:()=>choose(stage)},
   bossIdentity(stage),n('span',{class:'community-count'},stage.post_count+t('teams')))):[div('empty',n('h3',{},t('boss_not_found')),n('p',{},t('try_another_legendary_pokemon_or_location')))]));
 }
 function uiIcon(path,cls=''){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',class:cls}))svg.setAttribute(key,value);
  const shape=document.createElementNS(svg.namespaceURI,'path');shape.setAttribute('d',path);svg.append(shape);return svg;
 }
 const starIcon=()=>uiIcon('m12 3 2.8 5.7 6.3.9-4.5 4.4 1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.2-.9Z','community-star-icon');
 function ratingBadge(post){
  return n('span',{class:'community-rating'+(!post.rating_count?' is-unrated':''),'aria-label':post.rating_count?Number(post.rating_average).toFixed(1)+t('out_of_5_stars')+post.rating_count+t('ratings'):t('no_ratings_yet')},starIcon(),
   post.rating_count?n('strong',{},new Intl.NumberFormat(MegaI18n.locale(),{minimumFractionDigits:1,maximumFractionDigits:1}).format(Number(post.rating_average))):null,n('span',{},post.rating_count?post.rating_count+t('ratings'):t('no_ratings_yet')));
 }
 function gameVersion(value){
  const version=G.formatGameVersion(value);
  if(version||!G.isGameBuild(value))return Promise.resolve(version);
  if(!versionRequests.has(value)){
   const request=G.loadGameBuildVersion(value,storage,storedModel()).catch(()=> '').then(result=>{
    if(!result)setTimeout(()=>versionRequests.delete(value),60_000);
    return result;
   });
   versionRequests.set(value,request);
  }
  return versionRequests.get(value);
 }
 function versionBadge(value){
  const version=G.formatGameVersion(value);
  const pending=!version&&G.isGameBuild(value),unknown=t('version_unknown');
  const badge=n('small',{class:'community-version',title:t('game_version_read_only')},version?t('version_3')+version:pending?t('looking_up_version'):unknown);
  if(pending)void gameVersion(value).then(result=>{badge.textContent=result?t('version_3')+result:unknown;});
  return badge;
 }
 function postCard(post){
  const open=()=>openPost(post);
  return n('article',{class:'community-post',role:'button',tabindex:'0','aria-label':post.title,'aria-haspopup':'dialog',onclick:open,onkeydown:event=>{
   if(event.target===event.currentTarget&&['Enter',' '].includes(event.key)){event.preventDefault();open();}
  }},div('community-post-head',n('h3',{},post.title),versionBadge(post.game_version)),
   MegaCommunityTeams.strip(post.team,{compact:true,passive:true}),
   div('community-post-footer',ratingBadge(post),post.is_owner?chip(t('your_post')):null,muted(postDate(post.created_at))),
   post.my_rating?n('span',{class:'community-my-rating'},starIcon(),n('span',{},t('your_rating')+post.my_rating+'/5')):null);
 }
 function postDate(value){
  const ms=Date.parse(value);if(!Number.isFinite(ms))return '—';
  const zone=['Asia/Ho_Chi_Minh','UTC'].includes(prefs.settings.timezone)?prefs.settings.timezone:undefined;
  return new Intl.DateTimeFormat(MegaI18n.locale(),{timeZone:zone,day:'2-digit',month:'2-digit',year:'numeric'}).format(ms);
 }
 function listTools(){
  const options=[['recommended',t('recommended')],['newest',t('newest')],['ratings',t('most_rated')]];
  return div('community-list-tools',div('community-list-count',n('strong',{},state.total+t('teams_2')),n('span',{class:'muted'},state.sort==='recommended'&&MegaCommunityTeams.ownedCount([])===null?t('sync_the_game_to_include_pokemon_you'):t('select_a_team_to_see_details'))),
   n('div',{class:'community-sort',role:'group','aria-label':t('sort_teams')},options.map(([value,label])=>n('button',{type:'button','aria-pressed':String(state.sort===value),disabled:state.loading?'':null,
    title:value==='recommended'?t('balanced_star_rating_1_point_for_each'):label,onclick:()=>{state.sort=value;state.page=0;void loadPosts();}},label))),
   n('button',{type:'button',class:'community-reload','aria-label':t('reload_teams'),title:t('reload_teams'),disabled:state.loading?'':null,onclick:()=>{void loadPosts();}},uiIcon('M20 7v5h-5M4 17v-5h5M6.1 7a7 7 0 0 1 11.5-1L20 9M4 15l2.4 3A7 7 0 0 0 18 17')));
 }
 function page(){
  rankRecommended();
  if(!state.started){state.started=true;void loadCatalog();}
  const toolbar=state.stage?div('community-stage-header',n('button',{type:'button',class:'community-back',onclick:()=>{state.sequence++;state.stage=null;state.items=[];state.loading=false;void loadCatalog();}},uiIcon('m14 6-6 6 6 6'),n('span',{},'Boss Legendary')),
   div('community-stage-heading',bossIdentity(state.stage,56),btn(t('share_a_team'),()=>editPost(),'primary'))):
   div('community-intro',div('',n('h2',{},t('legendary_teams')),n('p',{},t('find_bosses_and_browse_teams_shared_by'))));
  let content;
  if(state.error)content=div('empty',n('h3',{},t('could_not_load_community')),n('p',{role:'alert'},legacy(state.error)),btn(t('try_again'),()=>{void(state.stage?loadPosts():loadCatalog());}));
  else if(state.loading)content=n('p',{class:'community-status',role:'status'},t('loading_community'));
  else if(!state.stage){
   content=state.catalog.length?n('div',{id:'community-catalog',class:'community-stage-grid'}):div('empty',n('h3',{},t('catalog_in_preparation')),n('p',{},t('no_legendary_bosses_in_community_yet')));
  }else content=div('',
   state.items.length?div('community-post-grid',state.items.map(postCard)):div('empty',n('h3',{},t('no_matching_teams')),n('p',{},t('share_your_team_or_clear_the_filters')),btn(t('share_a_team'),()=>editPost(),'primary')),
   state.total>20?div('community-pagination',n('button',{type:'button',class:'secondary',disabled:state.page===0?'':null,onclick:()=>{state.page--;void loadPosts();}},t('previous')),
    n('span',{},t('page_prefix')+(state.page+1)+' / '+Math.ceil(state.total/20)),n('button',{type:'button',class:'secondary',disabled:(state.page+1)*20>=state.total?'':null,onclick:()=>{state.page++;void loadPosts();}},t('next_3'))):null);
  const root=div('community-page',toolbar,
   !state.stage?div('filters',n('input',{type:'search',value:state.query,placeholder:t('search_rayquaza_mewtwo_arceus_or_a_location'),'aria-label':t('find_a_legendary_boss'),oninput:event=>{state.query=event.target.value;catalogueRows();}})):null,
   state.stage?listTools():null,n('div',{'aria-live':'polite'},content),
   n('p',{class:'community-privacy'},t('no_sign_in_required_published_teams_cannot')));
  // Populate after attachment because dashboard replaces the whole view.
  if(!state.stage&&!state.loading&&!state.error&&state.catalog.length)queueMicrotask(()=>{if(view==='community'&&$('community-catalog'))catalogueRows();});
  return root;
 }
 function dialogFrame(title,version,flag){
  const dialog=$('community-dialog');
  MegaCommunityTeams.hideTooltip();dialog.onclose=MegaCommunityTeams.hideTooltip;
  const badge=versionBadge(version);
  dialog.replaceChildren(div('guide-dialog-header',n('h2',{id:'community-title'},title),flag?div('community-dialog-meta',badge,flag):badge,btn(t('close'),()=>dialog.close(),'secondary compact')));
  return dialog;
 }
 function openPost(post){
  const label=post.reported?t('you_reported_this_team'):t('report_team');
  const flag=n('button',{type:'button',class:'community-flag',title:label,'aria-label':label},uiIcon('M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0'));
  flag.disabled=post.reported;
  const dialog=dialogFrame(post.title,post.game_version,flag);
  if(!post.reported){
   const reason=select([['spam',t('spam_advertising')],['incorrect',t('incorrect_information')],['offensive',t('inappropriate_content')],['other',t('other_reason')]],'spam',()=>{});
   reason.setAttribute('aria-label',t('report_reason'));
   const error=n('p',{role:'alert',class:'community-form-error'});
   const submit=btn(t('submit_report'),async()=>{
    if(state.busy)return;
    state.busy=true;submit.disabled=true;reason.disabled=true;flag.disabled=true;
    submit.textContent=t('sending');error.textContent='';
    try{
     await call('report',{id:post.id,reason:reason.value});
     post.reported=true;
     if(dialog.open&&dialog.contains(panel))dialog.close();
     await loadPosts();
     notice(t('report_sent_for_moderator_review'));
    }catch(failure){
     if(dialog.open&&dialog.contains(panel))error.textContent=failure.message;
     else notice(failure.message,true);
    }finally{
     state.busy=false;submit.disabled=false;reason.disabled=false;flag.disabled=post.reported;
     submit.textContent=t('submit_report');
    }
   },'secondary');
   const panel=div('community-report',field(t('report_reason'),reason),submit,error);
   panel.id='community-report';panel.hidden=true;dialog.append(panel);
   flag.setAttribute('aria-controls',panel.id);flag.setAttribute('aria-expanded','false');
   flag.onclick=()=>{
    panel.hidden=!panel.hidden;flag.setAttribute('aria-expanded',String(!panel.hidden));
    if(!panel.hidden)reason.focus();
   };
  }
  const aggregate=div('community-view-rating',ratingBadge(post));
  dialog.append(div('community-view-boss',bossIdentity(state.stage,48),aggregate),MegaCommunityTeams.strip(post.team),
   n('p',{class:'community-lineup-help'},t('c_means_you_own_the_matching_normal')));
  const noteText=n('p',{class:'community-post-notes'+(!post.notes?' is-empty':'')},post.notes||t('no_notes_yet'));
  const noteHead=div('community-notes-head',n('h3',{},t('notes_2')));
  const noteSection=n('section',{class:'community-notes'},noteHead,noteText);
  dialog.append(noteSection);
  if(post.is_owner){
   const input=n('textarea',{maxlength:'4000',rows:'4','aria-label':t('team_notes'),placeholder:t('share_strategies_moves_or_tips_for_using')});
   input.value=post.notes||'';
   const status=n('p',{role:'status',class:'community-note-status'}),error=n('p',{role:'alert',class:'community-form-error'});
   const count=n('small',{class:'community-note-count'});
   const edit=btn(t('edit_notes'),()=>{input.value=post.notes||'';editor.hidden=false;noteText.hidden=true;edit.hidden=true;status.textContent='';error.textContent='';refresh();input.focus();},'community-note-edit');
   edit.prepend(uiIcon('m16 3 5 5-12 12-6 1 1-6L16 3ZM14 5l5 5'));
   const closeEditor=()=>{editor.hidden=true;noteText.hidden=false;edit.hidden=false;edit.focus();};
   const cancel=btn(t('cancel'),()=>{if(!state.busy)closeEditor();},'secondary compact');
   const refresh=()=>{count.textContent=input.value.length+' / 4.000';save.disabled=input.value.trim()===(post.notes||'');};
   input.addEventListener('input',refresh);
   const save=btn(t('save_notes'),async()=>{
    if(state.busy)return;state.busy=true;save.disabled=true;error.textContent='';
    input.disabled=true;cancel.disabled=true;save.textContent=t('saving');
    try{await call('updateNotes',{id:post.id,notes:input.value.trim()});post.notes=input.value.trim();noteText.textContent=post.notes||t('no_notes_yet');noteText.classList.toggle('is-empty',!post.notes);await loadPosts();closeEditor();status.textContent=t('notes_saved');}
    catch(failure){error.textContent=failure.message;}finally{state.busy=false;input.disabled=false;cancel.disabled=false;save.textContent=t('save_notes');refresh();}
   },'primary compact');
   const editor=div('community-notes-editor',input,div('community-note-editor-footer',count,div('inline-actions',cancel,save)),error);
   editor.hidden=true;noteHead.append(edit);noteSection.append(editor,status);refresh();
  }
  if(post.is_owner){
   const ownerHelp=n('small',{},t('you_can_update_the_notes_for_a'));
   const ownerActions=div('community-owner-actions');
   const remove=btn(t('delete_team'),()=>{
    const cancel=btn(t('cancel'),()=>{ownerActions.replaceChildren(ownerHelp,remove);remove.focus();},'secondary compact');
    const confirm=div('community-confirm',
     div('community-confirm-message',uiIcon('M12 3 2 21h20L12 3ZM12 9v5M12 17h.01'),
      div('community-confirm-copy',n('h4',{id:'community-delete-title'},t('delete_this_team')),n('p',{},t('the_team_and_all_its_ratings_will')))),
     div('community-confirm-actions',cancel,btn(t('confirm_deletion'),()=>{void removePost(post.id);},'community-confirm-delete')));
    confirm.setAttribute('role','group');confirm.setAttribute('aria-labelledby','community-delete-title');
    ownerActions.replaceChildren(confirm);cancel.focus();
   });
   remove.className='community-delete';
   remove.prepend(uiIcon('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7'));
   ownerActions.append(ownerHelp,remove);dialog.append(ownerActions);
  }else{
   let committed=post.my_rating||null,draft=committed,hover=null,saving=false;
   const status=n('p',{class:'community-rating-status',role:'status'}),error=n('p',{class:'community-form-error',role:'alert'}),selection=n('span',{class:'community-rating-selection'});
   const confirm=n('button',{type:'button',class:'primary',onclick:async()=>{
    if(state.busy||confirm.disabled)return;state.busy=true;saving=true;error.textContent='';status.textContent='';refreshRating();
    try{
     await call('rate',{id:post.id,stars:draft});committed=draft;post.my_rating=draft;await loadPosts();
     const updated=state.items.find(item=>item.id===post.id);if(updated)Object.assign(post,updated);
     aggregate.replaceChildren(ratingBadge(post));status.textContent=draft?t('rating_saved'):t('rating_removed');
    }catch(failure){error.textContent=failure.message;}
    finally{state.busy=false;saving=false;refreshRating();}
   }},t('confirm_rating'));
   const remove=btn(t('remove_rating'),()=>{draft=null;hover=null;error.textContent='';status.textContent=t('confirm_to_remove_your_rating');refreshRating();},'link-btn');
   const stars=[1,2,3,4,5].map(value=>n('button',{type:'button',class:'community-star','aria-label':value+t('stars_suffix'),
    onmouseenter:()=>{hover=value;refreshRating();},onmouseleave:()=>{hover=null;refreshRating();},onclick:()=>{draft=value;error.textContent='';status.textContent=t('rating_pending_confirm_to_submit');refreshRating();}
   },starIcon()));
   function refreshRating(){
    for(const [index,button] of stars.entries()){
     button.classList.toggle('is-filled',index<(hover??draft??0));button.setAttribute('aria-pressed',String(draft===index+1));button.disabled=saving;
    }
    selection.textContent=draft?draft+t('out_of_5_stars_suffix'):committed?t('remove_current_rating'):t('no_stars_selected');
    confirm.disabled=saving||draft===committed;confirm.textContent=saving?t('saving'):draft||!committed?t('confirm_rating'):t('confirm_removal');
    remove.hidden=!committed;remove.disabled=saving||draft===null;
   }
   dialog.append(n('section',{class:'community-rating-editor','aria-label':t('rate_team')},div('community-rating-editor-head',n('h3',{},t('your_rating_2')),selection),
    n('div',{class:'community-stars',role:'group','aria-label':t('choose_1_to_5_stars')},stars),
    div('community-rating-actions',confirm,remove),status,error));refreshRating();
  }
  if(!dialog.open)dialog.showModal();
 }
 function editPost(){
  const model=storedModel(),value=model?.gameVersion||model?.build;
  MegaCommunityTeams.create(dialogFrame(t('share_a_team'),value),{stage:state.stage,version:gameVersion(value),save:args=>call('save',{args}),onSaved:async()=>{await loadPosts();notice(t('team_shared'));}});
 }
 return {page,openMegaBoss};
})();
