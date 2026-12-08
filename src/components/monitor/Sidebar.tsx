'use client'

import { useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  Map,
  Truck,
  Route,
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
  Cpu,
  Wifi as WifiIcon,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
  activeSection: string
  onSectionChange: (section: string) => void
  userRole: 'municipality' | 'recycler'
  t: (key: string) => string
}

const navItems = [
  { id: 'dashboard', icon: LayoutDashboard, label: 'icro.sidebar.dashboard' },
  { id: 'map', icon: Map, label: 'icro.sidebar.liveMap' },
  { id: 'vehicles', icon: Truck, label: 'icro.sidebar.vehicles' },
  { id: 'routes', icon: Route, label: 'icro.sidebar.routes' },
  { id: 'collections', icon: Package, label: 'icro.sidebar.collections' },
  { id: 'bins', icon: Trash2, label: 'icro.sidebar.bins' },
  { id: 'complaints', icon: AlertCircle, label: 'icro.sidebar.complaints', href: '/monitor/complaints' },
  { id: 'workforce', icon: Users, label: 'icro.sidebar.workforce' },
  { id: 'analytics', icon: BarChart3, label: 'icro.sidebar.analytics' },
  { id: 'alerts', icon: Bell, label: 'icro.sidebar.alerts' },
  { id: 'reports', icon: Package, label: 'icro.sidebar.reports' },
  { id: 'iot', icon: Wifi, label: 'icro.sidebar.iotSensors' },
  { id: 'settings', icon: Settings, label: 'icro.sidebar.settings' },
] as const

export default function Sidebar({
  isOpen,
  onClose,
  activeSection,
  onSectionChange,
  userRole,
  t,
}: SidebarProps) {
  const router = useRouter()

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`lg:sticky lg:top-[108px] z-40 w-[220px] lg:w-[240px] bg-white border-r border-gray-200 flex flex-col h-[calc(100vh-108px)] transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        role="navigation"
        aria-label="Main navigation"
        style={{ flexShrink: 0 }}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between px-3 border-b border-gray-200 flex-shrink-0 monitor-compact-header">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 bg-gradient-to-br from-saffron to-saffron-dark rounded-lg flex items-center justify-center flex-shrink-0">
              <Route className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-navy monitor-text-lg truncate hidden lg:block">
              Swachh Sankalp
            </span>
          </div>
          <button
            className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 flex-shrink-0"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5 monitor-scrollbar" role="menubar">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeSection === item.id
            
            // Handle complaints navigation separately
            if (item.id === 'complaints' && item.href) {
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    router.push(item.href!)
                    onClose()
                  }}
                  role="menuitem"
                  aria-selected={isActive}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg monitor-text-sm font-medium transition-all duration-200 min-w-0 ${
                    isActive
                      ? 'bg-saffron/10 text-saffron border-l-3 border-saffron'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-navy'
                  }`}
                >
                  <Icon className={`w-4.5 h-4.5 flex-shrink-0 ${isActive ? 'text-saffron' : 'text-gray-400'}`} aria-hidden="true" />
                  <span className="truncate monitor-text-sm">{t(item.label)}</span>
                </button>
              )
            }
            
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSectionChange(item.id)
                  onClose()
                }}
                role="menuitem"
                aria-selected={isActive}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg monitor-text-sm font-medium transition-all duration-200 min-w-0 ${
                  isActive
                    ? 'bg-saffron/10 text-saffron border-l-3 border-saffron'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-navy'
                }`}
              >
                <Icon className={`w-4.5 h-4.5 flex-shrink-0 ${isActive ? 'text-saffron' : 'text-gray-400'}`} aria-hidden="true" />
                <span className="truncate monitor-text-sm">{t(item.label)}</span>
              </button>
            )
          })}
        </nav>

        {/* Sidebar Footer - AI Engine Status Card */}
        <div className="p-3 border-t border-gray-200 flex-shrink-0">
          <div className="bg-gradient-to-br from-navy/5 to-saffron/5 rounded-lg p-3 border border-navy/10 min-w-0">
            <div className="flex items-center gap-2 mb-2 min-w-0">
              <div className="w-8 h-8 bg-gradient-to-br from-navy to-saffron rounded-lg flex items-center justify-center flex-shrink-0">
                <Cpu className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-navy monitor-text-sm truncate">{t('icro.sidebar.aiEngineStatus')}</p>
                <p className="monitor-text-xs text-gray-500 truncate">{t('icro.sidebar.systemConnectivity')}</p>
              </div>
            </div>
            <div className="flex items-center justify-between p-2 bg-white rounded border border-gray-100 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="w-1.5 h-1.5 rounded-full bg-green animate-pulse flex-shrink-0" />
                <span className="font-medium text-green monitor-text-sm truncate">{t('icro.sidebar.aiEngineOperational')}</span>
              </div>
              <span className="px-1.5 py-0.5 bg-green/10 text-green monitor-text-xs font-medium rounded-full whitespace-nowrap flex-shrink-0">
                <WifiIcon className="w-2.5 h-2.5 mr-1" />
                Connected
              </span>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}