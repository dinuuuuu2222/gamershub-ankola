-- GAMERSHUB – ANKOLA : schema, business logic, security. Run once in Supabase SQL Editor.
create extension if not exists pgcrypto;

create or replace function public.to_mins(t time) returns int language sql immutable as
$$ select (extract(hour from t)*60 + extract(minute from t))::int $$;

-- ───────── TABLES ─────────
create table public.ranks (
  id serial primary key, name text not null,
  min_points int not null default 0 check (min_points >= 0),
  color text not null default '#d4af37');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  email text, phone text check (phone is null or phone ~ '^\+?[0-9]{10,13}$'),
  avatar_url text,
  role text not null default 'customer' check (role in ('customer','admin')),
  status text not null default 'active' check (status in ('active','suspended')),
  referral_code text not null unique,
  referred_by uuid references public.profiles(id) on delete set null,
  total_hours numeric not null default 0,
  created_at timestamptz not null default now());
create unique index profiles_phone_key on public.profiles(phone) where phone is not null;

create table public.wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance int not null default 0 check (balance >= 0),
  earned int not null default 0, spent int not null default 0,
  updated_at timestamptz not null default now());

create table public.points_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null check (amount <> 0), type text not null, reason text not null,
  created_by uuid references public.profiles(id) on delete set null, ref text,
  created_at timestamptz not null default now());
create index on public.points_transactions(user_id, created_at desc);

create table public.gaming_sessions (
  id uuid primary key default gen_random_uuid(),
  name text not null, description text,
  durations int[] not null default '{60,120,180}',
  open_time time not null default '10:00', close_time time not null default '22:00',
  slot_minutes int not null default 60 check (slot_minutes >= 15),
  capacity int not null default 1 check (capacity >= 1),
  days int[] not null default '{0,1,2,3,4,5,6}',
  price_per_hour numeric(8,2) not null default 0,
  active boolean not null default true, created_at timestamptz not null default now());

create table public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.gaming_sessions(id) on delete cascade,  -- null = all sessions
  block_date date not null, reason text);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid not null references public.gaming_sessions(id),
  booking_date date not null, start_time time not null,
  duration_minutes int not null check (duration_minutes > 0),
  status text not null default 'pending' check (status in ('pending','confirmed','completed','cancelled')),
  points_earned int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index on public.bookings(session_id, booking_date);
create index on public.bookings(user_id, booking_date desc);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  referred_id uuid not null unique references public.profiles(id) on delete cascade,
  code_used text,
  status text not null default 'pending' check (status in ('pending','rewarded','rejected','flagged')),
  points_awarded int not null default 0, note text,
  created_at timestamptz not null default now(), rewarded_at timestamptz,
  check (referrer_id <> referred_id));

create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  name text not null, description text,
  points_cost int not null check (points_cost > 0),
  stock int check (stock >= 0),            -- null = unlimited
  active boolean not null default true, created_at timestamptz not null default now());

create table public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  reward_id uuid references public.rewards(id) on delete set null,
  reward_name text not null, points_spent int not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text, created_at timestamptz not null default now(), reviewed_at timestamptz);

create table public.settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  user_id uuid references public.profiles(id) on delete cascade,
  action text not null, details jsonb, created_at timestamptz not null default now());
create index on public.activity_logs(created_at desc);

-- ───────── HELPERS ─────────
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from profiles where id = auth.uid() and role='admin' and status='active') $$;

create or replace function public.get_setting(k text) returns jsonb language sql stable security definer set search_path=public as
$$ select coalesce((select value from settings where key = k), '{}'::jsonb) $$;

create or replace function public.rank_for(pts int) returns text language sql stable security definer set search_path=public as
$$ select name from ranks where min_points <= pts order by min_points desc limit 1 $$;

create or replace function public.log_activity(p_user uuid, p_action text, p_details jsonb default '{}') returns void
language sql security definer set search_path=public as
$$ insert into activity_logs(actor_id,user_id,action,details) values (auth.uid(), p_user, p_action, p_details) $$;

