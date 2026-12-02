-- =====================================================
-- PAPERCOST - COSTING, PRICING & PRODUCTION SCHEMA
-- =====================================================

-- 1. Extend businesses with default costing parameters
alter table public.businesses
  add column if not exists default_hourly_rate numeric(12,2) not null default 3500 check (default_hourly_rate >= 0),
  add column if not exists default_overhead_cost numeric(12,2) not null default 0 check (default_overhead_cost >= 0),
  add column if not exists default_target_margin numeric(5,2) not null default 40 check (default_target_margin >= 0 and default_target_margin < 100);

grant update on table public.businesses to authenticated;

-- 2. PRODUCT MATERIALS (Recipe / Bill of Materials)
create table if not exists public.product_materials (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  business_material_id uuid not null references public.business_materials(id) on delete cascade,
  quantity_used numeric(12,4) not null check (quantity_used > 0),
  waste_percentage numeric(5,2) not null default 0 check (waste_percentage >= 0 and waste_percentage <= 100),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, business_material_id)
);

-- 3. PRODUCT COST PROFILES (Labor, Overhead, Target Margin & Selling Price)
create table if not exists public.product_cost_profiles (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade unique,
  labor_minutes integer not null default 0 check (labor_minutes >= 0),
  hourly_rate numeric(12,2) not null default 3500 check (hourly_rate >= 0),
  overhead_cost numeric(12,2) not null default 0 check (overhead_cost >= 0),
  packaging_cost numeric(12,2) not null default 0 check (packaging_cost >= 0),
  target_margin_percent numeric(5,2) not null default 40 check (target_margin_percent >= 0 and target_margin_percent < 100),
  selling_price numeric(14,2) check (selling_price >= 0),
  calculated_material_cost numeric(14,2) not null default 0 check (calculated_material_cost >= 0),
  calculated_total_cost numeric(14,2) not null default 0 check (calculated_total_cost >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. PRODUCTION ORDERS (Batches)
create table if not exists public.production_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  status text not null default 'planned'
    check (status in ('planned', 'in_progress', 'completed', 'cancelled')),
  scheduled_date date not null default current_date,
  completed_at timestamptz,
  estimated_total_cost numeric(14,2) not null default 0 check (estimated_total_cost >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =====================================================
-- ROW LEVEL SECURITY & GRANTS
-- =====================================================

alter table public.product_materials enable row level security;
alter table public.product_cost_profiles enable row level security;
alter table public.production_orders enable row level security;

grant select, insert, update, delete on table public.product_materials to authenticated;
grant select, insert, update, delete on table public.product_cost_profiles to authenticated;
grant select, insert, update, delete on table public.production_orders to authenticated;

-- product_materials policies
create policy "Members can view product materials"
on public.product_materials for select
to authenticated
using (public.is_business_member(business_id));

create policy "Editors can insert product materials"
on public.product_materials for insert
to authenticated
with check (
  public.has_business_role(business_id, array['owner', 'admin', 'editor']::text[])
);

create policy "Editors can update product materials"
on public.product_materials for update
to authenticated
using (
  public.has_business_role(business_id, array['owner', 'admin', 'editor']::text[])
)
with check (public.is_business_member(business_id));

create policy "Admins can delete product materials"
on public.product_materials for delete
to authenticated
using (
  public.has_business_role(business_id, array['owner', 'admin', 'editor']::text[])
);

-- product_cost_profiles policies
create policy "Members can view product cost profiles"
on public.product_cost_profiles for select
to authenticated
using (public.is_business_member(business_id));

create policy "Editors can insert product cost profiles"
on public.product_cost_profiles for insert
to authenticated
with check (
  public.has_business_role(business_id, array['owner', 'admin', 'editor']::text[])
);

create policy "Editors can update product cost profiles"
on public.product_cost_profiles for update
to authenticated
using (
  public.has_business_role(business_id, array['owner', 'admin', 'editor']::text[])
)
with check (public.is_business_member(business_id));

create policy "Admins can delete product cost profiles"
on public.product_cost_profiles for delete
to authenticated
using (
  public.has_business_role(business_id, array['owner', 'admin']::text[])
);

-- production_orders policies
create policy "Members can view production orders"
on public.production_orders for select
to authenticated
using (public.is_business_member(business_id));

create policy "Editors can insert production orders"
on public.production_orders for insert
to authenticated
with check (
  public.has_business_role(business_id, array['owner', 'admin', 'editor']::text[])
);

create policy "Editors can update production orders"
on public.production_orders for update
to authenticated
using (
  public.has_business_role(business_id, array['owner', 'admin', 'editor']::text[])
)
with check (public.is_business_member(business_id));

create policy "Admins can delete production orders"
on public.production_orders for delete
to authenticated
using (
  public.has_business_role(business_id, array['owner', 'admin']::text[])
);

-- =====================================================
-- INDEXES
-- =====================================================

create index if not exists idx_product_materials_business
  on public.product_materials(business_id);

create index if not exists idx_product_materials_product
  on public.product_materials(product_id);

create index if not exists idx_product_cost_profiles_business
  on public.product_cost_profiles(business_id);

create index if not exists idx_production_orders_business_date
  on public.production_orders(business_id, scheduled_date desc);
