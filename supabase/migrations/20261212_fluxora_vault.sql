-- =====================================================================
-- FLUXORA VAULT — POSTGRESQL SCHEMA, RLS & STORAGE MIGRATION
-- =====================================================================

create extension if not exists "pgcrypto";

-- 1. Vault Admin Profiles (linked to auth.users; no public registration)
create table if not exists public.vault_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null unique,
  role text not null default 'admin' check (role in ('superadmin', 'admin', 'editor')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seed existing active superadmins from public.profiles if present
insert into public.vault_profiles (id, full_name, email, role, is_active)
select id, full_name, email, role, is_active
from public.profiles
where is_active = true and role in ('superadmin', 'admin')
on conflict (id) do nothing;

-- 2. Vault Categories
create table if not exists public.vault_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.vault_categories (name, slug, description, sort_order) values
  ('PDF Guides', 'pdf-guides', 'Downloadable manuals, playbooks, and reference PDFs.', 1),
  ('Business Workflows', 'business-workflows', 'Operational systems and process blueprints.', 2),
  ('AI & Automation', 'ai-automation', 'AI prompts, agent architectures, and automation guides.', 3),
  ('SOPs & Documentation', 'sops-documentation', 'Standard operating procedures and internal docs.', 4),
  ('Templates & Checklists', 'templates-checklists', 'Ready-to-use execution templates and checklists.', 5),
  ('Productivity', 'productivity', 'Tools and systems for faster daily execution.', 6),
  ('Business Growth', 'business-growth', 'Scaling frameworks, onboarding, and client operations.', 7)
on conflict (slug) do nothing;

-- 3. Vault Resources (PDFs, External Google Drive Links, Templates, Guides)
create table if not exists public.vault_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  category_id uuid references public.vault_categories(id) on delete set null,
  resource_type text not null default 'pdf_guide' check (
    resource_type in ('pdf_guide', 'ebook', 'workflow', 'ai_prompt', 'sop', 'template', 'checklist')
  ),
  source_type text not null default 'external_drive' check (
    source_type in ('external_drive', 'external_url', 'supabase_storage')
  ),
  source_url text not null default '',
  preview_url text not null default '',
  thumbnail_url text not null default '',
  storage_path text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  is_featured boolean not null default false,
  featured_order integer not null default 0,
  views_count integer not null default 0,
  downloads_count integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Vault Learning Paths
create table if not exists public.vault_learning_paths (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  category_id uuid references public.vault_categories(id) on delete set null,
  difficulty text not null default 'Beginner' check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  thumbnail_url text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published')),
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Vault Lessons
create table if not exists public.vault_lessons (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  content text not null default '',
  learning_path_id uuid references public.vault_learning_paths(id) on delete cascade,
  lesson_type text not null default 'article' check (lesson_type in ('article', 'video', 'pdf', 'tutorial')),
  video_url text not null default '',
  pdf_resource_id uuid references public.vault_resources(id) on delete set null,
  difficulty text not null default 'Beginner' check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  estimated_minutes integer not null default 10 check (estimated_minutes >= 1),
  status text not null default 'draft' check (status in ('draft', 'published')),
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  sort_order integer not null default 0,
  views_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Vault Resource & Lesson Analytics Events
create table if not exists public.vault_resource_events (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid references public.vault_resources(id) on delete cascade,
  lesson_id uuid references public.vault_lessons(id) on delete cascade,
  event_type text not null check (event_type in ('view', 'download', 'preview', 'lesson_view')),
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_vault_resources_status on public.vault_resources(status, visibility);
create index if not exists idx_vault_resources_category on public.vault_resources(category_id);
create index if not exists idx_vault_resources_featured on public.vault_resources(is_featured, featured_order);
create index if not exists idx_vault_resources_created on public.vault_resources(created_at desc);
create index if not exists idx_vault_lessons_path on public.vault_lessons(learning_path_id, sort_order);
create index if not exists idx_vault_lessons_status on public.vault_lessons(status, visibility);
create index if not exists idx_vault_events_created on public.vault_resource_events(created_at desc);

-- 7. Helper: is_vault_admin()
create or replace function public.is_vault_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.vault_profiles
    where id = auth.uid()
      and is_active = true
      and role in ('superadmin', 'admin', 'editor')
  );
$$;

-- 8. Safe Analytics RPC (only increments published public items)
create or replace function public.track_vault_event(
  p_event_type text,
  p_resource_id uuid default null,
  p_lesson_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_event_type not in ('view', 'download', 'preview', 'lesson_view') then
    return;
  end if;

  if p_resource_id is not null then
    if not exists (
      select 1 from public.vault_resources
      where id = p_resource_id and status = 'published' and visibility = 'public'
    ) then
      return;
    end if;

    insert into public.vault_resource_events (resource_id, event_type)
    values (p_resource_id, p_event_type);

    if p_event_type = 'view' then
      update public.vault_resources set views_count = views_count + 1 where id = p_resource_id;
    elsif p_event_type = 'download' then
      update public.vault_resources set downloads_count = downloads_count + 1 where id = p_resource_id;
    end if;
  elsif p_lesson_id is not null and p_event_type = 'lesson_view' then
    if not exists (
      select 1 from public.vault_lessons
      where id = p_lesson_id and status = 'published' and visibility = 'public'
    ) then
      return;
    end if;

    insert into public.vault_resource_events (lesson_id, event_type)
    values (p_lesson_id, p_event_type);

    update public.vault_lessons set views_count = views_count + 1 where id = p_lesson_id;
  end if;
end;
$$;

grant execute on function public.track_vault_event(text, uuid, uuid) to anon, authenticated;

-- 9. Enable RLS on all Vault Tables
alter table public.vault_profiles enable row level security;
alter table public.vault_categories enable row level security;
alter table public.vault_resources enable row level security;
alter table public.vault_learning_paths enable row level security;
alter table public.vault_lessons enable row level security;
alter table public.vault_resource_events enable row level security;

-- Vault Profiles Policies
drop policy if exists "Vault admins can view own profile" on public.vault_profiles;
create policy "Vault admins can view own profile"
  on public.vault_profiles for select
  using (auth.uid() = id or public.is_vault_admin());

-- Vault Categories Policies
drop policy if exists "Public can view vault categories" on public.vault_categories;
create policy "Public can view vault categories"
  on public.vault_categories for select
  using (true);

drop policy if exists "Vault admins can manage categories" on public.vault_categories;
create policy "Vault admins can manage categories"
  on public.vault_categories for all
  using (public.is_vault_admin())
  with check (public.is_vault_admin());

-- Vault Resources Policies
drop policy if exists "Public can view published public resources" on public.vault_resources;
create policy "Public can view published public resources"
  on public.vault_resources for select
  using ((status = 'published' and visibility = 'public') or public.is_vault_admin());

drop policy if exists "Vault admins can insert resources" on public.vault_resources;
create policy "Vault admins can insert resources"
  on public.vault_resources for insert
  with check (public.is_vault_admin());

drop policy if exists "Vault admins can update resources" on public.vault_resources;
create policy "Vault admins can update resources"
  on public.vault_resources for update
  using (public.is_vault_admin())
  with check (public.is_vault_admin());

drop policy if exists "Vault admins can delete resources" on public.vault_resources;
create policy "Vault admins can delete resources"
  on public.vault_resources for delete
  using (public.is_vault_admin());

-- Vault Learning Paths Policies
drop policy if exists "Public can view published learning paths" on public.vault_learning_paths;
create policy "Public can view published learning paths"
  on public.vault_learning_paths for select
  using ((status = 'published' and visibility = 'public') or public.is_vault_admin());

drop policy if exists "Vault admins can manage learning paths" on public.vault_learning_paths;
create policy "Vault admins can manage learning paths"
  on public.vault_learning_paths for all
  using (public.is_vault_admin())
  with check (public.is_vault_admin());

-- Vault Lessons Policies
drop policy if exists "Public can view published lessons" on public.vault_lessons;
create policy "Public can view published lessons"
  on public.vault_lessons for select
  using ((status = 'published' and visibility = 'public') or public.is_vault_admin());

drop policy if exists "Vault admins can manage lessons" on public.vault_lessons;
create policy "Vault admins can manage lessons"
  on public.vault_lessons for all
  using (public.is_vault_admin())
  with check (public.is_vault_admin());

-- Vault Resource Events Policies (admins read; writes go through track_vault_event RPC)
drop policy if exists "Vault admins can view events" on public.vault_resource_events;
create policy "Vault admins can view events"
  on public.vault_resource_events for select
  using (public.is_vault_admin());

-- 10. Storage Bucket & Policies (vault-files)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vault-files',
  'vault-files',
  true,
  26214400, -- 25 MB max
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read public vault files" on storage.objects;
create policy "Public can read public vault files"
  on storage.objects for select
  using (
    bucket_id = 'vault-files'
    and (name like 'public/%' or public.is_vault_admin())
  );

drop policy if exists "Vault admins can upload vault files" on storage.objects;
create policy "Vault admins can upload vault files"
  on storage.objects for insert
  with check (bucket_id = 'vault-files' and public.is_vault_admin());

drop policy if exists "Vault admins can update vault files" on storage.objects;
create policy "Vault admins can update vault files"
  on storage.objects for update
  using (bucket_id = 'vault-files' and public.is_vault_admin())
  with check (bucket_id = 'vault-files' and public.is_vault_admin());

drop policy if exists "Vault admins can delete vault files" on storage.objects;
create policy "Vault admins can delete vault files"
  on storage.objects for delete
  using (bucket_id = 'vault-files' and public.is_vault_admin());
