'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, GeoJSON } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Truck,
  MapPin,
  Flag,
  Home,
  Filter,
  X,
  ChevronDown,
  ChevronUp,
  MapPin as MapPinIcon,
  Trash2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Minus,
  Layers,
  Maximize2,
  Minimize2,
  Route,
} from 'lucide-react'
import type { CollectionVehicle, CollectionRoute, RouteStop, SmartBin } from '@/lib/types'
import { getBoundsForFilter, preloadBoundaries, getDistrictBounds, getDistrictsForState, getDistrictPolygon } from '@/lib/geojson'

interface RouteMapProps {
  vehicles: CollectionVehicle[]
  routes: CollectionRoute[]
  stops: RouteStop[]
  bins: SmartBin[]
  selectedVehicle: CollectionVehicle | null
  onVehicleClick: (vehicle: CollectionVehicle) => void
  mapFilters: { state: string; district: string; zone: string; route: string; vehicleType: string }
  onMapFilterChange: (filters: { state: string; district: string; zone: string; route: string; vehicleType: string }) => void
  t: (key: string) => string
  allRoutes: CollectionRoute[]
  allZones: string[]
  municipalities: Array<{id: string, name: string, state: string}>
}

const vehicleIcons: Record<string, string> = {
  compactor: '🚛',
  tipper: '🚚',
  dumper: '🛻',
  ev: '🔋',
}

const vehicleColors: Record<string, string> = {
  compactor: '#3b82f6',
  tipper: '#10b981',
  dumper: '#f59e0b',
  ev: '#8b5cf6',
}

const statusColors: Record<string, string> = {
  on_route: '#10b981',
  loading: '#f59e0b',
  unloading: '#f59e0b',
  idle: '#6b7280',
  maintenance: '#ef4444',
  offline: '#9ca3af',
}

const routeStatusColors: Record<string, string> = {
  completed: '#10b981',
  in_progress: '#3b82f6',
  delayed: '#f59e0b',
  pending: '#6b7280',
  not_assigned: '#9ca3af',
}

const stopStatusColors: Record<string, string> = {
  completed: '#10b981',
  arrived: '#3b82f6',
  pending: '#f59e0b',
  skipped: '#ef4444',
  missed: '#ef4444',
}

const defaultCenter: [number, number] = [20.5937, 78.9629]
const defaultZoom = 5

