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
