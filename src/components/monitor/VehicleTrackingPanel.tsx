'use client'

import { Truck, MapPin, Clock, TrendingUp, ChevronRight, CheckCircle2, AlertTriangle } from 'lucide-react'
import type { CollectionVehicle, CollectionRoute } from '@/lib/types'

interface VehicleTrackingPanelProps {
  vehicles: CollectionVehicle[]
  selectedVehicle: CollectionVehicle | null
  onVehicleClick: (vehicle: CollectionVehicle) => void
  t: (key: string) => string
  routes: CollectionRoute[]
}

const vehicleTypeLabels: Record<string, string> = {
  compactor: 'Compactor',
  tipper: 'Tipper',
  dumper: 'Dumper',
  ev: 'EV',
}

const statusLabels: Record<string, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  on_route: { label: 'On Route', color: 'bg-green-100 text-green-800', icon: Truck },
  loading: { label: 'Loading', color: 'bg-yellow-100 text-yellow-800', icon: AlertTriangle },
  unloading: { label: 'Unloading', color: 'bg-yellow-100 text-yellow-800', icon: AlertTriangle },
  idle: { label: 'Idle', color: 'bg-gray-100 text-gray-800', icon: Truck },
  maintenance: { label: 'Maintenance', color: 'bg-red-100 text-red-800', icon: AlertTriangle },
  offline: { label: 'Offline', color: 'bg-gray-100 text-gray-500', icon: Truck },
}

export default function VehicleTrackingPanel({
  vehicles,
  selectedVehicle,
  onVehicleClick,
  t,
  routes,
}: VehicleTrackingPanelProps) {
  const getVehicleProgress = (vehicle: CollectionVehicle) => {
    if (vehicle.capacity_kg === 0) return 0
    return Math.round((vehicle.current_load_kg / vehicle.capacity_kg) * 100)
  }

  if (vehicles.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 h-full">
        <div className="flex flex-col items-center justify-center h-full text-center">
          <Truck className="w-8 h-8 text-gray-300 mb-2" />
          <h3 className="font-semibold text-navy monitor-text-sm mb-0.5">{t('icro.vehiclePanel.title')}</h3>
          <p className="text-gray-500 monitor-text-sm">{t('icro.vehiclePanel.noVehicles')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 max-h-[380px] overflow-y-auto">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-navy flex items-center gap-1.5">
          <Truck className="w-4.5 h-4.5 text-saffron" />
          {t('icro.vehiclePanel.title')}
        </h3>
        <span className="px-1.5 py-0.5 bg-saffron/10 text-saffron monitor-text-xs font-medium rounded-full">
          {vehicles.length} Active
        </span>
      </div>

      <div className="space-y-2">
        {vehicles.map(vehicle => {
          const isSelected = selectedVehicle?.id === vehicle.id
          const statusInfo = statusLabels[vehicle.status] || statusLabels.idle
          const StatusIcon = statusInfo.icon
          const route = routes.find(r => r.id === vehicle.assigned_route_id)
          const progress = getVehicleProgress(vehicle)

          return (
            <button
              key={vehicle.id}
              onClick={() => onVehicleClick(vehicle)}
              className={`w-full p-3 rounded-lg border transition-all duration-200 text-left ${
                isSelected
                  ? 'border-saffron bg-saffron/5 shadow-lg'
                  : 'border-gray-100 hover:border-saffron/50 hover:bg-gray-50'
              }`}
            >
              <div className="flex items-start gap-2">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${vehicleColors[vehicle.vehicle_type] || 'bg-blue-500'}`}>
                  <span className="text-white text-lg">{vehicleIcons[vehicle.vehicle_type] || '🚛'}</span>
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <div>
                      <h4 className="font-semibold text-navy truncate monitor-text-sm">{vehicle.vehicle_id}</h4>
                      <p className="monitor-text-xs text-gray-500 capitalize">{vehicleTypeLabels[vehicle.vehicle_type] || vehicle.vehicle_type}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <StatusIcon className={`w-2.5 h-2.5 ${statusInfo.color.replace('bg-', 'text-').replace('100', '600').replace('800', '600')}`} />
                      <span className={`px-1.5 py-0.5 rounded-full monitor-text-xs font-medium ${statusInfo.color}`}>
                        {statusInfo.label}
                      </span>
                    </div>
                  </div>

                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 monitor-text-xs">
                    <div className="flex items-center gap-1 text-gray-600">
                      <MapPin className="w-2.5 h-2.5" />
                      <span className="truncate">{route?.name || t('icro.vehiclePanel.routeId')}: {route?.route_id || 'N/A'}</span>
                    </div>
                    <div className="flex items-center gap-1 text-gray-600">
                      <Clock className="w-2.5 h-2.5" />
                      <span className="truncate">{vehicle.last_location_update ? `Updated ${new Date(vehicle.last_location_update).toLocaleTimeString()}` : 'N/A'}</span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-2">
                    <div className="flex items-center justify-between monitor-text-xs mb-0.5">
                      <span className="text-gray-500">{t('icro.vehiclePanel.progress')}</span>
                      <span className="font-medium text-navy">{progress}%</span>
                    </div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: progress > 80 ? '#ef4444' : progress > 50 ? '#f59e0b' : '#3b82f6',
                        }}
                      />
                    </div>
                  </div>

                  {/* Load Info */}
                  <div className="mt-1.5 flex items-center justify-between monitor-text-xs text-gray-500">
                    <span>Load: {vehicle.current_load_kg.toLocaleString('en-IN')} / {vehicle.capacity_kg.toLocaleString('en-IN')} kg</span>
                    {vehicle.fuel_level !== undefined && (
                      <span className="flex items-center gap-1">
                        <TrendingUp className="w-2.5 h-2.5" />
                        Fuel: {vehicle.fuel_level}%
                      </span>
                    )}
                  </div>
                </div>

                {isSelected && (
                  <ChevronRight className="w-4 h-4 text-saffron flex-shrink-0 mt-0.5" />
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

const vehicleIcons: Record<string, string> = {
  compactor: '🚛',
  tipper: '🚚',
  dumper: '🛻',
  ev: '🔋',
}

const vehicleColors: Record<string, string> = {
  compactor: 'bg-blue-500',
  tipper: 'bg-green-500',
  dumper: 'bg-amber-500',
  ev: 'bg-purple-500',
}