const createVehicleIcon = (type: string, status: string, isSelected: boolean) => {
  const color = vehicleColors[type] || '#3b82f6'
  const statusColor = statusColors[status] || '#6b7280'
  const size = isSelected ? 40 : 34
  
  return L.divIcon({
    className: 'custom-vehicle-marker',
    html: `
      <div style="
        width: ${size}px; 
        height: ${size}px; 
        border-radius: 50%; 
        background: ${color}; 
        border: 2px solid white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.25);
        display: flex; 
        align-items: center; 
        justify-content: center;
        font-size: ${isSelected ? '20px' : '17px'};
        position: relative;
      ">
        ${vehicleIcons[type] || '🚛'}
        <div style="
          position: absolute; 
          bottom: -1px; 
          right: -1px; 
          width: 12px; 
          height: 12px; 
          border-radius: 50%; 
          background: ${statusColor}; 
          border: 2px solid white;
        "></div>
        ${isSelected ? '<div style="position:absolute;top:-3px;left:-3px;right:-3px;bottom:-3px;border-radius:50%;border:2px solid ' + color + ';animation:pulse 2s infinite;"></div>' : ''}
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  })
}

const createStopIcon = (stopOrder: number, status: string) => {
  const color = stopStatusColors[status] || '#f59e0b'
  return L.divIcon({
    className: 'custom-stop-marker',
    html: `
      <div style="
        width: 28px; 
        height: 28px; 
        border-radius: 50%; 
        background: ${color}; 
        border: 2px solid white;
        box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        display: flex; 
        align-items: center; 
        justify-content: center;
        color: white;
        font-weight: bold;
        font-size: 11px;
        border: 2px solid white;
      ">
        ${stopOrder}
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}

const createBinIcon = (fillLevel: number) => {
  let color = '#10b981'
  if (fillLevel >= 90) color = '#ef4444'
  else if (fillLevel >= 70) color = '#f59e0b'
  
  return L.divIcon({
    className: 'custom-bin-marker',
    html: `
      <div style="
        width: 24px; 
        height: 24px; 
        border-radius: 50%; 
        background: ${color}; 
        border: 2px solid white;
        box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        display: flex; 
        align-items: center; 
        justify-content: center;
        color: white;
        font-weight: bold;
        font-size: 9px;
      ">
        ${fillLevel}%
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  })
}

export default function RouteMap({
  vehicles,
  routes,
  stops,
  bins,
  selectedVehicle,
  onVehicleClick,
  mapFilters,
  onMapFilterChange,
  t,
  allRoutes,
  allZones,
}: RouteMapProps) {
  const mapRef = useRef<L.Map | null>(null)
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [fitBounds, setFitBounds] = useState(false)
  const [showRouteOverview, setShowRouteOverview] = useState(true)
  const [availableDistricts, setAvailableDistricts] = useState<Array<{name: string, lgd_code: string}>>([])
  const [mapHeight, setMapHeight] = useState(420)

  // Invalidate map size when container dimensions change
  const invalidateMapSize = useCallback(() => {
    if (mapRef.current) {
      mapRef.current.invalidateSize()
    }
  }, [])

  useEffect(() => {
    const updateHeight = () => {
      const isMobile = window.innerWidth < 1024
      setMapHeight(isMobile ? 350 : 480)
    }
    updateHeight()
    window.addEventListener('resize', updateHeight)
    window.addEventListener('resize', invalidateMapSize)
    return () => {
      window.removeEventListener('resize', updateHeight)
      window.removeEventListener('resize', invalidateMapSize)
    }
  }, [invalidateMapSize])

  // Capture map instance and invalidate size when ready
  useEffect(() => {
    if (mapRef.current) {
      invalidateMapSize()
    }
  }, [invalidateMapSize])

  // Invalidate map size when filters toggle (header height changes)
  useEffect(() => {
    const timer = setTimeout(invalidateMapSize, 100)
    return () => clearTimeout(timer)
  }, [showFilters, invalidateMapSize])

  // Invalidate map size when data changes (ensures proper rendering)
  useEffect(() => {
    const timer = setTimeout(invalidateMapSize, 150)
    return () => clearTimeout(timer)
  }, [vehicles.length, routes.length, stops.length, invalidateMapSize])

  // Load available districts for selected state
  useEffect(() => {
    const loadDistricts = async () => {
      if (mapFilters.state === 'all') {
        setAvailableDistricts([])
        return
      }

      try {
        const districts = await getDistrictsForState(mapFilters.state)
        setAvailableDistricts(districts.map(d => ({ name: d.name, lgd_code: d.lgd_code })))
      } catch (error) {
        console.error('Failed to load districts:', error)
        setAvailableDistricts([])
      }
    }

    loadDistricts()
  }, [mapFilters.state])

  useEffect(() => {
    if (fitBounds && mapRef.current && (vehicles.length > 0 || routes.length > 0)) {
      const points: [number, number][] = []
      
      vehicles.forEach(v => {
        if (v.latitude && v.longitude) points.push([v.latitude, v.longitude])
      })
      routes.forEach(r => {
        if (r.route_geometry && r.route_geometry.coordinates) {
          r.route_geometry.coordinates.forEach((coord: number[]) => {
            points.push([coord[1], coord[0]])
          })
        }
      })
      stops.forEach(s => {
        if (s.latitude && s.longitude) points.push([s.latitude, s.longitude])
      })

      if (points.length > 0) {
        const bounds = L.latLngBounds(points)
        mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 })
      }
      setFitBounds(false)
    }
  }, [vehicles, routes, stops, fitBounds])

  // Adjust map bounds when state/district filter changes
  useEffect(() => {
    let cancelled = false;

    const updateMapBounds = async () => {
      if (!mapRef.current || cancelled) return;

      try {
        const bounds = await getBoundsForFilter(mapFilters.state, mapFilters.district);
        if (!bounds || cancelled || !mapRef.current) return;

        const southWest: [number, number] = [bounds[0], bounds[1]];
        const northEast: [number, number] = [bounds[2], bounds[3]];

        mapRef.current.fitBounds([southWest, northEast], { padding: [40, 40] });
      } catch (error) {
        console.error('Failed to fit map bounds:', error);
      }
    };

    updateMapBounds();

    return () => {
      cancelled = true;
    };
  }, [mapFilters.state, mapFilters.district])

  // Preload boundaries data on mount
  useEffect(() => {
    preloadBoundaries();
  }, [])

  // Fetch district boundary when district filter changes
  const [districtBoundary, setDistrictBoundary] = useState<GeoJSON.Feature | null>(null)

  useEffect(() => {
    const fetchDistrictBoundary = async () => {
      if (mapFilters.state === 'all' || mapFilters.district === 'all') {
        setDistrictBoundary(null)
        return
      }

      try {
        const districtPolygon = await getDistrictPolygon(mapFilters.state, mapFilters.district)
        
        if (districtPolygon) {
          setDistrictBoundary(districtPolygon)
        } else {
          console.warn(`District polygon not available for ${mapFilters.district}, ${mapFilters.state}`)
          setDistrictBoundary(null)
        }
      } catch (error) {
        console.error('Failed to load district boundary:', error)
        setDistrictBoundary(null)
      }
    }

    fetchDistrictBoundary()
  }, [mapFilters.state, mapFilters.district])

  const getRoutePolyline = (route: CollectionRoute) => {
    if (!route.route_geometry || !route.route_geometry.coordinates) return null
    const color = routeStatusColors[route.status] || '#6b7280'
    const latLngs: [number, number][] = route.route_geometry.coordinates.map((coord: number[]) => [coord[1], coord[0]] as [number, number])
    return (
      <Polyline
        key={route.id}
        pathOptions={{
          color,
          weight: 3,
          opacity: 0.8,
          dashArray: route.status === 'completed' ? '8, 4' : undefined,
        }}
        positions={latLngs}
      />
    )
  }

  const getRouteStartEndMarkers = (route: CollectionRoute) => {
    if (!route.route_geometry || !route.route_geometry.coordinates || route.route_geometry.coordinates.length < 2) return null
    
    const coords = route.route_geometry.coordinates
    const start = coords[0]
    const end = coords[coords.length - 1]
    const color = routeStatusColors[route.status] || '#6b7280'
    
    return (
      <>
        <Marker position={[start[1], start[0]]}>
          <div className="w-5 h-5 rounded-full border-2 border-white flex items-center justify-center" style={{ backgroundColor: color }}>
            <Flag className="w-2.5 h-2.5 text-white" />
          </div>
          <Popup>
            <div className="p-1.5 min-w-[140px]">
              <h4 className="font-semibold text-navy monitor-text-sm">{route.name}</h4>
              <p className="monitor-text-xs text-gray-600">{t('icro.map.legend.depot')} - Start</p>
            </div>
          </Popup>
        </Marker>
        <Marker position={[end[1], end[0]]}>
          <div className="w-5 h-5 rounded-full border-2 border-white flex items-center justify-center" style={{ backgroundColor: color }}>
            <Flag className="w-2.5 h-2.5 text-white" />
          </div>
          <Popup>
            <div className="p-1.5 min-w-[140px]">
              <h4 className="font-semibold text-navy monitor-text-sm">{route.name}</h4>
              <p className="monitor-text-xs text-gray-600">{t('icro.map.legend.depot')} - End</p>
            </div>
          </Popup>
        </Marker>
      </>
    )
  }

  const routeStops = stops.reduce((acc, stop) => {
    acc[stop.route_id] = (acc[stop.route_id] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const completedStops = stops.filter(s => s.status === 'completed').reduce((acc, stop) => {
    acc[stop.route_id] = (acc[stop.route_id] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const totalStops = routes.reduce((sum, r) => sum + (routeStops[r.id] || 0), 0)
  const totalCompletedStops = routes.reduce((sum, r) => sum + (completedStops[r.id] || 0), 0)
  const totalRemainingStops = totalStops - totalCompletedStops
  const completionRate = totalStops > 0 ? Math.round((totalCompletedStops / totalStops) * 100) : 0
  const assignedVehicles = routes.filter(r => r.assigned_vehicle_id).length
  const coverage = routes.length > 0 ? Math.round((routes.filter(r => r.status === 'completed' || r.status === 'in_progress').length / routes.length) * 100) : 0

  const statusCounts = {
    completed: routes.filter(r => r.status === 'completed').length,
    in_progress: routes.filter(r => r.status === 'in_progress').length,
    delayed: routes.filter(r => r.status === 'delayed').length,
    pending: routes.filter(r => r.status === 'pending').length,
    not_assigned: routes.filter(r => r.status === 'not_assigned').length,
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden flex flex-col relative" style={{ height: `${mapHeight}px` }}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 border-b border-gray-200 flex-shrink-0 monitor-map-header">
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPinIcon className="w-4.5 h-4.5 text-saffron flex-shrink-0" />
          <h3 className="font-bold text-navy monitor-text-lg truncate">{t('icro.map.title')}</h3>
          <span className="px-1.5 py-0.5 bg-saffron/10 text-saffron monitor-text-xs font-medium rounded-full flex-shrink-0 whitespace-nowrap">
            {t('icro.demoMode')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            className="sm:hidden flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 rounded-lg monitor-text-xs font-medium"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{showFilters ? t('icro.map.filters.allZones') : 'Filters'}</span>
            {showFilters ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <div className={`flex flex-wrap items-center gap-1.5 ${showFilters || 'sm:flex' ? '' : 'hidden'} sm:flex min-w-0`}>
              <select
                value={mapFilters.state}
                onChange={(e) => onMapFilterChange({ ...mapFilters, state: e.target.value, district: 'all' })}
                className="px-2 py-1 monitor-text-xs border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-saffron focus:border-saffron min-w-[140px] max-w-[200px] flex-1"
              >
                <option key="state-all" value="all">{t('icro.map.filters.allStates')}</option>
                {['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'].map(state => (
                  <option key={`state-${state}`} value={state}>{state}</option>
                ))}
              </select>

              <select
                value={mapFilters.district}
                onChange={(e) => onMapFilterChange({ ...mapFilters, district: e.target.value })}
                disabled={mapFilters.state === 'all'}
                className={`px-2 py-1 monitor-text-xs border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-saffron focus:border-saffron min-w-[140px] max-w-[200px] flex-1 ${mapFilters.state === 'all' ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <option value="all">{t('icro.map.filters.allDistricts')}</option>
                {availableDistricts.map((district, index) => (
                  <option key={`${index}-${district.lgd_code || index}`} value={district.name}>{district.name}</option>
                ))}
              </select>

            <select
              value={mapFilters.route}
              onChange={(e) => onMapFilterChange({ ...mapFilters, route: e.target.value })}
              className="px-2 py-1 monitor-text-xs border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-saffron focus:border-saffron min-w-[140px] max-w-[200px] flex-1"
            >
              <option value="all">{t('icro.map.filters.allRoutes')}</option>
              {allRoutes.map(route => (
                <option key={route.id} value={route.route_id}>{route.route_id} - {route.name}</option>
              ))}
            </select>

            <select
              value={mapFilters.vehicleType}
              onChange={(e) => onMapFilterChange({ ...mapFilters, vehicleType: e.target.value })}
              className="px-2 py-1 monitor-text-xs border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-saffron focus:border-saffron min-w-[120px] max-w-[160px] flex-1"
            >
              <option value="all">{t('icro.map.filters.allVehicles')}</option>
              <option value="compactor">Compactor</option>
              <option value="tipper">Tipper</option>
              <option value="dumper">Dumper</option>
              <option value="ev">EV</option>
            </select>

            {(mapFilters.state !== 'all' || mapFilters.district !== 'all' || mapFilters.zone !== 'all' || mapFilters.route !== 'all' || mapFilters.vehicleType !== 'all') && (
              <button
                onClick={() => onMapFilterChange({ state: 'all', district: 'all', zone: 'all', route: 'all', vehicleType: 'all' })}
                className="px-2 py-1 monitor-text-xs text-gray-500 hover:text-gray-700 flex-shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 relative monitor-map-wrapper min-h-0" style={{ height: '100%' }}>
        <MapContainer
          ref={mapRef}
          center={defaultCenter}
          zoom={defaultZoom}
          className="h-full w-full"
          scrollWheelZoom={true}
          zoomControl={true}
          attributionControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* District Boundary Layer */}
          {districtBoundary && (
            <GeoJSON
              data={districtBoundary}
              style={() => ({
                color: '#FF9933',
                weight: 3,
                opacity: 0.9,
                fillColor: '#FF9933',
                fillOpacity: 0.15,
                dashArray: '8, 4'
              })}
              onEachFeature={(feature, layer) => {
                layer.bindPopup(`<strong>${feature.properties.name}</strong><br>${feature.properties.state}`)
              }}
            />
          )}

          {routes.map(route => getRoutePolyline(route))}
          {routes.map(route => getRouteStartEndMarkers(route))}

          {stops.map(stop => (
            <Marker key={stop.id} position={[stop.latitude, stop.longitude]}>
              <div className="relative">
                <div className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center shadow-lg" style={{ backgroundColor: stopStatusColors[stop.status] || '#f59e0b' }}>
                  <span className="text-white font-bold monitor-text-xs">{stop.stop_order}</span>
                </div>
                {stop.status === 'arrived' && (
                  <div className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-blue-500 border-2 border-white animate-pulse" />
                )}
              </div>
              <Popup>
                <div className="p-1.5 min-w-[160px]">
                  <h4 className="font-semibold text-navy monitor-text-sm">{t('icro.map.legend.stops')} #{stop.stop_order}</h4>
                  <p className="monitor-text-xs text-gray-600">{stop.address || 'Collection Point'}</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className={`px-1.5 py-0.5 rounded-full monitor-text-xs font-medium ${stop.status === 'completed' ? 'bg-green-100 text-green-800' : stop.status === 'arrived' ? 'bg-blue-100 text-blue-800' : stop.status === 'skipped' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {stop.status}
                    </span>
                  </div>
                  {stop.waste_collected_kg && (
                    <p className="monitor-text-xs text-gray-600 mt-0.5">
                      {t('icro.analytics.wasteCollected')}: {stop.waste_collected_kg} kg
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}

          {bins.map(bin => (
            bin.latitude && bin.longitude && (
              <Marker key={bin.id} position={[bin.latitude, bin.longitude]}>
                <div className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center shadow-lg" style={{ backgroundColor: bin.fill_level >= 90 ? '#ef4444' : bin.fill_level >= 70 ? '#f59e0b' : '#10b981' }}>
                  <Trash2 className="w-3.5 h-3.5 text-white" />
                </div>
                <Popup>
                  <div className="p-1.5 min-w-[160px]">
                    <h4 className="font-semibold text-navy monitor-text-sm">{bin.location_text || 'Smart Bin'}</h4>
                    <p className="monitor-text-xs text-gray-600">Fill Level: {bin.fill_level}%</p>
                    <p className="monitor-text-xs text-gray-600">Category: {bin.category || 'Mixed'}</p>
                    {bin.last_emptied && (
                      <p className="monitor-text-xs text-gray-500 mt-0.5">Last emptied: {new Date(bin.last_emptied).toLocaleDateString()}</p>
                    )}
                  </div>
                </Popup>
              </Marker>
            )
          ))}

          {vehicles.map(vehicle => (
            vehicle.latitude && vehicle.longitude && (
              <Marker
                key={vehicle.id}
                position={[vehicle.latitude, vehicle.longitude]}
                icon={createVehicleIcon(vehicle.vehicle_type, vehicle.status, selectedVehicle?.id === vehicle.id)}
              >
                <Popup>
                  <div className="p-1.5 min-w-[200px]">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-lg" style={{ backgroundColor: vehicleColors[vehicle.vehicle_type] }}>
                        {vehicleIcons[vehicle.vehicle_type] || '🚛'}
                      </div>
                      <div>
                        <h4 className="font-bold text-navy monitor-text-sm">{vehicle.vehicle_id}</h4>
                        <p className="monitor-text-xs text-gray-500 capitalize">{vehicle.vehicle_type}</p>
                      </div>
                    </div>
                    <div className="space-y-0.5 monitor-text-xs">
                      <p><span className="font-medium text-gray-700">{t('icro.map.vehicleInfo.assignedRoute')}:</span> {routes.find(r => r.id === vehicle.assigned_route_id)?.name || 'None'}</p>
                      <p><span className="font-medium text-gray-700">{t('icro.map.vehicleInfo.currentStatus')}:</span> <span className="capitalize">{vehicle.status.replace('_', ' ')}</span></p>
                      <p><span className="font-medium text-gray-700">{t('icro.map.vehicleInfo.nextStop')}:</span> {stops.find(s => s.route_id === vehicle.assigned_route_id && s.status === 'pending')?.address || 'N/A'}</p>
                      <p><span className="font-medium text-gray-700">{t('icro.map.vehicleInfo.eta')}:</span> {stops.find(s => s.route_id === vehicle.assigned_route_id && s.status === 'pending')?.estimated_arrival ? new Date(stops.find(s => s.route_id === vehicle.assigned_route_id && s.status === 'pending')!.estimated_arrival!).toLocaleTimeString() : 'N/A'}</p>
                      <p><span className="font-medium text-gray-700">{t('icro.map.vehicleInfo.progress')}:</span> {vehicle.current_load_kg > 0 ? `${Math.round((vehicle.current_load_kg / vehicle.capacity_kg) * 100)}%` : '0%'}</p>
                    </div>
                  </div>
                </Popup>
              </Marker>
            )
          ))}

          {showRouteOverview && (
            <div className="absolute top-3 left-3 right-3 z-[1100] monitor-map-overview max-w-[280px] sm:max-w-[320px]">
              <div className="bg-white/95 backdrop-blur-sm rounded-lg shadow-xl border border-gray-200 p-3">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-navy monitor-text-sm flex items-center gap-1.5">
                    <Route className="w-3.5 h-3.5 text-saffron" />
                    {t('icro.routeOverview.title')}
                  </h4>
                  <button
                    onClick={() => setShowRouteOverview(false)}
                    className="p-0.5 text-gray-400 hover:text-gray-600"
                    aria-label="Close route overview"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5 mb-2">
                  <div className="p-1.5 bg-green-50 rounded">
                    <p className="monitor-text-xs text-green-700">{t('icro.routeOverview.completed')}</p>
                    <p className="font-bold text-green-600 monitor-text-lg">{statusCounts.completed}</p>
                  </div>
                  <div className="p-1.5 bg-blue-50 rounded">
                    <p className="monitor-text-xs text-blue-700">{t('icro.routeOverview.inProgress')}</p>
                    <p className="font-bold text-blue-600 monitor-text-lg">{statusCounts.in_progress}</p>
                  </div>
                  <div className="p-1.5 bg-yellow-50 rounded">
                    <p className="monitor-text-xs text-yellow-700">{t('icro.routeOverview.delayed')}</p>
                    <p className="font-bold text-yellow-600 monitor-text-lg">{statusCounts.delayed}</p>
                  </div>
                  <div className="p-1.5 bg-gray-50 rounded">
                    <p className="monitor-text-xs text-gray-700">{t('icro.routeOverview.pending')}</p>
                    <p className="font-bold text-gray-600 monitor-text-lg">{statusCounts.pending}</p>
                  </div>
                  <div className="p-1.5 bg-slate-50 rounded">
                    <p className="monitor-text-xs text-slate-700">{t('icro.routeOverview.notAssigned')}</p>
                    <p className="font-bold text-slate-600 monitor-text-lg">{statusCounts.not_assigned}</p>
                  </div>
                </div>
                <div className="border-t border-gray-200 pt-2 space-y-1.5">
                  <div className="flex items-center justify-between monitor-text-xs">
                    <span className="text-gray-600">{t('icro.routeOverview.totalStops')}</span>
                    <span className="font-bold text-navy">{totalStops}</span>
                  </div>
                  <div className="flex items-center justify-between monitor-text-xs">
                    <span className="text-gray-600">{t('icro.routeOverview.completedStops')}</span>
                    <span className="font-bold text-green-600">{totalCompletedStops}</span>
                  </div>
                  <div className="flex items-center justify-between monitor-text-xs">
                    <span className="text-gray-600">{t('icro.routeOverview.remainingStops')}</span>
                    <span className="font-bold text-yellow-600">{totalRemainingStops}</span>
                  </div>
                  <div className="flex items-center justify-between monitor-text-xs">
                    <span className="text-gray-600">{t('icro.routeOverview.completionRate')}</span>
                    <span className="font-bold text-purple-600">{completionRate}%</span>
                  </div>
                  <div className="flex items-center justify-between monitor-text-xs">
                    <span className="text-gray-600">{t('icro.routeOverview.assignedVehicles')}</span>
                    <span className="font-bold text-orange-600">{assignedVehicles}</span>
                  </div>
                  <div className="flex items-center justify-between monitor-text-xs">
                    <span className="text-gray-600">{t('icro.routeOverview.coverage')}</span>
                    <span className="font-bold text-red-600">{coverage}%</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="absolute bottom-4 right-4 z-[1100] monitor-map-legend flex flex-wrap justify-end gap-3 max-w-[calc(100vw-32px)] sm:max-w-[320px] lg:max-w-[400px]">
            <div className="bg-white/95 backdrop-blur-sm rounded-lg shadow-xl border border-gray-200 p-2.5 max-w-full">
              <div className="flex items-center gap-1.5 mb-1.5">
                <h4 className="font-semibold text-navy monitor-text-sm">{t('icro.map.legend.routes')}</h4>
              </div>
              <div className="flex flex-wrap items-center gap-3 monitor-text-xs justify-end">
                {[
                  { label: t('icro.routeOverview.completed'), color: '#10b981' },
                  { label: t('icro.routeOverview.inProgress'), color: '#3b82f6' },
                  { label: t('icro.routeOverview.delayed'), color: '#f59e0b' },
                  { label: t('icro.routeOverview.pending'), color: '#6b7280' },
                  { label: t('icro.routeOverview.notAssigned'), color: '#9ca3af' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-1.5 whitespace-nowrap">
                    <div className="w-6 h-1 rounded" style={{ backgroundColor: item.color }} />
                    <span className="text-gray-700">{item.label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 pt-2 border-t border-gray-200 flex flex-wrap items-center gap-3 monitor-text-xs justify-end">
                <h4 className="font-semibold text-navy mb-0.5">{t('icro.map.legend.vehicles')}</h4>
                <div className="flex flex-wrap items-center gap-3 justify-end">
                  {[
                    { label: 'Compactor', color: '#3b82f6' },
                    { label: 'Tipper', color: '#10b981' },
                    { label: 'Dumper', color: '#f59e0b' },
                    { label: 'EV', color: '#8b5cf6' },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-1.5 whitespace-nowrap">
                      <div className="w-5 h-5 rounded-full border-2 border-white flex items-center justify-center shadow-sm" style={{ backgroundColor: item.color }}>
                        <span className="text-white monitor-text-xs">⬤</span>
                      </div>
                      <span className="text-gray-700">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-gray-200 flex flex-wrap items-center gap-3 monitor-text-xs justify-end">
                <h4 className="font-semibold text-navy mb-0.5">{t('icro.map.legend.stops')}</h4>
                <div className="flex flex-wrap items-center gap-3 justify-end">
                  {[
                    { label: 'Completed', color: '#10b981' },
                    { label: 'Arrived', color: '#3b82f6' },
                    { label: 'Pending', color: '#f59e0b' },
                    { label: 'Skipped/Missed', color: '#ef4444' },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-1.5 whitespace-nowrap">
                      <div className="w-4.5 h-4.5 rounded-full border-2 border-white flex items-center justify-center shadow-sm" style={{ backgroundColor: item.color }}>
                        <span className="text-white monitor-text-xs font-bold">#</span>
                      </div>
                      <span className="text-gray-700">{item.label}</span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 ml-auto">
                  <div className="w-5 h-5 rounded-full border-2 border-white flex items-center justify-center shadow-sm bg-gray-200">
                    <Trash2 className="w-2.5 h-2.5 text-white" />
                  </div>
                  <span className="text-gray-700">{t('icro.map.legend.depot')}</span>
                </div>
              </div>
            </div>
          </div>
        </MapContainer>
      </div>
    </div>
  )
}