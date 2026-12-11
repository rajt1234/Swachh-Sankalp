'use client'

import { useState, Suspense } from 'react'
import { useLanguage } from '@/lib/i18n'
import { Complaint, SmartBin } from '@/lib/types'
import dynamic from 'next/dynamic'
import { MapPin, Trash2, X } from 'lucide-react'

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

const hotspotData: Complaint[] = [
  { id: '1', user_id: '', description: 'Overflowing garbage near market', latitude: 28.6139, longitude: 77.2090, location_text: 'Connaught Place, Delhi', ai_severity: 'high', status: 'pending', created_at: '', updated_at: '' },
  { id: '2', user_id: '', description: 'Plastic waste on beach', latitude: 18.9432, longitude: 72.8235, location_text: 'Marine Drive, Mumbai', ai_severity: 'medium', status: 'in_progress', created_at: '', updated_at: '' },
  { id: '3', user_id: '', description: 'E-waste dumped in open area', latitude: 12.9352, longitude: 77.6245, location_text: 'Koramangala, Bangalore', ai_severity: 'high', status: 'pending', created_at: '', updated_at: '' },
  { id: '4', user_id: '', description: 'Organic waste accumulation', latitude: 13.0500, longitude: 80.2824, location_text: 'Marina Beach, Chennai', ai_severity: 'low', status: 'resolved', created_at: '', updated_at: '' },
  { id: '5', user_id: '', description: 'Mixed waste at junction', latitude: 22.5448, longitude: 88.3426, location_text: 'Victoria Memorial, Kolkata', ai_severity: 'medium', status: 'pending', created_at: '', updated_at: '' },
  { id: '6', user_id: '', description: 'Legacy waste at dumpsite', latitude: 17.3850, longitude: 78.4867, location_text: 'Hyderabad, Telangana', ai_severity: 'high', status: 'in_progress', created_at: '', updated_at: '' },
  { id: '7', user_id: '', description: 'Segregation failure at source', latitude: 26.9124, longitude: 75.7873, location_text: 'Jaipur, Rajasthan', ai_severity: 'medium', status: 'pending', created_at: '', updated_at: '' },
  { id: '8', user_id: '', description: 'Construction debris on road', latitude: 23.0225, longitude: 72.5714, location_text: 'Ahmedabad, Gujarat', ai_severity: 'high', status: 'pending', created_at: '', updated_at: '' },
  { id: '9', user_id: '', description: 'Wet waste mixed with dry waste', latitude: 19.0760, longitude: 72.8777, location_text: 'Dadar, Mumbai', ai_severity: 'medium', status: 'resolved', created_at: '', updated_at: '' },
  { id: '10', user_id: '', description: 'Public littering near temple', latitude: 10.8505, longitude: 76.2711, location_text: 'Thrissur, Kerala', ai_severity: 'low', status: 'resolved', created_at: '', updated_at: '' },
]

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

export default function MapPage() {
  const { t } = useLanguage()
  const [showAllHotspots, setShowAllHotspots] = useState(false)
  const [showAllBins, setShowAllBins] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activeSidebarTab, setActiveSidebarTab] = useState<'hotspots' | 'bins'>('hotspots')

  // Calculate hotspot severity counts
  const severityCounts = {
    total: hotspotData.length,
    high: hotspotData.filter(h => h.ai_severity === 'high').length,
    medium: hotspotData.filter(h => h.ai_severity === 'medium').length,
    low: hotspotData.filter(h => h.ai_severity === 'low').length,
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

  const HotspotsPanel = () => (
    <div className="space-y-3">
      {(showAllHotspots ? hotspotData : hotspotData.slice(0, 5)).map((hotspot) => {
        const percentage = getSeverityPercentage(hotspot.ai_severity || 'low')
        const barColor = percentage >= 80 ? '#ef4444' : percentage >= 50 ? '#f59e0b' : '#22c55e'
        return (
          <div key={hotspot.id} className="bg-white p-3 rounded-lg border border-gray-200">
            <h4 className="text-sm font-medium text-navy truncate">{hotspot.location_text}</h4>
            <p className="text-xs text-gray-600 mt-1 line-clamp-2">{hotspot.description}</p>
            <div className="mt-2">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>{t('map.legend.severity') || 'Severity'}</span>
                <span>{percentage}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="h-2 rounded-full transition-all"
                  style={{ width: `${percentage}%`, backgroundColor: barColor }}
                />
              </div>
            </div>
          </div>
        )
      })}
      {hotspotData.length > 5 && (
        <button
          onClick={() => setShowAllHotspots(!showAllHotspots)}
          className="text-sm text-saffron hover:text-saffron-dark font-medium w-full text-left"
        >
          {showAllHotspots ? (t('map.showLess') || 'Show Less') : (t('map.viewMore') || 'View More')}
        </button>
      )}
    </div>
  )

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
    switch (activeSidebarTab) {
      case 'hotspots':
        return <HotspotsPanel />
      case 'bins':
        return <BinsPanel />
    }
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
                    { id: 'hotspots', label: t('map.hotspots') || 'Hotspots', icon: MapPin },
                    { id: 'bins', label: t('map.bins') || 'Smart Bins', icon: Trash2 },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveSidebarTab(tab.id as 'hotspots' | 'bins')}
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

            {/* Smart Bins */}
            <div>
              <h3 className="font-semibold text-navy mb-3">{t('map.bins') || 'Smart Bin Status'}</h3>
              <BinsPanel />
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}