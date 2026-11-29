-- Run this once in Supabase: SQL Editor → New query → paste → Run.
-- Demo table used by the home page. Copy this pattern for real tables on the day.

create table if not exists public.notes (
  id bigint generated always as identity primary key,
  text text not null check (char_length(text) <= 1000),
  created_at timestamptz not null default now()
);

alter table public.notes enable row level security;

-- Demo policies: anyone with the anon key can read and add notes.
-- For real user data, restrict to logged-in users, e.g. using (auth.uid() = user_id).
create policy "notes are readable by everyone" on public.notes
  for select using (true);

create policy "anyone can add a note" on public.notes
  for insert with check (true);
