import { useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  GripVertical,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { resolveMediaUrl } from '../../services/api'
import { MAX_GALLERY_PHOTOS, useGalleryUpload } from '../../hooks/useGalleryUpload'

const POSITION_OPTIONS = [
  { label: 'Center', value: 'center center' },
  { label: 'Top (Portraits)', value: 'center top' },
  { label: 'Bottom', value: 'center bottom' },
  { label: 'Left', value: 'left center' },
  { label: 'Right', value: 'right center' },
]

export function GallerySlotManager({
  invitation,
  galleryActions = null,
  onPhotosChange,
  onUpdatePhotoPosition,
  onFocusGalleryPage,
}) {
  const multiInputRef = useRef(null)
  const fallbackGallery = useGalleryUpload({ invitation, onPhotosChange })
  const gallery = galleryActions || fallbackGallery

  const [draggedSlotIdx, setDraggedSlotIdx] = useState(null)
  const [dragOverSlotIdx, setDragOverSlotIdx] = useState(null)

  const {
    sortedPhotos,
    slotProgress,
    uploading,
    reordering,
    errorMsg,
    uploadGalleryFiles,
    replaceGalleryPhoto,
    removeGalleryPhoto,
    reorderGalleryPhotos,
  } = gallery

  const photoPositions = invitation?.design_json?.galleryPositions || {}
  const isAtLimit = sortedPhotos.length >= MAX_GALLERY_PHOTOS

  return (
    <div className="space-y-3 rounded-2xl border border-[#C6A15B]/45 bg-[#FFF9F1] p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-serif font-bold text-[#782B3A]">
            Gallery &amp; RSVP Photos ({sortedPhotos.length}/{MAX_GALLERY_PHOTOS})
          </p>
          <p className="text-[10px] text-[#6E5B58] leading-snug">
            Select up to 4 photos from your computer for Page 5.
          </p>
        </div>
        {onFocusGalleryPage && (
          <button
            type="button"
            onClick={onFocusGalleryPage}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white border border-[#C6A15B]/45 text-[10px] font-semibold text-[#782B3A] hover:border-[#782B3A]"
            title="Switch canvas to Page 5 (Gallery & RSVP)"
          >
            <Eye className="w-3 h-3" /> Page 5
          </button>
        )}
      </div>

      <input
        ref={multiInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        disabled={uploading || isAtLimit}
        onChange={(e) => {
          if (e.target.files?.length) {
            uploadGalleryFiles(e.target.files)
          }
          e.target.value = ''
        }}
      />

      {isAtLimit ? (
        <div className="rounded-xl bg-[#F3E5C9]/70 border border-[#C6A15B]/60 px-2.5 py-2 text-[11px] font-medium text-[#5C1F30]">
          Maximum 4 images uploaded. Replace or remove any image below to change.
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => multiInputRef.current?.click()}
          className="w-full py-2 px-3 rounded-xl bg-[#782B3A] text-[#FFF9F1] hover:bg-[#5C1F30] disabled:opacity-60 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <ImagePlus className="w-3.5 h-3.5 text-[#C6A15B]" />
          {uploading ? 'Uploading Selected Photos...' : `Choose Photos (Up to ${MAX_GALLERY_PHOTOS - sortedPhotos.length} more)`}
        </button>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-2.5 py-2 text-[11px] text-rose-800">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        {Array.from({ length: MAX_GALLERY_PHOTOS }).map((_, slotIdx) => {
          const photo = sortedPhotos[slotIdx] || null
          const progress = slotProgress[slotIdx]
          const isBusy = progress !== undefined || Boolean(photo?.isUploading)
          const isDragOver = dragOverSlotIdx === slotIdx && draggedSlotIdx !== null && draggedSlotIdx !== slotIdx

          if (!photo) {
            return (
              <label
                key={`slot-empty-${slotIdx}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (e.dataTransfer?.files?.length) {
                    uploadGalleryFiles(e.dataTransfer.files)
                  }
                }}
                className="relative aspect-[4/5] rounded-xl border-2 border-dashed border-[#C6A15B]/60 bg-white hover:border-[#782B3A] hover:bg-[#FFFDF9] transition-colors flex flex-col items-center justify-center p-2 text-center cursor-pointer"
              >
                <span className="absolute top-1.5 left-1.5 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-[#F3E5C9] text-[#5C1F30]">
                  #{slotIdx + 1}
                </span>
                {isBusy ? (
                  <div className="w-full px-2 space-y-1.5">
                    <Loader2 className="w-5 h-5 animate-spin text-[#782B3A] mx-auto" />
                    <p className="text-[10px] font-semibold text-[#782B3A]">{progress ?? 20}%</p>
                    <div className="h-1.5 rounded-full bg-[#F3E5C9] overflow-hidden">
                      <div className="h-full bg-[#782B3A] transition-all" style={{ width: `${progress ?? 20}%` }} />
                    </div>
                  </div>
                ) : (
                  <>
                    <ImagePlus className="w-5 h-5 text-[#782B3A] mb-1.5" />
                    <span className="text-[11px] font-semibold text-[#352A29]">Add Photo</span>
                    <span className="text-[9px] text-[#6E5B58] mt-0.5">JPG, PNG, WebP · ≤5MB</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  disabled={isBusy}
                  onChange={(e) => {
                    if (e.target.files?.length) uploadGalleryFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
              </label>
            )
          }

          const currentPosition = photoPositions[photo.id] || 'center center'

          return (
            <div
              key={photo.id}
              draggable={!isBusy && !reordering}
              onDragStart={() => setDraggedSlotIdx(slotIdx)}
              onDragOver={(e) => {
                e.preventDefault()
                if (draggedSlotIdx !== null && dragOverSlotIdx !== slotIdx) {
                  setDragOverSlotIdx(slotIdx)
                }
              }}
              onDragLeave={() => {
                if (dragOverSlotIdx === slotIdx) setDragOverSlotIdx(null)
              }}
              onDrop={(e) => {
                e.preventDefault()
                setDragOverSlotIdx(null)
                if (draggedSlotIdx !== null && draggedSlotIdx !== slotIdx) {
                  reorderGalleryPhotos(draggedSlotIdx, slotIdx)
                } else if (e.dataTransfer?.files?.[0]) {
                  replaceGalleryPhoto(e.dataTransfer.files[0], photo, slotIdx)
                }
                setDraggedSlotIdx(null)
              }}
              onDragEnd={() => {
                setDraggedSlotIdx(null)
                setDragOverSlotIdx(null)
              }}
              className={`rounded-xl border bg-white overflow-hidden flex flex-col transition-all ${
                isDragOver ? 'border-[#782B3A] ring-2 ring-[#782B3A]/30 scale-[1.02]' : 'border-[#C6A15B]/50'
              }`}
            >
              <div className="relative aspect-[4/3] bg-[#F9F2E7] overflow-hidden">
                <img
                  src={resolveMediaUrl(photo.image_url)}
                  alt={`Gallery slot ${slotIdx + 1}`}
                  className="w-full h-full object-cover"
                  style={{ objectPosition: currentPosition }}
                />
                <div className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#352A29]/75 text-white text-[9px] font-semibold cursor-grab">
                  <GripVertical className="w-2.5 h-2.5" /> #{slotIdx + 1}
                </div>

                {isBusy && (
                  <div className="absolute inset-0 bg-white/85 flex flex-col items-center justify-center p-2 gap-1">
                    <Loader2 className="w-4 h-4 animate-spin text-[#782B3A]" />
                    <span className="text-[10px] font-semibold text-[#782B3A]">{progress ?? 40}%</span>
                  </div>
                )}
              </div>

              <div className="p-1.5 space-y-1.5">
                <select
                  aria-label={`Photo ${slotIdx + 1} framing`}
                  value={currentPosition}
                  onChange={(e) => onUpdatePhotoPosition?.(photo.id, e.target.value)}
                  className="w-full px-1.5 py-1 rounded-lg border border-[#C6A15B]/40 bg-[#FFF9F1] text-[10px] text-[#352A29]"
                >
                  {POSITION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      Crop: {opt.label}
                    </option>
                  ))}
                </select>

                <div className="flex items-center justify-between gap-1">
                  <label className="flex-1 inline-flex items-center justify-center gap-1 py-1 px-1.5 rounded-lg border border-[#C6A15B]/45 bg-[#FFF9F1] hover:border-[#782B3A] text-[10px] font-semibold text-[#352A29] cursor-pointer">
                    <RefreshCw className="w-2.5 h-2.5" /> Replace
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={isBusy}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) replaceGalleryPhoto(file, photo, slotIdx)
                        e.target.value = ''
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => removeGalleryPhoto(photo, slotIdx)}
                    aria-label={`Remove photo ${slotIdx + 1}`}
                    title="Remove photo"
                    className="p-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                {sortedPhotos.length > 1 && (
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <button
                      type="button"
                      disabled={slotIdx === 0 || reordering}
                      onClick={() => reorderGalleryPhotos(slotIdx, slotIdx - 1)}
                      className="flex-1 py-0.5 rounded border border-[#C6A15B]/30 disabled:opacity-35 flex items-center justify-center text-[#6E5B58] hover:text-[#782B3A]"
                      title="Move earlier"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={slotIdx >= sortedPhotos.length - 1 || reordering}
                      onClick={() => reorderGalleryPhotos(slotIdx, slotIdx + 1)}
                      className="flex-1 py-0.5 rounded border border-[#C6A15B]/30 disabled:opacity-35 flex items-center justify-center text-[#6E5B58] hover:text-[#782B3A]"
                      title="Move later"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
