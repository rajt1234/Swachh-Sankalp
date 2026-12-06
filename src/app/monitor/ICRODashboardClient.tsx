'use client'

import dynamic from 'next/dynamic'

// Dynamically import the ICRODashboard to avoid SSR issues with Leaflet
const ICRODashboard = dynamic(
  () => import('@/components/monitor/ICRODashboard').then(mod => mod.default),
  { ssr: false, loading: () => (
    <div className="flex min-h-screen bg-gray-50">
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-saffron border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-navy font-medium text-lg">Loading ICRO Dashboard...</p>
          <p className="text-sm text-gray-500 mt-1">Initializing route optimization systems</p>
        </div>
      </div>
    </div>
  )}
)

interface ICRODashboardClientProps {
  userRole: 'municipality' | 'recycler'
}

export default function ICRODashboardClient({ userRole }: ICRODashboardClientProps) {
  return <ICRODashboard userRole={userRole} />
}