-- the ONLY way points ever change (never callable from the browser)
create or replace function public.apply_points(p_user uuid, p_amount int, p_type text, p_reason text, p_by uuid default null, p_ref text default null)
returns void language plpgsql security definer set search_path=public as $$
begin
  if p_amount = 0 then return; end if;
  if (select balance from wallets where user_id = p_user) + p_amount < 0 then raise exception 'Insufficient points balance'; end if;
  if p_type = 'refund' then
    update wallets set balance = balance + p_amount, spent = greatest(spent - p_amount, 0), updated_at = now() where user_id = p_user;
  else
    update wallets set balance = balance + p_amount, earned = earned + greatest(p_amount,0), spent = spent + greatest(-p_amount,0), updated_at = now() where user_id = p_user;
  end if;
  insert into points_transactions(user_id,amount,type,reason,created_by,ref) values (p_user,p_amount,p_type,p_reason,p_by,p_ref);
end $$;

-- audit trail for admin edits of config tables
create or replace function public.audit_change() returns trigger language plpgsql security definer set search_path=public as $$
declare r jsonb := case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  if auth.uid() is not null and not is_admin() then return null; end if;
  insert into activity_logs(actor_id,action,details) values (auth.uid(), tg_table_name||'.'||lower(tg_op), jsonb_build_object('id', coalesce(r->>'id', r->>'key'), 'name', r->>'name'));
  return null;
end $$;
create trigger audit_sessions after insert or update or delete on public.gaming_sessions for each row execute function public.audit_change();
create trigger audit_rewards  after insert or update or delete on public.rewards for each row execute function public.audit_change();
create trigger audit_ranks    after insert or update or delete on public.ranks for each row execute function public.audit_change();
create trigger audit_settings after insert or update or delete on public.settings for each row execute function public.audit_change();
create trigger audit_blocked  after insert or update or delete on public.blocked_dates for each row execute function public.audit_change();

-- ───────── SIGN-UP: profile + wallet + referral link ─────────
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare code text; ref uuid; rc text := upper(trim(coalesce(new.raw_user_meta_data->>'referral_code','')));
begin
  loop
    code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    exit when not exists (select 1 from profiles where referral_code = code);
  end loop;
  if rc <> '' then select id into ref from profiles where referral_code = rc; end if;
  insert into profiles(id, full_name, email, phone, referral_code, referred_by)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''), split_part(new.email,'@',1)),
          new.email, nullif(trim(new.raw_user_meta_data->>'phone'),''), code, ref);   -- role is NEVER read from user metadata
  insert into wallets(user_id) values (new.id);
  if ref is not null then insert into referrals(referrer_id, referred_id, code_used) values (ref, new.id, rc); end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ───────── BOOKING ─────────
create or replace function public.get_availability(p_session uuid, p_date date, p_duration int) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare s gaming_sessions; res jsonb := '[]'; m int; cm int; cnt int;
        now_ist timestamp := now() at time zone 'Asia/Kolkata'; cfg jsonb := get_setting('booking');
begin
  select * into s from gaming_sessions where id = p_session and active;
  if not found then return res; end if;
  if not (extract(dow from p_date)::int = any(s.days)) or p_date < now_ist::date
     or p_date > now_ist::date + coalesce((cfg->>'max_advance_days')::int, 30)
     or exists (select 1 from blocked_dates where block_date = p_date and (session_id is null or session_id = p_session))
  then return res; end if;
  m := to_mins(s.open_time); cm := to_mins(s.close_time);
  while m + p_duration <= cm loop
    if (p_date + make_interval(mins => m)) > now_ist then
      select count(*) into cnt from bookings b where b.session_id = p_session and b.booking_date = p_date
        and b.status in ('pending','confirmed') and to_mins(b.start_time) < m + p_duration and to_mins(b.start_time) + b.duration_minutes > m;
      res := res || jsonb_build_object('start', to_char(time '00:00' + make_interval(mins => m), 'HH24:MI'), 'free', greatest(s.capacity - cnt, 0));
    end if;
    m := m + s.slot_minutes;
  end loop;
  return res;
end $$;

