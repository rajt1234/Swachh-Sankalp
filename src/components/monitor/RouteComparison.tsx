'use client'

import { MapPin, Clock, Fuel, Package, IndianRupee, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import type { CollectionRoute } from '@/lib/types'

interface RouteComparisonProps {
  routes: CollectionRoute[]
  t: (key: string) => string
}

const metrics = [
  { key: 'totalDistance', label: 'icro.routeComparison.totalDistance', unit: 'icro.routeComparison.distanceUnit', icon: MapPin, color: 'text-blue-600', bg: 'bg-blue-50' },
  { key: 'totalTime', label: 'icro.routeComparison.totalTime', unit: 'icro.routeComparison.timeUnit', icon: Clock, color: 'text-green-600', bg: 'bg-green-50' },
  { key: 'fuelConsumption', label: 'icro.routeComparison.fuelConsumption', unit: 'icro.routeComparison.fuelUnit', icon: Fuel, color: 'text-amber-600', bg: 'bg-amber-50' },
  { key: 'collectionCount', label: 'icro.routeComparison.collectionCount', unit: '', icon: Package, color: 'text-purple-600', bg: 'bg-purple-50' },
  { key: 'operatingCost', label: 'icro.routeComparison.operatingCost', unit: 'icro.routeComparison.costUnit', icon: IndianRupee, color: 'text-red-600', bg: 'bg-red-50' },
] as const

// Calculate today's aggregated metrics from routes
const calculateTodayMetrics = (routes: CollectionRoute[]) => {
  const todayRoutes = routes.filter(r => r.status === 'completed' || r.status === 'in_progress')
  return {
    totalDistance: todayRoutes.reduce((sum, r) => sum + Number(r.total_distance_km || 0), 0),
    totalTime: todayRoutes.reduce((sum, r) => sum + Number(r.actual_time_min || r.estimated_time_min || 0), 0),
    fuelConsumption: todayRoutes.reduce((sum, r) => sum + Number(r.fuel_consumed_l || 0), 0),
    collectionCount: todayRoutes.reduce((sum, r) => sum + Number(r.completed_stops || 0), 0),
    operatingCost: todayRoutes.reduce((sum, r) => sum + Number(r.fuel_consumed_l || 0) * 95, 0), // ₹95/L estimated
  }
}

// Demo previous period data (would come from historical data in production)
const getPreviousMetrics = (today: ReturnType<typeof calculateTodayMetrics>) => ({
  totalDistance: Math.round(today.totalDistance * 1.15),
  totalTime: Math.round(today.totalTime * 1.12),
  fuelConsumption: Math.round(today.fuelConsumption * 1.18),
  collectionCount: Math.round(today.collectionCount * 0.88),
  operatingCost: Math.round(today.operatingCost * 1.22),
})

const getTrend = (today: number, previous: number) => {
  if (previous === 0) return { type: 'neutral' as const, percent: 0 }
  const change = ((today - previous) / previous) * 100
  if (change < -2) return { type: 'up' as const, percent: Math.abs(Math.round(change)) } // Up is good for savings
  if (change > 2) return { type: 'down' as const, percent: Math.round(change) }
  return { type: 'neutral' as const, percent: 0 }
}

export default function RouteComparison({ routes, t }: RouteComparisonProps) {
  const today = calculateTodayMetrics(routes)
  const previous = getPreviousMetrics(today)

  const metricData = metrics.map(({ key, label, unit, icon, color, bg }) => {
    const Icon = icon
    const todayValue = today[key as keyof typeof today]
    const prevValue = previous[key as keyof typeof previous]
    const trend = getTrend(todayValue, prevValue)
    const savings = prevValue - todayValue
    const savingsPercent = prevValue > 0 ? Math.round((savings / prevValue) * 100) : 0

    return {
      label: t(label),
      unit: t(unit),
      icon: Icon,
      color,
      bg,
      todayValue: typeof todayValue === 'number' ? todayValue.toLocaleString('en-IN') : todayValue,
      prevValue: typeof prevValue === 'number' ? prevValue.toLocaleString('en-IN') : prevValue,
      trend,
      savings: savings > 0 ? `+${savings.toLocaleString('en-IN')}` : savings.toLocaleString('en-IN'),
      savingsPercent: Math.abs(savingsPercent),
      isPositive: savings > 0,
    }
  })

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 monitor-card-padding">
      <h3 className="font-bold text-navy mb-4 flex items-center gap-2">
        <TrendingUp className="w-5 h-5 text-saffron" />
        {t('icro.routeComparison.title')}
      </h3>

      <div className="space-y-4">
        {metricData.map((metric, i) => (
          <div key={i} className={`p-4 rounded-lg border ${metric.bg}`}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${metric.bg.replace('50', '100')} ${metric.color.replace('600', '500')}`}>
                  <metric.icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-700">{metric.label}</p>
                  <p className="text-xs text-gray-500">{t('icro.routeComparison.today')} vs {t('icro.routeComparison.previous')}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold text-navy">{metric.todayValue} {metric.unit}</p>
                <p className="text-xs text-gray-500">{metric.prevValue} {metric.unit}</p>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-current/20 flex items-center justify-between">
              <div className="flex items-center gap-1">
                {metric.trend.type === 'up' && <TrendingUp className="w-4 h-4 text-green-600" />}
                {metric.trend.type === 'down' && <TrendingDown className="w-4 h-4 text-red-600" />}
                {metric.trend.type === 'neutral' && <Minus className="w-4 h-4 text-gray-400" />}
                <span className={`text-sm font-medium ${metric.trend.type === 'up' ? 'text-green-600' : metric.trend.type === 'down' ? 'text-red-600' : 'text-gray-600'}`}>
                  {metric.trend.type !== 'neutral' ? `${metric.trend.percent}%` : 'No change'}
                </span>
              </div>
              <div className={`text-sm font-medium ${metric.isPositive ? 'text-green-600' : 'text-red-600'}`}>
                {metric.savings} {metric.unit} ({metric.savingsPercent}%)
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 p-3 bg-saffron/5 border border-saffron/20 rounded-lg">
        <p className="text-xs text-saffron-dark text-center">
          {t('icro.optimization.estimated')} - {t('icro.insights.ruleBased')}
        </p>
      </div>
    </div>
  )
}