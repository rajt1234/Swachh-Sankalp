'use client'

import { Truck, MapPin, ArrowRight, Clock, Fuel, TrendingUp, AlertTriangle, CheckCircle2, X } from 'lucide-react'
import type { CollectionVehicle, CollectionRoute } from '@/lib/types'

interface NextBestActionProps {
  t: (key: string) => string
  vehicles: CollectionVehicle[]
  routes: CollectionRoute[]
}

export default function NextBestAction({ t, vehicles, routes }: NextBestActionProps) {
  const activeVehicle = vehicles.find(v => v.status === 'on_route')
  const pendingRoute = routes.find(r => r.status === 'pending' || r.status === 'not_assigned')
  const inProgressRoute = routes.find(r => r.status === 'in_progress')
  const hasRecommendation = activeVehicle && inProgressRoute && pendingRoute

  if (!hasRecommendation) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 monitor-card-padding">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-navy monitor-text-lg flex items-center gap-1.5">
            <TrendingUp className="w-4.5 h-4.5 text-saffron" />
            {t('icro.nextBestAction.title')}
          </h3>
        </div>
        <div className="text-center py-6">
          <AlertTriangle className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-500 monitor-text-sm mb-1">No optimization recommendations at this time</p>
          <p className="monitor-text-xs text-gray-400">Requires active vehicles and pending routes</p>
        </div>
      </div>
    )
  }

  const recommendation = {
    action: 'Reassign Vehicle',
    vehicle: activeVehicle.vehicle_id,
    currentRoute: inProgressRoute.route_id,
    recommendedRoute: pendingRoute.route_id,
    reason: `Vehicle ${activeVehicle.vehicle_id} is 75% full. Nearby route ${pendingRoute.route_id} has high-priority stops.`,
    impact: 'Save 15 min, 8 km, 3.2L fuel',
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 monitor-card-padding">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-navy monitor-text-lg flex items-center gap-1.5">
          <TrendingUp className="w-4.5 h-4.5 text-saffron" />
          {t('icro.nextBestAction.title')}
        </h3>
        <span className="px-1.5 py-0.5 bg-saffron/10 text-saffron monitor-text-xs font-medium rounded-full">
          {t('icro.nextBestAction.demoMode')}
        </span>
      </div>

      <div className="space-y-2.5">
        <div className="p-2 bg-saffron/5 border border-saffron/20 rounded">
          <div className="flex items-center gap-1.5 mb-0.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-saffron" />
            <span className="monitor-text-xs font-medium text-gray-500">{t('icro.nextBestAction.suggestedAction')}</span>
          </div>
          <p className="font-semibold text-navy monitor-text-lg">{recommendation.action}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="p-2 bg-gray-50 rounded border border-gray-100">
            <p className="monitor-text-xs font-medium text-gray-500 mb-0.5">{t('icro.nextBestAction.affectedVehicle')}</p>
            <p className="font-medium text-navy monitor-text-sm flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-saffron" />
              {recommendation.vehicle}
            </p>
          </div>
          <div className="p-2 bg-gray-50 rounded border border-gray-100">
            <p className="monitor-text-xs font-medium text-gray-500 mb-0.5">{t('icro.nextBestAction.currentRoute')}</p>
            <p className="font-medium text-navy monitor-text-sm flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-blue-500" />
              {recommendation.currentRoute}
            </p>
          </div>
          <div className="p-2 bg-gray-50 rounded border border-gray-100">
            <p className="monitor-text-xs font-medium text-gray-500 mb-0.5">{t('icro.nextBestAction.recommendedRoute')}</p>
            <p className="font-medium text-navy monitor-text-sm flex items-center gap-1">
              <ArrowRight className="w-3.5 h-3.5 text-green-500" />
              {recommendation.recommendedRoute}
            </p>
          </div>
          <div className="p-2 bg-gray-50 rounded border border-gray-100">
            <p className="monitor-text-xs font-medium text-gray-500 mb-0.5">{t('icro.nextBestAction.estimatedImpact')}</p>
            <p className="font-medium text-green-600 monitor-text-sm flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              {recommendation.impact}
            </p>
          </div>
        </div>

        <div className="p-2 bg-blue-50 border border-blue-100 rounded">
          <div className="flex items-center gap-1.5 mb-0.5">
            <AlertTriangle className="w-3.5 h-3.5 text-blue-600" />
            <span className="monitor-text-xs font-medium text-gray-500">{t('icro.nextBestAction.reason')}</span>
          </div>
          <p className="monitor-text-sm text-gray-700">{recommendation.reason}</p>
        </div>

        <button
          className="w-full py-2 px-3 bg-gradient-to-r from-saffron to-saffron-dark text-white rounded-lg font-semibold hover:from-saffron-dark hover:to-saffron transition-all duration-200 flex items-center justify-center gap-1.5 disabled:opacity-50"
          disabled
        >
          <CheckCircle2 className="w-4.5 h-4.5" />
          {t('icro.nextBestAction.applyNow')}
          <span className="monitor-text-xs opacity-75">(Demo)</span>
        </button>
      </div>
    </div>
  )
}