create or replace function public.book_session(p_session uuid, p_date date, p_start time, p_duration int) returns uuid
language plpgsql security definer set search_path=public as $$
declare s gaming_sessions; cfg jsonb := get_setting('booking'); sm int := to_mins(p_start); cnt int; new_id uuid;
        now_ist timestamp := now() at time zone 'Asia/Kolkata';
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if not exists (select 1 from profiles where id = auth.uid() and status = 'active') then raise exception 'Your account is suspended'; end if;
  select * into s from gaming_sessions where id = p_session and active;
  if not found then raise exception 'This session is not available'; end if;
  if not (p_duration = any(s.durations)) then raise exception 'Invalid duration'; end if;
  if not (extract(dow from p_date)::int = any(s.days)) then raise exception 'Closed on this day'; end if;
  if sm < to_mins(s.open_time) or sm + p_duration > to_mins(s.close_time) or (sm - to_mins(s.open_time)) % s.slot_minutes <> 0
    then raise exception 'Invalid time slot'; end if;
  if (p_date + p_start) <= now_ist then raise exception 'That time has already passed'; end if;
  if p_date > now_ist::date + coalesce((cfg->>'max_advance_days')::int, 30) then raise exception 'Too far in advance'; end if;
  if exists (select 1 from blocked_dates where block_date = p_date and (session_id is null or session_id = p_session)) then raise exception 'Bookings are closed on this date'; end if;

  perform pg_advisory_xact_lock(hashtext(p_session::text || p_date::text));      -- serialises competing bookings = no double booking
  select count(*) into cnt from bookings where session_id = p_session and booking_date = p_date and status in ('pending','confirmed')
    and to_mins(start_time) < sm + p_duration and to_mins(start_time) + duration_minutes > sm;
  if cnt >= s.capacity then raise exception 'That slot is fully booked'; end if;
  if exists (select 1 from bookings where user_id = auth.uid() and booking_date = p_date and status in ('pending','confirmed')
    and to_mins(start_time) < sm + p_duration and to_mins(start_time) + duration_minutes > sm)
    then raise exception 'You already have a booking at this time'; end if;

  insert into bookings(user_id, session_id, booking_date, start_time, duration_minutes, status)
  values (auth.uid(), p_session, p_date, p_start, p_duration, case when coalesce((cfg->>'auto_confirm')::boolean,false) then 'confirmed' else 'pending' end)
  returning id into new_id;
  perform log_activity(auth.uid(), 'booking.created', jsonb_build_object('booking', new_id, 'date', p_date));
  return new_id;
end $$;

