import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Archive,
  Calendar,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  Link2,
  Mail,
  Plus,
  Search,
  Share2,
  Trash2,
} from 'lucide-react'
import api, { getErrorMessage } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { Badge, Button, ConfirmDialog, EmptyState } from '../common/UI'
import { InvitationPageCanvas } from '../invitation/InvitationPageCanvas'

export function MyInvitationsPanel({ onCreateClick, onExport, onShare, onRefreshParent }) {
  const toast = useToast()
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState({ page: 1, total_pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortBy, setSortBy] = useState('updated_at')
  const [sortDir, setSortDir] = useState('desc')
  const [page, setPage] = useState(1)

  const [confirmState, setConfirmState] = useState({ open: false, type: null, inv: null })

  const loadList = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/invitations', {
        params: {
          search: search.trim() || undefined,
          status: statusFilter,
          sort_by: sortBy,
          sort_dir: sortDir,
          page,
          page_size: 6,
        },
      })
      setItems(res.data?.data || [])
      setMeta(res.data?.meta || { page: 1, total_pages: 1, total: 0 })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load invitations.'))
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, sortBy, sortDir, page, toast])

  useEffect(() => {
    loadList()
  }, [loadList])

  const performTogglePublish = async (inv) => {
    try {
      const action = inv.status === 'published' ? 'unpublish' : 'publish'
      await api.post(`/invitations/${inv.id}/${action}`)
      toast.success(action === 'publish' ? 'Invitation published live!' : 'Invitation reverted to draft.')
      loadList()
      onRefreshParent?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDuplicate = async (invId) => {
    try {
      await api.post(`/invitations/${invId}/duplicate`)
      toast.success('Invitation duplicated!')
      loadList()
      onRefreshParent?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleArchive = async (invId) => {
    try {
      await api.post(`/invitations/${invId}/archive`)
      toast.info('Invitation archived.')
      loadList()
      onRefreshParent?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const performDelete = async (invId) => {
    try {
      await api.delete(`/invitations/${invId}`)
      toast.info('Invitation permanently deleted.')
      loadList()
      onRefreshParent?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#352A29]">My Invitations</h1>
          <p className="text-sm text-[#6E5B58]">Search, filter, publish, download, duplicate, or edit your invitations.</p>
        </div>
        <Button onClick={onCreateClick}>
          <Plus className="w-4 h-4" /> Create Invitation
        </Button>
      </div>

      {/* SEARCH, FILTER, SORT BAR */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[210px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-[#7A5C66] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search couple names, title, slug..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="w-full pl-9 pr-4 py-2 rounded-full border border-[#C6A15B]/40 bg-white text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setPage(1)
          }}
          className="px-4 py-2 rounded-full border border-[#C6A15B]/40 bg-white text-xs font-medium"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <select
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [col, dir] = e.target.value.split(':')
            setSortBy(col)
            setSortDir(dir)
            setPage(1)
          }}
          className="px-4 py-2 rounded-full border border-[#C6A15B]/40 bg-white text-xs font-medium"
        >
          <option value="updated_at:desc">Recently Edited</option>
          <option value="created_at:desc">Newest Created</option>
          <option value="wedding_date:asc">Wedding Date (Earliest)</option>
          <option value="views_count:desc">Most Visited</option>
          <option value="title:asc">Title (A-Z)</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-3xl bg-white border border-[#C6A15B]/20" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No invitations match your filter"
          description="Create a new free wedding invitation or adjust your search criteria."
          action={<Button onClick={onCreateClick}><Plus className="w-4 h-4" /> Create Invitation</Button>}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {items.map((inv) => {
              const publicPath = `/invite/${inv.slug}`
              const fullPublicUrl = `${window.location.origin}${publicPath}`
              return (
                <div key={inv.id} className="rounded-3xl bg-white border border-[#C6A15B]/30 p-4 shadow-card flex flex-col sm:flex-row gap-4">
                  <div className="w-full sm:w-32 shrink-0">
                    <InvitationPageCanvas
                      compact
                      invitation={inv}
                      page={{ page_type: 'cover', content_json: {} }}
                      className="aspect-[3/4]"
                    />
                  </div>
                  <div className="flex-1 flex flex-col justify-between gap-3 min-w-0">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={inv.status === 'published' ? 'success' : 'default'}>
                          {inv.status === 'published' ? 'Published' : inv.status === 'archived' ? 'Archived' : 'Draft'}
                        </Badge>
                        <span className="text-[11px] text-[#7A5C66]">
                          {inv.views_count || 0} visitors
                        </span>
                      </div>
                      <h3 className="font-serif text-lg font-bold text-[#352A29] truncate">
                        {inv.groom_name} &amp; {inv.bride_name}
                      </h3>
                      <p className="text-xs text-[#6E5B58] truncate">
                        Suite: {inv.template?.name || 'Custom Classic'}
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[#7A5C66]">
                        {inv.wedding_date && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-[#C6A15B]" /> {inv.wedding_date}
                          </span>
                        )}
                        <span>Created {new Date(inv.created_at).toLocaleDateString()}</span>
                        <span>Edited {new Date(inv.updated_at).toLocaleDateString()}</span>
                      </div>
                      <p className="text-[11px] font-mono text-[#782B3A] truncate pt-0.5">{publicPath}</p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Link to={`/editor/${inv.id}`}>
                        <Button size="sm">
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </Button>
                      </Link>
                      <a href={`${publicPath}${inv.status !== 'published' ? '?preview=1' : ''}`} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline">
                          <ExternalLink className="w-3.5 h-3.5" /> Preview
                        </Button>
                      </a>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (inv.status === 'published') {
                            setConfirmState({ open: true, type: 'unpublish', inv })
                          } else {
                            performTogglePublish(inv)
                          }
                        }}
                      >
                        <Globe className="w-3.5 h-3.5" /> {inv.status === 'published' ? 'Unpublish' : 'Publish'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          navigator.clipboard.writeText(fullPublicUrl)
                          toast.success('Public link copied!')
                        }}
                        title="Copy Public URL"
                      >
                        <Link2 className="w-3.5 h-3.5" /> Copy
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => onShare(inv)} title="Share">
                        <Share2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => onExport(inv.id)} title="Download PDF/PNG/JPG">
                        <Download className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleDuplicate(inv.id)} title="Duplicate">
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      {inv.status !== 'archived' && (
                        <Button size="sm" variant="outline" onClick={() => handleArchive(inv.id)} title="Archive">
                          <Archive className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirmState({ open: true, type: 'delete', inv })}
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {meta.total_pages > 1 && (
            <div className="flex items-center justify-between text-xs pt-2">
              <span className="text-[#6E5B58]">
                Page {meta.page} of {meta.total_pages} ({meta.total} total invitations)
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
        </>
      )}

      <ConfirmDialog
        isOpen={confirmState.open}
        title={confirmState.type === 'delete' ? 'Delete Invitation?' : 'Unpublish Invitation?'}
        description={
          confirmState.type === 'delete'
            ? `Are you sure you want to permanently delete "${confirmState.inv?.title}" along with its pages, events, and RSVP history?`
            : `Moving "${confirmState.inv?.title}" back to Draft will temporarily make /invite/${confirmState.inv?.slug} inaccessible to guests.`
        }
        confirmLabel={confirmState.type === 'delete' ? 'Delete Permanently' : 'Move to Draft'}
        variant={confirmState.type === 'delete' ? 'danger' : 'primary'}
        onCancel={() => setConfirmState({ open: false, type: null, inv: null })}
        onConfirm={() => {
          const target = confirmState.inv
          const type = confirmState.type
          setConfirmState({ open: false, type: null, inv: null })
          if (!target) return
          if (type === 'delete') performDelete(target.id)
          else performTogglePublish(target)
        }}
      />
    </div>
  )
}
