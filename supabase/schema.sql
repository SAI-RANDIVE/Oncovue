-- =====================================================================================
-- Oncovue / Oral screening app — Supabase schema
-- Run once in Supabase Dashboard -> SQL Editor (safe to re-run).
-- =====================================================================================

-- ---------- profiles (1 row per auth user) -------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  age int check (age between 1 and 120),
  gender text,
  preferred_language text not null default 'en' check (preferred_language in ('en','hi')),
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- added later (safe to re-run)
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists email_reports boolean not null default true;

-- create profile automatically on sign-up (email/password or Google)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, avatar_url, preferred_language)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
          new.raw_user_meta_data->>'avatar_url',
          case when new.raw_user_meta_data->>'preferred_language' in ('en','hi')
               then new.raw_user_meta_data->>'preferred_language' else 'en' end)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- users may not promote themselves to admin
create or replace function public.protect_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    new.role := old.role;
  end if;
  return new;
end $$;
drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_role();

-- ---------- scans ----------------------------------------------------------------------
create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  image_path text not null,                 -- storage: scans/<user_id>/<scan_id>.jpg
  heatmap_path text,
  risk_level text not null check (risk_level in ('low','moderate','high')),
  probability real not null check (probability between 0 and 1),
  questionnaire jsonb not null default '{}'::jsonb,
  risk_factor_count int not null default 0,
  quality jsonb,
  model_version text,
  created_at timestamptz not null default now()
);
alter table public.scans add column if not exists ai_notes jsonb;         -- optional Gemini explanation {"en": "...", "hi": "..."}
alter table public.scans add column if not exists emailed_at timestamptz; -- when the PDF report was emailed
create index if not exists scans_user_created on public.scans(user_id, created_at desc);

-- ---------- clinics (curated by admin) -------------------------------------------------
create table if not exists public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'dental' check (kind in ('dental','hospital','cancer_centre','government')),
  address text,
  city text,
  phone text,
  lat double precision,
  lng double precision,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- FAQ / health content (chatbot knowledge base + Learn page) -----------------
create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  lang text not null default 'en' check (lang in ('en','hi')),
  question text not null,
  answer text not null,
  keywords text[] not null default '{}',
  sort int not null default 100,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Row Level Security ---------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.scans    enable row level security;
alter table public.clinics  enable row level security;
alter table public.faqs     enable row level security;

drop policy if exists "own profile read"   on public.profiles;
drop policy if exists "own profile update" on public.profiles;
create policy "own profile read"   on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "own profile update" on public.profiles for update using (id = auth.uid() or public.is_admin());

drop policy if exists "own scans read"   on public.scans;
drop policy if exists "own scans insert" on public.scans;
drop policy if exists "own scans delete" on public.scans;
create policy "own scans read"   on public.scans for select using (user_id = auth.uid() or public.is_admin());
create policy "own scans insert" on public.scans for insert with check (user_id = auth.uid());
create policy "own scans delete" on public.scans for delete using (user_id = auth.uid() or public.is_admin());
-- owners may only update the two bookkeeping columns, never the score
drop policy if exists "own scans update" on public.scans;
create policy "own scans update" on public.scans for update using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.scans from anon, authenticated;
grant update (ai_notes, emailed_at) on public.scans to authenticated;

drop policy if exists "clinics public read" on public.clinics;
drop policy if exists "clinics admin write" on public.clinics;
create policy "clinics public read" on public.clinics for select using (is_active or public.is_admin());
create policy "clinics admin write" on public.clinics for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "faqs public read" on public.faqs;
drop policy if exists "faqs admin write" on public.faqs;
create policy "faqs public read" on public.faqs for select using (is_published or public.is_admin());
create policy "faqs admin write" on public.faqs for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Private storage bucket ----------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scans', 'scans', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false;

drop policy if exists "scan files own read"   on storage.objects;
drop policy if exists "scan files own insert" on storage.objects;
drop policy if exists "scan files own delete" on storage.objects;
create policy "scan files own read" on storage.objects for select
  using (bucket_id = 'scans' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "scan files own insert" on storage.objects for insert
  with check (bucket_id = 'scans' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "scan files own delete" on storage.objects for delete
  using (bucket_id = 'scans' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- Admin stats (aggregate only) ----------------------------------------------
create or replace function public.admin_stats() returns json
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then json_build_object(
    'users',    (select count(*) from public.profiles),
    'scans',    (select count(*) from public.scans),
    'high',     (select count(*) from public.scans where risk_level = 'high'),
    'moderate', (select count(*) from public.scans where risk_level = 'moderate'),
    'low',      (select count(*) from public.scans where risk_level = 'low'),
    'last7',    (select count(*) from public.scans where created_at > now() - interval '7 days')
  ) else null end;
$$;

-- To make yourself admin after signing up once:
--   update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR_EMAIL');
