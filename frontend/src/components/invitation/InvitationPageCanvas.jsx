import { Calendar, Clock, MapPin, Sparkles, ExternalLink } from 'lucide-react'
import { BorderOverlay, InvitationMotif } from './InvitationMotif'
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

export function formatReadableDate(dateStr) {
  if (!dateStr) return 'Date to be announced'
  try {
    const parsed = new Date(`${dateStr}T00:00:00`)
    if (Number.isNaN(parsed.getTime())) return dateStr
    return parsed.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return dateStr
  }
}

export function buildGoogleCalendarUrl(event, coupleTitle) {
  const title = encodeURIComponent(`${coupleTitle} — ${event.title}`)
  const details = encodeURIComponent(event.description || `${event.event_type} celebration`)
  const location = encodeURIComponent([event.venue_name, event.venue_address].filter(Boolean).join(', '))
  const datePart = (event.event_date || '20270619').replaceAll('-', '')
  const startPart = (event.start_time || '16:00').replace(':', '') + '00'
  const endPart = (event.end_time || '20:00').replace(':', '') + '00'
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${datePart}T${startPart}/${datePart}T${endPart}&details=${details}&location=${location}`
}

export function InvitationPageCanvas({
  invitation,
  page,
  events = [],
  photos = [],
  guestMessages = [],
  compact = false,
  interactive = false,
  rsvpSection = null,
  wishesSection = null,
  onPhotoClick = null,
  className = '',
}) {
  const theme = invitation?.theme_config_json || {}
  const design = invitation?.design_json || {}
  const pageStyle = page?.style_json || {}
  const pageBg = page?.background_json || {}
  const content = page?.content_json || page?.layout_json || {}

  const primaryColor = theme.primaryColor || '#782B3A'
  const secondaryColor = theme.secondaryColor || '#C6A15B'
  const backgroundColor = pageBg.color || theme.backgroundColor || '#FFF9F1'
  const textColor = theme.textColor || '#352A29'
  const mutedColor = theme.mutedColor || '#6E5B58'
  const headingFont = theme.headingFont || 'Playfair Display'
  const bodyFont = theme.bodyFont || 'Plus Jakarta Sans'
  const accentFont = theme.accentFont || 'Great Vibes'
  const motif = theme.motif || 'arch-crest'
  const borderStyle = theme.borderStyle || 'double-ornate'

  const align = pageStyle.alignment || design.textAlign || content.alignment || 'center'
  const alignClass = align === 'left' ? 'text-left items-start' : align === 'right' ? 'text-right items-end' : 'text-center items-center'

  const spacing = pageStyle.spacing || design.pageSpacing || 'comfortable'
  const paddingClass = compact
    ? 'p-4'
    : spacing === 'airy'
    ? 'px-8 py-12 sm:px-12 sm:py-14'
    : spacing === 'compact'
    ? 'px-6 py-8 sm:px-8 sm:py-9'
    : 'px-7 py-10 sm:px-10 sm:py-11'

  const fontScale = Number(design.fontSizeScale || 1)
  const showIllustration =
    pageStyle.show_illustration !== undefined
      ? pageStyle.show_illustration
      : design.showIllustrations !== undefined
      ? design.showIllustrations
      : theme.showIllustrations !== false

  const coverScene = resolveCoverIllustration(motif, design.coverIllustration)
  const storyScene = design.storyIllustration && design.storyIllustration !== 'auto'
    ? design.storyIllustration
    : 'couple-bicycle'

  const bgImage = pageBg.image_url || design.backgroundImage || ''
  const groom = invitation?.groom_name || content.groom_name || 'Groom'
  const bride = invitation?.bride_name || content.bride_name || 'Bride'
  const pageType = page?.page_type || 'cover'
  const displayedEvents = events.length > 0 ? events : content.events || []

  return (
    <div
      className={`relative overflow-hidden rounded-2xl shadow-editorial transition-colors duration-300 ${paddingClass} ${className}`}
      style={{
        backgroundColor,
        color: textColor,
        fontFamily: `"${bodyFont}", "Hind Siliguri", sans-serif`,
        fontSize: compact ? '12px' : `${15.5 * fontScale}px`,
      }}
    >
      {bgImage && (
        <div
          className="pointer-events-none absolute inset-0 bg-cover opacity-15"
          style={{
            backgroundImage: `url(${bgImage})`,
            backgroundPosition: design.imagePosition || 'center',
          }}
        />
      )}

      {showIllustration && !compact && (
        <>
          <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute top-3 left-3 w-16 h-16 opacity-80" />
          <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute top-3 right-3 w-16 h-16 -scale-x-100 opacity-80" />
          <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute bottom-3 left-3 w-16 h-16 -scale-y-100 opacity-80" />
          <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute bottom-3 right-3 w-16 h-16 -scale-x-100 -scale-y-100 opacity-80" />
        </>
      )}

      <BorderOverlay
        borderStyle={borderStyle}
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
      />

      <div className={`relative z-10 flex flex-col justify-center min-h-full gap-3 ${alignClass}`}>
        {pageType === 'cover' && (
          <>
            <p
              className="uppercase tracking-[0.26em] font-sans font-semibold"
              style={{ color: secondaryColor, fontSize: compact ? '8.5px' : '11px' }}
            >
              {content.subtitle || design.coverBadge || 'Together With Their Families'}
            </p>

            {(showIllustration || (Array.isArray(design.coverPhotos) && design.coverPhotos.length > 0)) && (
              <div className={compact ? 'w-40 h-24 my-0.5' : 'w-64 h-48 my-1'}>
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

            <div className="space-y-0.5">
              <h2
                className="font-bold leading-tight"
                style={{
                  fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`,
                  color: primaryColor,
                  fontSize: compact ? '1.15rem' : `${2.25 * fontScale}rem`,
                }}
              >
                {groom}
              </h2>
              <div className="flex items-center justify-center gap-2">
                <span className="w-6 h-px" style={{ backgroundColor: secondaryColor }} />
                <span
                  style={{
                    fontFamily: `"${accentFont}", cursive`,
                    color: secondaryColor,
                    fontSize: compact ? '1.05rem' : `${1.85 * fontScale}rem`,
                  }}
                >
                  &amp;
                </span>
                <span className="w-6 h-px" style={{ backgroundColor: secondaryColor }} />
              </div>
              <h2
                className="font-bold leading-tight"
                style={{
                  fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`,
                  color: primaryColor,
                  fontSize: compact ? '1.15rem' : `${2.25 * fontScale}rem`,
                }}
              >
                {bride}
              </h2>
            </div>

            {!compact && <DelicateHeart primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-6 h-6" />}

            <p
              className="uppercase tracking-[0.18em] font-medium"
              style={{ color: textColor, fontSize: compact ? '9px' : `${0.88 * fontScale}rem` }}
            >
              {invitation?.wedding_title || content.title || 'The Wedding Celebration'}
            </p>

            <p
              className="font-sans font-medium tracking-wide"
              style={{ color: mutedColor, fontSize: compact ? '9.5px' : '13px' }}
            >
              {formatReadableDate(invitation?.wedding_date || content.date_label)}
            </p>
          </>
        )}

        {pageType === 'message' && (
          <>
            {showIllustration && (
              <InvitationMotif
                motif={motif}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                className="w-16 h-16"
              />
            )}
            <p className="uppercase tracking-[0.24em] text-xs font-sans font-semibold" style={{ color: secondaryColor }}>
              {content.heading || 'Family Invitation'}
            </p>
            <div className="space-y-1.5 text-sm sm:text-base" style={{ color: mutedColor }}>
              <p className="font-medium" style={{ color: textColor }}>
                {invitation?.bride_parents || content.bride_parents || "Bride's Parents"}
              </p>
              <p className="text-[11px] uppercase tracking-widest" style={{ color: secondaryColor }}>together with</p>
              <p className="font-medium" style={{ color: textColor }}>
                {invitation?.groom_parents || content.groom_parents || "Groom's Parents"}
              </p>
            </div>

            <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-48 h-7 my-1" />

            <h3
              className="text-2xl sm:text-3xl font-semibold"
              style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
            >
              {groom} &amp; {bride}
            </h3>

            <p className="max-w-md leading-relaxed text-sm sm:text-base" style={{ color: textColor }}>
              {invitation?.custom_message || content.announcement || 'We joyfully invite you to celebrate our marriage.'}
            </p>

            {content.blessing_quote && (
              <blockquote
                className="max-w-md italic text-xs sm:text-sm px-4 py-3 rounded-xl border mt-1"
                style={{ borderColor: `${secondaryColor}65`, color: mutedColor, backgroundColor: '#F3E5C933' }}
              >
                “{content.blessing_quote}”
              </blockquote>
            )}
          </>
        )}

        {pageType === 'events' && (
          <>
            <p className="uppercase tracking-[0.24em] text-xs font-sans font-semibold" style={{ color: secondaryColor }}>
              {content.subheading || 'Celebration Itinerary'}
            </p>
            <h3
              className="text-2xl sm:text-3xl font-semibold mb-1"
              style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
            >
              {content.heading || 'Wedding Events'}
            </h3>
            <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-44 h-6 mb-2" />

            <div className="w-full space-y-3 text-left">
              {displayedEvents.map((ev, idx) => (
                <div
                  key={ev.id || idx}
                  className="rounded-xl border p-4 bg-[#FFFDF9]"
                  style={{ borderColor: `${secondaryColor}70` }}
                >
                  {ev.image_url && (
                    <div className="mb-2.5 overflow-hidden rounded-lg border" style={{ borderColor: `${secondaryColor}45` }}>
                      <img src={ev.image_url} alt={ev.title} className="w-full h-28 object-cover" />
                    </div>
                  )}
                  <div className="flex items-start gap-3">
                    {showIllustration && !ev.image_url && (
                      <WeddingIllustration
                        scene={resolveEventIllustration(ev.event_type)}
                        primaryColor={primaryColor}
                        secondaryColor={secondaryColor}
                        inkColor={textColor}
                        ivoryColor={backgroundColor}
                        className="w-16 h-16 shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <span
                        className="inline-block text-[10px] font-sans font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-1"
                        style={{ backgroundColor: `${primaryColor}14`, color: primaryColor }}
                      >
                        {ev.event_type}
                      </span>
                      <h4
                        className="text-base sm:text-lg font-semibold"
                        style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
                      >
                        {ev.title}
                      </h4>
                      <div className="mt-1 space-y-0.5 text-xs font-sans" style={{ color: mutedColor }}>
                        <p className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: secondaryColor }} />
                          {formatReadableDate(ev.event_date)}
                        </p>
                        {(ev.start_time || ev.end_time) && (
                          <p className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: secondaryColor }} />
                            {ev.start_time || ''} {ev.end_time ? `– ${ev.end_time}` : ''}
                          </p>
                        )}
                        {(ev.venue_name || ev.venue_address) && (
                          <p className="flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: secondaryColor }} />
                            <span>
                              <strong style={{ color: textColor }}>{ev.venue_name}</strong>
                              {ev.venue_address ? ` · ${ev.venue_address}` : ''}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {interactive && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {ev.maps_url && (
                        <a
                          href={ev.maps_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-sans font-medium px-3 py-1 rounded-full border"
                          style={{ borderColor: `${primaryColor}45`, color: primaryColor }}
                        >
                          <MapPin className="w-3 h-3" /> Directions <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <a
                        href={buildGoogleCalendarUrl(ev, `${groom} & ${bride}`)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-sans font-medium px-3 py-1 rounded-full border"
                        style={{ borderColor: `${secondaryColor}75`, color: textColor }}
                      >
                        <Calendar className="w-3 h-3" /> Add to Calendar
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {pageType === 'story' && (
          <>
            {showIllustration && (
              <WeddingIllustration
                scene={storyScene}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                inkColor={textColor}
                ivoryColor={backgroundColor}
                className="w-44 h-36"
              />
            )}
            <p className="uppercase tracking-[0.24em] text-xs font-sans font-semibold" style={{ color: secondaryColor }}>
              {groom} &amp; {bride}
            </p>
            <h3
              className="text-2xl sm:text-3xl font-semibold"
              style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
            >
              {content.heading || 'Our Love Story'}
            </h3>
            <p className="max-w-md text-sm sm:text-base italic" style={{ color: mutedColor }}>
              {invitation?.couple_intro || content.intro}
            </p>
            <p className="max-w-md leading-relaxed text-sm" style={{ color: textColor }}>
              {content.story_body || 'Every chapter of our journey has led us to this joyous day.'}
            </p>

            {Array.isArray(content.milestones) && content.milestones.length > 0 && (
              <div className="w-full max-w-md space-y-2 text-left mt-1">
                {content.milestones.map((m, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 rounded-xl px-3.5 py-2.5 border bg-[#FFFDF9]"
                    style={{ borderColor: `${secondaryColor}55` }}
                  >
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: secondaryColor }} />
                    <div>
                      <p className="text-xs font-sans font-semibold uppercase tracking-wider" style={{ color: primaryColor }}>
                        {m.year}
                      </p>
                      <p className="text-xs font-sans" style={{ color: mutedColor }}>{m.caption}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {(pageType === 'gallery_rsvp' || pageType === 'custom') && (
          <>
            <h3
              className="text-2xl sm:text-3xl font-semibold"
              style={{ fontFamily: `"${headingFont}", "Noto Serif Bengali", serif`, color: primaryColor }}
            >
              {content.heading || page?.title || 'Memories & RSVP'}
            </h3>
            <FloralDivider primaryColor={primaryColor} secondaryColor={secondaryColor} className="w-44 h-6" />

            {content.body && (
              <p className="max-w-md leading-relaxed text-sm sm:text-base" style={{ color: textColor }}>
                {content.body}
              </p>
            )}
            {content.rsvp_prompt && (
              <p className="max-w-md text-sm" style={{ color: mutedColor }}>
                {content.rsvp_prompt}
              </p>
            )}

            {photos.length > 0 && (
              <WeddingPhotoGallery
                photos={photos}
                photoPositions={design.galleryPositions || {}}
                onPhotoClick={onPhotoClick}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                mutedColor={mutedColor}
                className="mt-2"
              />
            )}

            {rsvpSection && <div className="w-full mt-3">{rsvpSection}</div>}
            {wishesSection && <div className="w-full mt-3">{wishesSection}</div>}

            {!interactive && guestMessages.length > 0 && (
              <div className="w-full space-y-2 text-left mt-2">
                {guestMessages.slice(0, 3).map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl border p-3 text-xs font-sans bg-[#FFFDF9]"
                    style={{ borderColor: `${secondaryColor}55` }}
                  >
                    <p className="font-semibold" style={{ color: primaryColor }}>{msg.guest_name}</p>
                    <p style={{ color: mutedColor }}>{msg.message}</p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
