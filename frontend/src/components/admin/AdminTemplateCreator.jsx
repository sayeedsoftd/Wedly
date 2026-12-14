import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  Check,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import api, { getErrorMessage, resolveMediaUrl } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { Button } from '../common/UI'

const MODE_TABS = [
  {
    id: 'scratch',
    title: 'Create from Scratch',
    desc: 'Build a custom wedding suite in Studio Builder',
    icon: Sparkles,
  },
  {
    id: 'image',
    title: 'Upload Image Template',
    desc: 'Import JPG, PNG, or WEBP wedding cards',
    icon: ImageIcon,
  },
  {
    id: 'pdf',
    title: 'Upload PDF Template',
    desc: 'Import multi-page PDF wedding invitations',
    icon: FileText,
  },
]

const PAGE_TYPE_OPTIONS = [
  { value: 'cover', label: 'Page 1 · Wedding Cover' },
  { value: 'message', label: 'Page 2 · Invitation Message' },
  { value: 'events', label: 'Page 3 · Event Schedule' },
  { value: 'story', label: 'Page 4 · Couple Story' },
  { value: 'gallery_rsvp', label: 'Page 5 · Gallery & RSVP' },
  { value: 'custom', label: 'Custom Page' },
]

export function AdminTemplateCreator({ categories = [], onCreated }) {
  const toast = useToast()
  const navigate = useNavigate()
  const imageInputRef = useRef(null)
  const pdfInputRef = useRef(null)

  const [mode, setMode] = useState('scratch')
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '')
  const [description, setDescription] = useState('')
  const [primaryColor, setPrimaryColor] = useState('#782B3A')
  const [secondaryColor, setSecondaryColor] = useState('#C6A15B')
  const [backgroundColor, setBackgroundColor] = useState('#FFF9F1')
  const [headingFont, setHeadingFont] = useState('Playfair Display')
  const [motif, setMotif] = useState('arch-crest')
  const [isFeatured, setIsFeatured] = useState(false)
  const [publishMode, setPublishMode] = useState('draft') // draft | published

  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [importError, setImportError] = useState('')
  const [creating, setCreating] = useState(false)

  // Imported pages preview state for Image / PDF modes
  const [importedPages, setImportedPages] = useState([])
  const [sourcePdfUrl, setSourcePdfUrl] = useState('')
  const [fitMode, setFitMode] = useState('contain')

  const activeCategoryId = categoryId || categories[0]?.id || ''

  const handleImportImages = async (fileList) => {
    const files = Array.from(fileList || [])
    if (files.length === 0) return

    for (const f of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) && !/\.(jpe?g|png|webp)$/i.test(f.name || '')) {
        setImportError('Only JPG, JPEG, PNG, and WEBP image files are supported.')
        return
      }
      if (f.size > 5 * 1024 * 1024) {
        setImportError('Each uploaded template image must be 5 MB or smaller.')
        return
      }
    }

    setImportError('')
    setUploading(true)
    setUploadProgress(12)
    try {
      const formData = new FormData()
      files.forEach((f) => formData.append('files', f))
      const res = await api.post('/admin/templates/import-images', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) setUploadProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 95)))
        },
      })
      const newPages = (res.data?.data?.pages || []).map((p) => ({ ...p, selected: true }))
      setImportedPages((prev) => [...prev, ...newPages])
      if (!name.trim() && files[0]?.name) {
        setName(files[0].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '))
      }
      toast.success(`Imported ${newPages.length} template image page(s)!`)
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to import template images.')
      setImportError(msg)
      toast.error(msg)
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const handleImportPdf = async (fileList) => {
    const file = fileList?.[0]
    if (!file) return
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name || '')) {
      setImportError('Please select a valid PDF (.pdf) file.')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      setImportError('PDF file must be 20 MB or smaller.')
      return
    }

    setImportError('')
    setUploading(true)
    setUploadProgress(15)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await api.post('/admin/templates/import-pdf', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) setUploadProgress(Math.min(85, Math.round((evt.loaded / evt.total) * 85)))
        },
      })
      const data = res.data?.data || {}
      const rendered = (data.pages || []).map((p) => ({ ...p, selected: true }))
      setSourcePdfUrl(data.source_pdf_url || '')
      setImportedPages(rendered)
      if (!name.trim() && file.name) {
        setName(file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '))
      }
      toast.success(`Rendered ${rendered.length} PDF page(s) ready for Studio Builder!`)
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not render PDF pages. Please verify the PDF is valid and unlocked.')
      setImportError(msg)
      toast.error(msg)
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const moveImportedPage = (idx, dir) => {
    const target = idx + dir
    if (target < 0 || target >= importedPages.length) return
    const next = [...importedPages]
    const [moved] = next.splice(idx, 1)
    next.splice(target, 0, moved)
    setImportedPages(next)
  }

  const removeImportedPage = (idx) => {
    setImportedPages((prev) => prev.filter((_, i) => i !== idx))
  }

  const updateImportedPage = (idx, patch) => {
    setImportedPages((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!activeCategoryId) {
      toast.error('Please select a category first.')
      return
    }
    const selectedPages = importedPages.filter((p) => p.selected !== false)
    if (mode !== 'scratch' && selectedPages.length === 0) {
      setImportError(`Please upload and select at least one ${mode === 'pdf' ? 'PDF' : 'image'} page.`)
      return
    }

    setCreating(true)
    try {
      const isPublished = publishMode === 'published'
      const payload = {
        category_id: Number(activeCategoryId),
        name: name.trim(),
        description: description.trim() || `Custom ${mode.toUpperCase()} wedding invitation template`,
        is_published: isPublished,
        is_featured: isFeatured,
        source_type: mode,
        source_file_url: mode === 'pdf' ? sourcePdfUrl : selectedPages[0]?.image_url || null,
        thumbnail_url: selectedPages[0]?.image_url || '',
        preview_images_json: selectedPages.map((p) => p.image_url),
        style_metadata_json: {
          primaryColor,
          secondaryColor,
          backgroundColor,
          surfaceColor: '#FFFFFF',
          textColor: '#2D1820',
          mutedColor: '#7A5C66',
          headingFont,
          bodyFont: 'Cormorant Garamond',
          accentFont: 'Great Vibes',
          motif,
          borderStyle: 'double-ornate',
          showIllustrations: mode === 'scratch',
        },
        preview_config_json: {
          groom_name: 'Groom Name',
          bride_name: 'Bride Name',
          wedding_title: 'The Wedding Celebration',
          wedding_date: '2027-08-15',
          custom_message: 'Together with our families, we invite you to celebrate with us.',
        },
      }

      if (mode !== 'scratch') {
        payload.pages = selectedPages.map((pg, idx) => ({
          page_order: idx + 1,
          page_type: pg.page_type || 'custom',
          title: pg.title || `Page ${idx + 1}`,
          style_json: {
            width: pg.width || 420,
            height: pg.height || 620,
            orientation: pg.orientation || 'portrait',
          },
          layout_json: {
            elements: Array.isArray(pg.elements) ? pg.elements : [],
            style_json: {
              width: pg.width || 420,
              height: pg.height || 620,
              orientation: pg.orientation || 'portrait',
            },
          },
          background_json: {
            color: '#FFFFFF',
            image_url: pg.image_url,
            opacity: 1,
            position: 'center',
            size: fitMode,
            isLockedBackground: true,
          },
        }))
      }

      const res = await api.post('/admin/templates', payload)
      const created = res.data?.data
      toast.success(`Template "${created.name}" created! Opening Studio Builder...`)
      onCreated?.()
      navigate(`/admin/templates/${created.id}/studio`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create template.'))
    } finally {
      setCreating(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-3xl bg-white border border-[#2A1B20]/10 p-6 shadow-card space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-xl font-bold text-[#2A1B20]">Create New Template</h2>
          <p className="text-xs text-[#6E5B58]">
            Choose how to start: build from scratch, upload invitation images, or import a multi-page PDF.
          </p>
        </div>
        <span className="text-[11px] font-semibold px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
          100% Free Catalog
        </span>
      </div>

      {/* 3 Creation Mode Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {MODE_TABS.map((tab) => {
          const Icon = tab.icon
          const active = mode === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id)
                setImportError('')
              }}
              className={`text-left rounded-2xl border p-4 transition-all ${
                active
                  ? 'border-[#782B3A] bg-[#FFF9F1] ring-2 ring-[#782B3A]/15'
                  : 'border-[#2A1B20]/12 bg-[#FBF8F3] hover:border-[#C6A15B]'
              }`}
            >
              <div className="flex items-center gap-2.5 mb-1">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${active ? 'bg-[#782B3A] text-[#C6A15B]' : 'bg-white text-[#782B3A] border border-[#C6A15B]/40'}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="font-serif font-bold text-sm text-[#2A1B20]">{tab.title}</span>
              </div>
              <p className="text-xs text-[#6E5B58]">{tab.desc}</p>
            </button>
          )
        })}
      </div>

      {/* Template Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          required
          placeholder="Template Name (e.g. Royal Gold Floral)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm"
        />
        <select
          value={activeCategoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <input
          type="text"
          required
          placeholder="Short description for Template Gallery..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm"
        />
      </div>

      {/* Option A: Scratch Palette */}
      {mode === 'scratch' && (
        <div className="flex flex-wrap items-center gap-4 text-xs p-3.5 rounded-2xl bg-[#FFF9F1] border border-[#C6A15B]/35">
          <label className="flex items-center gap-2 font-medium">
            Primary <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 font-medium">
            Gold Accent <input type="color" value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 font-medium">
            Paper Bg <input type="color" value={backgroundColor} onChange={(e) => setBackgroundColor(e.target.value)} />
          </label>
          <select
            value={headingFont}
            onChange={(e) => setHeadingFont(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-white text-xs"
          >
            <option value="Playfair Display">Playfair Display</option>
            <option value="Cormorant Garamond">Cormorant Garamond</option>
            <option value="Noto Serif Bengali">Noto Serif Bengali</option>
            <option value="Cinzel">Cinzel</option>
          </select>
          <select
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-white text-xs"
          >
            <option value="arch-crest">Arch Crest</option>
            <option value="lotus-mandala">Lotus Mandala</option>
            <option value="floral-wreath">Floral Wreath</option>
            <option value="minimal-rule">Minimal Rule</option>
          </select>
        </div>
      )}

      {/* Option B: Image Template Importer */}
      {mode === 'image' && (
        <div className="space-y-4 p-4 rounded-2xl bg-[#FFF9F1] border border-[#C6A15B]/45">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) handleImportImages(e.target.files)
              e.target.value = ''
            }}
          />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-serif font-bold text-sm text-[#782B3A]">Upload Invitation Image Page(s)</p>
              <p className="text-xs text-[#6E5B58]">
                Supports JPG, JPEG, PNG, WEBP (portrait or landscape). Upload multiple images for multi-page templates.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <select
                value={fitMode}
                onChange={(e) => setFitMode(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#C6A15B]/45 bg-white text-xs"
              >
                <option value="contain">Fit: Preserve Full Image</option>
                <option value="cover">Fit: Fill Frame</option>
              </select>
              <Button type="button" size="sm" disabled={uploading} onClick={() => imageInputRef.current?.click()}>
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Select Images
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Option C: PDF Template Importer */}
      {mode === 'pdf' && (
        <div className="space-y-4 p-4 rounded-2xl bg-[#FFF9F1] border border-[#C6A15B]/45">
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) handleImportPdf(e.target.files)
              e.target.value = ''
            }}
          />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-serif font-bold text-sm text-[#782B3A]">Upload Multi-Page Wedding Invitation PDF</p>
              <p className="text-xs text-[#6E5B58]">
                Every PDF page is rendered cleanly at high resolution while preserving its original portrait or landscape dimensions.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <select
                value={fitMode}
                onChange={(e) => setFitMode(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#C6A15B]/45 bg-white text-xs"
              >
                <option value="contain">Fit: Exact PDF Page</option>
                <option value="cover">Fit: Fill Frame</option>
              </select>
              <Button type="button" size="sm" disabled={uploading} onClick={() => pdfInputRef.current?.click()}>
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                Upload PDF
              </Button>
            </div>
          </div>
        </div>
      )}

      {uploading && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-semibold text-[#782B3A]">
            <span>{mode === 'pdf' ? 'Rendering high-resolution PDF pages...' : 'Uploading template images...'}</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#F3E5C9] overflow-hidden">
            <div className="h-full bg-[#782B3A] transition-all" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      )}

      {importError && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
          {importError}
        </div>
      )}

      {/* Imported Pages Preview, Reorder, Select & Configure */}
      {mode !== 'scratch' && importedPages.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6E5B58]">
              Imported Pages Preview ({importedPages.filter((p) => p.selected !== false).length} selected of {importedPages.length})
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {importedPages.map((pg, idx) => (
              <div
                key={`${pg.image_url}-${idx}`}
                className={`rounded-2xl border p-3 space-y-2.5 transition-all ${
                  pg.selected !== false
                    ? 'border-[#782B3A]/60 bg-white shadow-sm'
                    : 'border-[#2A1B20]/10 bg-neutral-50 opacity-60'
                }`}
              >
                <div className="relative aspect-[3/4] rounded-xl overflow-hidden border border-[#C6A15B]/35 bg-[#FFF9F1] flex items-center justify-center">
                  <img
                    src={resolveMediaUrl(pg.image_url)}
                    alt={pg.title}
                    className="w-full h-full object-contain"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#352A29]/80 text-white text-[10px] font-semibold">
                    #{idx + 1} · {pg.width}×{pg.height} ({pg.orientation})
                  </span>
                  <button
                    type="button"
                    onClick={() => updateImportedPage(idx, { selected: pg.selected === false })}
                    className={`absolute top-2 right-2 w-7 h-7 rounded-full border flex items-center justify-center shadow-sm ${
                      pg.selected !== false
                        ? 'bg-[#782B3A] border-[#782B3A] text-white'
                        : 'bg-white border-neutral-300 text-neutral-400'
                    }`}
                    title={pg.selected !== false ? 'Included in import' : 'Excluded'}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={pg.title || ''}
                  onChange={(e) => updateImportedPage(idx, { title: e.target.value })}
                  placeholder={`Page ${idx + 1} title`}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#C6A15B]/40 bg-[#FFF9F1] text-xs"
                />
                {pg.detected_count > 0 && (
                  <p className="text-[10px] font-semibold text-emerald-700">
                    ✓ {pg.detected_count} clickable text field(s) auto-detected
                  </p>
                )}

                <div className="flex items-center gap-1.5">
                  <select
                    value={pg.page_type || 'custom'}
                    onChange={(e) => updateImportedPage(idx, { page_type: e.target.value })}
                    className="flex-1 px-2 py-1 rounded-lg border border-[#C6A15B]/40 bg-[#FFF9F1] text-[11px]"
                  >
                    {PAGE_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveImportedPage(idx, -1)}
                    className="p-1.5 rounded-lg border border-[#C6A15B]/35 disabled:opacity-35"
                    title="Move page earlier"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx >= importedPages.length - 1}
                    onClick={() => moveImportedPage(idx, 1)}
                    className="p-1.5 rounded-lg border border-[#C6A15B]/35 disabled:opacity-35"
                    title="Move page later"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImportedPage(idx)}
                    className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                    title="Remove page"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="pt-3 border-t border-[#2A1B20]/8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="flex items-center gap-1.5 cursor-pointer font-medium">
            <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="accent-[#782B3A]" />
            Featured in Gallery
          </label>
          <select
            value={publishMode}
            onChange={(e) => setPublishMode(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-xs font-medium"
          >
            <option value="draft">Save as Draft (Edit in Studio First)</option>
            <option value="published">Publish Immediately</option>
          </select>
        </div>

        <Button type="submit" disabled={creating || uploading}>
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          {mode === 'scratch'
            ? 'Create & Open Studio Builder'
            : mode === 'pdf'
            ? 'Import PDF Pages into Studio Builder'
            : 'Import Images into Studio Builder'}
        </Button>
      </div>
    </form>
  )
}
