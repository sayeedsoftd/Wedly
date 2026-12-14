import { useCallback, useEffect, useState } from 'react'
import {
  BarChart3,
  CalendarCheck,
  Download,
  Eye,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import api, { getErrorMessage } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { Badge, Button, EmptyState } from '../common/UI'

export function RsvpManagerPanel({ invitations = [], onDataChanged }) {
  const toast = useToast()
  const [selectedInvId, setSelectedInvId] = useState('')
  const [rows, setRows] = useState([])
  const [summary, setSummary] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [meta, setMeta] = useState({ page: 1, total_pages: 1, total: 0 })
  const [loading, setLoading] = useState(false)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortBy, setSortBy] = useState('created_at')
  const [sortDir, setSortDir] = useState('desc')
  const [page, setPage] = useState(1)
  const [detailRow, setDetailRow] = useState(null)

  useEffect(() => {
    if (!selectedInvId && invitations.length > 0) {
      setSelectedInvId(String(invitations[0].id))
    }
  }, [invitations, selectedInvId])

  const loadRsvpData = useCallback(async () => {
    if (!selectedInvId) return
    setLoading(true)
    try {
      const [listRes, anaRes] = await Promise.all([
        api.get(`/invitations/${selectedInvId}/rsvp`, {
          params: {
            search: search.trim() || undefined,
            status: statusFilter,
            sort_by: sortBy,
            sort_dir: sortDir,
            page,
            page_size: 10,
          },
        }),
        api.get(`/invitations/${selectedInvId}/rsvp/analytics`),
      ])
      setRows(listRes.data?.data || [])
      setSummary(listRes.data?.summary || null)
      setMeta(listRes.data?.meta || { page: 1, total_pages: 1, total: 0 })
      setAnalytics(anaRes.data?.data || null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load RSVP data.'))
    } finally {
      setLoading(false)
    }
  }, [selectedInvId, search, statusFilter, sortBy, sortDir, page, toast])

  useEffect(() => {
    loadRsvpData()
  }, [loadRsvpData])

  const handleStatusChange = async (responseId, nextStatus) => {
    try {
      await api.put(`/invitations/${selectedInvId}/rsvp/${responseId}`, {
        attendance_status: nextStatus,
      })
      toast.success('Attendance status updated.')
      loadRsvpData()
      onDataChanged?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDelete = async (responseId) => {
    if (!window.confirm('Delete this RSVP response permanently?')) return
    try {
      await api.delete(`/invitations/${selectedInvId}/rsvp/${responseId}`)
      toast.info('RSVP response deleted.')
      if (detailRow?.id === responseId) setDetailRow(null)
      loadRsvpData()
      onDataChanged?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleExportCsv = () => {
    const headers = ['Guest Name', 'Email', 'Phone', 'Attendance', 'Guest Count', 'Dietary Preferences', 'Message', 'Submitted At']
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          r.guest_name,
          r.email || '',
          r.phone || '',
          r.attendance_status,
          r.num_attendees,
          (r.dietary_preferences || '').replaceAll('"', '""'),
          (r.message || '').replaceAll('"', '""'),
          r.created_at,
        ]
          .map((cell) => `"${cell}"`)
          .join(',')
      ),
    ]
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `wedly-rsvps-${selectedInvId}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const currentInv = invitations.find((i) => String(i.id) === selectedInvId)
  const currentEvents = currentInv?.events || []
  const resolveEventTitle = (evId) => currentEvents.find((e) => e.id === evId)?.title || `Event #${evId}`

  if (invitations.length === 0) {
    return (
      <EmptyState
        icon={CalendarCheck}
        title="No invitations yet"
        description="Create an invitation first to collect and manage RSVP responses."
      />
    )
  }

  const kpis = [
    { label: 'Total Responses', value: summary?.total_responses ?? analytics?.total_responses ?? 0 },
    { label: 'Accepted', value: summary?.accepted_responses ?? analytics?.accepted_responses ?? 0 },
    { label: 'Declined', value: summary?.declined_responses ?? analytics?.declined_responses ?? 0 },
    { label: 'Maybe', value: summary?.maybe_responses ?? analytics?.maybe_responses ?? 0 },
    { label: 'Expected Guests', value: summary?.total_expected_guests ?? analytics?.total_expected_guests ?? 0 },
  ]

  const dist = analytics?.attendance_distribution || []
  const maxDistCount = Math.max(1, ...dist.map((d) => d.count || 0))
  const timeline = analytics?.responses_over_time || []
  const maxTimeline = Math.max(1, ...timeline.map((t) => t.total || 0))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">RSVP Management &amp; Analytics</h1>
          <p className="text-sm text-[#6E5A60]">Manage responses, dietary notes, and real attendance insights.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedInvId}
            onChange={(e) => {
              setSelectedInvId(e.target.value)
              setPage(1)
            }}
            className="px-4 py-2 rounded-full border border-[#C6A15B]/45 bg-white text-xs font-semibold text-[#352A29]"
          >
            {invitations.map((inv) => (
              <option key={inv.id} value={String(inv.id)}>{inv.title}</option>
            ))}
          </select>
          {rows.length > 0 && (
            <Button size="sm" variant="outline" onClick={handleExportCsv}>
              <Download className="w-3.5 h-3.5" /> Export CSV
            </Button>
          )}
        </div>
      </div>

      {/* KPI STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl bg-white border border-[#2A1B20]/8 p-4 shadow-card">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A5C66]">{k.label}</p>
            <p className="font-serif text-2xl font-bold text-[#2A1B20] mt-1">{k.value}</p>
          </div>
        ))}
      </div>

      {/* REAL ANALYTICS CHARTS */}
      {analytics && analytics.total_responses > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Attendance Distribution Chart */}
          <div className="rounded-3xl bg-white border border-[#2A1B20]/8 p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold text-[#2A1B20] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#782B3A]" /> Attendance Distribution
              </h2>
              <span className="text-[11px] text-[#7A5C66]">
                {analytics.total_expected_guests} expected guests
              </span>
            </div>
            <div className="space-y-3">
              {dist.map((item) => {
                const pct = Math.round(((item.count || 0) / maxDistCount) * 100)
                const barColor =
                  item.status === 'accepts'
                    ? '#15803d'
                    : item.status === 'declines'
                      ? '#be123c'
                      : '#b45309'
                return (
                  <div key={item.status} className="space-y-1 text-xs">
                    <div className="flex justify-between font-medium">
                      <span>{item.label}</span>
                      <span className="text-[#6E5A60]">{item.count} responses · {item.guests} guests</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F3E5C9]/45 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${item.count ? Math.max(8, pct) : 0}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Responses Over Time Chart */}
          <div className="rounded-3xl bg-white border border-[#2A1B20]/8 p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold text-[#2A1B20] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#782B3A]" /> Responses Over Time
              </h2>
              <span className="text-[11px] text-[#7A5C66]">Daily activity</span>
            </div>
            <div className="flex items-end gap-2 h-32 pt-4">
              {timeline.slice(-10).map((pt) => {
                const hPct = Math.round((pt.total / maxTimeline) * 100)
                return (
                  <div key={pt.date} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <span className="text-[10px] font-semibold text-[#5C1F30]">{pt.total}</span>
                    <div className="w-full max-w-[32px] h-20 flex items-end bg-[#FFF9F1] rounded-t-lg overflow-hidden border border-[#C6A15B]/25">
                      <div
                        className="w-full bg-[#782B3A] rounded-t-md transition-all"
                        style={{ height: `${Math.max(12, hPct)}%` }}
                        title={`${pt.date}: ${pt.total} response(s)`}
                      />
                    </div>
                    <span className="text-[9px] text-[#7A5C66] truncate max-w-full">{pt.date.slice(5)}</span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Event-specific breakdown */}
          {Array.isArray(analytics.event_breakdown) &&
            analytics.event_breakdown.some((ev) => ev.accepts + ev.declines + ev.maybe > 0) && (
              <div className="lg:col-span-2 rounded-3xl bg-white border border-[#2A1B20]/8 p-5 shadow-card space-y-3">
                <h2 className="font-serif text-base font-bold text-[#2A1B20]">Event-Specific Attendance</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {analytics.event_breakdown.map((ev) => (
                    <div key={ev.event_id} className="rounded-2xl border border-[#C6A15B]/35 bg-[#FFF9F1] p-3.5 text-xs space-y-1">
                      <p className="font-semibold text-[#352A29] truncate">{ev.title}</p>
                      <p className="text-[10px] uppercase tracking-wider text-[#9F7C3B]">{ev.event_type}</p>
                      <p className="text-[#5F4B52] pt-1">
                        Accepted: <strong>{ev.accepts}</strong> ({ev.expected_guests} guests) · Maybe: {ev.maybe} · Declined: {ev.declines}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>
      )}

      {/* FILTER / SEARCH / SORT BAR */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-[#7A5C66] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search name, email, phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="w-full pl-9 pr-4 py-2 rounded-full border border-[#2A1B20]/15 bg-white text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setPage(1)
          }}
          className="px-4 py-2 rounded-full border border-[#2A1B20]/15 bg-white text-xs font-medium"
        >
          <option value="all">All Statuses</option>
          <option value="accepts">Accepted</option>
          <option value="maybe">Maybe</option>
          <option value="declines">Declined</option>
        </select>
        <select
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [col, dir] = e.target.value.split(':')
            setSortBy(col)
            setSortDir(dir)
            setPage(1)
          }}
          className="px-4 py-2 rounded-full border border-[#2A1B20]/15 bg-white text-xs font-medium"
        >
          <option value="created_at:desc">Newest First</option>
          <option value="created_at:asc">Oldest First</option>
          <option value="guest_name:asc">Name (A-Z)</option>
          <option value="num_attendees:desc">Largest Party First</option>
        </select>
      </div>

      {/* RESPONSE TABLE */}
      {loading ? (
        <div className="rounded-3xl bg-white p-10 text-center text-xs text-[#7A5C66]">Loading RSVP responses...</div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No matching RSVP responses"
          description="Published invitation responses will appear here once guests submit their RSVP."
        />
      ) : (
        <div className="rounded-3xl bg-white border border-[#2A1B20]/8 overflow-x-auto shadow-card">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#FBF8F3] border-b border-[#2A1B20]/8 text-[11px] uppercase tracking-wider text-[#7A5C66]">
              <tr>
                <th className="px-4 py-3.5">Guest Name</th>
                <th className="px-4 py-3.5">Contact</th>
                <th className="px-4 py-3.5">Attendance</th>
                <th className="px-4 py-3.5">Count</th>
                <th className="px-4 py-3.5">Message / Dietary</th>
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A1B20]/6">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#FFF9F1]/60">
                  <td className="px-4 py-3.5 font-semibold text-[#2A1B20]">{r.guest_name}</td>
                  <td className="px-4 py-3.5 text-xs text-[#6E5A60]">
                    <div>{r.email || '—'}</div>
                    <div>{r.phone || ''}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={r.attendance_status}
                      onChange={(e) => handleStatusChange(r.id, e.target.value)}
                      className="px-2.5 py-1 rounded-full border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs font-semibold"
                    >
                      <option value="accepts">Accepts</option>
                      <option value="maybe">Maybe</option>
                      <option value="declines">Declines</option>
                    </select>
                  </td>
                  <td className="px-4 py-3.5 font-semibold">{r.num_attendees}</td>
                  <td className="px-4 py-3.5 text-xs text-[#5F4B52] max-w-[200px]">
                    <p className="truncate">{r.message || '—'}</p>
                    {r.dietary_preferences && (
                      <p className="text-[10px] text-[#782B3A] truncate">Diet: {r.dietary_preferences}</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#7A5C66] whitespace-nowrap">
                    {new Date(r.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setDetailRow(r)}
                      className="p-1.5 rounded-lg hover:bg-[#F3E5C9]/50 text-[#5C1F30] mr-1"
                      title="View details"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(r.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
                      title="Delete response"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {meta.total_pages > 1 && (
            <div className="px-4 py-3 border-t border-[#2A1B20]/8 flex items-center justify-between text-xs">
              <span className="text-[#7A5C66]">
                Page {meta.page} of {meta.total_pages} ({meta.total} total)
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Prev
                </Button>
                <Button size="sm" variant="outline" disabled={page >= meta.total_pages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* RESPONSE DETAILS MODAL */}
      {detailRow && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={() => setDetailRow(null)}>
          <div className="bg-[#FFFDF9] rounded-3xl max-w-md w-full p-6 border border-[#C6A15B]/45 shadow-editorial space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-[#352A29]">{detailRow.guest_name}</h3>
              <button type="button" onClick={() => setDetailRow(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="text-xs space-y-2 text-[#4A383E]">
              <p><strong>Attendance:</strong> <Badge>{detailRow.attendance_status}</Badge></p>
              <p><strong>Guests:</strong> {detailRow.num_attendees}</p>
              <p><strong>Email:</strong> {detailRow.email || 'Not provided'}</p>
              <p><strong>Phone:</strong> {detailRow.phone || 'Not provided'}</p>
              <p><strong>Dietary Preferences:</strong> {detailRow.dietary_preferences || 'None specified'}</p>
              <p><strong>Message:</strong> {detailRow.message || 'No message'}</p>
              <p><strong>Submitted:</strong> {new Date(detailRow.created_at).toLocaleString()}</p>
              {Array.isArray(detailRow.event_attendances) && detailRow.event_attendances.length > 0 && (
                <div className="pt-2 border-t border-[#C6A15B]/25 space-y-1">
                  <p className="font-semibold text-[#782B3A]">Event-Specific Responses</p>
                  {detailRow.event_attendances.map((ea) => (
                    <p key={ea.id}>
                      {resolveEventTitle(ea.event_id)}: <strong>{ea.attendance_status}</strong> ({ea.num_attendees})
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
