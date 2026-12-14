import { isElementEditableForMode } from '../../editor/elementDefaults'
import { resolveMediaUrl } from '../../services/api'
import { CoverCoupleMedia } from '../invitation/CoverCoupleMedia'
import { DesignDecorationSvg, FloralCorner, WeddingIllustration } from '../invitation/WeddingIllustrations'
import { WeddingPhotoGallery } from '../invitation/WeddingPhotoGallery'

export function CanvasRenderer({
  page,
  invitation,
  width = 420,
  height = 620,
  editingTextId = null,
  onInlineTextChange = null,
  onFinishTextEdit = null,
  interactive = false,
  mode = 'invitation',
  galleryActions = null,
  coverActions = null,
  onElementPointerDown = null,
  onElementDoubleClick = null,
  selectedElementId = null,
  showGrid = false,
}) {
  const theme = invitation?.theme_config_json || {}
  const bg = page?.background_json || {}
  const elements = [...(page?.content_json?.elements || [])].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))

  const bgColor = bg.color || theme.backgroundColor || '#FFF9F1'
  const gradient = bg.gradient || ''
  const bgImage = resolveMediaUrl(bg.image_url || '')
  const isBgDataOrBlob = /^(data:|blob:)/i.test(bgImage)
  const bgOpacity = bg.opacity !== undefined ? Number(bg.opacity) : 0.25
  const bgPosition = bg.position || 'center'
  const bgSize = bg.size === 'contain' ? 'contain' : 'cover'
  const pattern = bg.pattern || 'none'
  const primaryColor = theme.primaryColor || '#782B3A'
  const secondaryColor = theme.secondaryColor || '#C6A15B'

  return (
    <div
      className="relative overflow-hidden select-none shadow-editorial"
      style={{
        width: `${width}px`,
        height: `${height}px`,
        backgroundColor: bgColor,
        backgroundImage: gradient || undefined,
      }}
    >
      {/* Background Image (rendered as <img> for consistent aspect ratio + deterministic export capture) */}
      {bgImage && (
        <img
          src={bgImage}
          alt=""
          crossOrigin={isBgDataOrBlob ? undefined : 'anonymous'}
          draggable={false}
          className="pointer-events-none absolute inset-0 w-full h-full"
          style={{
            objectFit: bgSize,
            objectPosition: bgPosition,
            opacity: bgOpacity,
          }}
        />
      )}

      {/* Pattern Overlay */}
      {pattern === 'dots' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(${secondaryColor}45 1.2px, transparent 1.2px)`,
            backgroundSize: '18px 18px',
          }}
        />
      )}
      {pattern === 'lattice' && (
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: `repeating-linear-gradient(45deg, ${secondaryColor}40 0, ${secondaryColor}40 1px, transparent 0, transparent 22px)`,
          }}
        />
      )}
      {pattern === 'double-border' && (
        <div className="pointer-events-none absolute inset-3 rounded-xl border-2" style={{ borderColor: `${secondaryColor}90` }}>
          <div className="absolute inset-1.5 rounded-lg border" style={{ borderColor: `${primaryColor}55` }} />
        </div>
      )}
      {pattern === 'floral-corners' && (
        <>
          <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute top-2 left-2 w-16 h-16" />
          <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute top-2 right-2 w-16 h-16 -scale-x-100" />
          <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute bottom-2 left-2 w-16 h-16 -scale-y-100" />
          <FloralCorner primaryColor={primaryColor} secondaryColor={secondaryColor} className="pointer-events-none absolute bottom-2 right-2 w-16 h-16 -scale-x-100 -scale-y-100" />
        </>
      )}

      {/* Optional Editor Grid */}
      {showGrid && (
        <div
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(120,43,58,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(120,43,58,0.08) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />
      )}

      {/* Rendered Elements */}
      {elements.map((el) => {
        if (el.visible === false) return null
        const canUserEdit = isElementEditableForMode(el, mode)
        const isEditingThis = interactive && canUserEdit && editingTextId === el.id
        const isSelected = interactive && selectedElementId === el.id

        return (
          <div
            key={el.id}
            data-element-id={el.id}
            onPointerDown={(e) => {
              if (!interactive || isEditingThis) return
              onElementPointerDown?.(e, el)
            }}
            onDoubleClick={(e) => {
              if (!interactive || !canUserEdit) return
              e.stopPropagation()
              onElementDoubleClick?.(el)
            }}
            style={{
              position: 'absolute',
              left: `${el.x}px`,
              top: `${el.y}px`,
              width: `${el.width}px`,
              height: `${el.height}px`,
              transform: `rotate(${el.rotation || 0}deg)`,
              zIndex: el.zIndex || 1,
              opacity: el.opacity !== undefined ? el.opacity : 1,
              cursor: interactive
                ? el.locked || !canUserEdit
                  ? 'default'
                  : isEditingThis
                  ? 'text'
                  : 'move'
                : 'default',
            }}
            className={isSelected && !isEditingThis ? 'outline outline-1 outline-[#782B3A]/70' : ''}
          >
            {el.type === 'text' && (
              isEditingThis ? (
                <textarea
                  autoFocus
                  value={el.text || ''}
                  maxLength={el.maxLength > 0 ? el.maxLength : undefined}
                  onChange={(e) => onInlineTextChange?.(el.id, e.target.value)}
                  onBlur={() => onFinishTextEdit?.()}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') onFinishTextEdit?.()
                  }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="w-full h-full resize-none outline-2 outline-dashed outline-[#782B3A] rounded p-1 overflow-hidden"
                  style={{
                    backgroundColor: el.backgroundColor || 'transparent',
                    borderRadius: el.backgroundColor ? '6px' : undefined,
                    fontFamily: `"${el.fontFamily || 'Playfair Display'}", "Noto Serif Bengali", "Hind Siliguri", serif`,
                    fontSize: `${el.fontSize || 16}px`,
                    fontWeight: el.fontWeight || 400,
                    fontStyle: el.fontStyle || 'normal',
                    textDecoration: el.textDecoration || 'none',
                    textAlign: el.textAlign || 'center',
                    color: el.color || '#352A29',
                    lineHeight: el.lineHeight || 1.35,
                    letterSpacing: `${el.letterSpacing || 0}px`,
                    textTransform: el.textTransform || 'none',
                  }}
                />
              ) : (
                <div
                  className="w-full h-full whitespace-pre-wrap break-words flex items-center justify-center px-1"
                  style={{
                    backgroundColor: el.backgroundColor || 'transparent',
                    borderRadius: el.backgroundColor ? `${el.borderRadius ?? 6}px` : undefined,
                    boxShadow:
                      el.backgroundColor && el.backgroundFeather !== false
                        ? `0 0 8px 4px ${el.backgroundColor}`
                        : undefined,
                    fontFamily: `"${el.fontFamily || 'Playfair Display'}", "Noto Serif Bengali", "Hind Siliguri", serif`,
                    fontSize: `${el.fontSize || 16}px`,
                    fontWeight: el.fontWeight || 400,
                    fontStyle: el.fontStyle || 'normal',
                    textDecoration: el.textDecoration || 'none',
                    textAlign: el.textAlign || 'center',
                    justifyContent:
                      el.textAlign === 'left'
                        ? 'flex-start'
                        : el.textAlign === 'right'
                        ? 'flex-end'
                        : 'center',
                    color: el.color || '#352A29',
                    lineHeight: el.lineHeight || 1.35,
                    letterSpacing: `${el.letterSpacing || 0}px`,
                    textTransform: el.textTransform || 'none',
                  }}
                >
                  {el.text}
                </div>
              )
            )}

            {el.type === 'image' && (() => {
              const resolvedUrl = resolveMediaUrl(el.url)
              const isDataOrBlob = /^(data:|blob:)/i.test(resolvedUrl)
              return (
                <div
                  className="w-full h-full overflow-hidden"
                  style={{
                    borderRadius: `${el.borderRadius || 0}px`,
                    border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor || '#C6A15B'}` : 'none',
                  }}
                >
                  <img
                    src={resolvedUrl}
                    alt={el.name || 'Invitation media'}
                    crossOrigin={isDataOrBlob ? undefined : 'anonymous'}
                    draggable={false}
                    className="w-full h-full pointer-events-none"
                    style={{
                      objectFit: el.objectFit || 'cover',
                      transform: el.crop?.zoom
                        ? `scale(${el.crop.zoom}) translate(${el.crop.offsetX || 0}%, ${el.crop.offsetY || 0}%)`
                        : undefined,
                    }}
                  />
                </div>
              )
            })()}

            {el.type === 'gallery' && (
              <WeddingPhotoGallery
                photos={invitation?.photos || el.photos || []}
                photoPositions={invitation?.design_json?.galleryPositions || {}}
                compact
                interactivePlaceholder={interactive}
                galleryActions={interactive ? galleryActions : null}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                mutedColor={theme.mutedColor || '#6E5B58'}
                borderRadius={el.borderRadius ?? 12}
                borderWidth={el.borderWidth ?? 1.5}
                borderColor={el.borderColor || `${secondaryColor}75`}
                objectFit={el.objectFit || 'cover'}
                objectPosition={el.objectPosition || 'center center'}
                spacing={el.spacing ?? 8}
              />
            )}

            {el.type === 'illustration' && (
              el.name === 'Couple Illustration' || el.isCoverCouple ? (
                <CoverCoupleMedia
                  coverPhotos={invitation?.design_json?.coverPhotos || []}
                  scene={el.svgKey || 'bengali-wedding'}
                  primaryColor={el.primaryColor || primaryColor}
                  secondaryColor={el.secondaryColor || secondaryColor}
                  inkColor={theme.textColor || '#352A29'}
                  ivoryColor={bgColor}
                  coverActions={interactive ? coverActions : null}
                  interactive={interactive}
                />
              ) : (
                <WeddingIllustration
                  scene={el.svgKey || 'bengali-wedding'}
                  primaryColor={el.primaryColor || primaryColor}
                  secondaryColor={el.secondaryColor || secondaryColor}
                  ivoryColor={bgColor}
                  className="w-full h-full pointer-events-none"
                />
              )
            )}

            {el.type === 'decoration' && (
              el.url ? (
                <img src={el.url} alt={el.name} draggable={false} className="w-full h-full object-contain pointer-events-none" />
              ) : (
                <DesignDecorationSvg
                  svgKey={el.svgKey || 'floral-corner'}
                  primaryColor={el.primaryColor || primaryColor}
                  secondaryColor={el.secondaryColor || secondaryColor}
                  className="w-full h-full pointer-events-none"
                />
              )
            )}

            {el.type === 'shape' && (
              <ShapeRenderer element={el} />
            )}
          </div>
        )
      })}
    </div>
  )
}

