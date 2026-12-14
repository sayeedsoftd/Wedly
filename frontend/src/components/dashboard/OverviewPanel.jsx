import { Link } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileEdit,
  LayoutGrid,
  Mail,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react'
import { Badge, Button, EmptyState } from '../common/UI'
import { InvitationPageCanvas } from '../invitation/InvitationPageCanvas'

export function OverviewPanel({
  overview,
  activity = [],
  onSwitchTab,
}) {
  const kpiCards = [
    { label: 'Total Invitations', value: overview?.total_invitations || 0, icon: Mail },
    { label: 'Published', value: overview?.published_invitations || 0, icon: CheckCircle2 },
    { label: 'Drafts', value: overview?.draft_invitations || 0, icon: FileEdit },
    { label: 'Total Visits', value: overview?.total_visitors || 0, icon: Eye },
    { label: 'RSVP Responses', value: overview?.total_rsvp_responses || 0, icon: CalendarCheck },
    { label: 'Accepted Guests', value: overview?.accepted_guests || 0, icon: Users },
    { label: 'Pending / Maybe', value: overview?.pending_responses || 0, icon: Clock },
  ]

  const charts = overview?.charts || {}
  const invSeries = charts.invitations_over_time || []
  const visitSeries = charts.visits_over_time || []
  const rsvpDist = charts.rsvp_distribution || []
  const guestAttendance = charts.guest_attendance || []

  const recentInvitations = overview?.recent_invitations || []
  const recentlyEdited = overview?.recently_edited || []
  const recentRsvps = overview?.recent_rsvps || []

  return (
    <div className="space-y-8">
      {/* HEADER + QUICK ACTIONS */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#352A29]">Couple Studio Overview</h1>
          <p className="text-sm text-[#6E5B58] mt-1">
            Real-time metrics across your wedding invitations, visits, RSVPs, and guest wishes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => onSwitchTab('gallery')}>
            <LayoutGrid className="w-3.5 h-3.5" /> Templates
          </Button>
          <Button size="sm" variant="outline" onClick={() => onSwitchTab('guests')}>
            <Users className="w-3.5 h-3.5" /> Guest List
          </Button>
          <Button size="sm" onClick={() => onSwitchTab('create')}>
            <Plus className="w-3.5 h-3.5" /> Create Invitation
          </Button>
        </div>
      </div>

      {/* KPI GRID */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3.5">
        {kpiCards.map((c) => {
          const Icon = c.icon
          return (
            <div key={c.label} className="rounded-2xl bg-white border border-[#C6A15B]/25 p-4 shadow-card space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7A5C66]">{c.label}</span>
                <Icon className="w-4 h-4 text-[#782B3A]" />
              </div>
              <p className="font-serif text-2xl font-bold text-[#352A29]">{c.value}</p>
            </div>
          )
        })}
      </div>

      {/* REAL DATA CHARTS GRID (4 CHARTS) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* 1. Invitations Created Over Time */}
        <MiniBarChartCard
          title="Invitations Created Over Time"
          subtitle={`${overview?.total_invitations || 0} total created`}
          series={invSeries}
          barColor="#782B3A"
          emptyText="Create your first invitation to see creation history."
        />

        {/* 2. Invitation Visits */}
        <MiniBarChartCard
          title="Invitation Visits"
          subtitle={`${overview?.unique_visitors || 0} unique visitors (${overview?.device_breakdown?.mobile || 0} mobile · ${overview?.device_breakdown?.desktop || 0} desktop)`}
          series={visitSeries}
          barColor="#C6A15B"
          emptyText="Published invitation visits will appear here."
        />

        {/* 3. RSVP Distribution */}
        <div className="rounded-3xl bg-white border border-[#C6A15B]/25 p-5 shadow-card space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-base font-bold text-[#352A29] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#782B3A]" /> RSVP Distribution
            </h2>
            <span className="text-[11px] text-[#6E5B58]">{overview?.total_rsvp_responses || 0} responses</span>
          </div>
          {(overview?.total_rsvp_responses || 0) === 0 ? (
            <p className="text-xs text-[#6E5B58] py-4">No RSVP responses recorded yet.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {rsvpDist.map((item) => {
                const maxVal = Math.max(1, ...rsvpDist.map((d) => d.count || 0))
                const widthPct = Math.round(((item.count || 0) / maxVal) * 100)
                const color =
                  item.status === 'accepts' ? '#15803d' : item.status === 'declines' ? '#be123c' : '#b45309'
                return (
                  <div key={item.status} className="space-y-1">
                    <div className="flex justify-between font-medium">
                      <span>{item.label}</span>
                      <span className="text-[#6E5B58]">{item.count} ({item.guests} guests)</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F3E5C9]/45 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${item.count ? Math.max(8, widthPct) : 0}%`, backgroundColor: color }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* 4. Guest Attendance Statistics */}
        <div className="rounded-3xl bg-white border border-[#C6A15B]/25 p-5 shadow-card space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-base font-bold text-[#352A29] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#782B3A]" /> Guest Attendance Statistics
            </h2>
            <span className="text-[11px] text-[#6E5B58]">{overview?.total_manual_guests || 0} listed guests</span>
          </div>
          {(overview?.total_rsvp_responses || 0) === 0 ? (
            <p className="text-xs text-[#6E5B58] py-4">Guest headcounts appear once RSVPs arrive.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {guestAttendance.map((item) => {
                const maxVal = Math.max(1, ...guestAttendance.map((d) => d.count || 0))
                const widthPct = Math.round(((item.count || 0) / maxVal) * 100)
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between font-medium">
                      <span>{item.label}</span>
                      <span className="font-semibold text-[#782B3A]">{item.count} seats</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F3E5C9]/45 overflow-hidden">
                      <div className="h-full rounded-full bg-[#782B3A]" style={{ width: `${item.count ? Math.max(8, widthPct) : 0}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* RECENT & RECENTLY EDITED INVITATIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-[#352A29]">Recent Invitations</h2>
            <button type="button" onClick={() => onSwitchTab('invitations')} className="text-xs font-semibold text-[#782B3A] hover:underline">
              Manage All
            </button>
          </div>
          {recentInvitations.length === 0 ? (
            <EmptyState
              title="No invitations yet"
              description="Start designing your free digital wedding invitation in minutes."
              action={<Button size="sm" onClick={() => onSwitchTab('create')}>Create Invitation</Button>}
            />
          ) : (
            <div className="space-y-2.5">
              {recentInvitations.map((inv) => (
                <CompactInvRow key={inv.id} inv={inv} subtitle={`Created ${new Date(inv.created_at).toLocaleDateString()}`} />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-[#352A29]">Recently Edited</h2>
            <button type="button" onClick={() => onSwitchTab('invitations')} className="text-xs font-semibold text-[#782B3A] hover:underline">
              Open Studio
            </button>
          </div>
          {recentlyEdited.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#C6A15B]/25 p-6 text-xs text-[#6E5B58] text-center">
              Your recently edited invitations will appear here.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentlyEdited.map((inv) => (
                <CompactInvRow key={inv.id} inv={inv} subtitle={`Edited ${new Date(inv.updated_at).toLocaleDateString()}`} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RECENT RSVP RESPONSES & RECENT ACTIVITY FEED */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-white border border-[#C6A15B]/25 p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-[#352A29] flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-[#782B3A]" /> Recent RSVP Responses
            </h2>
            <button type="button" onClick={() => onSwitchTab('rsvps')} className="text-xs font-semibold text-[#782B3A] hover:underline">
              View All
            </button>
          </div>
          {recentRsvps.length === 0 ? (
            <p className="text-xs text-[#6E5B58] py-3">No RSVP responses received yet.</p>
          ) : (
            <div className="divide-y divide-[#2A1B20]/6 text-xs">
              {recentRsvps.map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#352A29] truncate">{r.guest_name}</p>
                    <p className="text-[11px] text-[#6E5B58] truncate">{r.invitation_title}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={r.attendance_status === 'accepts' ? 'success' : r.attendance_status === 'declines' ? 'danger' : 'warning'}>
                      {r.attendance_status} ({r.num_attendees})
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl bg-white border border-[#C6A15B]/25 p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-[#352A29] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#782B3A]" /> Recent Activity
            </h2>
            <span className="text-[11px] text-[#6E5B58]">Live account timeline</span>
          </div>
          {activity.length === 0 ? (
            <p className="text-xs text-[#6E5B58] py-3">Your account activity will appear as you build invitations.</p>
          ) : (
            <div className="divide-y divide-[#2A1B20]/6 text-xs max-h-64 overflow-y-auto pr-1 custom-scrollbar">
              {activity.slice(0, 10).map((act) => (
                <div key={act.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#352A29] flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-[#C6A15B] shrink-0" />
                      {act.title}
                    </p>
                    <p className="text-[11px] text-[#6E5B58] line-clamp-1 mt-0.5">{act.description}</p>
                  </div>
                  <span className="text-[10px] text-[#7A5C66] shrink-0">
                    {new Date(act.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function MiniBarChartCard({ title, subtitle, series = [], barColor = '#782B3A', emptyText }) {
  const maxCount = Math.max(1, ...series.map((s) => s.count || 0))
  return (
    <div className="rounded-3xl bg-white border border-[#C6A15B]/25 p-5 shadow-card space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-base font-bold text-[#352A29]">{title}</h2>
        <span className="text-[11px] text-[#6E5B58]">{subtitle}</span>
      </div>
      {series.length === 0 ? (
        <p className="text-xs text-[#6E5B58] py-4">{emptyText}</p>
      ) : (
        <div className="flex items-end gap-2 h-28 pt-2">
          {series.slice(-10).map((pt) => {
            const pct = Math.round(((pt.count || 0) / maxCount) * 100)
            return (
              <div key={pt.date} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                <span className="text-[10px] font-semibold text-[#352A29]">{pt.count}</span>
                <div className="w-full max-w-[28px] h-16 flex items-end rounded-t-md bg-[#FFF9F1] border border-[#C6A15B]/25 overflow-hidden">
                  <div className="w-full rounded-t-sm" style={{ height: `${Math.max(12, pct)}%`, backgroundColor: barColor }} />
                </div>
                <span className="text-[9px] text-[#6E5B58] truncate max-w-full">{pt.date.slice(5)}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function CompactInvRow({ inv, subtitle }) {
  return (
    <div className="rounded-2xl bg-white border border-[#C6A15B]/25 p-3 flex items-center justify-between gap-3 shadow-card">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-12 shrink-0">
          <InvitationPageCanvas
            compact
            invitation={inv}
            page={{ page_type: 'cover', content_json: {} }}
            className="aspect-[3/4]"
          />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-serif text-sm font-bold text-[#352A29] truncate">
              {inv.groom_name} &amp; {inv.bride_name}
            </p>
            <Badge variant={inv.status === 'published' ? 'success' : 'default'}>{inv.status}</Badge>
          </div>
          <p className="text-[11px] text-[#6E5B58] truncate">{subtitle} · {inv.views_count || 0} visits</p>
        </div>
      </div>
      <Link to={`/editor/${inv.id}`}>
        <Button size="sm" variant="outline">
          <Edit3 className="w-3.5 h-3.5" /> Edit
        </Button>
      </Link>
    </div>
  )
}
