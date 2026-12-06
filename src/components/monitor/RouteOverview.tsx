'use client'

import { MapPin, CheckCircle2, Clock, AlertTriangle, Trash2, TrendingUp, Users, Flag, Route, Truck } from 'lucide-react'
import type { CollectionRoute, RouteStop } from '@/lib/types'

interface RouteOverviewProps {
  routes: CollectionRoute[]
  stops: RouteStop[]
  t: (key: string) => string
}

const statusConfig = [
  { key: 'completed', label: 'icro.routeOverview.completed', icon: CheckCircle2, color: 'bg-green-100 text-green-800', bg: 'bg-green-500' },
  { key: 'in_progress', label: 'icro.routeOverview.inProgress', icon: Clock, color: 'bg-blue-100 text-blue-800', bg: 'bg-blue-500' },
  { key: 'delayed', label: 'icro.routeOverview.delayed', icon: AlertTriangle, color: 'bg-yellow-100 text-yellow-800', bg: 'bg-yellow-500' },
  { key: 'pending', label: 'icro.routeOverview.pending', icon: MapPin, color: 'bg-gray-100 text-gray-800', bg: 'bg-gray-500' },
  { key: 'not_assigned', label: 'icro.routeOverview.notAssigned', icon: Flag, color: 'bg-slate-100 text-slate-800', bg: 'bg-slate-500' },
] as const

export default function RouteOverview({ routes, stops, t }: RouteOverviewProps) {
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

  const stats = [
    { label: t('icro.routeOverview.totalStops'), value: totalStops, icon: MapPin, color: 'text-blue-600' },
    { label: t('icro.routeOverview.completedStops'), value: totalCompletedStops, icon: CheckCircle2, color: 'text-green-600' },
    { label: t('icro.routeOverview.remainingStops'), value: totalRemainingStops, icon: Clock, color: 'text-yellow-600' },
    { label: t('icro.routeOverview.completionRate'), value: `${completionRate}%`, icon: TrendingUp, color: 'text-purple-600' },
    { label: t('icro.routeOverview.assignedVehicles'), value: assignedVehicles, icon: Truck, color: 'text-orange-600' },
    { label: t('icro.routeOverview.coverage'), value: `${coverage}%`, icon: Flag, color: 'text-red-600' },
  ]

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 lg:col-span-2">
      <h3 className="font-bold text-navy mb-4 flex items-center gap-2">
        <Route className="w-5 h-5 text-saffron" />
        {t('icro.routeOverview.title')}
      </h3>

      {/* Status Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
        {statusConfig.map(({ key, label, icon, color, bg }) => {
          const Icon = icon
          const count = routes.filter(r => r.status === key).length
          return (
            <div key={key} className="p-3 rounded-lg border border-gray-200 hover:border-saffron/50 transition-colors">
              <div className="flex items-center gap-2 mb-1">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${bg}`}>
                  <Icon className="w-4 h-4 text-white" />
                </div>
                <span className="text-xs font-medium text-gray-600 truncate">{t(label)}</span>
              </div>
              <p className="text-2xl font-bold text-navy">{count}</p>
            </div>
          )
        })}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {stats.map(({ label, value, icon, color }, i) => {
          const Icon = icon
          return (
            <div key={i} className="p-3 rounded-lg bg-gray-50 border border-gray-100">
              <div className="flex items-center gap-2 mb-1">
                <Icon className={`w-4 h-4 ${color}`} />
                <span className="text-xs font-medium text-gray-600 truncate">{label}</span>
              </div>
              <p className="text-lg font-bold text-navy">{value}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}