function ShapeRenderer({ element }) {
  const { shapeType, fillColor = '#F3E5C9', strokeColor = '#C6A15B', strokeWidth = 2, borderRadius = 12 } = element
  if (shapeType === 'line') {
    return (
      <div className="w-full h-full flex items-center">
        <div className="w-full" style={{ height: `${Math.max(1, strokeWidth)}px`, backgroundColor: strokeColor }} />
      </div>
    )
  }
  if (shapeType === 'circle') {
    return (
      <div
        className="w-full h-full rounded-full"
        style={{ backgroundColor: fillColor, border: `${strokeWidth}px solid ${strokeColor}` }}
      />
    )
  }
  if (shapeType === 'heart') {
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
        <path
          d="M50 86 C26 68, 12 52, 12 34 C12 20, 23 12, 34 12 C42 12, 47 17, 50 23 C53 17, 58 12, 66 12 C77 12, 88 20, 88 34 C88 52, 74 68, 50 86 Z"
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={strokeWidth * 1.5}
        />
      </svg>
    )
  }
  if (shapeType === 'star') {
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full" fill="none">
        <path
          d="M50 10 L61 36 L90 40 L68 59 L74 88 L50 74 L26 88 L32 59 L10 40 L39 36 Z"
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={strokeWidth * 1.5}
        />
      </svg>
    )
  }
  return (
    <div
      className="w-full h-full"
      style={{
        backgroundColor: fillColor,
        border: `${strokeWidth}px solid ${strokeColor}`,
        borderRadius: `${borderRadius}px`,
      }}
    />
  )
}
