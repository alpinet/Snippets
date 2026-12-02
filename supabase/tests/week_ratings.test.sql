-- Run with: npx supabase test db
-- Week ratings live with the weekly reflection: owner-only, 1 to 5, and a row needs one or the other.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a4', 'a4@test.dev'),
  ('00000000-0000-0000-0000-0000000000b4', 'b4@test.dev');
insert into friendships (requester_id, recipient_id, status) values
  ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000b4', 'accepted');

create or replace function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a4');
set local role authenticated;
insert into snippets (week_start, happened_on, visibility)
  values (date_trunc('week', now())::date - 7, date_trunc('week', now())::date - 7, 'friends');

select lives_ok($$
  insert into week_lines (week_start, rating) values (date_trunc('week', now())::date - 7, 4)
$$, 'a week can be rated without a reflection');
select throws_ok($$
  update week_lines set rating = 6
$$, '23514', null, 'ratings run from 1 to 5');
select throws_ok($$
  update week_lines set rating = null, line = null
$$, '23514', null, 'a row needs a rating or a reflection');
select lives_ok($$
  update week_lines set line = repeat('a good week. ', 40)
$$, 'a reflection can run past one line');

reset role;
update weeks set status = 'published';
insert into weeks (user_id, week_start, status)
  values ('00000000-0000-0000-0000-0000000000b4', date_trunc('week', now())::date - 7, 'published');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b4');
set local role authenticated;
select is((select count(*)::int from week_lines), 0, 'friends never see your rating or reflection');
update week_lines set rating = 1;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a4');
select is((select rating::int from week_lines), 4, 'nobody else can change your rating');

select * from finish();
rollback;
