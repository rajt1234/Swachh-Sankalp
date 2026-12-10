'use client'

import { useState, useEffect } from 'react'
import { useLanguage } from '@/lib/i18n'
import { createClient } from '@/lib/supabase/client'
import {
  LayoutDashboard,
  Map,
  Truck,
  Route as RouteIcon,
  Package,
  Trash2,
  AlertCircle,
  Users,
  BarChart3,
  Bell,
  Wifi,
  Settings,
  ChevronLeft,
  X,
  Truck as TruckIcon,
  Compass,
  Fuel,
  CheckCircle2,
  Clock,
  TrendingUp,
  Menu,
  Sun,
  Cloud,
  CloudRain,
  Zap,
  Droplet,
  Wind,
  Bell as BellIcon,
  User,
  LogOut,
  ChevronDown,
  Globe,
  Shield,
  Database,
  Server,
  Cpu,
  Wifi as WifiIcon,
  Check,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Loader2,
  Brain,
  Activity,
  Maximize2,
} from 'lucide-react'
import type { CollectionVehicle, CollectionRoute, RouteStop, SmartBin, Profile } from '@/lib/types'
import Sidebar from './Sidebar'
import Header from './Header'
import StatCards from './StatCards'
import RouteMap from './RouteMap'
import VehicleTrackingPanel from './VehicleTrackingPanel'
import RouteComparison from './RouteComparison'
import AnalyticsCharts from './AnalyticsCharts'
import OptimizationImpact from './OptimizationImpact'
import RouteInsights from './RouteInsights'
import SystemStatus from './SystemStatus'
import NextBestAction from './NextBestAction'
import SmartBinMonitoring from './SmartBinMonitoring'

interface ICRODashboardProps {
  userRole: 'municipality' | 'recycler'
}

