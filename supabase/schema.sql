-- =====================================================================
-- RK Billing: Supabase schema (raw material, grinding, bottling, billing)
-- Run once in: Supabase dashboard > SQL Editor > New query > Run.
-- Safe to run in the same project as the earlier Flutter app: it only
-- shares the `profiles` table and uses new table names for everything else.
-- =====================================================================
create extension if not exists "pgcrypto";

-- ---------- Users -----------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role text not null default 'staff' check (role in ('admin','staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active);
$$;

create or replace function public.is_active()
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active);
$$;

-- The first person to sign up becomes the admin. Everyone after that is a
-- staff member who must be approved by the admin before they can see data.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare first_user boolean := not exists (select 1 from public.profiles);
begin
  insert into public.profiles (id, full_name, email, role, active)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)),
          new.email,
          case when first_user then 'admin' else 'staff' end,
          first_user);
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Production tables ----------------------------------------
create table if not exists public.intakes (
  id uuid primary key default gen_random_uuid(),
  date date not null default current_date,
  material text not null check (material in ('groundnut','sesame','coconut','sunflower')),
  qty numeric(12,3) not null check (qty > 0),
  rate numeric(12,2) not null default 0 check (rate >= 0),
  supplier text not null default '',
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.grindings (
  id uuid primary key default gen_random_uuid(),
  date date not null default current_date,
  material text not null check (material in ('groundnut','sesame','coconut','sunflower')),
  raw numeric(12,3) not null check (raw > 0),
  oil numeric(12,3) not null default 0 check (oil >= 0),
  cake numeric(12,3) not null default 0 check (cake >= 0),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.bottlings (
  id uuid primary key default gen_random_uuid(),
  date date not null default current_date,
  oil text not null check (oil in ('groundnut','sesame','coconut','sunflower')),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.bottling_lines (
  id uuid primary key default gen_random_uuid(),
  bottling_id uuid not null references public.bottlings(id) on delete cascade,
  size numeric(4,1) not null check (size in (0.5,1,2,3,5,15)),
  bottles integer not null check (bottles > 0),
  unique (bottling_id, size)
);

-- ---------- Billing tables -------------------------------------------
create sequence if not exists public.bill_no_seq start 1001;

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  bill_no bigint not null unique default nextval('public.bill_no_seq'),
  bill_date timestamptz not null default now(),
  customer_name text not null default 'Walk-in customer',
  customer_phone text not null default '',
  gst_rate numeric(5,2) not null default 0,
  discount numeric(12,2) not null default 0,
  subtotal numeric(12,2) not null default 0,
  gst numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  method text not null default 'Cash' check (method in ('Cash','UPI','Card','Credit')),
  status text not null default 'paid' check (status in ('paid','pending','cancelled')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists bills_date_idx on public.bills (bill_date desc);

create table if not exists public.bill_items (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  line_no integer not null default 0,
  kind text not null check (kind in ('bottle','cake')),
  oil text not null check (oil in ('groundnut','sesame','coconut','sunflower')),
  size numeric(4,1) check (size in (0.5,1,2,3,5,15)),
  name text not null,
  unit text not null,
  qty numeric(12,3) not null check (qty > 0),
  rate numeric(12,2) not null check (rate >= 0),
  check ((kind = 'bottle' and size is not null and qty = trunc(qty)) or (kind = 'cake' and size is null))
);
create index if not exists bill_items_bill_idx on public.bill_items (bill_id);

-- One row of settings shared by everyone (business details, GST, prices).
create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  business jsonb,
  gst_rate numeric(5,2) not null default 0,
  prices jsonb,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;

-- ---------- Stock guard -----------------------------------------------
-- Runs after every change to the tables above. If any stock would go below
-- zero, the whole change is rolled back. The advisory lock makes two people
-- billing at the same moment safe.
create or replace function public.check_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text; v_size numeric;
begin
  perform pg_advisory_xact_lock(7270001);

  select m into v_name from (values ('groundnut'),('sesame'),('coconut'),('sunflower')) t(m)
   where coalesce((select sum(qty) from intakes where material = m), 0)
       - coalesce((select sum(raw) from grindings where material = m), 0) < -0.0005 limit 1;
  if v_name is not null then raise exception 'Not enough % raw material in stock', v_name; end if;

  select m into v_name from (values ('groundnut'),('sesame'),('coconut'),('sunflower')) t(m)
   where coalesce((select sum(oil) from grindings where material = m), 0)
       - coalesce((select sum(l.bottles * l.size) from bottling_lines l join bottlings b on b.id = l.bottling_id where b.oil = m), 0) < -0.0005 limit 1;
  if v_name is not null then raise exception 'Not enough % oil in the tank', v_name; end if;

  select m into v_name from (values ('groundnut'),('sesame'),('coconut'),('sunflower')) t(m)
   where coalesce((select sum(cake) from grindings where material = m), 0)
       - coalesce((select sum(i.qty) from bill_items i join bills b on b.id = i.bill_id
                    where i.kind = 'cake' and i.oil = m and b.status <> 'cancelled'), 0) < -0.0005 limit 1;
  if v_name is not null then raise exception 'Not enough % cake in stock', v_name; end if;

  select o.m, s.sz into v_name, v_size
    from (values ('groundnut'),('sesame'),('coconut'),('sunflower')) o(m)
    cross join (values (0.5),(1),(2),(3),(5),(15)) s(sz)
   where coalesce((select sum(l.bottles) from bottling_lines l join bottlings b on b.id = l.bottling_id
                    where b.oil = o.m and l.size = s.sz), 0)
       - coalesce((select sum(i.qty) from bill_items i join bills b on b.id = i.bill_id
                    where i.kind = 'bottle' and i.oil = o.m and i.size = s.sz and b.status <> 'cancelled'), 0) < 0
   limit 1;
  if v_name is not null then raise exception 'Not enough % % L bottles in stock', v_name, trim(trailing '.' from trim(trailing '0' from v_size::text)); end if;
  return null;
end; $$;

drop trigger if exists stock_intakes on public.intakes;
create trigger stock_intakes after insert or update or delete on public.intakes for each statement execute function public.check_stock();
drop trigger if exists stock_grindings on public.grindings;
create trigger stock_grindings after insert or update or delete on public.grindings for each statement execute function public.check_stock();
drop trigger if exists stock_lines on public.bottling_lines;
create trigger stock_lines after insert or update or delete on public.bottling_lines for each statement execute function public.check_stock();
drop trigger if exists stock_items on public.bill_items;
create trigger stock_items after insert or update or delete on public.bill_items for each statement execute function public.check_stock();
drop trigger if exists stock_bills on public.bills;
create trigger stock_bills after update or delete on public.bills for each statement execute function public.check_stock();

-- ---------- Functions the app calls ----------------------------------
create or replace function public.create_bottling(p_date date, p_oil text, p_lines jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare v_id uuid;
begin
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Add at least one bottle size';
  end if;
  insert into bottlings (date, oil) values (coalesce(p_date, current_date), p_oil) returning id into v_id;
  insert into bottling_lines (bottling_id, size, bottles)
    select v_id, (e->>'size')::numeric, (e->>'bottles')::int from jsonb_array_elements(p_lines) e;
  return v_id;
end; $$;

create or replace function public.create_bill(
  p_customer_name text, p_customer_phone text, p_discount numeric,
  p_gst_rate numeric, p_method text, p_items jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
declare b public.bills; v_sub numeric; v_disc numeric; v_gst numeric;
begin
  if not is_active() then raise exception 'Your account is not active'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'The bill is empty'; end if;
  if p_method not in ('Cash','UPI','Card','Credit') then raise exception 'Unknown payment method'; end if;

  select coalesce(sum((e->>'qty')::numeric * (e->>'rate')::numeric), 0) into v_sub from jsonb_array_elements(p_items) e;
  v_disc := least(greatest(coalesce(p_discount, 0), 0), v_sub);
  v_gst  := round((v_sub - v_disc) * coalesce(p_gst_rate, 0) / 100, 2);

  insert into bills (customer_name, customer_phone, gst_rate, discount, subtotal, gst, total, method, status, created_by)
  values (coalesce(nullif(trim(p_customer_name), ''), 'Walk-in customer'), coalesce(trim(p_customer_phone), ''),
          coalesce(p_gst_rate, 0), v_disc, v_sub, v_gst, v_sub - v_disc + v_gst, p_method,
          case when p_method = 'Credit' then 'pending' else 'paid' end, auth.uid())
  returning * into b;

  insert into bill_items (bill_id, line_no, kind, oil, size, name, unit, qty, rate)
  select b.id, t.n, t.e->>'kind', t.e->>'oil', nullif(t.e->>'size','')::numeric, t.e->>'name',
         case when t.e->>'kind' = 'bottle' then 'bottle' else 'kg' end,
         (t.e->>'qty')::numeric, (t.e->>'rate')::numeric
    from jsonb_array_elements(p_items) with ordinality as t(e, n);

  return to_jsonb(b) || jsonb_build_object('bill_items',
    (select coalesce(jsonb_agg(to_jsonb(i) order by i.line_no), '[]'::jsonb) from bill_items i where i.bill_id = b.id));
end; $$;

create or replace function public.set_bill_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare b public.bills;
begin
  if not is_active() then raise exception 'Your account is not active'; end if;
  if p_status not in ('paid','cancelled') then raise exception 'Unknown status'; end if;
  select * into b from bills where id = p_id for update;
  if not found then raise exception 'Bill not found'; end if;
  if not (is_admin() or b.created_by = auth.uid()) then raise exception 'You can only change bills you created'; end if;
  if b.status = 'cancelled' then raise exception 'A cancelled bill cannot be changed'; end if;
  if p_status = 'paid' and b.status <> 'pending' then raise exception 'Only pending bills can be marked as paid'; end if;
  update bills set status = p_status where id = p_id;
end; $$;

-- ---------- Row level security ---------------------------------------
alter table public.profiles       enable row level security;
alter table public.intakes        enable row level security;
alter table public.grindings      enable row level security;
alter table public.bottlings      enable row level security;
alter table public.bottling_lines enable row level security;
alter table public.bills          enable row level security;
alter table public.bill_items     enable row level security;
alter table public.app_settings   enable row level security;

drop policy if exists "profiles read" on public.profiles;
drop policy if exists "profiles update" on public.profiles;
create policy "profiles read"   on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles update" on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

do $$
declare t text;
begin
  -- Everyone active can read; only the admin can change production records.
  foreach t in array array['intakes','grindings','bottlings','bottling_lines'] loop
    execute format('drop policy if exists "%1$s read" on public.%1$s', t);
    execute format('drop policy if exists "%1$s write" on public.%1$s', t);
    execute format('create policy "%1$s read" on public.%1$s for select to authenticated using (public.is_active())', t);
    execute format('create policy "%1$s write" on public.%1$s for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Bills can only be created or changed through the functions above.
drop policy if exists "bills read" on public.bills;
drop policy if exists "bill_items read" on public.bill_items;
create policy "bills read"      on public.bills      for select to authenticated using (public.is_active());
create policy "bill_items read" on public.bill_items for select to authenticated using (public.is_active());

drop policy if exists "settings read" on public.app_settings;
drop policy if exists "settings write" on public.app_settings;
create policy "settings read"  on public.app_settings for select to authenticated using (public.is_active());
create policy "settings write" on public.app_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- Permissions ----------------------------------------------
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.intakes, public.grindings, public.bottlings, public.bottling_lines, public.app_settings to authenticated;
grant select on public.bills, public.bill_items to authenticated;
revoke execute on function public.create_bottling(date, text, jsonb) from public, anon;
revoke execute on function public.create_bill(text, text, numeric, numeric, text, jsonb) from public, anon;
revoke execute on function public.set_bill_status(uuid, text) from public, anon;
grant execute on function public.create_bottling(date, text, jsonb) to authenticated;
grant execute on function public.create_bill(text, text, numeric, numeric, text, jsonb) to authenticated;
grant execute on function public.set_bill_status(uuid, text) to authenticated;
