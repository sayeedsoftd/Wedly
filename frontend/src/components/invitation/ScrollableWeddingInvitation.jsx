import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Calendar, Clock, ExternalLink, Heart, MapPin, Navigation, Sparkles } from 'lucide-react'
import { buildGoogleCalendarUrl, formatReadableDate } from './InvitationPageCanvas'
import { CanvasRenderer } from '../editor/CanvasRenderer'
import { ensureGalleryElementOnPages } from '../../editor/elementDefaults'
import { BorderOverlay } from './InvitationMotif'
import { CoverCoupleMedia } from './CoverCoupleMedia'
import { WeddingPhotoGallery } from './WeddingPhotoGallery'
import {
  DelicateHeart,
  FloralCorner,
  FloralDivider,
  WeddingIllustration,
  resolveCoverIllustration,
  resolveEventIllustration,
} from './WeddingIllustrations'

export function buildGoogleMapsUrl(venueName, venueAddress, explicitUrl) {
  if (explicitUrl && String(explicitUrl).trim()) return String(explicitUrl).trim()
  const q = [venueName, venueAddress].filter((s) => s && String(s).trim()).join(', ')
  if (!q) return ''
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

function useWeddingCountdown(weddingDate) {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, status: 'upcoming' })

  useEffect(() => {
    if (!weddingDate) return undefined
    const calc = () => {
      const target = new Date(`${weddingDate}T16:00:00`).getTime()
      if (Number.isNaN(target)) return
      const diff = target - Date.now()
      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, status: 'arrived' })
        return
      }
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
        status: 'upcoming',
      })
    }
    calc()
    const timer = setInterval(calc, 1000)
    return () => clearInterval(timer)
  }, [weddingDate])

  return timeLeft
}

