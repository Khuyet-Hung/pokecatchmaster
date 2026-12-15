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
