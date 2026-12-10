export interface Profile {
  id: string
  email: string
  full_name?: string
  phone?: string
  avatar_url?: string
  role: 'citizen' | 'admin' | 'municipality' | 'recycler'
  city?: string
  state?: string
  points: number
  user_id: string
  created_at: string
  updated_at: string
}

export interface WasteCategory {
  id: string
  name: string
  name_hi?: string
  color: string
  icon?: string
  description: string
  description_hi?: string
}

export interface Complaint {
  id: string
  user_id: string
  category_id?: string
  description?: string
  image_url?: string
  latitude?: number
  longitude?: number
  location_text?: string
  address?: string
  pin_code?: string
  city?: string
  state?: string
  ai_category?: string
  ai_verified?: boolean
  ai_severity?: 'high' | 'medium' | 'low'
  ai_recommendation?: string
  status: 'pending' | 'viewed' | 'in_progress' | 'resolved' | 'rejected'
  assigned_to?: string
  tracking_id?: string
  created_at: string
  updated_at: string
}

export interface WasteRecord {
  id: string
  user_id: string
  category_id: string
  weight_kg?: number
  collected_at?: string
  created_at: string
}

export interface RecyclingCenter {
  id: string
  name: string
  name_hi?: string
  address: string
  latitude: number
  longitude: number
  accepts: string[]
  phone?: string
  email?: string
  operating_hours?: string
  created_at: string
}

export interface PickupBooking {
  id: string
  user_id: string
  center_id?: string
  waste_type?: string
  preferred_date?: string
  preferred_time?: string
  status: 'scheduled' | 'completed' | 'cancelled'
  notes?: string
  created_at: string
}

export interface EWasteSchedule {
  id: string
  user_id: string
  item_type?: string
  quantity?: number
  preferred_date?: string
  address?: string
  status: 'scheduled' | 'collected' | 'cancelled'
  created_at: string
}

export interface Reward {
  id: string
  user_id: string
  points: number
  reason?: string
  related_id?: string
  created_at: string
}

export interface ChatMessage {
  id: string
  user_id?: string
  message: string
  response?: string
  is_bot: boolean
  created_at: string
}

export interface CityStats {
  id: string
  city: string
  state: string
  complaints_resolved: number
  waste_collected_kg: number
  citizens_active: number
  recycling_rate: number
  updated_at: string
}

export interface SmartBin {
  id: string
  bin_code?: string | null
  location_text?: string | null
  latitude?: number | null
  longitude?: number | null
  fill_level: number
  category?: string | null
  city?: string | null
  state?: string | null
  data_source?: 'dataset' | 'sample' | 'manual' | 'live'
  source_name?: string | null
  source_url?: string | null
  source_record_id?: string | null
  simulation_enabled?: boolean
  battery_level?: number | null
  last_reading_at?: string | null
  last_simulated_at?: string | null
  last_emptied?: string | null
  created_at: string
}

export interface CollectionVehicle {
  id: string
  vehicle_id: string
  vehicle_type: 'compactor' | 'tipper' | 'dumper' | 'ev'
  capacity_kg: number
  current_load_kg: number
  status: 'idle' | 'on_route' | 'loading' | 'unloading' | 'maintenance' | 'offline'
  assigned_route_id?: string
  driver_name?: string
  driver_phone?: string
  latitude?: number
  longitude?: number
  last_location_update?: string
  fuel_level?: number
  odometer_km?: number
  municipality_id?: string
  created_at: string
  updated_at: string
}

export interface CollectionRoute {
  id: string
  route_id: string
  name: string
  zone?: string
  municipality_id?: string
  assigned_vehicle_id?: string
  status: 'pending' | 'in_progress' | 'completed' | 'delayed' | 'not_assigned'
  total_stops: number
  completed_stops: number
  total_distance_km?: number
  estimated_time_min?: number
  actual_time_min?: number
  fuel_consumed_l?: number
  optimization_score?: number
  route_geometry?: GeoJSON.LineString
  scheduled_start_time?: string
  actual_start_time?: string
  completed_at?: string
  created_at: string
  updated_at: string
}

export interface RouteStop {
  id: string
  route_id: string
  stop_order: number
  stop_type: 'bin' | 'center' | 'depot' | 'fuel'
  bin_id?: string
  center_id?: string
  latitude: number
  longitude: number
  address?: string
  estimated_arrival?: string
  actual_arrival?: string
  status: 'pending' | 'arrived' | 'completed' | 'skipped' | 'missed'
  waste_collected_kg?: number
  notes?: string
  created_at: string
  updated_at: string
}

export interface CollectionLog {
  id: string
  route_id?: string
  vehicle_id?: string
  stop_id?: string
  collected_at: string
  waste_type?: string
  weight_kg?: number
  fill_level_at_collection?: number
  duration_min?: number
  issues?: string
  created_at: string
}

export interface VehicleLocationHistory {
  id: string
  vehicle_id: string
  latitude: number
  longitude: number
  speed_kmh?: number
  heading?: number
  recorded_at: string
}

export interface RouteOptimizationLog {
  id: string
  route_id?: string
  optimization_type?: string
  original_distance_km?: number
  optimized_distance_km?: number
  distance_saved_km?: number
  fuel_saved_l?: number
  time_saved_min?: number
  co2_reduced_kg?: number
  algorithm_params?: Record<string, unknown>
  created_at: string
}

export interface ChatMessageLocal {
  id: string
  text: string
  isBot: boolean
  timestamp: Date
}