export function ScrollableWeddingInvitation({
  invitation,
  events = [],
  photos = [],
  guestMessages = [],
  rsvpSection = null,
  wishesSection = null,
  onPhotoClick = null,
  interactive = true,
}) {
  const prefersReducedMotion = useReducedMotion()
  const countdown = useWeddingCountdown(invitation?.wedding_date)

  const theme = invitation?.theme_config_json || {}
  const design = invitation?.design_json || {}
  const pages = invitation?.pages || []

  const primaryColor = theme.primaryColor || '#782B3A'
  const secondaryColor = theme.secondaryColor || '#C6A15B'
  const backgroundColor = theme.backgroundColor || '#FFF9F1'
  const textColor = theme.textColor || '#352A29'
  const mutedColor = theme.mutedColor || '#6E5B58'
  const headingFont = theme.headingFont || 'Playfair Display'
  const bodyFont = theme.bodyFont || 'Plus Jakarta Sans'
  const accentFont = theme.accentFont || 'Great Vibes'
  const motif = theme.motif || 'arch-crest'
  const borderStyle = theme.borderStyle || 'double-ornate'

  const showIllustrations = design.showIllustrations !== false && theme.showIllustrations !== false
  const coverScene = resolveCoverIllustration(motif, design.coverIllustration)
  const storyScene =
    design.storyIllustration && design.storyIllustration !== 'auto'
      ? design.storyIllustration
      : 'couple-bicycle'

  const coverPage = pages.find((p) => p.page_type === 'cover')
  const messagePage = pages.find((p) => p.page_type === 'message')
  const storyPage = pages.find((p) => p.page_type === 'story')
  const customPages = pages.filter((p) => p.page_type === 'custom' && p.is_visible !== false)
  const visiblePages = pages.filter((p) => p.is_visible !== false)
  const hasImportedArtwork =
    visiblePages.some((p) => Boolean(p.background_json?.image_url)) ||
    (invitation?.source_type && invitation.source_type !== 'scratch') ||
    (invitation?.template?.source_type && invitation.template.source_type !== 'scratch')

  const groom = invitation?.groom_name || 'Groom'
  const bride = invitation?.bride_name || 'Bride'

  const revealProps = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 20 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.15 },
        transition: { duration: 0.55, ease: 'easeOut' },
      }

  return (
    <div
      className="w-full max-w-[580px] mx-auto rounded-[28px] overflow-hidden shadow-editorial border relative"
      style={{
        backgroundColor,
        color: textColor,
        borderColor: `${secondaryColor}65`,
        fontFamily: `"${bodyFont}", "Hind Siliguri", sans-serif`,
      }}
    >
      {design.backgroundImage && (
        <div
          className="pointer-events-none fixed sm:absolute inset-0 bg-cover opacity-10"
          style={{
            backgroundImage: `url(${design.backgroundImage})`,
            backgroundPosition: design.imagePosition || 'center',
          }}
        />
      )}

      {hasImportedArtwork ? (
        <div className="p-4 sm:p-6 space-y-6">
          {visiblePages.map((vp, idx) => (
            <div key={vp.id || idx} className="flex justify-center">
              <ResponsiveCanvasCard
                page={{
                  ...vp,
                  content_json: vp.content_json || vp.layout_json || {},
                  style_json: vp.style_json || vp.layout_json?.style_json || { width: 420, height: 620 },
                }}
                invitation={invitation}
              />
            </div>
          ))}
        </div>
      ) : (
      <>
      {/* SECTION 01 — WEDDING COVER */}
      <div id="sec-cover">
      {Array.isArray(coverPage?.content_json?.elements) && coverPage.content_json.elements.length > 0 ? (
        <section className="p-4 sm:p-6 flex justify-center">
          <ResponsiveCanvasCard page={coverPage} invitation={invitation} />
        </section>
      ) : (
      <section className="relative px-6 pt-12 pb-14 sm:px-10 sm:pt-14 sm:pb-16 text-center">
        <BorderOverlay borderStyle={borderStyle} primaryColor={primaryColor} secondaryColor={secondaryColor} />
        {showIllustrations && (
          <>
            <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute top-4 left-4 w-16 h-16 sm:w-20 sm:h-20" />
            <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute top-4 right-4 w-16 h-16 sm:w-20 sm:h-20 -scale-x-100" />
          </>
        )}

        <motion.div {...revealProps} className="relative z-10 flex flex-col items-center gap-4">
          <p className="text-[11px] uppercase tracking-[0.28em] font-semibold" style={{ color: secondaryColor }}>
            {coverPage?.content_json?.subtitle || design.coverBadge || 'Shubho Bibaho · Wedding Invitation'}
          </p>

          {(showIllustrations || (Array.isArray(design.coverPhotos) && design.coverPhotos.length > 0)) && (
            <div className="w-64 h-52 sm:w-72 sm:h-56 my-1">
              <CoverCoupleMedia
                coverPhotos={design.coverPhotos || []}
                scene={coverScene}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                inkColor={textColor}
                ivoryColor={backgroundColor}
              />
            </div>
          )}

          <div className="space-y-1">
            <h1
              className="text-4xl sm:text-5xl font-bold leading-tight"
              style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
            >
              {groom}
            </h1>
            <div className="flex items-center justify-center gap-3 py-0.5">
              <span className="w-10 h-px" style={{ backgroundColor: secondaryColor }} />
              <span
                className="text-3xl sm:text-4xl"
                style={{ fontFamily: `"${accentFont}", cursive`, color: secondaryColor }}
              >
                &amp;
              </span>
              <span className="w-10 h-px" style={{ backgroundColor: secondaryColor }} />
            </div>
            <h1
              className="text-4xl sm:text-5xl font-bold leading-tight"
              style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
            >
              {bride}
            </h1>
          </div>

          <DelicateHeart primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-7 h-7" />

          <p className="text-xs sm:text-sm uppercase tracking-[0.22em] font-medium" style={{ color: textColor }}>
            {invitation?.wedding_title || 'The Wedding Celebration'}
          </p>
          <p className="text-sm font-medium" style={{ color: mutedColor }}>
            {formatReadableDate(invitation?.wedding_date)}
          </p>
        </motion.div>
      </section>
      )}
      </div>

      <div className="flex justify-center py-2">
        <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-60 h-8" />
      </div>

      {/* SECTION 02 — FAMILY INVITATION */}
      <motion.section id="sec-family" {...revealProps} className="px-6 py-10 sm:px-10 text-center space-y-5">
        <p className="text-xs uppercase tracking-[0.26em] font-semibold" style={{ color: secondaryColor }}>
          {messagePage?.content_json?.heading || 'With Blessings of Our Families'}
        </p>

        <div className="rounded-2xl border p-6 bg-[#FFFDF9] space-y-4" style={{ borderColor: `${secondaryColor}55` }}>
          <div>
            <p className="text-[11px] uppercase tracking-widest mb-1" style={{ color: secondaryColor }}>Bride&apos;s Family</p>
            <p className="font-serif text-base sm:text-lg font-semibold" style={{ color: primaryColor }}>
              {invitation?.bride_parents || "Bride's Parents"}
            </p>
          </div>

          <div className="flex items-center justify-center gap-3">
            <span className="w-8 h-px" style={{ backgroundColor: `${secondaryColor}70` }} />
            <Heart className="w-3.5 h-3.5" style={{ color: secondaryColor }} />
            <span className="w-8 h-px" style={{ backgroundColor: `${secondaryColor}70` }} />
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-widest mb-1" style={{ color: secondaryColor }}>Groom&apos;s Family</p>
            <p className="font-serif text-base sm:text-lg font-semibold" style={{ color: primaryColor }}>
              {invitation?.groom_parents || "Groom's Parents"}
            </p>
          </div>
        </div>

        <p className="text-sm sm:text-base leading-relaxed max-w-md mx-auto" style={{ color: textColor }}>
          {invitation?.custom_message ||
            messagePage?.content_json?.announcement ||
            'Together with our families, we joyfully invite you to bless our union.'}
        </p>
      </motion.section>

      <div className="flex justify-center py-2">
        <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-60 h-8" />
      </div>

      {/* SECTION 03 — WEDDING STORY */}
      <motion.section id="sec-story" {...revealProps} className="px-6 py-10 sm:px-10 text-center space-y-5">
        <p className="text-xs uppercase tracking-[0.26em] font-semibold" style={{ color: secondaryColor }}>
          Our Journey Together
        </p>
        <h2
          className="text-2xl sm:text-3xl font-bold"
          style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
        >
          {storyPage?.content_json?.heading || 'Our Love Story'}
        </h2>

        {showIllustrations && (
          <div className="flex justify-center">
            <WeddingIllustration
              scene={storyScene}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              inkColor={textColor}
              ivoryColor={backgroundColor}
              className="w-56 h-44"
            />
          </div>
        )}

        {invitation?.couple_intro && (
          <p className="text-sm sm:text-base italic max-w-md mx-auto" style={{ color: mutedColor }}>
            “{invitation.couple_intro}”
          </p>
        )}

        <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: textColor }}>
          {storyPage?.content_json?.story_body ||
            'From the first conversation to this sacred promise, thank you for being part of our story.'}
        </p>

        {Array.isArray(storyPage?.content_json?.milestones) && storyPage.content_json.milestones.length > 0 && (
          <div className="space-y-2.5 text-left max-w-md mx-auto pt-2">
            {storyPage.content_json.milestones.map((m, i) => (
              <div
                key={i}
                className="flex items-start gap-3 rounded-xl border px-4 py-3 bg-[#FFFDF9]"
                style={{ borderColor: `${secondaryColor}50` }}
              >
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: secondaryColor }} />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: primaryColor }}>
                    {m.year}
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: mutedColor }}>{m.caption}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.section>

      <div className="flex justify-center py-2">
        <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-60 h-8" />
      </div>

      {/* SECTION 04 — WEDDING EVENTS */}
      <motion.section id="sec-events" {...revealProps} className="px-6 py-10 sm:px-10 space-y-6">
        <div className="text-center space-y-1.5">
          <p className="text-xs uppercase tracking-[0.26em] font-semibold" style={{ color: secondaryColor }}>
            Save the Dates
          </p>
          <h2
            className="text-2xl sm:text-3xl font-bold"
            style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
          >
            Wedding Ceremonies &amp; Events
          </h2>
        </div>

        <div className="space-y-4">
          {events.map((ev, idx) => (
            <div
              key={ev.id || idx}
              className="rounded-2xl border bg-[#FFFDF9] p-5 shadow-card space-y-3"
              style={{ borderColor: `${secondaryColor}65` }}
            >
              {ev.image_url && (
                <div className="overflow-hidden rounded-xl border" style={{ borderColor: `${secondaryColor}45` }}>
                  <img src={ev.image_url} alt={ev.title} className="w-full h-40 object-cover" />
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
                {showIllustrations && (
                  <WeddingIllustration
                    scene={resolveEventIllustration(ev.event_type)}
                    primaryColor={primaryColor}
                    secondaryColor={secondaryColor}
                    inkColor={textColor}
                    ivoryColor={backgroundColor}
                    className="w-24 h-24 shrink-0"
                  />
                )}

                <div className="flex-1 min-w-0 space-y-1.5">
                  <span
                    className="inline-block text-[10px] font-semibold uppercase tracking-widest px-3 py-0.5 rounded-full"
                    style={{ backgroundColor: `${primaryColor}14`, color: primaryColor }}
                  >
                    {ev.event_type}
                  </span>
                  <h3
                    className="text-xl font-bold"
                    style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
                  >
                    {ev.title}
                  </h3>
                  <div className="space-y-1 text-xs" style={{ color: mutedColor }}>
                    <p className="flex items-center justify-center sm:justify-start gap-1.5">
                      <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: secondaryColor }} />
                      {formatReadableDate(ev.event_date)}
                    </p>
                    {(ev.start_time || ev.end_time) && (
                      <p className="flex items-center justify-center sm:justify-start gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: secondaryColor }} />
                        {ev.start_time || ''} {ev.end_time ? `– ${ev.end_time}` : ''}
                      </p>
                    )}
                    {(ev.venue_name || ev.venue_address) && (
                      <p className="flex items-start justify-center sm:justify-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: secondaryColor }} />
                        <span>
                          <strong style={{ color: textColor }}>{ev.venue_name}</strong>
                          {ev.venue_address ? ` · ${ev.venue_address}` : ''}
                        </span>
                      </p>
                    )}
                  </div>
                  {ev.description && (
                    <p className="text-xs leading-relaxed pt-1" style={{ color: textColor }}>
                      {ev.description}
                    </p>
                  )}
                </div>
              </div>

              {interactive && (
                <div className="pt-2 border-t flex flex-wrap justify-center sm:justify-start gap-2.5" style={{ borderColor: `${secondaryColor}30` }}>
                  {buildGoogleMapsUrl(ev.venue_name, ev.venue_address, ev.maps_url) && (
                    <a
                      href={buildGoogleMapsUrl(ev.venue_name, ev.venue_address, ev.maps_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-full border transition-colors"
                      style={{ borderColor: primaryColor, color: primaryColor }}
                    >
                      <Navigation className="w-3.5 h-3.5" /> Get Directions <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <a
                    href={buildGoogleCalendarUrl(ev, `${groom} & ${bride}`)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-full border transition-colors"
                    style={{ borderColor: secondaryColor, color: textColor }}
                  >
                    <Calendar className="w-3.5 h-3.5" /> Add to Calendar
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      </motion.section>

      {/* SECTION 04B — VENUE & LOCATION */}
      {(() => {
        const eventVenues = events.filter((e) => e.venue_name || e.venue_address || e.maps_url)
        const hasPrimaryVenue = Boolean(design.primaryVenueName || design.primaryVenueAddress || design.primaryVenueMapsUrl)
        const venuesToShow = hasPrimaryVenue
          ? [
              {
                title: design.primaryVenueLabel || 'Wedding Venue',
                venue_name: design.primaryVenueName || eventVenues[0]?.venue_name || '',
                venue_address: design.primaryVenueAddress || eventVenues[0]?.venue_address || '',
                maps_url: design.primaryVenueMapsUrl || eventVenues[0]?.maps_url || '',
                note: design.primaryVenueNote || '',
              },
            ]
          : eventVenues.slice(0, 2)

        if (venuesToShow.length === 0) return null

        return (
          <>
            <div className="flex justify-center py-2">
              <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-60 h-8" />
            </div>
            <motion.section id="sec-venue" {...revealProps} className="px-6 py-10 sm:px-10 space-y-5">
              <div className="text-center space-y-1.5">
                <p className="text-xs uppercase tracking-[0.26em] font-semibold" style={{ color: secondaryColor }}>
                  Location &amp; Directions
                </p>
                <h2
                  className="text-2xl sm:text-3xl font-bold"
                  style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
                >
                  Wedding Venue
                </h2>
              </div>

              <div className="space-y-3">
                {venuesToShow.map((v, idx) => {
                  const dirUrl = buildGoogleMapsUrl(v.venue_name, v.venue_address, v.maps_url)
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border bg-[#FFFDF9] p-5 sm:p-6 text-center space-y-3 shadow-card"
                      style={{ borderColor: `${secondaryColor}65` }}
                    >
                      <div
                        className="w-11 h-11 rounded-full mx-auto flex items-center justify-center border"
                        style={{ borderColor: `${secondaryColor}60`, backgroundColor: `${primaryColor}10`, color: primaryColor }}
                      >
                        <MapPin className="w-5 h-5" />
                      </div>
                      {v.title && (
                        <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: secondaryColor }}>
                          {v.title}
                        </p>
                      )}
                      {v.venue_name && (
                        <h3
                          className="text-xl font-bold"
                          style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
                        >
                          {v.venue_name}
                        </h3>
                      )}
                      {v.venue_address && (
                        <p className="text-xs sm:text-sm max-w-md mx-auto leading-relaxed" style={{ color: mutedColor }}>
                          {v.venue_address}
                        </p>
                      )}
                      {v.note && (
                        <p className="text-xs italic max-w-md mx-auto" style={{ color: textColor }}>
                          {v.note}
                        </p>
                      )}
                      {interactive && dirUrl && (
                        <div className="pt-1">
                          <a
                            href={dirUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full text-xs font-semibold shadow-sm transition-opacity hover:opacity-95"
                            style={{ backgroundColor: primaryColor, color: '#FFF9F1' }}
                          >
                            <Navigation className="w-3.5 h-3.5" style={{ color: secondaryColor }} />
                            Get Directions on Google Maps
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </motion.section>
          </>
        )
      })()}

      {/* CUSTOM PAGES (IF ADDED BY COUPLE) */}
      {customPages.map((cp) => (
        <motion.section key={cp.id} {...revealProps} className="px-6 py-8 sm:px-10 text-center space-y-3">
          <div className="flex justify-center pb-2">
            <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-52 h-7" />
          </div>
          {Array.isArray(cp.content_json?.elements) && cp.content_json.elements.length > 0 ? (
            <div className="flex justify-center">
              <ResponsiveCanvasCard page={cp} invitation={invitation} />
            </div>
          ) : (
            <>
              <h2
                className="text-2xl font-bold"
                style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
              >
                {cp.content_json?.heading || cp.title}
              </h2>
              {cp.content_json?.body && (
                <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: textColor }}>
                  {cp.content_json.body}
                </p>
              )}
            </>
          )}
        </motion.section>
      ))}

      {/* SECTION 05 — COUPLE GALLERY */}
      {photos.length > 0 && (
        <>
          <div className="flex justify-center py-2">
            <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-60 h-8" />
          </div>
          <motion.section id="sec-gallery" {...revealProps} className="px-6 py-10 sm:px-10 space-y-5">
            <div className="text-center space-y-1.5">
              <p className="text-xs uppercase tracking-[0.26em] font-semibold" style={{ color: secondaryColor }}>
                Captured Moments
              </p>
              <h2
                className="text-2xl sm:text-3xl font-bold"
                style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
              >
                Couple Photo Gallery
              </h2>
            </div>

            <WeddingPhotoGallery
              photos={photos}
              photoPositions={design.galleryPositions || {}}
              onPhotoClick={onPhotoClick}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              mutedColor={mutedColor}
            />
          </motion.section>
        </>
      )}
      </>
      )}

      {/* SECTION 06 — COUNTDOWN */}
      {invitation?.wedding_date && (
        <>
          <div className="flex justify-center py-2">
            <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-60 h-8" />
          </div>
          <motion.section id="sec-countdown" {...revealProps} className="px-6 py-10 sm:px-10 text-center space-y-5">
            <p className="text-xs uppercase tracking-[0.26em] font-semibold" style={{ color: secondaryColor }}>
              Counting Down The Moments
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold"
              style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
            >
              Until We Say Forever
            </h2>

            {countdown.status === 'arrived' ? (
              <div className="rounded-2xl border py-5 px-4 bg-[#FFFDF9]" style={{ borderColor: `${secondaryColor}65` }}>
                <p className="font-serif text-xl font-semibold" style={{ color: primaryColor }}>
                  Our Wedding Celebration Is Here!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2.5 sm:gap-4 max-w-md mx-auto">
                {[
                  { label: 'Days', val: countdown.days },
                  { label: 'Hours', val: countdown.hours },
                  { label: 'Minutes', val: countdown.minutes },
                  { label: 'Seconds', val: countdown.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-2xl border py-3.5 px-2 bg-[#FFFDF9]"
                    style={{ borderColor: `${secondaryColor}65` }}
                  >
                    <p
                      className="text-2xl sm:text-3xl font-bold tabular-nums"
                      style={{ fontFamily: `"${headingFont}", serif`, color: primaryColor }}
                    >
                      {String(unit.val).padStart(2, '0')}
                    </p>
                    <p className="text-[10px] uppercase tracking-widest mt-1" style={{ color: mutedColor }}>
                      {unit.label}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </motion.section>
        </>
      )}

      {/* SECTION 07 — RSVP */}
      {design.showRsvp !== false && rsvpSection && (
        <>
          <div className="flex justify-center py-2">
            <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-60 h-8" />
          </div>
          <motion.section id="sec-rsvp" {...revealProps} className="px-6 py-10 sm:px-10 space-y-4">
            <div className="text-center space-y-1">
              <p className="text-xs uppercase tracking-[0.26em] font-semibold" style={{ color: secondaryColor }}>
                Kindly Respond
              </p>
              <h2
                className="text-2xl sm:text-3xl font-bold"
                style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
              >
                RSVP
              </h2>
            </div>
            {rsvpSection}
          </motion.section>
        </>
      )}

      {/* SECTION 08 — WEDDING WISHES */}
      {design.showWishes !== false && (wishesSection || guestMessages.length > 0) && (
        <>
          <div className="flex justify-center py-2">
            <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-60 h-8" />
          </div>
          <motion.section id="sec-wishes" {...revealProps} className="px-6 py-10 sm:px-10 space-y-4">
            <div className="text-center space-y-1">
              <p className="text-xs uppercase tracking-[0.26em] font-semibold" style={{ color: secondaryColor }}>
                Blessings &amp; Notes
              </p>
              <h2
                className="text-2xl sm:text-3xl font-bold"
                style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
              >
                Wedding Wishes
              </h2>
            </div>
            {wishesSection}
          </motion.section>
        </>
      )}

      {/* SECTION 09 — FOOTER */}
      <footer
        id="sec-footer"
        className="px-6 py-12 sm:px-10 text-center space-y-3 border-t"
        style={{ borderColor: `${secondaryColor}45`, backgroundColor: `${primaryColor}08` }}
      >
        <DelicateHeart primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-6 h-6 mx-auto" />
        <h3
          className="text-2xl font-bold"
          style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
        >
          {groom} &amp; {bride}
        </h3>
        <p className="text-xs font-medium" style={{ color: mutedColor }}>
          {formatReadableDate(invitation?.wedding_date)}
        </p>
        <p className="text-xs max-w-sm mx-auto leading-relaxed" style={{ color: textColor }}>
          {design.footerThankYou || 'Your presence and warm blessings mean the world to us as we begin our forever.'}
        </p>
        <p className="text-[11px] uppercase tracking-[0.22em] pt-3 opacity-75" style={{ color: mutedColor }}>
          Crafted with WEDLY
        </p>
      </footer>
    </div>
  )
}

export function ResponsiveCanvasCard({ page, invitation }) {
  const [containerWidth, setContainerWidth] = useState(420)
  const normalizedPage = ensureGalleryElementOnPages(invitation, [page])[0] || page
  const w = normalizedPage?.style_json?.width || 420
  const h = normalizedPage?.style_json?.height || 620
  const scale = Math.min(1, containerWidth / w)

  return (
    <div
      ref={(node) => {
        if (node) {
          const nextW = Math.min(500, node.parentElement?.clientWidth ? node.parentElement.clientWidth - 16 : 420)
          if (Math.abs(nextW - containerWidth) > 8 && nextW > 200) {
            setContainerWidth(nextW)
          }
        }
      }}
      style={{ width: `${Math.round(w * scale)}px`, height: `${Math.round(h * scale)}px` }}
      className="overflow-hidden rounded-2xl shadow-editorial"
    >
      <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', pointerEvents: 'none' }}>
        <CanvasRenderer page={normalizedPage} invitation={invitation} width={w} height={h} />
      </div>
    </div>
  )
}
