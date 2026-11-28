-- Run with: npx supabase test db
-- A moment's kind can be a built-in one or your own, up to 30 characters.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a5', 'a5@test.dev');

create or replace function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a5');
set local role authenticated;
insert into snippets (week_start, happened_on, visibility)
  values (date_trunc('week', now())::date, date_trunc('week', now())::date, 'private');

select lives_ok($$ update snippets set kind = 'small_joy' $$, 'built-in kinds still work');
select lives_ok($$ update snippets set kind = 'Climbing' $$, 'your own kind is kept as written');
select throws_ok($$ update snippets set kind = repeat('a', 31) $$, '23514', null, 'kinds are 30 characters at most');
select throws_ok($$ update snippets set kind = ' padded ' $$, '23514', null, 'kinds are stored trimmed');

select * from finish();
rollback;