export default function ICRODashboard({ userRole }: ICRODashboardProps) {
  const { t, locale } = useLanguage()
  const supabase = createClient()

  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [loading, setLoading] = useState(true)
  const [vehicles, setVehicles] = useState<CollectionVehicle[]>([])
  const [routes, setRoutes] = useState<CollectionRoute[]>([])
  const [stops, setStops] = useState<RouteStop[]>([])
  const [bins, setBins] = useState<SmartBin[]>([])
  const [selectedVehicle, setSelectedVehicle] = useState<CollectionVehicle | null>(null)
  const [municipalities, setMunicipalities] = useState<Array<{id: string, name: string, state: string}>>([])
  
  const [mapFilters, setMapFilters] = useState({
    state: 'all',
    district: 'all',
    zone: 'all',
    route: 'all',
    vehicleType: 'all',
  })
  const [activeSection, setActiveSection] = useState<string>('dashboard')
  const [currentTime, setCurrentTime] = useState(new Date())
  const [weather, setWeather] = useState({ condition: 'sunny', temp: 28, humidity: 65, wind: 12 })
  const [notifications, setNotifications] = useState<Array<{id: string, message: string, time: string, read: boolean}>>([
    { id: '1', message: 'Route RT-001 completed 85% ahead of schedule', time: '5 min ago', read: false },
    { id: '2', message: 'Vehicle SW-VH-003 entered maintenance mode', time: '12 min ago', read: false },
    { id: '3', message: 'Bin at Connaught Place reached 95% capacity', time: '25 min ago', read: true },
    { id: '4', message: 'New optimization available for RT-004', time: '1 hour ago', read: true },
  ])

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    async function loadData() {
      setLoading(true)
      try {
        const [
          { data: vehiclesData },
          { data: routesData },
          { data: stopsData },
          { data: binsData },
          { data: municipalitiesData },
        ] = await Promise.all([
          supabase.from('collection_vehicles').select('*').order('vehicle_id'),
          supabase.from('collection_routes').select('*').order('route_id'),
          supabase.from('route_stops').select('*').order('stop_order'),
          supabase.from('smart_bins').select('*'),
          supabase.from('profiles').select('id, full_name, state').eq('role', 'municipality'),
        ])

        if (vehiclesData) setVehicles(vehiclesData as CollectionVehicle[])
        if (routesData) setRoutes(routesData as CollectionRoute[])
        if (stopsData) setStops(stopsData as RouteStop[])
        if (binsData) setBins(binsData as SmartBin[])
        if (municipalitiesData) {
          setMunicipalities(municipalitiesData.map(m => ({ 
            id: m.id, 
            name: m.full_name || 'Unknown Municipality', 
            state: m.state || 'Unknown' 
          })))
        }
      } catch (error) {
        console.error('Error loading ICRO data:', error)
      } finally {
        setLoading(false)
      }
    }

    loadData()

    const channel = supabase
      .channel('icro-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collection_vehicles' }, async () => {
        const { data } = await supabase.from('collection_vehicles').select('*').order('vehicle_id')
        if (data) setVehicles(data as CollectionVehicle[])
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collection_routes' }, async () => {
        const { data } = await supabase.from('collection_routes').select('*').order('route_id')
        if (data) setRoutes(data as CollectionRoute[])
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'route_stops' }, async () => {
        const { data } = await supabase.from('route_stops').select('*').order('stop_order')
        if (data) setStops(data as RouteStop[])
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'smart_bins' }, async () => {
        const { data } = await supabase.from('smart_bins').select('*')
        if (data) setBins(data as SmartBin[])
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase])

  const handleVehicleClick = (vehicle: CollectionVehicle) => {
    setSelectedVehicle(vehicle)
  }
  
  const handleMapFilterChange = (filter: typeof mapFilters) => {
    // Reset district when state changes
    if (filter.state !== undefined && filter.state !== mapFilters.state) {
      setMapFilters(prev => ({ ...prev, ...filter, district: 'all' }))
    } else {
      setMapFilters(filter)
    }
  }

  const getFilteredVehicles = () => {
    let result = vehicles
    if (mapFilters.state !== 'all') {
      // Filter vehicles by state through municipality
      const municipalityIds = municipalities.filter(m => m.state === mapFilters.state).map(m => m.id)
      const routeIds = routes.filter(r => r.municipality_id && municipalityIds.includes(r.municipality_id)).map(r => r.id)
      
      // Further filter by district if selected (placeholder for district-level filtering)
      if (mapFilters.district !== 'all') {
        // District filtering would be applied here when district column is available in routes
        // For now, the state-level filtering applies
      }
      
      result = result.filter(v => v.assigned_route_id && routeIds.includes(v.assigned_route_id))
    } else if (mapFilters.zone !== 'all') {
      const routeIds = routes.filter(r => r.zone === mapFilters.zone).map(r => r.id)
      result = result.filter(v => v.assigned_route_id && routeIds.includes(v.assigned_route_id))
    }
    if (mapFilters.route !== 'all') {
      const route = routes.find(r => r.route_id === mapFilters.route)
      if (route) result = result.filter(v => v.assigned_route_id === route.id)
    }
    if (mapFilters.vehicleType !== 'all') {
      result = result.filter(v => v.vehicle_type === mapFilters.vehicleType)
    }
    return result
  }

  const getFilteredRoutes = () => {
    let result = routes
    if (mapFilters.state !== 'all') {
      const municipalityIds = municipalities.filter(m => m.state === mapFilters.state).map(m => m.id)
      result = result.filter(r => r.municipality_id && municipalityIds.includes(r.municipality_id))
    } else if (mapFilters.zone !== 'all') {
      result = result.filter(r => r.zone === mapFilters.zone)
    }
    if (mapFilters.route !== 'all') {
      result = result.filter(r => r.route_id === mapFilters.route)
    }
    return result
  }

  const getFilteredStops = () => {
    const routeIds = getFilteredRoutes().map(r => r.id)
    return stops.filter(s => routeIds.includes(s.route_id))
  }

  if (loading) {
    return (
      <div className="flex min-h-screen bg-gray-50">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="w-12 h-12 animate-spin text-saffron mx-auto mb-4" />
            <p className="text-navy font-medium text-lg">Loading Dashboard</p>
            <p className="text-sm text-gray-500 mt-1">Initializing route optimization systems</p>
          </div>
        </div>
      </div>
    )
  }

  const filteredVehicles = getFilteredVehicles()
  const filteredRoutes = getFilteredRoutes()
  const filteredStops = getFilteredStops()
  const activeVehicles = filteredVehicles.filter(v => v.status === 'on_route' || v.status === 'loading' || v.status === 'unloading')
  const binsOverFull = bins.filter(b => b.fill_level >= 90).length
  const totalDistanceSaved = routes.reduce((sum, r) => sum + Number(r.total_distance_km || 0), 0) * 0.15 // 15% estimated savings
  const totalFuelSaved = routes.reduce((sum, r) => sum + Number(r.fuel_consumed_l || 0), 0) * 0.12 // 12% estimated savings

  const stats = {
    totalBins: bins.length,
    binsOverFull,
    totalVehicles: vehicles.length,
    routesOptimized: routes.filter(r => r.optimization_score && r.optimization_score > 80).length,
    distanceSaved: Math.round(totalDistanceSaved * 10) / 10,
    fuelSaved: Math.round(totalFuelSaved * 10) / 10,
    collectionsCompleted: stops.filter(s => s.status === 'completed').length,
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        userRole={userRole}
        t={t}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 lg:ml-0">
        {/* Header - Fixed at top */}
        <Header
          t={t}
          locale={locale}
          currentTime={currentTime}
          weather={weather}
          notifications={notifications}
          onNotificationRead={(id) => setNotifications(n => n.map(notif => notif.id === id ? { ...notif, read: true } : notif))}
          onMenuClick={() => setSidebarOpen(true)}
          sidebarOpen={sidebarOpen}
          userRole={userRole}
        />

        {/* Dashboard Content */}
        <main className="flex-1 pt-2 sm:pt-3 lg:pt-4 px-3 sm:px-4 lg:px-6 pb-6 min-w-0 monitor-scrollbar">
          {activeSection === 'bins' ? (
            <SmartBinMonitoring userRole={userRole} />
          ) : (
            <>
          {/* Demo Mode Banner */}
          <div className="mb-3 flex items-start justify-between gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg min-w-0">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4.5 h-4.5 text-amber-600 flex-shrink-0" />
              <div className="min-w-0">
                <p className="font-medium text-amber-800 monitor-text-sm truncate">{t('icro.demoMode')}</p>
                <p className="monitor-text-xs text-amber-700 truncate">
                  {locale === 'hi' 
                    ? 'यह डैशबोर्ड नमूना डेटा के साथ डेमो मोड में चल रहा है। वास्तविक वाहन ट्रैकिंग और अनुकूलन डेटा IoT सेंसर एकीकरण के बाद उपलब्ध होगा।'
                    : 'This dashboard is running in demo mode with sample data. Real vehicle tracking and optimization data will be available after IoT sensor integration.'
                  }
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 bg-amber-100 text-amber-700 monitor-text-xs font-medium rounded-full flex-shrink-0 whitespace-nowrap">
              {t('icro.demoMode')}
            </span>
          </div>

          {/* Statistics Cards */}
          <StatCards stats={stats} t={t} />

          {/* Main Map & Vehicle Tracking Section - Full Width Map + Two Panels Below */}
          <section className="mb-6 min-w-0" aria-label="Live Map and Vehicle Tracking">
            {/* Full Width Live Map */}
            <div className="mb-4 min-w-0">
              <RouteMap
                vehicles={filteredVehicles}
                routes={filteredRoutes}
                stops={filteredStops}
                bins={bins}
                selectedVehicle={selectedVehicle}
                onVehicleClick={handleVehicleClick}
                mapFilters={mapFilters}
                onMapFilterChange={handleMapFilterChange}
                t={t}
                allRoutes={routes}
                allZones={Array.from(new Set(routes.map(r => r.zone).filter(Boolean))) as string[]}
                municipalities={municipalities}
              />
            </div>

            {/* Below Map: Live Vehicle Tracking (Left) + Route Comparison (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
              {/* Left Panel - Live Vehicle Tracking */}
              <div className="min-w-0">
                <VehicleTrackingPanel
                  vehicles={activeVehicles}
                  selectedVehicle={selectedVehicle}
                  onVehicleClick={handleVehicleClick}
                  t={t}
                  routes={routes}
                />
              </div>

              {/* Right Panel - Route Comparison */}
              <div className="min-w-0">
                <RouteComparison routes={filteredRoutes} t={t} />
              </div>
            </div>
          </section>

          {/* Analytics Section - Two Column Two Row Grid */}
          <section className="mb-6 min-w-0" aria-label="Analytics Charts">
            <AnalyticsCharts
              routes={filteredRoutes}
              stops={filteredStops}
              vehicles={vehicles}
              t={t}
            />
          </section>

            </>
          )}

          {/* Operational Section - Two Column Two Row Grid */}
          <section className="mb-6 min-w-0" aria-label="Operational Insights">
            <div className="monitor-operational-grid min-w-0">
              <OptimizationImpact routes={routes} t={t} />
              <RouteInsights routes={filteredRoutes} stops={filteredStops} vehicles={filteredVehicles} t={t} />
              <NextBestAction vehicles={vehicles} routes={routes} t={t} />
              <SystemStatus t={t} />
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}