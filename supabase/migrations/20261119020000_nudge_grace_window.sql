-- A nudge is about the most recent week a friend could have kept: on Sunday, the week in progress;
-- Monday to Saturday, the week that just ended (keepable through Tuesday, a gentle "we missed you"
-- after that). Recording it against that week lets the Friends tab show who you've nudged.

create or replace function public.nudge(friend uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  this_week date := user_week_start(friend);
  dow int := extract(isodow from user_today(friend));
  wk date;
begin
  if not are_friends(auth.uid(), friend) then raise exception 'Not friends'; end if;
  wk := case when dow = 7 then this_week else this_week - 7 end;
  if exists (select 1 from weeks where user_id = friend and week_start = wk and status = 'published') then
    return; -- already kept
  end if;
  insert into nudges (from_id, to_id, week_start) values (auth.uid(), friend, wk)
    on conflict do nothing;
  if found then
    perform send_push(friend, 'notify_nudges', 'Snippets',
      'A friend is thinking of you. How was your week?', jsonb_build_object('route', '/'));
  end if;
end $$;
