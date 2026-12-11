'use client'

import { useState, useEffect, Suspense } from 'react'
import { useLanguage } from '@/lib/i18n'
import { Complaint, SmartBin } from '@/lib/types'
import { createClient } from '@/lib/supabase/client'
import dynamic from 'next/dynamic'
import { MapPin, Trash2, X, Loader2, AlertTriangle } from 'lucide-react'

const MapComponent = dynamic(() => import('@/components/map/MapComponent'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full bg-gray-100">
      <div className="text-center">
        <div className="w-12 h-12 border-4 border-saffron border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-600">Loading map...</p>
      </div>
    </div>
  ),
})

const binData: SmartBin[] = [
  { id: '1', location_text: 'Connaught Place, Delhi', latitude: 28.6315, longitude: 77.2167, fill_level: 75, category: 'mixed', created_at: '' },
  { id: '2', location_text: 'India Gate, Delhi', latitude: 28.6129, longitude: 77.2295, fill_level: 45, category: 'organic', created_at: '' },
  { id: '3', location_text: 'Marine Drive, Mumbai', latitude: 18.9432, longitude: 72.8235, fill_level: 88, category: 'mixed', created_at: '' },
  { id: '4', location_text: 'Cubbon Park, Bangalore', latitude: 12.9743, longitude: 77.5910, fill_level: 32, category: 'organic', created_at: '' },
  { id: '5', location_text: 'Charminar, Hyderabad', latitude: 17.3616, longitude: 78.4747, fill_level: 64, category: 'mixed', created_at: '' },
  { id: '6', location_text: 'City Palace, Jaipur', latitude: 26.9255, longitude: 75.8236, fill_level: 51, category: 'organic', created_at: '' },
  { id: '7', location_text: 'Marina Beach, Chennai', latitude: 13.0500, longitude: 80.2824, fill_level: 92, category: 'mixed', created_at: '' },
  { id: '8', location_text: 'Howrah Bridge, Kolkata', latitude: 22.5851, longitude: 88.3468, fill_level: 58, category: 'recyclable', created_at: '' },
]

interface HotspotComplaint {
  id: string
  description: string
  latitude: number
  longitude: number
  location_text: string
  address?: string
  city?: string
  state?: string
  ai_category?: string
  ai_severity: 'high' | 'medium' | 'low'
  status: 'pending' | 'viewed' | 'in_progress'
  created_at: string
  updated_at: string
}

const getSeverityColor = (severity: string) => {
  if (severity === 'high') return 'bg-red-500'
  if (severity === 'medium') return 'bg-yellow-500'
  return 'bg-green-500'
}

const getSeverityPercentage = (severity: string) => {
  if (severity === 'high') return 90
  if (severity === 'medium') return 60
  return 30
}

const getFillLevelColor = (level: number) => {
  if (level >= 80) return '#ef4444'
  if (level >= 50) return '#f59e0b'
  return '#22c55e'
}

// Cache for reverse geocoding results
const geocodeCache = new Map<string, string>()

// Get a readable location name from complaint fields
const getReadableLocation = (complaint: HotspotComplaint): string => {
  // Priority 1: location_text (if it's not just coordinates)
  if (complaint.location_text && !/^-?\d+\.?\d*,\s*-?\d+\.?\d*$/.test(complaint.location_text.trim())) {
    return complaint.location_text
  }
  
  // Priority 2: address field
  if (complaint.address && !/^-?\d+\.?\d*,\s*-?\d+\.?\d*$/.test(complaint.address.trim())) {
    return complaint.address
  }
  
  // Priority 3: city and state
  const parts = []
  if (complaint.city) parts.push(complaint.city)
  if (complaint.state) parts.push(complaint.state)
  if (parts.length > 0) {
    return parts.join(', ')
  }
  
  // Priority 4: Fallback to coordinates
  return `Location details unavailable`
}

