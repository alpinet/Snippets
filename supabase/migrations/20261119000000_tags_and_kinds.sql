-- Tagging friends in a moment, and more kinds of moment.
--   * A moment can name the friends who were there. Only accepted friends can be tagged, only by
--     the moment's owner. A tag is seen exactly where the moment is seen: by the owner always, and by
--     friends (the tagged one included) only once the moment is shared and the week is kept.
--   * Five more optional kinds, so Lookback can gather more threads.

alter table public.snippets drop constraint if exists snippets_kind_check;
alter table public.snippets add constraint snippets_kind_check check (kind in (
  'small_joy', 'first_time', 'proud_of', 'hard_but_worth_it', 'people',
  'adventure', 'made_something', 'grateful', 'funny', 'quiet'
));

create table public.snippet_tags (
  snippet_id  uuid not null references public.snippets on delete cascade,
  user_id     uuid not null references public.profiles on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (snippet_id, user_id)
);
create index on public.snippet_tags (user_id);

alter table public.snippet_tags enable row level security;
-- Runs as the reader, so the snippets policy decides: no tag is visible on a moment you can't see.
create policy "tags visible with the moment" on public.snippet_tags
  for select to authenticated using (exists (select 1 from public.snippets s where s.id = snippet_id));
create policy "tags owner insert" on public.snippet_tags
  for insert to authenticated with check (
    exists (select 1 from public.snippets s where s.id = snippet_id and s.user_id = auth.uid())
    and public.are_friends(auth.uid(), user_id)
  );
create policy "tags owner delete" on public.snippet_tags
  for delete to authenticated using (
    exists (select 1 from public.snippets s where s.id = snippet_id and s.user_id = auth.uid())
  );

-- A moment names a handful of people, not a crowd.
create or replace function public.limit_tags() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from snippet_tags where snippet_id = new.snippet_id) >= 12 then
    raise exception 'A moment can tag up to 12 friends';
  end if;
  return new;
end $$;
create trigger snippet_tags_limit before insert on public.snippet_tags
  for each row execute function public.limit_tags();