create or replace function public.cancel_booking(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare b bookings; cfg jsonb := get_setting('booking');
begin
  select * into b from bookings where id = p_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.user_id <> auth.uid() and not is_admin() then raise exception 'Not allowed'; end if;
  if b.status not in ('pending','confirmed') then raise exception 'This booking cannot be cancelled'; end if;
  if b.user_id = auth.uid() and not is_admin()
     and (b.booking_date + b.start_time) < ((now() at time zone 'Asia/Kolkata') + make_interval(hours => coalesce((cfg->>'cancel_hours')::int, 0)))
  then raise exception 'Cancellations need at least % hours notice', coalesce(cfg->>'cancel_hours','0'); end if;
  update bookings set status = 'cancelled', updated_at = now() where id = p_id;
  perform log_activity(b.user_id, 'booking.cancelled', jsonb_build_object('booking', p_id));
end $$;

-- ───────── REFERRALS ─────────
create or replace function public._pay_referral(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
declare r referrals; cfg jsonb := get_setting('referral');
        ra int := coalesce((cfg->>'referrer_points')::int, 0); rb int := coalesce((cfg->>'referred_points')::int, 0);
begin
  select * into r from referrals where id = p_id for update;
  if not found or r.status in ('rewarded','rejected') then return; end if;     -- one reward per referral, ever
  perform apply_points(r.referrer_id, ra, 'referral', 'Referral reward', auth.uid(), r.id::text);
  perform apply_points(r.referred_id, rb, 'referral', 'Welcome referral bonus', auth.uid(), r.id::text);
  update referrals set status = 'rewarded', points_awarded = ra, rewarded_at = now() where id = p_id;
  perform log_activity(r.referrer_id, 'referral.rewarded', jsonb_build_object('referral', p_id));
end $$;

create or replace function public._reward_referral_if_eligible(p_referred uuid) returns void language plpgsql security definer set search_path=public as $$
declare r referrals; cfg jsonb := get_setting('referral');
begin
  select * into r from referrals where referred_id = p_referred and status = 'pending';
  if not found or not coalesce((cfg->>'enabled')::boolean, true) then return; end if;
  if (select count(*) from referrals where referrer_id = r.referrer_id and status = 'rewarded' and rewarded_at > now() - interval '24 hours') >= 5 then
    update referrals set status = 'flagged', note = 'Auto-flagged: 5+ rewards for this referrer in 24h' where id = r.id; return;
  end if;
  perform _pay_referral(r.id);
end $$;

create or replace function public.admin_review_referral(p_id uuid, p_action text) returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if p_action = 'reward' then
    if not exists (select 1 from referrals where id = p_id and status in ('pending','flagged')) then raise exception 'Referral cannot be rewarded'; end if;
    perform _pay_referral(p_id);
  elsif p_action = 'reject' then
    update referrals set status = 'rejected', note = coalesce(note,'') || ' Rejected by admin.' where id = p_id and status in ('pending','flagged');
  elsif p_action = 'flag' then
    update referrals set status = 'flagged', note = 'Flagged by admin' where id = p_id and status = 'pending';
  else raise exception 'Unknown action'; end if;
  perform log_activity(null, 'referral.' || p_action, jsonb_build_object('referral', p_id));
end $$;

-- ───────── ADMIN: bookings, points, users ─────────
create or replace function public.admin_set_booking(p_id uuid, p_status text) returns void language plpgsql security definer set search_path=public as $$
declare b bookings; hrs numeric; pts int;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if p_status not in ('confirmed','cancelled','completed') then raise exception 'Invalid status'; end if;
  select * into b from bookings where id = p_id for update;
  if not found then raise exception 'Booking not found'; end if;
  if b.status in ('completed','cancelled') then raise exception 'Booking is already %', b.status; end if;
  update bookings set status = p_status, updated_at = now() where id = p_id;
  if p_status = 'completed' then
    hrs := b.duration_minutes / 60.0;
    pts := round(hrs * coalesce((get_setting('points')->>'per_hour')::numeric, 0));
    update bookings set points_earned = pts where id = p_id;
    update profiles set total_hours = total_hours + hrs where id = b.user_id;
    perform apply_points(b.user_id, pts, 'booking', 'Completed booking ' || upper(left(p_id::text, 8)), auth.uid(), p_id::text);
    perform _reward_referral_if_eligible(b.user_id);                       -- referral pays out on first completed booking
  end if;
  perform log_activity(b.user_id, 'booking.' || p_status, jsonb_build_object('booking', p_id));
end $$;

create or replace function public.admin_adjust_points(p_user uuid, p_amount int, p_reason text) returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if p_amount = 0 then raise exception 'Amount cannot be zero'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'A reason is required'; end if;
  perform apply_points(p_user, p_amount, case when p_amount > 0 then 'admin_add' else 'admin_deduct' end, trim(p_reason), auth.uid());
  perform log_activity(p_user, 'points.adjusted', jsonb_build_object('amount', p_amount, 'reason', p_reason));
end $$;

create or replace function public.admin_set_user_status(p_user uuid, p_status text) returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if p_status not in ('active','suspended') then raise exception 'Invalid status'; end if;
  if p_user = auth.uid() or exists (select 1 from profiles where id = p_user and role = 'admin') then raise exception 'Admin accounts cannot be changed here'; end if;
  update profiles set status = p_status where id = p_user;
  perform log_activity(p_user, 'account.' || p_status, '{}');
end $$;

-- ───────── REWARDS ─────────
create or replace function public.redeem_reward(p_id uuid) returns uuid language plpgsql security definer set search_path=public as $$
declare rw rewards; rid uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if not exists (select 1 from profiles where id = auth.uid() and status = 'active') then raise exception 'Your account is suspended'; end if;
  if not coalesce((get_setting('rewards')->>'enabled')::boolean, true) then raise exception 'Rewards are currently disabled'; end if;
  select * into rw from rewards where id = p_id and active for update;
  if not found then raise exception 'Reward unavailable'; end if;
  if rw.stock is not null and rw.stock <= 0 then raise exception 'Out of stock'; end if;
  perform 1 from wallets where user_id = auth.uid() for update;
  if (select balance from wallets where user_id = auth.uid()) < rw.points_cost then raise exception 'Not enough points'; end if;
  perform apply_points(auth.uid(), -rw.points_cost, 'redeem', 'Redeemed: ' || rw.name, auth.uid(), p_id::text);
  if rw.stock is not null then update rewards set stock = stock - 1 where id = p_id; end if;
  insert into reward_redemptions(user_id, reward_id, reward_name, points_spent) values (auth.uid(), p_id, rw.name, rw.points_cost) returning id into rid;
  perform log_activity(auth.uid(), 'reward.redeemed', jsonb_build_object('reward', rw.name));
  return rid;
end $$;

create or replace function public.admin_review_redemption(p_id uuid, p_approve boolean, p_note text default null) returns void language plpgsql security definer set search_path=public as $$
declare r reward_redemptions;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  select * into r from reward_redemptions where id = p_id and status = 'pending' for update;
  if not found then raise exception 'Redemption already reviewed'; end if;
  update reward_redemptions set status = case when p_approve then 'approved' else 'rejected' end, admin_note = p_note, reviewed_at = now() where id = p_id;
  if not p_approve then
    perform apply_points(r.user_id, r.points_spent, 'refund', 'Refund: ' || r.reward_name || ' (rejected)', auth.uid(), p_id::text);
    update rewards set stock = stock + 1 where id = r.reward_id and stock is not null;
  end if;
  perform log_activity(r.user_id, case when p_approve then 'reward.approved' else 'reward.rejected' end, jsonb_build_object('reward', r.reward_name));
end $$;

-- ───────── READ HELPERS ─────────
create or replace function public.my_referrals() returns table(name text, status text, points_awarded int, created_at timestamptz)
language sql stable security definer set search_path=public as $$
  select split_part(p.full_name,' ',1), r.status, r.points_awarded, r.created_at
  from referrals r join profiles p on p.id = r.referred_id where r.referrer_id = auth.uid() order by r.created_at desc $$;

create or replace function public.get_leaderboard(p_limit int default 50)
returns table(pos bigint, full_name text, points int, hours numeric, rank_name text, is_me boolean)
language sql stable security definer set search_path=public as $$
  select row_number() over (order by case when coalesce(get_setting('leaderboard')->>'criteria','points') = 'hours' then p.total_hours else w.earned end desc, p.created_at),
         p.full_name, w.earned, p.total_hours, rank_for(w.earned), p.id = auth.uid()
  from profiles p join wallets w on w.user_id = p.id where p.role = 'customer' and p.status = 'active'
  order by 1 limit p_limit $$;

create or replace function public.my_position() returns int language sql stable security definer set search_path=public as $$
  select (1 + count(*))::int from profiles p join wallets w on w.user_id = p.id, profiles me, wallets mw
  where me.id = auth.uid() and mw.user_id = me.id and p.role = 'customer' and p.status = 'active'
    and case when coalesce(get_setting('leaderboard')->>'criteria','points') = 'hours' then p.total_hours > me.total_hours else w.earned > mw.earned end $$;

create or replace function public.admin_stats() returns jsonb language plpgsql stable security definer set search_path=public as $$
declare td date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  return jsonb_build_object(
    'customers', (select count(*) from profiles where role = 'customer'),
    'bookings',  (select count(*) from bookings),
    'today',     (select count(*) from bookings where booking_date = td and status <> 'cancelled'),
    'upcoming',  (select count(*) from bookings where booking_date >= td and status in ('pending','confirmed')),
    'completed', (select count(*) from bookings where status = 'completed'),
    'hours',     (select coalesce(sum(duration_minutes),0) / 60.0 from bookings where status = 'completed'),
    'referrals', (select count(*) from referrals),
    'points_issued', (select coalesce(sum(amount),0) from points_transactions where amount > 0 and type <> 'refund'),
    'redemptions', (select coalesce(jsonb_object_agg(status, c), '{}') from (select status, count(*) c from reward_redemptions group by status) x),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'c', c) order by d), '[]')
              from (select g::date d, (select count(*) from bookings where booking_date = g::date and status <> 'cancelled') c
                    from generate_series(td - 6, td, interval '1 day') g) y),
    'recent', (select coalesce(jsonb_agg(z), '[]') from (select a.action, a.created_at, p.full_name as who
               from activity_logs a left join profiles p on p.id = coalesce(a.user_id, a.actor_id) order by a.created_at desc limit 10) z));
