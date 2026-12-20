-- OUTLIER. database and storage security setup
-- Run this entire file in Supabase SQL Editor. Then create your owner user in
-- Authentication > Users and add that user's UUID to outlier_admins (instructions below).

create extension if not exists pgcrypto;

create table if not exists public.outlier_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_outlier_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.outlier_admins a where a.user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_outlier_admin() from public;
grant execute on function public.is_outlier_admin() to authenticated;

create table if not exists public.artwork_submissions (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  email text not null,
  country text not null,
  artist_name text,
  title text not null,
  category text not null,
  description text not null,
  tools text,
  storage_path text not null,
  original_filename text not null,
  mime_type text not null,
  status text not null default 'pending' check (status in ('pending','processing','approved','rejected','changes_requested')),
  review_note text,
  public_artwork_id uuid,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table if not exists public.public_artworks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist_display_name text not null,
  category text not null,
  description text not null,
  tools text,
  storage_path text not null,
  is_featured boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.artwork_submissions drop constraint if exists artwork_submissions_public_artwork_id_fkey;
alter table public.artwork_submissions add constraint artwork_submissions_public_artwork_id_fkey foreign key (public_artwork_id) references public.public_artworks(id) on delete set null;

create table if not exists public.founder_artworks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist_display_name text not null default 'OUTLIER. Founder',
  category text,
  description text,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.journal_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  excerpt text,
  body text not null,
  author text not null default 'OUTLIER. Editors',
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.exhibitions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  theme text,
  description text not null,
  starts_at date,
  ends_at date,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

-- Lock down table privileges first, then allow only the operations needed.
alter table public.outlier_admins enable row level security;
alter table public.artwork_submissions enable row level security;
alter table public.public_artworks enable row level security;
alter table public.founder_artworks enable row level security;
alter table public.journal_posts enable row level security;
alter table public.exhibitions enable row level security;

revoke all on public.outlier_admins, public.artwork_submissions, public.public_artworks,
  public.founder_artworks, public.journal_posts, public.exhibitions from anon, authenticated;

grant select on public.artwork_submissions to authenticated;
grant select on public.public_artworks, public.founder_artworks, public.journal_posts, public.exhibitions to anon, authenticated;
grant insert, update, delete on public.public_artworks, public.founder_artworks, public.journal_posts, public.exhibitions to authenticated;
grant all on public.outlier_admins, public.artwork_submissions, public.public_artworks,
  public.founder_artworks, public.journal_posts, public.exhibitions to service_role;

-- Private applicant information is visible only to a verified admin.
drop policy if exists "Admins read submissions" on public.artwork_submissions;
create policy "Admins read submissions" on public.artwork_submissions
  for select to authenticated using (public.is_outlier_admin());

-- Public pages can only read already-published, sanitised artwork records.
drop policy if exists "Anyone reads published community art" on public.public_artworks;
create policy "Anyone reads published community art" on public.public_artworks
  for select to anon, authenticated using (true);
drop policy if exists "Admins manage community art" on public.public_artworks;
create policy "Admins manage community art" on public.public_artworks
  for all to authenticated using (public.is_outlier_admin()) with check (public.is_outlier_admin());

-- Founder's Vault has public read access but admin-only management.
drop policy if exists "Anyone reads founder vault" on public.founder_artworks;
create policy "Anyone reads founder vault" on public.founder_artworks
  for select to anon, authenticated using (true);
drop policy if exists "Admins manage founder vault" on public.founder_artworks;
create policy "Admins manage founder vault" on public.founder_artworks
  for all to authenticated using (public.is_outlier_admin()) with check (public.is_outlier_admin());

-- Journal and exhibition rows are public only when published.
drop policy if exists "Anyone reads published journal" on public.journal_posts;
create policy "Anyone reads published journal" on public.journal_posts
  for select to anon, authenticated using (is_published = true);
drop policy if exists "Admins manage journal" on public.journal_posts;
create policy "Admins manage journal" on public.journal_posts
  for all to authenticated using (public.is_outlier_admin()) with check (public.is_outlier_admin());

drop policy if exists "Anyone reads published exhibitions" on public.exhibitions;
create policy "Anyone reads published exhibitions" on public.exhibitions
  for select to anon, authenticated using (is_published = true);
drop policy if exists "Admins manage exhibitions" on public.exhibitions;
create policy "Admins manage exhibitions" on public.exhibitions
  for all to authenticated using (public.is_outlier_admin()) with check (public.is_outlier_admin());

-- No public table insert or public storage upload policy is created.
-- Anonymous submissions are accepted only by the submit-artwork Edge Function after
-- Cloudflare Turnstile validation and server-side image signature checks.

drop function if exists public.submit_outlier_artwork(text,text,text,text,text,text,text,text,text,text,text,text);

-- Storage buckets. Applicant uploads stay private; public buckets contain only approved work.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('outlier-submissions','outlier-submissions',false,12582912,array['image/jpeg','image/png','image/webp']),
 ('public-artworks','public-artworks',true,12582912,array['image/jpeg','image/png','image/webp']),
 ('founder-vault','founder-vault',true,12582912,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

-- The private submission bucket has NO anonymous upload/read/list policy.
-- Only the submit-artwork Edge Function (service role) can add files to it.
-- Admins may preview private submissions from the dashboard.
drop policy if exists "Admins read private submission images" on storage.objects;
create policy "Admins read private submission images" on storage.objects
  for select to authenticated using (bucket_id = 'outlier-submissions' and public.is_outlier_admin());
-- Public approved artwork files can be viewed publicly; only admins can add/change/remove them.
drop policy if exists "Public reads approved artwork files" on storage.objects;
create policy "Public reads approved artwork files" on storage.objects
  for select to anon, authenticated using (bucket_id in ('public-artworks','founder-vault'));
drop policy if exists "Admins manage public artwork files" on storage.objects;
create policy "Admins manage public artwork files" on storage.objects
  for all to authenticated using (bucket_id in ('public-artworks','founder-vault') and public.is_outlier_admin())
  with check (bucket_id in ('public-artworks','founder-vault') and public.is_outlier_admin());

-- After you create your owner account in Authentication > Users, insert its UUID:
-- insert into public.outlier_admins (user_id, role)
-- values ('PASTE-AUTH-USER-UUID-HERE', 'owner');
insert into public.outlier_admins (user_id, role)
   values (758d0f51-515f-41e1-adc9-1c68f3d321b7, 'owner');