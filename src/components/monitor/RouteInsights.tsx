'use client'

import { AlertTriangle, MapPin, Clock, Truck, AlertCircle, Cloud, Zap, Lightbulb, CheckCircle2, Info, Flag } from 'lucide-react'
import type { CollectionRoute, RouteStop, CollectionVehicle } from '@/lib/types'

interface RouteInsightsProps {
  routes: CollectionRoute[]
  stops: RouteStop[]
  vehicles: CollectionVehicle[]
  t: (key: string) => string
}

interface Insight {
  type: 'traffic' | 'congestion' | 'priority' | 'missed' | 'allocation' | 'weather'
  severity: 'high' | 'medium' | 'low'
  title: string
  description: string
  routeId?: string
  vehicleId?: string
  action?: string
}

const generateInsights = (routes: CollectionRoute[], stops: RouteStop[], vehicles: CollectionVehicle[], t: (key: string) => string): Insight[] => {
  const insights: Insight[] = []

  // Check for delayed routes
  const delayedRoutes = routes.filter(r => r.status === 'delayed')
  delayedRoutes.forEach(route => {
    insights.push({
      type: 'congestion',
      severity: 'high',
      title: `${t('icro.insights.congestion')} - ${route.route_id}`,
      description: `Route ${route.name} is delayed by ${route.actual_time_min && route.estimated_time_min ? route.actual_time_min - route.estimated_time_min : 'unknown'} minutes. Consider rerouting.`,
      routeId: route.id,
      action: 'View Route Details',
    })
  })

  // Check for missed collections
  const missedStops = stops.filter(s => s.status === 'missed')
  if (missedStops.length > 0) {
    insights.push({
      type: 'missed',
      severity: 'high',
      title: `${t('icro.insights.missed')} - ${missedStops.length} stops`,
      description: `${missedStops.length} collection stops were missed today. Immediate follow-up required.`,
      action: 'Review Missed Stops',
    })
  }

  // Check for pending high-priority stops
  const pendingPriorityStops = stops.filter(s => s.status === 'pending' && s.stop_order <= 3)
  if (pendingPriorityStops.length > 0) {
    insights.push({
      type: 'priority',
      severity: 'medium',
      title: `${t('icro.insights.priority')} - ${pendingPriorityStops.length} stops`,
      description: `${pendingPriorityStops.length} early-sequence stops are still pending. Prioritize these to maintain route efficiency.`,
      action: 'Optimize Sequence',
    })
  }

  // Check vehicle allocation
  const idleVehicles = vehicles.filter(v => v.status === 'idle')
  const unassignedRoutes = routes.filter(r => r.status === 'not_assigned' || r.status === 'pending')
  if (idleVehicles.length > 0 && unassignedRoutes.length > 0) {
    insights.push({
      type: 'allocation',
      severity: 'medium',
      title: `${t('icro.insights.allocation')} - {idleVehicles.length} vehicles available`,
      description: `${idleVehicles.length} vehicles are idle while ${unassignedRoutes.length} routes need assignment. Optimize fleet utilization.`,
      action: 'Assign Vehicles',
    })
  }

  // Weather-based insights (demo)
  insights.push({
    type: 'weather',
    severity: 'low',
    title: `${t('icro.insights.weather')} - Clear Conditions`,
    description: 'Current weather conditions are favorable for collection operations. No weather-related delays expected.',
    action: 'View Forecast',
  })

  // Traffic insight for in-progress routes
  const inProgressRoutes = routes.filter(r => r.status === 'in_progress')
  if (inProgressRoutes.length > 0) {
    insights.push({
      type: 'traffic',
      severity: 'low',
      title: `${t('icro.insights.traffic')} - Normal Flow`,
      description: `${inProgressRoutes.length} routes currently in progress. Traffic conditions appear normal on assigned corridors.`,
      action: 'Monitor Live',
    })
  }

  return insights
}

const insightConfig: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string; bg: string; border: string }> = {
  traffic: { icon: Truck, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200' },
  congestion: { icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200' },
  priority: { icon: Flag, color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-200' },
  missed: { icon: AlertCircle, color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-200' },
  allocation: { icon: Truck, color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-200' },
  weather: { icon: Cloud, color: 'text-indigo-600', bg: 'bg-indigo-50', border: 'border-indigo-200' },
}

const severityConfig: Record<string, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  high: { label: 'High', color: 'bg-red-100 text-red-800', icon: AlertTriangle },
  medium: { label: 'Medium', color: 'bg-yellow-100 text-yellow-800', icon: AlertCircle },
  low: { label: 'Low', color: 'bg-blue-100 text-blue-800', icon: Info },
}

export default function RouteInsights({ routes, stops, vehicles, t }: RouteInsightsProps) {
  const insights = generateInsights(routes, stops, vehicles, t)

  if (insights.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 monitor-card-padding">
        <h3 className="font-bold text-navy mb-3 flex items-center gap-1.5">
          <Lightbulb className="w-4.5 h-4.5 text-saffron" />
          {t('icro.insights.title')}
        </h3>
        <div className="text-center py-6">
          <Lightbulb className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-500 monitor-text-sm">{t('icro.insights.noInsights')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 monitor-card-padding">
      <h3 className="font-bold text-navy mb-3 flex items-center gap-1.5">
        <Lightbulb className="w-4.5 h-4.5 text-saffron" />
        {t('icro.insights.title')}
      </h3>

      <div className="space-y-2">
        {insights.map((insight, i) => {
          const config = insightConfig[insight.type] || insightConfig.traffic
          const severity = severityConfig[insight.severity]
          const SeverityIcon = severity.icon
          const InsightIcon = config.icon

          return (
            <div
              key={i}
              className={`p-3 rounded-lg border ${config.border} ${config.bg} hover:border-saffron/50 transition-colors`}
            >
              <div className="flex items-start gap-2">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${config.color.replace('600', '100')} ${config.color.replace('600', '500')}`}>
                  <InsightIcon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <h4 className="font-semibold text-navy truncate monitor-text-sm">{insight.title}</h4>
                    <span className={`px-1.5 py-0.5 rounded-full monitor-text-xs font-medium ${severity.color}`}>
                      <SeverityIcon className="w-2.5 h-2.5 mr-0.5" />
                      {severity.label}
                    </span>
                    <span className="px-1.5 py-0.5 bg-saffron/10 text-saffron monitor-text-xs font-medium rounded-full">
                      {t('icro.insights.ruleBased')}
                    </span>
                  </div>
                  <p className="monitor-text-sm text-gray-600 mb-1.5">{insight.description}</p>
                  {insight.action && (
                    <button className="monitor-text-sm font-medium text-saffron hover:text-saffron-dark flex items-center gap-1">
                      {insight.action}
                      <span className="w-3 h-3">→</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}