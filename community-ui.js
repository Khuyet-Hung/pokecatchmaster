/* Dashboard community view. Shared DOM helpers are defined in dashboard.js. */
const MegaCommunityUI=(()=>{
 const state={started:false,configured:false,loading:false,error:'',catalog:[],stage:null,items:[],recommendations:null,total:0,page:0,sort:'recommended',query:'',busy:false,sequence:0};
 const versionRequests=new Map();
 const normalize=value=>String(value||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
 async function call(action,values={}){
  const extensionAPI=globalThis.browser||globalThis.chrome;
  if(!extensionAPI?.runtime?.sendMessage)throw Error('Mở Cộng đồng trong extension Poke catch master để kết nối.');
  if(action==='save'||action==='updateNotes'){
   const status=await extensionAPI.runtime.sendMessage({type:'megadesk-community',action:'status'});
   if(!status?.ok||status.data?.apiVersion!==2||status.data?.project!==MegaCommunityConfig.url)
    throw Error('Extension đang chạy bản nền cũ. Tải lại tiện ích Poke catch master trong trình duyệt rồi mở lại dashboard. Ghi chú chưa được gửi.');
  }
  const response=await extensionAPI.runtime.sendMessage({type:'megadesk-community',action,...values});
  if(!response?.ok)throw Error(response?.error||'Không kết nối được cộng đồng. Hãy tải lại extension.');
  return response.data;
 }
 function repaint(){if(view==='community')render();}
 async function loadCatalog(){
  state.loading=true;state.error='';repaint();
  try{
   const status=await call('status');state.configured=status.configured;
   if(!status.configured)throw Error('Cộng đồng chưa được cấu hình Supabase.');
   state.catalog=(await call('catalog')).filter(stage=>stage.kind==='legendary'&&stage.active!==false&&['capture','roaming','world_boss','mega_legendary'].includes(stage.encounter_type))
    .sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}));
  }catch(error){state.error=error.message;}
  finally{state.loading=false;repaint();}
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
  try{await call('remove',{id});await loadPosts();notice('Đã lưu thay đổi.');}
  catch(error){notice(error.message,true);}
  finally{state.busy=false;}
 }
 function choose(stage){state.stage=stage;state.page=0;state.items=[];state.recommendations=null;void loadPosts();}
 const encounterLabel=stage=>({capture:'Thu phục',roaming:'Legendary lang thang',world_boss:'World Boss',mega_legendary:'Mega Legendary'}[stage.encounter_type]||'Legendary');
 function bossIdentity(stage,size=88){
  return div('community-boss-identity',sprite({id:stage.pokemon_id},size,false),div('community-boss-copy',chip(encounterLabel(stage)),n('h3',{},stage.name),muted([stage.region,stage.location].filter(Boolean).join(' · '))));
 }
 function catalogueRows(){
  const terms=normalize(state.query).split(/\s+/).filter(Boolean);
  const matches=state.catalog.filter(stage=>terms.every(term=>normalize([stage.name,stage.region,stage.location,stage.search_text].join(' ')).includes(term)));
  const target=$('community-catalog');
  target.replaceChildren(...(matches.length?matches.map(stage=>n('button',{type:'button',class:'community-stage',onclick:()=>choose(stage)},
   bossIdentity(stage),n('span',{class:'community-count'},stage.post_count+' đội hình →'))):[div('empty',n('h3',{},'Không tìm thấy boss'),n('p',{},'Thử tên Legendary hoặc địa điểm khác.'))]));
 }
 function uiIcon(path,cls=''){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',class:cls}))svg.setAttribute(key,value);
  const shape=document.createElementNS(svg.namespaceURI,'path');shape.setAttribute('d',path);svg.append(shape);return svg;
 }
 const starIcon=()=>uiIcon('m12 3 2.8 5.7 6.3.9-4.5 4.4 1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.2-.9Z','community-star-icon');
 function ratingBadge(post){
  return n('span',{class:'community-rating'+(!post.rating_count?' is-unrated':''),'aria-label':post.rating_count?Number(post.rating_average).toFixed(1)+' trên 5 sao, '+post.rating_count+' đánh giá':'Chưa có đánh giá'},starIcon(),
   post.rating_count?n('strong',{},Number(post.rating_average).toFixed(1).replace('.',',')):null,n('span',{},post.rating_count?post.rating_count+' đánh giá':'Chưa có đánh giá'));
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
  const pending=!version&&G.isGameBuild(value),unknown='Chưa xác định phiên bản';
  const badge=n('small',{class:'community-version',title:'Phiên bản game · chỉ đọc'},version?'Phiên bản: '+version:pending?'Đang tra phiên bản…':unknown);
  if(pending)void gameVersion(value).then(result=>{badge.textContent=result?'Phiên bản: '+result:unknown;});
  return badge;
 }
 function postCard(post){
  const open=()=>openPost(post);
  return n('article',{class:'community-post',role:'button',tabindex:'0','aria-label':post.title,'aria-haspopup':'dialog',onclick:open,onkeydown:event=>{
   if(event.target===event.currentTarget&&['Enter',' '].includes(event.key)){event.preventDefault();open();}
  }},div('community-post-head',n('h3',{},post.title),versionBadge(post.game_version)),
   MegaCommunityTeams.strip(post.team,{compact:true,passive:true}),
   div('community-post-footer',ratingBadge(post),post.is_owner?chip('Bài của bạn'):null,muted(postDate(post.created_at))),
   post.my_rating?n('span',{class:'community-my-rating'},starIcon(),n('span',{},'Bạn đã đánh giá '+post.my_rating+'/5')):null);
 }
 function postDate(value){
  const ms=Date.parse(value);if(!Number.isFinite(ms))return '—';
  const zone=['Asia/Ho_Chi_Minh','UTC'].includes(prefs.settings.timezone)?prefs.settings.timezone:undefined;
  return new Intl.DateTimeFormat('vi-VN',{timeZone:zone,day:'2-digit',month:'2-digit',year:'numeric'}).format(ms);
 }
 function listTools(){
  const options=[['recommended','Đề xuất'],['newest','Mới nhất'],['ratings','Nhiều đánh giá']];
  return div('community-list-tools',div('community-list-count',n('strong',{},state.total+' đội hình'),n('span',{class:'muted'},state.sort==='recommended'&&MegaCommunityTeams.ownedCount([])===null?'Đồng bộ game để cộng điểm Pokémon đã sở hữu.':'Chọn đội hình để xem chi tiết')),
   n('div',{class:'community-sort',role:'group','aria-label':'Sắp xếp đội hình'},options.map(([value,label])=>n('button',{type:'button','aria-pressed':String(state.sort===value),disabled:state.loading?'':null,
    title:value==='recommended'?'Điểm sao cân bằng + 1 điểm cho mỗi Pokémon đã sở hữu đúng dạng thường/Shiny':label,onclick:()=>{state.sort=value;state.page=0;void loadPosts();}},label))),
   n('button',{type:'button',class:'community-reload','aria-label':'Tải lại đội hình',title:'Tải lại đội hình',disabled:state.loading?'':null,onclick:()=>{void loadPosts();}},uiIcon('M20 7v5h-5M4 17v-5h5M6.1 7a7 7 0 0 1 11.5-1L20 9M4 15l2.4 3A7 7 0 0 0 18 17')));
 }
 function page(){
  rankRecommended();
  if(!state.started){state.started=true;void loadCatalog();}
  const toolbar=state.stage?div('community-stage-header',n('button',{type:'button',class:'community-back',onclick:()=>{state.sequence++;state.stage=null;state.items=[];state.loading=false;void loadCatalog();}},uiIcon('m14 6-6 6 6 6'),n('span',{},'Boss Legendary')),
   div('community-stage-heading',bossIdentity(state.stage,56),btn('Chia sẻ đội hình',()=>editPost(),'primary'))):
   div('community-intro',div('',n('h2',{},'Đội hình Legendary'),n('p',{},'Tìm boss và tham khảo đội hình do người chơi chia sẻ.')));
  let content;
  if(state.error)content=div('empty',n('h3',{},'Chưa tải được cộng đồng'),n('p',{role:'alert'},state.error),btn('Thử lại',()=>{void(state.stage?loadPosts():loadCatalog());}));
  else if(state.loading)content=n('p',{class:'community-status',role:'status'},'Đang tải cộng đồng…');
  else if(!state.stage){
   content=state.catalog.length?n('div',{id:'community-catalog',class:'community-stage-grid'}):div('empty',n('h3',{},'Danh mục đang được chuẩn bị'),n('p',{},'Chưa có boss Legendary trong cộng đồng.'));
  }else content=div('',
   state.items.length?div('community-post-grid',state.items.map(postCard)):div('empty',n('h3',{},'Chưa có đội hình phù hợp'),n('p',{},'Chia sẻ đội hình của bạn hoặc thử bỏ bộ lọc.'),btn('Chia sẻ đội hình',()=>editPost(),'primary')),
   state.total>20?div('community-pagination',n('button',{type:'button',class:'secondary',disabled:state.page===0?'':null,onclick:()=>{state.page--;void loadPosts();}},'← Trước'),
    n('span',{},'Trang '+(state.page+1)+' / '+Math.ceil(state.total/20)),n('button',{type:'button',class:'secondary',disabled:(state.page+1)*20>=state.total?'':null,onclick:()=>{state.page++;void loadPosts();}},'Tiếp →')):null);
  const root=div('community-page',toolbar,
   !state.stage?div('filters',n('input',{type:'search',value:state.query,placeholder:'Tìm Rayquaza, Mewtwo, Arceus, địa điểm…','aria-label':'Tìm boss Legendary',oninput:event=>{state.query=event.target.value;catalogueRows();}})):null,
   state.stage?listTools():null,n('div',{'aria-live':'polite'},content),
   n('p',{class:'community-privacy'},'Không cần đăng nhập. Đội hình đã đăng không thể sửa. Danh tính ẩn danh lưu trên thiết bị giữ quyền xóa bài. Chỉ đội hình và thông tin bạn gửi được chia sẻ.'));
  // Populate after attachment because dashboard replaces the whole view.
  if(!state.stage&&!state.loading&&!state.error&&state.catalog.length)queueMicrotask(()=>{if(view==='community'&&$('community-catalog'))catalogueRows();});
  return root;
 }
 function dialogFrame(title,version,flag){
  const dialog=$('community-dialog');
  MegaCommunityTeams.hideTooltip();dialog.onclose=MegaCommunityTeams.hideTooltip;
  const badge=versionBadge(version);
  dialog.replaceChildren(div('guide-dialog-header',n('h2',{id:'community-title'},title),flag?div('community-dialog-meta',badge,flag):badge,btn('Đóng',()=>dialog.close(),'secondary compact')));
  return dialog;
 }
 function openPost(post){
  const label=post.reported?'Bạn đã báo cáo đội hình này.':'Báo cáo đội hình';
  const flag=n('button',{type:'button',class:'community-flag',title:label,'aria-label':label},uiIcon('M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0'));
  flag.disabled=post.reported;
  const dialog=dialogFrame(post.title,post.game_version,flag);
  if(!post.reported){
   const reason=select([['spam','Spam / quảng cáo'],['incorrect','Thông tin sai'],['offensive','Nội dung không phù hợp'],['other','Lý do khác']],'spam',()=>{});
   reason.setAttribute('aria-label','Lý do báo cáo');
   const error=n('p',{role:'alert',class:'community-form-error'});
   const submit=btn('Gửi báo cáo',async()=>{
    if(state.busy)return;
    state.busy=true;submit.disabled=true;reason.disabled=true;flag.disabled=true;
    submit.textContent='Đang gửi…';error.textContent='';
    try{
     await call('report',{id:post.id,reason:reason.value});
     post.reported=true;
     if(dialog.open&&dialog.contains(panel))dialog.close();
     await loadPosts();
     notice('Đã gửi báo cáo để quản trị viên xem xét.');
    }catch(failure){
     if(dialog.open&&dialog.contains(panel))error.textContent=failure.message;
     else notice(failure.message,true);
    }finally{
     state.busy=false;submit.disabled=false;reason.disabled=false;flag.disabled=post.reported;
     submit.textContent='Gửi báo cáo';
    }
   },'secondary');
   const panel=div('community-report',field('Lý do báo cáo',reason),submit,error);
   panel.id='community-report';panel.hidden=true;dialog.append(panel);
   flag.setAttribute('aria-controls',panel.id);flag.setAttribute('aria-expanded','false');
   flag.onclick=()=>{
    panel.hidden=!panel.hidden;flag.setAttribute('aria-expanded',String(!panel.hidden));
    if(!panel.hidden)reason.focus();
   };
  }
  const aggregate=div('community-view-rating',ratingBadge(post));
  dialog.append(div('community-view-boss',bossIdentity(state.stage,48),aggregate),MegaCommunityTeams.strip(post.team),
   n('p',{class:'community-lineup-help'},'C: đã sở hữu đúng dạng thường/Shiny. Rê chuột hoặc chạm để xem thông tin.'));
  const noteText=n('p',{class:'community-post-notes'+(!post.notes?' is-empty':'')},post.notes||'Chưa có ghi chú.');
  const noteHead=div('community-notes-head',n('h3',{},'Ghi chú'));
  const noteSection=n('section',{class:'community-notes'},noteHead,noteText);
  dialog.append(noteSection);
  if(post.is_owner){
   const input=n('textarea',{maxlength:'4000',rows:'4','aria-label':'Ghi chú đội hình',placeholder:'Chia sẻ cách đánh, kỹ năng hoặc lưu ý khi dùng đội hình…'});
   input.value=post.notes||'';
   const status=n('p',{role:'status',class:'community-note-status'}),error=n('p',{role:'alert',class:'community-form-error'});
   const count=n('small',{class:'community-note-count'});
   const edit=btn('Sửa ghi chú',()=>{input.value=post.notes||'';editor.hidden=false;noteText.hidden=true;edit.hidden=true;status.textContent='';error.textContent='';refresh();input.focus();},'community-note-edit');
   edit.prepend(uiIcon('m16 3 5 5-12 12-6 1 1-6L16 3ZM14 5l5 5'));
   const closeEditor=()=>{editor.hidden=true;noteText.hidden=false;edit.hidden=false;edit.focus();};
   const cancel=btn('Hủy',()=>{if(!state.busy)closeEditor();},'secondary compact');
   const refresh=()=>{count.textContent=input.value.length+' / 4.000';save.disabled=input.value.trim()===(post.notes||'');};
   input.addEventListener('input',refresh);
   const save=btn('Lưu ghi chú',async()=>{
    if(state.busy)return;state.busy=true;save.disabled=true;error.textContent='';
    input.disabled=true;cancel.disabled=true;save.textContent='Đang lưu…';
    try{await call('updateNotes',{id:post.id,notes:input.value.trim()});post.notes=input.value.trim();noteText.textContent=post.notes||'Chưa có ghi chú.';noteText.classList.toggle('is-empty',!post.notes);await loadPosts();closeEditor();status.textContent='Đã lưu ghi chú.';}
    catch(failure){error.textContent=failure.message;}finally{state.busy=false;input.disabled=false;cancel.disabled=false;save.textContent='Lưu ghi chú';refresh();}
   },'primary compact');
   const editor=div('community-notes-editor',input,div('community-note-editor-footer',count,div('inline-actions',cancel,save)),error);
   editor.hidden=true;noteHead.append(edit);noteSection.append(editor,status);refresh();
  }
  if(post.is_owner){
   const ownerHelp=n('small',{},'Đội hình đã đăng được giữ nguyên. Bạn có thể cập nhật ghi chú.');
   const ownerActions=div('community-owner-actions');
   const remove=btn('Xóa đội hình',()=>{
    const cancel=btn('Hủy',()=>{ownerActions.replaceChildren(ownerHelp,remove);remove.focus();},'secondary compact');
    const confirm=div('community-confirm',
     div('community-confirm-message',uiIcon('M12 3 2 21h20L12 3ZM12 9v5M12 17h.01'),
      div('community-confirm-copy',n('h4',{id:'community-delete-title'},'Xóa đội hình này?'),n('p',{},'Đội hình và các đánh giá sẽ bị xóa vĩnh viễn.'))),
     div('community-confirm-actions',cancel,btn('Xác nhận xóa',()=>{void removePost(post.id);},'community-confirm-delete')));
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
     aggregate.replaceChildren(ratingBadge(post));status.textContent=draft?'Đã lưu đánh giá.':'Đã gỡ đánh giá.';
    }catch(failure){error.textContent=failure.message;}
    finally{state.busy=false;saving=false;refreshRating();}
   }},'Xác nhận đánh giá');
   const remove=btn('Gỡ đánh giá',()=>{draft=null;hover=null;error.textContent='';status.textContent='Bấm xác nhận để gỡ đánh giá.';refreshRating();},'link-btn');
   const stars=[1,2,3,4,5].map(value=>n('button',{type:'button',class:'community-star','aria-label':value+' sao',
    onmouseenter:()=>{hover=value;refreshRating();},onmouseleave:()=>{hover=null;refreshRating();},onclick:()=>{draft=value;error.textContent='';status.textContent='Chưa lưu. Bấm xác nhận để gửi đánh giá.';refreshRating();}
   },starIcon()));
   function refreshRating(){
    for(const [index,button] of stars.entries()){
     button.classList.toggle('is-filled',index<(hover??draft??0));button.setAttribute('aria-pressed',String(draft===index+1));button.disabled=saving;
    }
    selection.textContent=draft?draft+' / 5 sao':committed?'Gỡ đánh giá hiện tại':'Chưa chọn sao';
    confirm.disabled=saving||draft===committed;confirm.textContent=saving?'Đang lưu…':draft||!committed?'Xác nhận đánh giá':'Xác nhận gỡ';
    remove.hidden=!committed;remove.disabled=saving||draft===null;
   }
   dialog.append(n('section',{class:'community-rating-editor','aria-label':'Đánh giá đội hình'},div('community-rating-editor-head',n('h3',{},'Đánh giá của bạn'),selection),
    n('div',{class:'community-stars',role:'group','aria-label':'Chọn số sao từ 1 đến 5'},stars),
    div('community-rating-actions',confirm,remove),status,error));refreshRating();
  }
  if(!dialog.open)dialog.showModal();
 }
 function editPost(){
  const model=storedModel(),value=model?.gameVersion||model?.build;
  MegaCommunityTeams.create(dialogFrame('Chia sẻ đội hình',value),{stage:state.stage,version:gameVersion(value),save:args=>call('save',{args}),onSaved:async()=>{await loadPosts();notice('Đã chia sẻ đội hình.');}});
 }
 return {page};
})();
