'use client'

import { useState, useEffect } from 'react'
import { Search, Filter, Image as ImageIcon, MapPin, Calendar, AlertCircle, CheckCircle2, Clock, XCircle, MoreHorizontal, Loader2, Info } from 'lucide-react'
import { useLanguage } from '@/lib/i18n'
import { createClient } from '@/lib/supabase/client'
import type { Complaint, Profile, WasteCategory } from '@/lib/types'

interface ComplaintWithRelations extends Complaint {
  profiles?: Profile
  waste_categories?: WasteCategory
}

const statusConfig = {
  pending: { label: 'Pending', color: 'bg-saffron/10 text-saffron border-saffron/20', icon: Clock },
  viewed: { label: 'Viewed', color: 'bg-blue/10 text-blue border-blue/20', icon: AlertCircle },
  in_progress: { label: 'In Progress', color: 'bg-blue/10 text-blue border-blue/20', icon: AlertCircle },
  resolved: { label: 'Resolved', color: 'bg-green/10 text-green border-green/20', icon: CheckCircle2 },
  rejected: { label: 'Rejected', color: 'bg-red/10 text-red border-red/20', icon: XCircle },
} as const

const allStatuses = ['pending', 'viewed', 'in_progress', 'resolved', 'rejected'] as const

export default function MonitorComplaintsPage() {
  const { t, locale } = useLanguage()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'viewed' | 'in_progress' | 'resolved' | 'rejected'>('all')
  const [complaints, setComplaints] = useState<ComplaintWithRelations[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const supabase = createClient()

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }

  const getLocationText = (complaint: ComplaintWithRelations) => {
    return complaint.location_text || complaint.address || complaint.city || 'Unknown location'
  }

  const getCategoryName = (complaint: ComplaintWithRelations) => {
    if (complaint.waste_categories?.name) return complaint.waste_categories.name
    if (complaint.ai_category) return complaint.ai_category
    return 'Unknown'
  }

  const getCitizenName = (complaint: ComplaintWithRelations) => {
    return complaint.profiles?.full_name || 'Unknown Citizen'
  }

  const getTrackingId = (complaint: ComplaintWithRelations) => {
    return complaint.tracking_id || complaint.id.slice(-8).toUpperCase()
  }

  useEffect(() => {
    const fetchComplaints = async () => {
      setLoading(true)
      setError(null)
      
      try {
        const { data, error: fetchError } = await supabase
          .from('complaints')
          .select(`
            *,
            profiles!complaints_user_id_fkey (full_name),
            waste_categories!complaints_category_id_fkey (name)
          `)
          .order('created_at', { ascending: false })

        if (fetchError) {
          console.error('Error fetching complaints:', fetchError)
          setError(fetchError.message)
          setComplaints([])
        } else {
          setComplaints(data as ComplaintWithRelations[] || [])
        }
      } catch (err) {
        console.error('Unexpected error fetching complaints:', err)
        setError('Failed to load complaints')
        setComplaints([])
      } finally {
        setLoading(false)
      }
    }

    fetchComplaints()
  }, [])

  const filteredComplaints = complaints.filter(complaint => {
    const matchesSearch = searchQuery === '' || 
      complaint.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      complaint.tracking_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      getLocationText(complaint).toLowerCase().includes(searchQuery.toLowerCase()) ||
      getCitizenName(complaint).toLowerCase().includes(searchQuery.toLowerCase())
    
    const matchesStatus = statusFilter === 'all' || complaint.status === statusFilter
    
    return matchesSearch && matchesStatus
  })

  const statusCounts = allStatuses.reduce((acc, status) => {
    acc[status] = complaints.filter(c => c.status === status).length
    return acc
  }, {} as Record<string, number>)

  return (
    <div className="flex-1 pt-2 sm:pt-3 lg:pt-4 px-3 sm:px-4 lg:px-6 pb-6 min-w-0 monitor-scrollbar">
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-navy mb-1">Complaints</h1>
        <p className="text-gray-600 monitor-text-sm">View and manage reported waste complaints.</p>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        {allStatuses.map((status) => {
          const config = statusConfig[status]
          const Icon = config.icon
          return (
            <div key={status} className="bg-white rounded-lg border p-4 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <Icon className={`w-4.5 h-4.5 ${config.color.replace('bg-', '').replace('/10 text-', '').replace(' border-', '')}`} />
                <span className="font-semibold text-navy monitor-text-sm">{t(`complaints.status.${status}`) || config.label}</span>
              </div>
              <div className="text-center py-2">
                <p className="text-3xl font-bold text-navy">{statusCounts[status] || 0}</p>
                <p className="monitor-text-xs text-gray-500">{t('complaints.status.countLabel') || 'Count'}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('complaints.searchPlaceholder') || 'Search complaints...'}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-saffron focus:border-saffron transition-colors monitor-text-sm"
          />
        </div>
        <div className="relative sm:w-[200px]">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="w-full pl-10 pr-10 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-saffron focus:border-saffron transition-colors monitor-text-sm appearance-none bg-white"
          >
            <option value="all">{t('complaints.filter.all') || 'All Status'}</option>
            <option value="pending">{t('complaints.status.pending') || 'Pending'}</option>
            <option value="viewed">{t('complaints.status.viewed') || 'Viewed'}</option>
            <option value="in_progress">{t('complaints.status.in_progress') || 'In Progress'}</option>
            <option value="resolved">{t('complaints.status.resolved') || 'Resolved'}</option>
            <option value="rejected">{t('complaints.status.rejected') || 'Rejected'}</option>
          </select>
        </div>
      </div>

      {/* Complaints Section Header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-navy">All Complaints</h2>
        <span className="monitor-text-sm text-gray-500">
          {filteredComplaints.length} {t('complaints.totalLabel') || 'complaints'}
        </span>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-saffron animate-spin" />
            <p className="text-gray-500 monitor-text-sm">{t('complaints.loading') || 'Loading complaints...'}</p>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <div className="flex items-center justify-center py-16">
          <div className="flex flex-col items-center gap-3 text-center max-w-md">
            <Info className="w-8 h-8 text-red-500" />
            <p className="text-red-600 font-medium">{t('complaints.error.title') || 'Failed to load complaints'}</p>
            <p className="text-gray-500 monitor-text-sm">{error}</p>
          </div>
        </div>
      )}

      {/* Complaints List */}
      {!loading && !error && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {filteredComplaints.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <ImageIcon className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="font-semibold text-navy mb-1">{t('complaints.empty.title') || 'No complaints to display yet'}</h3>
              <p className="text-gray-500 monitor-text-sm max-w-md">
                {statusFilter !== 'all' 
                  ? (t('complaints.empty.filtered') || 'No complaints match the selected status filter.')
                  : (searchQuery 
                      ? (t('complaints.empty.searched') || 'No complaints match your search.')
                      : (t('complaints.empty.description') || 'When complaints are submitted, they will appear here with photos, details, location, date, and status.'))
                }
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              {/* Scrollable Complaints List */}
              <div className="overflow-y-auto max-h-[calc(100vh-320px)] sm:max-h-[calc(100vh-300px)] lg:max-h-[calc(100vh-280px)]">
                <div className="divide-y divide-gray-100">
                  {filteredComplaints.map((complaint) => {
                    const config = statusConfig[complaint.status]
                    const StatusIcon = config.icon
                    return (
                      <div key={complaint.id} className="p-4 sm:p-5 hover:bg-gray-50 transition-colors">
                        <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr_auto] gap-4 items-start">
                          {/* Photo Thumbnail */}
                          <div className="w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0">
                            {complaint.image_url ? (
                              <img
                                src={complaint.image_url}
                                alt={complaint.description || 'Complaint photo'}
                                className="w-full h-full object-cover rounded-lg border border-gray-200"
                              />
                            ) : (
                              <div className="w-full h-full bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-center">
                                <ImageIcon className="w-8 h-8 text-gray-400" />
                              </div>
                            )}
                          </div>

                          {/* Complaint Details */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <h4 className="font-semibold text-navy truncate">
                                {complaint.tracking_id ? `Tracking: ${complaint.tracking_id}` : `ID: ${complaint.id.slice(-8).toUpperCase()}`}
                              </h4>
                              <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${config.color}`}>
                                <StatusIcon className="w-3 h-3" />
                                {config.label}
                              </span>
                            </div>
                            <p className="font-medium text-navy mb-1">{getCategoryName(complaint)}</p>
                            <p className="text-gray-600 monitor-text-sm mb-2 line-clamp-2">{complaint.description || 'No description'}</p>
                            <div className="flex flex-wrap items-center gap-3 monitor-text-xs text-gray-500">
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {getLocationText(complaint)}
                              </span>
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {formatDate(complaint.created_at)}
                              </span>
                              <span className="flex items-center gap-1">
                                <span className="w-3 h-3">👤</span>
                                {getCitizenName(complaint)}
                              </span>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex flex-col items-end gap-2 sm:w-auto">
                            <button className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-navy transition-colors">
                              <MoreHorizontal className="w-4.5 h-4.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}