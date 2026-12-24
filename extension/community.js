(function(root){
 'use strict';
 const SESSION_KEY='megadesk_community_session';
 function createClient({config,storage,fetch:request=globalThis.fetch,now=Date.now}){
  let pending;
  function settings(){
   const url=String(config.url||'').replace(/\/$/,'');
   const key=String(config.publishableKey||'');
   if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!key)throw Error('Cộng đồng chưa được cấu hình Supabase.');
   if(key.startsWith('sb_secret_'))throw Error('Chỉ được dùng khóa public của Supabase.');
   if(!key.startsWith('sb_publishable_')){
    try{const payload=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(payload.role!=='anon')throw Error();}
    catch{throw Error('Khóa Supabase phải là publishable key hoặc anon key.');}
   }
   return {url,key};
  }
  async function http(path,body,token){
   const {url,key}=settings(),ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000);
   try{
    const headers={apikey:key,'Content-Type':'application/json'};
    if(token)headers.Authorization='Bearer '+token;
    const response=await request(url+path,{method:'POST',headers,body:JSON.stringify(body),credentials:'omit',redirect:'error',signal:ctl.signal});
    const result=await response.json().catch(()=>null);
    if(!response.ok){
     const message=result?.code==='PGRST202'?'Supabase chưa có schema cộng đồng. Cần chạy các migration trong thư mục supabase.':
      result?.error_code==='anonymous_provider_disabled'?'Chưa bật Anonymous Sign-ins trong Supabase.':
      response.status===429?'Bạn thao tác quá nhanh. Hãy thử lại sau.':
      result?.message||result?.msg||result?.error_description||'Không kết nối được cộng đồng (HTTP '+response.status+').';
     const error=Error(message);error.status=response.status;
     error.code=response.status===429?'rate_limited':result?.error_code||result?.code;
     throw error;
    }
    return result;
   }catch(error){if(error.name==='AbortError')throw Error('Kết nối cộng đồng quá thời gian. Hãy thử lại.');throw error;}
   finally{clearTimeout(timer);}
  }
  async function session(create){
   if(pending){await pending;return session(create);}
   pending=(async()=>{
    const {url}=settings();
    const saved=await storage.get(SESSION_KEY);
    let old=saved?.[SESSION_KEY];
    // The EU prototype contained fixtures only. Reset its identity on this one-way move.
    if(url==='https://cnhaarufkfrlfkhidfib.supabase.co'&&old?.project==='https://xlsxnlurporkkhknwsvh.supabase.co'){
     await storage.set({[SESSION_KEY]:null});old=null;
    }
    if(old&&old.project!==url)throw Error('Danh tính cộng đồng thuộc project Supabase khác. Hãy kiểm tra cấu hình.');
    if(old?.access_token&&old.expires_at>now()/1000+60)return old;
    if(!old&&!create)return null;
    // Never silently replace an expired identity: doing so would lose ownership.
    const next=old?await http('/auth/v1/token?grant_type=refresh_token',{refresh_token:old.refresh_token}):await http('/auth/v1/signup',{data:{}});
    if(!next?.access_token||!next.refresh_token)throw Error('Không tạo được phiên ẩn danh. Kiểm tra Anonymous Sign-ins trong Supabase.');
    const value={project:url,access_token:next.access_token,refresh_token:next.refresh_token,expires_at:next.expires_at||Math.floor(now()/1000)+next.expires_in};
    await storage.set({[SESSION_KEY]:value});return value;
   })();
   try{return await pending;}finally{pending=null;}
  }
  async function rpc(name,body={},write=false){const identity=await session(write);return http('/rest/v1/rpc/'+name,body,identity?.access_token);}
  return {
   configured(){try{settings();return true;}catch{return false;}},
   catalog:()=>rpc('community_catalog'),
   list:args=>rpc('community_list',args),
   save:args=>rpc('community_save',args,true),
   updateNotes:(id,notes)=>rpc('community_update_notes',{p_id:id,p_notes:notes},true),
   remove:id=>rpc('community_delete',{p_id:id},true),
   rate:(id,stars)=>rpc('community_rate',{p_id:id,p_stars:stars},true),
   report:(id,reason)=>rpc('community_report',{p_id:id,p_reason:reason},true)
  };
 }
 const api={createClient,SESSION_KEY};root.MegaCommunity=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
