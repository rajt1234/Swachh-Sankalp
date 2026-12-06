-- ICRO Dashboard - Collection Route Optimization Tables
-- Run this in Supabase SQL Editor

-- Enable UUID extension (if not already enabled)
create extension if not exists "uuid-ossp";
create extension if not exists "postgis";

-- 1. Collection Vehicles
create table public.collection_vehicles (
  id uuid default uuid_generate_v4() primary key,
  vehicle_id text unique not null,
  vehicle_type text not null check (vehicle_type in ('compactor', 'tipper', 'dumper', 'ev')),
  capacity_kg int not null,
  current_load_kg int default 0,
  status text default 'idle' check (status in ('idle', 'on_route', 'loading', 'unloading', 'maintenance', 'offline')),
  assigned_route_id uuid,
  driver_name text,
  driver_phone text,
  latitude double precision,
  longitude double precision,
  last_location_update timestamptz,
  fuel_level int,
  odometer_km int,
  municipality_id uuid references public.profiles(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. Collection Routes
create table public.collection_routes (
  id uuid default uuid_generate_v4() primary key,
  route_id text unique not null,
  name text not null,
  zone text,
  municipality_id uuid references public.profiles(id),
  assigned_vehicle_id uuid references public.collection_vehicles(id),
  status text default 'pending' check (status in ('pending', 'in_progress', 'completed', 'delayed', 'not_assigned')),
  total_stops int default 0,
  completed_stops int default 0,
  total_distance_km numeric(10,2),
  estimated_time_min int,
  actual_time_min int,
  fuel_consumed_l numeric(10,2),
  optimization_score int,
  route_geometry jsonb,
  scheduled_start_time timestamptz,
  actual_start_time timestamptz,
  completed_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. Route Stops (Collection Points)
create table public.route_stops (
  id uuid default uuid_generate_v4() primary key,
  route_id uuid references public.collection_routes(id) on delete cascade,
  stop_order int not null,
  stop_type text check (stop_type in ('bin', 'center', 'depot', 'fuel')),
  bin_id uuid references public.smart_bins(id),
  center_id uuid references public.recycling_centers(id),
  latitude double precision not null,
  longitude double precision not null,
  address text,
  estimated_arrival timestamptz,
  actual_arrival timestamptz,
  status text default 'pending' check (status in ('pending', 'arrived', 'completed', 'skipped', 'missed')),
  waste_collected_kg numeric(10,2),
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 4. Collection Logs (Historical)
create table public.collection_logs (
  id uuid default uuid_generate_v4() primary key,
  route_id uuid references public.collection_routes(id),
  vehicle_id uuid references public.collection_vehicles(id),
  stop_id uuid references public.route_stops(id),
  collected_at timestamptz default now(),
  waste_type text,
  weight_kg numeric(10,2),
  fill_level_at_collection int,
  duration_min int,
  issues text,
  created_at timestamptz default now()
);

-- 5. Vehicle Location History (for tracking)
create table public.vehicle_location_history (
  id uuid default uuid_generate_v4() primary key,
  vehicle_id uuid references public.collection_vehicles(id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null,
  speed_kmh numeric(6,2),
  heading int,
  recorded_at timestamptz default now()
);

-- 6. Route Optimization Logs
create table public.route_optimization_logs (
  id uuid default uuid_generate_v4() primary key,
  route_id uuid references public.collection_routes(id),
  optimization_type text,
  original_distance_km numeric(10,2),
  optimized_distance_km numeric(10,2),
  distance_saved_km numeric(10,2),
  fuel_saved_l numeric(10,2),
  time_saved_min int,
  co2_reduced_kg numeric(10,2),
  algorithm_params jsonb,
  created_at timestamptz default now()
);

-- Indexes for performance
create index idx_collection_vehicles_municipality on public.collection_vehicles(municipality_id);
create index idx_collection_vehicles_status on public.collection_vehicles(status);
create index idx_collection_routes_municipality on public.collection_routes(municipality_id);
create index idx_collection_routes_status on public.collection_routes(status);
create index idx_collection_routes_vehicle on public.collection_routes(assigned_vehicle_id);
create index idx_route_stops_route on public.route_stops(route_id);
create index idx_route_stops_status on public.route_stops(status);
create index idx_collection_logs_route on public.collection_logs(route_id);
create index idx_collection_logs_vehicle on public.collection_logs(vehicle_id);
create index idx_collection_logs_collected_at on public.collection_logs(collected_at);
create index idx_vehicle_location_history_vehicle on public.vehicle_location_history(vehicle_id);
create index idx_vehicle_location_history_recorded on public.vehicle_location_history(recorded_at);
create index idx_route_optimization_logs_route on public.route_optimization_logs(route_id);

-- Enable Row Level Security
alter table public.collection_vehicles enable row level security;
alter table public.collection_routes enable row level security;
alter table public.route_stops enable row level security;
alter table public.collection_logs enable row level security;
alter table public.vehicle_location_history enable row level security;
alter table public.route_optimization_logs enable row level security;

-- RLS Policies - Municipality/Recycler/Admin can view
create policy "Monitor users can view vehicles" on public.collection_vehicles for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('municipality', 'recycler', 'admin'))
);
create policy "Municipality can manage own vehicles" on public.collection_vehicles for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('municipality', 'admin') and municipality_id = auth.uid())
);

create policy "Monitor users can view routes" on public.collection_routes for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('municipality', 'recycler', 'admin'))
);
create policy "Municipality can manage own routes" on public.collection_routes for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('municipality', 'admin') and municipality_id = auth.uid())
);

