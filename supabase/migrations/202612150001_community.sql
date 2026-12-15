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
