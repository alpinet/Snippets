-- Friends see your line about the week (not your rating).
-- On the Friends tab each friend's week is one collage with what they wrote when they kept it.
-- week_lines stays owner-only as a table, because the rating lives on the same row. This function
-- hands out just the line, only for weeks the caller may already see (friends who kept that same
-- week themselves, see can_view_week), and only when the owner shared at least one moment that week:
-- a week kept entirely "just for me" keeps its line to itself too.

create or replace function public.friends_week_lines(wk date)
returns table (user_id uuid, line text)
language sql stable security definer set search_path = public as $$
  select wl.user_id, wl.line
  from week_lines wl
  where wl.week_start = wk
    and wl.user_id <> auth.uid()
    and wl.line is not null
    and btrim(wl.line) <> ''
    and can_view_week(wl.user_id, wk)
    and exists (select 1 from snippets s
                where s.user_id = wl.user_id and s.week_start = wk and s.visibility = 'friends')
$$;
revoke execute on function public.friends_week_lines(date) from public, anon;
grant execute on function public.friends_week_lines(date) to authenticated;
