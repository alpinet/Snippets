-- Rating the week. When you keep a week you can say how it was (hard, low, okay, good, great)
-- and what made it that way. Both live on the owner-only week_lines row, so nobody else ever
-- sees them, friends included. The private line grows from one line into a short reflection.

alter table public.week_lines add column rating smallint check (rating between 1 and 5);
alter table public.week_lines alter column line drop not null;
alter table public.week_lines drop constraint if exists week_lines_line_check;
alter table public.week_lines add constraint week_lines_line_length check (char_length(line) <= 600);
-- A row says something: a reflection, a rating, or both.
alter table public.week_lines add constraint week_lines_has_something check (line is not null or rating is not null);
