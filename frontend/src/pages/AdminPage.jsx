import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  CalendarCheck,
  Edit3,
  Eye,
  FileText,
  FolderTree,
  Globe,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import api, { getErrorMessage, resolveMediaUrl } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import {
  Badge,
  Button,
  ConfirmDialog,
  DashboardErrorBoundary,
  DashboardSkeleton,
  ErrorState,
} from '../components/common/UI'
import { AdminAssetsPanel } from '../components/admin/AdminAssetsPanel'
import { AdminCmsPanel } from '../components/admin/AdminCmsPanel'
import { AdminTemplateCreator } from '../components/admin/AdminTemplateCreator'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

const ADMIN_SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'users', label: 'Users Management', icon: Users },
  { id: 'templates', label: 'Template Management', icon: Layers },
  { id: 'categories', label: 'Category Management', icon: FolderTree },
  { id: 'assets', label: 'Asset Library', icon: ImageIcon },
  { id: 'invitations', label: 'Invitations Moderation', icon: Mail },
  { id: 'rsvps', label: 'RSVP Monitoring', icon: CalendarCheck },
  { id: 'messages', label: 'Message Moderation', icon: MessageSquare },
  { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'content', label: 'Content Management', icon: FileText },
  { id: 'settings', label: 'Website Settings', icon: Settings },
  { id: 'activity', label: 'Activity Logs', icon: Activity },
]

