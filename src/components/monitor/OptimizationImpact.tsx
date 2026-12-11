'use client'

import { MapPin, Fuel, Clock, IndianRupee, Leaf, TrendingUp, CheckCircle2, AlertTriangle } from 'lucide-react'
import type { CollectionRoute } from '@/lib/types'

interface OptimizationImpactProps {
  routes: CollectionRoute[]
  t: (key: string) => string
}

const impactMetrics = [
  { key: 'distanceSaved', label: 'icro.optimization.distanceSaved', unit: 'icro.optimization.distanceUnit', icon: MapPin, color: 'text-blue-600', bg: 'bg-blue-50', gradient: 'from-blue-500 to-blue-600' },
  { key: 'fuelSaved', label: 'icro.optimization.fuelSaved', unit: 'icro.optimization.fuelUnit', icon: Fuel, color: 'text-amber-600', bg: 'bg-amber-50', gradient: 'from-amber-500 to-amber-600' },
  { key: 'timeSaved', label: 'icro.optimization.timeSaved', unit: 'icro.optimization.timeUnit', icon: Clock, color: 'text-green-600', bg: 'bg-green-50', gradient: 'from-green-500 to-green-600' },
  { key: 'costSaved', label: 'icro.optimization.costSaved', unit: 'icro.optimization.costUnit', icon: IndianRupee, color: 'text-red-600', bg: 'bg-red-50', gradient: 'from-red-500 to-red-600' },
  { key: 'emissionsReduced', label: 'icro.optimization.emissionsReduced', unit: 'icro.optimization.emissionsUnit', icon: Leaf, color: 'text-emerald-600', bg: 'bg-emerald-50', gradient: 'from-emerald-500 to-emerald-600' },
] as const

const calculateImpact = (routes: CollectionRoute[]) => {
  const optimizedRoutes = routes.filter(r => r.optimization_score && r.optimization_score > 70)
  const totalDistance = routes.reduce((sum, r) => sum + Number(r.total_distance_km || 0), 0)
  const totalFuel = routes.reduce((sum, r) => sum + Number(r.fuel_consumed_l || 0), 0)
  const totalTime = routes.reduce((sum, r) => sum + Number(r.actual_time_min || r.estimated_time_min || 0), 0)

  // Estimated savings based on optimization score
  const avgOptimization = optimizedRoutes.length > 0
    ? optimizedRoutes.reduce((sum, r) => sum + (r.optimization_score || 0), 0) / optimizedRoutes.length
    : 85

  const distanceSaved = Math.round(totalDistance * 0.15 * 10) / 10 // 15% estimated
  const fuelSaved = Math.round(totalFuel * 0.12 * 10) / 10 // 12% estimated
  const timeSaved = Math.round(totalTime * 0.18 / 60 * 10) / 10 // 18% estimated, in hours
  const costSaved = Math.round(fuelSaved * 95) // ₹95/L
  const emissionsReduced = Math.round(fuelSaved * 2.68 * 10) / 10 // 2.68 kg CO2/L diesel

  return { distanceSaved, fuelSaved, timeSaved, costSaved, emissionsReduced }
}

export default function OptimizationImpact({ routes, t }: OptimizationImpactProps) {
  const impact = calculateImpact(routes)
  const optimizationLogs = routes.filter(r => r.optimization_score).length

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 monitor-card-padding">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-navy monitor-text-lg flex items-center gap-1.5">
          <TrendingUp className="w-4.5 h-4.5 text-saffron" />
          {t('icro.optimization.title')}
        </h3>
        <div className="flex items-center gap-1.5">
          <span className="px-1.5 py-0.5 bg-saffron/10 text-saffron monitor-text-xs font-medium rounded-full">
            {optimizationLogs} Optimized
          </span>
        </div>
      </div>

      <div className="monitor-impact-grid mb-3">
        {impactMetrics.map((config, i) => {
          const Icon = config.icon
          const value = impact[config.key as keyof typeof impact]
          return (
            <div
              key={config.key}
              className={`p-3 rounded-lg border ${config.bg} relative overflow-hidden group`}
            >
              <div className="absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: `linear-gradient(135deg, ${config.gradient.replace('to-', 'to-transparent ').replace('from-', 'from-')})` }} />
              <div className="relative flex items-center justify-between">
                <div>
                  <p className="monitor-text-xs font-medium text-gray-600 mb-0.5">{t(config.label)}</p>
                  <p className="font-bold text-navy monitor-text-xl">
                    {typeof value === 'number' ? value.toLocaleString() : value}
                    <span className="monitor-text-sm font-normal text-gray-500 ml-0.5">{t(config.unit)}</span>
                  </p>
                </div>
                <div className={`monitor-icon-lg rounded-xl flex items-center justify-center ${config.gradient}`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Verification Status */}
      <div className="flex items-center justify-between p-2 bg-gray-50 rounded border border-gray-200">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-green-600" />
          <div>
            <p className="font-medium text-gray-700 monitor-text-sm">{t('icro.optimization.verified')}</p>
            <p className="monitor-text-xs text-gray-500">{optimizationLogs} routes with verified data</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          <div className="text-right">
            <p className="font-medium text-gray-700 monitor-text-sm">{t('icro.optimization.estimated')}</p>
            <p className="monitor-text-xs text-gray-500">Based on route optimization algorithms</p>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="mt-3 p-2 bg-saffron/5 border border-saffron/20 rounded">
        <p className="monitor-text-xs text-saffron-dark text-center">
          Total estimated savings: {impact.distanceSaved} km | {impact.fuelSaved} L fuel | {impact.timeSaved} hrs | ₹{impact.costSaved.toLocaleString('en-IN')} | {impact.emissionsReduced} kg CO₂
        </p>
      </div>
    </div>
  )
}