end $$;

-- ───────── LOCK DOWN INTERNAL FUNCTIONS ─────────
revoke all on function public.apply_points(uuid,int,text,text,uuid,text) from public, anon, authenticated;
revoke all on function public.log_activity(uuid,text,jsonb) from public, anon, authenticated;
revoke all on function public._pay_referral(uuid) from public, anon, authenticated;
revoke all on function public._reward_referral_if_eligible(uuid) from public, anon, authenticated;

-- ───────── ROW LEVEL SECURITY ─────────
alter table public.ranks enable row level security;
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.points_transactions enable row level security;
alter table public.gaming_sessions enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.bookings enable row level security;
alter table public.referrals enable row level security;
alter table public.rewards enable row level security;
alter table public.reward_redemptions enable row level security;
alter table public.settings enable row level security;
alter table public.activity_logs enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.ranks, public.gaming_sessions, public.blocked_dates, public.settings, public.rewards to anon, authenticated;
grant select on public.profiles, public.wallets, public.points_transactions, public.bookings, public.referrals, public.reward_redemptions, public.activity_logs to authenticated;
grant insert, update, delete on public.ranks, public.gaming_sessions, public.blocked_dates, public.settings, public.rewards to authenticated;
grant usage, select on sequence public.ranks_id_seq to authenticated;
-- customers may edit ONLY these three columns of their own profile (role, status, hours, referral code are untouchable)
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

