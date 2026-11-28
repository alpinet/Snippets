-- Your own kinds of moment.
--   kind is still optional. It's either a built-in key ('small_joy', 'first_time', …) or a kind you
--   made up, stored as you wrote it ('Climbing'), up to 30 characters, without leading/trailing spaces.

alter table public.snippets drop constraint if exists snippets_kind_check;
alter table public.snippets add constraint snippets_kind_check check (
  kind is null or (char_length(kind) between 1 and 30 and kind = btrim(kind))
);
