-- Nudges follow the keep window: on Sunday a nudge is about the friend's week in progress; on the
-- Monday and Tuesday after, it's about the week that just ended (which they can still keep).
-- Other days there's nothing they could do about it yet, so a nudge does nothing.

create or replace function public.nudge(friend uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  this_week date := user_week_start(friend);
  dow int := extract(isodow from user_today(friend));
  wk date;
begin
  if not are_friends(auth.uid(), friend) then raise exception 'Not friends'; end if;
  if dow = 7 then wk := this_week;
  elsif dow <= 2 then wk := this_week - 7;
  else return;
  end if;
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
