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
