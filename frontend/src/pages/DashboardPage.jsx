import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Bell,
  Bookmark,
  CalendarCheck,
  ExternalLink,
  Heart,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  MessageSquareHeart,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react'
import api, { getErrorMessage } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import {
  Badge,
  Button,
  ConfirmDialog,
  DashboardErrorBoundary,
  DashboardSkeleton,
  EmptyState,
  ErrorState,
} from '../components/common/UI'
import { InvitationPageCanvas } from '../components/invitation/InvitationPageCanvas'
import { ExportDialog } from '../components/export/ExportDialog'
import { ShareInvitationModal } from '../components/sharing/ShareInvitationModal'
import { OverviewPanel } from '../components/dashboard/OverviewPanel'
import { MyInvitationsPanel } from '../components/dashboard/MyInvitationsPanel'
import { CreateInvitationWizard } from '../components/dashboard/CreateInvitationWizard'
import { RsvpManagerPanel } from '../components/dashboard/RsvpManagerPanel'
import { GuestManagerPanel } from '../components/dashboard/GuestManagerPanel'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'invitations', label: 'My Invitations', icon: Mail },
  { id: 'create', label: 'Create Invitation', icon: Plus },
  { id: 'gallery', label: 'Template Gallery', icon: LayoutGrid },
  { id: 'saved', label: 'Saved Templates', icon: Heart },
  { id: 'rsvps', label: 'RSVP Management', icon: CalendarCheck },
  { id: 'guests', label: 'Guest Management', icon: Users },
  { id: 'messages', label: 'Guest Wishes', icon: MessageSquareHeart },
  { id: 'profile', label: 'Profile Settings', icon: User },
  { id: 'account', label: 'Account Settings', icon: Settings },
]

