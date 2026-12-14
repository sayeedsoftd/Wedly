import { useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Layers,
  MapPin,
  Music,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react'
import api, { getErrorMessage, resolveMediaUrl } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { MUSIC_PRESETS } from '../../utils/musicPlayer'
import {
  CANVAS_PRESETS,
  GRADIENT_BACKGROUNDS,
  PATTERN_OPTIONS,
  SHAPE_ITEMS,
  SOLID_BACKGROUNDS,
  TEMPLATE_FIELD_PRESETS,
  createDecorationElement,
  createIllustrationElement,
  createImageElement,
  createShapeElement,
  createTextElement,
  isElementEditableForMode,
} from '../../editor/elementDefaults'
import { CanvasRenderer } from './CanvasRenderer'
import { GallerySlotManager } from './GallerySlotManager'
import { LayersPanel } from './LayersPanel'
import { Button } from '../common/UI'
import { DesignDecorationSvg, WeddingIllustration } from '../invitation/WeddingIllustrations'

export function EditorLeftSidebar({
  activeTab,
  invitation,
  pages,
  activePageIndex,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
  onMovePage,
  onUpdatePageMeta,
  onCopyPageTo,
  onMoveElementToPage,
  selectedElement,
  onAddElement,
  onSelectElement,
  onUpdateElement,
  onReorderLayer,
  onDeleteElement,
  onUpdatePageBackground,
  onApplyTemplate,
  onUpdateCoupleField,
  onUpdateDesignField,
  galleryActions = null,
  coverActions = null,
  onPhotosChange,
  onFocusGalleryPage,
  onRefreshInvitation,
  mode = 'invitation', // invitation | template
  replaceTextMode = false,
  onToggleReplaceTextMode = null,
  autoDetecting = false,
  onAutoDetectImageText = null,
}) {
  const toast = useToast()
  const [templates, setTemplates] = useState([])
  const [assets, setAssets] = useState([])
  const [assetSearch, setAssetSearch] = useState('')
  const [assetCategory, setAssetCategory] = useState('all')
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [copyTargetPageIdx, setCopyTargetPageIdx] = useState('')
  const [moveElTargetPageId, setMoveElTargetPageId] = useState('')

  // Event quick form
  const [evForm, setEvForm] = useState({
    event_type: 'Wedding Ceremony',
    title: '',
    event_date: '',
    start_time: '',
    end_time: '',
    venue_name: '',
    venue_address: '',
    maps_url: '',
  })

  // Slug customization & live availability state
  const [slugInput, setSlugInput] = useState(invitation?.slug || '')
  const [slugCheck, setSlugCheck] = useState(null)
  const [checkingSlug, setCheckingSlug] = useState(false)
  const [savingSlug, setSavingSlug] = useState(false)

  useEffect(() => {
    setSlugInput(invitation?.slug || '')
    setSlugCheck(null)
  }, [invitation?.slug])

  const activePage = pages[activePageIndex] || pages[0]
  const pageDims = activePage?.style_json || { width: 420, height: 620 }

  useEffect(() => {
    if (activeTab === 'templates' && templates.length === 0) {
      api.get('/templates', { params: { page_size: 24 } }).then((res) => {
        setTemplates(res.data?.data || [])
      }).catch(() => {})
    }
  }, [activeTab, templates.length])

  const loadAssets = () => {
    api
      .get('/assets', {
        params: {
          search: assetSearch.trim() || undefined,
          category: assetCategory !== 'all' ? assetCategory : undefined,
        },
      })
      .then((res) => setAssets(res.data?.data || []))
      .catch(() => {})
  }

  useEffect(() => {
    if (['illustrations', 'elements', 'decorations', 'photos', 'uploads', 'backgrounds'].includes(activeTab)) {
      loadAssets()
    }
  }, [activeTab, assetSearch, assetCategory]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleUploadFiles = async (fileList) => {
    const files = Array.from(fileList || [])
    if (files.length === 0) return

    for (const f of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
        setUploadError('Only JPG, JPEG, PNG, and WebP files are allowed.')
        return
      }
      if (f.size > 5 * 1024 * 1024) {
        setUploadError('Each image must be 5 MB or smaller.')
        return
      }
    }

    setUploadError('')
    setUploading(true)
    setUploadProgress(10)
    try {
      const formData = new FormData()
      files.forEach((f) => formData.append('files', f))
      formData.append('folder', mode === 'template' ? 'wedly/templates' : 'wedly/invitations')
      formData.append('asset_type', activeTab === 'backgrounds' ? 'background' : 'image')
      formData.append('category', activeTab === 'backgrounds' ? 'Backgrounds' : 'Uploads')

      const res = await api.post('/uploads/images', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100))
          }
        },
      })
      const uploadedAssets = res.data?.data?.assets || []
      setAssets((prev) => [...uploadedAssets, ...prev])
      toast.success(`Uploaded ${uploadedAssets.length} asset image(s)!`)
    } catch (err) {
      const msg = getErrorMessage(err, 'Image upload failed.')
      setUploadError(msg)
      toast.error(msg)
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const handleDeleteAsset = async (assetId) => {
    try {
      await api.delete(`/assets/${assetId}`)
      setAssets((prev) => prev.filter((a) => a.id !== assetId))
      toast.info('Asset deleted.')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleAddEvent = async (e) => {
    e.preventDefault()
    if (!invitation?.id) return
    try {
      await api.post(`/invitations/${invitation.id}/events`, evForm)
      setEvForm({
        event_type: 'Wedding Ceremony',
        title: '',
        event_date: '',
        start_time: '',
        end_time: '',
        venue_name: '',
        venue_address: '',
        maps_url: '',
      })
      toast.success('Event added!')
      onRefreshInvitation?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleCheckSlugAvailability = async () => {
    const candidate = slugInput.trim()
    if (!candidate) return
    setCheckingSlug(true)
    try {
      const res = await api.get(`/public/invitations/${encodeURIComponent(candidate)}/availability`, {
        params: invitation?.id ? { exclude_id: invitation.id } : {},
      })
      setSlugCheck(res.data?.data || null)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not check slug availability.'))
    } finally {
      setCheckingSlug(false)
    }
  }

  const handleSaveCustomSlug = async () => {
    if (!invitation?.id || !slugInput.trim()) return
    setSavingSlug(true)
    try {
      const res = await api.put(`/invitations/${invitation.id}`, { slug: slugInput.trim() })
      const updatedSlug = res.data?.data?.slug
      if (updatedSlug) {
        onUpdateCoupleField('slug', updatedSlug)
        setSlugInput(updatedSlug)
      }
      setSlugCheck({ available: true, normalized_slug: updatedSlug, reason: null })
      toast.success('Custom public URL saved!')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update custom slug.'))
    } finally {
      setSavingSlug(false)
    }
  }

  const handleRegenerateSlug = async () => {
    if (!invitation?.id) return
    setSavingSlug(true)
    try {
      const res = await api.post(`/invitations/${invitation.id}/regenerate-slug`)
      const updatedSlug = res.data?.data?.slug
      if (updatedSlug) {
        onUpdateCoupleField('slug', updatedSlug)
        setSlugInput(updatedSlug)
      }
      setSlugCheck(null)
      toast.success('Generated a fresh public URL!')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSavingSlug(false)
    }
  }

  const handleDeleteEvent = async (eventId) => {
    if (!invitation?.id) return
    try {
      await api.delete(`/invitations/${invitation.id}/events/${eventId}`)
      toast.info('Event removed.')
      onRefreshInvitation?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const systemIllustrations = assets.filter((a) => a.asset_type === 'illustration')
  const systemDecorations = assets.filter((a) => a.asset_type === 'decoration')
  const userUploadedImages = assets.filter((a) => !a.is_system && (a.asset_type === 'image' || a.asset_type === 'background'))

  return (
    <div className="space-y-5 text-xs">
      {activeTab === 'templates' && (
        <div className="space-y-3">
          <h3 className="font-serif text-base font-bold text-[#352A29]">Apply Template Style</h3>
          <p className="text-[11px] text-[#6E5B58]">
            Choose a suite to apply its colors, typography, and page layout to your design.
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onApplyTemplate(tpl)}
                className="text-left rounded-2xl border border-[#C6A15B]/35 bg-[#FFF9F1] p-2.5 hover:border-[#782B3A] transition-all space-y-1.5"
              >
                <div className="flex gap-1">
                  <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: tpl.style_metadata_json?.primaryColor }} />
                  <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: tpl.style_metadata_json?.secondaryColor }} />
                  <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: tpl.style_metadata_json?.backgroundColor }} />
                </div>
                <p className="font-serif font-semibold text-[#352A29] line-clamp-1">{tpl.name}</p>
                <p className="text-[10px] text-[#6E5B58] line-clamp-1">{tpl.category?.name}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'pages' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-bold text-[#352A29]">Pages ({pages.length})</h3>
            <Button size="sm" variant="secondary" onClick={onAddPage}>
              <Plus className="w-3.5 h-3.5" /> Add Page
            </Button>
          </div>

          <div className="space-y-2.5">
            {pages.map((p, idx) => {
              const pW = p.style_json?.width || 420
              const pH = p.style_json?.height || 620
              const thumbScale = 64 / pW
              return (
                <div
                  key={p.id || idx}
                  onClick={() => onSelectPage(idx)}
                  className={`cursor-pointer rounded-2xl border p-2.5 flex items-center gap-3 transition-all ${
                    idx === activePageIndex
                      ? 'border-[#782B3A] bg-[#F4DFDF]/40'
                      : 'border-[#C6A15B]/35 bg-[#FFFDF9] hover:border-[#782B3A]/45'
                  }`}
                >
                  {/* Miniature Live Thumbnail */}
                  <div
                    className="shrink-0 overflow-hidden rounded-lg border border-[#C6A15B]/40 bg-white"
                    style={{ width: '64px', height: `${Math.round(pH * thumbScale)}px` }}
                  >
                    <div style={{ transform: `scale(${thumbScale})`, transformOrigin: 'top left', pointerEvents: 'none' }}>
                      <CanvasRenderer page={p} invitation={invitation} width={pW} height={pH} />
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <input
                      type="text"
                      value={p.title}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdatePageMeta(idx, { title: e.target.value })}
                      className="w-full px-2 py-1 rounded-lg border border-transparent hover:border-[#C6A15B]/45 focus:border-[#782B3A] bg-transparent font-semibold text-xs text-[#352A29]"
                    />
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => onMovePage(idx, -1)} className="p-1 rounded hover:bg-white" title="Move Up">
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onMovePage(idx, 1)} className="p-1 rounded hover:bg-white" title="Move Down">
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onDuplicatePage(idx)} className="p-1 rounded hover:bg-white" title="Duplicate Page">
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {pages.length > 1 && (
                        <button type="button" onClick={() => onDeletePage(idx)} className="p-1 rounded hover:bg-white text-rose-600" title="Delete Page">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {activePage && (
            <div className="rounded-2xl bg-[#FFF9F1] border border-[#C6A15B]/35 p-3.5 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#782B3A]">
                Page Dimensions &amp; Actions
              </p>
              <select
                value={`${pageDims.width || 420}x${pageDims.height || 620}`}
                onChange={(e) => {
                  const [w, h] = e.target.value.split('x').map(Number)
                  onUpdatePageMeta(activePageIndex, {
                    style_json: { ...(activePage.style_json || {}), width: w, height: h },
                  })
                }}
                className="w-full px-3 py-2 rounded-xl border border-[#C6A15B]/40 bg-white text-xs"
              >
                {CANVAS_PRESETS.map((pr) => (
                  <option key={pr.id} value={`${pr.width}x${pr.height}`}>{pr.label}</option>
                ))}
              </select>

              {pages.length > 1 && (
                <div className="flex gap-1.5">
                  <select
                    value={copyTargetPageIdx}
                    onChange={(e) => setCopyTargetPageIdx(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-xl border border-[#C6A15B]/40 bg-white text-[11px]"
                  >
                    <option value="">Copy content to page...</option>
                    {pages.map((p, idx) =>
                      idx !== activePageIndex ? (
                        <option key={p.id || idx} value={idx}>{idx + 1}. {p.title}</option>
                      ) : null
                    )}
                  </select>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={copyTargetPageIdx === ''}
                    onClick={() => {
                      onCopyPageTo(activePageIndex, Number(copyTargetPageIdx))
                      setCopyTargetPageIdx('')
                    }}
                  >
                    Copy
                  </Button>
                </div>
              )}

              {selectedElement && pages.length > 1 && (
                <div className="flex gap-1.5">
                  <select
                    value={moveElTargetPageId}
                    onChange={(e) => setMoveElTargetPageId(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-xl border border-[#C6A15B]/40 bg-white text-[11px]"
                  >
                    <option value="">Move selected element to...</option>
                    {pages.map((p, idx) =>
                      idx !== activePageIndex ? (
                        <option key={p.id || idx} value={idx}>{idx + 1}. {p.title}</option>
                      ) : null
                    )}
                  </select>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={moveElTargetPageId === ''}
                    onClick={() => {
                      onMoveElementToPage(selectedElement.id, Number(moveElTargetPageId))
                      setMoveElTargetPageId('')
                    }}
                  >
                    Move
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'text' && (
        <div className="space-y-3">
          <h3 className="font-serif text-base font-bold text-[#352A29]">Add Text</h3>
          {activePage?.background_json?.image_url && onAutoDetectImageText && (
            <button
              type="button"
              disabled={autoDetecting}
              onClick={() => onAutoDetectImageText(null)}
              className="w-full text-left px-4 py-3 rounded-2xl border border-[#782B3A] bg-[#782B3A] text-[#FFF9F1] hover:bg-[#5C1F30] transition-all disabled:opacity-60"
            >
              <p className="font-serif text-sm font-bold flex items-center gap-1.5">
                <Wand2 className="w-4 h-4 shrink-0 text-[#C6A15B]" />
                {autoDetecting ? 'Detecting Picture Text...' : 'Auto-Detect All Picture Text'}
              </p>
              <p className="text-[11px] mt-0.5 text-[#F3E5C9]">
                Convert printed text on the card into clickable fields so clicking opens the right sidebar editor.
              </p>
            </button>
          )}
          {activePage?.background_json?.image_url && onToggleReplaceTextMode && (
            <button
              type="button"
              onClick={onToggleReplaceTextMode}
              className={`w-full text-left px-4 py-3 rounded-2xl border transition-all ${
                replaceTextMode
                  ? 'border-[#782B3A] bg-[#782B3A] text-[#FFF9F1]'
                  : 'border-[#782B3A]/45 bg-[#FFF9F1] hover:border-[#782B3A]'
              }`}
            >
              <p className="font-serif text-sm font-bold flex items-center gap-1.5">
                <Wand2 className="w-4 h-4 shrink-0" />
                {replaceTextMode ? 'Click/Drag on Picture Text Now...' : 'Replace Text on Picture'}
              </p>
              <p className={`text-[11px] mt-0.5 ${replaceTextMode ? 'text-[#F3E5C9]' : 'text-[#6E5B58]'}`}>
                Click or drag over any printed name, date, or venue on the picture to cover it cleanly &amp; edit it.
              </p>
            </button>
          )}
          <button
            type="button"
            onClick={() => onAddElement(createTextElement('heading'))}
            className="w-full text-left px-4 py-3 rounded-2xl border border-[#C6A15B]/40 bg-[#FFF9F1] hover:border-[#782B3A]"
          >
            <p className="font-serif text-lg font-bold text-[#782B3A]">Add a Heading</p>
            <p className="text-[11px] text-[#6E5B58]">Couple names &amp; ceremonial titles</p>
          </button>
          <button
            type="button"
            onClick={() => onAddElement(createTextElement('subheading'))}
            className="w-full text-left px-4 py-2.5 rounded-2xl border border-[#C6A15B]/40 bg-[#FFF9F1] hover:border-[#782B3A]"
          >
            <p className="font-serif text-sm font-semibold text-[#C6A15B]">Add a Subheading</p>
            <p className="text-[11px] text-[#6E5B58]">Family introduction &amp; eyebrow</p>
          </button>
          <button
            type="button"
            onClick={() => onAddElement(createTextElement('paragraph'))}
            className="w-full text-left px-4 py-2.5 rounded-2xl border border-[#C6A15B]/40 bg-[#FFF9F1] hover:border-[#782B3A]"
          >
            <p className="text-xs font-medium text-[#352A29]">Add Paragraph Text</p>
            <p className="text-[11px] text-[#6E5B58]">Venue details, story &amp; notes</p>
          </button>
          <button
            type="button"
            onClick={() => onAddElement(createTextElement('custom'))}
            className="w-full text-left px-4 py-2.5 rounded-2xl border border-[#C6A15B]/40 bg-[#FFF9F1] hover:border-[#782B3A]"
          >
            <p className="font-bengali text-sm font-semibold text-[#782B3A]">শুভ বিবাহ · Bengali / Custom</p>
            <p className="text-[11px] text-[#6E5B58]">Preconfigured with Noto Serif Bengali</p>
          </button>

          <div className="pt-2 border-t border-[#C6A15B]/25 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#782B3A]">
              Quick Invitation Fields (Add Over Artwork)
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {TEMPLATE_FIELD_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onAddElement(preset.build())}
                  className="text-left px-2.5 py-2 rounded-xl border border-[#C6A15B]/35 bg-[#FFFDF9] hover:border-[#782B3A] transition-colors"
                >
                  <p className="font-semibold text-[11px] text-[#352A29] line-clamp-1">{preset.title}</p>
                  <p className="text-[10px] text-[#6E5B58] line-clamp-1">{preset.hint}</p>
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-[#6E5B58] pt-1">
            Tip: Double-click any text on the canvas to edit directly.
          </p>
        </div>
      )}

      {(activeTab === 'photos' || activeTab === 'uploads') && (
        <div className="space-y-4">
          <h3 className="font-serif text-base font-bold text-[#352A29]">
            {activeTab === 'photos' ? 'Gallery & RSVP Photos' : 'Media Uploads'}
          </h3>

          {activeTab === 'photos' && mode === 'invitation' && (
            <GallerySlotManager
              invitation={invitation}
              galleryActions={galleryActions}
              onPhotosChange={onPhotosChange}
              onFocusGalleryPage={onFocusGalleryPage}
              onUpdatePhotoPosition={(photoId, position) =>
                onUpdateDesignField('galleryPositions', {
                  ...(invitation?.design_json?.galleryPositions || {}),
                  [photoId]: position,
                })
              }
            />
          )}

          <div className="space-y-2 pt-2 border-t border-[#C6A15B]/25">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E5B58]">
              Freeform Asset Uploads
            </p>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                handleUploadFiles(e.dataTransfer.files)
              }}
              className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border-2 border-dashed border-[#C6A15B]/50 bg-[#FFF9F1] hover:border-[#782B3A] cursor-pointer text-center"
            >
              <Upload className="w-4 h-4 text-[#782B3A]" />
              <span className="font-semibold text-[#352A29]">
                {uploading ? `Uploading... ${uploadProgress}%` : 'Upload custom canvas image'}
              </span>
              <span className="text-[10px] text-[#6E5B58]">JPG, PNG, WebP up to 5 MB</span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  handleUploadFiles(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
          </div>

          {uploading && (
            <div className="h-2 rounded-full bg-[#F3E5C9] overflow-hidden">
              <div className="h-full bg-[#782B3A] transition-all" style={{ width: `${uploadProgress}%` }} />
            </div>
          )}

          {uploadError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-[11px] text-rose-800">
              {uploadError}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E5B58]">
              Your Uploaded Assets ({userUploadedImages.length})
            </p>
            {userUploadedImages.length === 0 ? (
              <p className="text-[11px] text-[#6E5B58] italic">Uploaded photos appear here for reuse across pages.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {userUploadedImages.map((asset) => (
                  <div key={asset.id} className="group relative rounded-xl border border-[#C6A15B]/40 overflow-hidden bg-white">
                    <button
                      type="button"
                      onClick={() => onAddElement(createImageElement(asset.url, asset.name))}
                      className="w-full block"
                    >
                      <img src={asset.url} alt={asset.name} className="w-full h-24 object-cover" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAsset(asset.id)}
                      className="absolute top-1 right-1 p-1 rounded-full bg-white/90 text-rose-600 opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Delete asset"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {(activeTab === 'illustrations' || activeTab === 'elements' || activeTab === 'decorations') && (
        <div className="space-y-3.5">
          <h3 className="font-serif text-base font-bold text-[#352A29]">Elements &amp; Artwork</h3>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6E5B58] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={assetSearch}
              onChange={(e) => setAssetSearch(e.target.value)}
              placeholder="Search Bengali bride, lotus, alpana..."
              className="w-full pl-8 pr-3 py-2 rounded-full border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
            />
          </div>

          <select
            value={assetCategory}
            onChange={(e) => setAssetCategory(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
          >
            <option value="all">All Categories</option>
            <option value="Wedding Illustrations">Wedding Illustrations</option>
            <option value="Floral Decorations">Floral Decorations</option>
            <option value="Traditional Elements">Traditional Elements</option>
            <option value="General Elements">General Elements</option>
          </select>

          {systemIllustrations.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#782B3A]">
                Wedding Illustrations
              </p>
              <div className="grid grid-cols-2 gap-2">
                {systemIllustrations.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onAddElement(createIllustrationElement(item.svg_key, item.name))}
                    className="rounded-2xl border border-[#C6A15B]/35 bg-[#FFF9F1] p-2 hover:border-[#782B3A] flex flex-col items-center gap-1"
                  >
                    <WeddingIllustration scene={item.svg_key} className="w-16 h-14" />
                    <span className="text-[10px] font-medium text-[#352A29] line-clamp-1">{item.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {systemDecorations.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#782B3A]">
                Decorations &amp; Traditional Motifs
              </p>
              <div className="grid grid-cols-2 gap-2">
                {systemDecorations.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onAddElement(
                        createDecorationElement(item.svg_key, item.name, {
                          url: item.url || undefined,
                        })
                      )
                    }
                    className="rounded-2xl border border-[#C6A15B]/35 bg-[#FFF9F1] p-2 hover:border-[#782B3A] flex flex-col items-center gap-1"
                  >
                    <div className="w-14 h-12 flex items-center justify-center">
                      {item.url ? (
                        <img src={item.url} alt={item.name} className="w-full h-full object-contain" />
                      ) : (
                        <DesignDecorationSvg svgKey={item.svg_key} className="w-12 h-12" />
                      )}
                    </div>
                    <span className="text-[10px] font-medium text-[#352A29] line-clamp-1">{item.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#782B3A]">Shapes &amp; Frames</p>
            <div className="grid grid-cols-2 gap-2">
              {SHAPE_ITEMS.map((sh) => (
                <button
                  key={sh.shapeType}
                  type="button"
                  onClick={() =>
                    onAddElement(
                      createShapeElement(sh.shapeType, sh.name, {
                        width: sh.width,
                        height: sh.height,
                      })
                    )
                  }
                  className="rounded-xl border border-[#C6A15B]/35 bg-[#FFF9F1] py-2.5 px-2 hover:border-[#782B3A] text-[11px] font-medium text-[#352A29]"
                >
                  + {sh.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'backgrounds' && (
        <div className="space-y-4">
          <h3 className="font-serif text-base font-bold text-[#352A29]">Page Background</h3>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-2">Solid Colors</p>
            <div className="flex flex-wrap gap-2">
              {SOLID_BACKGROUNDS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => onUpdatePageBackground({ color: c.value, gradient: '' })}
                  className="w-8 h-8 rounded-full border border-black/15 shadow-sm"
                  style={{ backgroundColor: c.value }}
                  title={c.label}
                />
              ))}
              <input
                type="color"
                value={activePage?.background_json?.color || '#FFF9F1'}
                onChange={(e) => onUpdatePageBackground({ color: e.target.value, gradient: '' })}
                className="w-8 h-8 rounded-full cursor-pointer"
                title="Custom background color"
              />
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-2">Editorial Gradients</p>
            <div className="grid grid-cols-2 gap-2">
              {GRADIENT_BACKGROUNDS.map((g) => (
                <button
                  key={g.label}
                  type="button"
                  onClick={() => onUpdatePageBackground({ gradient: g.value })}
                  className="h-12 rounded-xl border border-[#C6A15B]/45 text-[10px] font-medium p-1.5 flex items-end text-left"
                  style={{ backgroundImage: g.value }}
                >
                  <span className="bg-white/80 px-1.5 py-0.5 rounded text-[#352A29] truncate">{g.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
              Traditional &amp; Floral Pattern
            </label>
            <select
              value={activePage?.background_json?.pattern || 'none'}
              onChange={(e) => onUpdatePageBackground({ pattern: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
            >
              {PATTERN_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E5B58]">
              Upload Background Artwork / Image
            </label>
            <label className="w-full py-2 px-3 rounded-xl bg-[#782B3A] text-[#FFF9F1] hover:bg-[#5C1F30] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#C6A15B]" />
              {uploading ? `Uploading ${uploadProgress}%...` : 'Choose Image From Computer'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                disabled={uploading}
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  setUploading(true)
                  setUploadError('')
                  try {
                    const form = new FormData()
                    form.append('file', file)
                    const res = await api.post('/uploads/image', form, {
                      headers: { 'Content-Type': 'multipart/form-data' },
                    })
                    const url = res.data?.data?.url
                    if (url) {
                      onUpdatePageBackground({ image_url: url, opacity: 1, size: 'contain', position: 'center' })
                      toast.success('Page background artwork updated!')
                    }
                  } catch (err) {
                    const msg = getErrorMessage(err, 'Background upload failed.')
                    setUploadError(msg)
                    toast.error(msg)
                  } finally {
                    setUploading(false)
                  }
                }}
              />
            </label>
            <input
              type="url"
              placeholder="Or paste https:// image URL..."
              value={activePage?.background_json?.image_url || ''}
              onChange={(e) => onUpdatePageBackground({ image_url: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
            />
            {activePage?.background_json?.image_url && (
              <>
                <div>
                  <div className="flex justify-between text-[11px] text-[#6E5B58] mb-1">
                    <span>Image Opacity</span>
                    <span>{Math.round((activePage.background_json?.opacity ?? 1) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="1"
                    step="0.05"
                    value={activePage.background_json?.opacity ?? 1}
                    onChange={(e) => onUpdatePageBackground({ opacity: Number(e.target.value) })}
                    className="w-full accent-[#782B3A]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={activePage.background_json?.size || 'cover'}
                    onChange={(e) => onUpdatePageBackground({ size: e.target.value })}
                    className="px-2.5 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-[11px]"
                  >
                    <option value="contain">Fit: Full Artwork</option>
                    <option value="cover">Fit: Fill Frame</option>
                  </select>
                  <select
                    value={activePage.background_json?.position || 'center'}
                    onChange={(e) => onUpdatePageBackground({ position: e.target.value })}
                    className="px-2.5 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-[11px]"
                  >
                    <option value="center">Center</option>
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                  </select>
                </div>
                <Button size="sm" variant="outline" onClick={() => onUpdatePageBackground({ image_url: '' })}>
                  Remove Background Image
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === 'layers' && (
        <LayersPanel
          elements={activePage?.content_json?.elements || []}
          selectedElementId={selectedElement?.id}
          onSelect={onSelectElement}
          onUpdateElement={onUpdateElement}
          onReorderLayer={onReorderLayer}
          onDeleteElement={onDeleteElement}
        />
      )}

      {activeTab === 'couple' && (
        <div className="space-y-3">
          <h3 className="font-serif text-base font-bold text-[#352A29]">Couple, Events &amp; RSVP</h3>

          {activePage?.background_json?.image_url && (onToggleReplaceTextMode || onAutoDetectImageText) && (
            <div className="rounded-2xl border border-[#782B3A]/35 bg-[#FFF9F1] p-3 space-y-2">
              <p className="text-[11px] font-serif font-bold text-[#782B3A]">
                Picture Text Editor
              </p>
              <p className="text-[11px] text-[#6E5B58] leading-snug">
                Click any text on the picture (or detect all fields below) to open the right-side editing form immediately!
              </p>
              {onAutoDetectImageText && (
                <button
                  type="button"
                  disabled={autoDetecting}
                  onClick={() => onAutoDetectImageText(null)}
                  className="w-full py-2 px-3 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 bg-[#782B3A] text-[#FFF9F1] hover:bg-[#5C1F30] disabled:opacity-60"
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#C6A15B]" />
                  {autoDetecting ? 'Detecting Text...' : 'Auto-Detect Picture Text'}
                </button>
              )}
              {onToggleReplaceTextMode && (
                <button
                  type="button"
                  onClick={onToggleReplaceTextMode}
                  className={`w-full py-1.5 px-3 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition-colors ${
                    replaceTextMode
                      ? 'bg-[#5C1F30] text-white border-[#5C1F30]'
                      : 'bg-white text-[#782B3A] border-[#C6A15B]/55 hover:bg-[#F3E5C9]/45'
                  }`}
                >
                  {replaceTextMode ? 'Drawing Box on Picture (Cancel)' : 'Or Draw Box Manually'}
                </button>
              )}
            </div>
          )}

          {mode === 'invitation' && (() => {
            const pageEditableFields = (activePage?.content_json?.elements || []).filter(
              (el) => isElementEditableForMode(el, 'invitation') && (el.type === 'text' || el.type === 'image')
            )
            if (pageEditableFields.length === 0) return null
            return (
              <div className="rounded-2xl border border-[#C6A15B]/45 bg-[#FFF9F1] p-3 space-y-2">
                <p className="text-[11px] font-serif font-bold text-[#782B3A]">
                  Editable Template Fields ({pageEditableFields.length})
                </p>
                <div className="space-y-2 max-h-52 overflow-y-auto custom-scrollbar pr-0.5">
                  {pageEditableFields.map((el) => (
                    <div key={el.id} className="rounded-xl bg-[#FFFDF9] border border-[#C6A15B]/30 p-2 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold text-[#352A29] truncate">
                          {el.label || el.name || el.type}
                          {el.required && <span className="text-rose-600 ml-0.5">*</span>}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectElement?.(el.id)}
                          className="text-[10px] font-semibold text-[#782B3A] hover:underline shrink-0"
                        >
                          Select
                        </button>
                      </div>
                      {el.type === 'text' && (
                        <input
                          type={el.elementKind === 'editable_date' ? 'date' : el.elementKind === 'editable_time' ? 'time' : 'text'}
                          maxLength={el.maxLength || undefined}
                          value={el.text || ''}
                          onChange={(e) => onUpdateElement?.(el.id, { text: e.target.value })}
                          className="w-full px-2 py-1 rounded-lg border border-[#C6A15B]/40 bg-white text-[11px]"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}

          {mode === 'invitation' && coverActions && (
            <div className="rounded-2xl border border-[#C6A15B]/45 bg-[#FFF9F1] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-serif font-bold text-[#782B3A]">
                    Page 1 Cover Couple Photo ({coverActions.coverPhotos.length}/2)
                  </p>
                  <p className="text-[10px] text-[#6E5B58]">
                    Upload 1 couple portrait or 2 separate Groom &amp; Bride photos
                  </p>
                </div>
                {coverActions.coverPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => coverActions.resetToIllustration?.()}
                    className="text-[10px] font-semibold text-[#782B3A] hover:underline shrink-0"
                  >
                    Use Art
                  </button>
                )}
              </div>

              {coverActions.coverPhotos.length < 2 && (
                <label className="w-full py-1.5 px-3 rounded-xl bg-[#782B3A] text-[#FFF9F1] hover:bg-[#5C1F30] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#C6A15B]" />
                  {coverActions.uploading
                    ? 'Uploading...'
                    : coverActions.coverPhotos.length === 0
                    ? 'Upload Couple Photo (1–2)'
                    : 'Add 2nd Photo (Groom / Bride)'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    disabled={coverActions.uploading}
                    onChange={(e) => {
                      if (e.target.files?.length) coverActions.uploadCoverFiles?.(e.target.files)
                      e.target.value = ''
                    }}
                  />
                </label>
              )}

              {coverActions.coverPhotos.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {coverActions.coverPhotos.map((cp, idx) => (
                    <div key={cp.id || idx} className="rounded-xl border border-[#C6A15B]/40 bg-white overflow-hidden">
                      <img
                        src={resolveMediaUrl(cp.image_url)}
                        alt={`Cover portrait ${idx + 1}`}
                        className="w-full h-16 object-cover"
                        style={{ objectPosition: cp.position || 'center top' }}
                      />
                      <div className="p-1 flex items-center justify-between gap-1">
                        <label className="flex-1 text-center py-0.5 rounded border border-[#C6A15B]/40 bg-[#FFF9F1] text-[10px] font-semibold cursor-pointer hover:border-[#782B3A]">
                          Replace
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              if (f) coverActions.replaceCoverPhoto?.(f, idx)
                              e.target.value = ''
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => coverActions.removeCoverPhoto?.(idx)}
                          className="p-0.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Remove cover photo"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <SmallInput label="Groom Name" value={invitation?.groom_name} onChange={(v) => onUpdateCoupleField('groom_name', v)} />
          <SmallInput label="Bride Name" value={invitation?.bride_name} onChange={(v) => onUpdateCoupleField('bride_name', v)} />
          <SmallInput label="Wedding Title" value={invitation?.wedding_title} onChange={(v) => onUpdateCoupleField('wedding_title', v)} />
          <SmallInput label="Wedding Date" type="date" value={invitation?.wedding_date || ''} onChange={(v) => onUpdateCoupleField('wedding_date', v)} />
          <SmallInput label="Groom's Parents" value={invitation?.groom_parents} onChange={(v) => onUpdateCoupleField('groom_parents', v)} />
          <SmallInput label="Bride's Parents" value={invitation?.bride_parents} onChange={(v) => onUpdateCoupleField('bride_parents', v)} />
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">Couple Story Intro</label>
            <textarea
              rows={2}
              value={invitation?.couple_intro || ''}
              onChange={(e) => onUpdateCoupleField('couple_intro', e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">Invitation Message</label>
            <textarea
              rows={2}
              value={invitation?.custom_message || ''}
              onChange={(e) => onUpdateCoupleField('custom_message', e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
            />
          </div>

          <div className="pt-2 border-t border-[#C6A15B]/25 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#782B3A]">Gallery &amp; RSVP</p>
              {mode === 'invitation' && onFocusGalleryPage && (
                <button
                  type="button"
                  onClick={onFocusGalleryPage}
                  className="text-[10px] font-semibold text-[#782B3A] hover:underline"
                >
                  Manage 4 Photos →
                </button>
              )}
            </div>
            <label className="flex items-center justify-between text-xs">
              <span>Show RSVP Section</span>
              <input
                type="checkbox"
                checked={invitation?.design_json?.showRsvp !== false}
                onChange={(e) => onUpdateDesignField('showRsvp', e.target.checked)}
                className="accent-[#782B3A]"
              />
            </label>
            <label className="flex items-center justify-between text-xs">
              <span>Accept New RSVPs</span>
              <input
                type="checkbox"
                checked={invitation?.design_json?.rsvpEnabled !== false}
                onChange={(e) => onUpdateDesignField('rsvpEnabled', e.target.checked)}
                className="accent-[#782B3A]"
              />
            </label>
            <label className="flex items-center justify-between text-xs">
              <span>Event-Specific RSVP</span>
              <input
                type="checkbox"
                checked={Boolean(invitation?.design_json?.eventRsvpEnabled)}
                onChange={(e) => onUpdateDesignField('eventRsvpEnabled', e.target.checked)}
                className="accent-[#782B3A]"
              />
            </label>
            <SmallInput
              label="RSVP Deadline Date (optional)"
              type="date"
              value={invitation?.design_json?.rsvpDeadline || ''}
              onChange={(v) => onUpdateDesignField('rsvpDeadline', v)}
            />
            <SmallInput
              label="Closed RSVP Message"
              value={invitation?.design_json?.rsvpClosedMessage || ''}
              onChange={(v) => onUpdateDesignField('rsvpClosedMessage', v)}
            />
            <label className="flex items-center justify-between text-xs">
              <span>Show Wishes Wall</span>
              <input
                type="checkbox"
                checked={invitation?.design_json?.showWishes !== false}
                onChange={(e) => onUpdateDesignField('showWishes', e.target.checked)}
                className="accent-[#782B3A]"
              />
            </label>
          </div>

          {/* Background Music Settings (disabled on guest load by default) */}
          <div className="pt-2 border-t border-[#C6A15B]/25 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#782B3A] flex items-center gap-1">
              <Music className="w-3.5 h-3.5" /> Background Music
            </p>
            <label className="flex items-center justify-between text-xs">
              <span>Show Music Player Control</span>
              <input
                type="checkbox"
                checked={Boolean(invitation?.design_json?.musicEnabled)}
                onChange={(e) => onUpdateDesignField('musicEnabled', e.target.checked)}
                className="accent-[#782B3A]"
              />
            </label>
            {invitation?.design_json?.musicEnabled && (
              <div className="space-y-2 bg-[#FFF9F1] p-2.5 rounded-xl border border-[#C6A15B]/35">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                    Melody Preset
                  </label>
                  <select
                    value={invitation?.design_json?.musicPreset || 'soft-piano'}
                    onChange={(e) => onUpdateDesignField('musicPreset', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#C6A15B]/40 bg-white text-xs"
                  >
                    {MUSIC_PRESETS.map((mp) => (
                      <option key={mp.id} value={mp.id}>{mp.label}</option>
                    ))}
                  </select>
                </div>
                <SmallInput
                  label="Custom Audio URL (optional MP3)"
                  value={invitation?.design_json?.musicUrl || ''}
                  onChange={(v) => onUpdateDesignField('musicUrl', v)}
                />
                <p className="text-[10px] text-[#6E5B58]">
                  Muted by default until a guest taps Play.
                </p>
              </div>
            )}
          </div>

          {/* Primary Venue & Google Maps Directions */}
          <div className="pt-2 border-t border-[#C6A15B]/25 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#782B3A] flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> Venue &amp; Google Maps
            </p>
            <SmallInput
              label="Primary Venue Name"
              value={invitation?.design_json?.primaryVenueName || ''}
              onChange={(v) => onUpdateDesignField('primaryVenueName', v)}
            />
            <SmallInput
              label="Full Address"
              value={invitation?.design_json?.primaryVenueAddress || ''}
              onChange={(v) => onUpdateDesignField('primaryVenueAddress', v)}
            />
            <SmallInput
              label="Google Maps URL (optional)"
              value={invitation?.design_json?.primaryVenueMapsUrl || ''}
              onChange={(v) => onUpdateDesignField('primaryVenueMapsUrl', v)}
            />
          </div>

          {/* Custom Public URL Slug */}
          {mode === 'invitation' && (
            <div className="pt-2 border-t border-[#C6A15B]/25 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#782B3A]">
                  Public Invitation URL
                </p>
                <button
                  type="button"
                  disabled={savingSlug}
                  onClick={handleRegenerateSlug}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#782B3A] hover:underline"
                >
                  <RefreshCw className="w-3 h-3" /> Regenerate
                </button>
              </div>
              <div className="bg-[#FFF9F1] p-2.5 rounded-xl border border-[#C6A15B]/35 space-y-2">
                <p className="text-[10px] text-[#6E5B58] truncate font-mono">
                  /invite/{slugInput || invitation?.slug}
                </p>
                <input
                  type="text"
                  value={slugInput}
                  onChange={(e) => {
                    setSlugInput(e.target.value)
                    setSlugCheck(null)
                  }}
                  placeholder="rahim-sadia-wedding"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C6A15B]/40 bg-white text-xs font-mono"
                />
                {slugCheck && (
                  <p className={`text-[10px] font-medium ${slugCheck.available ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {slugCheck.available
                      ? `Available: /invite/${slugCheck.normalized_slug}`
                      : `${slugCheck.reason} Try: ${slugCheck.suggestion}`}
                  </p>
                )}
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    disabled={checkingSlug}
                    onClick={handleCheckSlugAvailability}
                  >
                    {checkingSlug ? 'Checking...' : 'Check'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="flex-1"
                    disabled={savingSlug || !slugInput.trim() || slugInput.trim() === invitation?.slug}
                    onClick={handleSaveCustomSlug}
                  >
                    <Check className="w-3 h-3" /> Apply URL
                  </Button>
                </div>
              </div>
            </div>
          )}

          {mode === 'invitation' && (
            <div className="pt-2 border-t border-[#C6A15B]/25 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#782B3A]">
                Events ({invitation?.events?.length || 0})
              </p>
              <form onSubmit={handleAddEvent} className="space-y-1.5 bg-[#FFF9F1] p-2.5 rounded-xl border border-[#C6A15B]/35">
                <select
                  value={evForm.event_type}
                  onChange={(e) => setEvForm({ ...evForm, event_type: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C6A15B]/40 bg-white text-xs"
                >
                  {['Engagement', 'Mehendi', 'Haldi', 'Sangeet', 'Wedding Ceremony', 'Reception', 'Walima'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Event Title"
                  value={evForm.title}
                  onChange={(e) => setEvForm({ ...evForm, title: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C6A15B]/40 bg-white text-xs"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <input type="date" value={evForm.event_date} onChange={(e) => setEvForm({ ...evForm, event_date: e.target.value })} className="px-2 py-1.5 rounded-lg border bg-white text-xs" />
                  <input type="time" value={evForm.start_time} onChange={(e) => setEvForm({ ...evForm, start_time: e.target.value })} className="px-2 py-1.5 rounded-lg border bg-white text-xs" />
                </div>
                <input
                  type="text"
                  placeholder="Venue Name"
                  value={evForm.venue_name}
                  onChange={(e) => setEvForm({ ...evForm, venue_name: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C6A15B]/40 bg-white text-xs"
                />
                <input
                  type="text"
                  placeholder="Complete Venue Address"
                  value={evForm.venue_address}
                  onChange={(e) => setEvForm({ ...evForm, venue_address: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C6A15B]/40 bg-white text-xs"
                />
                <input
                  type="url"
                  placeholder="Google Maps Link (optional)"
                  value={evForm.maps_url}
                  onChange={(e) => setEvForm({ ...evForm, maps_url: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C6A15B]/40 bg-white text-xs"
                />
                <Button type="submit" size="sm" className="w-full">+ Add Event</Button>
              </form>

              {(invitation?.events || []).map((ev) => (
                <div key={ev.id} className="flex items-center justify-between px-2.5 py-2 rounded-xl border border-[#C6A15B]/30 bg-white">
                  <div className="min-w-0">
                    <p className="font-semibold truncate text-[#352A29]">{ev.title}</p>
                    <p className="text-[10px] text-[#6E5B58]">{ev.event_type} · {ev.event_date || 'TBD'}</p>
                  </div>
                  <button type="button" onClick={() => handleDeleteEvent(ev.id)} className="text-rose-600 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SmallInput({ label, value, onChange, type = 'text' }) {
  return (
    <div>
      <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">{label}</label>
      <input
        type={type}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
      />
    </div>
  )
}
