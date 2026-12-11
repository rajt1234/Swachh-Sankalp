'use client'

import {
  Trash2,
  Truck,
  Route,
  TrendingUp,
  Fuel,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'

interface StatCardsProps {
  stats: {
    totalBins: number
    binsOverFull: number
    totalVehicles: number
    routesOptimized: number
    distanceSaved: number
    fuelSaved: number
    collectionsCompleted: number
  }
  t: (key: string) => string
}

interface StatConfigItem {
  key: keyof StatCardsProps['stats']
  icon: React.ComponentType<{ className?: string }>
  accent: string
  title: string
  subtitle?: string
  unit?: string
}

const statConfig: StatConfigItem[] = [
  {
    key: 'totalBins',
    icon: Trash2,
    accent: 'bg-blue-500',
    title: 'icro.stats.totalBins',
  },
  {
    key: 'binsOverFull',
    icon: AlertTriangle,
    accent: 'bg-red-500',
    title: 'icro.stats.binsOverFull',
    subtitle: 'icro.stats.binsOverFullDesc',
  },
  {
    key: 'totalVehicles',
    icon: Truck,
    accent: 'bg-green-500',
    title: 'icro.stats.totalVehicles',
  },
  {
    key: 'routesOptimized',
    icon: Route,
    accent: 'bg-purple-500',
    title: 'icro.stats.routesOptimized',
  },
  {
    key: 'distanceSaved',
    icon: TrendingUp,
    accent: 'bg-saffron',
    title: 'icro.stats.distanceSaved',
    unit: 'icro.stats.distanceSavedUnit',
  },
  {
    key: 'fuelSaved',
    icon: Fuel,
    accent: 'bg-amber-500',
    title: 'icro.stats.fuelSaved',
    unit: 'icro.stats.fuelSavedUnit',
  },
  {
    key: 'collectionsCompleted',
    icon: CheckCircle2,
    accent: 'bg-navy',
    title: 'icro.stats.collectionsCompleted',
    subtitle: 'icro.stats.collectionsCompletedDesc',
  },
] as const

export default function StatCards({ stats, t }: StatCardsProps) {
  return (
    <section className="monitor-stats-grid" aria-label="Dashboard Statistics">
      {statConfig.map((config) => {
        const value = stats[config.key as keyof typeof stats]
        const Icon = config.icon
        return (
          <div
            key={config.key}
            className="bg-white rounded-lg shadow-sm border border-gray-200 monitor-stat-card hover:shadow-md hover:border-saffron/50 transition-all duration-300 p-4"
          >
            <div className="flex items-start justify-between">
              <div className="min-w-0">
                <p className="monitor-kpi-label text-gray-500 truncate">{t(config.title)}</p>
                <div className="flex items-baseline gap-0.5 mt-0.5">
                  <p className="monitor-kpi-value text-navy truncate">
                    {typeof value === 'number' ? value.toLocaleString('en-IN') : value}
                    {config.unit && <span className="monitor-text-sm font-normal text-gray-500 ml-0.5">{t(config.unit)}</span>}
                  </p>
                </div>
                {config.subtitle && (
                  <p className="monitor-text-xs text-gray-400 mt-0.5">{t(config.subtitle)}</p>
                )}
              </div>
              <div className={`monitor-icon-xl rounded-lg flex items-center justify-center ${config.accent} flex-shrink-0 ml-2`}>
                <Icon className="w-5 h-5 text-white" />
              </div>
            </div>
          </div>
        )
      })}
    </section>
  )
}