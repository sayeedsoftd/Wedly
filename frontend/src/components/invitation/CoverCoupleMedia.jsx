import { useRef, useState } from 'react'
import { ArrowLeftRight, Camera, ImagePlus, Loader2, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { resolveMediaUrl } from '../../services/api'
import { WeddingIllustration } from './WeddingIllustrations'

export function CoverCoupleMedia({
  coverPhotos = [],
  scene = 'bengali-wedding',
  primaryColor = '#782B3A',
  secondaryColor = '#C6A15B',
  inkColor = '#352A29',
  ivoryColor = '#FFF9F1',
  coverActions = null,
  interactive = false,
  className = 'w-full h-full',
}) {
  const addInputRef = useRef(null)
  const replaceInputRef = useRef(null)
  const [replaceIndex, setReplaceIndex] = useState(null)

  const items = Array.isArray(coverPhotos) ? coverPhotos.filter((p) => p && p.image_url).slice(0, 2) : []
  const canEdit = Boolean(interactive && coverActions)

  const hiddenInputs = canEdit ? (
    <>
      <input
        ref={addInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        aria-label="Upload cover couple photos"
        onChange={(e) => {
          if (e.target.files?.length) {
            coverActions.uploadCoverFiles?.(e.target.files)
          }
          e.target.value = ''
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Replace cover couple photo"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file && replaceIndex !== null) {
            coverActions.replaceCoverPhoto?.(file, replaceIndex)
          }
          setReplaceIndex(null)
          e.target.value = ''
        }}
      />
    </>
  ) : null

  if (items.length === 0) {
    return (
      <div
        className={`relative group flex items-center justify-center ${className}`}
        onDragOver={(e) => {
          if (canEdit) e.preventDefault()
        }}
        onDrop={(e) => {
          if (!canEdit) return
          e.preventDefault()
          e.stopPropagation()
          if (e.dataTransfer?.files?.length) {
            coverActions.uploadCoverFiles?.(e.dataTransfer.files)
          }
        }}
      >
        {hiddenInputs}
        <WeddingIllustration
          scene={scene}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          inkColor={inkColor}
          ivoryColor={ivoryColor}
          className="w-full h-full pointer-events-none"
        />

        {canEdit && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              addInputRef.current?.click()
            }}
            className="absolute bottom-1 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFDF9]/95 border border-[#C6A15B] text-[#782B3A] hover:bg-[#782B3A] hover:text-[#FFF9F1] text-[10px] font-semibold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
            title="Upload 1 couple photo or 2 separate Groom & Bride photos"
          >
            {coverActions.uploading ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Camera className="w-3 h-3" />
            )}
            Upload Couple Photo
          </button>
        )}
      </div>
    )
  }

  const renderPortrait = (ph, idx) => {
    const resolvedSrc = resolveMediaUrl(ph.image_url)
    const isDataOrBlob = /^(data:|blob:)/i.test(resolvedSrc)

    return (
      <div
        key={ph.id || idx}
        className="group/tile relative w-full h-full overflow-hidden rounded-2xl border-2 bg-[#F9F2E7] shadow-sm"
        style={{ borderColor: secondaryColor }}
        onDragOver={(e) => {
          if (canEdit) e.preventDefault()
        }}
        onDrop={(e) => {
          if (!canEdit) return
          e.preventDefault()
          e.stopPropagation()
          if (e.dataTransfer?.files?.[0]) {
            coverActions.replaceCoverPhoto?.(e.dataTransfer.files[0], idx)
          }
        }}
      >
        <img
          src={resolvedSrc}
          alt={items.length === 2 ? (idx === 0 ? 'Groom portrait' : 'Bride portrait') : 'Couple portrait'}
          crossOrigin={isDataOrBlob ? undefined : 'anonymous'}
          draggable={false}
          className="w-full h-full block object-cover"
          style={{ objectPosition: ph.position || 'center top' }}
        />

        {ph.isUploading && (
          <div className="absolute inset-0 bg-[#FFF9F1]/75 flex flex-col items-center justify-center gap-1">
            <Loader2 className="w-4 h-4 animate-spin text-[#782B3A]" />
            <span className="text-[10px] font-semibold text-[#782B3A]">Saving...</span>
          </div>
        )}

        {canEdit && !ph.isUploading && (
          <div className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-0 group-hover/tile:opacity-100 focus-within:opacity-100 transition-opacity z-20">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                setReplaceIndex(idx)
                replaceInputRef.current?.click()
              }}
              aria-label={`Replace cover photo ${idx + 1}`}
              title="Replace photo"
              className="p-1 rounded-full bg-white/95 border border-[#C6A15B]/70 text-[#352A29] hover:text-[#782B3A] shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                coverActions.removeCoverPhoto?.(idx)
              }}
              aria-label={`Remove cover photo ${idx + 1}`}
              title="Remove photo"
              className="p-1 rounded-full bg-white/95 border border-rose-200 text-rose-600 hover:bg-rose-50 shadow-sm cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={`relative group ${className}`}>
      {hiddenInputs}

      {items.length === 1 ? (
        <div className="w-full h-full px-3">{renderPortrait(items[0], 0)}</div>
      ) : (
        <div className="w-full h-full grid grid-cols-2 gap-2.5">
          {items.map((ph, idx) => renderPortrait(ph, idx))}
        </div>
      )}

      {canEdit && (
        <div
          className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {items.length < 2 ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                addInputRef.current?.click()
              }}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#782B3A] text-[#FFF9F1] text-[9px] font-semibold shadow-sm hover:bg-[#5C1F30] whitespace-nowrap cursor-pointer"
            >
              <ImagePlus className="w-2.5 h-2.5 text-[#C6A15B]" /> Add 2nd Photo
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                coverActions.swapCoverPhotos?.()
              }}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#C6A15B] text-[#352A29] text-[9px] font-semibold shadow-sm hover:text-[#782B3A] whitespace-nowrap cursor-pointer"
              title="Swap left and right photos"
            >
              <ArrowLeftRight className="w-2.5 h-2.5" /> Swap
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              coverActions.resetToIllustration?.()
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#C6A15B] text-[#6E5B58] text-[9px] font-semibold shadow-sm hover:text-[#782B3A] whitespace-nowrap cursor-pointer"
            title="Switch back to illustrated couple artwork"
          >
            <Sparkles className="w-2.5 h-2.5 text-[#C6A15B]" /> Art
          </button>
        </div>
      )}
    </div>
  )
}
