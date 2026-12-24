// Explicit SQL fixtures, separate from production migrations. No real user data.
const fs=require('node:fs'),path=require('node:path');
const uid=n=>'6b7e3c10-9a81-4d45-9f20-'+String(n).padStart(12,'0');
const pid=n=>'4f8c2e70-194b-4ef8-a627-'+String(n).padStart(12,'0');
const samples=[
 {stage:'capture:150',title:'[Mẫu] Mewtwo · nhiều lượt đánh giá',ids:[248,94,212,635,282,71501],votes:[5,5,5,5,5,5,5,5,4,4]},
 {stage:'capture:150',title:'[Mẫu] Mewtwo · một lượt 5 sao',ids:[94,65,149,130,143,25],votes:[5]},
 {stage:'capture:150',title:'[Mẫu] Mewtwo · ý kiến trái chiều',ids:[25,6,9,3,18,76],votes:[1,2,3,4,5]},
 {stage:'capture:150',title:'[Mẫu] Mewtwo · chưa có đánh giá',ids:[197,248,461,625,635,212],votes:[]},
 {stage:'capture:493',title:'[Mẫu] Arceus · đội hình tham khảo',ids:[448,68,214,286,475,73841],votes:[4,4,4,3,3]},
 {stage:'legendary:73841',title:'[Mẫu] Mega Rayquaza · đội hình hệ Băng',ids:[473,461,131,144,478,646],votes:[5,5,5,5,4,4]}
];
const dex=new Map(require('../extension/pokedex-reference.js').pokemon.map(mon=>[mon.id,mon]));
const quote=s=>"'"+s.replaceAll("'","''")+"'";
let sql='-- Labeled synthetic teams and ratings for UI review. Run explicitly, not a migration.\n-- Fixed isolated IDs make this seed repeatable and precisely removable.\nbegin;\n';
for(let n=1;n<=16;n++)sql+=`insert into auth.users(id) values('${uid(n)}') on conflict(id) do nothing;\n`;
for(const [index,sample] of samples.entries()){
 const team=sample.ids.map((id,slot)=>({id,name:dex.get(id)?.name||String(id),shiny:false,build:'',slot:slot+1}));
 sql+=`insert into community_private.posts(id,author_id,stage_id,title,game_version,notes,team) values('${pid(index+1)}','${uid(index+1)}',${quote(sample.stage)},${quote(sample.title)},'f62bce8f30','Dữ liệu mẫu tổng hợp để kiểm tra giao diện, không phải đánh giá thật.',${quote(JSON.stringify(team))}::jsonb) on conflict(id) do nothing;\n`;
 for(const [vote,stars] of sample.votes.entries())sql+=`insert into community_private.ratings(post_id,user_id,stars) values('${pid(index+1)}','${uid(vote+7)}',${stars}) on conflict(post_id,user_id) do nothing;\n`;
}
sql+='commit;\n';
const dir=path.join(__dirname,'../supabase/fixtures');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'community-demo.sql'),sql);
const posts=samples.map((_,i)=>quote(pid(i+1))).join(','),users=Array.from({length:16},(_,i)=>quote(uid(i+1))).join(',');
fs.writeFileSync(path.join(dir,'remove-community-demo.sql'),`-- Removes only the exact labeled sample posts and unused fixture identities.\nbegin;\ndelete from community_private.posts where id in (${posts});\ndelete from auth.users u where u.id in (${users}) and not exists(select 1 from community_private.posts p where p.author_id=u.id) and not exists(select 1 from community_private.ratings r where r.user_id=u.id) and not exists(select 1 from community_private.reports r where r.user_id=u.id) and not exists(select 1 from community_private.actions a where a.user_id=u.id);\ncommit;\n`);
console.log(JSON.stringify({samplePosts:samples.length,sampleRatings:samples.reduce((n,x)=>n+x.votes.length,0)}));