create policy "Monitor users can view route stops" on public.route_stops for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('municipality', 'recycler', 'admin'))
);
create policy "Municipality can manage route stops" on public.route_stops for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('municipality', 'admin'))
);

create policy "Monitor users can view collection logs" on public.collection_logs for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('municipality', 'recycler', 'admin'))
);

create policy "Monitor users can view vehicle location history" on public.vehicle_location_history for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('municipality', 'recycler', 'admin'))
);

create policy "Monitor users can view optimization logs" on public.route_optimization_logs for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role in ('municipality', 'recycler', 'admin'))
);

-- Seed sample data for demo mode
insert into public.collection_vehicles (vehicle_id, vehicle_type, capacity_kg, current_load_kg, status, driver_name, driver_phone, latitude, longitude, last_location_update, fuel_level, odometer_km, municipality_id) values
  ('SW-VH-001', 'compactor', 12000, 8500, 'on_route', 'Rajesh Kumar', '+91-9876543210', 28.6139, 77.2090, now() - interval '5 minutes', 78, 45230, (select id from public.profiles where role = 'municipality' limit 1)),
  ('SW-VH-002', 'tipper', 8000, 3200, 'on_route', 'Amit Singh', '+91-9876543211', 28.6315, 77.2167, now() - interval '3 minutes', 65, 32150, (select id from public.profiles where role = 'municipality' limit 1)),
  ('SW-VH-003', 'dumper', 10000, 0, 'idle', 'Suresh Yadav', '+91-9876543212', 28.6129, 77.2295, now() - interval '2 hours', 92, 28900, (select id from public.profiles where role = 'municipality' limit 1)),
  ('SW-VH-004', 'ev', 6000, 4100, 'on_route', 'Priya Sharma', '+91-9876543213', 19.0544, 72.8406, now() - interval '1 minute', 88, 15600, (select id from public.profiles where role = 'municipality' limit 1)),
  ('SW-VH-005', 'compactor', 12000, 0, 'maintenance', 'Vikram Patel', '+91-9876543214', 12.9352, 77.6245, now() - interval '1 day', 45, 52300, (select id from public.profiles where role = 'municipality' limit 1));

insert into public.collection_routes (route_id, name, zone, municipality_id, assigned_vehicle_id, status, total_stops, completed_stops, total_distance_km, estimated_time_min, actual_time_min, fuel_consumed_l, optimization_score, scheduled_start_time, actual_start_time) values
  ('RT-001', 'Central Delhi Circuit', 'Central', (select id from public.profiles where role = 'municipality' limit 1), (select id from public.collection_vehicles where vehicle_id = 'SW-VH-001'), 'in_progress', 15, 8, 42.5, 240, 165, 18.2, 87, now() - interval '3 hours', now() - interval '2 hours 45 minutes'),
  ('RT-002', 'North Zone Collection', 'North', (select id from public.profiles where role = 'municipality' limit 1), (select id from public.collection_vehicles where vehicle_id = 'SW-VH-002'), 'in_progress', 12, 5, 35.8, 200, 142, 14.5, 91, now() - interval '2 hours', now() - interval '1 hour 55 minutes'),
  ('RT-003', 'South Delhi Route', 'South', (select id from public.profiles where role = 'municipality' limit 1), (select id from public.collection_vehicles where vehicle_id = 'SW-VH-004'), 'in_progress', 10, 3, 28.3, 180, null, null, 84, now() - interval '1 hour', now() - interval '50 minutes'),
  ('RT-004', 'East Zone Express', 'East', (select id from public.profiles where role = 'municipality' limit 1), null, 'pending', 14, 0, 38.2, 220, null, null, null, now() + interval '1 hour', null),
  ('RT-005', 'West Zone Loop', 'West', (select id from public.profiles where role = 'municipality' limit 1), null, 'not_assigned', 11, 0, 31.7, 190, null, null, null, now() + interval '3 hours', null),
  ('RT-006', 'New Delhi Circuit', 'Central', (select id from public.profiles where role = 'municipality' limit 1), (select id from public.collection_vehicles where vehicle_id = 'SW-VH-003'), 'delayed', 13, 2, 36.9, 210, 185, 16.8, 72, now() - interval '4 hours', now() - interval '3 hours 30 minutes');

