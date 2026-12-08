-- Run with: npx supabase test db
-- A friend sees your line about the week once they've kept it too; never your rating, never a stranger.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a7', 'a7@test.dev'),
  ('00000000-0000-0000-0000-0000000000b7', 'b7@test.dev'),
  ('00000000-0000-0000-0000-0000000000c7', 'c7@test.dev');
insert into friendships (requester_id, recipient_id, status) values
  ('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-0000000000b7', 'accepted');

create or replace function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- a7 keeps last week with a line and a rating.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a7');
set local role authenticated;
insert into snippets (week_start, happened_on, visibility)
  values (date_trunc('week', now())::date - 7, date_trunc('week', now())::date - 7, 'friends');
insert into week_lines (week_start, line, rating) values (date_trunc('week', now())::date - 7, 'Long travel week.', 2);
reset role;
update weeks set status = 'published' where user_id = '00000000-0000-0000-0000-0000000000a7';

-- b7 (a friend) hasn't kept that week yet.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b7');
set local role authenticated;
select is((select count(*)::int from friends_week_lines(date_trunc('week', now())::date - 7)), 0,
  'a friend who hasn''t kept the week sees no line');
reset role;
insert into weeks (user_id, week_start, status)
  values ('00000000-0000-0000-0000-0000000000b7', date_trunc('week', now())::date - 7, 'published');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b7');
set local role authenticated;
select is((select line from friends_week_lines(date_trunc('week', now())::date - 7)), 'Long travel week.',
  'once they keep it, a friend sees the line');
select is((select count(*)::int from week_lines), 0, 'the week_lines table (with the rating) stays owner-only');

-- c7 isn't a friend, even after keeping the week.
reset role;
insert into weeks (user_id, week_start, status)
  values ('00000000-0000-0000-0000-0000000000c7', date_trunc('week', now())::date - 7, 'published');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c7');
set local role authenticated;
select is((select count(*)::int from friends_week_lines(date_trunc('week', now())::date - 7)), 0,
  'strangers see no lines');

-- Your own line isn't returned to you here (you already have it).
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a7');
select is((select count(*)::int from friends_week_lines(date_trunc('week', now())::date - 7)), 0,
  'your own line isn''t in your friends'' list');

select * from finish();
rollback;
