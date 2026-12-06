-- Add district columns to monitoring tables for district-level filtering
-- Run this in Supabase SQL Editor

-- Add district column to collection_routes
alter table public.collection_routes 
add column if not exists district text;

-- Add index for district-based filtering
create index if not exists idx_collection_routes_district on public.collection_routes(district);

-- Add district column to collection_vehicles
alter table public.collection_vehicles
add column if not exists district text;

-- Add index for district-based filtering
create index if not exists idx_collection_vehicles_district on public.collection_vehicles(district);

-- Add district column to route_stops
alter table public.route_stops
add column if not exists district text;

-- Add index for district-based filtering
create index if not exists idx_route_stops_district on public.route_stops(district);

-- Add district column to smart_bins
alter table public.smart_bins
add column if not exists district text;

-- Add index for district-based filtering
create index if not exists idx_smart_bins_district on public.smart_bins(district);

-- Add district column to recycling_centers
alter table public.recycling_centers
add column if not exists district text;

-- Add index for district-based filtering
create index if not exists idx_recycling_centers_district on public.recycling_centers(district);

-- Update existing routes with district from municipality's city
update public.collection_routes cr
set district = p.city
from public.profiles p
where cr.municipality_id = p.id
and cr.district is null
and p.city is not null;

-- Update existing vehicles with district from municipality's city
update public.collection_vehicles cv
set district = p.city
from public.profiles p
where cv.municipality_id = p.id
and cv.district is null
and p.city is not null;

-- Update existing route_stops with district from route's municipality city
update public.route_stops rs
set district = p.city
from public.collection_routes cr
join public.profiles p on cr.municipality_id = p.id
where rs.route_id = cr.id
and rs.district is null
and p.city is not null;

-- Update existing smart_bins with district from city (if city matches a known district)
update public.smart_bins sb
set district = sb.location_text
where sb.district is null
and sb.location_text is not null;

-- Update existing recycling_centers with district from address (if address contains district)
update public.recycling_centers rc
set district = rc.address
where rc.district is null
and rc.address is not null;

-- Create a view for easy district-based querying of all monitoring data
create or replace view public.monitoring_by_district as
select 
  'vehicle' as entity_type,
  cv.id as entity_id,
  cv.vehicle_id as entity_code,
  cv.district,
  cv.latitude,
  cv.longitude,
  cv.status,
  cv.vehicle_type,
  cv.current_load_kg,
  cv.capacity_kg,
  cv.fuel_level
from public.collection_vehicles cv
where cv.district is not null

union all

select 
  'route' as entity_type,
  cr.id as entity_id,
  cr.route_id as entity_code,
  cr.district,
  null as latitude,
  null as longitude,
  cr.status,
  cr.zone as route_type,
  cr.completed_stops as progress_current,
  cr.total_stops as progress_total
from public.collection_routes cr
where cr.district is not null

union all

select 
  'stop' as entity_type,
  rs.id as entity_id,
  rs.stop_order::text as entity_code,
  rs.district,
  rs.latitude,
  rs.longitude,
  rs.status,
  rs.stop_type,
  rs.waste_collected_kg as progress_current,
  null as progress_total
from public.route_stops rs
where rs.district is not null

union all

select 
  'bin' as entity_type,
  sb.id as entity_id,
  sb.location_text as entity_code,
  sb.district,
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
where sb.district is not null and sb.latitude is not null and sb.longitude is not null

union all

select 
  'center' as entity_type,
  rc.id as entity_id,
  rc.name as entity_code,
  rc.district,
  rc.latitude,
  rc.longitude,
  'active' as status,
  null as route_type,
  null as progress_current,
  null as progress_total
from public.recycling_centers rc
where rc.district is not null and rc.latitude is not null and rc.longitude is not null;