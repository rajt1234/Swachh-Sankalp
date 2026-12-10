'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Battery,
  Clock3,
  Database,
  MapPin,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Signal,
  Trash2,
  TrendingUp,
  Wifi,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { createClient } from '@/lib/supabase/client'

type SmartBin = {
  id: string
  bin_code: string | null
  location_text: string | null
  city: string | null
  state: string | null
  latitude: number | null
  longitude: number | null
  fill_level: number
  category: string | null
  data_source: 'dataset' | 'sample' | 'manual' | 'live'
  source_name: string | null
  source_url: string | null
  simulation_enabled: boolean
  battery_level: number | null
  last_reading_at: string | null
  last_emptied: string | null
}

type SmartBinReading = {
  id: string
  bin_id: string
  fill_level: number
  recorded_at: string
  reading_source: 'dataset' | 'simulated' | 'live' | 'manual'
}

interface SmartBinMonitoringProps {
  userRole: 'municipality' | 'recycler'
}

function fillStatus(level: number) {
  if (level >= 85) return { label: 'Critical', classes: 'bg-red-100 text-red-700' }
  if (level >= 65) return { label: 'Needs collection', classes: 'bg-amber-100 text-amber-700' }
  return { label: 'Normal', classes: 'bg-emerald-100 text-emerald-700' }
}

function sourceLabel(source: SmartBin['data_source']) {
  if (source === 'dataset') return 'Indian dataset'
  if (source === 'live') return 'Live sensor'
  if (source === 'manual') return 'Manual record'
  return 'Demo sample'
}

