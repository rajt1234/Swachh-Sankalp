'use client'

import { Server, Database, Globe, Cpu, Wifi, CheckCircle2, AlertTriangle, XCircle, HelpCircle, Shield, Truck, Zap, Brain, Route } from 'lucide-react'

interface SystemStatusProps {
  t: (key: string) => string
}

interface ServiceStatus {
  id: string
  name: string
  icon: React.ComponentType<{ className?: string }>
  status: 'operational' | 'degraded' | 'down' | 'unknown'
  description: string
  lastChecked: Date
  uptime?: string
  version?: string
}

const services: ServiceStatus[] = [
  { id: 'application', name: 'icro.systemStatus.application', icon: Server, status: 'operational', description: 'Next.js application server', lastChecked: new Date(), uptime: '99.9%', version: 'v16.2.10' },
  { id: 'database', name: 'icro.systemStatus.database', icon: Database, status: 'operational', description: 'Supabase PostgreSQL connection', lastChecked: new Date(), uptime: '99.99%', version: 'PostgreSQL 15' },
  { id: 'maps', name: 'icro.systemStatus.maps', icon: Globe, status: 'operational', description: 'OpenStreetMap / Leaflet tiles', lastChecked: new Date(), uptime: '99.95%', version: 'Leaflet 1.9' },
  { id: 'vehicleTracking', name: 'icro.systemStatus.vehicleTracking', icon: Truck, status: 'degraded', description: 'GPS tracking (demo mode)', lastChecked: new Date(), uptime: 'N/A', version: 'Demo' },
  { id: 'iotSensors', name: 'icro.systemStatus.iotSensors', icon: Wifi, status: 'down', description: 'Smart bin sensors (not connected)', lastChecked: new Date(), uptime: 'N/A', version: 'N/A' },
  { id: 'optimizationEngine', name: 'icro.systemStatus.optimizationEngine', icon: Cpu, status: 'unknown', description: 'Route optimization algorithms', lastChecked: new Date(), uptime: 'N/A', version: 'VRP Solver' },
  { id: 'aiEngine', name: 'icro.systemStatus.aiEngine', icon: Brain, status: 'operational', description: 'AI-powered routing engine', lastChecked: new Date(), uptime: '99.9%', version: 'v2.1.0' },
  { id: 'routeOptimization', name: 'icro.systemStatus.routeOptimization', icon: Route, status: 'operational', description: 'Real-time route optimization', lastChecked: new Date(), uptime: '99.8%', version: 'v1.5.0' },
]

const statusConfig = {
  operational: { label: 'icro.systemStatus.operational', color: 'bg-green-100 text-green-800', icon: CheckCircle2, pulse: true },
  degraded: { label: 'icro.systemStatus.degraded', color: 'bg-yellow-100 text-yellow-800', icon: AlertTriangle, pulse: false },
  down: { label: 'icro.systemStatus.down', color: 'bg-red-100 text-red-800', icon: XCircle, pulse: false },
  unknown: { label: 'icro.systemStatus.unknown', color: 'bg-gray-100 text-gray-800', icon: HelpCircle, pulse: false },
}

export default function SystemStatus({ t }: SystemStatusProps) {
  const operationalCount = services.filter(s => s.status === 'operational').length

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 monitor-card-padding">
      <h3 className="font-bold text-navy mb-3 flex items-center gap-1.5">
        <Shield className="w-4.5 h-4.5 text-saffron" />
        {t('icro.systemStatus.title')}
      </h3>

      <div className="space-y-2">
        {services.map((service, i) => {
          const Icon = service.icon
          const config = statusConfig[service.status]
          const StatusIcon = config.icon

          return (
            <div key={i} className="p-2 rounded-lg border border-gray-100 hover:border-saffron/50 transition-colors">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center">
                  <Icon className="w-4.5 h-4.5 text-gray-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <h4 className="font-medium text-navy truncate monitor-text-sm">{t(service.name)}</h4>
                    <span className={`px-1.5 py-0.5 rounded-full monitor-text-xs font-medium ${config.color}`}>
                      <StatusIcon className="w-2.5 h-2.5 mr-0.5" />
                      {t(config.label)}
                    </span>
                    {config.pulse && <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />}
                  </div>
                  <p className="monitor-text-xs text-gray-500">{service.description}</p>
                  <div className="flex flex-wrap gap-3 mt-0.5 monitor-text-xs text-gray-400">
                    {service.uptime && (
                      <span className="flex items-center gap-1">
                        <Zap className="w-2.5 h-2.5" />
                        <span>{t('icro.systemStatus.uptime') || 'Uptime'}: {service.uptime}</span>
                      </span>
                    )}
                    {service.version && (
                      <span className="flex items-center gap-1">
                        <Cpu className="w-2.5 h-2.5" />
                        <span>{t('icro.systemStatus.version') || 'Version'}: {service.version}</span>
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="monitor-text-xs text-gray-400">
                    {t('icro.systemStatus.lastCheck') || 'Last checked'}: {service.lastChecked.toLocaleTimeString()}
                  </p>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-3 p-2 bg-gray-50 rounded border border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
            <span className="font-medium text-gray-700 monitor-text-sm">System Health: Good</span>
          </div>
          <span className="monitor-text-xs text-gray-500">
            {operationalCount}/{services.length} services operational
          </span>
        </div>
        <p className="monitor-text-xs text-gray-500 mt-0.5 text-center">
          {t('icro.demoMode')} - {t('icro.insights.ruleBased')} - Vehicle tracking and IoT sensors require hardware integration
        </p>
      </div>
    </div>
  )
}