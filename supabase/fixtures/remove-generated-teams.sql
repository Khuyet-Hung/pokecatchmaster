-- Matches the exact post and author pairs from community-starter.json and community-demo.sql.
with fixtures as (
  select ('8f152026-1215-4000-8000-' || lpad(n::text,12,'0'))::uuid as id,
         ('b41c2026-1215-4000-8000-' || lpad(((n-1)%16+1)::text,12,'0'))::uuid as author_id
  from generate_series(1,152) as n
  union all
  select ('4f8c2e70-194b-4ef8-a627-' || lpad(n::text,12,'0'))::uuid,
         ('6b7e3c10-9a81-4d45-9f20-' || lpad(n::text,12,'0'))::uuid
  from generate_series(1,6) as n
),
removed as (
  delete from community_private.posts p
  using fixtures f
  where (p.id,p.author_id)=(f.id,f.author_id)
  returning p.id
)
select count(*) as removed_fixture_posts from removed;
