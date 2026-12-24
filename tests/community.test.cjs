const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createClient,SESSION_KEY}=require('../extension/community.js');
const config={url:'https://example.supabase.co',publishableKey:'sb_publishable_test'};
function fixture(responder){
 const values={},calls=[];
 const storage={get:async key=>({[key]:values[key]}),set:async data=>Object.assign(values,data)};
 const client=createClient({config,storage,now:()=>1000000,fetch:async(url,options)=>{
  const call={url,body:JSON.parse(options.body),headers:options.headers};calls.push(call);
  const result=responder?responder(call):url.includes('/auth/')?{access_token:'access',refresh_token:'refresh',expires_in:3600}:[];
  return {ok:true,json:async()=>result};
 }});
 return {client,values,calls};
}
test('EU prototype session resets only when moving to the Singapore project',async()=>{
 const values={[SESSION_KEY]:{project:'https://xlsxnlurporkkhknwsvh.supabase.co',access_token:'old',expires_at:9999999999}},calls=[];
 const client=createClient({config:{...config,url:'https://cnhaarufkfrlfkhidfib.supabase.co'},storage:{get:async()=>values,set:async data=>Object.assign(values,data)},fetch:async(url,options)=>{
  calls.push({url,headers:options.headers});return {ok:true,json:async()=>url.includes('/auth/')?{access_token:'new',refresh_token:'new-refresh',expires_in:3600}:[]};
 }});
 await client.catalog();assert.equal(values[SESSION_KEY],null);assert.equal(calls[0].headers.Authorization,undefined);
 await client.rate('post',5);assert.equal(values[SESSION_KEY].project,'https://cnhaarufkfrlfkhidfib.supabase.co');assert.equal(calls.at(-1).headers.Authorization,'Bearer new');
});
test('public browsing never creates an anonymous identity',async()=>{
 const {client,calls,values}=fixture();await client.catalog();await client.list({p_stage:'chapter:1'});
 assert.equal(calls.length,2);assert.ok(calls.every(call=>!call.url.includes('/auth/')&&!call.headers.Authorization));
 assert.equal(values[SESSION_KEY],undefined);
});
test('simultaneous writes share one persistent identity and use authenticated RPCs',async()=>{
 const {client,calls,values}=fixture();await Promise.all([client.rate('post',5),client.report('post','spam')]);
 assert.equal(calls.filter(call=>call.url.includes('/auth/v1/signup')).length,1);
 assert.equal(values[SESSION_KEY].project,config.url);
 for(const call of calls.filter(call=>call.url.includes('/rpc/')))assert.equal(call.headers.Authorization,'Bearer access');
 await client.remove('post');assert.equal(calls.filter(call=>call.url.includes('/auth/')).length,1);
});
test('a concurrent read cannot make a first write unauthenticated',async()=>{
 const {client,calls}=fixture();await Promise.all([client.catalog(),client.rate('post',4)]);
 assert.equal(calls.find(call=>call.url.endsWith('/community_rate')).headers.Authorization,'Bearer access');
});
test('expired sessions refresh rather than changing ownership',async()=>{
 const {client,calls,values}=fixture();values[SESSION_KEY]={project:config.url,expires_at:1,refresh_token:'old-refresh'};
 await client.rate('post',null);
 assert.ok(calls[0].url.endsWith('/token?grant_type=refresh_token'));assert.equal(calls[0].body.refresh_token,'old-refresh');
 assert.equal(calls[1].body.p_stars,null);
});
test('refresh failure is surfaced without replacing identity',async()=>{
 const {client,calls,values}=fixture(()=>{throw Error('Refresh failed');});values[SESSION_KEY]={project:config.url,expires_at:1,refresh_token:'old'};
 await assert.rejects(client.rate('post',5),/Refresh failed/);
 assert.equal(calls.length,1);assert.equal(values[SESSION_KEY].refresh_token,'old');
});
test('rejects secret keys and mismatched projects before network access',async()=>{
 const {client,values,calls}=fixture();values[SESSION_KEY]={project:'https://another.supabase.co'};
 await assert.rejects(client.catalog(),/project Supabase khác/);assert.equal(calls.length,0);
 const dangerous=createClient({config:{...config,publishableKey:'sb_secret_bad'},storage:{}});
 assert.equal(dangerous.configured(),false);
 const serviceRole=btoa(JSON.stringify({role:'service_role'}));
 assert.equal(createClient({config:{...config,publishableKey:'x.'+serviceRole+'.x'},storage:{}}).configured(),false);
});
