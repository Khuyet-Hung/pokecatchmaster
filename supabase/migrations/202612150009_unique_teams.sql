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
