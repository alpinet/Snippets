-- Run with: npx supabase test db
-- Tagging friends in a moment: only the owner tags, only friends can be tagged,
-- and a tag is seen exactly where its moment is seen.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- A and B are friends, C is a stranger.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a3', 'a3@test.dev'),
  ('00000000-0000-0000-0000-0000000000b3', 'b3@test.dev'),
  ('00000000-0000-0000-0000-0000000000c3', 'c3@test.dev');
insert into friendships (requester_id, recipient_id, status) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000b3', 'accepted');

create or replace function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- A adds a shared moment and a private one last week.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a3');
set local role authenticated;
insert into snippets (id, week_start, happened_on, title, visibility, kinds) values
  ('00000000-0000-0000-0000-0000000000e1', date_trunc('week', now())::date - 7,
   date_trunc('week', now())::date - 7, 'beach day', 'friends', '{adventure}'),
  ('00000000-0000-0000-0000-0000000000e2', date_trunc('week', now())::date - 7,
   date_trunc('week', now())::date - 6, 'quiet dinner', 'private', '{quiet}');
select pass('the new kinds are allowed');

select lives_ok($$
  insert into snippet_tags (snippet_id, user_id) values
    ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000b3'),
    ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000b3')
$$, 'owner can tag a friend');
select throws_ok($$
  insert into snippet_tags (snippet_id, user_id)
  values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c3')
$$, '42501', null, 'cannot tag someone who isn''t a friend');
select is((select count(*)::int from snippet_tags), 2, 'owner sees their tags');

-- B can't see tags until both kept the week.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');
select is((select count(*)::int from snippet_tags), 0, 'tags stay hidden while the week is locked');

reset role;
update weeks set status = 'published' where user_id = '00000000-0000-0000-0000-0000000000a3';
insert into weeks (user_id, week_start, status)
  values ('00000000-0000-0000-0000-0000000000b3', date_trunc('week', now())::date - 7, 'published');
set local role authenticated;
select is((select count(*)::int from snippet_tags), 1, 'a friend sees the tag on the shared moment');
select is((select count(*)::int from snippet_tags where snippet_id = '00000000-0000-0000-0000-0000000000e2'), 0,
  'a tag on a private moment stays private, even from the tagged friend');
select throws_ok($$
  insert into snippet_tags (snippet_id, user_id)
  values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a3')
$$, '42501', null, 'only the owner can tag');

delete from snippet_tags;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a3');
select is((select count(*)::int from snippet_tags), 2, 'others cannot remove your tags');

-- C sees nothing.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c3');
select is((select count(*)::int from snippet_tags), 0, 'strangers see no tags');

select * from finish();
rollback;
