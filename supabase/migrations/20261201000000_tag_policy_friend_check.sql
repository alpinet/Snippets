-- Tagging a friend failed with "permission denied for function are_friends": the insert policy on
-- snippet_tags runs as the signed-in user, who (deliberately) can't call are_friends, since it takes
-- any two user ids and would reveal who is friends with whom.
-- Instead, a narrow helper that only answers "is this person my friend?" for the caller.

create or replace function public.is_my_friend(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select are_friends(auth.uid(), other)
$$;
revoke execute on function public.is_my_friend(uuid) from public, anon;
grant execute on function public.is_my_friend(uuid) to authenticated;

drop policy if exists "tags owner insert" on public.snippet_tags;
create policy "tags owner insert" on public.snippet_tags
  for insert to authenticated with check (
    exists (select 1 from public.snippets s where s.id = snippet_id and s.user_id = auth.uid())
    and public.is_my_friend(user_id)
  );
