-- ==========================================================================
-- Fluxora Academy — Coupon Codes & Order Discount Fields
-- ==========================================================================

create table if not exists public.academy_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value integer not null check (discount_value > 0),
  course_id uuid null references public.academy_courses(id) on delete set null,
  max_uses integer null check (max_uses is null or max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz null,
  is_active boolean not null default true,
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_academy_coupons_code_upper
  on public.academy_coupons (upper(code));

alter table public.academy_orders
  add column if not exists coupon_code text not null default '',
  add column if not exists discount_paise integer not null default 0;

alter table public.academy_coupons enable row level security;

drop policy if exists "Admins manage coupons" on public.academy_coupons;
create policy "Admins manage coupons"
  on public.academy_coupons for all
  using (public.is_academy_admin())
  with check (public.is_academy_admin());

create or replace function public.increment_academy_coupon_usage(p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.academy_coupons
  set used_count = used_count + 1,
      updated_at = now()
  where upper(code) = upper(trim(p_code))
    and (max_uses is null or used_count < max_uses);
end;
$$;
