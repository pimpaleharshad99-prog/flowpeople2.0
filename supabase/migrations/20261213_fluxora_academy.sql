-- =====================================================================
-- FLUXORA ACADEMY — POSTGRESQL SCHEMA, ATOMIC PAYMENTS & RLS MIGRATION
-- Target: Existing Supabase PostgreSQL instance (Shared Pooler / PgBouncer compatible)
-- Note: Preserves all existing FlowPeople (leads, profiles) & Vault tables.
-- =====================================================================

create extension if not exists "pgcrypto";

-- =====================================================================
-- 0. HARDEN EXISTING profiles ROLE & TRIGGER BEFORE STUDENT SIGNUPS
-- =====================================================================
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('superadmin', 'admin', 'viewer', 'student'));

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Security: Never trust client-supplied role metadata; always assign 'student' on public signup.
  insert into public.profiles (id, full_name, email, role, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    'student',
    true
  )
  on conflict (id) do update
  set email = excluded.email,
      full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
      updated_at = now();
  return new;
end;
$$;

-- Prevent students from modifying their own role or is_active flags
create or replace function public.guard_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
    if not public.is_admin()
       and current_user not in ('postgres', 'supabase_admin')
       and current_setting('role', true) not in ('service_role', 'postgres', 'supabase_admin') then
      raise exception 'Forbidden: cannot modify role or activation status';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_privileges on public.profiles;
create trigger trg_guard_profile_privileges
  before update on public.profiles
  for each row execute function public.guard_profile_privilege_escalation();

drop policy if exists "Users can update own profile display name" on public.profiles;
create policy "Users can update own profile display name"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Unified Academy Admin Helper (matches active profiles OR vault_profiles admins)
create or replace function public.is_academy_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and is_active = true
      and role in ('superadmin', 'admin')
  ) or exists (
    select 1 from public.vault_profiles
    where id = auth.uid()
      and is_active = true
      and role in ('superadmin', 'admin')
  );
$$;