function formatTime(value: string | null) {
  if (!value) return 'Not available'
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function SmartBinMonitoring({ userRole }: SmartBinMonitoringProps) {
  const supabase = useMemo(() => createClient(), [])
  const [bins, setBins] = useState<SmartBin[]>([])
  const [readings, setReadings] = useState<SmartBinReading[]>([])
  const [selectedBinId, setSelectedBinId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [simulationEnabled, setSimulationEnabled] = useState(userRole === 'municipality')
  const [simulationError, setSimulationError] = useState<string | null>(null)
  const [lastRefresh, setLastRefresh] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    const [binsResult, readingsResult] = await Promise.all([
      supabase.from('smart_bins').select('*').order('location_text'),
      supabase
        .from('smart_bin_readings')
        .select('id, bin_id, fill_level, recorded_at, reading_source')
        .order('recorded_at', { ascending: false })
        .limit(300),
    ])

    if (binsResult.error) throw binsResult.error
    if (readingsResult.error) throw readingsResult.error

    const nextBins = (binsResult.data || []) as SmartBin[]
    setBins(nextBins)
    setReadings((readingsResult.data || []) as SmartBinReading[])
    setSelectedBinId(current => current && nextBins.some(bin => bin.id === current)
      ? current
      : nextBins[0]?.id ?? null)
    setLastRefresh(new Date().toISOString())
  }, [supabase])

  useEffect(() => {
    let active = true

    const initialLoad = async () => {
      try {
        await loadData()
      } catch (error) {
        if (active) setSimulationError(error instanceof Error ? error.message : 'Unable to load smart-bin data.')
      } finally {
        if (active) setLoading(false)
      }
    }

    void initialLoad()

    const channel = supabase
      .channel('smart-bin-monitoring')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'smart_bins' }, () => {
        void loadData().catch(error => console.error('Smart-bin refresh failed:', error))
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'smart_bin_readings' }, () => {
        void loadData().catch(error => console.error('Smart-bin reading refresh failed:', error))
      })
      .subscribe()

    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [loadData, supabase])

  useEffect(() => {
    if (userRole !== 'municipality' || !simulationEnabled) return

    let inFlight = false
    const runSimulation = async () => {
      if (inFlight) return
      inFlight = true
      try {
        const response = await fetch('/api/smart-bins/simulate', { method: 'POST' })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Simulation request failed.')
        setSimulationError(null)
        if (result.updated > 0) await loadData()
      } catch (error) {
        setSimulationError(error instanceof Error ? error.message : 'Simulation request failed.')
      } finally {
        inFlight = false
      }
    }

    void runSimulation()
    const interval = window.setInterval(() => void runSimulation(), 15000)
    return () => window.clearInterval(interval)
  }, [loadData, simulationEnabled, userRole])

  const filteredBins = bins.filter(bin => {
    const query = search.trim().toLowerCase()
    if (!query) return true
    return [
      bin.bin_code,
      bin.location_text,
      bin.city,
      bin.state,
      bin.category,
    ].some(value => value?.toLowerCase().includes(query))
  })

  const selectedBin = bins.find(bin => bin.id === selectedBinId) || null
  const selectedReadings = readings
    .filter(reading => reading.bin_id === selectedBinId)
    .slice(0, 40)
    .reverse()
    .map(reading => ({
      ...reading,
      timeLabel: new Date(reading.recorded_at).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    }))

  const criticalCount = bins.filter(bin => bin.fill_level >= 85).length
  const attentionCount = bins.filter(bin => bin.fill_level >= 65 && bin.fill_level < 85).length
  const normalCount = bins.length - criticalCount - attentionCount
  const averageFill = bins.length
    ? Math.round(bins.reduce((sum, bin) => sum + bin.fill_level, 0) / bins.length)
    : 0

  if (loading) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-500">
        <RefreshCw className="mx-auto mb-3 h-6 w-6 animate-spin text-saffron" />
        Loading smart-bin monitoring...
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-navy">Smart Bin Monitoring</h2>
          <p className="mt-1 text-sm text-gray-500">
            Indian city bin records with continuously simulated sensor readings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
            <Activity className="h-3.5 w-3.5" /> Hybrid demo
          </span>
          {userRole === 'municipality' ? (
            <button
              type="button"
              onClick={() => setSimulationEnabled(value => !value)}
              className="inline-flex items-center gap-2 rounded-lg bg-navy px-3 py-2 text-sm font-medium text-white hover:bg-navy/90"
            >
              {simulationEnabled ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {simulationEnabled ? 'Pause simulation' : 'Resume simulation'}
            </button>
          ) : (
            <span className="rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-600">
              Read-only monitoring
            </span>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <strong>Transparency notice:</strong> fill-level changes are simulated for demonstration. Bin locations and baseline details come from the records stored in your database; they are not verified live municipal sensor feeds.
      </div>

      {simulationError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {simulationError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total bins', value: bins.length, icon: Trash2, tone: 'text-navy bg-slate-100' },
          { label: 'Critical bins', value: criticalCount, icon: Radio, tone: 'text-red-700 bg-red-50' },
          { label: 'Need collection', value: attentionCount, icon: Signal, tone: 'text-amber-700 bg-amber-50' },
          { label: 'Average fill level', value: `${averageFill}%`, icon: TrendingUp, tone: 'text-emerald-700 bg-emerald-50' },
        ].map(card => {
          const Icon = card.icon
          return (
            <div key={card.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">{card.label}</p>
                <span className={`rounded-lg p-2 ${card.tone}`}><Icon className="h-4 w-4" /></span>
              </div>
              <p className="mt-2 text-2xl font-bold text-navy">{card.value}</p>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-semibold text-navy">Registered bins</h3>
              <p className="text-xs text-gray-500">{normalCount} normal · {attentionCount} attention · {criticalCount} critical</p>
            </div>
            <label className="relative block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search city, ward or bin..."
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-saffron sm:w-64"
              />
            </label>
          </div>
          <div className="max-h-[440px] overflow-auto">
            {filteredBins.length === 0 ? (
              <p className="p-6 text-center text-sm text-gray-500">No smart bins found.</p>
            ) : (
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="sticky top-0 bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Bin / Location</th>
                    <th className="px-4 py-3 font-semibold">Fill level</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredBins.map(bin => {
                    const status = fillStatus(bin.fill_level)
                    return (
                      <tr
                        key={bin.id}
                        onClick={() => setSelectedBinId(bin.id)}
                        className={`cursor-pointer transition hover:bg-saffron/5 ${selectedBinId === bin.id ? 'bg-saffron/5' : ''}`}
                      >
                        <td className="px-4 py-3">
                          <p className="font-semibold text-navy">{bin.bin_code || `BIN-${bin.id.slice(0, 6).toUpperCase()}`}</p>
                          <p className="mt-0.5 text-xs text-gray-500">{bin.location_text || 'Location not provided'}</p>
                          <p className="text-xs text-gray-400">{[bin.city, bin.state].filter(Boolean).join(', ')}</p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-20 overflow-hidden rounded-full bg-gray-100">
                              <div className={`h-full rounded-full ${bin.fill_level >= 85 ? 'bg-red-500' : bin.fill_level >= 65 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${bin.fill_level}%` }} />
                            </div>
                            <span className="font-semibold tabular-nums text-navy">{bin.fill_level}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-medium ${status.classes}`}>{status.label}</span></td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700">{sourceLabel(bin.data_source)}</span>
                          {bin.source_url && <a href={bin.source_url} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-blue-600 hover:underline">Source details</a>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-navy">Fill-level history</h3>
              <p className="text-xs text-gray-500">{selectedBin?.bin_code || 'Select a bin'} · recent readings</p>
            </div>
            <Database className="h-5 w-5 text-saffron" />
          </div>
          {selectedReadings.length > 0 ? (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={selectedReadings}>
                  <defs>
                    <linearGradient id="smartBinFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 10 }} minTickGap={24} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="fill_level" name="Fill level" stroke="#F59E0B" fill="url(#smartBinFill)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-[280px] flex-col items-center justify-center text-center text-sm text-gray-500">
              <Activity className="mb-2 h-8 w-8 text-gray-300" />
              No reading history yet. Start the simulation to generate readings.
            </div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-gray-100 pt-3 text-xs">
            <div><p className="text-gray-500">Last reading</p><p className="mt-1 font-medium text-navy">{formatTime(selectedBin?.last_reading_at || null)}</p></div>
            <div><p className="text-gray-500">Battery level</p><p className="mt-1 flex items-center gap-1 font-medium text-navy"><Battery className="h-3.5 w-3.5" />{selectedBin?.battery_level == null ? 'Not provided' : `${selectedBin.battery_level}%`}</p></div>
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
        <span className="inline-flex items-center gap-1.5"><Wifi className="h-3.5 w-3.5" /> Database updates via Supabase Realtime</span>
        <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> Dashboard refreshed: {formatTime(lastRefresh)}</span>
      </div>
    </div>
  )
}