export function DashboardPage({ initialTab = 'overview' }) {
  useDocumentMeta({
    title: 'Couple Dashboard | WEDLY',
    description: 'Manage your WEDLY wedding invitations, RSVPs, and guest lists.',
    robots: 'noindex, nofollow',
  })
  const { section } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState(section || searchParams.get('tab') || initialTab)
  const { user, isAdmin, logout, refreshMe } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [showNotifMenu, setShowNotifMenu] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [overview, setOverview] = useState(null)
  const [activity, setActivity] = useState([])
  const [invitations, setInvitations] = useState([])
  const [favorites, setFavorites] = useState([])
  const [messages, setMessages] = useState([])
  const [templates, setTemplates] = useState([])
  const [notifications, setNotifications] = useState([])
  const [smtpConfigured, setSmtpConfigured] = useState(false)

  const [gallerySearch, setGallerySearch] = useState('')
  const [wishFilterInv, setWishFilterInv] = useState('all')
  const [wishFilterStatus, setWishFilterStatus] = useState('all')
  const [exportInvId, setExportInvId] = useState(null)
  const [shareInv, setShareInv] = useState(null)

  // Profile form
  const [profileForm, setProfileForm] = useState({
    full_name: '',
    avatar_url: '',
    phone: '',
    partner_name: '',
    wedding_date: '',
    location: '',
    bio: '',
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)

  // Password & Account Delete confirmation
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' })
  const [savingPw, setSavingPw] = useState(false)
  const [showDeleteAccountConfirm, setShowDeleteAccountConfirm] = useState(false)

  useEffect(() => {
    if (user) {
      setProfileForm({
        full_name: user.full_name || '',
        avatar_url: user.profile?.avatar_url || '',
        phone: user.profile?.phone || '',
        partner_name: user.profile?.partner_name || '',
        wedding_date: user.profile?.wedding_date || '',
        location: user.profile?.location || '',
        bio: user.profile?.bio || '',
      })
    }
  }, [user])

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [ovRes, actRes, invRes, favRes, msgRes, tplRes, notifRes] = await Promise.all([
        api.get('/dashboard/overview'),
        api.get('/dashboard/activity'),
        api.get('/invitations', { params: { page_size: 50 } }),
        api.get('/favorites'),
        api.get('/dashboard/messages'),
        api.get('/templates', { params: { page_size: 24 } }),
        api.get('/dashboard/notifications'),
      ])
      setOverview(ovRes.data?.data)
      setActivity(actRes.data?.data || [])
      setInvitations(invRes.data?.data || [])
      setFavorites(favRes.data?.data || [])
      setMessages(msgRes.data?.data || [])
      setTemplates(tplRes.data?.data || [])
      setNotifications(notifRes.data?.data?.notifications || [])
      setSmtpConfigured(Boolean(notifRes.data?.data?.smtp_configured))
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const switchTab = (tabId) => {
    setActiveTab(tabId)
    setMobileNavOpen(false)
    if (section) {
      navigate(`/dashboard?tab=${tabId}`, { replace: true })
    } else {
      setSearchParams({ tab: tabId }, { replace: true })
    }
  }

  const favoriteIds = new Set(favorites.map((f) => f.id))

  const handleToggleFavorite = async (tpl) => {
    try {
      if (favoriteIds.has(tpl.id)) {
        await api.delete(`/favorites/${tpl.id}`)
        setFavorites((prev) => prev.filter((item) => item.id !== tpl.id))
        toast.info('Removed from saved templates.')
      } else {
        await api.post(`/favorites/${tpl.id}`)
        setFavorites((prev) => [tpl, ...prev])
        toast.success('Saved template to favorites!')
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleUseTemplate = async (templateId) => {
    try {
      const res = await api.post('/invitations', { template_id: templateId })
      toast.success('Invitation created!')
      navigate(`/editor/${res.data.data.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleModerateMessage = async (msg, nextStatus) => {
    try {
      await api.patch(`/invitations/${msg.invitation_id}/messages/${msg.id}`, { status: nextStatus })
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, status: nextStatus } : m)))
      toast.success(`Message marked ${nextStatus}.`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteMessage = async (msg) => {
    try {
      await api.delete(`/invitations/${msg.invitation_id}/messages/${msg.id}`)
      setMessages((prev) => prev.filter((m) => m.id !== msg.id))
      toast.info('Message deleted.')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleUploadAvatar = async (file) => {
    if (!file) return
    setUploadingAvatar(true)
    try {
      const fd = new FormData()
      fd.append('files', file)
      fd.append('folder', 'wedly/avatars')
      fd.append('asset_type', 'image')
      const res = await api.post('/uploads/images', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const url = res.data?.data?.assets?.[0]?.url
      if (url) {
        setProfileForm((prev) => ({ ...prev, avatar_url: url }))
        toast.success('Avatar uploaded! Click Save Profile to apply.')
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Avatar upload failed.'))
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      await api.put('/profile', {
        ...profileForm,
        wedding_date: profileForm.wedding_date || null,
      })
      await refreshMe()
      toast.success('Profile updated.')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setSavingPw(true)
    try {
      await api.put('/profile/password', pwForm)
      setPwForm({ current_password: '', new_password: '' })
      toast.success('Password updated.')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSavingPw(false)
    }
  }

  const handleDeleteAccount = async () => {
    setShowDeleteAccountConfirm(false)
    try {
      await api.delete('/users/account')
      toast.info('Your account has been permanently deleted.')
      logout()
      navigate('/')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0]

  return (
    <div className="min-h-screen flex bg-[#FFF9F1] text-[#352A29]">
      {/* MOBILE OVERLAY BACKDROP */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 bg-black/45 lg:hidden" onClick={() => setMobileNavOpen(false)} />
      )}

      {/* SIDEBAR (DESKTOP PERSISTENT + MOBILE DRAWER) */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-68 shrink-0 bg-[#FFFDF9] border-r border-[#C6A15B]/30 p-5 flex flex-col justify-between transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="overflow-y-auto custom-scrollbar pr-1 space-y-5">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#782B3A] flex items-center justify-center border border-[#C6A15B]/45">
                <Sparkles className="w-4 h-4 text-[#C6A15B]" />
              </div>
              <span className="font-serif text-xl font-bold tracking-[0.12em] text-[#5C1F30]">WEDLY</span>
            </Link>
            <button type="button" onClick={() => setMobileNavOpen(false)} className="lg:hidden p-1 rounded-lg hover:bg-[#F3E5C9]/50">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FFF9F1] border border-[#C6A15B]/35 flex items-center gap-3">
            {user?.profile?.avatar_url ? (
              <img src={user.profile.avatar_url} alt={user.full_name} className="w-9 h-9 rounded-full object-cover border border-[#C6A15B]" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#782B3A] text-[#FFF9F1] flex items-center justify-center text-xs font-bold">
                {(user?.full_name || 'W')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-serif font-semibold text-sm text-[#352A29] truncate">{user?.full_name}</p>
              <p className="text-[11px] text-[#6E5B58] truncate">{user?.email}</p>
            </div>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all text-left ${
                    active
                      ? 'bg-[#782B3A] text-[#FFF9F1] shadow-sm'
                      : 'text-[#352A29] hover:bg-[#F3E5C9]/60 hover:text-[#5C1F30]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#C6A15B]/25 space-y-2">
          {isAdmin && (
            <Link to="/admin" className="block">
              <Button variant="outline" size="sm" className="w-full">
                <Shield className="w-3.5 h-3.5" /> Admin Studio
              </Button>
            </Link>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => {
              logout()
              navigate('/')
            }}
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </Button>
        </div>
      </aside>

      {/* RIGHT WORKSPACE: TOP NAVBAR + MAIN CONTENT */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#FFFDF9]/95 backdrop-blur-md border-b border-[#C6A15B]/30 px-4 sm:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <p className="font-serif text-base sm:text-lg font-bold text-[#352A29]">{activeNavMeta.label}</p>
              <p className="hidden sm:block text-[11px] text-[#6E5B58]">WEDLY Couple Studio · 100% Free Forever</p>
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => setShowNotifMenu((v) => !v)}
              className="relative p-2 rounded-full border border-[#C6A15B]/40 bg-[#FFF9F1] hover:border-[#782B3A]"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 text-[#5C1F30]" />
              {notifications.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#782B3A]" />
              )}
            </button>

            {showNotifMenu && (
              <div className="absolute right-0 top-11 w-80 rounded-2xl bg-white border border-[#C6A15B]/45 shadow-editorial p-4 z-50 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-sm font-bold text-[#352A29]">Recent Alerts</span>
                  <span className="text-[10px] text-[#6E5B58]">{smtpConfigured ? 'SMTP Active' : 'In-App'}</span>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-[#6E5B58]">No new RSVP or wish notifications.</p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                    {notifications.slice(0, 6).map((n) => (
                      <div key={n.id} className="pb-2 border-b last:border-b-0 border-[#C6A15B]/20">
                        <p className="font-medium text-[#352A29]">{n.summary}</p>
                        <p className="text-[10px] text-[#7A5C66]">{n.invitation_title}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <Button size="sm" onClick={() => switchTab('create')}>
              <Plus className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Create Invitation</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 lg:p-10 max-w-6xl w-full mx-auto">
          <DashboardErrorBoundary>
            {loading ? (
              <DashboardSkeleton />
            ) : error ? (
              <ErrorState message={error} onRetry={loadDashboard} />
            ) : (
              <>
                {activeTab === 'overview' && (
                  <OverviewPanel
                    overview={overview}
                    activity={activity}
                    onSwitchTab={switchTab}
                  />
                )}

                {activeTab === 'invitations' && (
                  <MyInvitationsPanel
                    onCreateClick={() => switchTab('create')}
                    onExport={(id) => setExportInvId(id)}
                    onShare={(inv) => setShareInv(inv)}
                    onRefreshParent={loadDashboard}
                  />
                )}

                {activeTab === 'create' && (
                  <CreateInvitationWizard
                    templates={templates}
                    onDraftSaved={() => {
                      loadDashboard()
                      switchTab('invitations')
                    }}
                  />
                )}

                {activeTab === 'gallery' && (() => {
                  const filtered = templates.filter(
                    (t) =>
                      !gallerySearch.trim() ||
                      t.name.toLowerCase().includes(gallerySearch.trim().toLowerCase()) ||
                      (t.category?.name || '').toLowerCase().includes(gallerySearch.trim().toLowerCase())
                  )
                  return (
                    <div className="space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <h1 className="font-serif text-3xl font-bold text-[#352A29]">Template Gallery</h1>
                          <p className="text-sm text-[#6E5B58]">Every curated wedding suite is 100% free to customize and download.</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-[#7A5C66] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              placeholder="Search templates..."
                              value={gallerySearch}
                              onChange={(e) => setGallerySearch(e.target.value)}
                              className="pl-9 pr-4 py-2 rounded-full border border-[#C6A15B]/40 bg-white text-xs"
                            />
                          </div>
                          <Link to="/templates">
                            <Button size="sm" variant="outline">
                              <ExternalLink className="w-3.5 h-3.5" /> Full Marketplace
                            </Button>
                          </Link>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filtered.map((tpl) => {
                          const isFav = favoriteIds.has(tpl.id)
                          return (
                            <div key={tpl.id} className="rounded-3xl bg-white border border-[#C6A15B]/25 shadow-card p-4 space-y-3">
                              <InvitationPageCanvas
                                compact
                                invitation={{
                                  groom_name: tpl.preview_config_json?.groom_name,
                                  bride_name: tpl.preview_config_json?.bride_name,
                                  wedding_title: tpl.preview_config_json?.wedding_title,
                                  theme_config_json: tpl.style_metadata_json,
                                }}
                                page={{ page_type: 'cover', content_json: {} }}
                                className="aspect-[3/4]"
                              />
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h3 className="font-serif text-lg font-semibold text-[#352A29]">{tpl.name}</h3>
                                  <p className="text-xs text-[#6E5B58]">{tpl.category?.name}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleToggleFavorite(tpl)}
                                  className={`p-2 rounded-full border ${isFav ? 'bg-[#F4DFDF] border-[#782B3A] text-[#782B3A]' : 'border-[#C6A15B]/35 text-[#6E5B58]'}`}
                                  title={isFav ? 'Remove from favorites' : 'Save template'}
                                >
                                  <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                                </button>
                              </div>
                              <div className="flex gap-2">
                                <Button size="sm" className="flex-1" onClick={() => handleUseTemplate(tpl.id)}>
                                  Use Template
                                </Button>
                                <Link to={`/templates/${tpl.slug}`}>
                                  <Button size="sm" variant="outline">Preview</Button>
                                </Link>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })()}

                {activeTab === 'saved' && (
                  <div className="space-y-6">
                    <div>
                      <h1 className="font-serif text-3xl font-bold text-[#352A29]">Saved Templates</h1>
                      <p className="text-sm text-[#6E5B58]">Your bookmarked wedding invitation suites.</p>
                    </div>
                    {favorites.length === 0 ? (
                      <EmptyState
                        icon={Bookmark}
                        title="No saved templates yet"
                        description="Bookmark templates from the gallery to access them quickly here."
                        action={<Button onClick={() => switchTab('gallery')}>Browse Templates</Button>}
                      />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {favorites.map((tpl) => (
                          <div key={tpl.id} className="rounded-3xl bg-white border border-[#C6A15B]/25 shadow-card p-4 space-y-4">
                            <InvitationPageCanvas
                              compact
                              invitation={{
                                groom_name: tpl.preview_config_json?.groom_name,
                                bride_name: tpl.preview_config_json?.bride_name,
                                wedding_title: tpl.preview_config_json?.wedding_title,
                                theme_config_json: tpl.style_metadata_json,
                              }}
                              page={{ page_type: 'cover', content_json: {} }}
                              className="aspect-[3/4]"
                            />
                            <div>
                              <h3 className="font-serif text-lg font-semibold text-[#352A29]">{tpl.name}</h3>
                              <p className="text-xs text-[#6E5B58]">{tpl.category?.name}</p>
                            </div>
                            <div className="flex gap-2">
                              <Button size="sm" className="flex-1" onClick={() => handleUseTemplate(tpl.id)}>
                                Customize Suite
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => handleToggleFavorite(tpl)} title="Remove">
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'rsvps' && (
                  <RsvpManagerPanel invitations={invitations} onDataChanged={loadDashboard} />
                )}

                {activeTab === 'guests' && (
                  <GuestManagerPanel invitations={invitations} />
                )}

                {activeTab === 'messages' && (() => {
                  const filteredWishes = messages.filter((m) => {
                    if (wishFilterInv !== 'all' && String(m.invitation_id) !== wishFilterInv) return false
                    if (wishFilterStatus !== 'all' && m.status !== wishFilterStatus) return false
                    return true
                  })
                  return (
                    <div className="space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <h1 className="font-serif text-3xl font-bold text-[#352A29]">Guest Wishes &amp; Messages</h1>
                          <p className="text-sm text-[#6E5B58]">Approve, reject, hide, or delete congratulatory notes from guests.</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={wishFilterInv}
                            onChange={(e) => setWishFilterInv(e.target.value)}
                            className="px-4 py-2 rounded-full border border-[#C6A15B]/40 bg-white text-xs font-medium"
                          >
                            <option value="all">All Invitations</option>
                            {invitations.map((inv) => (
                              <option key={inv.id} value={String(inv.id)}>{inv.title}</option>
                            ))}
                          </select>
                          <select
                            value={wishFilterStatus}
                            onChange={(e) => setWishFilterStatus(e.target.value)}
                            className="px-4 py-2 rounded-full border border-[#C6A15B]/40 bg-white text-xs font-medium"
                          >
                            <option value="all">All Statuses</option>
                            <option value="approved">Approved</option>
                            <option value="pending">Pending Review</option>
                            <option value="rejected">Rejected</option>
                            <option value="hidden">Hidden</option>
                          </select>
                        </div>
                      </div>

                      {filteredWishes.length === 0 ? (
                        <EmptyState
                          icon={MessageSquareHeart}
                          title="No guest wishes found"
                          description="Warm wishes left by guests on your public invitation will appear here."
                        />
                      ) : (
                        <div className="space-y-3">
                          {filteredWishes.map((m) => (
                            <div key={m.id} className="rounded-2xl bg-white border border-[#C6A15B]/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-serif font-semibold text-[#352A29]">{m.guest_name}</span>
                                  <Badge variant={m.status === 'approved' ? 'success' : (m.status === 'hidden' || m.status === 'rejected') ? 'danger' : 'warning'}>
                                    {m.status}
                                  </Badge>
                                  {m.is_flagged && <Badge variant="warning">Flagged</Badge>}
                                  <span className="text-xs text-[#7A5C66]">on {m.invitation_title}</span>
                                </div>
                                <p className="text-sm text-[#4A383E]">{m.message}</p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {m.status !== 'approved' && (
                                  <Button size="sm" variant="outline" onClick={() => handleModerateMessage(m, 'approved')}>Approve</Button>
                                )}
                                {m.status !== 'rejected' && (
                                  <Button size="sm" variant="outline" onClick={() => handleModerateMessage(m, 'rejected')}>Reject</Button>
                                )}
                                {m.status !== 'hidden' && (
                                  <Button size="sm" variant="outline" onClick={() => handleModerateMessage(m, 'hidden')}>Hide</Button>
                                )}
                                <Button size="sm" variant="ghost" onClick={() => handleDeleteMessage(m)}>
                                  <Trash2 className="w-4 h-4 text-rose-600" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })()}

                {activeTab === 'profile' && (
                  <div className="max-w-2xl space-y-6">
                    <div>
                      <h1 className="font-serif text-3xl font-bold text-[#352A29]">Profile Settings</h1>
                      <p className="text-sm text-[#6E5B58]">Update your personal details and profile photo.</p>
                    </div>

                    <form onSubmit={handleSaveProfile} className="rounded-3xl bg-white border border-[#C6A15B]/30 p-7 shadow-card space-y-5">
                      <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-[#C6A15B]/20">
                        {profileForm.avatar_url ? (
                          <img src={profileForm.avatar_url} alt={profileForm.full_name} className="w-16 h-16 rounded-full object-cover border-2 border-[#C6A15B]" />
                        ) : (
                          <div className="w-16 h-16 rounded-full bg-[#782B3A] text-[#FFF9F1] flex items-center justify-center font-serif text-xl font-bold">
                            {(profileForm.full_name || 'W')[0].toUpperCase()}
                          </div>
                        )}
                        <div className="space-y-1.5">
                          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#C6A15B]/50 bg-[#FFF9F1] text-xs font-semibold cursor-pointer hover:border-[#782B3A]">
                            <Upload className="w-3.5 h-3.5 text-[#782B3A]" />
                            {uploadingAvatar ? 'Uploading...' : 'Upload Profile Photo'}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              disabled={uploadingAvatar}
                              onChange={(e) => handleUploadAvatar(e.target.files?.[0])}
                            />
                          </label>
                          <p className="text-[11px] text-[#6E5B58]">Email: {user?.email} · Account Role: <strong className="uppercase">{user?.role}</strong></p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <ProfileInput label="Full Name" value={profileForm.full_name} onChange={(v) => setProfileForm({ ...profileForm, full_name: v })} required />
                        <ProfileInput label="Partner Name" value={profileForm.partner_name} onChange={(v) => setProfileForm({ ...profileForm, partner_name: v })} />
                        <ProfileInput label="Phone Number" value={profileForm.phone} onChange={(v) => setProfileForm({ ...profileForm, phone: v })} />
                        <ProfileInput label="Wedding Date" type="date" value={profileForm.wedding_date} onChange={(v) => setProfileForm({ ...profileForm, wedding_date: v })} />
                      </div>
                      <ProfileInput label="Profile Image URL" value={profileForm.avatar_url} onChange={(v) => setProfileForm({ ...profileForm, avatar_url: v })} />
                      <ProfileInput label="City / Wedding Location" value={profileForm.location} onChange={(v) => setProfileForm({ ...profileForm, location: v })} />
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1.5">Bio / Notes</label>
                        <textarea
                          rows={3}
                          value={profileForm.bio}
                          onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1] text-sm"
                        />
                      </div>
                      <Button type="submit" disabled={savingProfile}>
                        {savingProfile ? 'Saving...' : 'Save Profile'}
                      </Button>
                    </form>
                  </div>
                )}

                {activeTab === 'account' && (
                  <div className="space-y-6 max-w-3xl">
                    <div>
                      <h1 className="font-serif text-3xl font-bold text-[#352A29]">Account Settings</h1>
                      <p className="text-sm text-[#6E5B58]">Manage your password, connected sign-in methods, active session, and account privacy.</p>
                    </div>

                    {/* Change Password */}
                    <form onSubmit={handleChangePassword} className="rounded-3xl bg-white border border-[#C6A15B]/30 p-7 shadow-card space-y-4 max-w-xl">
                      <h2 className="font-serif text-xl font-semibold text-[#352A29]">Change Password</h2>
                      <ProfileInput
                        label="Current Password"
                        type="password"
                        value={pwForm.current_password}
                        onChange={(v) => setPwForm({ ...pwForm, current_password: v })}
                        required
                      />
                      <ProfileInput
                        label="New Password (min 8 chars)"
                        type="password"
                        value={pwForm.new_password}
                        onChange={(v) => setPwForm({ ...pwForm, new_password: v })}
                        required
                      />
                      <Button type="submit" disabled={savingPw}>
                        {savingPw ? 'Updating...' : 'Update Password'}
                      </Button>
                    </form>

                    {/* Google Account & Session Management */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="rounded-3xl bg-white border border-[#C6A15B]/30 p-6 shadow-card space-y-2">
                        <h3 className="font-serif text-lg font-semibold text-[#352A29]">Google Sign-In Status</h3>
                        <Badge variant={user?.google_connected ? 'success' : 'default'}>
                          {user?.google_connected ? 'Google Account Linked' : 'Email & Password Sign-In'}
                        </Badge>
                        <p className="text-xs text-[#6E5B58] pt-1">
                          {user?.google_connected
                            ? `Signed in with Google for ${user.email}.`
                            : 'Your account uses standard email and password authentication.'}
                        </p>
                      </div>

                      <div className="rounded-3xl bg-white border border-[#C6A15B]/30 p-6 shadow-card space-y-3">
                        <h3 className="font-serif text-lg font-semibold text-[#352A29]">Session Management</h3>
                        <p className="text-xs text-[#6E5B58]">
                          Active JWT browser session for <strong>{user?.email}</strong> ({user?.role}).
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" onClick={() => refreshMe().then(() => toast.success('Session verified!'))}>
                            Verify Session
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              logout()
                              navigate('/login')
                            }}
                          >
                            <LogOut className="w-3.5 h-3.5" /> Sign Out
                          </Button>
                        </div>
                      </div>
                    </div>

                    {!isAdmin && (
                      <div className="rounded-3xl bg-rose-50/70 border border-rose-200 p-6 max-w-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h3 className="font-serif text-lg font-semibold text-rose-950">Delete Account</h3>
                          <p className="text-xs text-rose-800/80">Permanently remove your profile, invitations, guests, and RSVP history.</p>
                        </div>
                        <Button variant="danger" size="sm" onClick={() => setShowDeleteAccountConfirm(true)}>
                          Delete Account
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </DashboardErrorBoundary>
        </main>
      </div>

      <ExportDialog
        isOpen={exportInvId !== null}
        onClose={() => setExportInvId(null)}
        invitationId={exportInvId}
      />

      <ShareInvitationModal
        isOpen={shareInv !== null}
        onClose={() => setShareInv(null)}
        invitation={shareInv}
      />

      <ConfirmDialog
        isOpen={showDeleteAccountConfirm}
        title="Permanently Delete Your Account?"
        description="This action cannot be undone. All of your wedding invitations, photos, guest lists, RSVP responses, and wishes will be permanently deleted."
        confirmLabel="Yes, Delete My Account"
        variant="danger"
        onCancel={() => setShowDeleteAccountConfirm(false)}
        onConfirm={handleDeleteAccount}
      />
    </div>
  )
}

function ProfileInput({ label, value, onChange, type = 'text', required = false }) {
  return (
    <div>
      <label className="block text-xs font-semibold uppercase tracking-wider text-[#5F4B52] mb-1.5">{label}</label>
      <input
        type={type}
        required={required}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1] text-sm"
      />
    </div>
  )
}