create policy profiles_read   on public.profiles for select to authenticated using (id = auth.uid() or is_admin());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy wallets_read    on public.wallets for select to authenticated using (user_id = auth.uid() or is_admin());
create policy ptx_read        on public.points_transactions for select to authenticated using (user_id = auth.uid() or is_admin());
create policy bookings_read   on public.bookings for select to authenticated using (user_id = auth.uid() or is_admin());
create policy referrals_read  on public.referrals for select to authenticated using (referrer_id = auth.uid() or referred_id = auth.uid() or is_admin());
create policy redemptions_read on public.reward_redemptions for select to authenticated using (user_id = auth.uid() or is_admin());
create policy logs_read       on public.activity_logs for select to authenticated using (user_id = auth.uid() or is_admin());
create policy ranks_read      on public.ranks for select using (true);
create policy settings_read   on public.settings for select using (true);
create policy blocked_read    on public.blocked_dates for select using (true);
create policy sessions_read   on public.gaming_sessions for select using (active or is_admin());
create policy rewards_read    on public.rewards for select using (active or is_admin());
create policy ranks_admin     on public.ranks for all to authenticated using (is_admin()) with check (is_admin());
create policy settings_admin  on public.settings for all to authenticated using (is_admin()) with check (is_admin());
create policy blocked_admin   on public.blocked_dates for all to authenticated using (is_admin()) with check (is_admin());
create policy sessions_admin  on public.gaming_sessions for all to authenticated using (is_admin()) with check (is_admin());
create policy rewards_admin   on public.rewards for all to authenticated using (is_admin()) with check (is_admin());
-- no insert/update/delete policies exist for wallets, points, bookings, referrals, redemptions, logs: they change only through the functions above.

-- ───────── AVATAR STORAGE ─────────
insert into storage.buckets(id, name, public) values ('avatars','avatars',true) on conflict do nothing;
create policy avatars_read   on storage.objects for select using (bucket_id = 'avatars');
create policy avatars_insert on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_update on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────── SEED DATA ─────────
insert into public.ranks(name, min_points, color) values
 ('Rookie',0,'#9a9a9a'),('Bronze',100,'#cd7f32'),('Silver',300,'#c0c0c0'),('Gold',700,'#d4af37'),
 ('Platinum',1500,'#7fd1d1'),('Diamond',3000,'#6fb7ff'),('Elite',6000,'#ff5f6d');
insert into public.settings(key, value) values
 ('site',     '{"name":"GAMERSHUB – ANKOLA","tagline":"Book a seat. Play hard. Climb the board.","about":"Ankola''s gaming hub for console, PC and racing sessions.","accent":"#d4af37"}'),
 ('contact',  '{"phone":"","email":"","address":"Ankola, Karnataka","hours":"10 AM – 10 PM, every day","instagram":""}'),
 ('booking',  '{"auto_confirm":false,"cancel_hours":3,"max_advance_days":30}'),
 ('points',   '{"per_hour":10}'),
 ('referral', '{"enabled":true,"referrer_points":50,"referred_points":25}'),
 ('rewards',  '{"enabled":true}'),
 ('leaderboard','{"criteria":"points"}');
insert into public.gaming_sessions(name, description, durations, capacity, price_per_hour) values
 ('PS5 Lounge','Console gaming on big screens with the latest titles.','{60,120,180}',4,150),
 ('Gaming PC Zone','High-refresh PCs with competitive setups.','{60,120,180,240}',6,120),
 ('Racing Rig','Wheel and pedals simulator.','{60,120}',2,200);
insert into public.rewards(name, description, points_cost, stock) values
 ('Free 30 min session','Add 30 minutes to any booking.',100,null),
 ('Snack combo','Chips and a cold drink at the counter.',150,50),
 ('Free 1 hour session','One hour on any station.',300,null);
