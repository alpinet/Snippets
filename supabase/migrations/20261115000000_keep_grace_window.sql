-- Grace window for keeping your week: Sunday, or the Monday and Tuesday after it.
-- A missed Sunday no longer loses the week (or friends' shared moments from it).

create or replace function public.publish_week(wk date) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  this_week date := user_week_start(uid);
  dow int := extract(isodow from user_today(uid));
begin
  if wk = this_week then
    if dow <> 7 then raise exception 'You can keep your week on Sunday'; end if;
  elsif wk = this_week - 7 then
    if dow > 2 then raise exception 'That week can no longer be kept'; end if;
  else
    raise exception 'That week can no longer be kept';
  end if;
  if not exists (select 1 from snippets where user_id = uid and week_start = wk) then
    raise exception 'Add at least one moment first';
  end if;
  update weeks set status = 'published', published_at = now()
    where user_id = uid and week_start = wk and status = 'draft';
  -- Friends only hear about it if there's something for them to see.
  if found and exists (select 1 from snippets where user_id = uid and week_start = wk and visibility = 'friends') then
    perform notify_friends_posted(uid);
  end if;
end $$;
