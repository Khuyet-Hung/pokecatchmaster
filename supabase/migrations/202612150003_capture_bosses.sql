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
