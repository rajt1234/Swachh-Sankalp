-- Hybrid Smart Bin Monitoring
-- Extends the existing smart_bins table; does not replace or modify complaint data.

alter table public.smart_bins
  add column if not exists bin_code text,
  add column if not exists city text,
  add column if not exists state text,
  add column if not exists data_source text not null default 'sample'
    check (data_source in ('dataset', 'sample', 'manual', 'live')),
  add column if not exists source_name text,
  add column if not exists source_url text,
  add column if not exists source_record_id text,
  add column if not exists simulation_enabled boolean not null default true,
  add column if not exists battery_level smallint
    check (battery_level is null or battery_level between 0 and 100),
  add column if not exists last_reading_at timestamptz,
  add column if not exists last_simulated_at timestamptz;

update public.smart_bins
set source_name = coalesce(source_name, 'Swachh Sankalp demo seed data'),
    data_source = coalesce(data_source, 'sample'),
    simulation_enabled = coalesce(simulation_enabled, true),
    last_reading_at = coalesce(last_reading_at, created_at)
where source_name is null or last_reading_at is null;

create unique index if not exists smart_bins_bin_code_unique
  on public.smart_bins (bin_code)
  where bin_code is not null;

create table if not exists public.smart_bin_readings (
  id uuid primary key default uuid_generate_v4(),
  bin_id uuid not null references public.smart_bins(id) on delete cascade,
  fill_level integer not null check (fill_level between 0 and 100),
  battery_level smallint check (battery_level is null or battery_level between 0 and 100),
  reading_source text not null check (reading_source in ('dataset', 'simulated', 'live', 'manual')),
  recorded_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists smart_bin_readings_bin_recorded_idx
  on public.smart_bin_readings (bin_id, recorded_at desc);

alter table public.smart_bin_readings enable row level security;

drop policy if exists "Municipal monitors can view smart bin readings"
  on public.smart_bin_readings;
create policy "Municipal monitors can view smart bin readings"
  on public.smart_bin_readings
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
        and profiles.role in ('admin', 'municipality', 'recycler')
    )
  );

-- The simulator is invoked server-side through an authenticated API route.
-- A cooldown prevents multiple open dashboard tabs from advancing the same bins too quickly.
create or replace function public.simulate_smart_bin_readings()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  changed_rows integer := 0;
begin
  if not exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('admin', 'municipality')
  ) then
    raise exception 'Only municipality administrators can run the smart-bin simulator'
      using errcode = '42501';
  end if;

  with eligible as (
    select
      id,
      fill_level,
      floor(random() * 3 + 1)::integer as fill_increment,
      random() as collection_roll,
      floor(random() * 11 + 5)::integer as collection_fill
    from public.smart_bins
    where simulation_enabled = true
      and data_source <> 'live'
      and (
        last_simulated_at is null
        or last_simulated_at < now() - interval '12 seconds'
      )
    for update skip locked
  ),
  updated as (
    update public.smart_bins as bins
    set
      fill_level = case
        when eligible.fill_level >= 97 and eligible.collection_roll < 0.08
          then eligible.collection_fill
        else least(100, eligible.fill_level + eligible.fill_increment)
      end,
      last_emptied = case
        when eligible.fill_level >= 97 and eligible.collection_roll < 0.08
          then now()
        else bins.last_emptied
      end,
      last_reading_at = now(),
      last_simulated_at = now()
    from eligible
    where bins.id = eligible.id
    returning bins.id, bins.fill_level, bins.battery_level, bins.last_reading_at
  ),
  inserted as (
    insert into public.smart_bin_readings (
      bin_id, fill_level, battery_level, reading_source, recorded_at, metadata
    )
    select
      id,
      fill_level,
      battery_level,
      'simulated',
      last_reading_at,
      jsonb_build_object('mode', 'hybrid-demo')
    from updated
    returning id
  )
  select count(*) into changed_rows from inserted;

  return changed_rows;
end;
$$;

revoke all on function public.simulate_smart_bin_readings() from public, anon;
grant execute on function public.simulate_smart_bin_readings() to authenticated;

-- Enable Supabase Realtime for reading history when the publication exists.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'smart_bin_readings'
     ) then
    alter publication supabase_realtime add table public.smart_bin_readings;
  end if;
end;
$$;
