-- Your own kinds of moment, and more than one per moment.
--   kinds replaces kind: a moment can be none, one, or up to 3 kinds. Each is a built-in key
--   ('small_joy', 'first_time', …) or one you made up, stored as you wrote it ('Climbing'):
--   up to 30 characters, without leading/trailing spaces, and no repeats.
--   Like kind before it, kinds travels with the moment: friends see it where they see the moment.

create or replace function public.kinds_are_valid(k text[]) returns boolean
language sql immutable as $$
  select cardinality(k) <= 3
     and cardinality(k) = (select count(distinct x) from unnest(k) x)
     and coalesce((select bool_and(char_length(x) between 1 and 30 and x = btrim(x)) from unnest(k) x), true)
$$;

alter table public.snippets add column kinds text[] not null default '{}';
update public.snippets set kinds = array[kind] where kind is not null;
alter table public.snippets add constraint snippets_kinds_check check (public.kinds_are_valid(kinds));

alter table public.snippets drop constraint if exists snippets_kind_check;
alter table public.snippets drop column kind;
