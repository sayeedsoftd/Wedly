import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  Layers,
  MailOpen,
  MessageCircleHeart,
  Music,
  Pause,
  Send,
  Share2,
  Sparkles,
  X,
} from 'lucide-react'
import api, { getErrorMessage } from '../services/api'
import { useToast } from '../contexts/ToastContext'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { useInvitationMusic } from '../utils/musicPlayer'
import { ErrorState, PageLoader } from '../components/common/UI'
import { ResponsiveCanvasCard, ScrollableWeddingInvitation } from '../components/invitation/ScrollableWeddingInvitation'
import { ShareInvitationModal } from '../components/sharing/ShareInvitationModal'
import { ExportDialog } from '../components/export/ExportDialog'
import { CoverCoupleMedia } from '../components/invitation/CoverCoupleMedia'
import {
  FloralCorner,
  WeddingIllustration,
  resolveCoverIllustration,
} from '../components/invitation/WeddingIllustrations'

function getOrCreateAnonVisitorId() {
  try {
    const key = 'wedly_anon_visitor_id'
    let val = localStorage.getItem(key)
    if (!val) {
      val = `v_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
      localStorage.setItem(key, val)
    }
    return val
  } catch {
    return `v_${Date.now().toString(36)}`
  }
}

function detectClientDeviceCategory() {
  if (typeof window === 'undefined') return 'desktop'
  const w = window.innerWidth
  if (w < 768) return 'mobile'
  if (w < 1024) return 'tablet'
  return 'desktop'
}

export function PublicInvitePage() {
  const { slug } = useParams()
  const [searchParams] = useSearchParams()
  const isPreview = searchParams.get('preview') === '1'
  const prefersReducedMotion = useReducedMotion()
  const toast = useToast()

  const [invitation, setInvitation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [opened, setOpened] = useState(false)
  const [viewMode, setViewMode] = useState('scroll') // 'scroll' | 'pages'
  const [activeCardPageIdx, setActiveCardPageIdx] = useState(0)

  const touchStartXRef = useRef(null)
  const trackedSlugRef = useRef(null)

  // RSVP form
  const [rsvpForm, setRsvpForm] = useState({
    guest_name: '',
    email: '',
    phone: '',
    attendance_status: 'accepts',
    num_attendees: 1,
    dietary_preferences: '',
    message: '',
  })
  const [eventRsvps, setEventRsvps] = useState({})
  const [rsvpSubmitting, setRsvpSubmitting] = useState(false)
  const [rsvpSubmitted, setRsvpSubmitted] = useState(false)
  const [rsvpError, setRsvpError] = useState('')

  // Guest wish form
  const [wishForm, setWishForm] = useState({ guest_name: '', message: '' })
  const [wishSubmitting, setWishSubmitting] = useState(false)

  const [lightboxIndex, setLightboxIndex] = useState(null)
  const [showShareModal, setShowShareModal] = useState(false)
  const [showExportDialog, setShowExportDialog] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    api
      .get(`/public/invitations/${slug}`, { params: isPreview ? { preview: true } : {} })
      .then((res) => {
        if (active) {
          const data = res.data?.data
          setInvitation(data)
          setActiveCardPageIdx(0)
          if (data?.events?.length) {
            const initEv = {}
            data.events.forEach((ev) => {
              initEv[ev.id] = 'accepts'
            })
            setEventRsvps(initEv)
          }
          try {
            if (!isPreview && localStorage.getItem(`wedly_rsvp_done_${slug}`)) {
              setRsvpSubmitted(true)
            }
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'This invitation could not be found.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [slug, isPreview])

  // Record a deduplicated anonymous visit for published invitations
  useEffect(() => {
    if (!invitation || isPreview || invitation.status !== 'published') return
    if (trackedSlugRef.current === invitation.slug) return
    trackedSlugRef.current = invitation.slug

    const visitorId = getOrCreateAnonVisitorId()
    api
      .post(`/public/invitations/${invitation.slug}/visit`, {
        visitor_id: visitorId,
        referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
        device_category: detectClientDeviceCategory(),
      })
      .catch(() => {
        // Non-blocking analytics call
      })
  }, [invitation, isPreview])

  const design = invitation?.design_json || {}
  const musicEnabled = Boolean(design.musicEnabled)
  const { isPlaying, musicError, toggleMusic } = useInvitationMusic({
    enabled: musicEnabled,
    preset: design.musicPreset || 'soft-piano',
    customUrl: design.musicUrl || '',
  })

  useEffect(() => {
    if (musicError) toast.info(musicError)
  }, [musicError, toast])

  // Keyboard Left/Right navigation in Page-Flip mode
  const pages = invitation?.pages || []
  useEffect(() => {
    if (viewMode !== 'pages' || pages.length <= 1) return undefined
    const onKey = (e) => {
      if (e.key === 'ArrowRight') {
        setActiveCardPageIdx((i) => Math.min(pages.length - 1, i + 1))
      } else if (e.key === 'ArrowLeft') {
        setActiveCardPageIdx((i) => Math.max(0, i - 1))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [viewMode, pages.length])

  // Dynamic Document SEO & Open Graph Metadata
  const seoMeta = useMemo(() => {
    if (!invitation) {
      return {
        title: 'Invitation Unavailable | WEDLY',
        description: 'WEDLY Digital Wedding Invitations',
        robots: 'noindex, nofollow',
      }
    }
    const baseSeo = invitation.seo || {}
    const coupleNames = `${invitation.groom_name} & ${invitation.bride_name}`
    const canonical = baseSeo.canonical_url || `${window.location.origin}/invite/${invitation.slug}`
    return {
      title: baseSeo.title || `${coupleNames} — ${invitation.wedding_title || 'Wedding Invitation'} | WEDLY`,
      description:
        baseSeo.description ||
        invitation.couple_intro ||
        invitation.custom_message ||
        `You are invited to celebrate the wedding of ${coupleNames}.`,
      image:
        baseSeo.image_url ||
        `${window.location.origin}/api/public/invitations/${invitation.slug}/cover-image.svg`,
      url: canonical,
      canonicalUrl: canonical,
      robots: isPreview || invitation.status !== 'published' ? 'noindex, nofollow' : baseSeo.robots || 'index, follow',
    }
  }, [invitation, isPreview])

  useDocumentMeta(seoMeta)

  if (loading) return <PageLoader />
  if (error || !invitation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFF9F1] p-6">
        <ErrorState message={error || 'Invitation unavailable.'} />
      </div>
    )
  }

  const photos = invitation.photos || []
  const events = invitation.events || []
  const theme = invitation.theme_config_json || {}
  const primaryColor = theme.primaryColor || '#782B3A'
  const secondaryColor = theme.secondaryColor || '#C6A15B'
  const bgColor = theme.backgroundColor || '#FFF9F1'
  const textColor = theme.textColor || '#352A29'
  const mutedColor = theme.mutedColor || '#6E5B58'
  const headingFont = theme.headingFont || 'Playfair Display'
  const coverScene = resolveCoverIllustration(theme.motif, design.coverIllustration)

  const handleSubmitRsvp = async (e) => {
    e.preventDefault()
    setRsvpError('')
    if (isPreview && invitation.status !== 'published') {
      toast.info('Publish this invitation first to accept live RSVPs.')
      return
    }
    const cleanName = rsvpForm.guest_name.trim()
    if (cleanName.length < 2) {
      setRsvpError('Please enter your full name (at least 2 characters).')
      return
    }
    if (rsvpForm.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(rsvpForm.email.trim())) {
      setRsvpError('Please enter a valid email address.')
      return
    }
    if (rsvpForm.phone.trim()) {
      const digits = rsvpForm.phone.replace(/\D/g, '')
      if (!/^[+\d\s().-]{6,25}$/.test(rsvpForm.phone.trim()) || digits.length < 6) {
        setRsvpError('Please enter a valid phone number.')
        return
      }
    }

    const attendeesCount = rsvpForm.attendance_status === 'declines' ? 1 : Math.max(1, Math.min(20, Number(rsvpForm.num_attendees) || 1))
    const eventRsvpEnabled = Boolean(invitation?.rsvp_status_info?.event_rsvp_enabled || design.eventRsvpEnabled)
    const eventResponses =
      eventRsvpEnabled && events.length > 0
        ? events.map((ev) => ({
            event_id: ev.id,
            attendance_status:
              rsvpForm.attendance_status === 'declines' ? 'declines' : (eventRsvps[ev.id] || rsvpForm.attendance_status),
            num_attendees: attendeesCount,
          }))
        : []

    let subToken = `sub_${Date.now().toString(36)}`
    try {
      const tokKey = `wedly_rsvp_tok_${slug}`
      subToken = localStorage.getItem(tokKey) || subToken
      localStorage.setItem(tokKey, subToken)
    } catch {
      // ignore storage errors
    }

    setRsvpSubmitting(true)
    try {
      await api.post(`/public/invitations/${slug}/rsvp`, {
        guest_name: cleanName,
        email: rsvpForm.email.trim() || null,
        phone: rsvpForm.phone.trim() || null,
        attendance_status: rsvpForm.attendance_status,
        num_attendees: attendeesCount,
        dietary_preferences: rsvpForm.dietary_preferences.trim() || null,
        message: rsvpForm.message.trim() || null,
        submission_token: subToken,
        event_responses: eventResponses,
      })
      try {
        localStorage.setItem(`wedly_rsvp_done_${slug}`, '1')
      } catch {
        // ignore storage errors
      }
      setRsvpSubmitted(true)
      toast.success('Thank you! Your RSVP has been recorded.')
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not submit RSVP.')
      setRsvpError(msg)
      toast.error(msg)
    } finally {
      setRsvpSubmitting(false)
    }
  }

  const handleSubmitWish = async (e) => {
    e.preventDefault()
    if (isPreview && invitation.status !== 'published') {
      toast.info('Publish this invitation first to post live wishes.')
      return
    }
    setWishSubmitting(true)
    try {
      const res = await api.post(`/public/invitations/${slug}/wishes`, wishForm)
      const created = res.data.data
      if (created.status === 'approved') {
        setInvitation((prev) => ({
          ...prev,
          guest_messages: [created, ...(prev.guest_messages || [])],
        }))
      }
      setWishForm({ guest_name: '', message: '' })
      toast.success(res.data.message || 'Blessing posted!')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not submit message.'))
    } finally {
      setWishSubmitting(false)
    }
  }

  const rsvpInfo = invitation.rsvp_status_info || { is_open: true, event_rsvp_enabled: Boolean(design.eventRsvpEnabled) }
  const eventRsvpEnabled = Boolean(rsvpInfo.event_rsvp_enabled || design.eventRsvpEnabled)

  const rsvpElement = (
    <div
      className="rounded-2xl border p-5 sm:p-6 text-left font-sans bg-[#FFFDF9] space-y-4"
      style={{ borderColor: `${secondaryColor}65` }}
    >
      <div className="flex flex-col items-center justify-center gap-1 text-center">
        <div className="flex items-center gap-2">
          <Heart className="w-4 h-4" style={{ color: primaryColor }} />
          <p className="text-xs font-medium" style={{ color: mutedColor }}>
            {design.rsvpPrompt || 'Please confirm your attendance below'}
          </p>
        </div>
        {rsvpInfo.is_open && rsvpInfo.deadline && (
          <p className="text-[11px]" style={{ color: secondaryColor }}>
            Kindly respond by {rsvpInfo.deadline}
          </p>
        )}
      </div>

      {!rsvpInfo.is_open ? (
        <div className="rounded-xl border p-5 text-center space-y-1.5" style={{ borderColor: `${secondaryColor}50`, backgroundColor: '#FFF9F1' }}>
          <p className="font-serif text-base font-semibold" style={{ color: primaryColor }}>
            RSVP Closed
          </p>
          <p className="text-xs leading-relaxed" style={{ color: mutedColor }}>
            {rsvpInfo.closed_message || 'RSVPs for this wedding invitation are currently closed.'}
          </p>
        </div>
      ) : rsvpSubmitted ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-5 text-center space-y-2">
          <CheckCircle2 className="w-7 h-7 text-emerald-700 mx-auto" />
          <p className="font-serif text-base font-semibold text-emerald-950">RSVP Confirmed</p>
          <p className="text-xs text-emerald-800">
            Thank you{rsvpForm.guest_name ? `, ${rsvpForm.guest_name}` : ''}! {invitation.groom_name} &amp; {invitation.bride_name} appreciate your response.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmitRsvp} className="space-y-3 text-xs">
          {rsvpError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
              {rsvpError}
            </div>
          )}
          <input
            type="text"
            required
            placeholder="Your Full Name *"
            value={rsvpForm.guest_name}
            onChange={(e) => setRsvpForm({ ...rsvpForm, guest_name: e.target.value })}
            className="w-full px-4 py-3 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs focus:outline-none focus:border-[#782B3A]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="email"
              placeholder="Email Address (optional)"
              value={rsvpForm.email}
              onChange={(e) => setRsvpForm({ ...rsvpForm, email: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs focus:outline-none focus:border-[#782B3A]"
            />
            <input
              type="tel"
              placeholder="Phone Number (optional)"
              value={rsvpForm.phone}
              onChange={(e) => setRsvpForm({ ...rsvpForm, phone: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs focus:outline-none focus:border-[#782B3A]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { val: 'accepts', label: 'Joyfully Accept' },
              { val: 'maybe', label: 'Maybe' },
              { val: 'declines', label: 'Regretfully Decline' },
            ].map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => setRsvpForm({ ...rsvpForm, attendance_status: opt.val })}
                className="px-3 py-3 rounded-xl border text-xs font-semibold transition-all text-center"
                style={{
                  backgroundColor: rsvpForm.attendance_status === opt.val ? primaryColor : '#FFF9F1',
                  color: rsvpForm.attendance_status === opt.val ? '#FFF9F1' : textColor,
                  borderColor: rsvpForm.attendance_status === opt.val ? primaryColor : `${secondaryColor}55`,
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {rsvpForm.attendance_status !== 'declines' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: mutedColor }}>
                    Number of Guests
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={rsvpForm.num_attendees}
                    onChange={(e) => setRsvpForm({ ...rsvpForm, num_attendees: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: mutedColor }}>
                    Dietary Preferences (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Vegetarian, Halal, Allergies..."
                    value={rsvpForm.dietary_preferences}
                    onChange={(e) => setRsvpForm({ ...rsvpForm, dietary_preferences: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
                  />
                </div>
              </div>

              {eventRsvpEnabled && events.length > 0 && (
                <div className="rounded-xl border p-3.5 space-y-2.5" style={{ borderColor: `${secondaryColor}45`, backgroundColor: '#FFF9F1' }}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: primaryColor }}>
                    Events Attending
                  </p>
                  <div className="space-y-2">
                    {events.map((ev) => (
                      <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b last:border-b-0 last:pb-0" style={{ borderColor: `${secondaryColor}25` }}>
                        <div className="min-w-0">
                          <p className="font-semibold truncate" style={{ color: textColor }}>{ev.title}</p>
                          <p className="text-[10px]" style={{ color: mutedColor }}>{ev.event_type}</p>
                        </div>
                        <div className="flex gap-1">
                          {[
                            { val: 'accepts', label: 'Accept' },
                            { val: 'maybe', label: 'Maybe' },
                            { val: 'declines', label: 'Decline' },
                          ].map((opt) => (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => setEventRsvps((prev) => ({ ...prev, [ev.id]: opt.val }))}
                              className="px-2.5 py-1 rounded-full border text-[10px] font-semibold"
                              style={{
                                backgroundColor: (eventRsvps[ev.id] || 'accepts') === opt.val ? primaryColor : 'white',
                                color: (eventRsvps[ev.id] || 'accepts') === opt.val ? '#FFF9F1' : textColor,
                                borderColor: (eventRsvps[ev.id] || 'accepts') === opt.val ? primaryColor : `${secondaryColor}50`,
                              }}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          <textarea
            rows={2}
            placeholder="Personal message or warm note..."
            value={rsvpForm.message}
            onChange={(e) => setRsvpForm({ ...rsvpForm, message: e.target.value })}
            className="w-full px-4 py-3 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs focus:outline-none focus:border-[#782B3A]"
          />

          <button
            type="submit"
            disabled={rsvpSubmitting}
            className="w-full py-3.5 rounded-full text-xs font-semibold transition-opacity disabled:opacity-60 shadow-sm"
            style={{ backgroundColor: primaryColor, color: '#FFF9F1' }}
          >
            {rsvpSubmitting ? 'Sending Response...' : 'Send RSVP Response'}
          </button>
        </form>
      )}
    </div>
  )

  const wishesElement = (
    <div
      className="rounded-2xl border p-5 sm:p-6 text-left font-sans bg-[#FFFDF9] space-y-4"
      style={{ borderColor: `${secondaryColor}65` }}
    >
      <div className="flex items-center gap-2">
        <MessageCircleHeart className="w-4 h-4" style={{ color: primaryColor }} />
        <p className="text-xs font-medium" style={{ color: mutedColor }}>
          Leave a blessing or warm note for the couple
        </p>
      </div>

      <form onSubmit={handleSubmitWish} className="space-y-2.5 text-xs">
        <input
          type="text"
          required
          placeholder="Your Name *"
          value={wishForm.guest_name}
          onChange={(e) => setWishForm({ ...wishForm, guest_name: e.target.value })}
          className="w-full px-4 py-3 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs focus:outline-none focus:border-[#782B3A]"
        />
        <textarea
          rows={2}
          required
          placeholder="Write your wedding wishes & blessings..."
          value={wishForm.message}
          onChange={(e) => setWishForm({ ...wishForm, message: e.target.value })}
          className="w-full px-4 py-3 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs focus:outline-none focus:border-[#782B3A]"
        />
        <button
          type="submit"
          disabled={wishSubmitting}
          className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 rounded-full text-xs font-semibold border transition-colors"
          style={{ borderColor: primaryColor, color: primaryColor, backgroundColor: '#FFF9F1' }}
        >
          <Send className="w-3.5 h-3.5" />
          {wishSubmitting ? 'Posting...' : 'Post Wedding Wish'}
        </button>
      </form>

      <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
        {(invitation.guest_messages || []).length === 0 ? (
          <p className="text-xs italic text-center py-2" style={{ color: mutedColor }}>
            Be the first to share a blessing for {invitation.groom_name} &amp; {invitation.bride_name}.
          </p>
        ) : (
          invitation.guest_messages.map((msg) => (
            <div
              key={msg.id}
              className="rounded-xl border p-3.5 text-xs"
              style={{ borderColor: `${secondaryColor}40`, backgroundColor: '#FFF9F1' }}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-serif font-semibold text-sm" style={{ color: primaryColor }}>
                  {msg.guest_name}
                </span>
                <span className="text-[10px]" style={{ color: mutedColor }}>
                  {new Date(msg.created_at).toLocaleDateString()}
                </span>
              </div>
              <p className="leading-relaxed" style={{ color: textColor }}>{msg.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  )

  const scrollSections = [
    { id: 'sec-cover', label: 'Cover' },
    { id: 'sec-family', label: 'Family' },
    { id: 'sec-story', label: 'Story' },
    { id: 'sec-events', label: 'Events' },
    ...(events.some((e) => e.venue_name || e.venue_address) || design.primaryVenueName ? [{ id: 'sec-venue', label: 'Venue' }] : []),
    ...(photos.length > 0 ? [{ id: 'sec-gallery', label: 'Gallery' }] : []),
    ...(design.showRsvp !== false ? [{ id: 'sec-rsvp', label: 'RSVP' }] : []),
    ...(design.showWishes !== false ? [{ id: 'sec-wishes', label: 'Wishes' }] : []),
  ]

  const jumpToSection = (sectionId) => {
    const el = document.getElementById(sectionId)
    if (el) el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' })
  }

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.changedTouches?.[0]?.clientX ?? null
  }

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null || pages.length <= 1) return
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartXRef.current
    const delta = touchStartXRef.current - endX
    if (Math.abs(delta) > 45) {
      if (delta > 0) setActiveCardPageIdx((i) => Math.min(pages.length - 1, i + 1))
      else setActiveCardPageIdx((i) => Math.max(0, i - 1))
    }
    touchStartXRef.current = null
  }

  const hasCanvasElements = pages.some((p) => Array.isArray(p.content_json?.elements) && p.content_json.elements.length > 0)
  const currentCardPage = pages[activeCardPageIdx] || pages[0]

  return (
    <div className="min-h-screen paper-surface overflow-x-hidden" style={{ backgroundColor: bgColor }}>
      {/* OPENING INVITATION ENVELOPE OVERLAY */}
      <AnimatePresence>
        {!opened && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -36 }}
            transition={{ duration: 0.55 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
            style={{ backgroundColor: bgColor }}
          >
            <div
              className="relative max-w-md w-full rounded-[28px] border-2 bg-[#FFFDF9] p-8 sm:p-10 text-center space-y-5 shadow-editorial"
              style={{ borderColor: secondaryColor }}
            >
              <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute top-3 left-3 w-14 h-14" />
              <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute top-3 right-3 w-14 h-14 -scale-x-100" />
              <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute bottom-3 left-3 w-14 h-14 -scale-y-100" />
              <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute bottom-3 right-3 w-14 h-14 -scale-x-100 -scale-y-100" />

              <p className="text-[11px] uppercase tracking-[0.28em] font-semibold relative z-10" style={{ color: secondaryColor }}>
                {design.openingCurtainText || 'You Are Cordially Invited'}
              </p>

              <div className="flex justify-center relative z-10">
                <div className="w-52 h-40">
                  <CoverCoupleMedia
                    coverPhotos={design.coverPhotos || []}
                    scene={coverScene}
                    primaryColor={primaryColor}
                    secondaryColor={secondaryColor}
                    inkColor={textColor}
                    ivoryColor={bgColor}
                  />
                </div>
              </div>

              <div className="relative z-10 space-y-1">
                <h1
                  className="text-3xl sm:text-4xl font-bold leading-tight"
                  style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
                >
                  {invitation.groom_name} &amp; {invitation.bride_name}
                </h1>
                <p className="text-xs uppercase tracking-[0.2em]" style={{ color: mutedColor }}>
                  {invitation.wedding_title}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setOpened(true)}
                className="relative z-10 inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full font-semibold text-sm shadow-sm hover:opacity-95 transition-all"
                style={{ backgroundColor: primaryColor, color: '#FFF9F1' }}
              >
                <MailOpen className="w-4 h-4" style={{ color: secondaryColor }} /> Open Invitation
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* STICKY MINIMAL ACTION BAR */}
      <header className="sticky top-0 z-30 border-b border-[#C6A15B]/25 bg-[#FFF9F1]/95 backdrop-blur-md">
        <div className="max-w-[640px] mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-serif font-semibold truncate" style={{ color: primaryColor }}>
            <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: secondaryColor }} />
            <span className="truncate">{invitation.groom_name} &amp; {invitation.bride_name}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {musicEnabled && (
              <button
                type="button"
                onClick={toggleMusic}
                title={isPlaying ? 'Pause music' : 'Play background music'}
                aria-label={isPlaying ? 'Pause background music' : 'Play background music'}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-full bg-white border border-[#C6A15B]/45 hover:border-[#782B3A]"
                style={{ color: primaryColor }}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Music className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Music'}</span>
              </button>
            )}

            {hasCanvasElements && pages.length > 1 && (
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === 'scroll' ? 'pages' : 'scroll'))}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-full bg-white border border-[#C6A15B]/45 hover:border-[#782B3A]"
                style={{ color: primaryColor }}
                title={viewMode === 'scroll' ? 'Switch to Page Cards view' : 'Switch to Story Scroll view'}
              >
                {viewMode === 'scroll' ? <Layers className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{viewMode === 'scroll' ? 'Pages' : 'Story'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowExportDialog(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-full bg-white border border-[#C6A15B]/45 hover:border-[#782B3A]"
              style={{ color: primaryColor }}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </button>

            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-full bg-white border border-[#C6A15B]/45 hover:border-[#782B3A]"
              style={{ color: primaryColor }}
            >
              <Share2 className="w-3.5 h-3.5" /> Share
            </button>
          </div>
        </div>

        {/* Section jump navigation pills in scroll mode */}
        {viewMode === 'scroll' && (
          <div className="max-w-[640px] mx-auto px-3 sm:px-4 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {scrollSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => jumpToSection(sec.id)}
                className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[#C6A15B]/35 bg-white/80 hover:bg-[#FFFDF9]"
                style={{ color: mutedColor }}
              >
                {sec.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* INVITATION VIEWER BODY */}
      <main className="px-3 py-5 sm:px-6 sm:py-10">
        {viewMode === 'pages' && currentCardPage ? (
          <div className="max-w-[600px] mx-auto space-y-6">
            <div className="flex items-center justify-between gap-2 px-1">
              <button
                type="button"
                disabled={activeCardPageIdx === 0}
                onClick={() => setActiveCardPageIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border bg-white text-xs font-semibold disabled:opacity-35"
                style={{ borderColor: `${secondaryColor}60`, color: primaryColor }}
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <div className="text-center">
                <p className="text-xs font-serif font-semibold" style={{ color: primaryColor }}>
                  {currentCardPage.title || `Page ${activeCardPageIdx + 1}`}
                </p>
                <p className="text-[11px]" style={{ color: mutedColor }}>
                  Page {activeCardPageIdx + 1} of {pages.length} · Swipe or use arrow keys
                </p>
              </div>
              <button
                type="button"
                disabled={activeCardPageIdx >= pages.length - 1}
                onClick={() => setActiveCardPageIdx((i) => Math.min(pages.length - 1, i + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border bg-white text-xs font-semibold disabled:opacity-35"
                style={{ borderColor: `${secondaryColor}60`, color: primaryColor }}
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div
              className="flex justify-center"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentCardPage.id || activeCardPageIdx}
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -18 }}
                  transition={{ duration: 0.28 }}
                >
                  <ResponsiveCanvasCard page={currentCardPage} invitation={invitation} />
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="flex flex-wrap justify-center gap-1.5">
              {pages.map((p, idx) => (
                <button
                  key={p.id || idx}
                  type="button"
                  onClick={() => setActiveCardPageIdx(idx)}
                  className="px-3 py-1 rounded-full text-[11px] font-medium border transition-colors"
                  style={{
                    backgroundColor: idx === activeCardPageIdx ? primaryColor : '#FFFDF9',
                    color: idx === activeCardPageIdx ? '#FFF9F1' : textColor,
                    borderColor: idx === activeCardPageIdx ? primaryColor : `${secondaryColor}50`,
                  }}
                >
                  {idx + 1}. {p.title}
                </button>
              ))}
            </div>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setViewMode('scroll')}
                className="text-xs font-semibold underline"
                style={{ color: primaryColor }}
              >
                Switch to Full Scrollable Wedding Suite (Events, Venue, Gallery &amp; RSVP)
              </button>
            </div>
          </div>
        ) : (
          <ScrollableWeddingInvitation
            invitation={invitation}
            events={events}
            photos={photos}
            guestMessages={invitation.guest_messages || []}
            interactive
            rsvpSection={rsvpElement}
            wishesSection={wishesElement}
            onPhotoClick={(ph) => {
              const idx = photos.findIndex((item) => item.id === ph.id)
              setLightboxIndex(idx >= 0 ? idx : 0)
            }}
          />
        )}
      </main>

      {/* GALLERY LIGHTBOX WITH PREV/NEXT */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-[#352A29]/90 flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div className="relative max-w-2xl w-full flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="self-end mb-3 text-white hover:text-[#C6A15B]"
              aria-label="Close lightbox"
            >
              <X className="w-6 h-6" />
            </button>
            <div className="relative w-full flex items-center justify-center">
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxIndex((i) => (i - 1 + photos.length) % photos.length)}
                  className="absolute left-2 p-2 rounded-full bg-black/50 text-white hover:bg-black/75"
                  aria-label="Previous photo"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              <img
                src={photos[lightboxIndex].image_url}
                alt={photos[lightboxIndex].caption || 'Wedding memory'}
                className="w-full max-h-[78vh] object-contain rounded-2xl"
              />
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxIndex((i) => (i + 1) % photos.length)}
                  className="absolute right-2 p-2 rounded-full bg-black/50 text-white hover:bg-black/75"
                  aria-label="Next photo"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
            {photos[lightboxIndex].caption && (
              <p className="text-center text-[#FFF9F1] text-sm mt-3">{photos[lightboxIndex].caption}</p>
            )}
          </div>
        </div>
      )}

      <ShareInvitationModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        invitation={invitation}
      />

      <ExportDialog
        isOpen={showExportDialog}
        onClose={() => setShowExportDialog(false)}
        publicSlug={isPreview ? null : slug}
        initialInvitation={invitation}
      />
    </div>
  )
}