// Reverse geocoding with caching
const reverseGeocode = async (lat: number, lng: number): Promise<string> => {
  const cacheKey = `${lat.toFixed(6)},${lng.toFixed(6)}`
  
  // Check cache first
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey)!
  }
  
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'SwachhSankalp/1.0'
        }
      }
    )
    
    if (!response.ok) {
      throw new Error('Geocoding request failed')
    }
    
    const data = await response.json()
    
    // Build readable address from Nominatim response
    const address = data.address
    if (!address) {
      throw new Error('No address in response')
    }
    
    const parts = []
    // Try to get meaningful location parts
    if (address.suburb) parts.push(address.suburb)
    else if (address.neighbourhood) parts.push(address.neighbourhood)
    else if (address.village) parts.push(address.village)
    else if (address.city_district) parts.push(address.city_district)
    else if (address.town) parts.push(address.town)
    else if (address.city) parts.push(address.city)
    
    if (address.state) parts.push(address.state)
    else if (address.province) parts.push(address.province)
    
    const result = parts.length > 0 ? parts.join(', ') : 'Location details unavailable'
    
    // Cache the result
    geocodeCache.set(cacheKey, result)
    return result
  } catch (err) {
    console.warn('Reverse geocoding failed:', err)
    const fallback = 'Location details unavailable'
    geocodeCache.set(cacheKey, fallback)
    return fallback
  }
}

// Get display name for a hotspot (with async reverse geocoding fallback)
const getDisplayName = async (hotspot: HotspotComplaint): Promise<string> => {
  // Try static fields first
  const staticName = getReadableLocation(hotspot)
  if (staticName !== 'Location details unavailable') {
    return staticName
  }
  
  // Fallback to reverse geocoding
  return await reverseGeocode(hotspot.latitude, hotspot.longitude)
}

