import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, ExternalLink, Facebook, MessageCircle, Send, Share2, X } from 'lucide-react'
import { useToast } from '../../contexts/ToastContext'
import { Button } from '../common/UI'

export function ShareInvitationModal({ isOpen, onClose, invitation }) {
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  const [customNote, setCustomNote] = useState('')

  const publicUrl = useMemo(() => {
    if (!invitation?.slug) return window.location.href
    return `${window.location.origin}/invite/${invitation.slug}`
  }, [invitation?.slug])

  const coupleNames = invitation
    ? `${invitation.groom_name || 'Groom'} & ${invitation.bride_name || 'Bride'}`
    : 'the Couple'

  const defaultMessage = `You're invited to celebrate the wedding of ${coupleNames}! View the invitation here: ${publicUrl}`

  useEffect(() => {
    if (isOpen) {
      setCustomNote(defaultMessage)
      setCopied(false)
    }
  }, [isOpen, defaultMessage])

  if (!isOpen || !invitation) return null

  const shareText = customNote.trim() || defaultMessage
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  const isMobileDevice = typeof navigator !== 'undefined' && /android|iphone|ipad|ipod/i.test(navigator.userAgent || '')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl)
      setCopied(true)
      toast.success('Invitation link copied to clipboard!')
      setTimeout(() => setCopied(false), 2500)
    } catch {
      toast.error('Could not copy link automatically. Please copy from the URL field.')
    }
  }

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: `${coupleNames} — Wedding Invitation`,
        text: shareText,
        url: publicUrl,
      })
    } catch (err) {
      if (err?.name !== 'AbortError') {
        toast.info('Share sheet closed.')
      }
    }
  }

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(publicUrl)}&quote=${encodeURIComponent(shareText)}`
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(publicUrl)}&text=${encodeURIComponent(`You're invited to celebrate the wedding of ${coupleNames}!`)}`

  const handleMessengerShare = async () => {
    if (isMobileDevice) {
      window.open(`fb-messenger://share/?link=${encodeURIComponent(publicUrl)}`, '_blank', 'noopener,noreferrer')
      toast.info('Opened Messenger share dialog.')
      return
    }
    try {
      await navigator.clipboard.writeText(shareText)
      toast.info('Share message copied. Opened Messenger so you can paste & send.')
    } catch {
      toast.info('Opened Messenger.')
    }
    window.open('https://www.messenger.com/', '_blank', 'noopener,noreferrer')
  }

  const previewTitle = invitation.seo?.title || `${coupleNames} — ${invitation.wedding_title || 'Wedding Invitation'} | WEDLY`
  const previewDesc =
    invitation.seo?.description ||
    invitation.couple_intro ||
    invitation.custom_message ||
    `Celebrate the wedding of ${coupleNames}. View events, venue directions, and RSVP.`
  const previewImage =
    invitation.seo?.image_url ||
    invitation.thumbnail_url ||
    `${window.location.origin}/api/public/invitations/${invitation.slug}/cover-image.svg`

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FFFDF9] rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-editorial border border-[#C6A15B]/45 space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-serif text-xl font-bold text-[#352A29]">Share Your Invitation</h3>
            <p className="text-xs text-[#6E5B58]">Invite family &amp; friends with a single free link</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-[#F3E5C9]/50" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {invitation.status !== 'published' && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
            This invitation is currently <strong>{invitation.status}</strong>. Publish it first so guests can open the shared link.
          </div>
        )}

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1.5">
            Public Invitation URL
          </label>
          <div className="flex gap-2">
            <input
              readOnly
              value={publicUrl}
              className="flex-1 px-3 py-2 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1] text-xs font-mono text-[#352A29]"
            />
            <Button size="sm" onClick={handleCopy}>
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1.5">
            Share Message
          </label>
          <textarea
            rows={2}
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1] text-xs text-[#352A29]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => toast.info('Opened WhatsApp share dialog.')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold"
          >
            <MessageCircle className="w-4 h-4" /> WhatsApp
          </a>
          <a
            href={facebookUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => toast.info('Opened Facebook share dialog.')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs font-semibold"
          >
            <Facebook className="w-4 h-4" /> Facebook
          </a>
          <button
            type="button"
            onClick={handleMessengerShare}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-semibold"
          >
            <MessageCircle className="w-4 h-4" /> Messenger
          </button>
          <a
            href={telegramUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => toast.info('Opened Telegram share dialog.')}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-semibold"
          >
            <Send className="w-4 h-4" /> Telegram
          </a>
          {canNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#C6A15B]/50 bg-[#F3E5C9]/50 hover:bg-[#F3E5C9] text-[#5C1F30] text-xs font-semibold"
            >
              <Share2 className="w-4 h-4" /> Share Sheet
            </button>
          )}
          <a
            href={`/invite/${invitation.slug}${invitation.status !== 'published' ? '?preview=1' : ''}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#782B3A]/30 bg-white hover:bg-[#FFF9F1] text-[#782B3A] text-xs font-semibold"
          >
            <ExternalLink className="w-4 h-4" /> Open Invite
          </a>
        </div>

        {/* Social Media Open Graph Preview Card */}
        <div className="space-y-1.5 pt-2 border-t border-[#C6A15B]/25">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58]">
            Social Link Preview (WhatsApp &amp; Facebook)
          </p>
          <div className="rounded-2xl border border-[#C6A15B]/35 overflow-hidden bg-white">
            <img
              src={previewImage}
              alt={coupleNames}
              className="w-full h-36 object-cover bg-[#FFF9F1]"
            />
            <div className="p-3 space-y-0.5">
              <p className="text-[10px] uppercase tracking-wider text-[#6E5B58] truncate">{window.location.host}</p>
              <p className="font-serif text-sm font-bold text-[#352A29] line-clamp-1">{previewTitle}</p>
              <p className="text-[11px] text-[#6E5B58] line-clamp-2">{previewDesc}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
