import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileDown,
  FileImage,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react'
import api, { getErrorMessage } from '../../services/api'
import {
  PDF_PAGE_PRESETS,
  buildDefaultFilename,
  runInvitationExport,
  sanitizeFilename,
} from '../../services/exportService'
import { ensureGalleryElementOnPages, hydratePageElements } from '../../editor/elementDefaults'
import { CanvasRenderer } from '../editor/CanvasRenderer'
import { Button } from '../common/UI'

export function ExportDialog({
  isOpen,
  onClose,
  invitationId = null,
  publicSlug = null,
  initialInvitation = null,
  currentPageIndex = 0,
}) {
  const [invitation, setInvitation] = useState(initialInvitation)
  const [loadingLatest, setLoadingLatest] = useState(false)
  const [loadError, setLoadError] = useState('')

  const [format, setFormat] = useState('pdf')
  const [pageScope, setPageScope] = useState('all') // current | all | selected
  const [selectedIndices, setSelectedIndices] = useState([])
  const [resolution, setResolution] = useState(2)
  const [imageQuality, setImageQuality] = useState(0.92)
  const [pageSize, setPageSize] = useState('digital')
  const [orientation, setOrientation] = useState('portrait')
  const [customWidthMm, setCustomWidthMm] = useState(150)
  const [customHeightMm, setCustomHeightMm] = useState(220)
  const [includeBackground, setIncludeBackground] = useState(true)
  const [jpgBackgroundColor, setJpgBackgroundColor] = useState('#FFF9F1')
  const [downloadAsZip, setDownloadAsZip] = useState(true)
  const [filename, setFilename] = useState('')

  const [progress, setProgress] = useState(null) // { stage, percent, detail }
  const [exportError, setExportError] = useState('')
  const [exporting, setExporting] = useState(false)

  const stageContainerRef = useRef(null)
  const pageRefs = useRef([])

  useEffect(() => {
    if (!isOpen) return
    setProgress(null)
    setExportError('')
    setLoadError('')

    let active = true
    async function loadLatest() {
      if (invitationId) {
        setLoadingLatest(true)
        try {
          const res = await api.get(`/invitations/${invitationId}/design`)
          if (active && res.data?.data) {
            setInvitation(res.data.data)
          }
        } catch (err) {
          if (active && !initialInvitation) {
            setLoadError(getErrorMessage(err, 'Could not load invitation for export.'))
          }
        } finally {
          if (active) setLoadingLatest(false)
        }
      } else if (publicSlug) {
        setLoadingLatest(true)
        try {
          const res = await api.get(`/public/invitations/${publicSlug}`)
          if (active && res.data?.data) {
            setInvitation(res.data.data)
          }
        } catch (err) {
          if (active && !initialInvitation) {
            setLoadError(getErrorMessage(err, 'Could not load public invitation.'))
          }
        } finally {
          if (active) setLoadingLatest(false)
        }
      } else {
        setInvitation(initialInvitation)
      }
    }

    loadLatest()
    return () => {
      active = false
    }
  }, [isOpen, invitationId, publicSlug, initialInvitation])

  const hydratedPages = useMemo(() => {
    const rawPages = (invitation?.pages || []).map((p) => {
      const content = { ...(p.content_json || p.layout_json || {}) }
      const hasBgArtwork = Boolean(p.background_json?.image_url)
      if (!hasBgArtwork && (!Array.isArray(content.elements) || content.elements.length === 0)) {
        content.elements = hydratePageElements(invitation, { ...p, content_json: content })
      } else if (!Array.isArray(content.elements)) {
        content.elements = []
      }
      return {
        ...p,
        content_json: content,
        style_json: { width: 420, height: 620, ...(p.style_json || p.layout_json?.style_json || {}) },
        background_json: includeBackground
          ? p.background_json || {}
          : { color: 'transparent', gradient: '', image_url: '', pattern: 'none' },
      }
    })
    return ensureGalleryElementOnPages(invitation, rawPages)
  }, [invitation, includeBackground])

  useEffect(() => {
    if (!isOpen || !invitation) return
    setFilename(buildDefaultFilename(invitation))
    setSelectedIndices(hydratedPages.map((_, i) => i))
    if (invitation?.theme_config_json?.backgroundColor) {
      setJpgBackgroundColor(invitation.theme_config_json.backgroundColor)
    }
  }, [isOpen, invitation?.id, invitation?.slug, hydratedPages.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const pagesToExport = useMemo(() => {
    if (pageScope === 'current') {
      const target = hydratedPages[currentPageIndex] || hydratedPages[0]
      return target ? [target] : []
    }
    if (pageScope === 'selected') {
      return hydratedPages.filter((_, idx) => selectedIndices.includes(idx))
    }
    return hydratedPages
  }, [pageScope, hydratedPages, currentPageIndex, selectedIndices])

  if (!isOpen) return null

  const togglePageSelection = (idx) => {
    setSelectedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx].sort((a, b) => a - b)
    )
  }

  const handleStartExport = async () => {
    setExportError('')
    setExporting(true)
    setProgress({ stage: 'preparing', percent: 5, detail: 'Preparing invitation...' })
    try {
      // Allow DOM stage refs to settle before capture
      await new Promise((r) => setTimeout(r, 120))
      await runInvitationExport({
        invitation,
        selectedPages: pagesToExport,
        pageElements: pageRefs.current.slice(0, pagesToExport.length),
        stageContainer: stageContainerRef.current,
        options: {
          format,
          resolution,
          imageQuality,
          pageSize,
          orientation,
          customWidthMm,
          customHeightMm,
          includeBackground,
          jpgBackgroundColor,
          downloadAsZip,
          filename,
        },
        onProgress: setProgress,
      })
    } catch (err) {
      setExportError(err?.message || 'Export failed. Please try again.')
      setProgress(null)
    } finally {
      setExporting(false)
    }
  }

  const safePreviewName = sanitizeFilename(filename || buildDefaultFilename(invitation))
  const expectedOutputLabel =
    format === 'pdf'
      ? `${safePreviewName}.pdf`
      : pagesToExport.length > 1 && downloadAsZip
      ? `${safePreviewName}-pages.zip`
      : `${safePreviewName}-page-01.${format}`

  return (
    <div className="fixed inset-0 z-[90] bg-[#352A29]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="bg-[#FFFDF9] rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col border border-[#C6A15B]/50 shadow-editorial overflow-hidden text-[#352A29]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#C6A15B]/25 bg-[#FFF9F1] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#782B3A] text-[#C6A15B] flex items-center justify-center">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold text-[#352A29]">Export &amp; Download Invitation</h2>
              <p className="text-xs text-[#6E5B58]">100% Free · Unlimited high-resolution exports without watermarks</p>
            </div>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[#F3E5C9]/60 disabled:opacity-40"
            aria-label="Close export dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 custom-scrollbar text-xs">
          {loadingLatest && !invitation ? (
            <div className="py-10 flex flex-col items-center gap-2 text-[#6E5B58]">
              <Loader2 className="w-6 h-6 animate-spin text-[#782B3A]" />
              <span>Loading latest invitation design...</span>
            </div>
          ) : loadError ? (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-rose-800">
              {loadError}
            </div>
          ) : (
            <>
              {/* Format Selection */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-2">
                  Export Format
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: 'pdf', title: 'PDF Document', desc: 'Multi-page print & share', icon: FileDown },
                    { id: 'png', title: 'PNG Image', desc: 'Lossless & transparent', icon: FileImage },
                    { id: 'jpg', title: 'JPG Image', desc: 'Compact photo format', icon: FileImage },
                  ].map((item) => {
                    const Icon = item.icon
                    const active = format === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setFormat(item.id)}
                        className={`rounded-2xl border p-3 text-left transition-all ${
                          active
                            ? 'border-[#782B3A] bg-[#F4DFDF]/40'
                            : 'border-[#C6A15B]/35 bg-[#FFF9F1] hover:border-[#782B3A]/50'
                        }`}
                      >
                        <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-[#782B3A]' : 'text-[#6E5B58]'}`} />
                        <p className="font-semibold text-[#352A29]">{item.title}</p>
                        <p className="text-[10px] text-[#6E5B58]">{item.desc}</p>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Page Selection */}
              <div className="space-y-2.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6E5B58]">
                  Pages to Export ({pagesToExport.length} selected)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'all', label: `All Pages (${hydratedPages.length})` },
                    { id: 'current', label: `Current Page (${currentPageIndex + 1})` },
                    { id: 'selected', label: 'Select Pages' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPageScope(opt.id)}
                      className={`py-2 px-3 rounded-xl border font-semibold transition-all ${
                        pageScope === opt.id
                          ? 'bg-[#782B3A] text-[#FFF9F1] border-[#782B3A]'
                          : 'bg-[#FFF9F1] text-[#352A29] border-[#C6A15B]/40'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {pageScope === 'selected' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-2xl bg-[#FFF9F1] border border-[#C6A15B]/30">
                    {hydratedPages.map((p, idx) => (
                      <label key={p.id || idx} className="flex items-center gap-2 cursor-pointer py-1">
                        <input
                          type="checkbox"
                          checked={selectedIndices.includes(idx)}
                          onChange={() => togglePageSelection(idx)}
                          className="accent-[#782B3A]"
                        />
                        <span className="font-medium truncate">
                          Page {String(idx + 1).padStart(2, '0')}: {p.title}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* PDF Size & Orientation */}
              {format === 'pdf' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#FFF9F1] border border-[#C6A15B]/30">
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                      PDF Page Size
                    </label>
                    <select
                      value={pageSize}
                      onChange={(e) => setPageSize(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#C6A15B]/45 bg-white text-xs"
                    >
                      {Object.entries(PDF_PAGE_PRESETS).map(([k, val]) => (
                        <option key={k} value={k}>{val.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                      Page Orientation
                    </label>
                    <select
                      value={orientation}
                      onChange={(e) => setOrientation(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#C6A15B]/45 bg-white text-xs"
                    >
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </select>
                  </div>

                  {pageSize === 'custom' && (
                    <>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                          Custom Width (mm)
                        </label>
                        <input
                          type="number"
                          min={50}
                          max={600}
                          value={customWidthMm}
                          onChange={(e) => setCustomWidthMm(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl border border-[#C6A15B]/45 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                          Custom Height (mm)
                        </label>
                        <input
                          type="number"
                          min={50}
                          max={800}
                          value={customHeightMm}
                          onChange={(e) => setCustomHeightMm(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl border border-[#C6A15B]/45 bg-white text-xs"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Resolution & Quality */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                    Resolution Scale
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((scale) => (
                      <button
                        key={scale}
                        type="button"
                        onClick={() => setResolution(scale)}
                        className={`py-2 rounded-xl border font-semibold ${
                          resolution === scale
                            ? 'bg-[#782B3A] text-white border-[#782B3A]'
                            : 'bg-[#FFF9F1] border-[#C6A15B]/40'
                        }`}
                      >
                        {scale}x
                      </button>
                    ))}
                  </div>
                </div>

                {format === 'jpg' ? (
                  <div>
                    <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                      <span>JPG Quality</span>
                      <span>{Math.round(imageQuality * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.6"
                      max="1"
                      step="0.02"
                      value={imageQuality}
                      onChange={(e) => setImageQuality(Number(e.target.value))}
                      className="w-full accent-[#782B3A] mt-2"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                      Background Rendering
                    </label>
                    <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1] cursor-pointer">
                      <span>{includeBackground ? 'Include Page Background' : 'Transparent (PNG)'}</span>
                      <input
                        type="checkbox"
                        checked={includeBackground}
                        onChange={(e) => setIncludeBackground(e.target.checked)}
                        className="accent-[#782B3A]"
                      />
                    </label>
                  </div>
                )}
              </div>

              {format === 'jpg' && (
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/35 bg-[#FFF9F1]">
                  <span className="font-medium">JPG Fallback Background Color</span>
                  <input
                    type="color"
                    value={jpgBackgroundColor}
                    onChange={(e) => setJpgBackgroundColor(e.target.value)}
                    className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
                  />
                </div>
              )}

              {format !== 'pdf' && pagesToExport.length > 1 && (
                <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-[#C6A15B]/35 bg-[#FFF9F1] cursor-pointer">
                  <span className="font-medium">Bundle {pagesToExport.length} pages into a single ZIP file</span>
                  <input
                    type="checkbox"
                    checked={downloadAsZip}
                    onChange={(e) => setDownloadAsZip(e.target.checked)}
                    className="accent-[#782B3A]"
                  />
                </label>
              )}

              {/* Filename */}
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                  Output Filename
                </label>
                <input
                  type="text"
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  placeholder="wedly-wedding-invitation"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
                />
                <p className="text-[11px] text-[#6E5B58] mt-1">
                  Will download as: <code className="font-mono text-[#782B3A]">{expectedOutputLabel}</code>
                </p>
              </div>

              {/* Progress / Status */}
              {progress && (
                <div className="rounded-2xl border border-[#C6A15B]/45 bg-[#FFF9F1] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-2 text-[#352A29]">
                      {progress.stage === 'done' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      ) : (
                        <Loader2 className="w-4 h-4 animate-spin text-[#782B3A]" />
                      )}
                      {progress.detail}
                    </span>
                    <span className="font-semibold text-[#782B3A] tabular-nums">{progress.percent}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F3E5C9] overflow-hidden">
                    <div
                      className="h-full bg-[#782B3A] transition-all duration-200"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>
              )}

              {exportError && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{exportError}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#C6A15B]/25 bg-[#FFF9F1] flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#6E5B58] flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#C6A15B]" /> Exact editor rendering
          </span>
          <div className="flex items-center gap-2.5">
            <Button variant="outline" size="sm" disabled={exporting} onClick={onClose}>
              Close
            </Button>
            <Button
              size="sm"
              disabled={exporting || loadingLatest || !!loadError || pagesToExport.length === 0}
              onClick={handleStartExport}
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Generating...' : `Download ${format.toUpperCase()}`}
            </Button>
          </div>
        </div>
      </div>

      {/* HIDDEN OFF-SCREEN EXPORT STAGE USING EXACT SAME CanvasRenderer */}
      <div
        ref={stageContainerRef}
        className="fixed -left-[9999px] top-0 pointer-events-none"
        aria-hidden="true"
      >
        {pagesToExport.map((page, idx) => (
          <div
            key={page.id || idx}
            ref={(el) => {
              pageRefs.current[idx] = el
            }}
          >
            <CanvasRenderer
              page={page}
              invitation={invitation}
              width={page.style_json?.width || 420}
              height={page.style_json?.height || 620}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