export default function MapPage() {
  const { t } = useLanguage()
  const [showAllHotspots, setShowAllHotspots] = useState(false)
  const [showAllBins, setShowAllBins] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activeSidebarTab, setActiveSidebarTab] = useState<'hotspots'>('hotspots')
  const [hotspots, setHotspots] = useState<HotspotComplaint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const supabase = createClient()

  // Fetch active complaints from Supabase
  useEffect(() => {
    const fetchActiveComplaints = async () => {
      setLoading(true)
      setError(null)

      try {
        const { data, error: fetchError } = await supabase
          .from('complaints')
          .select(`
            id,
            description,
            latitude,
            longitude,
            location_text,
            address,
            city,
            state,
            ai_category,
            ai_severity,
            status,
            created_at,
            updated_at
          `)
          .in('status', ['pending', 'viewed', 'in_progress'])
          .not('latitude', 'is', null)
          .not('longitude', 'is', null)

        if (fetchError) {
          console.error('Error fetching complaints:', fetchError)
          setError(fetchError.message)
          setHotspots([])
          return
        }

        // Filter out complaints with invalid coordinates
        const validComplaints = (data || []).filter((complaint: any) => {
          const lat = complaint.latitude
          const lng = complaint.longitude
          return (
            typeof lat === 'number' &&
            typeof lng === 'number' &&
            lat >= -90 && lat <= 90 &&
            lng >= -180 && lng <= 180 &&
            !isNaN(lat) && !isNaN(lng)
          )
        }) as HotspotComplaint[]

        setHotspots(validComplaints)
      } catch (err) {
        console.error('Unexpected error fetching complaints:', err)
        setError('Failed to load complaints')
        setHotspots([])
      } finally {
        setLoading(false)
      }
    }

    fetchActiveComplaints()
  }, [])

  // Calculate hotspot severity counts dynamically
  const severityCounts = {
    total: hotspots.length,
    high: hotspots.filter(h => h.ai_severity === 'high').length,
    medium: hotspots.filter(h => h.ai_severity === 'medium').length,
    low: hotspots.filter(h => h.ai_severity === 'low').length,
  }

  const HotspotsPanel = () => {
    const [displayNames, setDisplayNames] = useState<Map<string, string>>(new Map())
    const [namesLoading, setNamesLoading] = useState<Set<string>>(new Set())

    // Load display names for hotspots
    useEffect(() => {
      const loadNames = async () => {
        const hotspotsToLoad = showAllHotspots ? hotspots : hotspots.slice(0, 5)
        
        for (const hotspot of hotspotsToLoad) {
          if (!displayNames.has(hotspot.id) && !namesLoading.has(hotspot.id)) {
            setNamesLoading(prev => new Set(prev).add(hotspot.id))
            try {
              const name = await getDisplayName(hotspot)
              setDisplayNames(prev => new Map(prev).set(hotspot.id, name))
            } catch (err) {
              console.warn('Failed to get display name:', err)
            } finally {
              setNamesLoading(prev => {
                const next = new Set(prev)
                next.delete(hotspot.id)
                return next
              })
            }
          }
        }
      }
      
      loadNames()
    }, [hotspots, showAllHotspots, displayNames])

    if (loading) {
      return (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white p-3 rounded-lg border border-gray-200 animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-gray-200 rounded w-full"></div>
              <div className="h-3 bg-gray-200 rounded w-2/3 mt-1"></div>
            </div>
          ))}
        </div>
      )
    }

    if (error) {
      return (
        <div className="text-center py-4">
          <AlertTriangle className="w-8 h-8 text-yellow-500 mx-auto mb-2" />
          <p className="text-sm text-gray-600">{t('map.error.loadingFailed') || 'Failed to load hotspots'}</p>
          <p className="text-xs text-gray-400 mt-1">{error}</p>
        </div>
      )
    }

    if (hotspots.length === 0) {
      return (
        <div className="text-center py-8">
          <p className="text-gray-500">{t('map.empty.noHotspots') || 'No active hotspots found'}</p>
        </div>
      )
    }

    return (
      <div className="space-y-3">
        {(showAllHotspots ? hotspots : hotspots.slice(0, 5)).map((hotspot) => {
          const percentage = getSeverityPercentage(hotspot.ai_severity || 'low')
          const barColor = percentage >= 80 ? '#ef4444' : percentage >= 50 ? '#f59e0b' : '#22c55e'
          const displayName = displayNames.get(hotspot.id) || hotspot.location_text
          const isLoadingName = namesLoading.has(hotspot.id)
          return (
            <div key={hotspot.id} className="bg-white p-3 rounded-lg border border-gray-200">
              <h4 className="text-sm font-medium text-navy truncate">
                {isLoadingName ? (
                  <span className="animate-pulse inline-block w-24 h-4 bg-gray-200 rounded" />
                ) : (
                  displayName
                )}
              </h4>
              <div className="mt-2">
                <div className="flex justify-between text-xs text-gray-500 mb-1">
                  <span>{t('map.legend.severity') || 'Severity'}</span>
                  <span>{getSeverityPercentage(hotspot.ai_severity || 'low')}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="h-2 rounded-full transition-all"
                    style={{ width: `${getSeverityPercentage(hotspot.ai_severity || 'low')}%`, backgroundColor: percentage >= 80 ? '#ef4444' : percentage >= 50 ? '#f59e0b' : '#22c55e' }}
                  />
                </div>
              </div>
            </div>
          )}
        )}
        {hotspots.length > 5 && (
          <button
            onClick={() => setShowAllHotspots(!showAllHotspots)}
            className="text-sm text-saffron hover:text-saffron-dark font-medium w-full text-left"
          >
            {showAllHotspots ? (t('map.showLess') || 'Show Less') : (t('map.viewMore') || 'View More')}
          </button>
        )}
      </div>
    )
  }

  const BinsPanel = () => (
    <div className="space-y-3">
      {(showAllBins ? binData : binData.slice(0, 5)).map((bin) => (
        <div key={bin.id} className="bg-white p-3 rounded-lg border border-gray-200">
          <h4 className="text-sm font-medium text-navy truncate">{bin.location_text}</h4>
          <div className="mt-2">
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>{t('map.bin.fillLevel') || 'Fill Level'}</span>
              <span>{bin.fill_level}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="h-2 rounded-full transition-all"
                style={{ width: `${bin.fill_level}%`, backgroundColor: getFillLevelColor(bin.fill_level) }}
              />
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-1 truncate">{t('map.bin.category') || 'Category'}: {bin.category}</p>
        </div>
      ))}
      {binData.length > 5 && (
        <button
          onClick={() => setShowAllBins(!showAllBins)}
          className="text-sm text-saffron hover:text-saffron-dark font-medium w-full text-left"
        >
          {showAllBins ? (t('map.showLess') || 'Show Less') : (t('map.viewMore') || 'View More')}
        </button>
      )}
    </div>
  )

  const renderSidebarContent = () => {
    return <HotspotsPanel />
  }

  return (
    <div className="min-h-[calc(100vh-64px)] bg-white">
      {/* Page Header - Matching Rewards page style */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-3xl font-bold text-navy mb-1">{t('dashboard.wasteHotspots')}</h1>
            <p className="text-gray-600 mb-0.5">Real-time waste hotspot visualization and smart bin monitoring</p>
          </div>
          {/* Mobile sidebar toggle */}
          <button
            className="lg:hidden p-2 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
          >
            <svg className="w-5 h-5 text-navy" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </div>

      {/* Hotspot Overview Cards */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Total Hotspots */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-saffron/10 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-saffron" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500">{t('map.overview.totalHotspots') || 'Total Hotspots'}</p>
              <p className="text-2xl font-bold text-navy">{severityCounts.total}</p>
            </div>
          </div>

          {/* High Severity */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center">
              <div className="w-5 h-5 rounded-full bg-red-500" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500">{t('map.legend.highSeverity') || 'High Severity'}</p>
              <p className="text-2xl font-bold text-red-600">{severityCounts.high}</p>
            </div>
          </div>

          {/* Medium Severity */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-yellow-50 flex items-center justify-center">
              <div className="w-5 h-5 rounded-full bg-yellow-500" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500">{t('map.legend.mediumSeverity') || 'Medium Severity'}</p>
              <p className="text-2xl font-bold text-yellow-600">{severityCounts.medium}</p>
            </div>
          </div>

          {/* Low Severity */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
              <div className="w-5 h-5 rounded-full bg-green-500" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-gray-500">{t('map.legend.lowSeverity') || 'Low Severity'}</p>
              <p className="text-2xl font-bold text-green-600">{severityCounts.low}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-1">
        <div className="flex flex-1 overflow-hidden relative" style={{ height: 'calc(100vh - 64px - 175px)' }}>
          {/* Map - Full width on all screens */}
          <div className="flex-1 relative">
            <Suspense fallback={
              <div className="flex items-center justify-center h-full bg-gray-100">
                <div className="text-center">
                  <div className="w-12 h-12 border-4 border-saffron border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                  <p className="text-gray-600">Loading map...</p>
                </div>
              </div>
            }>
              <MapComponent />
            </Suspense>
          </div>

          {/* Mobile Bottom Sheet Sidebar */}
          {sidebarOpen && (
            <>
              <div
                className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                onClick={() => setSidebarOpen(false)}
                aria-hidden="true"
              />
              <div className="fixed bottom-0 left-0 right-0 z-50 lg:hidden max-h-[80vh] bg-white rounded-t-2xl shadow-xl animate-slide-up flex flex-col">
                {/* Sidebar Header */}
                <div className="flex items-center justify-between p-4 border-b border-gray-200 flex-shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-gradient-to-br from-saffron to-saffron-dark rounded-lg flex items-center justify-center">
                      <MapPin className="w-4 h-4 text-white" />
                    </div>
                    <span className="font-semibold text-navy">{t('map.sidebarTitle') || 'Map Details'}</span>
                  </div>
                  <button
                    onClick={() => setSidebarOpen(false)}
                    className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
                    aria-label="Close sidebar"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Tab Navigation */}
                <div className="flex border-b border-gray-200 flex-shrink-0 overflow-x-auto">
                  {[
                    { id: 'hotspots' as const, label: t('map.hotspots') || 'Hotspots', icon: MapPin },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveSidebarTab(tab.id)}
                      className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
                        activeSidebarTab === tab.id
                          ? 'text-saffron border-b-2 border-saffron'
                          : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {tab.icon && <tab.icon className="w-4 h-4" />}
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Tab Content */}
                <div className="flex-1 overflow-y-auto p-4">
                  {renderSidebarContent()}
                </div>
              </div>
            </>
          )}

          {/* Desktop Sidebar - Hidden on mobile, visible on lg+ */}
          <aside className="hidden lg:block w-96 bg-gray-50 border-l border-gray-200 p-4 overflow-y-auto flex flex-col h-full">
            {/* Hotspots */}
            <div className="mb-6">
              <h3 className="font-semibold text-navy mb-3">{t('map.hotspots') || 'Hotspot List'}</h3>
              <HotspotsPanel />
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}