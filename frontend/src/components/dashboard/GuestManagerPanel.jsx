import { useCallback, useEffect, useState } from 'react'
import {
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import api, { getErrorMessage } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { Badge, Button, EmptyState } from '../common/UI'

const EMPTY_GUEST = {
  name: '',
  email: '',
  phone: '',
  group_name: 'Family',
  max_guests: 1,
  invitation_status: 'not_invited',
  rsvp_status: 'pending',
  dietary_preferences: '',
  notes: '',
}

export function GuestManagerPanel({ invitations = [] }) {
  const toast = useToast()
  const [selectedInvId, setSelectedInvId] = useState('')
  const [guests, setGuests] = useState([])
  const [groups, setGroups] = useState([])
  const [summary, setSummary] = useState(null)
  const [meta, setMeta] = useState({ page: 1, total_pages: 1, total: 0 })
  const [loading, setLoading] = useState(false)

  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('all')
  const [rsvpFilter, setRsvpFilter] = useState('all')
  const [page, setPage] = useState(1)

  const [showGuestModal, setShowGuestModal] = useState(false)
  const [editingGuestId, setEditingGuestId] = useState(null)
  const [guestForm, setGuestForm] = useState(EMPTY_GUEST)
  const [savingGuest, setSavingGuest] = useState(false)

  const [newGroupName, setNewGroupName] = useState('')
  const [detailGuest, setDetailGuest] = useState(null)

  const [showImportModal, setShowImportModal] = useState(false)
  const [csvText, setCsvText] = useState('')
  const [csvFile, setCsvFile] = useState(null)
  const [importing, setImporting] = useState(false)

  useEffect(() => {
    if (!selectedInvId && invitations.length > 0) {
      setSelectedInvId(String(invitations[0].id))
    }
  }, [invitations, selectedInvId])

  const loadGuests = useCallback(async () => {
    if (!selectedInvId) return
    setLoading(true)
    try {
      const res = await api.get(`/invitations/${selectedInvId}/guests`, {
        params: {
          search: search.trim() || undefined,
          group_name: groupFilter,
          rsvp_status: rsvpFilter,
          page,
          page_size: 15,
        },
      })
      setGuests(res.data?.data || [])
      setGroups(res.data?.groups || [])
      setSummary(res.data?.summary || null)
      setMeta(res.data?.meta || { page: 1, total_pages: 1, total: 0 })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load guest list.'))
    } finally {
      setLoading(false)
    }
  }, [selectedInvId, search, groupFilter, rsvpFilter, page, toast])

  useEffect(() => {
    loadGuests()
  }, [loadGuests])

  const openAddModal = () => {
    setEditingGuestId(null)
    setGuestForm(EMPTY_GUEST)
    setShowGuestModal(true)
  }

  const openEditModal = (g) => {
    setEditingGuestId(g.id)
    setGuestForm({
      name: g.name || '',
      email: g.email || '',
      phone: g.phone || '',
      group_name: g.group_name || 'Other',
      max_guests: g.max_guests || 1,
      invitation_status: g.invitation_status || 'not_invited',
      rsvp_status: g.rsvp_status || 'pending',
      dietary_preferences: g.dietary_preferences || '',
      notes: g.notes || '',
    })
    setShowGuestModal(true)
  }

  const handleSaveGuest = async (e) => {
    e.preventDefault()
    setSavingGuest(true)
    const payload = {
      ...guestForm,
      email: guestForm.email.trim() || null,
      phone: guestForm.phone.trim() || null,
      max_guests: Number(guestForm.max_guests) || 1,
      dietary_preferences: guestForm.dietary_preferences.trim() || null,
      notes: guestForm.notes.trim() || null,
    }
    try {
      if (editingGuestId) {
        await api.put(`/invitations/${selectedInvId}/guests/${editingGuestId}`, payload)
        toast.success('Guest updated.')
      } else {
        await api.post(`/invitations/${selectedInvId}/guests`, payload)
        toast.success('Guest added.')
      }
      setShowGuestModal(false)
      loadGuests()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSavingGuest(false)
    }
  }

  const handleDeleteGuest = async (guestId) => {
    if (!window.confirm('Remove this guest from your list?')) return
    try {
      await api.delete(`/invitations/${selectedInvId}/guests/${guestId}`)
      toast.info('Guest removed.')
      loadGuests()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleCreateGroup = async (e) => {
    e.preventDefault()
    if (!newGroupName.trim()) return
    try {
      await api.post(`/invitations/${selectedInvId}/guest-groups`, { name: newGroupName.trim() })
      setNewGroupName('')
      toast.success('Group added.')
      loadGuests()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleExportCsv = async () => {
    try {
      const res = await api.get(`/invitations/${selectedInvId}/guests/export-csv`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `wedly-guests-${selectedInvId}.csv`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not export CSV.'))
    }
  }

  const handleImportCsv = async (e) => {
    e.preventDefault()
    if (!csvFile && !csvText.trim()) {
      toast.error('Upload a CSV file or paste CSV rows.')
      return
    }
    setImporting(true)
    try {
      let res
      if (csvFile) {
        const fd = new FormData()
        fd.append('file', csvFile)
        res = await api.post(`/invitations/${selectedInvId}/guests/import-csv`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      } else {
        res = await api.post(`/invitations/${selectedInvId}/guests/import-csv`, { csv_text: csvText })
      }
      const d = res.data?.data
      toast.success(`Imported ${d?.imported_count || 0} guest(s)${d?.skipped_count ? ` (${d.skipped_count} skipped)` : ''}.`)
      setShowImportModal(false)
      setCsvText('')
      setCsvFile(null)
      loadGuests()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setImporting(false)
    }
  }

  if (invitations.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No invitations yet"
        description="Create an invitation first to build and manage your wedding guest list."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Guest List Management</h1>
          <p className="text-sm text-[#6E5A60]">Organize invited guests by group, track invitations, and import/export CSVs.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedInvId}
            onChange={(e) => {
              setSelectedInvId(e.target.value)
              setPage(1)
            }}
            className="px-4 py-2 rounded-full border border-[#C6A15B]/45 bg-white text-xs font-semibold"
          >
            {invitations.map((inv) => (
              <option key={inv.id} value={String(inv.id)}>{inv.title}</option>
            ))}
          </select>
          <Button size="sm" variant="outline" onClick={() => setShowImportModal(true)}>
            <Upload className="w-3.5 h-3.5" /> Import CSV
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" /> Export CSV
          </Button>
          <Button size="sm" onClick={openAddModal}>
            <Plus className="w-3.5 h-3.5" /> Add Guest
          </Button>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total Guests', val: summary?.total_guests || 0 },
          { label: 'Planned Seats', val: summary?.total_seats || 0 },
          { label: 'Invited', val: summary?.invited_count || 0 },
          { label: 'Accepted', val: summary?.accepted_count || 0 },
          { label: 'Pending RSVP', val: summary?.pending_count || 0 },
        ].map((c) => (
          <div key={c.label} className="rounded-2xl bg-white border border-[#2A1B20]/8 p-4 shadow-card">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A5C66]">{c.label}</p>
            <p className="font-serif text-2xl font-bold text-[#2A1B20] mt-1">{c.val}</p>
          </div>
        ))}
      </div>

      {/* GUEST GROUPS & FILTERS */}
      <div className="rounded-3xl bg-white border border-[#2A1B20]/8 p-4 shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setGroupFilter('all')
                setPage(1)
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                groupFilter === 'all' ? 'bg-[#782B3A] text-white border-[#782B3A]' : 'bg-[#FFF9F1] border-[#C6A15B]/40'
              }`}
            >
              All Groups
            </button>
            {groups.map((gr) => (
              <button
                key={gr.id}
                type="button"
                onClick={() => {
                  setGroupFilter(gr.name)
                  setPage(1)
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                  groupFilter === gr.name ? 'bg-[#782B3A] text-white border-[#782B3A]' : 'bg-[#FFF9F1] border-[#C6A15B]/40'
                }`}
              >
                {gr.name}
              </button>
            ))}
          </div>

          <form onSubmit={handleCreateGroup} className="flex gap-1.5">
            <input
              type="text"
              placeholder="New group name..."
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              className="px-3 py-1.5 rounded-full border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
            />
            <Button type="submit" size="sm" variant="outline">+ Group</Button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#7A5C66] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search guests..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              className="w-full pl-9 pr-4 py-2 rounded-full border border-[#2A1B20]/15 bg-[#FBF8F3] text-xs"
            />
          </div>
          <select
            value={rsvpFilter}
            onChange={(e) => {
              setRsvpFilter(e.target.value)
              setPage(1)
            }}
            className="px-4 py-2 rounded-full border border-[#2A1B20]/15 bg-[#FBF8F3] text-xs font-medium"
          >
            <option value="all">All Attendance</option>
            <option value="pending">Pending</option>
            <option value="accepts">Accepted</option>
            <option value="maybe">Maybe</option>
            <option value="declines">Declined</option>
          </select>
        </div>
      </div>

      {/* GUEST TABLE */}
      {loading ? (
        <div className="rounded-3xl bg-white p-10 text-center text-xs text-[#7A5C66]">Loading guests...</div>
      ) : guests.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No guests added yet"
          description="Add guests manually or import a CSV spreadsheet to track invitations and RSVPs."
          action={<Button onClick={openAddModal}><Plus className="w-4 h-4" /> Add First Guest</Button>}
        />
      ) : (
        <div className="rounded-3xl bg-white border border-[#2A1B20]/8 overflow-x-auto shadow-card">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#FBF8F3] border-b border-[#2A1B20]/8 text-[11px] uppercase tracking-wider text-[#7A5C66]">
              <tr>
                <th className="px-4 py-3.5">Guest</th>
                <th className="px-4 py-3.5">Group</th>
                <th className="px-4 py-3.5">Invited</th>
                <th className="px-4 py-3.5">RSVP</th>
                <th className="px-4 py-3.5">Seats</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A1B20]/6">
              {guests.map((g) => (
                <tr key={g.id} className="hover:bg-[#FFF9F1]/60">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-[#2A1B20]">{g.name}</p>
                    <p className="text-xs text-[#7A5C66]">{g.email || g.phone || '—'}</p>
                  </td>
                  <td className="px-4 py-3.5"><Badge>{g.group_name || 'Other'}</Badge></td>
                  <td className="px-4 py-3.5">
                    <Badge variant={g.invitation_status === 'invited' ? 'success' : 'default'}>
                      {g.invitation_status === 'invited' ? 'Invited' : 'Not Invited'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge
                      variant={
                        g.rsvp_status === 'accepts'
                          ? 'success'
                          : g.rsvp_status === 'declines'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {g.rsvp_status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 font-medium">{g.max_guests}</td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <button type="button" onClick={() => setDetailGuest(g)} className="p-1.5 rounded-lg hover:bg-[#F3E5C9]/50" title="View">
                      <Eye className="w-4 h-4 text-[#5C1F30]" />
                    </button>
                    <button type="button" onClick={() => openEditModal(g)} className="p-1.5 rounded-lg hover:bg-[#F3E5C9]/50" title="Edit">
                      <Edit3 className="w-4 h-4 text-[#782B3A]" />
                    </button>
                    <button type="button" onClick={() => handleDeleteGuest(g.id)} className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600" title="Remove">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {meta.total_pages > 1 && (
            <div className="px-4 py-3 border-t border-[#2A1B20]/8 flex items-center justify-between text-xs">
              <span>Page {meta.page} of {meta.total_pages}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
                <Button size="sm" variant="outline" disabled={page >= meta.total_pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ADD / EDIT GUEST MODAL */}
      {showGuestModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={() => setShowGuestModal(false)}>
          <form
            onSubmit={handleSaveGuest}
            className="bg-[#FFFDF9] rounded-3xl max-w-lg w-full p-6 border border-[#C6A15B]/45 shadow-editorial space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-[#352A29]">{editingGuestId ? 'Edit Guest' : 'Add Guest'}</h3>
              <button type="button" onClick={() => setShowGuestModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                required
                placeholder="Guest Full Name *"
                value={guestForm.name}
                onChange={(e) => setGuestForm({ ...guestForm, name: e.target.value })}
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1]"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={guestForm.email}
                onChange={(e) => setGuestForm({ ...guestForm, email: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1]"
              />
              <input
                type="tel"
                placeholder="Phone (optional)"
                value={guestForm.phone}
                onChange={(e) => setGuestForm({ ...guestForm, phone: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1]"
              />
              <select
                value={guestForm.group_name}
                onChange={(e) => setGuestForm({ ...guestForm, group_name: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1]"
              >
                {groups.map((gr) => (
                  <option key={gr.id} value={gr.name}>{gr.name}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={20}
                placeholder="Max Guests"
                value={guestForm.max_guests}
                onChange={(e) => setGuestForm({ ...guestForm, max_guests: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1]"
              />
              <select
                value={guestForm.invitation_status}
                onChange={(e) => setGuestForm({ ...guestForm, invitation_status: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1]"
              >
                <option value="not_invited">Not Invited Yet</option>
                <option value="invited">Invited</option>
              </select>
              <select
                value={guestForm.rsvp_status}
                onChange={(e) => setGuestForm({ ...guestForm, rsvp_status: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1]"
              >
                <option value="pending">RSVP: Pending</option>
                <option value="accepts">RSVP: Accepts</option>
                <option value="maybe">RSVP: Maybe</option>
                <option value="declines">RSVP: Declines</option>
              </select>
              <input
                placeholder="Dietary Preferences (optional)"
                value={guestForm.dietary_preferences}
                onChange={(e) => setGuestForm({ ...guestForm, dietary_preferences: e.target.value })}
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1]"
              />
              <textarea
                rows={2}
                placeholder="Notes..."
                value={guestForm.notes}
                onChange={(e) => setGuestForm({ ...guestForm, notes: e.target.value })}
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setShowGuestModal(false)}>Cancel</Button>
              <Button type="submit" disabled={savingGuest}>{savingGuest ? 'Saving...' : 'Save Guest'}</Button>
            </div>
          </form>
        </div>
      )}

      {/* CSV IMPORT MODAL */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={() => setShowImportModal(false)}>
          <form
            onSubmit={handleImportCsv}
            className="bg-[#FFFDF9] rounded-3xl max-w-lg w-full p-6 border border-[#C6A15B]/45 shadow-editorial space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-[#352A29]">Import Guests from CSV</h3>
              <button type="button" onClick={() => setShowImportModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-[#6E5B58]">
              Headers supported: <code className="bg-[#F3E5C9]/50 px-1 rounded">name,email,phone,group,max_guests,invitation_status,rsvp_status,dietary_preferences</code>
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
              className="w-full text-xs"
            />
            <textarea
              rows={5}
              placeholder={"name,email,phone,group,max_guests\nNadia Rahman,nadia@example.com,+8801711000000,Family,2"}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs font-mono"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setShowImportModal(false)}>Cancel</Button>
              <Button type="submit" disabled={importing}>{importing ? 'Importing...' : 'Import Guests'}</Button>
            </div>
          </form>
        </div>
      )}

      {/* GUEST DETAILS MODAL */}
      {detailGuest && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={() => setDetailGuest(null)}>
          <div className="bg-[#FFFDF9] rounded-3xl max-w-md w-full p-6 border border-[#C6A15B]/45 shadow-editorial space-y-3 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-[#352A29]">{detailGuest.name}</h3>
              <button type="button" onClick={() => setDetailGuest(null)}><X className="w-5 h-5" /></button>
            </div>
            <p><strong>Group:</strong> {detailGuest.group_name || 'Other'}</p>
            <p><strong>Email:</strong> {detailGuest.email || '—'}</p>
            <p><strong>Phone:</strong> {detailGuest.phone || '—'}</p>
            <p><strong>Max Seats:</strong> {detailGuest.max_guests}</p>
            <p><strong>Invitation Status:</strong> {detailGuest.invitation_status}</p>
            <p><strong>RSVP Status:</strong> {detailGuest.rsvp_status}</p>
            <p><strong>Dietary:</strong> {detailGuest.dietary_preferences || '—'}</p>
            <p><strong>Notes:</strong> {detailGuest.notes || '—'}</p>
          </div>
        </div>
      )}
    </div>
  )
}
