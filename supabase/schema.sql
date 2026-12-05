-- AIthon26 schema (from docs/SPEC.md, section "DATA"). Paste into Supabase SQL Editor and run.
-- SYNTHETIC demo only: policies are wide open (no login). Never load real patient data.

drop table if exists public.notes;  -- old starter demo table

create table public.records (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  type text not null,                    -- discharge_summary | prescription | lab_report | pharmacy_bill | other
  record_date date,
  photo_path text,                       -- path in storage bucket 'records'
  language text not null default 'en' check (language in ('en','ta')),
  extracted jsonb not null default '{}', -- {medicines, conditions, allergies, tests, follow_up}
  status text not null default 'ai_read' check (status in ('ai_read','confirmed')),
  created_at timestamptz not null default now()
);
-- C18: optional caregiver note, shown as "Added by Lakshmi"; never a cited fact. Safe to rerun on an existing table.
alter table public.records add column if not exists caregiver_note text;

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,             -- generated in /api/share
  visit_type text not null check (visit_type in ('new_specialist','emergency','follow_up')),
  summary jsonb not null,                -- self-contained English snapshot
  expires_at timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now()
);

alter table public.records enable row level security;
alter table public.share_links enable row level security;

-- Demo only (no login, synthetic data): the publishable key can read/write records.
create policy "demo read records"   on public.records for select to anon, authenticated using (true);
create policy "demo add records"    on public.records for insert to anon, authenticated with check (true);
create policy "demo update records" on public.records for update to anon, authenticated using (true) with check (true);

-- Anyone can create a share, but nobody can list shares.
create policy "demo create share" on public.share_links for insert to anon, authenticated with check (true);

-- Doctor view reads ONE unexpired share by code, nothing else.
create or replace function public.get_share(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('visit_type', visit_type, 'summary', summary, 'expires_at', expires_at)
  from public.share_links where code = p_code and expires_at > now();
$$;
grant execute on function public.get_share(text) to anon, authenticated;

-- Storage bucket for record photos
insert into storage.buckets (id, name, public) values ('records', 'records', false)
on conflict (id) do nothing;
create policy "demo upload record photos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'records');
create policy "demo read record photos" on storage.objects for select to anon, authenticated
  using (bucket_id = 'records');