-- =====================================================================
-- 1. COURSES, MODULES, LESSONS & RESOURCES
-- =====================================================================
create table if not exists public.academy_courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  thumbnail_url text not null default '',
  thumbnail_drive_file_id text not null default '',
  price_inr numeric(10,2) not null default 0 check (price_inr >= 0),
  price_paise integer not null default 0 check (price_paise >= 0),
  difficulty text not null default 'Beginner' check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  estimated_duration text not null default '',
  learning_objectives jsonb not null default '[]'::jsonb,
  requirements jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  certificate_enabled boolean not null default true,
  drive_folder_id text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academy_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  sort_order integer not null default 0,
  drive_folder_id text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academy_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  module_id uuid not null references public.academy_modules(id) on delete cascade,
  title text not null,
  description text not null default '',
  drive_file_id text not null default '',
  drive_folder_id text not null default '',
  video_mime_type text not null default 'video/mp4',
  video_duration_seconds integer not null default 0 check (video_duration_seconds >= 0),
  sort_order integer not null default 0,
  is_compulsory boolean not null default true,
  is_preview boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academy_lesson_resources (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.academy_lessons(id) on delete cascade,
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  title text not null,
  resource_type text not null default 'pdf' check (
    resource_type in ('pdf', 'prompt', 'template', 'document', 'external_link')
  ),
  drive_file_id text not null default '',
  external_url text not null default '',
  mime_type text not null default '',
  file_size_bytes bigint not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_academy_courses_status on public.academy_courses(status);
create index if not exists idx_academy_courses_slug on public.academy_courses(slug);
create index if not exists idx_academy_modules_course_order on public.academy_modules(course_id, sort_order asc);
create index if not exists idx_academy_lessons_module_order on public.academy_lessons(module_id, sort_order asc);
create index if not exists idx_academy_lessons_course_id on public.academy_lessons(course_id);
create index if not exists idx_academy_resources_lesson_id on public.academy_lesson_resources(lesson_id, sort_order asc);

-- =====================================================================
-- 2. RAZORPAY ORDERS, PAYMENT EVENTS, REFUNDS & ENROLLMENTS
-- =====================================================================
create table if not exists public.academy_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  course_id uuid not null references public.academy_courses(id) on delete restrict,
  internal_order_ref text not null unique,
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  razorpay_signature text not null default '',
  amount_paise integer not null check (amount_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'pending' check (
    status in ('pending', 'authorized', 'paid', 'failed', 'refund_initiated', 'partially_refunded', 'refunded')
  ),
  paid_at timestamptz,
  failure_reason text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academy_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  order_id uuid unique references public.academy_orders(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'revoked', 'refunded')),
  revoked_reason text not null default '',
  revoked_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  unlocked_at timestamptz not null default now(),
  last_accessed_lesson_id uuid references public.academy_lessons(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create table if not exists public.academy_payment_events (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique,
  event_type text not null,
  razorpay_order_id text not null default '',
  razorpay_payment_id text not null default '',
  order_id uuid references public.academy_orders(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default now()
);

create table if not exists public.academy_refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.academy_orders(id) on delete cascade,
  enrollment_id uuid references public.academy_enrollments(id) on delete set null,
  razorpay_refund_id text not null unique,
  razorpay_payment_id text not null default '',
  amount_paise integer not null check (amount_paise > 0),
  currency text not null default 'INR',
  status text not null default 'initiated' check (status in ('initiated', 'processed', 'failed')),
  reason text not null default '',
  revoke_access boolean not null default false,
  initiated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_academy_orders_user on public.academy_orders(user_id, created_at desc);
create index if not exists idx_academy_orders_rp_order on public.academy_orders(razorpay_order_id);
create index if not exists idx_academy_enrollments_user on public.academy_enrollments(user_id, status);
create index if not exists idx_academy_payment_events_order on public.academy_payment_events(razorpay_order_id);

-- Helper: Check active enrollment for RLS
create or replace function public.has_active_enrollment(p_course_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.academy_enrollments
    where user_id = auth.uid()
      and course_id = p_course_id
      and status = 'active'
  );
$$;

-- Atomic Transaction: Confirm payment & unlock course enrollment idempotently
create or replace function public.confirm_academy_payment_and_unlock(
  p_order_id uuid,
  p_razorpay_payment_id text,
  p_razorpay_signature text default '',
  p_paid_at timestamptz default now()
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.academy_orders%rowtype;
  v_enrollment_id uuid;
begin
  select * into v_order from public.academy_orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  update public.academy_orders
  set status = 'paid',
      razorpay_payment_id = coalesce(nullif(p_razorpay_payment_id, ''), razorpay_payment_id),
      razorpay_signature = coalesce(nullif(p_razorpay_signature, ''), razorpay_signature),
      paid_at = coalesce(paid_at, p_paid_at, now()),
      updated_at = now()
  where id = p_order_id;

  insert into public.academy_enrollments (user_id, course_id, order_id, status, unlocked_at)
  values (v_order.user_id, v_order.course_id, p_order_id, 'active', now())
  on conflict (user_id, course_id) do update
  set order_id = coalesce(public.academy_enrollments.order_id, excluded.order_id),
      status = 'active',
      revoked_reason = '',
      revoked_at = null,
      revoked_by = null,
      updated_at = now()
  returning id into v_enrollment_id;

  return v_enrollment_id;
end;
$$;

-- =====================================================================
-- 3. LESSON PROGRESS, PROJECT SUBMISSIONS & REVIEWS
-- =====================================================================
create table if not exists public.academy_lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  lesson_id uuid not null references public.academy_lessons(id) on delete cascade,
  enrollment_id uuid not null references public.academy_enrollments(id) on delete cascade,
  playback_position_seconds integer not null default 0 check (playback_position_seconds >= 0),
  is_completed boolean not null default false,
  completed_at timestamptz,
  last_watched_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

create table if not exists public.academy_project_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  enrollment_id uuid not null references public.academy_enrollments(id) on delete cascade,
  project_name text not null,
  live_url text not null default '',
  github_url text not null default '',
  description text not null default '',
  technologies jsonb not null default '[]'::jsonb,
  attachments jsonb not null default '[]'::jsonb,
  status text not null default 'submitted' check (
    status in ('not_submitted', 'submitted', 'under_review', 'changes_requested', 'approved', 'rejected')
  ),
  submission_number integer not null default 1,
  latest_feedback text not null default '',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create table if not exists public.academy_submission_reviews (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.academy_project_submissions(id) on delete cascade,
  reviewer_id uuid references auth.users(id) on delete set null,
  decision text not null check (decision in ('under_review', 'changes_requested', 'approved', 'rejected')),
  feedback text not null default '',
  submission_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_academy_progress_user_course on public.academy_lesson_progress(user_id, course_id);
create index if not exists idx_academy_submissions_status on public.academy_project_submissions(status, submitted_at desc);

-- =====================================================================
-- 4. CERTIFICATES, GOOGLE DRIVE CONNECTIONS & AUDIT LOGS
-- =====================================================================
create sequence if not exists public.academy_cert_seq start 1;

create table if not exists public.academy_certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.academy_courses(id) on delete cascade,
  submission_id uuid not null references public.academy_project_submissions(id) on delete cascade,
  certificate_number text not null unique,
  verification_token text not null unique,
  student_name text not null,
  course_title text not null,
  drive_file_id text not null default '',
  status text not null default 'active' check (status in ('active', 'revoked')),
  revoked_reason text not null default '',
  revoked_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  issued_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create table if not exists public.academy_drive_connections (
  id uuid primary key default gen_random_uuid(),
  connected_email text not null default '',
  root_folder_id text not null default '',
  courses_folder_id text not null default '',
  projects_folder_id text not null default '',
  certificates_folder_id text not null default '',
  refresh_token_encrypted text not null default '',
  token_scope text not null default '',
  status text not null default 'disconnected' check (status in ('connected', 'disconnected', 'error')),
  connected_by uuid references auth.users(id) on delete set null,
  connected_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.academy_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_academy_cert_token on public.academy_certificates(verification_token);
create index if not exists idx_academy_audit_created on public.academy_audit_logs(created_at desc);

-- Public verification RPC returning strictly non-PII certificate fields
create or replace function public.verify_certificate_public(p_token text)
returns table (
  certificate_number text,
  student_name text,
  course_title text,
  issued_at timestamptz,
  issuing_organization text,
  status text,
  revoked_at timestamptz
)
language sql
security definer
set search_path = public
stable
as $$
  select
    c.certificate_number,
    c.student_name,
    c.course_title,
    c.issued_at,
    'Fluxora Academy'::text as issuing_organization,
    c.status,
    c.revoked_at
  from public.academy_certificates c
  where c.verification_token = p_token
     or c.certificate_number = p_token
  limit 1;
$$;

grant execute on function public.verify_certificate_public(text) to anon, authenticated;

-- Certificate number generator (FX-YYYY-000001)
create or replace function public.next_certificate_number()
returns text
language sql
security definer
set search_path = public
as $$
  select 'FX-' || extract(year from now())::int::text || '-' || lpad(nextval('public.academy_cert_seq')::text, 6, '0');
$$;

-- =====================================================================
-- 5. ROW LEVEL SECURITY (STRICT AUTHORIZATION ON EVERY ACADEMY TABLE)
-- =====================================================================
alter table public.academy_courses enable row level security;
alter table public.academy_modules enable row level security;
alter table public.academy_lessons enable row level security;
alter table public.academy_lesson_resources enable row level security;
alter table public.academy_orders enable row level security;
alter table public.academy_enrollments enable row level security;
alter table public.academy_payment_events enable row level security;
alter table public.academy_refunds enable row level security;
alter table public.academy_lesson_progress enable row level security;
alter table public.academy_project_submissions enable row level security;
alter table public.academy_submission_reviews enable row level security;
alter table public.academy_certificates enable row level security;
alter table public.academy_drive_connections enable row level security;
alter table public.academy_audit_logs enable row level security;

-- Courses: anyone can browse published courses; admins manage all
drop policy if exists "Public reads published academy courses" on public.academy_courses;
create policy "Public reads published academy courses"
  on public.academy_courses for select
  using (status = 'published' or public.is_academy_admin());

drop policy if exists "Admins manage academy courses" on public.academy_courses;
create policy "Admins manage academy courses"
  on public.academy_courses for all
  using (public.is_academy_admin())
  with check (public.is_academy_admin());

-- Modules: readable for published courses (syllabus); admins manage all
drop policy if exists "Public reads modules of published courses" on public.academy_modules;
create policy "Public reads modules of published courses"
  on public.academy_modules for select
  using (
    public.is_academy_admin()
    or exists (select 1 from public.academy_courses c where c.id = course_id and c.status = 'published')
  );

drop policy if exists "Admins manage academy modules" on public.academy_modules;
create policy "Admins manage academy modules"
  on public.academy_modules for all
  using (public.is_academy_admin())
  with check (public.is_academy_admin());

-- Lessons metadata: public can see syllabus titles of published courses, admins manage all.
-- Note: private Drive playback is enforced server-side (/api/academy/video/:lessonId checks active enrollment).
drop policy if exists "Public reads syllabus of published courses" on public.academy_lessons;
create policy "Public reads syllabus of published courses"
  on public.academy_lessons for select
  using (
    public.is_academy_admin()
    or exists (select 1 from public.academy_courses c where c.id = course_id and c.status = 'published')
  );

drop policy if exists "Admins manage academy lessons" on public.academy_lessons;
create policy "Admins manage academy lessons"
  on public.academy_lessons for all
  using (public.is_academy_admin())
  with check (public.is_academy_admin());

-- Lesson Resources: ONLY active enrolled students or admins can read metadata; downloads use signed API
drop policy if exists "Enrolled students read lesson resources" on public.academy_lesson_resources;
create policy "Enrolled students read lesson resources"
  on public.academy_lesson_resources for select
  using (public.is_academy_admin() or public.has_active_enrollment(course_id));

drop policy if exists "Admins manage academy resources" on public.academy_lesson_resources;
create policy "Admins manage academy resources"
  on public.academy_lesson_resources for all
  using (public.is_academy_admin())
  with check (public.is_academy_admin());

-- Orders: students view own orders ONLY; NEVER insert/update/delete from client
drop policy if exists "Users view own academy orders" on public.academy_orders;
create policy "Users view own academy orders"
  on public.academy_orders for select
  using (auth.uid() = user_id or public.is_academy_admin());

-- Enrollments: students view own enrollments; ONLY backend / admins manage
drop policy if exists "Users view own enrollments" on public.academy_enrollments;
create policy "Users view own enrollments"
  on public.academy_enrollments for select
  using (auth.uid() = user_id or public.is_academy_admin());

drop policy if exists "Admins manage enrollments" on public.academy_enrollments;
create policy "Admins manage enrollments"
  on public.academy_enrollments for all
  using (public.is_academy_admin())
  with check (public.is_academy_admin());

-- Payment events & Refunds: admin-only read; server writes via service_role
drop policy if exists "Admins view payment events" on public.academy_payment_events;
create policy "Admins view payment events"
  on public.academy_payment_events for select
  using (public.is_academy_admin());

drop policy if exists "Admins view refunds" on public.academy_refunds;
create policy "Admins view refunds"
  on public.academy_refunds for select
  using (public.is_academy_admin());

-- Lesson Progress: enrolled students manage own progress rows ONLY
drop policy if exists "Enrolled students read own progress" on public.academy_lesson_progress;
create policy "Enrolled students read own progress"
  on public.academy_lesson_progress for select
  using (auth.uid() = user_id or public.is_academy_admin());

drop policy if exists "Enrolled students upsert own progress" on public.academy_lesson_progress;
create policy "Enrolled students upsert own progress"
  on public.academy_lesson_progress for insert
  with check (auth.uid() = user_id and public.has_active_enrollment(course_id));

drop policy if exists "Enrolled students update own progress" on public.academy_lesson_progress;
create policy "Enrolled students update own progress"
  on public.academy_lesson_progress for update
  using (auth.uid() = user_id and public.has_active_enrollment(course_id))
  with check (auth.uid() = user_id and public.has_active_enrollment(course_id));

-- Project Submissions: students read own submissions (mutations go through validated backend API checking compulsory lesson completion)
drop policy if exists "Students read own project submissions" on public.academy_project_submissions;
create policy "Students read own project submissions"
  on public.academy_project_submissions for select
  using (auth.uid() = user_id or public.is_academy_admin());

drop policy if exists "Admins manage project submissions" on public.academy_project_submissions;
create policy "Admins manage project submissions"
  on public.academy_project_submissions for all
  using (public.is_academy_admin())
  with check (public.is_academy_admin());

-- Submission Reviews: students read reviews of own submissions; admins manage all
drop policy if exists "Students read own submission reviews" on public.academy_submission_reviews;
create policy "Students read own submission reviews"
  on public.academy_submission_reviews for select
  using (
    public.is_academy_admin()
    or exists (
      select 1 from public.academy_project_submissions s
      where s.id = submission_id and s.user_id = auth.uid()
    )
  );

drop policy if exists "Admins manage submission reviews" on public.academy_submission_reviews;
create policy "Admins manage submission reviews"
  on public.academy_submission_reviews for all
  using (public.is_academy_admin())
  with check (public.is_academy_admin());

-- Certificates: students read own certificates; admins manage all
drop policy if exists "Students read own certificates" on public.academy_certificates;
create policy "Students read own certificates"
  on public.academy_certificates for select
  using (auth.uid() = user_id or public.is_academy_admin());

drop policy if exists "Admins manage certificates" on public.academy_certificates;
create policy "Admins manage certificates"
  on public.academy_certificates for all
  using (public.is_academy_admin())
  with check (public.is_academy_admin());

-- Drive Connections & Audit Logs: strictly server service_role (no direct client access to refresh tokens)
drop policy if exists "Deny direct client read on drive connections" on public.academy_drive_connections;
create policy "Deny direct client read on drive connections"
  on public.academy_drive_connections for select
  using (false);

drop policy if exists "Admins read audit logs" on public.academy_audit_logs;
create policy "Admins read audit logs"
  on public.academy_audit_logs for select
  using (public.is_academy_admin());
