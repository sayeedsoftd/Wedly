import { useRef, useState } from 'react'
import { ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react'
import { resolveMediaUrl } from '../../services/api'

export function WeddingPhotoGallery({
  photos = [],
  photoPositions = {},
  compact = false,
  interactivePlaceholder = false,
  galleryActions = null,
  onPhotoClick = null,
  primaryColor = '#782B3A',
  secondaryColor = '#C6A15B',
  mutedColor = '#6E5B58',
  borderRadius = 12,
  borderWidth = 1.5,
  borderColor,
  objectFit = 'cover',
  objectPosition = 'center center',
  spacing = 8,
  className = '',
}) {
  const fileInputRef = useRef(null)
  const replaceInputRef = useRef(null)
  const [replaceTarget, setReplaceTarget] = useState(null)
  const [dragIdx, setDragIdx] = useState(null)
  const [dragOverIdx, setDragOverIdx] = useState(null)

  const items = [...(photos || [])]
    .filter((ph) => ph && ph.image_url)
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
    .slice(0, 4)

  const frameColor = borderColor || `${secondaryColor}70`
  const canEditOnCanvas = Boolean(interactivePlaceholder && galleryActions)

  const handleOpenPicker = (e) => {
    e?.stopPropagation()
    fileInputRef.current?.click()
  }

  const handleTriggerReplace = (e, ph, idx) => {
    e.stopPropagation()
    setReplaceTarget({ photo: ph, idx })
    replaceInputRef.current?.click()
  }

  const hiddenInputs = canEditOnCanvas ? (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        aria-label="Upload wedding gallery images"
        onChange={(e) => {
          if (e.target.files?.length) {
            galleryActions.uploadGalleryFiles?.(e.target.files)
          }
          e.target.value = ''
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Replace selected gallery image"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file && replaceTarget?.photo) {
            galleryActions.replaceGalleryPhoto?.(file, replaceTarget.photo, replaceTarget.idx)
          }
          setReplaceTarget(null)
          e.target.value = ''
        }}
      />
    </>
  ) : null

  if (items.length === 0) {
    if (!interactivePlaceholder) return null
    const isBusy = Boolean(galleryActions?.uploading)
    const errMsg = galleryActions?.errorMsg

    return (
      <div
        className={`w-full h-full ${className}`}
        onPointerDown={(e) => {
          if (canEditOnCanvas) e.stopPropagation()
        }}
        onDragOver={(e) => {
          if (canEditOnCanvas) e.preventDefault()
        }}
        onDrop={(e) => {
          if (!canEditOnCanvas) return
          e.preventDefault()
          e.stopPropagation()
          if (e.dataTransfer?.files?.length) {
            galleryActions.uploadGalleryFiles?.(e.dataTransfer.files)
          }
        }}
      >
        {hiddenInputs}
        <button
          type="button"
          onClick={handleOpenPicker}
          className="w-full h-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center p-4 text-center transition-colors hover:bg-white/60 cursor-pointer"
          style={{
            borderColor: `${secondaryColor}85`,
            backgroundColor: `${secondaryColor}10`,
          }}
        >
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center mb-2.5 shadow-sm"
            style={{ backgroundColor: `${primaryColor}15`, color: primaryColor }}
          >
            {isBusy ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <ImagePlus className="w-6 h-6" />
            )}
          </div>
          <p className="font-serif text-sm font-semibold" style={{ color: primaryColor }}>
            {isBusy ? 'Uploading Wedding Photos...' : 'Upload Couple Photos'}
          </p>
          <p className="text-[11px] mt-1 max-w-[230px]" style={{ color: mutedColor }}>
            Click to browse 1–4 images (JPG, PNG, WEBP)
          </p>
          {errMsg && (
            <p className="mt-2 text-[10px] font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1 max-w-[260px] w-full break-words [overflow-wrap:anywhere] max-h-20 overflow-y-auto">
              {errMsg}
            </p>
          )}
        </button>
      </div>
    )
  }

  const count = items.length

  const renderTile = (ph, idx, extraClass = '') => {
    const resolvedSrc = resolveMediaUrl(ph.image_url)
    const isDataOrBlob = /^(data:|blob:)/i.test(resolvedSrc)
    const pos = photoPositions?.[ph.id] || ph.position || objectPosition || 'center center'
    const isTileDragOver = dragOverIdx === idx && dragIdx !== null && dragIdx !== idx

    const imgEl = (
      <img
        src={resolvedSrc}
        alt={ph.caption || `Wedding photo ${idx + 1}`}
        crossOrigin={isDataOrBlob ? undefined : 'anonymous'}
        draggable={false}
        className="w-full h-full block transition-transform duration-300 group-hover:scale-[1.03]"
        style={{
          objectFit: objectFit || 'cover',
          objectPosition: pos,
        }}
      />
    )

    const sharedStyle = {
      borderRadius: `${borderRadius}px`,
      border: borderWidth > 0 ? `${borderWidth}px solid ${frameColor}` : 'none',
    }

    if (onPhotoClick) {
      return (
        <button
          key={ph.id || idx}
          type="button"
          onClick={() => onPhotoClick(ph)}
          className={`group relative overflow-hidden bg-[#F9F2E7] w-full h-full text-left focus:outline-none ${extraClass}`}
          style={sharedStyle}
        >
          {imgEl}
          {!compact && ph.caption && (
            <div className="absolute inset-x-0 bottom-0 bg-[#352A29]/65 text-white text-[10px] font-sans px-2.5 py-1.5 truncate">
              {ph.caption}
            </div>
          )}
        </button>
      )
    }

    return (
      <div
        key={ph.id || idx}
        draggable={canEditOnCanvas && !ph.isUploading}
        onPointerDown={(e) => {
          if (canEditOnCanvas) e.stopPropagation()
        }}
        onDragStart={() => {
          if (canEditOnCanvas) setDragIdx(idx)
        }}
        onDragOver={(e) => {
          if (!canEditOnCanvas) return
          e.preventDefault()
          if (dragIdx !== null && dragOverIdx !== idx) setDragOverIdx(idx)
        }}
        onDragLeave={() => {
          if (dragOverIdx === idx) setDragOverIdx(null)
        }}
        onDrop={(e) => {
          if (!canEditOnCanvas) return
          e.preventDefault()
          e.stopPropagation()
          setDragOverIdx(null)
          if (dragIdx !== null && dragIdx !== idx) {
            galleryActions.reorderGalleryPhotos?.(dragIdx, idx)
          } else if (e.dataTransfer?.files?.[0]) {
            galleryActions.replaceGalleryPhoto?.(e.dataTransfer.files[0], ph, idx)
          }
          setDragIdx(null)
        }}
        onDragEnd={() => {
          setDragIdx(null)
          setDragOverIdx(null)
        }}
        className={`group relative overflow-hidden bg-[#F9F2E7] w-full h-full ${extraClass} ${
          isTileDragOver ? 'ring-2 ring-[#782B3A] opacity-85' : ''
        } ${canEditOnCanvas ? 'cursor-grab active:cursor-grabbing' : ''}`}
        style={sharedStyle}
      >
        {imgEl}

        {ph.isUploading && (
          <div className="absolute inset-0 bg-[#FFF9F1]/75 flex flex-col items-center justify-center gap-1">
            <Loader2 className="w-5 h-5 animate-spin text-[#782B3A]" />
            <span className="text-[10px] font-semibold text-[#782B3A]">Saving...</span>
          </div>
        )}

        {canEditOnCanvas && !ph.isUploading && (
          <div className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity z-20">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => handleTriggerReplace(e, ph, idx)}
              title="Replace photo"
              aria-label={`Canvas replace photo ${idx + 1}`}
              className="p-1 rounded-full bg-white/95 border border-[#C6A15B]/60 text-[#352A29] hover:text-[#782B3A] shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                galleryActions.removeGalleryPhoto?.(ph, idx)
              }}
              title="Remove photo"
              aria-label={`Canvas remove photo ${idx + 1}`}
              className="p-1 rounded-full bg-white/95 border border-rose-200 text-rose-600 hover:bg-rose-50 shadow-sm cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}

        {!compact && ph.caption && (
          <div className="absolute inset-x-0 bottom-0 bg-[#352A29]/65 text-white text-[10px] font-sans px-2.5 py-1.5 truncate">
            {ph.caption}
          </div>
        )}
      </div>
    )
  }

  // Adaptive grid layouts for 1, 2, 3, and 4 images
  if (compact) {
    let gridContent = null
    if (count === 1) {
      gridContent = <div className="w-full h-full">{renderTile(items[0], 0)}</div>
    } else if (count === 2) {
      gridContent = (
        <div className="w-full h-full grid grid-cols-2" style={{ gap: `${spacing}px` }}>
          {items.map((ph, idx) => renderTile(ph, idx, 'min-h-0'))}
        </div>
      )
    } else if (count === 3) {
      gridContent = (
        <div
          className="w-full h-full grid grid-cols-2"
          style={{ gap: `${spacing}px`, gridTemplateRows: '1.15fr 1fr' }}
        >
          {renderTile(items[0], 0, 'col-span-2 min-h-0')}
          {renderTile(items[1], 1, 'min-h-0')}
          {renderTile(items[2], 2, 'min-h-0')}
        </div>
      )
    } else {
      gridContent = (
        <div className="w-full h-full grid grid-cols-2 grid-rows-2" style={{ gap: `${spacing}px` }}>
          {items.map((ph, idx) => renderTile(ph, idx, 'min-h-0'))}
        </div>
      )
    }

    return (
      <div className={`relative w-full h-full ${className}`}>
        {hiddenInputs}
        {gridContent}

        {canEditOnCanvas && (
          <div
            className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {count < 4 ? (
              <button
                type="button"
                onClick={handleOpenPicker}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#782B3A] text-[#FFF9F1] text-[10px] font-semibold shadow-md hover:bg-[#5C1F30] transition-colors cursor-pointer"
              >
                <ImagePlus className="w-3 h-3 text-[#C6A15B]" />
                Add Photo ({count}/4)
              </button>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-[#352A29]/75 text-[#FFF9F1] text-[9px] font-medium pointer-events-none">
                4/4 Gallery Full
              </span>
            )}
          </div>
        )}
      </div>
    )
  }

  // Responsive scrollable / card-preview layout
  if (count === 1) {
    return (
      <div className={`max-w-md mx-auto w-full ${className}`}>
        <div className="aspect-[4/3] w-full">{renderTile(items[0], 0)}</div>
      </div>
    )
  }
  if (count === 2) {
    return (
      <div className={`grid grid-cols-2 w-full ${className}`} style={{ gap: `${Math.max(10, spacing)}px` }}>
        {items.map((ph, idx) => (
          <div key={ph.id || idx} className="aspect-[4/5] w-full">
            {renderTile(ph, idx)}
          </div>
        ))}
      </div>
    )
  }
  if (count === 3) {
    return (
      <div className={`grid grid-cols-2 w-full ${className}`} style={{ gap: `${Math.max(10, spacing)}px` }}>
        <div className="col-span-2 aspect-[16/10] w-full">
          {renderTile(items[0], 0)}
        </div>
        {items.slice(1).map((ph, idx) => (
          <div key={ph.id || idx + 1} className="aspect-[4/5] w-full">
            {renderTile(ph, idx + 1)}
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className={`grid grid-cols-2 w-full ${className}`} style={{ gap: `${Math.max(10, spacing)}px` }}>
      {items.map((ph, idx) => (
        <div key={ph.id || idx} className="aspect-[4/5] w-full">
          {renderTile(ph, idx)}
        </div>
      ))}
    </div>
  )
}
