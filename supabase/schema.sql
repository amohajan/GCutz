-- G-Cutz Saloon: run this whole file once in Supabase > SQL Editor.
create extension if not exists btree_gist;

create table chairs (
  id serial primary key,
  name text not null,
  active boolean not null default true
);
insert into chairs (name) select 'Chair ' || n from generate_series(1, 9) n;

create type rental_type as enum ('hourly','half_day','full_day','weekly','monthly');
create type booking_status as enum ('pending','confirmed','cancelled');

create table bookings (
  id uuid primary key default gen_random_uuid(),
  chair_id int not null references chairs(id),
  barber_id uuid not null references auth.users(id),
  rental_type rental_type not null,
  period tstzrange not null,
  price_cents int not null,
  status booking_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  -- CLASH PROTECTION: same chair + overlapping time = rejected by the database itself
  constraint no_overlap exclude using gist (chair_id with =, period with &&) where (status <> 'cancelled')
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, phone text
);
create table admins (user_id uuid primary key references auth.users(id) on delete cascade);

create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, phone)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

-- SECURITY (Row Level Security)
alter table bookings enable row level security;
alter table chairs enable row level security;
alter table profiles enable row level security;
alter table admins enable row level security;
create policy "own bookings" on bookings for select using (barber_id = auth.uid() or is_admin());
create policy "chairs readable" on chairs for select using (true);
create policy "own profile" on profiles for select using (id = auth.uid() or is_admin());
create policy "update own profile" on profiles for update using (id = auth.uid());
-- no insert/update/delete policies on bookings: all changes go through the functions below

-- CREATE BOOKING (prices, hours and Sunday rule enforced on the server)
create or replace function create_booking(
  p_chair int, p_type rental_type, p_start timestamptz, p_hours int default 1
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_end timestamptz; v_price int; v_id uuid;
  v_local timestamp := p_start at time zone 'America/New_York';
  v_open_hour  int := 10;   -- 10 AM
  v_close_hour int := 18;   -- 6 PM
begin
  if auth.uid() is null then raise exception 'Please log in'; end if;
  if p_start < now() then raise exception 'Start time is in the past'; end if;
  if not exists (select 1 from chairs where id = p_chair and active) then raise exception 'Unknown chair'; end if;
  if extract(dow from v_local) = 0 then
    raise exception 'The shop is closed on Sundays. Please pick Monday to Saturday.';
  end if;
  if extract(minute from v_local) <> 0 then raise exception 'Bookings must start on the hour.'; end if;

  if p_type = 'hourly' then
    if p_hours < 1 or p_hours > 3 then raise exception 'Hourly is 1-3 hours. Choose half-day for 4 hours.'; end if;
    v_end := p_start + make_interval(hours => p_hours);  v_price := 1200 * p_hours;
  elsif p_type = 'half_day' then v_end := p_start + interval '4 hours'; v_price := 4000;
  elsif p_type = 'full_day' then v_end := p_start + interval '8 hours'; v_price := 7000;
  elsif p_type = 'weekly'   then v_end := p_start + interval '7 days';  v_price := 22000;
  elsif p_type = 'monthly'  then v_end := p_start + interval '1 month'; v_price := 80000;
  end if;

  if p_type in ('hourly','half_day','full_day') then
    if extract(hour from v_local) < v_open_hour
       or (v_local + (v_end - p_start)) > (v_local::date + make_interval(hours => v_close_hour)) then
      raise exception 'That time is outside opening hours (10 AM to 6 PM).';
    end if;
  end if;

  insert into bookings (chair_id, barber_id, rental_type, period, price_cents)
  values (p_chair, auth.uid(), p_type, tstzrange(p_start, v_end), v_price)
  returning id into v_id;
  return v_id;
exception when exclusion_violation then
  raise exception 'Sorry, that chair was just booked for that time.';
end $$;

-- AVAILABILITY: shows busy times only, never who booked
create or replace function get_busy(p_from timestamptz, p_to timestamptz)
returns table (chair_id int, starts timestamptz, ends timestamptz)
language sql stable security definer set search_path = public as $$
  select chair_id, lower(period), upper(period) from bookings
  where status <> 'cancelled' and period && tstzrange(p_from, p_to);
$$;

-- MY BOOKINGS
create or replace function my_bookings()
returns table (id uuid, chair_id int, rental_type rental_type, starts timestamptz, ends timestamptz, price_cents int, status booking_status)
language sql stable security definer set search_path = public as $$
  select id, chair_id, rental_type, lower(period), upper(period), price_cents, status
  from bookings where barber_id = auth.uid() order by lower(period) desc;
$$;

-- CANCEL (barbers: own future bookings only; admins: any)
create or replace function cancel_booking(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update bookings set status = 'cancelled'
  where id = p_id and status <> 'cancelled'
    and (is_admin() or (barber_id = auth.uid() and lower(period) > now()));
  if not found then raise exception 'This booking can''t be cancelled.'; end if;
end $$;

-- ADMIN: list everything
create or replace function admin_list_bookings()
returns table (id uuid, chair_id int, barber text, phone text, rental_type rental_type, starts timestamptz, ends timestamptz, price_cents int, status booking_status)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  return query
  select b.id, b.chair_id, p.full_name, p.phone, b.rental_type, lower(b.period), upper(b.period), b.price_cents, b.status
  from bookings b left join profiles p on p.id = b.barber_id
  order by lower(b.period) desc;
end $$;

-- ADMIN: block a chair (maintenance)
create or replace function admin_block(p_chair int, p_start timestamptz, p_end timestamptz) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if p_end <= p_start then raise exception 'End must be after start'; end if;
  insert into bookings (chair_id, barber_id, rental_type, period, price_cents)
  values (p_chair, auth.uid(), 'hourly', tstzrange(p_start, p_end), 0) returning id into v_id;
  return v_id;
exception when exclusion_violation then
  raise exception 'That chair already has a booking in that period. Cancel it first.';
end $$;

-- Lock the functions down: logged-in users only (get_busy is open to all so visitors can see availability)
revoke execute on all functions in schema public from public;
grant execute on function get_busy(timestamptz, timestamptz) to anon, authenticated;
grant execute on function is_admin() to authenticated;
grant execute on function create_booking(int, rental_type, timestamptz, int) to authenticated;
grant execute on function my_bookings() to authenticated;
grant execute on function cancel_booking(uuid) to authenticated;
grant execute on function admin_list_bookings() to authenticated;
grant execute on function admin_block(int, timestamptz, timestamptz) to authenticated;

-- AFTER you create your own account on the site, make yourself the owner/admin:
--   insert into admins (user_id) select id from auth.users where email = 'YOUR-EMAIL@example.com';