export function AdminPage() {
  const { section: routeSection } = useParams()
  const initialSection = routeSection && ADMIN_SECTIONS.some((s) => s.id === routeSection) ? routeSection : 'dashboard'
  const [section, setSection] = useState(initialSection)
  useDocumentMeta({
    title: 'Admin Studio | WEDLY',
    description: 'WEDLY platform administration console.',
    robots: 'noindex, nofollow',
  })

  useEffect(() => {
    if (routeSection && ADMIN_SECTIONS.some((s) => s.id === routeSection)) {
      setSection(routeSection)
    } else if (!routeSection) {
      setSection('dashboard')
    }
  }, [routeSection])
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [dashboard, setDashboard] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [users, setUsers] = useState([])
  const [userSearch, setUserSearch] = useState('')
  const [userStatusFilter, setUserStatusFilter] = useState('all')
  const [templates, setTemplates] = useState([])
  const [categories, setCategories] = useState([])
  const [invitations, setInvitations] = useState([])
  const [invSearch, setInvSearch] = useState('')
  const [invStatusFilter, setInvStatusFilter] = useState('all')
  const [rsvps, setRsvps] = useState([])
  const [messages, setMessages] = useState([])
  const [msgStatusFilter, setMsgStatusFilter] = useState('all')
  const [activityLogs, setActivityLogs] = useState([])

  // Create category form
  const [catForm, setCatForm] = useState({ name: '', description: '', sort_order: 0 })

  const [userDetailModal, setUserDetailModal] = useState(null)
  const [editingTemplate, setEditingTemplate] = useState(null)
  const [editingCategory, setEditingCategory] = useState(null)
  const [reassignDeleteCat, setReassignDeleteCat] = useState(null)
  const [reassignTargetId, setReassignTargetId] = useState('')
  const [confirmState, setConfirmState] = useState({ open: false, title: '', description: '', onConfirm: null })

  const { user, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const loadAdminData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [dashRes, anaRes, usrRes, tplRes, catRes, invRes, rsvpRes, msgRes, logRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/analytics'),
        api.get('/admin/users', { params: { search: userSearch || undefined, status: userStatusFilter } }),
        api.get('/admin/templates'),
        api.get('/admin/categories'),
        api.get('/admin/invitations', { params: { search: invSearch || undefined, status: invStatusFilter } }),
        api.get('/admin/rsvps'),
        api.get('/admin/messages', { params: { status: msgStatusFilter } }),
        api.get('/admin/activity-logs'),
      ])
      setDashboard(dashRes.data?.data)
      setAnalytics(anaRes.data?.data)
      setUsers(usrRes.data?.data || [])
      setTemplates(tplRes.data?.data || [])
      const cats = catRes.data?.data || []
      setCategories(cats)
      setInvitations(invRes.data?.data || [])
      setRsvps(rsvpRes.data?.data || [])
      setMessages(msgRes.data?.data || [])
      setActivityLogs(logRes.data?.data || [])
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load admin portal.'))
    } finally {
      setLoading(false)
    }
  }, [userSearch, userStatusFilter, invSearch, invStatusFilter, msgStatusFilter]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadAdminData()
  }, [loadAdminData])

  const handleToggleUserStatus = async (u) => {
    try {
      const res = await api.put(`/admin/users/${u.id}/status`, { is_active: !u.is_active })
      toast.success(res.data?.message || 'User status updated.')
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteUser = async (u) => {
    try {
      await api.delete(`/admin/users/${u.id}`)
      toast.info(`User ${u.email} deleted.`)
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleViewUserDetails = async (u) => {
    try {
      const res = await api.get(`/admin/users/${u.id}`)
      setUserDetailModal(res.data.data)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteTemplate = async (id) => {
    try {
      await api.delete(`/admin/templates/${id}`)
      toast.info('Template deleted.')
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDuplicateTemplate = async (id) => {
    try {
      await api.post(`/admin/templates/${id}/duplicate`)
      toast.success('Template duplicated.')
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleArchiveTemplate = async (id) => {
    try {
      const res = await api.post(`/admin/templates/${id}/archive`)
      toast.info(res.data.message)
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handlePublishTemplateEndpoint = async (tpl) => {
    try {
      await api.post(`/admin/templates/${tpl.id}/publish`, { is_published: !tpl.is_published })
      toast.success(!tpl.is_published ? 'Template published!' : 'Template unpublished.')
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleCreateCategory = async (e) => {
    e.preventDefault()
    try {
      await api.post('/admin/categories', { ...catForm, sort_order: Number(catForm.sort_order) || 0 })
      setCatForm({ name: '', description: '', sort_order: 0 })
      toast.success('Category created.')
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteCategory = async (cat, reassignTo = null) => {
    try {
      await api.delete(`/admin/categories/${cat.id}`, {
        params: reassignTo ? { reassign_to: Number(reassignTo) } : {},
      })
      setReassignDeleteCat(null)
      toast.info('Category deleted.')
      loadAdminData()
    } catch (err) {
      if (cat.templates_count > 0 && !reassignTo) {
        setReassignDeleteCat(cat)
        const other = categories.find((c) => c.id !== cat.id)
        setReassignTargetId(other ? String(other.id) : '')
      } else {
        toast.error(getErrorMessage(err))
      }
    }
  }

  const handleSaveEditedCategory = async (e) => {
    e.preventDefault()
    if (!editingCategory) return
    try {
      await api.put(`/admin/categories/${editingCategory.id}`, {
        name: editingCategory.name,
        description: editingCategory.description,
        sort_order: Number(editingCategory.sort_order) || 0,
        is_active: editingCategory.is_active !== false,
      })
      setEditingCategory(null)
      toast.success('Category updated.')
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleSaveEditedTemplate = async (e) => {
    e.preventDefault()
    if (!editingTemplate) return
    try {
      await api.put(`/admin/templates/${editingTemplate.id}`, {
        category_id: Number(editingTemplate.category_id),
        name: editingTemplate.name,
        description: editingTemplate.description,
        thumbnail_url: editingTemplate.thumbnail_url || '',
        preview_config_json: editingTemplate.preview_config_json || {},
        style_metadata_json: editingTemplate.style_metadata_json || {},
        is_published: editingTemplate.is_published,
        is_featured: editingTemplate.is_featured,
        pages: (editingTemplate.pages || []).map((p, idx) => ({
          page_order: idx + 1,
          page_type: p.page_type,
          title: p.title,
          layout_json: p.layout_json || {},
          background_json: p.background_json || {},
        })),
      })
      setEditingTemplate(null)
      toast.success('Template & pages updated!')
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleUploadTemplateThumb = async (file) => {
    if (!file || !editingTemplate) return
    try {
      const formData = new FormData()
      formData.append('files', file)
      formData.append('folder', 'wedly/templates')
      formData.append('asset_type', 'image')
      const res = await api.post('/uploads/images', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const url = res.data?.data?.assets?.[0]?.url
      if (url) {
        setEditingTemplate((prev) => ({ ...prev, thumbnail_url: url }))
        toast.success('Template image uploaded!')
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleUnpublishAdminInvitation = async (invId) => {
    try {
      await api.post(`/admin/invitations/${invId}/unpublish`)
      toast.info('Invitation unpublished.')
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteAdminInvitation = async (invId) => {
    try {
      await api.delete(`/admin/invitations/${invId}`)
      toast.info('Invitation deleted.')
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleModerateMsg = async (id, statusVal) => {
    try {
      await api.patch(`/admin/messages/${id}`, { status: statusVal })
      toast.success(`Message marked ${statusVal}.`)
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteMsg = async (id) => {
    try {
      await api.delete(`/admin/messages/${id}`)
      toast.info('Message removed.')
      loadAdminData()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const stats = dashboard?.stats || {}
  const activeMeta = ADMIN_SECTIONS.find((s) => s.id === section) || ADMIN_SECTIONS[0]

  return (
    <div className="min-h-screen flex bg-[#FBF8F3] text-[#2A1B20]">
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setMobileNavOpen(false)} />
      )}

      {/* ADMIN SIDEBAR */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-68 shrink-0 bg-[#230B14] text-[#F6EFE6] p-5 flex flex-col justify-between transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="overflow-y-auto custom-scrollbar pr-1 space-y-5">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#6D1A36] flex items-center justify-center border border-[#D4AF37]/40">
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              </div>
              <span className="font-serif text-lg font-bold text-white">WEDLY Admin</span>
            </Link>
            <button type="button" onClick={() => setMobileNavOpen(false)} className="lg:hidden p-1 rounded-lg hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {ADMIN_SECTIONS.map((item) => {
              const Icon = item.icon
              const active = section === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id)
                    setMobileNavOpen(false)
                    navigate(item.id === 'dashboard' ? '/admin' : `/admin/${item.id}`, { replace: true })
                  }}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all text-left ${
                    active ? 'bg-[#6D1A36] text-white' : 'text-[#D9C7CD] hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-white/10 space-y-2">
          <Link to="/dashboard" className="block">
            <Button variant="outline" size="sm" className="w-full">Couple Dashboard</Button>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-[#D9C7CD] hover:text-white"
            onClick={() => {
              logout()
              navigate('/admin/login')
            }}
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </Button>
        </div>
      </aside>

      {/* MAIN ADMIN AREA */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#FFFDF9]/95 backdrop-blur-md border-b border-[#C6A15B]/30 px-4 sm:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#C6A15B]/40 bg-white"
              aria-label="Open admin menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <p className="font-serif text-base sm:text-lg font-bold text-[#2A1B20]">{activeMeta.label}</p>
              <p className="hidden sm:block text-[11px] text-[#7A5C66]">Signed in as {user?.email} · Role: Admin</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={loadAdminData}>Refresh Data</Button>
        </header>

        <main className="flex-1 p-5 sm:p-8 lg:p-10 max-w-6xl w-full mx-auto space-y-6">
          <DashboardErrorBoundary>
            {loading && !dashboard ? (
              <DashboardSkeleton />
            ) : error ? (
              <ErrorState message={error} onRetry={loadAdminData} />
            ) : (
              <>
                {section === 'dashboard' && (
                  <div className="space-y-6">
                    <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Platform Overview</h1>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {[
                        { label: 'Registered Users', val: stats.total_users },
                        { label: 'Total Invitations', val: stats.total_invitations },
                        { label: 'Published Invitations', val: stats.published_invitations },
                        { label: 'Draft Invitations', val: stats.draft_invitations },
                        { label: 'Total Templates', val: stats.total_templates },
                        { label: 'Total Visits', val: stats.total_visitors },
                        { label: 'RSVP Responses', val: stats.total_rsvps },
                        { label: 'Guest Messages', val: stats.total_messages },
                      ].map((c) => (
                        <div key={c.label} className="rounded-3xl bg-white border border-[#2A1B20]/8 p-5 shadow-card">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A5C66]">{c.label}</p>
                          <p className="font-serif text-3xl font-bold text-[#2A1B20] mt-1">{c.val ?? 0}</p>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="rounded-3xl bg-white border border-[#2A1B20]/8 p-6 shadow-card space-y-3">
                        <h2 className="font-serif text-lg font-semibold text-[#2A1B20]">Top Templates by Usage</h2>
                        {(dashboard?.top_templates || []).map((t) => (
                          <div key={t.id} className="flex items-center justify-between text-sm py-2 border-b border-[#2A1B20]/6 last:border-0">
                            <span className="font-medium text-[#2A1B20]">{t.name}</span>
                            <Badge>{t.usage_count} uses</Badge>
                          </div>
                        ))}
                      </div>
                      <div className="rounded-3xl bg-white border border-[#2A1B20]/8 p-6 shadow-card space-y-3">
                        <h2 className="font-serif text-lg font-semibold text-[#2A1B20]">Recent Admin Audit Events</h2>
                        {(dashboard?.recent_logs || []).length === 0 ? (
                          <p className="text-xs text-[#7A5C66]">No recent audit events recorded.</p>
                        ) : (
                          dashboard.recent_logs.map((log) => (
                            <div key={log.id} className="flex items-center justify-between text-xs py-2 border-b border-[#2A1B20]/6 last:border-0">
                              <div>
                                <p className="font-semibold text-[#2A1B20]">{log.action} · {log.target_label || log.target_type}</p>
                                <p className="text-[11px] text-[#7A5C66]">{log.admin_email}</p>
                              </div>
                              <span className="text-[10px] text-[#7A5C66]">{new Date(log.created_at).toLocaleDateString()}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {section === 'users' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Users Management</h1>
                      <div className="flex flex-wrap gap-2">
                        <div className="relative">
                          <Search className="w-4 h-4 text-[#7A5C66] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            placeholder="Search users..."
                            value={userSearch}
                            onChange={(e) => setUserSearch(e.target.value)}
                            className="pl-10 pr-4 py-2 rounded-full border border-[#2A1B20]/15 bg-white text-xs"
                          />
                        </div>
                        <select
                          value={userStatusFilter}
                          onChange={(e) => setUserStatusFilter(e.target.value)}
                          className="px-4 py-2 rounded-full border border-[#2A1B20]/15 bg-white text-xs font-medium"
                        >
                          <option value="all">All Accounts</option>
                          <option value="active">Active Only</option>
                          <option value="suspended">Suspended Only</option>
                        </select>
                      </div>
                    </div>

                    <div className="rounded-3xl bg-white border border-[#2A1B20]/8 overflow-x-auto shadow-card">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-[#FBF8F3] border-b border-[#2A1B20]/8 text-[11px] uppercase text-[#7A5C66]">
                          <tr>
                            <th className="px-5 py-3.5">User</th>
                            <th className="px-5 py-3.5">Role</th>
                            <th className="px-5 py-3.5">Invitations</th>
                            <th className="px-5 py-3.5">Created</th>
                            <th className="px-5 py-3.5">Status</th>
                            <th className="px-5 py-3.5">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#2A1B20]/6">
                          {users.map((u) => (
                            <tr key={u.id}>
                              <td className="px-5 py-3.5">
                                <p className="font-semibold text-[#2A1B20]">{u.full_name}</p>
                                <p className="text-xs text-[#7A5C66]">{u.email}</p>
                              </td>
                              <td className="px-5 py-3.5 capitalize">{u.role}</td>
                              <td className="px-5 py-3.5">{u.invitations_count}</td>
                              <td className="px-5 py-3.5 text-xs text-[#7A5C66]">{new Date(u.created_at).toLocaleDateString()}</td>
                              <td className="px-5 py-3.5">
                                <Badge variant={u.is_active ? 'success' : 'danger'}>
                                  {u.is_active ? 'Active' : 'Suspended'}
                                </Badge>
                              </td>
                              <td className="px-5 py-3.5 flex flex-wrap gap-1.5">
                                <Button size="sm" variant="outline" onClick={() => handleViewUserDetails(u)}>
                                  <Eye className="w-3.5 h-3.5" /> Details
                                </Button>
                                {u.role !== 'admin' && (
                                  <>
                                    <Button size="sm" variant="outline" onClick={() => handleToggleUserStatus(u)}>
                                      {u.is_active ? 'Suspend' : 'Restore'}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        setConfirmState({
                                          open: true,
                                          title: 'Delete User Account?',
                                          description: `Permanently delete ${u.email} and all their invitations?`,
                                          onConfirm: () => handleDeleteUser(u),
                                        })
                                      }
                                    >
                                      <Trash2 className="w-4 h-4 text-rose-600" />
                                    </Button>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {section === 'templates' && (
                  <div className="space-y-6">
                    <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Template Management &amp; Builder</h1>

                    <AdminTemplateCreator categories={categories} onCreated={loadAdminData} />

                    <div className="rounded-3xl bg-white border border-[#2A1B20]/8 overflow-x-auto shadow-card">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#FBF8F3] border-b border-[#2A1B20]/8 text-xs uppercase text-[#7A5C66]">
                          <tr>
                            <th className="px-5 py-3.5">Template</th>
                            <th className="px-5 py-3.5">Category</th>
                            <th className="px-5 py-3.5">Access</th>
                            <th className="px-5 py-3.5">Status</th>
                            <th className="px-5 py-3.5">Usage</th>
                            <th className="px-5 py-3.5">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#2A1B20]/6">
                          {templates.map((t) => (
                            <tr key={t.id}>
                              <td className="px-5 py-3.5 font-semibold text-[#2A1B20]">
                                <div className="flex items-center gap-2.5">
                                  {t.thumbnail_url ? (
                                    <img
                                      src={resolveMediaUrl(t.thumbnail_url)}
                                      alt={t.name}
                                      className="w-9 h-12 rounded-lg object-cover border border-[#C6A15B]/40 shrink-0"
                                    />
                                  ) : null}
                                  <div>
                                    <p>{t.name}</p>
                                    <span className="text-[10px] uppercase tracking-wider text-[#6E5B58] font-medium">
                                      {t.source_type || 'scratch'} · {t.pages?.length || 0}p · v{t.version || 1}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-3.5 text-xs">{t.category?.name}</td>
                              <td className="px-5 py-3.5"><Badge variant="success">Free</Badge></td>
                              <td className="px-5 py-3.5">
                                <button type="button" onClick={() => handlePublishTemplateEndpoint(t)}>
                                  <Badge variant={t.is_archived ? 'danger' : t.is_published ? 'success' : 'warning'}>
                                    {t.is_archived ? 'Archived' : t.is_published ? 'Published' : 'Hidden'}
                                  </Badge>
                                </button>
                              </td>
                              <td className="px-5 py-3.5">{t.usage_count}</td>
                              <td className="px-5 py-3.5 flex flex-wrap gap-1.5">
                                <Link to={`/admin/templates/${t.id}/studio`}>
                                  <Button size="sm"><Sparkles className="w-3.5 h-3.5" /> Studio Builder</Button>
                                </Link>
                                <Button size="sm" variant="outline" onClick={() => setEditingTemplate(structuredClone(t))}>
                                  <Edit3 className="w-3.5 h-3.5" /> Info &amp; Pages
                                </Button>
                                <a href={`/templates/${t.slug}`} target="_blank" rel="noreferrer">
                                  <Button size="sm" variant="outline">Preview</Button>
                                </a>
                                <Button size="sm" variant="outline" onClick={() => handleDuplicateTemplate(t.id)}>Duplicate</Button>
                                <Button size="sm" variant="outline" onClick={() => handleArchiveTemplate(t.id)}>
                                  {t.is_archived ? 'Restore' : 'Archive'}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setConfirmState({
                                      open: true,
                                      title: 'Delete Template?',
                                      description: `Permanently delete "${t.name}" from the catalog?`,
                                      onConfirm: () => handleDeleteTemplate(t.id),
                                    })
                                  }
                                >
                                  <Trash2 className="w-4 h-4 text-rose-600" />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {section === 'categories' && (
                  <div className="space-y-6">
                    <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Category Management</h1>
                    <form onSubmit={handleCreateCategory} className="rounded-3xl bg-white border border-[#2A1B20]/10 p-6 shadow-card flex flex-wrap gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Category Name"
                        value={catForm.name}
                        onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                        className="px-4 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm flex-1 min-w-[180px]"
                      />
                      <input
                        type="text"
                        placeholder="Description"
                        value={catForm.description}
                        onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                        className="px-4 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm flex-1 min-w-[180px]"
                      />
                      <input
                        type="number"
                        placeholder="Order"
                        value={catForm.sort_order}
                        onChange={(e) => setCatForm({ ...catForm, sort_order: e.target.value })}
                        className="w-24 px-3 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm"
                      />
                      <Button type="submit" size="sm"><Plus className="w-3.5 h-3.5" /> Add Category</Button>
                    </form>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {categories.map((c) => (
                        <div key={c.id} className="rounded-2xl bg-white border border-[#2A1B20]/10 p-4 flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-serif font-semibold text-[#2A1B20]">{c.name}</h3>
                              <Badge>{c.templates_count ?? 0} templates</Badge>
                            </div>
                            <p className="text-xs text-[#6E5A60] mt-1">{c.description}</p>
                            <p className="text-[10px] text-[#7A5C66] mt-1">Order: {c.sort_order}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button type="button" onClick={() => setEditingCategory({ ...c })} className="text-[#6D1A36] p-1" title="Edit Category">
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button type="button" onClick={() => handleDeleteCategory(c)} className="text-rose-600 p-1" title="Delete Category">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {section === 'assets' && <AdminAssetsPanel />}

                {section === 'invitations' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Invitations Moderation</h1>
                      <div className="flex gap-2">
                        <input
                          placeholder="Search title or slug..."
                          value={invSearch}
                          onChange={(e) => setInvSearch(e.target.value)}
                          className="px-4 py-2 rounded-full border border-[#2A1B20]/15 bg-white text-xs"
                        />
                        <select
                          value={invStatusFilter}
                          onChange={(e) => setInvStatusFilter(e.target.value)}
                          className="px-4 py-2 rounded-full border border-[#2A1B20]/15 bg-white text-xs"
                        >
                          <option value="all">All Statuses</option>
                          <option value="published">Published</option>
                          <option value="draft">Draft</option>
                          <option value="archived">Archived</option>
                        </select>
                      </div>
                    </div>

                    <div className="rounded-3xl bg-white border border-[#2A1B20]/8 overflow-x-auto shadow-card">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#FBF8F3] border-b border-[#2A1B20]/8 text-xs uppercase text-[#7A5C66]">
                          <tr>
                            <th className="px-5 py-3.5">Title</th>
                            <th className="px-5 py-3.5">Owner</th>
                            <th className="px-5 py-3.5">Template</th>
                            <th className="px-5 py-3.5">Status</th>
                            <th className="px-5 py-3.5">Views</th>
                            <th className="px-5 py-3.5">Moderation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#2A1B20]/6">
                          {invitations.map((inv) => (
                            <tr key={inv.id}>
                              <td className="px-5 py-3.5 font-semibold">{inv.title}</td>
                              <td className="px-5 py-3.5 text-xs">{inv.owner_name}</td>
                              <td className="px-5 py-3.5 text-xs">{inv.template_name}</td>
                              <td className="px-5 py-3.5"><Badge variant={inv.status === 'published' ? 'success' : 'default'}>{inv.status}</Badge></td>
                              <td className="px-5 py-3.5">{inv.views_count}</td>
                              <td className="px-5 py-3.5 flex flex-wrap items-center gap-2">
                                {inv.status === 'published' && (
                                  <>
                                    <a href={`/invite/${inv.slug}`} target="_blank" rel="noreferrer" className="text-xs text-[#6D1A36] hover:underline flex items-center gap-1">
                                      <Globe className="w-3.5 h-3.5" /> View
                                    </a>
                                    <Button size="sm" variant="outline" onClick={() => handleUnpublishAdminInvitation(inv.id)}>
                                      Unpublish
                                    </Button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmState({
                                      open: true,
                                      title: 'Delete Invitation?',
                                      description: `Remove invitation "/invite/${inv.slug}" permanently?`,
                                      onConfirm: () => handleDeleteAdminInvitation(inv.id),
                                    })
                                  }
                                  className="text-rose-600 hover:text-rose-800"
                                  title="Delete Invitation"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {section === 'rsvps' && (
                  <div className="space-y-5">
                    <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Platform RSVP Activity</h1>
                    <p className="text-xs text-[#6E5A60]">Aggregated guest response log (private guest contact emails/phones omitted for privacy).</p>
                    <div className="rounded-3xl bg-white border border-[#2A1B20]/8 overflow-x-auto shadow-card">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#FBF8F3] border-b text-xs uppercase text-[#7A5C66]">
                          <tr>
                            <th className="px-5 py-3.5">Guest Name</th>
                            <th className="px-5 py-3.5">Invitation</th>
                            <th className="px-5 py-3.5">Status</th>
                            <th className="px-5 py-3.5">Party Size</th>
                            <th className="px-5 py-3.5">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#2A1B20]/6">
                          {rsvps.map((r) => (
                            <tr key={r.id}>
                              <td className="px-5 py-3.5 font-semibold">{r.guest_name}</td>
                              <td className="px-5 py-3.5 text-xs">{r.invitation_title}</td>
                              <td className="px-5 py-3.5"><Badge>{r.attendance_status}</Badge></td>
                              <td className="px-5 py-3.5">{r.num_attendees}</td>
                              <td className="px-5 py-3.5 text-xs text-[#7A5C66]">{new Date(r.created_at).toLocaleDateString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {section === 'messages' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Guest Message Moderation</h1>
                      <select
                        value={msgStatusFilter}
                        onChange={(e) => setMsgStatusFilter(e.target.value)}
                        className="px-4 py-2 rounded-full border border-[#2A1B20]/15 bg-white text-xs"
                      >
                        <option value="all">All Messages</option>
                        <option value="pending">Pending Review</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                        <option value="hidden">Hidden</option>
                      </select>
                    </div>
                    {messages.map((m) => (
                      <div key={m.id} className="rounded-2xl bg-white border border-[#2A1B20]/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-[#2A1B20]">{m.guest_name}</span>
                            <Badge variant={m.status === 'approved' ? 'success' : 'warning'}>{m.status}</Badge>
                            {m.is_flagged && <Badge variant="danger">Spam Flagged</Badge>}
                            <span className="text-xs text-[#7A5C66]">on {m.invitation_title}</span>
                          </div>
                          <p className="text-sm text-[#4A383E] mt-1">{m.message}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button size="sm" variant="outline" onClick={() => handleModerateMsg(m.id, 'approved')}>Approve</Button>
                          <Button size="sm" variant="outline" onClick={() => handleModerateMsg(m.id, 'rejected')}>Reject</Button>
                          <Button size="sm" variant="outline" onClick={() => handleModerateMsg(m.id, 'hidden')}>Hide</Button>
                          <Button size="sm" variant="ghost" onClick={() => handleDeleteMsg(m.id)}><Trash2 className="w-4 h-4 text-rose-600" /></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {section === 'analytics' && (
                  <div className="space-y-6">
                    <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Reports &amp; Platform Analytics</h1>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <AdminTrendCard title="User Registration Trends" series={analytics?.user_registrations_over_time || []} color="#6D1A36" />
                      <AdminTrendCard title="Invitation Creation Trends" series={analytics?.invitations_over_time || []} color="#C6A15B" />
                      <AdminTrendCard title="Platform Visit Activity" series={analytics?.platform_activity || []} color="#782B3A" />

                      <div className="rounded-3xl bg-white border border-[#2A1B20]/10 p-6 shadow-card space-y-4">
                        <h2 className="font-serif text-lg font-semibold text-[#2A1B20]">RSVP Response Distribution</h2>
                        <div className="space-y-3">
                          {(analytics?.rsvp_breakdown || []).map((row) => {
                            const total = Math.max(1, (analytics?.rsvp_breakdown || []).reduce((acc, r) => acc + r.count, 0))
                            const pct = Math.round((row.count / total) * 100)
                            return (
                              <div key={row.status} className="space-y-1 text-xs">
                                <div className="flex justify-between font-medium">
                                  <span>{row.status}</span>
                                  <span>{row.count} ({pct}%)</span>
                                </div>
                                <div className="h-2.5 rounded-full bg-[#F6EFE6] overflow-hidden">
                                  <div className="h-full bg-[#D4AF37] rounded-full" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>

                      <div className="lg:col-span-2 rounded-3xl bg-white border border-[#2A1B20]/10 p-6 shadow-card space-y-4">
                        <h2 className="font-serif text-lg font-semibold text-[#2A1B20]">Popular Template Categories</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {(analytics?.category_usage || []).map((row) => {
                            const maxUsage = Math.max(1, ...(analytics?.category_usage || []).map((r) => r.usage))
                            const pct = Math.round((row.usage / maxUsage) * 100)
                            return (
                              <div key={row.category} className="space-y-1 text-xs">
                                <div className="flex justify-between font-medium">
                                  <span>{row.category} ({row.templates} suites)</span>
                                  <span>{row.usage} uses</span>
                                </div>
                                <div className="h-2.5 rounded-full bg-[#F6EFE6] overflow-hidden">
                                  <div className="h-full bg-[#6D1A36] rounded-full" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {section === 'content' && <AdminCmsPanel mode="content" />}
                {section === 'settings' && <AdminCmsPanel mode="settings" />}

                {section === 'activity' && (
                  <div className="space-y-5">
                    <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Admin Activity Log</h1>
                    <div className="rounded-3xl bg-white border border-[#2A1B20]/8 overflow-x-auto shadow-card">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-[#FBF8F3] border-b text-[11px] uppercase text-[#7A5C66]">
                          <tr>
                            <th className="px-5 py-3.5">Timestamp</th>
                            <th className="px-5 py-3.5">Admin</th>
                            <th className="px-5 py-3.5">Action</th>
                            <th className="px-5 py-3.5">Target</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#2A1B20]/6">
                          {activityLogs.map((log) => (
                            <tr key={log.id}>
                              <td className="px-5 py-3 text-xs text-[#7A5C66] whitespace-nowrap">
                                {new Date(log.created_at).toLocaleString()}
                              </td>
                              <td className="px-5 py-3 text-xs font-medium">{log.admin_email}</td>
                              <td className="px-5 py-3"><Badge>{log.action}</Badge></td>
                              <td className="px-5 py-3 text-xs">
                                <strong>{log.target_type}</strong> {log.target_label ? `· ${log.target_label}` : ''}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </DashboardErrorBoundary>
        </main>
      </div>

      {/* USER DETAILS & INVITATIONS MODAL */}
      {userDetailModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setUserDetailModal(null)}>
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-editorial space-y-4 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#2A1B20]">{userDetailModal.full_name}</h3>
                <p className="text-xs text-[#7A5C66]">{userDetailModal.email} · Joined {new Date(userDetailModal.created_at).toLocaleDateString()}</p>
              </div>
              <button type="button" onClick={() => setUserDetailModal(null)}><X className="w-5 h-5" /></button>
            </div>
            {userDetailModal.profile && (
              <div className="rounded-2xl bg-[#FFF9F1] p-3 text-xs space-y-1">
                <p><strong>Phone:</strong> {userDetailModal.profile.phone || '—'}</p>
                <p><strong>Location:</strong> {userDetailModal.profile.location || '—'}</p>
                <p><strong>Google Linked:</strong> {userDetailModal.google_connected ? 'Yes' : 'No'}</p>
              </div>
            )}
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6D1A36]">
              Invitations ({userDetailModal.invitations?.length || 0})
            </p>
            {(userDetailModal.invitations || []).length === 0 ? (
              <p className="text-xs text-[#6E5A60]">No invitations created yet.</p>
            ) : (
              <div className="space-y-2">
                {userDetailModal.invitations.map((inv) => (
                  <div key={inv.id} className="rounded-2xl border border-[#2A1B20]/10 p-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#2A1B20]">{inv.title}</p>
                      <p className="text-[#7A5C66]">{inv.template_name} · {inv.views_count} visits</p>
                    </div>
                    <Badge variant={inv.status === 'published' ? 'success' : 'default'}>{inv.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* REASSIGN CATEGORY BEFORE DELETE MODAL */}
      {reassignDeleteCat && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setReassignDeleteCat(null)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-editorial space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif text-lg font-bold text-[#2A1B20]">Reassign Templates Before Deleting</h3>
            <p className="text-[#6E5B58]">
              Category <strong>{reassignDeleteCat.name}</strong> has {reassignDeleteCat.templates_count} template(s). Choose a target category to reassign them to:
            </p>
            <select
              value={reassignTargetId}
              onChange={(e) => setReassignTargetId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#2A1B20]/15"
            >
              {categories.filter((c) => c.id !== reassignDeleteCat.id).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setReassignDeleteCat(null)}>Cancel</Button>
              <Button variant="danger" size="sm" disabled={!reassignTargetId} onClick={() => handleDeleteCategory(reassignDeleteCat, reassignTargetId)}>
                Reassign &amp; Delete
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT CATEGORY MODAL */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveEditedCategory} className="bg-white rounded-3xl max-w-md w-full p-6 shadow-editorial space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-[#2A1B20]">Edit Category</h3>
              <button type="button" onClick={() => setEditingCategory(null)}><X className="w-5 h-5" /></button>
            </div>
            <input
              type="text"
              required
              value={editingCategory.name}
              onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 text-sm"
            />
            <textarea
              rows={2}
              value={editingCategory.description || ''}
              onChange={(e) => setEditingCategory({ ...editingCategory, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 text-sm"
            />
            <input
              type="number"
              value={editingCategory.sort_order ?? 0}
              onChange={(e) => setEditingCategory({ ...editingCategory, sort_order: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 text-sm"
              placeholder="Sort Order"
            />
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingCategory(null)}>Cancel</Button>
              <Button type="submit" size="sm">Save Category</Button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT TEMPLATE & PAGES MODAL */}
      {editingTemplate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveEditedTemplate} className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-editorial space-y-4 max-h-[88vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-[#2A1B20]">Edit Template &amp; Pages</h3>
              <button type="button" onClick={() => setEditingTemplate(null)}><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={editingTemplate.name}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                placeholder="Template Name"
                className="px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 text-sm"
              />
              <select
                value={editingTemplate.category_id}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, category_id: e.target.value })}
                className="px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 text-sm"
              >
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <textarea
              rows={2}
              required
              value={editingTemplate.description}
              onChange={(e) => setEditingTemplate({ ...editingTemplate, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 text-sm"
            />

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <input
                type="url"
                placeholder="Thumbnail / Illustration URL"
                value={editingTemplate.thumbnail_url || ''}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, thumbnail_url: e.target.value })}
                className="flex-1 px-3 py-2 rounded-xl border border-[#2A1B20]/15 text-xs"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#2A1B20]/15 cursor-pointer hover:border-[#6D1A36]">
                <Upload className="w-3.5 h-3.5" /> Upload Image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadTemplateThumb(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2">
                Primary
                <input
                  type="color"
                  value={editingTemplate.style_metadata_json?.primaryColor || '#6D1A36'}
                  onChange={(e) =>
                    setEditingTemplate({
                      ...editingTemplate,
                      style_metadata_json: { ...(editingTemplate.style_metadata_json || {}), primaryColor: e.target.value },
                    })
                  }
                />
              </label>
              <label className="flex items-center gap-2">
                Gold
                <input
                  type="color"
                  value={editingTemplate.style_metadata_json?.secondaryColor || '#D4AF37'}
                  onChange={(e) =>
                    setEditingTemplate({
                      ...editingTemplate,
                      style_metadata_json: { ...(editingTemplate.style_metadata_json || {}), secondaryColor: e.target.value },
                    })
                  }
                />
              </label>
              <label className="flex items-center gap-2">
                Background
                <input
                  type="color"
                  value={editingTemplate.style_metadata_json?.backgroundColor || '#FAF5EE'}
                  onChange={(e) =>
                    setEditingTemplate({
                      ...editingTemplate,
                      style_metadata_json: { ...(editingTemplate.style_metadata_json || {}), backgroundColor: e.target.value },
                    })
                  }
                />
              </label>
            </div>

            <div className="space-y-2.5 border-t border-[#2A1B20]/10 pt-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6D1A36]">Template Pages</p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setEditingTemplate({
                      ...editingTemplate,
                      pages: [
                        ...(editingTemplate.pages || []),
                        {
                          page_order: (editingTemplate.pages || []).length + 1,
                          page_type: 'custom',
                          title: `Page ${(editingTemplate.pages || []).length + 1}`,
                          layout_json: { heading: 'Custom Section', body: 'Details here.' },
                          background_json: {},
                        },
                      ],
                    })
                  }
                >
                  <Plus className="w-3.5 h-3.5" /> Add Page
                </Button>
              </div>

              {(editingTemplate.pages || []).map((p, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#FBF8F3] p-2.5 rounded-xl border border-[#2A1B20]/8 text-xs">
                  <input
                    type="text"
                    value={p.title}
                    onChange={(e) => {
                      const nextPages = [...editingTemplate.pages]
                      nextPages[idx] = { ...p, title: e.target.value }
                      setEditingTemplate({ ...editingTemplate, pages: nextPages })
                    }}
                    className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border bg-white"
                  />
                  <select
                    value={p.page_type}
                    onChange={(e) => {
                      const nextPages = [...editingTemplate.pages]
                      nextPages[idx] = { ...p, page_type: e.target.value }
                      setEditingTemplate({ ...editingTemplate, pages: nextPages })
                    }}
                    className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border bg-white"
                  >
                    <option value="cover">Cover</option>
                    <option value="message">Message</option>
                    <option value="events">Events</option>
                    <option value="story">Couple Story</option>
                    <option value="gallery_rsvp">Gallery &amp; RSVP</option>
                    <option value="custom">Custom</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingTemplate.pages.length <= 1) return
                      setEditingTemplate({
                        ...editingTemplate,
                        pages: editingTemplate.pages.filter((_, i) => i !== idx),
                      })
                    }}
                    className="sm:col-span-2 text-rose-600 flex justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingTemplate(null)}>Cancel</Button>
              <Button type="submit" size="sm">Save Template</Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel="Confirm"
        onCancel={() => setConfirmState({ open: false, title: '', description: '', onConfirm: null })}
        onConfirm={() => {
          const fn = confirmState.onConfirm
          setConfirmState({ open: false, title: '', description: '', onConfirm: null })
          fn?.()
        }}
      />
    </div>
  )
}

function AdminTrendCard({ title, series = [], color = '#6D1A36' }) {
  const maxVal = Math.max(1, ...series.map((s) => s.count || 0))
  return (
    <div className="rounded-3xl bg-white border border-[#2A1B20]/10 p-6 shadow-card space-y-3">
      <h2 className="font-serif text-lg font-semibold text-[#2A1B20]">{title}</h2>
      {series.length === 0 ? (
        <p className="text-xs text-[#7A5C66] py-4">No activity recorded yet.</p>
      ) : (
        <div className="flex items-end gap-2 h-28 pt-2">
          {series.slice(-10).map((pt) => {
            const pct = Math.round(((pt.count || 0) / maxVal) * 100)
            return (
              <div key={pt.date} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                <span className="text-[10px] font-semibold text-[#2A1B20]">{pt.count}</span>
                <div className="w-full max-w-[28px] h-16 flex items-end bg-[#FBF8F3] rounded-t-md border border-[#2A1B20]/10 overflow-hidden">
                  <div className="w-full rounded-t-sm" style={{ height: `${Math.max(12, pct)}%`, backgroundColor: color }} />
                </div>
                <span className="text-[9px] text-[#7A5C66] truncate max-w-full">{pt.date.slice(5)}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
