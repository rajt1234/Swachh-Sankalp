-- Add state column to collection_routes for easier state-based filtering
-- Run this in Supabase SQL Editor

-- Add state column to collection_routes
alter table public.collection_routes 
add column if not exists state text;

-- Add index for state-based filtering
create index if not exists idx_collection_routes_state on public.collection_routes(state);

-- Update existing routes with state from their municipality
update public.collection_routes cr
set state = p.state
from public.profiles p
where cr.municipality_id = p.id
and cr.state is null;

-- Add state column to collection_vehicles for easier filtering
alter table public.collection_vehicles
add column if not exists state text;

-- Add index for state-based filtering
create index if not exists idx_collection_vehicles_state on public.collection_vehicles(state);

-- Update existing vehicles with state from their municipality
update public.collection_vehicles cv
set state = p.state
from public.profiles p
where cv.municipality_id = p.id
and cv.state is null;

-- Add state column to route_stops for easier filtering
alter table public.route_stops
add column if not exists state text;

-- Add index for state-based filtering
create index if not exists idx_route_stops_state on public.route_stops(state);

-- Update existing route_stops with state from their route's municipality
update public.route_stops rs
set state = cr.state
from public.collection_routes cr
where rs.route_id = cr.id
and rs.state is null;

-- Add state column to smart_bins for easier filtering
alter table public.smart_bins
add column if not exists state text;

-- Add index for state-based filtering
create index if not exists idx_smart_bins_state on public.smart_bins(state);

-- Add state column to recycling_centers for easier filtering
alter table public.recycling_centers
add column if not exists state text;

-- Add index for state-based filtering
create index if not exists idx_recycling_centers_state on public.recycling_centers(state);

-- Optional: Create a view for easy state-based querying of all monitoring data
create or replace view public.monitoring_by_state as
select 
  'vehicle' as entity_type,
  cv.id as entity_id,
  cv.vehicle_id as entity_code,
  cv.state,
  cv.latitude,
  cv.longitude,
  cv.status,
  cv.vehicle_type,
  cv.current_load_kg,
  cv.capacity_kg,
  cv.fuel_level
from public.collection_vehicles cv
where cv.state is not null

union all

select 
  'route' as entity_type,
  cr.id as entity_id,
  cr.route_id as entity_code,
  cr.state,
  null as latitude,
  null as longitude,
  cr.status,
  cr.zone as route_type,
  cr.completed_stops as progress_current,
  cr.total_stops as progress_total
from public.collection_routes cr
where cr.state is not null

union all

select 
  'stop' as entity_type,
  rs.id as entity_id,
  rs.stop_order::text as entity_code,
  rs.state,
  rs.latitude,
  rs.longitude,
  rs.status,
  rs.stop_type,
  rs.waste_collected_kg as progress_current,
  null as progress_total
from public.route_stops rs
where rs.state is not null

union all

select 
  'bin' as entity_type,
  sb.id as entity_id,
  sb.location_text as entity_code,
  sb.state,
  sb.latitude,
  sb.longitude,
  case 
    when sb.fill_level >= 90 then 'critical'
    when sb.fill_level >= 70 then 'warning'
    else 'normal'
  end as status,
  sb.category,
  sb.fill_level as progress_current,
  100 as progress_total
from public.smart_bins sb
where sb.state is not null and sb.latitude is not null and sb.longitude is not null

union all

select 
  'center' as entity_type,
  rc.id as entity_id,
  rc.name as entity_code,
  rc.state,
  rc.latitude,
  rc.longitude,
  'active' as status,
  null as route_type,
  null as progress_current,
  null as progress_total
from public.recycling_centers rc
where rc.state is not null and rc.latitude is not null and rc.longitude is not null;