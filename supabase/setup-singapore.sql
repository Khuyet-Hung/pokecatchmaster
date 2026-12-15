-- Run as the project owner. Public clients can only use the RPCs below.
begin;
create schema if not exists community_private;
revoke all on schema community_private from public, anon, authenticated;

create table public.community_stages (
 id text primary key check(length(id) between 1 and 100),
 name text not null check(length(name) between 1 and 200),
 kind text not null check(kind in ('chapter','raid','legendary')),
 region text not null default '',
 search_text text not null default ''
);
alter table public.community_stages enable row level security;
revoke all on public.community_stages from public, anon, authenticated;

create table community_private.posts (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users(id),
 stage_id text not null references public.community_stages(id),
 title text not null check(length(trim(title)) between 3 and 120),
 nickname text not null default '' check(length(nickname)<=40),
 difficulty text not null default '' check(length(difficulty)<=80),
 game_version text not null default '' check(length(game_version)<=80),
 notes text not null default '' check(length(notes)<=4000),
 team jsonb not null check(jsonb_typeof(team)='array' and jsonb_array_length(team) between 1 and 6),
 status text not null default 'published' check(status in ('published','hidden')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index on community_private.posts(stage_id,created_at desc) where status='published';
create table community_private.ratings (
 post_id uuid not null references community_private.posts(id) on delete cascade,
 user_id uuid not null references auth.users(id),
 stars smallint not null check(stars between 1 and 5),
 primary key(post_id,user_id)
);
create table community_private.reports (
 post_id uuid not null references community_private.posts(id) on delete cascade,
 user_id uuid not null references auth.users(id),
 reason text not null check(reason in ('spam','incorrect','offensive','other')),
 created_at timestamptz not null default now(),
 primary key(post_id,user_id)
);
create table community_private.actions (
 user_id uuid not null references auth.users(id),
 action text not null,
 happened_at timestamptz not null default now()
);
create index on community_private.actions(user_id,action,happened_at desc);
alter table community_private.posts enable row level security;
alter table community_private.ratings enable row level security;
alter table community_private.reports enable row level security;
alter table community_private.actions enable row level security;
revoke all on all tables in schema community_private from public, anon, authenticated;

-- Serialize writes per identity so simultaneous requests cannot evade the limit.
create function community_private.guard(p_action text,p_limit integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null then raise exception 'Cần có phiên ẩn danh để thực hiện thao tác.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 if (select count(*) from community_private.actions where user_id=actor and action=p_action and happened_at>now()-interval '1 hour')>=p_limit then
  raise exception 'Bạn thao tác quá nhanh. Hãy thử lại sau.';
 end if;
 delete from community_private.actions where user_id=actor and happened_at<now()-interval '1 day';
 insert into community_private.actions(user_id,action) values(actor,p_action);
 return actor;
end $$;
revoke all on function community_private.guard(text,integer) from public,anon,authenticated;

create function public.community_catalog() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(s) || jsonb_build_object('post_count',
  (select count(*) from community_private.posts p where p.stage_id=s.id and p.status='published')) order by s.kind,s.id),'[]'::jsonb)
 from public.community_stages s;
$$;

-- Only aggregates and the caller's own rating/report are returned, never user IDs.
create function public.community_list(p_stage text,p_sort text default 'recommended',p_page integer default 0,p_difficulty text default '')
returns jsonb language sql stable security definer set search_path='' as $$
 with ranked as (
  select p.id,p.stage_id,p.title,p.nickname,p.difficulty,p.game_version,p.notes,p.team,p.created_at,p.updated_at,
   p.author_id=auth.uid() as is_owner,
   coalesce(r.votes,0) as rating_count,coalesce(r.average,0) as rating_average,
   (coalesce(r.total,0)+5.0*3.5)/(coalesce(r.votes,0)+5.0) as score,
   (select stars from community_private.ratings where post_id=p.id and user_id=auth.uid()) as my_rating,
   exists(select 1 from community_private.reports where post_id=p.id and user_id=auth.uid()) as reported
  from community_private.posts p
  left join lateral (select count(*) as votes,avg(stars) as average,sum(stars) as total from community_private.ratings where post_id=p.id) r on true
  where p.stage_id=p_stage and p.status='published'
   and (p_difficulty='' or position(lower(left(p_difficulty,80)) in lower(p.difficulty))>0)
 ), paged as (
  select * from ranked order by
   case when p_sort='recommended' then score end desc,
   case when p_sort='ratings' then rating_count end desc,
   created_at desc,id
  limit 20 offset greatest(0,least(coalesce(p_page,0),10000))*20
 )
 select jsonb_build_object('total',(select count(*) from ranked),'items',coalesce((select jsonb_agg(to_jsonb(paged)) from paged),'[]'::jsonb));
$$;

create function public.community_save(p_stage text,p_title text,p_nickname text,p_difficulty text,p_version text,p_notes text,p_team jsonb,p_id uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; saved uuid; member jsonb;
begin
 actor:=community_private.guard(case when p_id is null then 'post' else 'edit' end,case when p_id is null then 5 else 20 end);
 if p_team is null or jsonb_typeof(p_team)<>'array' then raise exception 'Đội hình không hợp lệ.';end if;
 if jsonb_array_length(p_team) not between 1 and 6 then raise exception 'Chọn từ 1 đến 6 Pokémon.';end if;
 for member in select value from jsonb_array_elements(p_team) loop
  if jsonb_typeof(member)<>'object' or jsonb_typeof(member->'id') is distinct from 'number'
   or (member->>'id')!~'^[1-9][0-9]{0,6}$'
   or jsonb_typeof(member->'name') is distinct from 'string' or length(member->>'name') not between 1 and 100
   or jsonb_typeof(member->'build') is distinct from 'string' or length(member->>'build')>500
   or jsonb_typeof(member->'shiny') is distinct from 'boolean'
   or (select count(*) from jsonb_object_keys(member))<>4 then
    raise exception 'Thông tin Pokémon không hợp lệ.';
  end if;
 end loop;
 if p_id is null then
  insert into community_private.posts(author_id,stage_id,title,nickname,difficulty,game_version,notes,team)
   values(actor,p_stage,trim(p_title),trim(p_nickname),trim(p_difficulty),trim(p_version),p_notes,p_team) returning id into saved;
 else
  update community_private.posts set stage_id=p_stage,title=trim(p_title),nickname=trim(p_nickname),difficulty=trim(p_difficulty),game_version=trim(p_version),notes=p_notes,team=p_team,updated_at=now()
   where id=p_id and author_id=actor and status='published' returning id into saved;
  if saved is null then raise exception 'Bạn không có quyền sửa đội hình này.';end if;
 end if;
 return saved;
end $$;

create function public.community_delete(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
 actor:=community_private.guard('delete',20);
 delete from community_private.posts where id=p_id and author_id=actor;
 if not found then raise exception 'Bạn không có quyền xóa đội hình này.';end if;
end $$;

create function public.community_rate(p_id uuid,p_stars integer) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
 actor:=community_private.guard('rate',60);
 -- Holding a row lock also serializes rating and author edits/deletion.
 if not exists(select 1 from community_private.posts where id=p_id and status='published' and author_id<>actor for share) then
  raise exception 'Không thể đánh giá bài của mình hoặc bài không còn hiển thị.';
 end if;
 if p_stars is null then
  delete from community_private.ratings where post_id=p_id and user_id=actor;
 else
  if p_stars not between 1 and 5 then raise exception 'Chọn từ 1 đến 5 sao.';end if;
  insert into community_private.ratings(post_id,user_id,stars) values(p_id,actor,p_stars)
   on conflict(post_id,user_id) do update set stars=excluded.stars;
 end if;
end $$;

create function public.community_report(p_id uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
 actor:=community_private.guard('report',10);
 if not exists(select 1 from community_private.posts where id=p_id and status='published' for share) then raise exception 'Bài không còn hiển thị.';end if;
 insert into community_private.reports(post_id,user_id,reason) values(p_id,actor,p_reason)
  on conflict(post_id,user_id) do nothing;
end $$;

revoke all on function public.community_catalog() from public,anon,authenticated;
revoke all on function public.community_list(text,text,integer,text) from public,anon,authenticated;
revoke all on function public.community_save(text,text,text,text,text,text,jsonb,uuid) from public,anon,authenticated;
revoke all on function public.community_delete(uuid) from public,anon,authenticated;
revoke all on function public.community_rate(uuid,integer) from public,anon,authenticated;
revoke all on function public.community_report(uuid,text) from public,anon,authenticated;
grant execute on function public.community_catalog(),public.community_list(text,text,integer,text) to anon,authenticated;
grant execute on function public.community_save(text,text,text,text,text,text,jsonb,uuid),public.community_delete(uuid),public.community_rate(uuid,integer),public.community_report(uuid,text) to authenticated;
commit;

-- Canonical map/boss catalogue. Generated from public game build f62bce8f30.
insert into public.community_stages(id,name,kind,region,search_text) values
 ('chapter:1','Chapter 1 · Boulder Badge','chapter','Kanto','Boulder Badge Brock Brock Route 1 Route 2 Viridian Forest'),
 ('chapter:2','Chapter 2 · Cascade Badge','chapter','Kanto','Cascade Badge Misty Misty Route 3 Mt. Moon Route 4 Nugget Bridge'),
 ('chapter:3','Chapter 3 · Thunder Badge','chapter','Kanto','Thunder Badge Lt. Surge Lt. Surge Route 5 Route 6 Océane Route 11 Diglett''s Cave'),
 ('chapter:4','Chapter 4 · Rainbow Badge','chapter','Kanto','Rainbow Badge Erika Erika Route 9 Route 10 Cave Route 8 Route 7'),
 ('chapter:5','Chapter 5 · Soul Badge','chapter','Kanto','Soul Badge Koga Koga Pokémon Tower Route 12-13 Route 14-15 Safari Zone'),
 ('chapter:6','Chapter 6 · Marsh Badge','chapter','Kanto','Marsh Badge Sabrina Sabrina Cycling Road Rocket Hideout Routes 7-8 Silph Co.'),
 ('chapter:7','Chapter 7 · Volcano Badge','chapter','Kanto','Volcano Badge Blaine Blaine Routes 19-20 Power Plant Seafoam Islands Pokémon Mansion'),
 ('chapter:8','Chapter 8 · Earth Badge','chapter','Kanto','Earth Badge Giovanni Giovanni Route 21 Route 1 Viridian Forest Route 22'),
 ('chapter:9','Chapter 9 · Victory Road','chapter','Kanto','Victory Road Blue Route 23 Victory Road'),
 ('chapter:10','Chapter 10 · Elite Four: Lorelei','chapter','Kanto','Elite Four: Lorelei Lorelei Hall'),
 ('chapter:11','Chapter 11 · Elite Four: Bruno','chapter','Kanto','Elite Four: Bruno Bruno Hall'),
 ('chapter:12','Chapter 12 · Elite Four: Agatha','chapter','Kanto','Elite Four: Agatha Agatha Hall'),
 ('chapter:13','Chapter 13 · Elite Four: Lance','chapter','Kanto','Elite Four: Lance Lance Hall'),
 ('chapter:14','Chapter 14 · League Champion','chapter','Kanto','League Champion Blue Hall'),
 ('chapter:15','Chapter 15 · Zephyr Badge','chapter','Johto','Zephyr Badge Falkner Falkner Route 29 Routes 30-31 Sprout Tower'),
 ('chapter:16','Chapter 16 · Hive Badge','chapter','Johto','Hive Badge Bugsy Bugsy Route 32 Ruins of Alph Union Cave Route 33 Slowpoke Well'),
 ('chapter:17','Chapter 17 · Plain Badge','chapter','Johto','Plain Badge Whitney Whitney Ilex Forest Route 34 Route 35'),
 ('chapter:18','Chapter 18 · Fog Badge','chapter','Johto','Fog Badge Morty Morty National Park Route 36 Route 37 Burned Tower'),
 ('chapter:19','Chapter 19 · Storm Badge','chapter','Johto','Storm Badge Chuck Chuck Route 38 Route 39 Routes 40-41'),
 ('chapter:20','Chapter 20 · Mineral Badge','chapter','Johto','Mineral Badge Jasmine Jasmine Whirl Islands Route 39 Glitter Lighthouse'),
 ('chapter:21','Chapter 21 · Lake of Rage','chapter','Johto','Lake of Rage Route 42 Mt. Mortar Route 43 Lake of Rage'),
 ('chapter:22','Chapter 22 · Glacier Badge','chapter','Johto','Glacier Badge Frédo Frédo Route 43 Rocket Hideout Rocket Hideout B2F'),
 ('chapter:23','Chapter 23 · Radio Tower','chapter','Johto','Radio Tower Rocket Executive Goldenrod City Basement Radio Tower'),
 ('chapter:24','Chapter 24 · Rising Badge','chapter','Johto','Rising Badge Clair Clair Route 44 Ice Path Routes 45-46 Dragon''s Den'),
 ('chapter:25','Chapter 25 · Victory Road','chapter','Johto','Victory Road Silver Route 26 Route 27 Victory Road'),
 ('chapter:26','Chapter 26 · Elite Four: Will','chapter','Johto','Elite Four: Will Clément Hall'),
 ('chapter:27','Chapter 27 · Elite Four: Koga','chapter','Johto','Elite Four: Koga Koga Hall'),
 ('chapter:28','Chapter 28 · Elite Four: Bruno','chapter','Johto','Elite Four: Bruno Bruno Hall'),
 ('chapter:29','Chapter 29 · Elite Four: Karen','chapter','Johto','Elite Four: Karen Karen Hall'),
 ('chapter:30','Chapter 30 · League Champion','chapter','Johto','League Champion Lance Hall'),
 ('chapter:31','Chapter 31 · Mt. Silver','chapter','Johto','Mt. Silver Red Route 22 Route 28 Mt. Silver Summit'),
 ('chapter:32','Chapter 32 · Stone Badge','chapter','Hoenn','Stone Badge Roxanne Roxanne Route 101 Routes 102-103 Route 104 Petalburg Woods'),
 ('chapter:33','Chapter 33 · Knuckle Badge','chapter','Hoenn','Knuckle Badge Brawly Brawly Route 116 Rusturf Tunnel Routes 105-106 Granite Cave'),
 ('chapter:34','Chapter 34 · Dynamo Badge','chapter','Hoenn','Dynamo Badge Voltère Voltère Routes 107-108 Épave Route 109 Route 110'),
 ('chapter:35','Chapter 35 · Heat Badge','chapter','Hoenn','Heat Badge Flannery Flannery Route 117 Route 112 Fiery Path Route 113 Jagged Pass'),
 ('chapter:36','Chapter 36 · Mt. Chimney','chapter','Hoenn','Mt. Chimney Maxie Route 114 Meteor Falls Mt. Chimney'),
 ('chapter:37','Chapter 37 · Balance Badge','chapter','Hoenn','Balance Badge Norman Norman Route 111 Desert Mirage Tower New Mauville Rusturf Tunnel Route 104'),
 ('chapter:38','Chapter 38 · Feather Badge','chapter','Hoenn','Feather Badge Alizée Alizée Route 118 Route 123 Route 119 Weather Institute Route 120'),
 ('chapter:39','Chapter 39 · Mt. Pyre','chapter','Hoenn','Mt. Pyre Team Aqua Admin Route 121 Safari Zone Route 122 Mt. Pyre Mt. Pyre Summit Aqua Hideout'),
 ('chapter:40','Chapter 40 · Mind Badge','chapter','Hoenn','Mind Badge Tate & Liza Tate & Liza Route 124 Route 125 Shoal Cave Ice Room Space Center'),
 ('chapter:41','Chapter 41 · The Crisis','chapter','Hoenn','The Crisis Archie Magma Hideout Route 128 Seafloor Seafloor Cavern'),
 ('chapter:42','Chapter 42 · Rain Badge','chapter','Hoenn','Rain Badge Juan Juan Route 126 Cave of Origin Route 127 Routes 129-131 Routes 132-134'),
 ('chapter:43','Chapter 43 · Victory Road','chapter','Hoenn','Victory Road Wally Éternara Victory Road'),
 ('chapter:44','Chapter 44 · Elite Four: Sidney','chapter','Hoenn','Elite Four: Sidney Sidney Hall'),
 ('chapter:45','Chapter 45 · Elite Four: Phoebe','chapter','Hoenn','Elite Four: Phoebe Phoebe Hall'),
 ('chapter:46','Chapter 46 · Elite Four: Glacia','chapter','Hoenn','Elite Four: Glacia Glacia Hall'),
 ('chapter:47','Chapter 47 · Elite Four: Drake','chapter','Hoenn','Elite Four: Drake Drake Hall'),
 ('chapter:48','Chapter 48 · League Champion','chapter','Hoenn','League Champion Steven Hall'),
 ('chapter:49','Chapter 49 · Coal Badge','chapter','Sinnoh','Coal Badge Roark Roark Route 201 Lake Verity Route 202 Route 203 Oreburgh Gate Oreburgh Mine'),
 ('chapter:50','Chapter 50 · Forest Badge','chapter','Sinnoh','Forest Badge Gardenia Gardenia Route 204 Floaroma Meadow Route 205 (south) Valley Windworks Eterna Forest Old Chateau Route 205 (east) Galactic Eterna Building'),
 ('chapter:51','Chapter 51 · Relic Badge','chapter','Sinnoh','Relic Badge Kiméra Kiméra Route 206 Wayward Cave Route 207 Mt. Coronet Route 208 Amity Square'),
 ('chapter:52','Chapter 52 · Cobble Badge','chapter','Sinnoh','Cobble Badge Mélina Mélina Route 209 Lost Tower Solaceon Ruins Route 210 (south) Route 215'),
 ('chapter:53','Chapter 53 · Fen Badge','chapter','Sinnoh','Fen Badge Crasher Wake Crasher Wake Galactic Warehouse Route 214 Maniac Tunnel Valor Lakefront Route 213 Great Marsh Route 212 (south) Trophy Garden Route 212 (north)'),
 ('chapter:54','Chapter 54 · Mine Badge','chapter','Sinnoh','Mine Badge Byron Byron Route 210 (north) Route 211 Mt. Coronet (Route 211) Route 218'),
 ('chapter:55','Chapter 55 · The Lakes','chapter','Sinnoh','The Lakes Mars Iron Island Shore Iron Island Drained Lake Valor Lake Verity'),
 ('chapter:56','Chapter 56 · Icicle Badge','chapter','Sinnoh','Icicle Badge Candice Candice Mt. Coronet (Route 216) Route 216 Route 217 Acuity Lakefront Lake Acuity'),
 ('chapter:57','Chapter 57 · Galactic HQ','chapter','Sinnoh','Galactic HQ Saturn Galactic HQ'),
 ('chapter:58','Chapter 58 · Distortion World','chapter','Sinnoh','Distortion World Hélio Mt. Coronet Snowy Mt. Coronet Sendoff Spring'),
 ('chapter:59','Chapter 59 · Beacon Badge','chapter','Sinnoh','Beacon Badge Volkner Volkner Route 219 Sea Route 220 Route 221 Route 222'),
 ('chapter:60','Chapter 60 · Victory Road','chapter','Sinnoh','Victory Road Barry Sea Route 223 Victory Road'),
 ('chapter:61','Chapter 61 · Elite Four: Aaron','chapter','Sinnoh','Elite Four: Aaron Aaron Hall'),
 ('chapter:62','Chapter 62 · Elite Four: Bertha','chapter','Sinnoh','Elite Four: Bertha Bertha Hall'),
 ('chapter:63','Chapter 63 · Elite Four: Flint','chapter','Sinnoh','Elite Four: Flint Flint Hall'),
 ('chapter:64','Chapter 64 · Elite Four: Lucian','chapter','Sinnoh','Elite Four: Lucian Lucian Hall'),
 ('chapter:65','Chapter 65 · League Champion','chapter','Sinnoh','League Champion Cynthia Hall'),
 ('chapter:66','Chapter 66 · Stark Mountain','chapter','Sinnoh','Stark Mountain Charon Route 225 Sea Route 226 Route 227 Route 228 Stark Mountain'),
 ('chapter:67','Chapter 67 · Trio Badge','chapter','Unova','Trio Badge Cilan Cilan Route 1 Route 2 Striaton City Dreamyard'),
 ('chapter:68','Chapter 68 · Basic Badge','chapter','Unova','Basic Badge Aloé Aloé Route 3 Wellspring Cave Route 3 (east) Nacrene City'),
 ('chapter:69','Chapter 69 · Insect Badge','chapter','Unova','Insect Badge Burgh Burgh Pinwheel Forest Pinwheel Forest (east) Skyarrow Bridge Volucité'),
 ('chapter:70','Chapter 70 · Relic Castle','chapter','Unova','Relic Castle Cheren Route 4 Desert Resort Relic Castle'),
 ('chapter:71','Chapter 71 · Bolt Badge','chapter','Unova','Bolt Badge Elesa Elesa Route 4 (north) Méanville Route 16 Route 5'),
 ('chapter:72','Chapter 72 · Quake Badge','chapter','Unova','Quake Badge Clay Clay Driftveil Drawbridge Driftveil City Cold Storage'),
 ('chapter:73','Chapter 73 · Jet Badge','chapter','Unova','Jet Badge Skyla Skyla Route 6 Route 6 (north) Chargestone Cave Mistralton Cave'),
 ('chapter:74','Chapter 74 · Freeze Badge','chapter','Unova','Freeze Badge Brycen Brycen Route 7 Celestial Tower Route 7 (north) Twist Mountain Icirrus City'),
 ('chapter:75','Chapter 75 · Dragonspiral Tower','chapter','Unova','Dragonspiral Tower Bianca Moor of Icirrus Route 8 Dragonspiral Tower Dragonspiral Tower'),
 ('chapter:76','Chapter 76 · Legend Badge','chapter','Unova','Legend Badge Drayden Drayden Route 9 Route 9 (east) Opelucid City'),
 ('chapter:77','Chapter 77 · Victory Road','chapter','Unova','Victory Road Cheren Route 10 Victory Road Victory Road'),
 ('chapter:78','Chapter 78 · Elite Four: Shauntal','chapter','Unova','Elite Four: Shauntal Shauntal Hall'),
 ('chapter:79','Chapter 79 · Elite Four: Grimsley','chapter','Unova','Elite Four: Grimsley Grimsley Hall'),
 ('chapter:80','Chapter 80 · Elite Four: Caitlin','chapter','Unova','Elite Four: Caitlin Caitlin Hall'),
 ('chapter:81','Chapter 81 · Elite Four: Marshal','chapter','Unova','Elite Four: Marshal Marshal Hall'),
 ('chapter:82','Chapter 82 · N''s Castle','chapter','Unova','N''s Castle N N''s Castle'),
 ('chapter:83','Chapter 83 · Ghetsis','chapter','Unova','Ghetsis Ghetsis N''s Castle'),
 ('chapter:84','Chapter 84 · Giant Chasm','chapter','Unova','Giant Chasm Alder Route 11 Village Bridge Route 12 Route 13 Undella Bay Route 14 Route 15 White Forest Black City Route 16 Lostlorn Forest Giant Chasm'),
 ('chapter:85','Chapter 85 · Bug Badge','chapter','Kalos','Bug Badge Viola Viola Route 2 Santalune Forest Route 3 Route 22'),
 ('chapter:86','Chapter 86 · Lumiose City','chapter','Kalos','Lumiose City Professor Sycamore''s Lab Route 4 Lumiose City Lumiose City (Boulevard) Lumiose City (Prism Tower)'),
 ('chapter:87','Chapter 87 · Parfum Palace','chapter','Kalos','Parfum Palace Route 5 Camphrier Town Route 6 Parfum Palace Route 7 Connecting Cave'),
 ('chapter:88','Chapter 88 · Cliff Badge','chapter','Kalos','Cliff Badge Grant Grant Route 8 Ambrette Town Route 9 Glittering Cave Cyllage City'),
 ('chapter:89','Chapter 89 · Rumble Badge','chapter','Kalos','Rumble Badge Cornélia Cornélia Route 10 Route 11 Reflection Cave Shalour City'),
 ('chapter:90','Chapter 90 · Plant Badge','chapter','Kalos','Plant Badge Ramos Ramos Route 12 Azure Bay Coumarine City'),
 ('chapter:91','Chapter 91 · Voltage Badge','chapter','Kalos','Voltage Badge Clemont Clemont Route 13 Lumiose City Route 13 (north) Kalos Power Plant Lumiose City (Prism Tower)'),
 ('chapter:92','Chapter 92 · Fairy Badge','chapter','Kalos','Fairy Badge Valériane Valériane Route 14 Laverre City Poké Ball Factory'),
 ('chapter:93','Chapter 93 · Psychic Badge','chapter','Kalos','Psychic Badge Olympia Olympia Route 15 Route 16 Lost Hotel Dendemille Town Frost Cavern Route 17 Anistar City'),
 ('chapter:94','Chapter 94 · Team Flare','chapter','Kalos','Team Flare Team Flare Secret HQ (depths) Lumiose City Lysandre Labs Geosenge Town Team Flare Secret HQ Team Flare Secret HQ (depths)'),
 ('chapter:95','Chapter 95 · Iceberg Badge','chapter','Kalos','Iceberg Badge Wulfric Wulfric Route 18 Couriway Town Route 19 Route 19 (west) Snowbelle City'),
 ('chapter:96','Chapter 96 · Victory Road','chapter','Kalos','Victory Road Route 20 Pokémon Village Route 21 Victory Road Victory Road (summit)'),
 ('chapter:97','Chapter 97 · Elite Four: Malva','chapter','Kalos','Elite Four: Malva Malva Hall'),
 ('chapter:98','Chapter 98 · Elite Four: Siebold','chapter','Kalos','Elite Four: Siebold Siebold Hall'),
 ('chapter:99','Chapter 99 · Elite Four: Wikstrom','chapter','Kalos','Elite Four: Wikstrom Thyméo Hall'),
 ('chapter:100','Chapter 100 · Elite Four: Drasna','chapter','Kalos','Elite Four: Drasna Dracéna Hall'),
 ('chapter:101','Chapter 101 · League Champion','chapter','Kalos','League Champion Dianthéa Hall'),
 ('chapter:102','Chapter 102 · After the League','chapter','Kalos','After the League AZ Kiloude City Battle Maison Friend Safari Terminus Cave Terminus Cave (depths)'),
 ('raid:pidgeotite','Mega Pidgeot · Kanto Route 1','raid','Kanto','Mega Pidgeot Chapter 1 Kanto Route 1'),
 ('raid:slowbronite','Mega Slowbro · Kanto Routes 12–13','raid','Kanto','Mega Slowbro Chapter 5 Kanto Routes 12–13'),
 ('raid:gyaradosite','Mega Gyarados · Lake of Rage','raid','Johto','Mega Gyarados Chapter 21 Lake of Rage'),
 ('raid:manectite','Mega Manectric · Hoenn Route 110','raid','Hoenn','Mega Manectric Chapter 34 Hoenn Route 110'),
 ('raid:altarianite','Mega Altaria · Hoenn Route 114','raid','Hoenn','Mega Altaria Chapter 36 Hoenn Route 114'),
 ('raid:absolite','Mega Absol · Hoenn Route 120','raid','Hoenn','Mega Absol Chapter 38 Hoenn Route 120'),
 ('raid:glalitite','Mega Glalie · Mt. Pyre Summit','raid','Hoenn','Mega Glalie Chapter 39 Mt. Pyre Summit'),
 ('raid:sharpedonite','Mega Sharpedo · Hoenn Route 124','raid','Hoenn','Mega Sharpedo Chapter 40 Hoenn Route 124'),
 ('raid:abomasite','Mega Abomasnow · Sinnoh Route 216','raid','Sinnoh','Mega Abomasnow Chapter 56 Sinnoh Route 216'),
 ('raid:lucarionite','Mega Lucario · Tower of Mastery','raid','Kalos','Mega Lucario Chapter 90 Tower of Mastery'),
 ('legendary:71501','Mega Mewtwo X · Cerulean Cave','legendary','','Mega Mewtwo X Cerulean Cave'),
 ('legendary:73801','Mega Latias · Southern Island','legendary','','Mega Latias Southern Island'),
 ('legendary:73821','Primal Kyogre · Cave of Origin','legendary','','Primal Kyogre Cave of Origin'),
 ('legendary:77191','Mega Diancie · Reflection Cave','legendary','','Mega Diancie Reflection Cave'),
 ('legendary:71502','Mega Mewtwo Y · Cerulean Cave','legendary','','Mega Mewtwo Y Cerulean Cave'),
 ('legendary:73841','Mega Rayquaza · Sky Pillar','legendary','','Mega Rayquaza Sky Pillar'),
 ('legendary:73811','Mega Latios · Southern Island','legendary','','Mega Latios Southern Island'),
 ('legendary:73831','Primal Groudon · Cave of Origin','legendary','','Primal Groudon Cave of Origin')
on conflict(id) do update set name=excluded.name,kind=excluded.kind,region=excluded.region,search_text=excluded.search_text;

-- Capture-boss metadata and archival of retired community categories.
begin;
alter table public.community_stages
 add column pokemon_id integer check(pokemon_id between 1 and 9999999),
 add column location text not null default '' check(length(location)<=200),
 add column encounter_type text not null default 'raid' check(encounter_type in ('capture','roaming','world_boss','raid')),
 add column active boolean not null default true;

-- Existing entries remain stored so retiring a category never deletes its posts.
update public.community_stages set active=false;

create or replace function public.community_catalog() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(s) || jsonb_build_object('post_count',
  (select count(*) from community_private.posts p where p.stage_id=s.id and p.status='published')) order by s.name),'[]'::jsonb)
 from public.community_stages s
 where s.active and s.kind='legendary' and s.encounter_type<>'raid';
$$;

create function community_private.require_active_stage() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.community_stages where id=new.stage_id and active and kind='legendary' and encounter_type<>'raid') then
  raise exception 'Boss này không còn trong danh mục cộng đồng.';
 end if;
 return new;
end $$;
revoke all on function community_private.require_active_stage() from public,anon,authenticated;
create trigger community_active_stage before insert or update of stage_id on community_private.posts
 for each row execute function community_private.require_active_stage();

create or replace function public.community_list(p_stage text,p_sort text default 'recommended',p_page integer default 0,p_difficulty text default '')
returns jsonb language sql stable security definer set search_path='' as $$
 with ranked as (
  select p.id,p.stage_id,p.title,p.nickname,p.difficulty,p.game_version,p.notes,p.team,p.created_at,p.updated_at,
   p.author_id=auth.uid() as is_owner,
   coalesce(r.votes,0) as rating_count,coalesce(r.average,0) as rating_average,
   (coalesce(r.total,0)+5.0*3.5)/(coalesce(r.votes,0)+5.0) as score,
   (select stars from community_private.ratings where post_id=p.id and user_id=auth.uid()) as my_rating,
   exists(select 1 from community_private.reports where post_id=p.id and user_id=auth.uid()) as reported
  from community_private.posts p
  join public.community_stages s on s.id=p.stage_id and s.active and s.kind='legendary' and s.encounter_type<>'raid'
  left join lateral (select count(*) as votes,avg(stars) as average,sum(stars) as total from community_private.ratings where post_id=p.id) r on true
  where p.stage_id=p_stage and p.status='published'
   and (p_difficulty='' or position(lower(left(p_difficulty,80)) in lower(p.difficulty))>0)
 ), paged as (
  select * from ranked order by
   case when p_sort='recommended' then score end desc,
   case when p_sort='ratings' then rating_count end desc,
   created_at desc,id
  limit 20 offset greatest(0,least(coalesce(p_page,0),10000))*20
 )
 select jsonb_build_object('total',(select count(*) from ranked),'items',coalesce((select jsonb_agg(to_jsonb(paged)) from paged),'[]'::jsonb));
$$;

create or replace function public.community_rate(p_id uuid,p_stars integer) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
 actor:=community_private.guard('rate',60);
 if not exists(select 1 from community_private.posts p
  join public.community_stages s on s.id=p.stage_id and s.active and s.kind='legendary' and s.encounter_type<>'raid'
  where p.id=p_id and p.status='published' and p.author_id<>actor for share of p) then
  raise exception 'Không thể đánh giá bài của mình hoặc bài không còn hiển thị.';
 end if;
 if p_stars is null then
  delete from community_private.ratings where post_id=p_id and user_id=actor;
 else
  if p_stars not between 1 and 5 then raise exception 'Chọn từ 1 đến 5 sao.';end if;
  insert into community_private.ratings(post_id,user_id,stars) values(p_id,actor,p_stars)
   on conflict(post_id,user_id) do update set stars=excluded.stars;
 end if;
end $$;

create or replace function public.community_report(p_id uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
 actor:=community_private.guard('report',10);
 if not exists(select 1 from community_private.posts p
  join public.community_stages s on s.id=p.stage_id and s.active and s.kind='legendary' and s.encounter_type<>'raid'
  where p.id=p_id and p.status='published' for share of p) then raise exception 'Bài không còn hiển thị.';end if;
 insert into community_private.reports(post_id,user_id,reason) values(p_id,actor,p_reason)
  on conflict(post_id,user_id) do nothing;
end $$;
commit;

-- Capture bosses from public game build f62bce8f30.
begin;
update public.community_stages set active=false where kind in ('chapter','raid') or encounter_type='raid';
insert into public.community_stages(id,name,kind,region,search_text,pokemon_id,location,encounter_type,active) values
 ('capture:144','Articuno','legendary','Kanto','Articuno Seafoam Islands Îles Écume #144',144,'Seafoam Islands','capture',true),
 ('capture:145','Zapdos','legendary','Kanto','Zapdos Power Plant Centrale #145',145,'Power Plant','capture',true),
 ('capture:146','Moltres','legendary','Kanto','Moltres Blazing Cave Grotte Ardente Victory Road #146',146,'Blazing Cave','capture',true),
 ('capture:150','Mewtwo','legendary','Kanto','Mewtwo Cerulean Cave Caverne Azurée mewto #150',150,'Cerulean Cave','capture',true),
 ('capture:151','Mew','legendary','Kanto','Mew Faraway Island Île Lointaine #151',151,'Faraway Island','capture',true),
 ('capture:243','Raikou','legendary','Johto','Raikou Roaming · Johto Roaming · Johto #243',243,'Roaming · Johto','roaming',true),
 ('capture:244','Entei','legendary','Johto','Entei Roaming · Johto Roaming · Johto #244',244,'Roaming · Johto','roaming',true),
 ('capture:245','Suicune','legendary','Johto','Suicune Roaming · Johto Roaming · Johto #245',245,'Roaming · Johto','roaming',true),
 ('capture:249','Lugia','legendary','Johto','Lugia Whirl Islands Îles Tourbillon #249',249,'Whirl Islands','capture',true),
 ('capture:250','Ho-Oh','legendary','Johto','Ho-Oh Bell Tower Tour Carillon #250',250,'Bell Tower','capture',true),
 ('capture:251','Celebi','legendary','Johto','Celebi Ilex Forest Bois aux Chênes #251',251,'Ilex Forest','capture',true),
 ('capture:377','Regirock','legendary','Hoenn','Regirock Desert Ruins Ruines du Désert #377',377,'Desert Ruins','capture',true),
 ('capture:378','Regice','legendary','Hoenn','Regice Island Cave Grotte de l''Île #378',378,'Island Cave','capture',true),
 ('capture:379','Registeel','legendary','Hoenn','Registeel Ancient Tomb Tombeau Antique #379',379,'Ancient Tomb','capture',true),
 ('capture:380','Latias','legendary','Hoenn','Latias Roaming · Hoenn Roaming · Hoenn #380',380,'Roaming · Hoenn','roaming',true),
 ('capture:381','Latios','legendary','Hoenn','Latios Roaming · Hoenn Roaming · Hoenn #381',381,'Roaming · Hoenn','roaming',true),
 ('capture:382','Kyogre','legendary','Hoenn','Kyogre Marine Cave Grotte Marine #382',382,'Marine Cave','capture',true),
 ('capture:383','Groudon','legendary','Hoenn','Groudon Terra Cave Grotte Terra #383',383,'Terra Cave','capture',true),
 ('capture:384','Rayquaza','legendary','Hoenn','Rayquaza Sky Pillar Pilier Céleste #384',384,'Sky Pillar','capture',true),
 ('capture:385','Jirachi','legendary','Hoenn','Jirachi Wishing Summit Sommet des Vœux #385',385,'Wishing Summit','capture',true),
 ('capture:386','Deoxys','legendary','Hoenn','Deoxys Birth Island Île Aurore #386',386,'Birth Island','capture',true),
 ('capture:480','Uxie','legendary','Sinnoh','Uxie Acuity Cavern Caverne Savoir #480',480,'Acuity Cavern','capture',true),
 ('capture:481','Mesprit','legendary','Sinnoh','Mesprit Roaming · Sinnoh Roaming · Sinnoh #481',481,'Roaming · Sinnoh','roaming',true),
 ('capture:482','Azelf','legendary','Sinnoh','Azelf Valor Cavern Caverne Courage #482',482,'Valor Cavern','capture',true),
 ('capture:483','Dialga','legendary','Sinnoh','Dialga Spear Pillar Colonnes Lances Temporal Rift #483',483,'Spear Pillar','capture',true),
 ('capture:484','Palkia','legendary','Sinnoh','Palkia Spear Pillar Colonnes Lances Spatial Rift #484',484,'Spear Pillar','capture',true),
 ('capture:485','Heatran','legendary','Sinnoh','Heatran Heart of Stark Mountain Cœur du Mont Abrupt #485',485,'Heart of Stark Mountain','capture',true),
 ('capture:486','Regigigas','legendary','Sinnoh','Regigigas Snowpoint Temple Temple de Frimapic #486',486,'Snowpoint Temple','capture',true),
 ('capture:487','Giratina','legendary','Sinnoh','Giratina Turnback Cave Grotte Retour #487',487,'Turnback Cave','capture',true),
 ('capture:488','Cresselia','legendary','Sinnoh','Cresselia Fullmoon Island Île Pleine Lune #488',488,'Fullmoon Island','capture',true),
 ('capture:491','Darkrai','legendary','Sinnoh','Darkrai Newmoon Island Île Nouvellune #491',491,'Newmoon Island','capture',true),
 ('capture:492','Shaymin','legendary','Sinnoh','Shaymin Flower Paradise Paradis Fleuri #492',492,'Flower Paradise','capture',true),
 ('capture:493','Arceus','legendary','Sinnoh','Arceus Hall of Origin Salle Originelle arcues #493',493,'Hall of Origin','world_boss',true),
 ('capture:494','Victini','legendary','Unova','Victini Liberty Garden Île Liberté #494',494,'Liberty Garden','capture',true),
 ('capture:638','Cobalion','legendary','Unova','Cobalion Mistralton Cave Grotte Parsemille #638',638,'Mistralton Cave','capture',true),
 ('capture:639','Terrakion','legendary','Unova','Terrakion Trial Chamber Salle Épreuve #639',639,'Trial Chamber','capture',true),
 ('capture:640','Virizion','legendary','Unova','Virizion Pinwheel Forest Forêt d''Empoigne #640',640,'Pinwheel Forest','capture',true),
 ('capture:641','Tornadus','legendary','Unova','Tornadus Roaming · Unova Roaming · Unova #641',641,'Roaming · Unova','roaming',true),
 ('capture:642','Thundurus','legendary','Unova','Thundurus Roaming · Unova Roaming · Unova #642',642,'Roaming · Unova','roaming',true),
 ('capture:643','Reshiram','legendary','Unova','Reshiram Dragonspiral Tower Tour Dragospire #643',643,'Dragonspiral Tower','capture',true),
 ('capture:644','Zekrom','legendary','Unova','Zekrom Dragonspiral Tower Tour Dragospire #644',644,'Dragonspiral Tower','capture',true),
 ('capture:645','Landorus','legendary','Unova','Landorus Abundant Shrine Autel Abondance #645',645,'Abundant Shrine','capture',true),
 ('capture:646','Kyurem','legendary','Unova','Kyurem Giant Chasm Grotte Cyclopéenne #646',646,'Giant Chasm','capture',true),
 ('capture:647','Keldeo','legendary','Unova','Keldeo Moor of Icirrus Tourbière Flocombe #647',647,'Moor of Icirrus','capture',true),
 ('capture:648','Meloetta','legendary','Unova','Meloetta Nimbasa City Musical Theater Théâtre de Méanville #648',648,'Nimbasa City Musical Theater','capture',true),
 ('capture:649','Genesect','legendary','Unova','Genesect P2 Laboratory Labo P2 #649',649,'P2 Laboratory','capture',true),
 ('capture:716','Xerneas','legendary','Kalos','Xerneas Team Flare Secret HQ Repaire Team Flare #716',716,'Team Flare Secret HQ','capture',true),
 ('capture:717','Yveltal','legendary','Kalos','Yveltal Team Flare Secret HQ Repaire Team Flare #717',717,'Team Flare Secret HQ','capture',true),
 ('capture:718','Zygarde','legendary','Kalos','Zygarde Terminus Cave Grotte Coda #718',718,'Terminus Cave','capture',true),
 ('capture:719','Diancie','legendary','Kalos','Diancie Reflection Cave Grotte Miroitante #719',719,'Reflection Cave','capture',true),
 ('capture:720','Hoopa','legendary','Kalos','Hoopa Kiloude City Batisques #720',720,'Kiloude City','capture',true),
 ('capture:721','Volcanion','legendary','Kalos','Volcanion Route 17 Route 17 #721',721,'Route 17','capture',true),
 ('capture:38601','Deoxys (Attack)','legendary','Hoenn','Deoxys (Attack) Birth Island Île Aurore #38601',38601,'Birth Island','capture',true),
 ('capture:38602','Deoxys (Defense)','legendary','Hoenn','Deoxys (Defense) Birth Island Île Aurore #38602',38602,'Birth Island','capture',true),
 ('capture:38603','Deoxys (Speed)','legendary','Hoenn','Deoxys (Speed) Birth Island Île Aurore #38603',38603,'Birth Island','capture',true),
 ('capture:48701','Giratina (Origin)','legendary','Sinnoh','Giratina (Origin) Distortion World Monde Distorsion Heart of the Distortion #48701',48701,'Distortion World','capture',true),
 ('capture:49201','Shaymin (Sky)','legendary','Sinnoh','Shaymin (Sky) Flower Paradise Paradis Fleuri Flower Paradise Skies #49201',49201,'Flower Paradise','capture',true),
 ('capture:64101','Tornadus (Therian)','legendary','Unova','Tornadus (Therian) Abundant Shrine Autel Abondance #64101',64101,'Abundant Shrine','capture',true),
 ('capture:64201','Thundurus (Therian)','legendary','Unova','Thundurus (Therian) Abundant Shrine Autel Abondance #64201',64201,'Abundant Shrine','capture',true),
 ('capture:64501','Landorus (Therian)','legendary','Unova','Landorus (Therian) Abundant Shrine Autel Abondance #64501',64501,'Abundant Shrine','capture',true),
 ('capture:64601','Black Kyurem','legendary','Unova','Black Kyurem Giant Chasm Grotte Cyclopéenne Black Kyurem #64601',64601,'Giant Chasm','capture',true),
 ('capture:64602','White Kyurem','legendary','Unova','White Kyurem Giant Chasm Grotte Cyclopéenne White Kyurem #64602',64602,'Giant Chasm','capture',true),
 ('capture:64801','Meloetta (Pirouette)','legendary','Unova','Meloetta (Pirouette) Nimbasa City Musical Theater Théâtre de Méanville Nimbasa Ballet #64801',64801,'Nimbasa City Musical Theater','capture',true),
 ('capture:64901','Genesect (Douse)','legendary','Unova','Genesect (Douse) P2 Laboratory Labo P2 #64901',64901,'P2 Laboratory','capture',true),
 ('capture:64902','Genesect (Shock)','legendary','Unova','Genesect (Shock) P2 Laboratory Labo P2 #64902',64902,'P2 Laboratory','capture',true),
 ('capture:64903','Genesect (Burn)','legendary','Unova','Genesect (Burn) P2 Laboratory Labo P2 #64903',64903,'P2 Laboratory','capture',true),
 ('capture:64904','Genesect (Chill)','legendary','Unova','Genesect (Chill) P2 Laboratory Labo P2 #64904',64904,'P2 Laboratory','capture',true),
 ('capture:72001','Hoopa (Unbound)','legendary','Kalos','Hoopa (Unbound) Kiloude City Batisques Hoopa Unbound #72001',72001,'Kiloude City','capture',true)
on conflict(id) do update set name=excluded.name,kind=excluded.kind,region=excluded.region,search_text=excluded.search_text,pokemon_id=excluded.pokemon_id,location=excluded.location,encounter_type=excluded.encounter_type,active=true;
commit;

-- Mega Legendary entries and explicit positions in icon-based teams.
begin;
alter table public.community_stages drop constraint community_stages_encounter_type_check;
alter table public.community_stages add constraint community_stages_encounter_type_check
 check(encounter_type in ('capture','roaming','world_boss','raid','mega_legendary'));

create or replace function public.community_save(p_stage text,p_title text,p_nickname text,p_difficulty text,p_version text,p_notes text,p_team jsonb,p_id uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; saved uuid; member jsonb; position_count integer;
begin
 actor:=community_private.guard(case when p_id is null then 'post' else 'edit' end,case when p_id is null then 5 else 20 end);
 if p_team is null or jsonb_typeof(p_team)<>'array' then raise exception 'Đội hình không hợp lệ.';end if;
 if jsonb_array_length(p_team) not between 1 and 6 then raise exception 'Chọn từ 1 đến 6 Pokémon.';end if;
 for member in select value from jsonb_array_elements(p_team) loop
  if jsonb_typeof(member)<>'object' or jsonb_typeof(member->'id') is distinct from 'number'
   or (member->>'id')!~'^[1-9][0-9]{0,6}$'
   or jsonb_typeof(member->'name') is distinct from 'string' or length(member->>'name') not between 1 and 100
   or jsonb_typeof(member->'build') is distinct from 'string' or length(member->>'build')>500
   or jsonb_typeof(member->'shiny') is distinct from 'boolean'
   or (member ? 'slot' and (jsonb_typeof(member->'slot') is distinct from 'number' or (member->>'slot')!~'^[1-6]$'))
   or (select count(*) from jsonb_object_keys(member))<>(case when member ? 'slot' then 5 else 4 end) then
    raise exception 'Thông tin Pokémon không hợp lệ.';
  end if;
 end loop;
 select count(distinct coalesce((value->>'slot')::integer,ordinality::integer)) into position_count
  from jsonb_array_elements(p_team) with ordinality;
 if position_count<>jsonb_array_length(p_team) then raise exception 'Mỗi vị trí chỉ được có một Pokémon.';end if;
 if p_id is null then
  insert into community_private.posts(author_id,stage_id,title,nickname,difficulty,game_version,notes,team)
   values(actor,p_stage,trim(p_title),trim(p_nickname),trim(p_difficulty),trim(p_version),p_notes,p_team) returning id into saved;
 else
  update community_private.posts set stage_id=p_stage,title=trim(p_title),nickname=trim(p_nickname),difficulty=trim(p_difficulty),game_version=trim(p_version),notes=p_notes,team=p_team,updated_at=now()
   where id=p_id and author_id=actor and status='published' returning id into saved;
  if saved is null then raise exception 'Bạn không có quyền sửa đội hình này.';end if;
 end if;
 return saved;
end $$;
commit;

-- Capture bosses from public game build f62bce8f30.
begin;
update public.community_stages set active=false where kind in ('chapter','raid') or encounter_type='raid';
insert into public.community_stages(id,name,kind,region,search_text,pokemon_id,location,encounter_type,active) values
 ('capture:144','Articuno','legendary','Kanto','Articuno Seafoam Islands Îles Écume #144',144,'Seafoam Islands','capture',true),
 ('capture:145','Zapdos','legendary','Kanto','Zapdos Power Plant Centrale #145',145,'Power Plant','capture',true),
 ('capture:146','Moltres','legendary','Kanto','Moltres Blazing Cave Grotte Ardente Victory Road #146',146,'Blazing Cave','capture',true),
 ('capture:150','Mewtwo','legendary','Kanto','Mewtwo Cerulean Cave Caverne Azurée mewto #150',150,'Cerulean Cave','capture',true),
 ('capture:151','Mew','legendary','Kanto','Mew Faraway Island Île Lointaine #151',151,'Faraway Island','capture',true),
 ('capture:243','Raikou','legendary','Johto','Raikou Roaming · Johto Roaming · Johto #243',243,'Roaming · Johto','roaming',true),
 ('capture:244','Entei','legendary','Johto','Entei Roaming · Johto Roaming · Johto #244',244,'Roaming · Johto','roaming',true),
 ('capture:245','Suicune','legendary','Johto','Suicune Roaming · Johto Roaming · Johto #245',245,'Roaming · Johto','roaming',true),
 ('capture:249','Lugia','legendary','Johto','Lugia Whirl Islands Îles Tourbillon #249',249,'Whirl Islands','capture',true),
 ('capture:250','Ho-Oh','legendary','Johto','Ho-Oh Bell Tower Tour Carillon #250',250,'Bell Tower','capture',true),
 ('capture:251','Celebi','legendary','Johto','Celebi Ilex Forest Bois aux Chênes #251',251,'Ilex Forest','capture',true),
 ('capture:377','Regirock','legendary','Hoenn','Regirock Desert Ruins Ruines du Désert #377',377,'Desert Ruins','capture',true),
 ('capture:378','Regice','legendary','Hoenn','Regice Island Cave Grotte de l''Île #378',378,'Island Cave','capture',true),
 ('capture:379','Registeel','legendary','Hoenn','Registeel Ancient Tomb Tombeau Antique #379',379,'Ancient Tomb','capture',true),
 ('capture:380','Latias','legendary','Hoenn','Latias Roaming · Hoenn Roaming · Hoenn #380',380,'Roaming · Hoenn','roaming',true),
 ('capture:381','Latios','legendary','Hoenn','Latios Roaming · Hoenn Roaming · Hoenn #381',381,'Roaming · Hoenn','roaming',true),
 ('capture:382','Kyogre','legendary','Hoenn','Kyogre Marine Cave Grotte Marine #382',382,'Marine Cave','capture',true),
 ('capture:383','Groudon','legendary','Hoenn','Groudon Terra Cave Grotte Terra #383',383,'Terra Cave','capture',true),
 ('capture:384','Rayquaza','legendary','Hoenn','Rayquaza Sky Pillar Pilier Céleste #384',384,'Sky Pillar','capture',true),
 ('capture:385','Jirachi','legendary','Hoenn','Jirachi Wishing Summit Sommet des Vœux #385',385,'Wishing Summit','capture',true),
 ('capture:386','Deoxys','legendary','Hoenn','Deoxys Birth Island Île Aurore #386',386,'Birth Island','capture',true),
 ('capture:480','Uxie','legendary','Sinnoh','Uxie Acuity Cavern Caverne Savoir #480',480,'Acuity Cavern','capture',true),
 ('capture:481','Mesprit','legendary','Sinnoh','Mesprit Roaming · Sinnoh Roaming · Sinnoh #481',481,'Roaming · Sinnoh','roaming',true),
 ('capture:482','Azelf','legendary','Sinnoh','Azelf Valor Cavern Caverne Courage #482',482,'Valor Cavern','capture',true),
 ('capture:483','Dialga','legendary','Sinnoh','Dialga Spear Pillar Colonnes Lances Temporal Rift #483',483,'Spear Pillar','capture',true),
 ('capture:484','Palkia','legendary','Sinnoh','Palkia Spear Pillar Colonnes Lances Spatial Rift #484',484,'Spear Pillar','capture',true),
 ('capture:485','Heatran','legendary','Sinnoh','Heatran Heart of Stark Mountain Cœur du Mont Abrupt #485',485,'Heart of Stark Mountain','capture',true),
 ('capture:486','Regigigas','legendary','Sinnoh','Regigigas Snowpoint Temple Temple de Frimapic #486',486,'Snowpoint Temple','capture',true),
 ('capture:487','Giratina','legendary','Sinnoh','Giratina Turnback Cave Grotte Retour #487',487,'Turnback Cave','capture',true),
 ('capture:488','Cresselia','legendary','Sinnoh','Cresselia Fullmoon Island Île Pleine Lune #488',488,'Fullmoon Island','capture',true),
 ('capture:491','Darkrai','legendary','Sinnoh','Darkrai Newmoon Island Île Nouvellune #491',491,'Newmoon Island','capture',true),
 ('capture:492','Shaymin','legendary','Sinnoh','Shaymin Flower Paradise Paradis Fleuri #492',492,'Flower Paradise','capture',true),
 ('capture:493','Arceus','legendary','Sinnoh','Arceus Hall of Origin Salle Originelle arcues #493',493,'Hall of Origin','world_boss',true),
 ('capture:494','Victini','legendary','Unova','Victini Liberty Garden Île Liberté #494',494,'Liberty Garden','capture',true),
 ('capture:638','Cobalion','legendary','Unova','Cobalion Mistralton Cave Grotte Parsemille #638',638,'Mistralton Cave','capture',true),
 ('capture:639','Terrakion','legendary','Unova','Terrakion Trial Chamber Salle Épreuve #639',639,'Trial Chamber','capture',true),
 ('capture:640','Virizion','legendary','Unova','Virizion Pinwheel Forest Forêt d''Empoigne #640',640,'Pinwheel Forest','capture',true),
 ('capture:641','Tornadus','legendary','Unova','Tornadus Roaming · Unova Roaming · Unova #641',641,'Roaming · Unova','roaming',true),
 ('capture:642','Thundurus','legendary','Unova','Thundurus Roaming · Unova Roaming · Unova #642',642,'Roaming · Unova','roaming',true),
 ('capture:643','Reshiram','legendary','Unova','Reshiram Dragonspiral Tower Tour Dragospire #643',643,'Dragonspiral Tower','capture',true),
 ('capture:644','Zekrom','legendary','Unova','Zekrom Dragonspiral Tower Tour Dragospire #644',644,'Dragonspiral Tower','capture',true),
 ('capture:645','Landorus','legendary','Unova','Landorus Abundant Shrine Autel Abondance #645',645,'Abundant Shrine','capture',true),
 ('capture:646','Kyurem','legendary','Unova','Kyurem Giant Chasm Grotte Cyclopéenne #646',646,'Giant Chasm','capture',true),
 ('capture:647','Keldeo','legendary','Unova','Keldeo Moor of Icirrus Tourbière Flocombe #647',647,'Moor of Icirrus','capture',true),
 ('capture:648','Meloetta','legendary','Unova','Meloetta Nimbasa City Musical Theater Théâtre de Méanville #648',648,'Nimbasa City Musical Theater','capture',true),
 ('capture:649','Genesect','legendary','Unova','Genesect P2 Laboratory Labo P2 #649',649,'P2 Laboratory','capture',true),
 ('capture:716','Xerneas','legendary','Kalos','Xerneas Team Flare Secret HQ Repaire Team Flare #716',716,'Team Flare Secret HQ','capture',true),
 ('capture:717','Yveltal','legendary','Kalos','Yveltal Team Flare Secret HQ Repaire Team Flare #717',717,'Team Flare Secret HQ','capture',true),
 ('capture:718','Zygarde','legendary','Kalos','Zygarde Terminus Cave Grotte Coda #718',718,'Terminus Cave','capture',true),
 ('capture:719','Diancie','legendary','Kalos','Diancie Reflection Cave Grotte Miroitante #719',719,'Reflection Cave','capture',true),
 ('capture:720','Hoopa','legendary','Kalos','Hoopa Kiloude City Batisques #720',720,'Kiloude City','capture',true),
 ('capture:721','Volcanion','legendary','Kalos','Volcanion Route 17 Route 17 #721',721,'Route 17','capture',true),
 ('capture:38601','Deoxys (Attack)','legendary','Hoenn','Deoxys (Attack) Birth Island Île Aurore #38601',38601,'Birth Island','capture',true),
 ('capture:38602','Deoxys (Defense)','legendary','Hoenn','Deoxys (Defense) Birth Island Île Aurore #38602',38602,'Birth Island','capture',true),
 ('capture:38603','Deoxys (Speed)','legendary','Hoenn','Deoxys (Speed) Birth Island Île Aurore #38603',38603,'Birth Island','capture',true),
 ('capture:48701','Giratina (Origin)','legendary','Sinnoh','Giratina (Origin) Distortion World Monde Distorsion Heart of the Distortion #48701',48701,'Distortion World','capture',true),
 ('capture:49201','Shaymin (Sky)','legendary','Sinnoh','Shaymin (Sky) Flower Paradise Paradis Fleuri Flower Paradise Skies #49201',49201,'Flower Paradise','capture',true),
 ('capture:64101','Tornadus (Therian)','legendary','Unova','Tornadus (Therian) Abundant Shrine Autel Abondance #64101',64101,'Abundant Shrine','capture',true),
 ('capture:64201','Thundurus (Therian)','legendary','Unova','Thundurus (Therian) Abundant Shrine Autel Abondance #64201',64201,'Abundant Shrine','capture',true),
 ('capture:64501','Landorus (Therian)','legendary','Unova','Landorus (Therian) Abundant Shrine Autel Abondance #64501',64501,'Abundant Shrine','capture',true),
 ('capture:64601','Black Kyurem','legendary','Unova','Black Kyurem Giant Chasm Grotte Cyclopéenne Black Kyurem #64601',64601,'Giant Chasm','capture',true),
 ('capture:64602','White Kyurem','legendary','Unova','White Kyurem Giant Chasm Grotte Cyclopéenne White Kyurem #64602',64602,'Giant Chasm','capture',true),
 ('capture:64801','Meloetta (Pirouette)','legendary','Unova','Meloetta (Pirouette) Nimbasa City Musical Theater Théâtre de Méanville Nimbasa Ballet #64801',64801,'Nimbasa City Musical Theater','capture',true),
 ('capture:64901','Genesect (Douse)','legendary','Unova','Genesect (Douse) P2 Laboratory Labo P2 #64901',64901,'P2 Laboratory','capture',true),
 ('capture:64902','Genesect (Shock)','legendary','Unova','Genesect (Shock) P2 Laboratory Labo P2 #64902',64902,'P2 Laboratory','capture',true),
 ('capture:64903','Genesect (Burn)','legendary','Unova','Genesect (Burn) P2 Laboratory Labo P2 #64903',64903,'P2 Laboratory','capture',true),
 ('capture:64904','Genesect (Chill)','legendary','Unova','Genesect (Chill) P2 Laboratory Labo P2 #64904',64904,'P2 Laboratory','capture',true),
 ('legendary:71501','Mega Mewtwo X','legendary','Kalos','Mega Mewtwo X Cerulean Cave Caverne Azurée #71501',71501,'Cerulean Cave','mega_legendary',true),
 ('legendary:71502','Mega Mewtwo Y','legendary','Kalos','Mega Mewtwo Y Cerulean Cave Caverne Azurée #71502',71502,'Cerulean Cave','mega_legendary',true),
 ('capture:72001','Hoopa (Unbound)','legendary','Kalos','Hoopa (Unbound) Kiloude City Batisques Hoopa Unbound #72001',72001,'Kiloude City','capture',true),
 ('legendary:73801','Mega Latias','legendary','Kalos','Mega Latias Southern Island Île du Sud #73801',73801,'Southern Island','mega_legendary',true),
 ('legendary:73811','Mega Latios','legendary','Kalos','Mega Latios Southern Island Île du Sud #73811',73811,'Southern Island','mega_legendary',true),
 ('legendary:73821','Primal Kyogre','legendary','Kalos','Primal Kyogre Cave of Origin Grotte Origine #73821',73821,'Cave of Origin','mega_legendary',true),
 ('legendary:73831','Primal Groudon','legendary','Kalos','Primal Groudon Cave of Origin Grotte Origine #73831',73831,'Cave of Origin','mega_legendary',true),
 ('legendary:73841','Mega Rayquaza','legendary','Kalos','Mega Rayquaza Sky Pillar Pilier Céleste #73841',73841,'Sky Pillar','mega_legendary',true),
 ('legendary:77191','Mega Diancie','legendary','Kalos','Mega Diancie Reflection Cave Grotte Miroitante #77191',77191,'Reflection Cave','mega_legendary',true)
on conflict(id) do update set name=excluded.name,kind=excluded.kind,region=excluded.region,search_text=excluded.search_text,pokemon_id=excluded.pokemon_id,location=excluded.location,encounter_type=excluded.encounter_type,active=true;
commit;

-- Published teams are immutable; authors retain the existing delete RPC.
begin;
create or replace function public.community_save(p_stage text,p_title text,p_nickname text,p_difficulty text,p_version text,p_notes text,p_team jsonb,p_id uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; saved uuid; member jsonb; position_count integer;
begin
 if p_id is not null then raise exception 'Đội hình đã đăng không thể sửa. Bạn có thể xóa và đăng đội hình mới.';end if;
 actor:=community_private.guard('post',5);
 if p_team is null or jsonb_typeof(p_team)<>'array' then raise exception 'Đội hình không hợp lệ.';end if;
 if jsonb_array_length(p_team) not between 1 and 6 then raise exception 'Chọn từ 1 đến 6 Pokémon.';end if;
 for member in select value from jsonb_array_elements(p_team) loop
  if jsonb_typeof(member)<>'object' or jsonb_typeof(member->'id') is distinct from 'number'
   or (member->>'id')!~'^[1-9][0-9]{0,6}$'
   or jsonb_typeof(member->'name') is distinct from 'string' or length(member->>'name') not between 1 and 100
   or jsonb_typeof(member->'build') is distinct from 'string' or length(member->>'build')>500
   or jsonb_typeof(member->'shiny') is distinct from 'boolean'
   or (member ? 'slot' and (jsonb_typeof(member->'slot') is distinct from 'number' or (member->>'slot')!~'^[1-6]$'))
   or (select count(*) from jsonb_object_keys(member))<>(case when member ? 'slot' then 5 else 4 end) then
    raise exception 'Thông tin Pokémon không hợp lệ.';
  end if;
 end loop;
 select count(distinct coalesce((value->>'slot')::integer,ordinality::integer)) into position_count
  from jsonb_array_elements(p_team) with ordinality;
 if position_count<>jsonb_array_length(p_team) then raise exception 'Mỗi vị trí chỉ được có một Pokémon.';end if;
 -- Normalize new teams: Shiny is irrelevant to community recommendations.
 select jsonb_agg(value || jsonb_build_object('shiny',false) order by ordinality) into p_team
  from jsonb_array_elements(p_team) with ordinality;
 insert into community_private.posts(author_id,stage_id,title,nickname,difficulty,game_version,notes,team)
  values(actor,p_stage,trim(p_title),'','',trim(p_version),'',p_team) returning id into saved;
 return saved;
end $$;
commit;

-- Published teams are immutable; authors retain the existing delete RPC.
begin;
create or replace function public.community_save(p_stage text,p_title text,p_nickname text,p_difficulty text,p_version text,p_notes text,p_team jsonb,p_id uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; saved uuid; member jsonb; position_count integer;
begin
 if p_id is not null then raise exception 'Đội hình đã đăng không thể sửa. Bạn có thể xóa và đăng đội hình mới.';end if;
 actor:=community_private.guard('post',5);
 if p_team is null or jsonb_typeof(p_team)<>'array' then raise exception 'Đội hình không hợp lệ.';end if;
 if jsonb_array_length(p_team) not between 1 and 6 then raise exception 'Chọn từ 1 đến 6 Pokémon.';end if;
 for member in select value from jsonb_array_elements(p_team) loop
  if jsonb_typeof(member)<>'object' or jsonb_typeof(member->'id') is distinct from 'number'
   or (member->>'id')!~'^[1-9][0-9]{0,6}$'
   or jsonb_typeof(member->'name') is distinct from 'string' or length(member->>'name') not between 1 and 100
   or jsonb_typeof(member->'build') is distinct from 'string' or length(member->>'build')>500
   or jsonb_typeof(member->'shiny') is distinct from 'boolean'
   or (member ? 'slot' and (jsonb_typeof(member->'slot') is distinct from 'number' or (member->>'slot')!~'^[1-6]$'))
   or (select count(*) from jsonb_object_keys(member))<>(case when member ? 'slot' then 5 else 4 end) then
    raise exception 'Thông tin Pokémon không hợp lệ.';
  end if;
 end loop;
 select count(distinct coalesce((value->>'slot')::integer,ordinality::integer)) into position_count
  from jsonb_array_elements(p_team) with ordinality;
 if position_count<>jsonb_array_length(p_team) then raise exception 'Mỗi vị trí chỉ được có một Pokémon.';end if;
 if (select count(distinct ((value->>'id') || ':' || (value->>'shiny'))) from jsonb_array_elements(p_team))<>jsonb_array_length(p_team) then raise exception 'Mỗi Pokémon cùng dạng thường/Shiny chỉ được thêm một lần.';end if;
 if p_notes is null or length(p_notes)>4000 then raise exception 'Ghi chú tối đa 4000 ký tự.';end if;
 insert into community_private.posts(author_id,stage_id,title,nickname,difficulty,game_version,notes,team)
  values(actor,p_stage,trim(p_title),'','',trim(p_version),trim(p_notes),p_team) returning id into saved;
 return saved;
end $$;
create or replace function public.community_update_notes(p_id uuid,p_notes text)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
 actor:=community_private.guard('edit_notes',20);
 if p_notes is null or length(p_notes)>4000 then raise exception 'Ghi chú tối đa 4000 ký tự.';end if;
 update community_private.posts set notes=trim(p_notes),updated_at=now()
 where id=p_id and author_id=actor and status='published';
 if not found then raise exception 'Bạn không có quyền sửa ghi chú đội hình này.';end if;
end $$;
revoke all on function public.community_update_notes(uuid,text) from public,anon;
grant execute on function public.community_update_notes(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;


-- Same boss and same ID + shiny multiset is one lineup, regardless of author, slot or metadata.
begin;
create or replace function community_private.team_key(members jsonb)
returns text language sql immutable strict parallel safe set search_path='' as $$
 select string_agg((member->>'id')::bigint::text || ':' || coalesce((member->>'shiny')::boolean,false)::integer::text,
  '|' order by (member->>'id')::bigint,coalesce((member->>'shiny')::boolean,false))
 from jsonb_array_elements(members) member;
$$;
revoke all on function community_private.team_key(jsonb) from public,anon,authenticated;
create unique index community_posts_stage_team_unique
 on community_private.posts(stage_id,community_private.team_key(team));
create or replace function public.community_save(p_stage text,p_title text,p_nickname text,p_difficulty text,p_version text,p_notes text,p_team jsonb,p_id uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; saved uuid; member jsonb; position_count integer; duplicate_constraint text;
begin
 if p_id is not null then raise exception 'Đội hình đã đăng không thể sửa. Bạn có thể xóa và đăng đội hình mới.';end if;
 actor:=community_private.guard('post',5);
 if p_team is null or jsonb_typeof(p_team)<>'array' then raise exception 'Đội hình không hợp lệ.';end if;
 if jsonb_array_length(p_team) not between 1 and 6 then raise exception 'Chọn từ 1 đến 6 Pokémon.';end if;
 for member in select value from jsonb_array_elements(p_team) loop
  if jsonb_typeof(member)<>'object' or jsonb_typeof(member->'id') is distinct from 'number'
   or (member->>'id')!~'^[1-9][0-9]{0,6}$'
   or jsonb_typeof(member->'name') is distinct from 'string' or length(member->>'name') not between 1 and 100
   or jsonb_typeof(member->'build') is distinct from 'string' or length(member->>'build')>500
   or jsonb_typeof(member->'shiny') is distinct from 'boolean'
   or (member ? 'slot' and (jsonb_typeof(member->'slot') is distinct from 'number' or (member->>'slot')!~'^[1-6]$'))
   or (select count(*) from jsonb_object_keys(member))<>(case when member ? 'slot' then 5 else 4 end) then
    raise exception 'Thông tin Pokémon không hợp lệ.';
  end if;
 end loop;
 select count(distinct coalesce((value->>'slot')::integer,ordinality::integer)) into position_count
  from jsonb_array_elements(p_team) with ordinality;
 if position_count<>jsonb_array_length(p_team) then raise exception 'Mỗi vị trí chỉ được có một Pokémon.';end if;
 if (select count(distinct ((value->>'id') || ':' || (value->>'shiny'))) from jsonb_array_elements(p_team))<>jsonb_array_length(p_team) then raise exception 'Mỗi Pokémon cùng dạng thường/Shiny chỉ được thêm một lần.';end if;
 if p_notes is null or length(p_notes)>4000 then raise exception 'Ghi chú tối đa 4000 ký tự.';end if;
 insert into community_private.posts(author_id,stage_id,title,nickname,difficulty,game_version,notes,team)
  values(actor,p_stage,trim(p_title),'','',trim(p_version),trim(p_notes),p_team) returning id into saved;
 return saved;
exception when unique_violation then
 get stacked diagnostics duplicate_constraint=constraint_name;
 if duplicate_constraint='community_posts_stage_team_unique' then
  raise exception 'Đội hình này đã tồn tại cho boss này. Đổi tiêu đề hoặc thứ tự Pokémon không tạo đội hình mới.' using errcode='23505';
 end if;
 raise;
end $$;

notify pgrst,'reload schema';
commit;


-- USER-AUTHORIZED FULL COMMUNITY CONTENT REPLACEMENT.
-- Preserves boss catalogue and existing authentication accounts. Creates no ratings.
begin;
do $$ begin if (select count(*) from public.community_stages where active and kind='legendary')<>76 then raise exception 'Boss catalogue changed; review the seed before replacing data.';end if;end $$;
delete from community_private.posts;
delete from community_private.actions;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000001') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000002') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000003') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000004') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000005') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000006') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000007') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000008') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000009') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000010') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000011') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000012') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000013') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000014') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000015') on conflict(id) do nothing;
insert into auth.users(id) values('b41c2026-1215-4000-8000-000000000016') on conflict(id) do nothing;
insert into community_private.posts(id,author_id,stage_id,title,game_version,notes,team) values
('8f152026-1215-4000-8000-000000000001','b41c2026-1215-4000-8000-000000000001','capture:144','Articuno - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Relicanth: head-smash; Aggron: stone-edge; Rampardos: head-smash; Gigalith: stone-edge; Bronzong: iron-head.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":2},{"id":306,"name":"Aggron","shiny":false,"build":"","slot":3},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":4},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":5},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000002','b41c2026-1215-4000-8000-000000000002','capture:144','Thử Articuno với Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Ho-Oh: sacred-fire; Relicanth: head-smash; Aggron: stone-edge; Rampardos: head-smash; Gigalith: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":3},{"id":306,"name":"Aggron","shiny":false,"build":"","slot":4},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":5},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000003','b41c2026-1215-4000-8000-000000000003','capture:145','Đội sáu con cho Zapdos','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Rampardos: head-smash; Rhyperior: stone-edge; Golem: stone-edge; Magnezone: zap-cannon; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":76,"name":"Golem","shiny":false,"build":"","slot":4},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000004','b41c2026-1215-4000-8000-000000000004','capture:145','Mega Ampharos dẫn đội đánh Zapdos','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Ampharos: zap-cannon; White Kyurem: blizzard; Tyranitar: stone-edge; Rampardos: head-smash; Rhyperior: stone-edge; Golem: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71811,"name":"Mega Ampharos","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":3},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":4},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":5},{"id":76,"name":"Golem","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000005','b41c2026-1215-4000-8000-000000000005','capture:146','Không cần Mega vẫn có đội đánh Moltres','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Probopass: meteor-beam; Rampardos: head-smash; Muk: gunk-shot; Archeops: stone-edge; Aerodactyl: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":2},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":3},{"id":89,"name":"Muk","shiny":false,"build":"","slot":4},{"id":567,"name":"Archeops","shiny":false,"build":"","slot":5},{"id":142,"name":"Aerodactyl","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000006','b41c2026-1215-4000-8000-000000000006','capture:146','Moltres - dành slot cho Mega Aerodactyl','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Aerodactyl: stone-edge; Zekrom: bolt-strike; Tyranitar: stone-edge; Probopass: meteor-beam; Rampardos: head-smash; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71421,"name":"Mega Aerodactyl","shiny":false,"build":"","slot":1},{"id":644,"name":"Zekrom","shiny":false,"build":"","slot":2},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":3},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":4},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000007','b41c2026-1215-4000-8000-000000000007','capture:150','Ghép đội thường đi Mewtwo','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Skuntank: foul-play; Spiritomb: poltergeist; Escavalier: megahorn; Drapion: throat-chop; Umbreon: foul-play; Hypno: future-sight.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":1},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":4},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":5},{"id":97,"name":"Hypno","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000008','b41c2026-1215-4000-8000-000000000008','capture:150','Đánh Mewtwo cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Darkrai: dark-pulse; Skuntank: foul-play; Spiritomb: poltergeist; Escavalier: megahorn; Drapion: throat-chop.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":491,"name":"Darkrai","shiny":false,"build":"","slot":2},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":3},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000009','b41c2026-1215-4000-8000-000000000009','capture:151','Mew - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Spiritomb: poltergeist; Skuntank: foul-play; Scizor: x-scissor; Dusknoir: poltergeist; Lilligant: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":2},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":3},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":4},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":5},{"id":549,"name":"Lilligant","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000010','b41c2026-1215-4000-8000-000000000010','capture:151','Mega Scizor và một slot Legendary cho Mew','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Scizor: x-scissor; Reshiram: blue-flare; Escavalier: megahorn; Spiritomb: poltergeist; Skuntank: foul-play; Dusknoir: poltergeist.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72121,"name":"Mega Scizor","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":4},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":5},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000011','b41c2026-1215-4000-8000-000000000011','capture:243','Đội tham khảo để thử sức Raikou','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Excadrill: earthquake; Krookodile: earthquake; Rhyperior: earthquake; Skuntank: gunk-shot; Slaking: mega-kick; Garchomp: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":1},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":4},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":5},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000012','b41c2026-1215-4000-8000-000000000012','capture:243','Raikou - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Steelix: earthquake; Groudon: precipice-blades; Excadrill: earthquake; Krookodile: earthquake; Rhyperior: earthquake; Skuntank: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72081,"name":"Mega Steelix","shiny":false,"build":"","slot":1},{"id":383,"name":"Groudon","shiny":false,"build":"","slot":2},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":3},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":4},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":5},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000013','b41c2026-1215-4000-8000-000000000013','capture:244','Entei - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Relicanth: head-smash; Omastar: hydro-pump; Tyranitar: stone-edge; Weezing: gunk-shot; Gigalith: stone-edge; Rampardos: head-smash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":1},{"id":139,"name":"Omastar","shiny":false,"build":"","slot":2},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":3},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":4},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":5},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000014','b41c2026-1215-4000-8000-000000000014','capture:244','Thử Entei với Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Palkia: hydro-pump; Relicanth: head-smash; Omastar: hydro-pump; Weezing: gunk-shot; Gigalith: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":484,"name":"Palkia","shiny":false,"build":"","slot":2},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":3},{"id":139,"name":"Omastar","shiny":false,"build":"","slot":4},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":5},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000015','b41c2026-1215-4000-8000-000000000015','capture:245','Đội sáu con cho Suicune','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Ferrothorn: power-whip; Muk: gunk-shot; Roserade: leaf-storm; Tentacruel: gunk-shot; Lanturn: zap-cannon; Venusaur: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":1},{"id":89,"name":"Muk","shiny":false,"build":"","slot":2},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":3},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":4},{"id":171,"name":"Lanturn","shiny":false,"build":"","slot":5},{"id":3,"name":"Venusaur","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000016','b41c2026-1215-4000-8000-000000000016','capture:245','Mega Abomasnow dẫn đội đánh Suicune','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: leaf-storm; White Kyurem: draco-meteor; Ferrothorn: power-whip; Muk: gunk-shot; Roserade: leaf-storm; Tentacruel: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":3},{"id":89,"name":"Muk","shiny":false,"build":"","slot":4},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":5},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000017','b41c2026-1215-4000-8000-000000000001','capture:249','Không cần Mega vẫn có đội đánh Lugia','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Magnezone: zap-cannon; Rhyperior: stone-edge; Magneton: zap-cannon; Ampharos: zap-cannon; Rampardos: head-smash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: aeroblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":82,"name":"Magneton","shiny":false,"build":"","slot":4},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":5},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000018','b41c2026-1215-4000-8000-000000000002','capture:249','Lugia - dành slot cho Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; White Kyurem: blizzard; Magnezone: zap-cannon; Rhyperior: stone-edge; Magneton: zap-cannon; Ampharos: zap-cannon.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: aeroblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":3},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":4},{"id":82,"name":"Magneton","shiny":false,"build":"","slot":5},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000019','b41c2026-1215-4000-8000-000000000003','capture:250','Ghép đội thường đi Ho-Oh','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Rhyperior: stone-edge; Relicanth: head-smash; Gigalith: stone-edge; Tyranitar: stone-edge; Rampardos: head-smash; Carracosta: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: sacred-fire.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":1},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":2},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":3},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":4},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":5},{"id":565,"name":"Carracosta","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000020','b41c2026-1215-4000-8000-000000000004','capture:250','Đánh Ho-Oh cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Regirock: stone-edge; Rhyperior: stone-edge; Relicanth: head-smash; Gigalith: stone-edge; Rampardos: head-smash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: sacred-fire.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":377,"name":"Regirock","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":4},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":5},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000021','b41c2026-1215-4000-8000-000000000005','capture:251','Celebi - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Skuntank: gunk-shot; Scizor: x-scissor; Bronzong: feint-attack; Drapion: x-scissor; Volcarona: bug-buzz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":2},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":3},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":4},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":5},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000022','b41c2026-1215-4000-8000-000000000006','capture:251','Mega Scizor và một slot Legendary cho Celebi','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Scizor: x-scissor; White Kyurem: blizzard; Escavalier: megahorn; Skuntank: gunk-shot; Bronzong: feint-attack; Drapion: x-scissor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72121,"name":"Mega Scizor","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":4},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":5},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000023','b41c2026-1215-4000-8000-000000000007','capture:377','Đội tham khảo để thử sức Regirock','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tangrowth: leaf-storm; Torterra: leaf-storm; Metagross: flash-cannon; Toxicroak: focus-blast; Meganium: leaf-storm; Vileplume: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: rock-slide.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":465,"name":"Tangrowth","shiny":false,"build":"","slot":1},{"id":389,"name":"Torterra","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":454,"name":"Toxicroak","shiny":false,"build":"","slot":4},{"id":154,"name":"Meganium","shiny":false,"build":"","slot":5},{"id":45,"name":"Vileplume","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000024','b41c2026-1215-4000-8000-000000000008','capture:377','Regirock - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: flash-cannon; Jirachi: doom-desire; Tangrowth: leaf-storm; Torterra: leaf-storm; Toxicroak: focus-blast; Meganium: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: rock-slide.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":385,"name":"Jirachi","shiny":false,"build":"","slot":2},{"id":465,"name":"Tangrowth","shiny":false,"build":"","slot":3},{"id":389,"name":"Torterra","shiny":false,"build":"","slot":4},{"id":454,"name":"Toxicroak","shiny":false,"build":"","slot":5},{"id":154,"name":"Meganium","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000025','b41c2026-1215-4000-8000-000000000009','capture:378','Regice - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Flareon: flare-blitz; Blaziken: flare-blitz; Bronzong: iron-head; Tentacruel: gunk-shot; Tyranitar: stone-edge; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: blizzard.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":136,"name":"Flareon","shiny":false,"build":"","slot":1},{"id":257,"name":"Blaziken","shiny":false,"build":"","slot":2},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":3},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000026','b41c2026-1215-4000-8000-000000000010','capture:378','Thử Regice với Mega Blaziken','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Blaziken: flare-blitz; Ho-Oh: sacred-fire; Flareon: flare-blitz; Bronzong: iron-head; Tentacruel: gunk-shot; Tyranitar: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: blizzard.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72571,"name":"Mega Blaziken","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":3},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":4},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":5},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000027','b41c2026-1215-4000-8000-000000000011','capture:379','Đội sáu con cho Registeel','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Arcanine: flare-blitz; Volcarona: overheat; Blaziken: flare-blitz; Magmortar: overheat; Emboar: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: iron-head.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":59,"name":"Arcanine","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":257,"name":"Blaziken","shiny":false,"build":"","slot":4},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":5},{"id":500,"name":"Emboar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000028','b41c2026-1215-4000-8000-000000000012','capture:379','Mega Steelix dẫn đội đánh Registeel','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Steelix: earthquake; Ho-Oh: sacred-fire; Chandelure: overheat; Arcanine: flare-blitz; Volcarona: overheat; Blaziken: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: iron-head.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72081,"name":"Mega Steelix","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":59,"name":"Arcanine","shiny":false,"build":"","slot":4},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":5},{"id":257,"name":"Blaziken","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000029','b41c2026-1215-4000-8000-000000000013','capture:380','Không cần Mega vẫn có đội đánh Latias','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Gardevoir: moonblast; Dusknoir: poltergeist; Scizor: x-scissor; Bisharp: foul-play; Wigglytuff: play-rough.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":2},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":3},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":4},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":5},{"id":40,"name":"Wigglytuff","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000030','b41c2026-1215-4000-8000-000000000014','capture:380','Latias - dành slot cho Mega Gardevoir','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gardevoir: moonblast; Genesect: leech-life; Escavalier: megahorn; Dusknoir: poltergeist; Scizor: x-scissor; Bisharp: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72821,"name":"Mega Gardevoir","shiny":false,"build":"","slot":1},{"id":649,"name":"Genesect","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":4},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":5},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000031','b41c2026-1215-4000-8000-000000000015','capture:381','Ghép đội thường đi Latios','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Gardevoir: moonblast; Escavalier: megahorn; Tyranitar: foul-play; Bronzong: feint-attack; Muk: gunk-shot; Hypno: headbutt.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":1},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":2},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":3},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":4},{"id":89,"name":"Muk","shiny":false,"build":"","slot":5},{"id":97,"name":"Hypno","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000032','b41c2026-1215-4000-8000-000000000016','capture:381','Đánh Latios cùng Mega Gardevoir','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gardevoir: moonblast; Dialga: roar-of-time; Escavalier: megahorn; Tyranitar: foul-play; Bronzong: feint-attack; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72821,"name":"Mega Gardevoir","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":4},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000033','b41c2026-1215-4000-8000-000000000001','capture:382','Kyogre - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Venusaur: power-whip; Ferrothorn: power-whip; Tentacruel: gunk-shot; Abomasnow: wood-hammer; Vileplume: leaf-storm; Ludicolo: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: origin-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":3,"name":"Venusaur","shiny":false,"build":"","slot":1},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":2},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":3},{"id":460,"name":"Abomasnow","shiny":false,"build":"","slot":4},{"id":45,"name":"Vileplume","shiny":false,"build":"","slot":5},{"id":272,"name":"Ludicolo","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000034','b41c2026-1215-4000-8000-000000000002','capture:382','Mega Abomasnow và một slot Legendary cho Kyogre','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: wood-hammer; Zekrom: bolt-strike; Venusaur: power-whip; Ferrothorn: power-whip; Tentacruel: gunk-shot; Vileplume: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: origin-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":644,"name":"Zekrom","shiny":false,"build":"","slot":2},{"id":3,"name":"Venusaur","shiny":false,"build":"","slot":3},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":4},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":5},{"id":45,"name":"Vileplume","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000035','b41c2026-1215-4000-8000-000000000003','capture:383','Đội tham khảo để thử sức Groudon','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Gyarados: aqua-tail; Glaceon: blizzard; Dragonite: hurricane; Bellossom: leaf-storm; Pelipper: hydro-pump; Gorebyss: hydro-pump.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: precipice-blades.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":1},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":2},{"id":149,"name":"Dragonite","shiny":false,"build":"","slot":3},{"id":182,"name":"Bellossom","shiny":false,"build":"","slot":4},{"id":279,"name":"Pelipper","shiny":false,"build":"","slot":5},{"id":368,"name":"Gorebyss","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000036','b41c2026-1215-4000-8000-000000000004','capture:383','Groudon - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gyarados: aqua-tail; White Kyurem: blizzard; Glaceon: blizzard; Dragonite: hurricane; Bellossom: leaf-storm; Pelipper: hydro-pump.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: precipice-blades.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71301,"name":"Mega Gyarados","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":149,"name":"Dragonite","shiny":false,"build":"","slot":4},{"id":182,"name":"Bellossom","shiny":false,"build":"","slot":5},{"id":279,"name":"Pelipper","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000037','b41c2026-1215-4000-8000-000000000005','capture:384','Rayquaza - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Glaceon: blizzard; Walrein: blizzard; Gigalith: stone-edge; Probopass: meteor-beam; Magnezone: zap-cannon; Weavile: triple-axel.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dragon-ascent.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":1},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":2},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":3},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":4},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":5},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000038','b41c2026-1215-4000-8000-000000000006','capture:384','Thử Rayquaza với Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; White Kyurem: blizzard; Glaceon: blizzard; Walrein: blizzard; Gigalith: stone-edge; Probopass: meteor-beam.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dragon-ascent.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":4},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":5},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000039','b41c2026-1215-4000-8000-000000000007','capture:385','Đội sáu con cho Jirachi','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Volcarona: overheat; Magmortar: overheat; Flareon: flare-blitz; Excadrill: earthquake; Crawdaunt: crunch.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: doom-desire.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":2},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":5},{"id":342,"name":"Crawdaunt","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000040','b41c2026-1215-4000-8000-000000000008','capture:385','Mega Camerupt dẫn đội đánh Jirachi','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Ho-Oh: sacred-fire; Chandelure: overheat; Volcarona: overheat; Magmortar: overheat; Flareon: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: doom-desire.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":5},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000041','b41c2026-1215-4000-8000-000000000009','capture:386','Không cần Mega vẫn có đội đánh Deoxys','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Bisharp: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Weavile: foul-play; Honchkrow: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":2},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":5},{"id":430,"name":"Honchkrow","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000042','b41c2026-1215-4000-8000-000000000010','capture:386','Deoxys - dành slot cho Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Darkrai: dark-pulse; Bisharp: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Weavile: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":491,"name":"Darkrai","shiny":false,"build":"","slot":2},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":3},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000043','b41c2026-1215-4000-8000-000000000011','capture:480','Ghép đội thường đi Uxie','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Bisharp: foul-play; Skuntank: foul-play; Escavalier: megahorn; Honchkrow: foul-play; Bronzong: feint-attack.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mystical-power.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":2},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":430,"name":"Honchkrow","shiny":false,"build":"","slot":5},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000044','b41c2026-1215-4000-8000-000000000012','capture:480','Đánh Uxie cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Ho-Oh: sacred-fire; Bisharp: foul-play; Skuntank: foul-play; Escavalier: megahorn; Honchkrow: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mystical-power.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":3},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":430,"name":"Honchkrow","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000045','b41c2026-1215-4000-8000-000000000013','capture:481','Mesprit - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Skuntank: foul-play; Spiritomb: poltergeist; Escavalier: megahorn; Umbreon: foul-play; Metagross: meteor-mash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":2},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":5},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000046','b41c2026-1215-4000-8000-000000000014','capture:481','Mega Sableye và một slot Legendary cho Mesprit','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Sableye: poltergeist; Giratina: shadow-force; Tyranitar: foul-play; Skuntank: foul-play; Spiritomb: poltergeist; Escavalier: megahorn.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73021,"name":"Mega Sableye","shiny":false,"build":"","slot":1},{"id":487,"name":"Giratina","shiny":false,"build":"","slot":2},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":3},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":4},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":5},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000047','b41c2026-1215-4000-8000-000000000015','capture:482','Đội tham khảo để thử sức Azelf','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Escavalier: megahorn; Metagross: meteor-mash; Skuntank: foul-play; Bronzong: feint-attack; Crawdaunt: crunch.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mystical-power.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":4},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":5},{"id":342,"name":"Crawdaunt","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000048','b41c2026-1215-4000-8000-000000000016','capture:482','Azelf - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Darkrai: dark-pulse; Escavalier: megahorn; Metagross: meteor-mash; Skuntank: foul-play; Bronzong: feint-attack.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mystical-power.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":491,"name":"Darkrai","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":4},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":5},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000049','b41c2026-1215-4000-8000-000000000001','capture:483','Dialga - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Excadrill: earthquake; Lucario: focus-blast; Gallade: close-combat; Garchomp: earthquake; Hippowdon: earthquake; Metagross: hammer-arm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: roar-of-time.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":1},{"id":448,"name":"Lucario","shiny":false,"build":"","slot":2},{"id":475,"name":"Gallade","shiny":false,"build":"","slot":3},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":4},{"id":450,"name":"Hippowdon","shiny":false,"build":"","slot":5},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000050','b41c2026-1215-4000-8000-000000000002','capture:483','Thử Dialga với Mega Gallade','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gallade: close-combat; Groudon: precipice-blades; Excadrill: earthquake; Lucario: focus-blast; Garchomp: earthquake; Hippowdon: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: roar-of-time.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74751,"name":"Mega Gallade","shiny":false,"build":"","slot":1},{"id":383,"name":"Groudon","shiny":false,"build":"","slot":2},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":3},{"id":448,"name":"Lucario","shiny":false,"build":"","slot":4},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":5},{"id":450,"name":"Hippowdon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000051','b41c2026-1215-4000-8000-000000000003','capture:484','Đội sáu con cho Palkia','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Gardevoir: moonblast; Slaking: play-rough; Whimsicott: moonblast; Roserade: leaf-storm; Muk: gunk-shot; Granbull: play-rough.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: spacial-rend.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":1},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":2},{"id":547,"name":"Whimsicott","shiny":false,"build":"","slot":3},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":4},{"id":89,"name":"Muk","shiny":false,"build":"","slot":5},{"id":210,"name":"Granbull","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000052','b41c2026-1215-4000-8000-000000000004','capture:484','Mega Gyarados dẫn đội đánh Palkia','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gyarados: outrage; Dialga: roar-of-time; Gardevoir: moonblast; Slaking: play-rough; Whimsicott: moonblast; Roserade: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: spacial-rend.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71301,"name":"Mega Gyarados","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":3},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":4},{"id":547,"name":"Whimsicott","shiny":false,"build":"","slot":5},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000053','b41c2026-1215-4000-8000-000000000005','capture:485','Không cần Mega vẫn có đội đánh Heatran','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Garchomp: earthquake; Swampert: earthquake; Gastrodon: earth-power; Tyranitar: earthquake; Flygon: earthquake; Seismitoad: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: magma-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":1},{"id":260,"name":"Swampert","shiny":false,"build":"","slot":2},{"id":423,"name":"Gastrodon","shiny":false,"build":"","slot":3},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":4},{"id":330,"name":"Flygon","shiny":false,"build":"","slot":5},{"id":537,"name":"Seismitoad","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000054','b41c2026-1215-4000-8000-000000000006','capture:485','Heatran - dành slot cho Mega Swampert','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Swampert: earthquake; Kyogre: origin-pulse; Garchomp: earthquake; Gastrodon: earth-power; Tyranitar: earthquake; Flygon: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: magma-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72601,"name":"Mega Swampert","shiny":false,"build":"","slot":1},{"id":382,"name":"Kyogre","shiny":false,"build":"","slot":2},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":3},{"id":423,"name":"Gastrodon","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":330,"name":"Flygon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000055','b41c2026-1215-4000-8000-000000000007','capture:486','Ghép đội thường đi Regigigas','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Metagross: hammer-arm; Rhyperior: hammer-arm; Rhydon: hammer-arm; Slaking: hammer-arm; Magnezone: zap-cannon; Conkeldurr: superpower.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: giga-impact.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":376,"name":"Metagross","shiny":false,"build":"","slot":1},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":2},{"id":112,"name":"Rhydon","shiny":false,"build":"","slot":3},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":4},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":5},{"id":534,"name":"Conkeldurr","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000056','b41c2026-1215-4000-8000-000000000008','capture:486','Đánh Regigigas cùng Mega Metagross','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: hammer-arm; Dialga: roar-of-time; Rhyperior: hammer-arm; Rhydon: hammer-arm; Slaking: hammer-arm; Magnezone: zap-cannon.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: giga-impact.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":112,"name":"Rhydon","shiny":false,"build":"","slot":4},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":5},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000057','b41c2026-1215-4000-8000-000000000009','capture:487','Giratina - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Glaceon: blizzard; Walrein: blizzard; Garchomp: outrage; Mamoswine: icicle-spear; Absol: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: shadow-force.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":2},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":3},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":4},{"id":473,"name":"Mamoswine","shiny":false,"build":"","slot":5},{"id":359,"name":"Absol","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000058','b41c2026-1215-4000-8000-000000000010','capture:487','Mega Tyranitar và một slot Legendary cho Giratina','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; White Kyurem: draco-meteor; Glaceon: blizzard; Walrein: blizzard; Garchomp: outrage; Mamoswine: icicle-spear.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: shadow-force.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":4},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":5},{"id":473,"name":"Mamoswine","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000059','b41c2026-1215-4000-8000-000000000011','capture:488','Đội tham khảo để thử sức Cresselia','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Scizor: x-scissor; Metagross: meteor-mash; Chandelure: shadow-ball; Froslass: poltergeist; Bronzong: feint-attack.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: moonblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":4},{"id":478,"name":"Froslass","shiny":false,"build":"","slot":5},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000060','b41c2026-1215-4000-8000-000000000012','capture:488','Cresselia - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Scizor: x-scissor; Ho-Oh: sacred-fire; Escavalier: megahorn; Metagross: meteor-mash; Chandelure: shadow-ball; Froslass: poltergeist.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: moonblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72121,"name":"Mega Scizor","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":4},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":5},{"id":478,"name":"Froslass","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000061','b41c2026-1215-4000-8000-000000000013','capture:491','Darkrai - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Scrafty: high-jump-kick; Machamp: superpower; Heracross: megahorn; Togekiss: dazzling-gleam; Toxicroak: close-combat; Hariyama: close-combat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dark-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":560,"name":"Scrafty","shiny":false,"build":"","slot":1},{"id":68,"name":"Machamp","shiny":false,"build":"","slot":2},{"id":214,"name":"Heracross","shiny":false,"build":"","slot":3},{"id":468,"name":"Togekiss","shiny":false,"build":"","slot":4},{"id":454,"name":"Toxicroak","shiny":false,"build":"","slot":5},{"id":297,"name":"Hariyama","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000062','b41c2026-1215-4000-8000-000000000014','capture:491','Thử Darkrai với Mega Heracross','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Heracross: megahorn; Ho-Oh: sacred-fire; Scrafty: high-jump-kick; Machamp: superpower; Togekiss: dazzling-gleam; Toxicroak: close-combat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dark-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72141,"name":"Mega Heracross","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":560,"name":"Scrafty","shiny":false,"build":"","slot":3},{"id":68,"name":"Machamp","shiny":false,"build":"","slot":4},{"id":468,"name":"Togekiss","shiny":false,"build":"","slot":5},{"id":454,"name":"Toxicroak","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000063','b41c2026-1215-4000-8000-000000000015','capture:492','Đội sáu con cho Shaymin','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Volcarona: overheat; Heracross: megahorn; Amoonguss: sludge-bomb; Chandelure: overheat; Braviary: brave-bird; Tropius: hurricane.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: seed-flare.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":1},{"id":214,"name":"Heracross","shiny":false,"build":"","slot":2},{"id":591,"name":"Amoonguss","shiny":false,"build":"","slot":3},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":4},{"id":628,"name":"Braviary","shiny":false,"build":"","slot":5},{"id":357,"name":"Tropius","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000064','b41c2026-1215-4000-8000-000000000016','capture:492','Mega Charizard Y dẫn đội đánh Shaymin','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Charizard Y: overheat; Ho-Oh: sacred-fire; Volcarona: overheat; Heracross: megahorn; Amoonguss: sludge-bomb; Chandelure: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: seed-flare.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70062,"name":"Mega Charizard Y","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":214,"name":"Heracross","shiny":false,"build":"","slot":4},{"id":591,"name":"Amoonguss","shiny":false,"build":"","slot":5},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000065','b41c2026-1215-4000-8000-000000000001','capture:493','Không cần Mega vẫn có đội đánh Arceus','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Chọn theo hệ, chỉ số và chiêu học của boss trong PokeCatch.
Tham khảo ở Lv.100. Escavalier: megahorn; Gallade: close-combat; Snorlax: superpower; Pangoro: superpower; Machamp: superpower; Heracross: close-combat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Arceus ở đây là lượt thu phục World Boss hệ Normal trong danh mục; cần hoàn thành điều kiện mở trận của game.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":475,"name":"Gallade","shiny":false,"build":"","slot":2},{"id":143,"name":"Snorlax","shiny":false,"build":"","slot":3},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":4},{"id":68,"name":"Machamp","shiny":false,"build":"","slot":5},{"id":214,"name":"Heracross","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000066','b41c2026-1215-4000-8000-000000000002','capture:493','Arceus - dành slot cho Mega Gallade','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Chọn theo hệ, chỉ số và chiêu học của boss trong PokeCatch.
Tham khảo ở Lv.100. Mega Gallade: close-combat; Hoopa: future-sight; Escavalier: megahorn; Snorlax: superpower; Pangoro: superpower; Machamp: superpower.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Arceus ở đây là lượt thu phục World Boss hệ Normal trong danh mục; cần hoàn thành điều kiện mở trận của game.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74751,"name":"Mega Gallade","shiny":false,"build":"","slot":1},{"id":720,"name":"Hoopa","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":143,"name":"Snorlax","shiny":false,"build":"","slot":4},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":5},{"id":68,"name":"Machamp","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000067','b41c2026-1215-4000-8000-000000000003','capture:494','Ghép đội thường đi Victini','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Rampardos: head-smash; Solrock: stone-edge; Slowbro: hydro-pump; Quagsire: earthquake; Hydreigon: dark-pulse.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":2},{"id":338,"name":"Solrock","shiny":false,"build":"","slot":3},{"id":80,"name":"Slowbro","shiny":false,"build":"","slot":4},{"id":195,"name":"Quagsire","shiny":false,"build":"","slot":5},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000068','b41c2026-1215-4000-8000-000000000004','capture:494','Đánh Victini cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Kyogre: origin-pulse; Rampardos: head-smash; Solrock: stone-edge; Slowbro: hydro-pump; Quagsire: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":382,"name":"Kyogre","shiny":false,"build":"","slot":2},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":3},{"id":338,"name":"Solrock","shiny":false,"build":"","slot":4},{"id":80,"name":"Slowbro","shiny":false,"build":"","slot":5},{"id":195,"name":"Quagsire","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000069','b41c2026-1215-4000-8000-000000000005','capture:638','Cobalion - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Charizard: overheat; Volcarona: overheat; Jellicent: water-spout; Gardevoir: future-sight; Gallade: close-combat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":6,"name":"Charizard","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":593,"name":"Jellicent","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":475,"name":"Gallade","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000070','b41c2026-1215-4000-8000-000000000006','capture:638','Mega Charizard Y và một slot Legendary cho Cobalion','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Charizard Y: overheat; Ho-Oh: overheat; Chandelure: overheat; Volcarona: overheat; Jellicent: water-spout; Gardevoir: future-sight.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70062,"name":"Mega Charizard Y","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":593,"name":"Jellicent","shiny":false,"build":"","slot":5},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000071','b41c2026-1215-4000-8000-000000000007','capture:639','Đội tham khảo để thử sức Terrakion','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Exeggutor: leaf-storm; Golurk: earthquake; Tangrowth: leaf-storm; Conkeldurr: superpower; Nidoking: earthquake; Slowbro: future-sight.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":103,"name":"Exeggutor","shiny":false,"build":"","slot":1},{"id":623,"name":"Golurk","shiny":false,"build":"","slot":2},{"id":465,"name":"Tangrowth","shiny":false,"build":"","slot":3},{"id":534,"name":"Conkeldurr","shiny":false,"build":"","slot":4},{"id":34,"name":"Nidoking","shiny":false,"build":"","slot":5},{"id":80,"name":"Slowbro","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000072','b41c2026-1215-4000-8000-000000000008','capture:639','Terrakion - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Slowbro: future-sight; Groudon: precipice-blades; Exeggutor: leaf-storm; Golurk: earthquake; Tangrowth: leaf-storm; Conkeldurr: superpower.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70801,"name":"Mega Slowbro","shiny":false,"build":"","slot":1},{"id":383,"name":"Groudon","shiny":false,"build":"","slot":2},{"id":103,"name":"Exeggutor","shiny":false,"build":"","slot":3},{"id":623,"name":"Golurk","shiny":false,"build":"","slot":4},{"id":465,"name":"Tangrowth","shiny":false,"build":"","slot":5},{"id":534,"name":"Conkeldurr","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000073','b41c2026-1215-4000-8000-000000000009','capture:640','Virizion - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Dragonite: fly; Weezing: gunk-shot; Crobat: brave-bird; Braviary: brave-bird; Salamence: fly; Gyarados: bounce.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":149,"name":"Dragonite","shiny":false,"build":"","slot":1},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":2},{"id":169,"name":"Crobat","shiny":false,"build":"","slot":3},{"id":628,"name":"Braviary","shiny":false,"build":"","slot":4},{"id":373,"name":"Salamence","shiny":false,"build":"","slot":5},{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000074','b41c2026-1215-4000-8000-000000000010','capture:640','Thử Virizion với Mega Salamence','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Salamence: fly; Rayquaza: dragon-ascent; Dragonite: fly; Weezing: gunk-shot; Crobat: brave-bird; Braviary: brave-bird.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73731,"name":"Mega Salamence","shiny":false,"build":"","slot":1},{"id":384,"name":"Rayquaza","shiny":false,"build":"","slot":2},{"id":149,"name":"Dragonite","shiny":false,"build":"","slot":3},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":4},{"id":169,"name":"Crobat","shiny":false,"build":"","slot":5},{"id":628,"name":"Braviary","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000075','b41c2026-1215-4000-8000-000000000011','capture:641','Đội sáu con cho Tornadus','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Gigalith: stone-edge; Rhyperior: stone-edge; Relicanth: head-smash; Archeops: stone-edge; Ampharos: zap-cannon; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":1},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":2},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":3},{"id":567,"name":"Archeops","shiny":false,"build":"","slot":4},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000076','b41c2026-1215-4000-8000-000000000012','capture:641','Mega Ampharos dẫn đội đánh Tornadus','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Ampharos: zap-cannon; White Kyurem: blizzard; Gigalith: stone-edge; Rhyperior: stone-edge; Relicanth: head-smash; Archeops: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71811,"name":"Mega Ampharos","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":3},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":4},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":5},{"id":567,"name":"Archeops","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000077','b41c2026-1215-4000-8000-000000000013','capture:642','Không cần Mega vẫn có đội đánh Thundurus','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Rhyperior: stone-edge; Rhydon: stone-edge; Slaking: mega-kick; Nidoqueen: poison-jab; Rampardos: head-smash; Gigalith: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":1},{"id":112,"name":"Rhydon","shiny":false,"build":"","slot":2},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":3},{"id":31,"name":"Nidoqueen","shiny":false,"build":"","slot":4},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":5},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000078','b41c2026-1215-4000-8000-000000000014','capture:642','Thundurus - dành slot cho Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; White Kyurem: blizzard; Rhyperior: stone-edge; Rhydon: stone-edge; Slaking: mega-kick; Nidoqueen: poison-jab.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":112,"name":"Rhydon","shiny":false,"build":"","slot":4},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":5},{"id":31,"name":"Nidoqueen","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000079','b41c2026-1215-4000-8000-000000000015','capture:643','Ghép đội thường đi Reshiram','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: stone-edge; Muk: gunk-shot; Gardevoir: future-sight; Rhyperior: earthquake; Quagsire: earthquake; Gyarados: outrage.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":89,"name":"Muk","shiny":false,"build":"","slot":2},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":3},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":4},{"id":195,"name":"Quagsire","shiny":false,"build":"","slot":5},{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000080','b41c2026-1215-4000-8000-000000000016','capture:643','Đánh Reshiram cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Dialga: roar-of-time; Muk: gunk-shot; Gardevoir: future-sight; Rhyperior: earthquake; Quagsire: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":89,"name":"Muk","shiny":false,"build":"","slot":3},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":4},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":5},{"id":195,"name":"Quagsire","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000081','b41c2026-1215-4000-8000-000000000001','capture:644','Zekrom - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Rhyperior: earthquake; Whimsicott: moonblast; Steelix: earthquake; Gardevoir: moonblast; Excadrill: earthquake; Hippowdon: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":1},{"id":547,"name":"Whimsicott","shiny":false,"build":"","slot":2},{"id":208,"name":"Steelix","shiny":false,"build":"","slot":3},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":4},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":5},{"id":450,"name":"Hippowdon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000082','b41c2026-1215-4000-8000-000000000002','capture:644','Mega Steelix và một slot Legendary cho Zekrom','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Steelix: earthquake; Dialga: roar-of-time; Rhyperior: earthquake; Whimsicott: moonblast; Gardevoir: moonblast; Excadrill: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72081,"name":"Mega Steelix","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":547,"name":"Whimsicott","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000083','b41c2026-1215-4000-8000-000000000003','capture:645','Đội tham khảo để thử sức Landorus','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Lapras: blizzard; Walrein: blizzard; Glaceon: blizzard; Vanilluxe: blizzard; Beartic: icicle-crash; Cloyster: blizzard.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":131,"name":"Lapras","shiny":false,"build":"","slot":1},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":584,"name":"Vanilluxe","shiny":false,"build":"","slot":4},{"id":614,"name":"Beartic","shiny":false,"build":"","slot":5},{"id":91,"name":"Cloyster","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000084','b41c2026-1215-4000-8000-000000000004','capture:645','Landorus - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: blizzard; White Kyurem: blizzard; Lapras: blizzard; Walrein: blizzard; Glaceon: blizzard; Vanilluxe: blizzard.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":131,"name":"Lapras","shiny":false,"build":"","slot":3},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":4},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":5},{"id":584,"name":"Vanilluxe","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000085','b41c2026-1215-4000-8000-000000000005','capture:646','Kyurem - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: iron-head; Metagross: meteor-mash; Empoleon: flash-cannon; Magnezone: flash-cannon; Gardevoir: moonblast; Chandelure: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":2},{"id":395,"name":"Empoleon","shiny":false,"build":"","slot":3},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000086','b41c2026-1215-4000-8000-000000000006','capture:646','Thử Kyurem với Mega Metagross','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: meteor-mash; Jirachi: doom-desire; Escavalier: iron-head; Empoleon: flash-cannon; Magnezone: flash-cannon; Gardevoir: moonblast.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":385,"name":"Jirachi","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":395,"name":"Empoleon","shiny":false,"build":"","slot":4},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":5},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000087','b41c2026-1215-4000-8000-000000000007','capture:647','Đội sáu con cho Keldeo','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Roserade: leaf-storm; Exeggutor: leaf-storm; Vileplume: leaf-storm; Venusaur: leaf-storm; Amoonguss: leaf-storm; Slowking: future-sight.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":407,"name":"Roserade","shiny":false,"build":"","slot":1},{"id":103,"name":"Exeggutor","shiny":false,"build":"","slot":2},{"id":45,"name":"Vileplume","shiny":false,"build":"","slot":3},{"id":3,"name":"Venusaur","shiny":false,"build":"","slot":4},{"id":591,"name":"Amoonguss","shiny":false,"build":"","slot":5},{"id":199,"name":"Slowking","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000088','b41c2026-1215-4000-8000-000000000008','capture:647','Mega Venusaur dẫn đội đánh Keldeo','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Venusaur: leaf-storm; Rayquaza: dragon-ascent; Roserade: leaf-storm; Exeggutor: leaf-storm; Vileplume: leaf-storm; Amoonguss: leaf-storm.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70031,"name":"Mega Venusaur","shiny":false,"build":"","slot":1},{"id":384,"name":"Rayquaza","shiny":false,"build":"","slot":2},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":3},{"id":103,"name":"Exeggutor","shiny":false,"build":"","slot":4},{"id":45,"name":"Vileplume","shiny":false,"build":"","slot":5},{"id":591,"name":"Amoonguss","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000089','b41c2026-1215-4000-8000-000000000009','capture:648','Không cần Mega vẫn có đội đánh Meloetta','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Spiritomb: foul-play; Escavalier: megahorn; Sableye: foul-play; Tyranitar: foul-play; Scizor: x-scissor; Metagross: meteor-mash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":1},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":2},{"id":302,"name":"Sableye","shiny":false,"build":"","slot":3},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":4},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":5},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000090','b41c2026-1215-4000-8000-000000000010','capture:648','Meloetta - dành slot cho Mega Sableye','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Sableye: foul-play; Ho-Oh: sacred-fire; Spiritomb: foul-play; Escavalier: megahorn; Tyranitar: foul-play; Scizor: x-scissor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73021,"name":"Mega Sableye","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000091','b41c2026-1215-4000-8000-000000000011','capture:649','Ghép đội thường đi Genesect','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Camerupt: eruption; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz; Magmortar: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":323,"name":"Camerupt","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":5},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000092','b41c2026-1215-4000-8000-000000000012','capture:649','Đánh Genesect cùng Mega Camerupt','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Reshiram: blue-flare; Chandelure: overheat; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000093','b41c2026-1215-4000-8000-000000000013','capture:716','Xerneas - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Muk: gunk-shot; Swalot: gunk-shot; Weezing: gunk-shot; Metagross: meteor-mash; Garbodor: gunk-shot; Escavalier: iron-head.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: moonblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":89,"name":"Muk","shiny":false,"build":"","slot":1},{"id":317,"name":"Swalot","shiny":false,"build":"","slot":2},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":3},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":4},{"id":569,"name":"Garbodor","shiny":false,"build":"","slot":5},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000094','b41c2026-1215-4000-8000-000000000014','capture:716','Mega Metagross và một slot Legendary cho Xerneas','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: meteor-mash; Ho-Oh: sacred-fire; Muk: gunk-shot; Swalot: gunk-shot; Weezing: gunk-shot; Garbodor: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: moonblast.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":89,"name":"Muk","shiny":false,"build":"","slot":3},{"id":317,"name":"Swalot","shiny":false,"build":"","slot":4},{"id":110,"name":"Weezing","shiny":false,"build":"","slot":5},{"id":569,"name":"Garbodor","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000095','b41c2026-1215-4000-8000-000000000015','capture:717','Đội tham khảo để thử sức Yveltal','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Magnezone: zap-cannon; Rampardos: head-smash; Ampharos: zap-cannon; Gigalith: stone-edge; Muk: gunk-shot; Stunfisk: thunder.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: oblivion-wing.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":1},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":2},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":3},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":4},{"id":89,"name":"Muk","shiny":false,"build":"","slot":5},{"id":618,"name":"Stunfisk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000096','b41c2026-1215-4000-8000-000000000016','capture:717','Yveltal - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Aerodactyl: stone-edge; White Kyurem: blizzard; Magnezone: zap-cannon; Rampardos: head-smash; Ampharos: zap-cannon; Gigalith: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: oblivion-wing.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71421,"name":"Mega Aerodactyl","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":3},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":4},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":5},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000097','b41c2026-1215-4000-8000-000000000001','capture:718','Zygarde - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Abomasnow: blizzard; Glaceon: blizzard; Lapras: blizzard; Avalugg: icicle-crash; Walrein: blizzard; Whimsicott: moonblast.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: thousand-arrows.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":460,"name":"Abomasnow","shiny":false,"build":"","slot":1},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":2},{"id":131,"name":"Lapras","shiny":false,"build":"","slot":3},{"id":713,"name":"Avalugg","shiny":false,"build":"","slot":4},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":5},{"id":547,"name":"Whimsicott","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000098','b41c2026-1215-4000-8000-000000000002','capture:718','Thử Zygarde với Mega Abomasnow','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: blizzard; White Kyurem: blizzard; Glaceon: blizzard; Lapras: blizzard; Avalugg: icicle-crash; Walrein: blizzard.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: thousand-arrows.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":131,"name":"Lapras","shiny":false,"build":"","slot":4},{"id":713,"name":"Avalugg","shiny":false,"build":"","slot":5},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000099','b41c2026-1215-4000-8000-000000000003','capture:719','Đội sáu con cho Diancie','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Bronzong: iron-head; Excadrill: iron-head; Metagross: meteor-mash; Nidoking: earthquake; Aggron: iron-tail; Klinklang: gear-grind.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: diamond-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":1},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":34,"name":"Nidoking","shiny":false,"build":"","slot":4},{"id":306,"name":"Aggron","shiny":false,"build":"","slot":5},{"id":601,"name":"Klinklang","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000100','b41c2026-1215-4000-8000-000000000004','capture:719','Mega Steelix dẫn đội đánh Diancie','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Steelix: iron-tail; Jirachi: doom-desire; Bronzong: iron-head; Excadrill: iron-head; Metagross: meteor-mash; Nidoking: earthquake.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: diamond-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72081,"name":"Mega Steelix","shiny":false,"build":"","slot":1},{"id":385,"name":"Jirachi","shiny":false,"build":"","slot":2},{"id":437,"name":"Bronzong","shiny":false,"build":"","slot":3},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":4},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":5},{"id":34,"name":"Nidoking","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000101','b41c2026-1215-4000-8000-000000000005','capture:720','Không cần Mega vẫn có đội đánh Hoopa','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Skuntank: foul-play; Drapion: throat-chop; Pangoro: foul-play; Umbreon: foul-play; Krookodile: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: hyperspace-hole.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":2},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":3},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":4},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":5},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000102','b41c2026-1215-4000-8000-000000000006','capture:720','Hoopa - dành slot cho Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Yveltal: foul-play; Skuntank: foul-play; Drapion: throat-chop; Pangoro: foul-play; Umbreon: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: hyperspace-hole.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":717,"name":"Yveltal","shiny":false,"build":"","slot":2},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":3},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":4},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":5},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000103','b41c2026-1215-4000-8000-000000000007','capture:721','Ghép đội thường đi Volcanion','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Dragalge: draco-meteor; Goodra: draco-meteor; Bellossom: leaf-storm; Kingdra: draco-meteor; Tyranitar: stone-edge; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: steam-eruption.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":691,"name":"Dragalge","shiny":false,"build":"","slot":1},{"id":706,"name":"Goodra","shiny":false,"build":"","slot":2},{"id":182,"name":"Bellossom","shiny":false,"build":"","slot":3},{"id":230,"name":"Kingdra","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000104','b41c2026-1215-4000-8000-000000000008','capture:721','Đánh Volcanion cùng Mega Ampharos','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Ampharos: zap-cannon; Kyogre: origin-pulse; Dragalge: draco-meteor; Goodra: draco-meteor; Bellossom: leaf-storm; Kingdra: draco-meteor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: steam-eruption.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71811,"name":"Mega Ampharos","shiny":false,"build":"","slot":1},{"id":382,"name":"Kyogre","shiny":false,"build":"","slot":2},{"id":691,"name":"Dragalge","shiny":false,"build":"","slot":3},{"id":706,"name":"Goodra","shiny":false,"build":"","slot":4},{"id":182,"name":"Bellossom","shiny":false,"build":"","slot":5},{"id":230,"name":"Kingdra","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000105','b41c2026-1215-4000-8000-000000000009','capture:38601','Deoxys (Attack) - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Krookodile: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Weavile: foul-play; Scizor: x-scissor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":2},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":5},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000106','b41c2026-1215-4000-8000-000000000010','capture:38601','Mega Tyranitar và một slot Legendary cho Deoxys (Attack)','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Darkrai: dark-pulse; Krookodile: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Weavile: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":491,"name":"Darkrai","shiny":false,"build":"","slot":2},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":3},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000107','b41c2026-1215-4000-8000-000000000011','capture:38602','Đội tham khảo để thử sức Deoxys (Defense)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Bisharp: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Skuntank: foul-play; Weavile: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":2},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":5},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000108','b41c2026-1215-4000-8000-000000000012','capture:38602','Deoxys (Defense) - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Darkrai: dark-pulse; Bisharp: foul-play; Hydreigon: dark-pulse; Escavalier: megahorn; Skuntank: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":491,"name":"Darkrai","shiny":false,"build":"","slot":2},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":3},{"id":635,"name":"Hydreigon","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000109','b41c2026-1215-4000-8000-000000000013','capture:38603','Deoxys (Speed) - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Escavalier: megahorn; Bisharp: foul-play; Weavile: foul-play; Skuntank: foul-play; Umbreon: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":2},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":3},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":4},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":5},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000110','b41c2026-1215-4000-8000-000000000014','capture:38603','Thử Deoxys (Speed) với Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; White Kyurem: draco-meteor; Escavalier: megahorn; Bisharp: foul-play; Weavile: foul-play; Skuntank: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psycho-boost.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":4},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":5},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000111','b41c2026-1215-4000-8000-000000000015','capture:48701','Đội sáu con cho Giratina (Origin)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Glaceon: blizzard; Walrein: blizzard; Garchomp: outrage; Mamoswine: icicle-spear; Dragonite: outrage.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: shadow-force.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":2},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":3},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":4},{"id":473,"name":"Mamoswine","shiny":false,"build":"","slot":5},{"id":149,"name":"Dragonite","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000112','b41c2026-1215-4000-8000-000000000016','capture:48701','Mega Tyranitar dẫn đội đánh Giratina (Origin)','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; White Kyurem: draco-meteor; Glaceon: blizzard; Walrein: blizzard; Garchomp: outrage; Mamoswine: icicle-spear.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: shadow-force.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":4},{"id":445,"name":"Garchomp","shiny":false,"build":"","slot":5},{"id":473,"name":"Mamoswine","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000113','b41c2026-1215-4000-8000-000000000001','capture:49201','Không cần Mega vẫn có đội đánh Shaymin (Sky)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Roserade: sludge-bomb; Chandelure: overheat; Volcarona: overheat; Charizard: overheat; Crobat: brave-bird; Venusaur: sludge-bomb.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: seed-flare.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":407,"name":"Roserade","shiny":false,"build":"","slot":1},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":6,"name":"Charizard","shiny":false,"build":"","slot":4},{"id":169,"name":"Crobat","shiny":false,"build":"","slot":5},{"id":3,"name":"Venusaur","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000114','b41c2026-1215-4000-8000-000000000002','capture:49201','Shaymin (Sky) - dành slot cho Mega Charizard Y','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Charizard Y: overheat; White Kyurem: blizzard; Roserade: sludge-bomb; Chandelure: overheat; Volcarona: overheat; Crobat: brave-bird.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: seed-flare.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70062,"name":"Mega Charizard Y","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":407,"name":"Roserade","shiny":false,"build":"","slot":3},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":4},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":5},{"id":169,"name":"Crobat","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000115','b41c2026-1215-4000-8000-000000000003','capture:64101','Ghép đội thường đi Tornadus (Therian)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Rhyperior: stone-edge; Relicanth: head-smash; Gigalith: stone-edge; Ampharos: zap-cannon; Muk: gunk-shot; Archeops: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":1},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":2},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":3},{"id":181,"name":"Ampharos","shiny":false,"build":"","slot":4},{"id":89,"name":"Muk","shiny":false,"build":"","slot":5},{"id":567,"name":"Archeops","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000116','b41c2026-1215-4000-8000-000000000004','capture:64101','Đánh Tornadus (Therian) cùng Mega Ampharos','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Ampharos: zap-cannon; Ho-Oh: sacred-fire; Rhyperior: stone-edge; Relicanth: head-smash; Gigalith: stone-edge; Muk: gunk-shot.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71811,"name":"Mega Ampharos","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":369,"name":"Relicanth","shiny":false,"build":"","slot":4},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":5},{"id":89,"name":"Muk","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000117','b41c2026-1215-4000-8000-000000000005','capture:64201','Thundurus (Therian) - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Rhyperior: stone-edge; Golem: stone-edge; Muk: gunk-shot; Rampardos: head-smash; Slaking: mega-kick; Gyarados: ice-fang.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":1},{"id":76,"name":"Golem","shiny":false,"build":"","slot":2},{"id":89,"name":"Muk","shiny":false,"build":"","slot":3},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":4},{"id":289,"name":"Slaking","shiny":false,"build":"","slot":5},{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000118','b41c2026-1215-4000-8000-000000000006','capture:64201','Mega Garchomp và một slot Legendary cho Thundurus (Therian)','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Garchomp: outrage; White Kyurem: blizzard; Rhyperior: stone-edge; Golem: stone-edge; Muk: gunk-shot; Rampardos: head-smash.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74451,"name":"Mega Garchomp","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":464,"name":"Rhyperior","shiny":false,"build":"","slot":3},{"id":76,"name":"Golem","shiny":false,"build":"","slot":4},{"id":89,"name":"Muk","shiny":false,"build":"","slot":5},{"id":409,"name":"Rampardos","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000119','b41c2026-1215-4000-8000-000000000007','capture:64501','Đội tham khảo để thử sức Landorus (Therian)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Glaceon: blizzard; Froslass: blizzard; Walrein: blizzard; Lapras: blizzard; Weavile: triple-axel; Mamoswine: icicle-spear.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":1},{"id":478,"name":"Froslass","shiny":false,"build":"","slot":2},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":3},{"id":131,"name":"Lapras","shiny":false,"build":"","slot":4},{"id":461,"name":"Weavile","shiny":false,"build":"","slot":5},{"id":473,"name":"Mamoswine","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000120','b41c2026-1215-4000-8000-000000000008','capture:64501','Landorus (Therian) - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: blizzard; White Kyurem: blizzard; Glaceon: blizzard; Froslass: blizzard; Walrein: blizzard; Lapras: blizzard.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":64602,"name":"White Kyurem","shiny":false,"build":"","slot":2},{"id":471,"name":"Glaceon","shiny":false,"build":"","slot":3},{"id":478,"name":"Froslass","shiny":false,"build":"","slot":4},{"id":365,"name":"Walrein","shiny":false,"build":"","slot":5},{"id":131,"name":"Lapras","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000121','b41c2026-1215-4000-8000-000000000009','capture:64601','Black Kyurem - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Metagross: meteor-mash; Magnezone: flash-cannon; Probopass: meteor-beam; Escavalier: iron-head; Lucario: focus-blast; Aggron: iron-tail.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":376,"name":"Metagross","shiny":false,"build":"","slot":1},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":2},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":3},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":4},{"id":448,"name":"Lucario","shiny":false,"build":"","slot":5},{"id":306,"name":"Aggron","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000122','b41c2026-1215-4000-8000-000000000010','capture:64601','Thử Black Kyurem với Mega Metagross','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: meteor-mash; Dialga: roar-of-time; Magnezone: flash-cannon; Probopass: meteor-beam; Escavalier: iron-head; Lucario: focus-blast.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":3},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":4},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":5},{"id":448,"name":"Lucario","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000123','b41c2026-1215-4000-8000-000000000011','capture:64602','Đội sáu con cho White Kyurem','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tentacruel: gunk-shot; Muk: gunk-shot; Gardevoir: moonblast; Metagross: meteor-mash; Tyranitar: stone-edge; Empoleon: flash-cannon.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":1},{"id":89,"name":"Muk","shiny":false,"build":"","slot":2},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":3},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":395,"name":"Empoleon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000124','b41c2026-1215-4000-8000-000000000012','capture:64602','Mega Metagross dẫn đội đánh White Kyurem','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: meteor-mash; Heatran: flash-cannon; Tentacruel: gunk-shot; Muk: gunk-shot; Gardevoir: moonblast; Tyranitar: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":485,"name":"Heatran","shiny":false,"build":"","slot":2},{"id":73,"name":"Tentacruel","shiny":false,"build":"","slot":3},{"id":89,"name":"Muk","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000125','b41c2026-1215-4000-8000-000000000013','capture:64801','Không cần Mega vẫn có đội đánh Meloetta (Pirouette)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Metagross: meteor-mash; Dusknoir: payback; Gardevoir: moonblast; Blaziken: flare-blitz; Cofagrigus: dark-pulse.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":2},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":3},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":4},{"id":257,"name":"Blaziken","shiny":false,"build":"","slot":5},{"id":563,"name":"Cofagrigus","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000126','b41c2026-1215-4000-8000-000000000014','capture:64801','Meloetta (Pirouette) - dành slot cho Mega Gyarados','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gyarados: crunch; Lugia: sky-attack; Chandelure: overheat; Metagross: meteor-mash; Dusknoir: payback; Gardevoir: moonblast.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":71301,"name":"Mega Gyarados","shiny":false,"build":"","slot":1},{"id":249,"name":"Lugia","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":4},{"id":477,"name":"Dusknoir","shiny":false,"build":"","slot":5},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000127','b41c2026-1215-4000-8000-000000000015','capture:64901','Ghép đội thường đi Genesect (Douse)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Camerupt: eruption; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz; Magmortar: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":323,"name":"Camerupt","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":5},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000128','b41c2026-1215-4000-8000-000000000016','capture:64901','Đánh Genesect (Douse) cùng Mega Camerupt','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Reshiram: blue-flare; Chandelure: overheat; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000129','b41c2026-1215-4000-8000-000000000001','capture:64902','Genesect (Shock) - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Camerupt: eruption; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz; Magmortar: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":323,"name":"Camerupt","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":5},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000130','b41c2026-1215-4000-8000-000000000002','capture:64902','Mega Camerupt và một slot Legendary cho Genesect (Shock)','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Reshiram: blue-flare; Chandelure: overheat; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000131','b41c2026-1215-4000-8000-000000000003','capture:64903','Đội tham khảo để thử sức Genesect (Burn)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Camerupt: eruption; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz; Magmortar: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":323,"name":"Camerupt","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":5},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000132','b41c2026-1215-4000-8000-000000000004','capture:64903','Genesect (Burn) - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Reshiram: blue-flare; Chandelure: overheat; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000133','b41c2026-1215-4000-8000-000000000005','capture:64904','Genesect (Chill) - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Chandelure: overheat; Camerupt: eruption; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz; Magmortar: overheat.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":1},{"id":323,"name":"Camerupt","shiny":false,"build":"","slot":2},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":3},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":4},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":5},{"id":467,"name":"Magmortar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000134','b41c2026-1215-4000-8000-000000000006','capture:64904','Thử Genesect (Chill) với Mega Camerupt','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Camerupt: eruption; Reshiram: blue-flare; Chandelure: overheat; Volcarona: overheat; Flareon: flare-blitz; Darmanitan: flare-blitz.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73231,"name":"Mega Camerupt","shiny":false,"build":"","slot":1},{"id":643,"name":"Reshiram","shiny":false,"build":"","slot":2},{"id":609,"name":"Chandelure","shiny":false,"build":"","slot":3},{"id":637,"name":"Volcarona","shiny":false,"build":"","slot":4},{"id":136,"name":"Flareon","shiny":false,"build":"","slot":5},{"id":555,"name":"Darmanitan","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000135','b41c2026-1215-4000-8000-000000000007','legendary:71501','Đội sáu con cho Mega Mewtwo X','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Delphox: overheat; Musharna: moonblast; Florges: moonblast; Sylveon: moonblast; Gardevoir: moonblast; Spiritomb: poltergeist.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":655,"name":"Delphox","shiny":false,"build":"","slot":1},{"id":518,"name":"Musharna","shiny":false,"build":"","slot":2},{"id":671,"name":"Florges","shiny":false,"build":"","slot":3},{"id":700,"name":"Sylveon","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000136','b41c2026-1215-4000-8000-000000000008','legendary:71501','Mega Gardevoir dẫn đội đánh Mega Mewtwo X','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gardevoir: moonblast; Lugia: aeroblast; Delphox: overheat; Musharna: moonblast; Florges: moonblast; Sylveon: moonblast.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72821,"name":"Mega Gardevoir","shiny":false,"build":"","slot":1},{"id":249,"name":"Lugia","shiny":false,"build":"","slot":2},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":3},{"id":518,"name":"Musharna","shiny":false,"build":"","slot":4},{"id":671,"name":"Florges","shiny":false,"build":"","slot":5},{"id":700,"name":"Sylveon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000137','b41c2026-1215-4000-8000-000000000009','legendary:71502','Không cần Mega vẫn có đội đánh Mega Mewtwo Y','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Scizor: x-scissor; Delphox: overheat; Malamar: foul-play; Metagross: meteor-mash; Spiritomb: poltergeist.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":2},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":3},{"id":687,"name":"Malamar","shiny":false,"build":"","slot":4},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":5},{"id":442,"name":"Spiritomb","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000138','b41c2026-1215-4000-8000-000000000010','legendary:71502','Mega Mewtwo Y - dành slot cho Mega Metagross','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Metagross: meteor-mash; Ho-Oh: sacred-fire; Escavalier: megahorn; Scizor: x-scissor; Delphox: overheat; Malamar: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: psystrike.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":73761,"name":"Mega Metagross","shiny":false,"build":"","slot":1},{"id":250,"name":"Ho-Oh","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":4},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":5},{"id":687,"name":"Malamar","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000139','b41c2026-1215-4000-8000-000000000011','capture:72001','Ghép đội thường đi Hoopa (Unbound)','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Tyranitar: foul-play; Skuntank: foul-play; Drapion: throat-chop; Pangoro: foul-play; Umbreon: foul-play; Krookodile: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: hyperspace-hole.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":1},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":2},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":3},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":4},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":5},{"id":553,"name":"Krookodile","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000140','b41c2026-1215-4000-8000-000000000012','capture:72001','Đánh Hoopa (Unbound) cùng Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: foul-play; Yveltal: foul-play; Skuntank: foul-play; Drapion: throat-chop; Pangoro: foul-play; Umbreon: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: hyperspace-hole.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":717,"name":"Yveltal","shiny":false,"build":"","slot":2},{"id":435,"name":"Skuntank","shiny":false,"build":"","slot":3},{"id":452,"name":"Drapion","shiny":false,"build":"","slot":4},{"id":675,"name":"Pangoro","shiny":false,"build":"","slot":5},{"id":197,"name":"Umbreon","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000141','b41c2026-1215-4000-8000-000000000013','legendary:73801','Mega Latias - ưu tiên sống lâu hơn','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Delphox: overheat; Metagross: meteor-mash; Scizor: x-scissor; Gardevoir: moonblast; Bisharp: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mist-ball.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000142','b41c2026-1215-4000-8000-000000000014','legendary:73801','Mega Gardevoir và một slot Legendary cho Mega Latias','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gardevoir: moonblast; Dialga: roar-of-time; Escavalier: megahorn; Delphox: overheat; Metagross: meteor-mash; Scizor: x-scissor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: mist-ball.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72821,"name":"Mega Gardevoir","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":4},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":5},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000143','b41c2026-1215-4000-8000-000000000015','legendary:73811','Đội tham khảo để thử sức Mega Latios','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Escavalier: megahorn; Delphox: overheat; Metagross: meteor-mash; Scizor: x-scissor; Gardevoir: moonblast; Bisharp: foul-play.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: luster-purge.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":1},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":4},{"id":282,"name":"Gardevoir","shiny":false,"build":"","slot":5},{"id":625,"name":"Bisharp","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000144','b41c2026-1215-4000-8000-000000000016','legendary:73811','Mega Latios - thêm Mega cho đủ lực','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Gardevoir: moonblast; Dialga: roar-of-time; Escavalier: megahorn; Delphox: overheat; Metagross: meteor-mash; Scizor: x-scissor.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: luster-purge.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72821,"name":"Mega Gardevoir","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":589,"name":"Escavalier","shiny":false,"build":"","slot":3},{"id":655,"name":"Delphox","shiny":false,"build":"","slot":4},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":5},{"id":212,"name":"Scizor","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000145','b41c2026-1215-4000-8000-000000000001','legendary:73821','Primal Kyogre - đội thường dễ ghép','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Meganium: solar-blade; Trevenant: wood-hammer; Ferrothorn: power-whip; Goodra: power-whip; Gogoat: leaf-blade; Abomasnow: wood-hammer.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: origin-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":154,"name":"Meganium","shiny":false,"build":"","slot":1},{"id":709,"name":"Trevenant","shiny":false,"build":"","slot":2},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":3},{"id":706,"name":"Goodra","shiny":false,"build":"","slot":4},{"id":673,"name":"Gogoat","shiny":false,"build":"","slot":5},{"id":460,"name":"Abomasnow","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000146','b41c2026-1215-4000-8000-000000000002','legendary:73821','Thử Primal Kyogre với Mega Abomasnow','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Abomasnow: wood-hammer; Zekrom: bolt-strike; Meganium: solar-blade; Trevenant: wood-hammer; Ferrothorn: power-whip; Goodra: power-whip.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: origin-pulse.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":74601,"name":"Mega Abomasnow","shiny":false,"build":"","slot":1},{"id":644,"name":"Zekrom","shiny":false,"build":"","slot":2},{"id":154,"name":"Meganium","shiny":false,"build":"","slot":3},{"id":709,"name":"Trevenant","shiny":false,"build":"","slot":4},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":5},{"id":706,"name":"Goodra","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000147','b41c2026-1215-4000-8000-000000000003','legendary:73831','Đội sáu con cho Primal Groudon','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Meganium: leaf-storm; Gyarados: hydro-pump; Samurott: hydro-pump; Clawitzer: hydro-pump; Swanna: hydro-pump; Mantine: hydro-pump.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: precipice-blades.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":154,"name":"Meganium","shiny":false,"build":"","slot":1},{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":2},{"id":503,"name":"Samurott","shiny":false,"build":"","slot":3},{"id":693,"name":"Clawitzer","shiny":false,"build":"","slot":4},{"id":581,"name":"Swanna","shiny":false,"build":"","slot":5},{"id":226,"name":"Mantine","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000148','b41c2026-1215-4000-8000-000000000004','legendary:73831','Mega Slowbro dẫn đội đánh Primal Groudon','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Slowbro: hydro-pump; Kyogre: origin-pulse; Meganium: leaf-storm; Gyarados: hydro-pump; Samurott: hydro-pump; Clawitzer: hydro-pump.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: precipice-blades.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":70801,"name":"Mega Slowbro","shiny":false,"build":"","slot":1},{"id":382,"name":"Kyogre","shiny":false,"build":"","slot":2},{"id":154,"name":"Meganium","shiny":false,"build":"","slot":3},{"id":130,"name":"Gyarados","shiny":false,"build":"","slot":4},{"id":503,"name":"Samurott","shiny":false,"build":"","slot":5},{"id":693,"name":"Clawitzer","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000149','b41c2026-1215-4000-8000-000000000005','legendary:73841','Không cần Mega vẫn có đội đánh Mega Rayquaza','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Aurorus: blizzard; Avalugg: icicle-crash; Beartic: icicle-crash; Gigalith: stone-edge; Tyranitar: stone-edge; Probopass: meteor-beam.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dragon-ascent.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":699,"name":"Aurorus","shiny":false,"build":"","slot":1},{"id":713,"name":"Avalugg","shiny":false,"build":"","slot":2},{"id":614,"name":"Beartic","shiny":false,"build":"","slot":3},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":4},{"id":248,"name":"Tyranitar","shiny":false,"build":"","slot":5},{"id":476,"name":"Probopass","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000150','b41c2026-1215-4000-8000-000000000006','legendary:73841','Mega Rayquaza - dành slot cho Mega Tyranitar','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Tyranitar: stone-edge; Dialga: roar-of-time; Aurorus: blizzard; Avalugg: icicle-crash; Beartic: icicle-crash; Gigalith: stone-edge.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: dragon-ascent.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72481,"name":"Mega Tyranitar","shiny":false,"build":"","slot":1},{"id":483,"name":"Dialga","shiny":false,"build":"","slot":2},{"id":699,"name":"Aurorus","shiny":false,"build":"","slot":3},{"id":713,"name":"Avalugg","shiny":false,"build":"","slot":4},{"id":614,"name":"Beartic","shiny":false,"build":"","slot":5},{"id":526,"name":"Gigalith","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000151','b41c2026-1215-4000-8000-000000000007','legendary:77191','Ghép đội thường đi Mega Diancie','f62bce8f30','Sáu Pokémon thường, không cần dùng slot Legendary hoặc Mega.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Metagross: meteor-mash; Excadrill: iron-head; Nidoking: earthquake; Ferrothorn: iron-head; Steelix: iron-tail; Magnezone: flash-cannon.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: diamond-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":376,"name":"Metagross","shiny":false,"build":"","slot":1},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":2},{"id":34,"name":"Nidoking","shiny":false,"build":"","slot":3},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":4},{"id":208,"name":"Steelix","shiny":false,"build":"","slot":5},{"id":462,"name":"Magnezone","shiny":false,"build":"","slot":6}]'::jsonb),
('8f152026-1215-4000-8000-000000000152','b41c2026-1215-4000-8000-000000000008','legendary:77191','Đánh Mega Diancie cùng Mega Steelix','f62bce8f30','Đội có 1 Mega và 1 Legendary; bốn vị trí còn lại dùng Pokémon thường.
Ưu tiên các loài trong danh sách gợi ý của chính PokeCatch cho boss này.
Tham khảo ở Lv.100. Mega Steelix: iron-tail; Jirachi: doom-desire; Metagross: meteor-mash; Excadrill: iron-head; Nidoking: earthquake; Ferrothorn: iron-head.
Game tự chọn chiêu theo đối thủ; kiểm tra chiêu đang bị khóa trong hồ sơ Pokémon trước khi dùng. Rank, Shiny, vị và thời tiết có thể làm kết quả khác đi.
Lưu ý chiêu bùng nổ của boss: diamond-storm.
Đội hình tham khảo khởi tạo từ dữ liệu game f62bce8f30, chưa có kết quả thực chiến hoặc đánh giá người chơi.','[{"id":72081,"name":"Mega Steelix","shiny":false,"build":"","slot":1},{"id":385,"name":"Jirachi","shiny":false,"build":"","slot":2},{"id":376,"name":"Metagross","shiny":false,"build":"","slot":3},{"id":530,"name":"Excadrill","shiny":false,"build":"","slot":4},{"id":34,"name":"Nidoking","shiny":false,"build":"","slot":5},{"id":598,"name":"Ferrothorn","shiny":false,"build":"","slot":6}]'::jsonb);
do $$ begin if (select count(*) from community_private.posts)<>152 or exists(select 1 from community_private.ratings) or exists(select 1 from community_private.reports) then raise exception 'Replacement validation failed';end if;end $$;
commit;