-- Seed route stops for RT-001 (Central Delhi Circuit)
with rt001 as (select id from public.collection_routes where route_id = 'RT-001'),
     bins as (select id, latitude, longitude, location_text from public.smart_bins where latitude is not null and longitude is not null limit 10),
     stops_data as (
       select rt001.id as route_id, gs as stop_order, 'bin' as stop_type, b.id as bin_id, b.latitude, b.longitude, b.location_text as address,
              (now() + (gs || ' minutes')::interval) as estimated_arrival,
              case when gs <= 8 then 'completed' else 'pending' end as status
       from rt001, bins b, generate_series(1, 10) as gs
     )
insert into public.route_stops (route_id, stop_order, stop_type, bin_id, latitude, longitude, address, estimated_arrival, status)
select route_id, stop_order, stop_type, bin_id, latitude, longitude, address, estimated_arrival, status
from stops_data;

-- Seed route stops for RT-002
with rt002 as (select id from public.collection_routes where route_id = 'RT-002'),
     bins as (select id, latitude, longitude, location_text from public.smart_bins where latitude is not null and longitude is not null limit 10),
     stops_data as (
       select rt002.id as route_id, gs as stop_order, 'bin' as stop_type, b.id as bin_id, b.latitude, b.longitude, b.location_text as address,
              (now() + (gs || ' minutes')::interval) as estimated_arrival,
              case when gs <= 5 then 'completed' else 'pending' end as status
       from rt002, bins b, generate_series(1, 10) as gs
     )
insert into public.route_stops (route_id, stop_order, stop_type, bin_id, latitude, longitude, address, estimated_arrival, status)
select route_id, stop_order, stop_type, bin_id, latitude, longitude, address, estimated_arrival, status
from stops_data;

-- Seed route stops for RT-003
with rt003 as (select id from public.collection_routes where route_id = 'RT-003'),
     bins as (select id, latitude, longitude, location_text from public.smart_bins where latitude is not null and longitude is not null limit 8),
     stops_data as (
       select rt003.id as route_id, gs as stop_order, 'bin' as stop_type, b.id as bin_id, b.latitude, b.longitude, b.location_text as address,
              (now() + (gs || ' minutes')::interval) as estimated_arrival,
              case when gs <= 3 then 'completed' else 'pending' end as status
       from rt003, bins b, generate_series(1, 8) as gs
     )
insert into public.route_stops (route_id, stop_order, stop_type, bin_id, latitude, longitude, address, estimated_arrival, status)
select route_id, stop_order, stop_type, bin_id, latitude, longitude, address, estimated_arrival, status
from stops_data;

-- Seed collection logs (historical)
insert into public.collection_logs (route_id, vehicle_id, stop_id, collected_at, waste_type, weight_kg, fill_level_at_collection, duration_min)
select cr.id, cv.id, rs.id, now() - (random() * interval '7 days'), 
       (array['organic', 'plastic', 'paper', 'mixed'])[floor(random() * 4 + 1)],
       (random() * 500 + 50)::numeric(10,2),
       floor(random() * 40 + 60),
       floor(random() * 15 + 5)
from public.collection_routes cr
join public.collection_vehicles cv on cv.assigned_route_id = cr.id
join public.route_stops rs on rs.route_id = cr.id
where cr.status in ('completed', 'in_progress') and rs.status = 'completed'
limit 50;

-- Seed optimization logs
insert into public.route_optimization_logs (route_id, optimization_type, original_distance_km, optimized_distance_km, distance_saved_km, fuel_saved_l, time_saved_min, co2_reduced_kg, algorithm_params)
select id, 'vrp', total_distance_km + (random() * 5 + 2)::numeric(10,2), total_distance_km, (random() * 5 + 2)::numeric(10,2), (random() * 2 + 0.5)::numeric(10,2), floor(random() * 20 + 10), (random() * 5 + 1)::numeric(10,2), '{"algorithm": "VRP", "constraints": ["capacity", "time_windows"]}'::jsonb
from public.collection_routes
where status in ('completed', 'in_progress') and total_distance_km is not null
limit 5;