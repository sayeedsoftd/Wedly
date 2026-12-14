import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Check,
  CloudOff,
  Download,
  Eye,
  Flower2,
  Globe,
  Grid3X3,
  Heart,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Maximize2,
  Palette,
  Redo2,
  RefreshCw,
  Save,
  Share2,
  Shapes,
  Sliders,
  Sparkles,
  Type,
  Undo2,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import api, { getErrorMessage } from '../services/api'
import { useToast } from '../contexts/ToastContext'
import { useEditorHistory } from '../hooks/useEditorHistory'
import { useAutoSave } from '../hooks/useAutoSave'
import { useCoverPhotoUpload, useGalleryUpload } from '../hooks/useGalleryUpload'
import {
  cloneElementsWithNewIds,
  createElementId,
  createTextElement,
  ensureGalleryElementOnPages,
  hydratePageElements,
  isElementEditableForMode,
} from '../editor/elementDefaults'
import { Badge, Button, ErrorState, PageLoader } from '../components/common/UI'
import { InteractiveCanvas } from '../components/editor/InteractiveCanvas'
import { EditorLeftSidebar } from '../components/editor/EditorLeftSidebar'
import { EditorRightPanel } from '../components/editor/EditorRightPanel'
import { ImageCropModal } from '../components/editor/ImageCropModal'
import { ExportDialog } from '../components/export/ExportDialog'
import { ShareInvitationModal } from '../components/sharing/ShareInvitationModal'
import { useDocumentMeta } from '../hooks/useDocumentMeta'

const SIDEBAR_TABS = [
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'pages', label: 'Pages', icon: Layers },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'photos', label: 'Gallery', icon: ImageIcon },
  { id: 'illustrations', label: 'Art', icon: Sparkles },
  { id: 'elements', label: 'Elements', icon: Shapes },
  { id: 'decorations', label: 'Decor', icon: Flower2 },
  { id: 'backgrounds', label: 'Bg', icon: Palette },
  { id: 'uploads', label: 'Uploads', icon: Upload },
  { id: 'couple', label: 'Details', icon: Heart },
  { id: 'layers', label: 'Layers', icon: Sliders },
]

export function EditorPage({ mode = 'invitation' }) {
  useDocumentMeta({
    title: mode === 'template' ? 'Template Studio | WEDLY' : 'Invitation Studio Editor | WEDLY',
    description: 'Design and customize multi-page digital wedding invitations on WEDLY.',
    robots: 'noindex, nofollow',
  })
  const { id } = useParams()
  const toast = useToast()
  const navigate = useNavigate()

  const [docState, setDocState] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [activeTab, setActiveTab] = useState('couple')
  const [activePageIndex, setActivePageIndex] = useState(0)
  const [selectedElementId, setSelectedElementId] = useState(null)
  const [editingTextId, setEditingTextId] = useState(null)
  const [clipboardElement, setClipboardElement] = useState(null)

  const [zoom, setZoom] = useState(0.95)
  const [showGrid, setShowGrid] = useState(false)
  const [replaceTextMode, setReplaceTextMode] = useState(false)
  const [autoDetecting, setAutoDetecting] = useState(false)
  const [mobileSheet, setMobileSheet] = useState(null) // null | tools | properties
  const [cropElement, setCropElement] = useState(null)
  const [showShareModal, setShowShareModal] = useState(false)
  const [showExportDialog, setShowExportDialog] = useState(false)
  const [draftPromptData, setDraftPromptData] = useState(null)

  const viewportRef = useRef(null)
  const docRef = useRef(null)
  const inpaintingRef = useRef(false)
  const autoDetectingRef = useRef(false)
  docRef.current = docState

  const { canUndo, canRedo, recordSnapshot, undo, redo, clearHistory } = useEditorHistory(40)

  const serializeForSave = useCallback(
    (state) => {
      if (!state) return null
      if (mode === 'template') {
        return {
          category_id: Number(state.category_id),
          name: state.name,
          description: state.description,
          thumbnail_url: state.thumbnail_url || '',
          source_type: state.source_type || 'scratch',
          source_file_url: state.source_file_url || null,
          preview_images_json: state.preview_images_json || [],
          preview_config_json: state.preview_config_json || {},
          style_metadata_json: state.style_metadata_json || state.theme_config_json || {},
          is_published: !!state.is_published,
          is_featured: !!state.is_featured,
          is_archived: !!state.is_archived,
          pages: (state.pages || []).map((p, idx) => ({
            page_order: idx + 1,
            page_type: p.page_type || 'custom',
            title: p.title || `Page ${idx + 1}`,
            layout_json: {
              ...(p.content_json || p.layout_json || {}),
              elements: p.content_json?.elements || [],
            },
            style_json: p.style_json || { width: 420, height: 620 },
            background_json: p.background_json || {},
          })),
        }
      }
      return {
        title: state.title,
        slug: state.slug,
        groom_name: state.groom_name,
        bride_name: state.bride_name,
        groom_parents: state.groom_parents,
        bride_parents: state.bride_parents,
        couple_intro: state.couple_intro,
        wedding_title: state.wedding_title,
        custom_message: state.custom_message,
        wedding_date: state.wedding_date || null,
        theme_config_json: state.theme_config_json || {},
        design_json: {
          ...(state.design_json || {}),
          ...(Array.isArray(state.design_json?.coverPhotos)
            ? {
                coverPhotos: state.design_json.coverPhotos.filter(
                  (c) => c?.image_url && !String(c.image_url).startsWith('blob:')
                ),
              }
            : {}),
        },
        pages: (state.pages || []).map((p, idx) => ({
          id: typeof p.id === 'number' ? p.id : undefined,
          page_order: idx + 1,
          page_type: p.page_type || 'custom',
          title: p.title || `Page ${idx + 1}`,
          content_json: p.content_json || {},
          style_json: p.style_json || { width: 420, height: 620 },
          background_json: p.background_json || {},
          is_visible: p.is_visible !== false,
        })),
      }
    },
    [mode]
  )

  const handleServerSave = useCallback(
    async (payload) => {
      if (mode === 'template') {
        await api.put(`/admin/templates/${id}`, payload)
      } else {
        const res = await api.put(`/invitations/${id}/design`, payload)
        const serverPages = res.data?.data?.pages
        if (Array.isArray(serverPages)) {
          setDocState((prev) => {
            if (!prev) return prev
            return {
              ...prev,
              pages: prev.pages.map((p, idx) =>
                serverPages[idx]?.id ? { ...p, id: serverPages[idx].id } : p
              ),
            }
          })
        }
      }
    },
    [id, mode]
  )

  const { saveStatus, scheduleAutoSave, saveNow, readLocalDraft, clearLocalDraft } = useAutoSave({
    storageKey: `wedly_draft_${mode}_${id}`,
    onSaveFn: handleServerSave,
    debounceMs: 1200,
  })

  const hydrateDocument = useCallback(
    (raw) => {
      if (mode === 'template') {
        const pseudoInv = {
          groom_name: raw.preview_config_json?.groom_name || 'Groom Name',
          bride_name: raw.preview_config_json?.bride_name || 'Bride Name',
          groom_parents: raw.preview_config_json?.groom_parents || '',
          bride_parents: raw.preview_config_json?.bride_parents || '',
          couple_intro: raw.preview_config_json?.couple_intro || '',
          wedding_title: raw.preview_config_json?.wedding_title || 'The Wedding Celebration',
          custom_message: raw.preview_config_json?.custom_message || '',
          wedding_date: raw.preview_config_json?.wedding_date || '',
          theme_config_json: raw.style_metadata_json || {},
          design_json: { showIllustrations: true },
          events: raw.preview_config_json?.events || [],
        }
        const hydratedPages = (raw.pages || []).map((p) => {
          const content = { ...(p.layout_json || {}) }
          const hasBgArtwork = Boolean(p.background_json?.image_url)
          if (!hasBgArtwork && (!Array.isArray(content.elements) || content.elements.length === 0)) {
            content.elements = hydratePageElements(pseudoInv, { ...p, content_json: content })
          } else if (!Array.isArray(content.elements)) {
            content.elements = []
          }
          return {
            ...p,
            content_json: content,
            style_json: { width: 420, height: 620, ...(p.style_json || p.layout_json?.style_json || {}) },
          }
        })
        return {
          ...raw,
          ...pseudoInv,
          title: raw.name,
          pages: hydratedPages,
        }
      }

      const hydratedPages = (raw.pages || []).map((p) => {
        const content = { ...(p.content_json || {}) }
        const hasBgArtwork = Boolean(p.background_json?.image_url)
        if (!hasBgArtwork && (!Array.isArray(content.elements) || content.elements.length === 0)) {
          content.elements = hydratePageElements(raw, { ...p, content_json: content })
        } else if (!Array.isArray(content.elements)) {
          content.elements = []
        }
        return {
          ...p,
          content_json: content,
          style_json: { width: 420, height: 620, ...(p.style_json || {}) },
        }
      })
      return { ...raw, pages: ensureGalleryElementOnPages(raw, hydratedPages) }
    },
    [mode]
  )

  const fetchDocument = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res =
        mode === 'template'
          ? await api.get(`/templates/${id}`)
          : await api.get(`/invitations/${id}/design`)
      const hydrated = hydrateDocument(res.data?.data)
      setDocState(hydrated)
      clearHistory()

      const cached = readLocalDraft()
      if (cached?.payload && cached?.updatedAt) {
        setDraftPromptData(cached)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load editor workspace.'))
    } finally {
      setLoading(false)
    }
  }, [id, mode, hydrateDocument, clearHistory, readLocalDraft])

  useEffect(() => {
    fetchDocument()
  }, [fetchDocument])

  const fitToScreen = useCallback(() => {
    if (!viewportRef.current || !docRef.current) return
    const page = docRef.current.pages?.[activePageIndex]
    const w = page?.style_json?.width || 420
    const h = page?.style_json?.height || 620
    const rect = viewportRef.current.getBoundingClientRect()
    const scaleX = (rect.width - 48) / w
    const scaleY = (rect.height - 48) / h
    const nextZoom = Math.max(0.45, Math.min(1.25, Number(Math.min(scaleX, scaleY).toFixed(2))))
    setZoom(nextZoom)
  }, [activePageIndex])

  useEffect(() => {
    if (!loading && docState) {
      const t = setTimeout(fitToScreen, 100)
      return () => clearTimeout(t)
    }
  }, [loading, activePageIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  // Commit state mutation with history + autosave
  const commitDocChange = useCallback(
    (updater, skipHistory = false) => {
      setDocState((prev) => {
        if (!prev) return prev
        if (!skipHistory) recordSnapshot(prev)
        const next = updater(prev)
        scheduleAutoSave(serializeForSave(next))
        return next
      })
    },
    [recordSnapshot, scheduleAutoSave, serializeForSave]
  )

  const pages = docState?.pages || []
  const activePage = pages[activePageIndex] || pages[0]
  const pageWidth = activePage?.style_json?.width || 420
  const pageHeight = activePage?.style_json?.height || 620
  const activeElements = useMemo(() => activePage?.content_json?.elements || [], [activePage])
  const selectedElement = useMemo(
    () => activeElements.find((el) => el.id === selectedElementId) || null,
    [activeElements, selectedElementId]
  )

  // Live preview update without pushing intermediate drag/resize steps into undo stack
  const handlePreviewUpdateElement = useCallback(
    (elId, patch) => {
      setDocState((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          pages: prev.pages.map((p, idx) => {
            if (idx !== activePageIndex) return p
            return {
              ...p,
              content_json: {
                ...(p.content_json || {}),
                elements: (p.content_json?.elements || []).map((el) =>
                  el.id === elId ? { ...el, ...patch } : el
                ),
              },
            }
          }),
        }
      })
    },
    [activePageIndex]
  )

  // Commit transform after pointerUp
  const handleCommitTransform = useCallback(
    (elId, patch) => {
      commitDocChange((prev) => ({
        ...prev,
        pages: prev.pages.map((p, idx) => {
          if (idx !== activePageIndex) return p
          return {
            ...p,
            content_json: {
              ...(p.content_json || {}),
              elements: (p.content_json?.elements || []).map((el) =>
                el.id === elId ? { ...el, ...patch } : el
              ),
            },
          }
        }),
      }))
    },
    [activePageIndex, commitDocChange]
  )

  const handleUpdateElement = useCallback(
    (elId, patch) => {
      commitDocChange((prev) => ({
        ...prev,
        pages: prev.pages.map((p, idx) => {
          if (idx !== activePageIndex) return p
          return {
            ...p,
            content_json: {
              ...(p.content_json || {}),
              elements: (p.content_json?.elements || []).map((el) =>
                el.id === elId ? { ...el, ...patch } : el
              ),
            },
          }
        }),
      }))
    },
    [activePageIndex, commitDocChange]
  )

  const handleAddElement = useCallback(
    (newEl) => {
      const maxZ = activeElements.reduce((m, el) => Math.max(m, el.zIndex || 1), 1)
      const placed = { ...newEl, zIndex: maxZ + 1 }
      commitDocChange((prev) => ({
        ...prev,
        pages: prev.pages.map((p, idx) => {
          if (idx !== activePageIndex) return p
          return {
            ...p,
            content_json: {
              ...(p.content_json || {}),
              elements: [...(p.content_json?.elements || []), placed],
            },
          }
        }),
      }))
      setSelectedElementId(placed.id)
    },
    [activeElements, activePageIndex, commitDocChange]
  )

  const handleCreateMaskedTextBox = useCallback(
    async ({ x, y, width, height }) => {
      if (inpaintingRef.current) return
      inpaintingRef.current = true
      setReplaceTextMode(false)
      const bgUrl = activePage?.background_json?.image_url
      let nextBgUrl = bgUrl
      if (bgUrl) {
        try {
          const res = await api.post('/uploads/inpaint-region', {
            image_url: bgUrl,
            x,
            y,
            width,
            height,
            canvas_width: pageWidth,
            canvas_height: pageHeight,
            fit: activePage?.background_json?.size || 'cover',
            folder: mode === 'template' ? 'wedly/templates' : 'wedly/invitations',
          })
          if (res.data?.data?.image_url) {
            nextBgUrl = res.data.data.image_url
          }
        } catch (err) {
          toast.error(getErrorMessage(err, 'Could not clean underlying text cleanly.'))
        }
      }

      const fontSize = Math.max(12, Math.min(28, Math.round(height * 0.56)))
      const newEl = createTextElement('heading', {
        name: 'Heading',
        label: 'Heading',
        elementKind: 'editable_text',
        editable: true,
        text: 'Couple Name',
        x,
        y,
        width,
        height,
        fontSize,
        color: '#352A29',
        backgroundColor: '',
      })

      const maxZ = activeElements.reduce((m, el) => Math.max(m, el.zIndex || 1), 1)
      const placed = { ...newEl, zIndex: maxZ + 1 }

      commitDocChange((prev) => ({
        ...prev,
        pages: prev.pages.map((p, idx) => {
          if (idx !== activePageIndex) return p
          return {
            ...p,
            background_json: nextBgUrl ? { ...(p.background_json || {}), image_url: nextBgUrl } : p.background_json,
            content_json: {
              ...(p.content_json || {}),
              elements: [...(p.content_json?.elements || []), placed],
            },
          }
        }),
      }))
      setSelectedElementId(placed.id)
      setEditingTextId(null)
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobileSheet('properties')
      }
      inpaintingRef.current = false
      toast.success('Edit the text cleanly from the right sidebar form!')
    },
    [activeElements, activePage, activePageIndex, commitDocChange, mode, pageHeight, pageWidth, toast]
  )

  const handleAutoDetectImageText = useCallback(
    async (clickPoint = null) => {
      const bgUrl = activePage?.background_json?.image_url
      if (!bgUrl || autoDetectingRef.current) return
      autoDetectingRef.current = true
      setAutoDetecting(true)
      try {
        const res = await api.post('/uploads/extract-text', {
          image_url: bgUrl,
          canvas_width: pageWidth,
          canvas_height: pageHeight,
          fit: activePage?.background_json?.size || 'cover',
          folder: mode === 'template' ? 'wedly/templates' : 'wedly/invitations',
          erase_detected_text: true,
        })
        const data = res.data?.data || {}
        const extracted = Array.isArray(data.elements) ? data.elements : []
        const nextBgUrl = data.image_url || bgUrl

        if (extracted.length === 0) {
          toast.info('No readable text detected automatically — use "Replace Picture Text" to place a field anywhere.')
          commitDocChange((prev) => ({
            ...prev,
            pages: prev.pages.map((p, idx) =>
              idx === activePageIndex
                ? { ...p, content_json: { ...(p.content_json || {}), ocrScanned: true } }
                : p
            ),
          }), true)
          return
        }

        const maxZ = activeElements.reduce((m, el) => Math.max(m, el.zIndex || 1), 1)
        const placedEls = extracted.map((el, i) => ({ ...el, zIndex: maxZ + i + 1 }))

        commitDocChange((prev) => ({
          ...prev,
          pages: prev.pages.map((p, idx) => {
            if (idx !== activePageIndex) return p
            return {
              ...p,
              background_json: nextBgUrl ? { ...(p.background_json || {}), image_url: nextBgUrl } : p.background_json,
              content_json: {
                ...(p.content_json || {}),
                ocrScanned: true,
                elements: [...(p.content_json?.elements || []), ...placedEls],
              },
            }
          }),
        }))

        // Pick clicked element if user clicked directly on a word/line
        let picked = placedEls[0]
        if (clickPoint) {
          const hit = placedEls.find(
            (el) =>
              clickPoint.x >= el.x - 10 &&
              clickPoint.x <= el.x + el.width + 10 &&
              clickPoint.y >= el.y - 10 &&
              clickPoint.y <= el.y + el.height + 10
          )
          if (hit) {
            picked = hit
          } else {
            picked = placedEls.reduce((best, el) => {
              const dEl = Math.hypot(el.x + el.width / 2 - clickPoint.x, el.y + el.height / 2 - clickPoint.y)
              const dBest = Math.hypot(best.x + best.width / 2 - clickPoint.x, best.y + best.height / 2 - clickPoint.y)
              return dEl < dBest ? el : best
            }, placedEls[0])
          }
        }
        setSelectedElementId(picked.id)
        setEditingTextId(null)
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          setMobileSheet('properties')
        }
        toast.success(`Detected ${placedEls.length} editable text(s)! Edit from the right sidebar form.`)
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not auto-detect text from image.'))
      } finally {
        autoDetectingRef.current = false
        setAutoDetecting(false)
      }
    },
    [activeElements, activePage, activePageIndex, commitDocChange, mode, pageHeight, pageWidth, toast]
  )

  const handleCleanImageUnderElement = useCallback(
    async (el) => {
      const bgUrl = activePage?.background_json?.image_url
      if (!el) return
      let nextBgUrl = bgUrl
      if (bgUrl) {
        try {
          const res = await api.post('/uploads/inpaint-region', {
            image_url: bgUrl,
            x: el.x,
            y: el.y,
            width: el.width,
            height: el.height,
            canvas_width: pageWidth,
            canvas_height: pageHeight,
            fit: activePage?.background_json?.size || 'cover',
            folder: mode === 'template' ? 'wedly/templates' : 'wedly/invitations',
          })
          if (res.data?.data?.image_url) {
            nextBgUrl = res.data.data.image_url
          }
        } catch (err) {
          toast.error(getErrorMessage(err, 'Could not clean background under element.'))
        }
      }
      commitDocChange((prev) => ({
        ...prev,
        pages: prev.pages.map((p, idx) => {
          if (idx !== activePageIndex) return p
          return {
            ...p,
            background_json: nextBgUrl ? { ...(p.background_json || {}), image_url: nextBgUrl } : p.background_json,
            content_json: {
              ...(p.content_json || {}),
              elements: (p.content_json?.elements || []).map((item) =>
                item.id === el.id ? { ...item, backgroundColor: '' } : item
              ),
            },
          }
        }),
      }))
      toast.success('White/solid box removed and original card background preserved!')
    },
    [activePage, activePageIndex, commitDocChange, mode, pageHeight, pageWidth, toast]
  )

  const handleUpdateCoupleField = useCallback(
    (field, val) => {
      commitDocChange((prev) => {
        const nextDoc = {
          ...prev,
          [field]: val,
          ...(mode === 'template'
            ? { preview_config_json: { ...(prev.preview_config_json || {}), [field]: val } }
            : {}),
        }
        const coupleCombo = `${nextDoc.groom_name || 'Groom'} & ${nextDoc.bride_name || 'Bride'}`
        return {
          ...nextDoc,
          pages: (prev.pages || []).map((p) => {
            const els = p.content_json?.elements
            if (!Array.isArray(els) || els.length === 0) return p
            let changed = false
            const updatedEls = els.map((el) => {
              if (el.type !== 'text' || !el.dataField) return el
              if (el.dataField === field) {
                changed = true
                return { ...el, text: val || '' }
              }
              if (el.dataField === 'couple_names' && (field === 'groom_name' || field === 'bride_name')) {
                changed = true
                return { ...el, text: coupleCombo }
              }
              return el
            })
            return changed
              ? { ...p, content_json: { ...(p.content_json || {}), elements: updatedEls } }
              : p
          }),
        }
      })
    },
    [commitDocChange, mode]
  )

  const handleDuplicateElement = useCallback(
    (elId) => {
      const target = activeElements.find((e) => e.id === elId)
      if (!target) return
      const clone = {
        ...structuredClone(target),
        id: createElementId(target.type?.slice(0, 3) || 'el'),
        name: `${target.name || target.type} (Copy)`,
        x: (target.x || 0) + 16,
        y: (target.y || 0) + 16,
        zIndex: activeElements.reduce((m, el) => Math.max(m, el.zIndex || 1), 1) + 1,
      }
      handleAddElement(clone)
    },
    [activeElements, handleAddElement]
  )

  const handleDeleteElement = useCallback(
    (elId) => {
      commitDocChange((prev) => ({
        ...prev,
        pages: prev.pages.map((p, idx) => {
          if (idx !== activePageIndex) return p
          return {
            ...p,
            content_json: {
              ...(p.content_json || {}),
              elements: (p.content_json?.elements || []).filter((el) => el.id !== elId),
            },
          }
        }),
      }))
      if (selectedElementId === elId) setSelectedElementId(null)
    },
    [activePageIndex, commitDocChange, selectedElementId]
  )

  const handleReorderLayer = useCallback(
    (elId, action) => {
      const sorted = [...activeElements].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
      const idx = sorted.findIndex((el) => el.id === elId)
      if (idx < 0) return

      const [item] = sorted.splice(idx, 1)
      if (action === 'front') sorted.push(item)
      else if (action === 'back') sorted.unshift(item)
      else if (action === 'forward') sorted.splice(Math.min(sorted.length, idx + 1), 0, item)
      else if (action === 'backward') sorted.splice(Math.max(0, idx - 1), 0, item)

      const updated = sorted.map((el, i) => ({ ...el, zIndex: i + 1 }))
      commitDocChange((prev) => ({
        ...prev,
        pages: prev.pages.map((p, pIdx) =>
          pIdx === activePageIndex
            ? { ...p, content_json: { ...(p.content_json || {}), elements: updated } }
            : p
        ),
      }))
    },
    [activeElements, activePageIndex, commitDocChange]
  )

  // Undo / Redo handlers
  const handleUndo = useCallback(() => {
    const prev = undo(docRef.current)
    if (prev) {
      setDocState(prev)
      scheduleAutoSave(serializeForSave(prev))
    }
  }, [undo, scheduleAutoSave, serializeForSave])

  const handleRedo = useCallback(() => {
    const next = redo(docRef.current)
    if (next) {
      setDocState(next)
      scheduleAutoSave(serializeForSave(next))
    }
  }, [redo, scheduleAutoSave, serializeForSave])

  // Keyboard shortcuts (Ctrl+Z, Ctrl+Shift+Z, Ctrl+C, Ctrl+V, Ctrl+D, Delete, Arrow keys)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || editingTextId) return

      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        handleUndo()
      } else if (ctrl && ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y')) {
        e.preventDefault()
        handleRedo()
      } else if (ctrl && e.key.toLowerCase() === 'c' && selectedElement) {
        e.preventDefault()
        setClipboardElement(structuredClone(selectedElement))
        toast.info('Element copied')
      } else if (ctrl && e.key.toLowerCase() === 'v' && clipboardElement) {
        e.preventDefault()
        handleAddElement({
          ...structuredClone(clipboardElement),
          id: createElementId(clipboardElement.type?.slice(0, 3) || 'el'),
          x: (clipboardElement.x || 0) + 18,
          y: (clipboardElement.y || 0) + 18,
        })
      } else if (ctrl && e.key.toLowerCase() === 'd' && selectedElement) {
        if (!isElementEditableForMode(selectedElement, mode)) return
        e.preventDefault()
        handleDuplicateElement(selectedElement.id)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElement) {
        if (!isElementEditableForMode(selectedElement, mode)) return
        e.preventDefault()
        handleDeleteElement(selectedElement.id)
      } else if (
        selectedElement &&
        !selectedElement.locked &&
        isElementEditableForMode(selectedElement, mode) &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault()
        const step = e.shiftKey ? 10 : 1
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        handleUpdateElement(selectedElement.id, {
          x: (selectedElement.x || 0) + dx,
          y: (selectedElement.y || 0) + dy,
        })
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    editingTextId,
    selectedElement,
    clipboardElement,
    handleUndo,
    handleRedo,
    handleAddElement,
    handleDuplicateElement,
    handleDeleteElement,
    handleUpdateElement,
    toast,
  ])

  // Page management handlers
  const handleAddPage = () => {
    const newPage = {
      id: `tmp_${Date.now()}`,
      page_order: pages.length + 1,
      page_type: 'custom',
      title: `Page ${pages.length + 1}`,
      content_json: {
        elements: [],
      },
      style_json: { width: pageWidth, height: pageHeight },
      background_json: { color: docState?.theme_config_json?.backgroundColor || '#FFF9F1' },
      is_visible: true,
    }
    commitDocChange((prev) => ({ ...prev, pages: [...prev.pages, newPage] }))
    setActivePageIndex(pages.length)
    setSelectedElementId(null)
  }

  const handleDuplicatePage = (idx) => {
    const src = pages[idx]
    if (!src) return
    const clonedPage = {
      ...structuredClone(src),
      id: `tmp_${Date.now()}`,
      title: `${src.title} (Copy)`,
      content_json: {
        ...(src.content_json || {}),
        elements: cloneElementsWithNewIds(src.content_json?.elements || []),
      },
    }
    commitDocChange((prev) => ({
      ...prev,
      pages: [...prev.pages.slice(0, idx + 1), clonedPage, ...prev.pages.slice(idx + 1)],
    }))
    setActivePageIndex(idx + 1)
  }

  const handleDeletePage = (idx) => {
    if (pages.length <= 1) return
    commitDocChange((prev) => ({
      ...prev,
      pages: prev.pages.filter((_, i) => i !== idx),
    }))
    setActivePageIndex(Math.max(0, idx - 1))
    setSelectedElementId(null)
  }

  const handleMovePage = (idx, dir) => {
    const target = idx + dir
    if (target < 0 || target >= pages.length) return
    commitDocChange((prev) => {
      const next = [...prev.pages]
      const [moved] = next.splice(idx, 1)
      next.splice(target, 0, moved)
      return { ...prev, pages: next }
    })
    setActivePageIndex(target)
  }

  const handleUpdatePageMeta = (idx, patch) => {
    commitDocChange((prev) => ({
      ...prev,
      pages: prev.pages.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
    }))
  }

  const handleCopyPageTo = (fromIdx, toIdx) => {
    const src = pages[fromIdx]
    if (!src || fromIdx === toIdx) return
    commitDocChange((prev) => ({
      ...prev,
      pages: prev.pages.map((p, i) =>
        i === toIdx
          ? {
              ...p,
              background_json: structuredClone(src.background_json || {}),
              content_json: {
                ...(p.content_json || {}),
                elements: cloneElementsWithNewIds(src.content_json?.elements || []),
              },
            }
          : p
      ),
    }))
    toast.success(`Copied page design to page ${toIdx + 1}`)
  }

  const handleMoveElementToPage = (elId, targetPageIdx) => {
    const targetEl = activeElements.find((e) => e.id === elId)
    if (!targetEl || targetPageIdx === activePageIndex) return
    commitDocChange((prev) => ({
      ...prev,
      pages: prev.pages.map((p, i) => {
        if (i === activePageIndex) {
          return {
            ...p,
            content_json: {
              ...(p.content_json || {}),
              elements: (p.content_json?.elements || []).filter((e) => e.id !== elId),
            },
          }
        }
        if (i === targetPageIdx) {
          return {
            ...p,
            content_json: {
              ...(p.content_json || {}),
              elements: [...(p.content_json?.elements || []), structuredClone(targetEl)],
            },
          }
        }
        return p
      }),
    }))
    setSelectedElementId(null)
    toast.success(`Moved element to page ${targetPageIdx + 1}`)
  }

  const handleApplyTemplate = async (tpl) => {
    try {
      const res = await api.get(`/templates/${tpl.slug || tpl.id}`)
      const fullTpl = res.data?.data
      const theme = fullTpl.style_metadata_json || {}
      commitDocChange((prev) => {
        const nextPages = (fullTpl.pages || []).map((tp, idx) => {
          const existing = prev.pages[idx]
          const baseContent = { ...(tp.layout_json || {}) }
          const elements =
            Array.isArray(baseContent.elements) && baseContent.elements.length > 0
              ? cloneElementsWithNewIds(baseContent.elements)
              : hydratePageElements({ ...prev, theme_config_json: theme }, { ...tp, content_json: baseContent })
          return {
            id: existing?.id || `tmp_${Date.now()}_${idx}`,
            page_order: idx + 1,
            page_type: tp.page_type,
            title: tp.title,
            content_json: { ...baseContent, elements },
            style_json: { width: 420, height: 620 },
            background_json: structuredClone(tp.background_json || {}),
            is_visible: true,
          }
        })
        return {
          ...prev,
          theme_config_json: { ...(prev.theme_config_json || {}), ...theme },
          pages: ensureGalleryElementOnPages({ ...prev, theme_config_json: theme }, nextPages),
        }
      })
      setActivePageIndex(0)
      toast.success(`Applied "${fullTpl.name}" template!`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not apply template.'))
    }
  }

  const handleFocusGalleryPage = useCallback(() => {
    setDocState((prev) => {
      if (!prev) return prev
      const idx = (prev.pages || []).findIndex((p) => p.page_type === 'gallery_rsvp')
      setActivePageIndex(idx >= 0 ? idx : Math.min(4, Math.max(0, (prev.pages?.length || 1) - 1)))
      return prev
    })
    setSelectedElementId(null)
    setActiveTab('photos')
  }, [])

  const handlePhotosChange = useCallback(
    (nextPhotos, { focusPage5 = false } = {}) => {
      setDocState((prev) => {
        if (!prev) return prev
        const ensuredPages = ensureGalleryElementOnPages(prev, prev.pages || [])
        const nextState = { ...prev, photos: nextPhotos, pages: ensuredPages }
        const hadGalleryChanged = ensuredPages !== prev.pages && JSON.stringify(ensuredPages) !== JSON.stringify(prev.pages)
        if (hadGalleryChanged) {
          scheduleAutoSave(serializeForSave(nextState))
        }
        return nextState
      })
      if (focusPage5) {
        const currentPages = docRef.current?.pages || []
        const galleryIdx = currentPages.findIndex((p) => p.page_type === 'gallery_rsvp')
        if (galleryIdx >= 0) {
          setActivePageIndex(galleryIdx)
        } else if (currentPages.length >= 5) {
          setActivePageIndex(4)
        }
      }
    },
    [scheduleAutoSave, serializeForSave]
  )

  const galleryUpload = useGalleryUpload({
    invitation: docState,
    onPhotosChange: handlePhotosChange,
  })

  const handleCoverPhotosChange = useCallback(
    (nextCoverPhotos) => {
      const hasTempBlob = nextCoverPhotos.some((c) => String(c?.image_url || '').startsWith('blob:'))
      setDocState((prev) => {
        if (!prev) return prev
        const nextState = {
          ...prev,
          design_json: { ...(prev.design_json || {}), coverPhotos: nextCoverPhotos },
        }
        if (!hasTempBlob) {
          scheduleAutoSave(serializeForSave(nextState))
        }
        return nextState
      })
    },
    [scheduleAutoSave, serializeForSave]
  )

  const coverUpload = useCoverPhotoUpload({
    invitation: docState,
    onCoverPhotosChange: handleCoverPhotosChange,
  })

  const handleManualSave = async () => {
    const ok = await saveNow(serializeForSave(docState))
    if (ok) toast.success('Design saved to server!')
    else toast.error('Server save failed. Changes preserved locally.')
  }

  const handlePublish = async () => {
    await saveNow(serializeForSave(docState))
    try {
      if (mode === 'template') {
        await api.post(`/admin/templates/${id}/publish`, { is_published: !docState.is_published })
        setDocState((prev) => ({ ...prev, is_published: !prev.is_published }))
        toast.success(!docState.is_published ? 'Template published to gallery!' : 'Template unpublished.')
      } else {
        const endpoint = docState.status === 'published' ? 'unpublish' : 'publish'
        const res = await api.post(`/invitations/${id}/${endpoint}`)
        setDocState((prev) => ({ ...prev, status: res.data.data.status }))
        toast.success(endpoint === 'publish' ? 'Invitation published live!' : 'Moved to draft.')
        if (endpoint === 'publish') setShowShareModal(true)
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleArchive = async () => {
    if (mode !== 'invitation') return
    try {
      const res = await api.post(`/invitations/${id}/archive`)
      setDocState((prev) => ({ ...prev, status: res.data.data.status }))
      toast.info('Invitation archived and removed from public access.')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleOpenExport = async () => {
    if (saveStatus !== 'saved' && docState) {
      await saveNow(serializeForSave(docState))
    }
    setShowExportDialog(true)
  }

  if (loading) return <PageLoader />
  if (error || !docState) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFF9F1] p-6">
        <ErrorState message={error || 'Editor failed to initialize.'} onRetry={fetchDocument} />
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-[#F3E5C9]/35 overflow-hidden text-[#352A29]">
      {/* TOP TOOLBAR */}
      <header className="h-15 py-2 shrink-0 bg-[#FFFDF9] border-b border-[#C6A15B]/35 px-3 sm:px-5 flex items-center justify-between gap-2 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to="/" className="hidden sm:flex items-center gap-1.5 pr-2 border-r border-[#C6A15B]/30">
            <div className="w-7 h-7 rounded-lg bg-[#782B3A] flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-[#C6A15B]" />
            </div>
            <span className="font-serif text-sm font-bold tracking-wider text-[#5C1F30]">WEDLY</span>
          </Link>
          <button
            type="button"
            onClick={() => navigate(mode === 'template' ? '/admin' : '/dashboard')}
            className="p-1.5 rounded-lg hover:bg-[#F3E5C9]/60 text-[#782B3A]"
            title={mode === 'template' ? 'Back to Admin' : 'Back to Dashboard'}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={mode === 'template' ? docState.name : docState.title}
                onChange={(e) =>
                  commitDocChange((prev) =>
                    mode === 'template'
                      ? { ...prev, name: e.target.value, title: e.target.value }
                      : { ...prev, title: e.target.value }
                  )
                }
                className="font-serif text-sm sm:text-base font-bold bg-transparent border-b border-transparent hover:border-[#C6A15B]/50 focus:border-[#782B3A] focus:outline-none truncate max-w-[140px] sm:max-w-[220px]"
              />
              <Badge variant={(mode === 'template' ? docState.is_published : docState.status === 'published') ? 'success' : 'default'}>
                {mode === 'template'
                  ? docState.is_published ? 'Published Template' : 'Draft Template'
                  : docState.status === 'published'
                    ? 'Published'
                    : docState.status === 'archived'
                      ? 'Archived'
                      : 'Draft'}
              </Badge>
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              {saveStatus === 'saving' && <span className="text-[#9F7C3B]">Saving...</span>}
              {saveStatus === 'saved' && <span className="text-emerald-700">Saved</span>}
              {saveStatus === 'unsaved' && <span className="text-[#6E5B58]">Editing...</span>}
              {saveStatus === 'local_only' && (
                <span className="text-amber-700 flex items-center gap-1">
                  <CloudOff className="w-3 h-3" /> Saved locally (offline)
                </span>
              )}
              {saveStatus === 'failed' && (
                <button type="button" onClick={handleManualSave} className="text-rose-700 flex items-center gap-1 hover:underline">
                  <AlertCircle className="w-3 h-3" /> Save Failed · Retry <RefreshCw className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            className="p-2 rounded-full border border-[#C6A15B]/40 bg-[#FFF9F1] disabled:opacity-35 hover:border-[#782B3A]"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            className="p-2 rounded-full border border-[#C6A15B]/40 bg-[#FFF9F1] disabled:opacity-35 hover:border-[#782B3A]"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <a
            href={mode === 'template' ? `/templates/${docState.slug}` : `/invite/${docState.slug}?preview=1`}
            target="_blank"
            rel="noreferrer"
            className="hidden md:inline-flex"
          >
            <Button variant="outline" size="sm">
              <Eye className="w-3.5 h-3.5" /> Preview
            </Button>
          </a>

          <Button variant="outline" size="sm" onClick={handleManualSave} className="hidden sm:inline-flex">
            <Save className="w-3.5 h-3.5" /> Save
          </Button>

          <Button variant="outline" size="sm" onClick={handleOpenExport}>
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Download</span>
          </Button>

          {mode === 'invitation' && (
            <Button variant="secondary" size="sm" onClick={() => setShowShareModal(true)} className="hidden sm:inline-flex">
              <Share2 className="w-3.5 h-3.5" />
            </Button>
          )}

          {mode === 'invitation' && docState.status !== 'archived' && (
            <button
              type="button"
              onClick={handleArchive}
              className="hidden xl:inline-flex p-2 rounded-full border border-[#C6A15B]/40 bg-[#FFF9F1] hover:border-[#782B3A]"
              title="Archive invitation (remove public access)"
            >
              <Archive className="w-3.5 h-3.5 text-[#6E5B58]" />
            </button>
          )}

          <Button size="sm" onClick={handlePublish}>
            <Globe className="w-3.5 h-3.5" />
            {mode === 'template'
              ? docState.is_published ? 'Published' : 'Publish'
              : docState.status === 'published' ? 'Live' : 'Publish'}
          </Button>
        </div>
      </header>

      {/* LOCAL DRAFT RECOVERY BANNER */}
      {draftPromptData && (
        <div className="bg-[#F3E5C9] border-b border-[#C6A15B]/50 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            Unsaved local changes from {new Date(draftPromptData.updatedAt).toLocaleTimeString()} were recovered.
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                const p = draftPromptData.payload
                setDocState((prev) => ({
                  ...prev,
                  ...p,
                  pages: p.pages || prev.pages,
                }))
                setDraftPromptData(null)
                toast.success('Restored local draft.')
              }}
            >
              Restore Draft
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                clearLocalDraft()
                setDraftPromptData(null)
              }}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {/* MAIN STUDIO WORKSPACE */}
      <div className="flex-1 flex overflow-hidden">
        {/* DESKTOP LEFT TOOL RAIL + PANEL */}
        <div className="hidden lg:flex shrink-0 bg-[#FFFDF9] border-r border-[#C6A15B]/30">
          <nav className="w-16 border-r border-[#C6A15B]/25 py-2 flex flex-col items-center gap-1 overflow-y-auto custom-scrollbar bg-[#FFF9F1]">
            {SIDEBAR_TABS.map((t) => {
              const Icon = t.icon
              const active = activeTab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`w-14 py-2 rounded-xl flex flex-col items-center gap-1 text-[10px] font-medium transition-colors ${
                    active ? 'bg-[#782B3A] text-[#FFF9F1]' : 'text-[#6E5B58] hover:bg-[#F3E5C9]/60 hover:text-[#352A29]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              )
            })}
          </nav>

          <aside className="w-76 xl:w-80 overflow-y-auto p-4 custom-scrollbar">
            <EditorLeftSidebar
              activeTab={activeTab}
              invitation={docState}
              pages={pages}
              activePageIndex={activePageIndex}
              onSelectPage={(idx) => {
                setActivePageIndex(idx)
                setSelectedElementId(null)
              }}
              onAddPage={handleAddPage}
              onDuplicatePage={handleDuplicatePage}
              onDeletePage={handleDeletePage}
              onMovePage={handleMovePage}
              onUpdatePageMeta={handleUpdatePageMeta}
              onCopyPageTo={handleCopyPageTo}
              onMoveElementToPage={handleMoveElementToPage}
              selectedElement={selectedElement}
              onAddElement={handleAddElement}
              onSelectElement={setSelectedElementId}
              onUpdateElement={handleUpdateElement}
              onReorderLayer={handleReorderLayer}
              onDeleteElement={handleDeleteElement}
              onUpdatePageBackground={(bgPatch) =>
                handleUpdatePageMeta(activePageIndex, {
                  background_json: { ...(activePage?.background_json || {}), ...bgPatch },
                })
              }
              onApplyTemplate={handleApplyTemplate}
              onUpdateCoupleField={handleUpdateCoupleField}
              replaceTextMode={replaceTextMode}
              onToggleReplaceTextMode={() => setReplaceTextMode((v) => !v)}
              autoDetecting={autoDetecting}
              onAutoDetectImageText={handleAutoDetectImageText}
              onUpdateDesignField={(field, val) =>
                commitDocChange((prev) => ({
                  ...prev,
                  design_json: { ...(prev.design_json || {}), [field]: val },
                }))
              }
              galleryActions={mode === 'invitation' ? galleryUpload : null}
              coverActions={mode === 'invitation' ? coverUpload : null}
              onPhotosChange={handlePhotosChange}
              onFocusGalleryPage={handleFocusGalleryPage}
              onRefreshInvitation={fetchDocument}
              mode={mode}
            />
          </aside>
        </div>

        {/* CENTER CANVAS STAGE */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Canvas Top Control Strip */}
          <div className="h-11 px-3 sm:px-4 bg-[#FFF9F1] border-b border-[#C6A15B]/25 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
              {pages.map((p, idx) => (
                <button
                  key={p.id || idx}
                  type="button"
                  onClick={() => {
                    setActivePageIndex(idx)
                    setSelectedElementId(null)
                  }}
                  className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium ${
                    idx === activePageIndex
                      ? 'bg-[#782B3A] text-[#FFF9F1]'
                      : 'bg-[#FFFDF9] text-[#352A29] border border-[#C6A15B]/35'
                  }`}
                >
                  {idx + 1}. {p.title}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {activePage?.background_json?.image_url && (
                <>
                  <button
                    type="button"
                    disabled={autoDetecting}
                    onClick={() => handleAutoDetectImageText(null)}
                    className="px-2.5 py-1 rounded-lg border border-[#782B3A] bg-[#782B3A] text-[#FFF9F1] hover:bg-[#5C1F30] text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                    title="Auto-detect all printed text on the card so clicking any text opens the right sidebar form"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#C6A15B]" />
                    <span className="hidden sm:inline">
                      {autoDetecting ? 'Detecting Text...' : 'Auto-Detect Text'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplaceTextMode((v) => !v)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      replaceTextMode
                        ? 'bg-[#782B3A] text-[#FFF9F1] border-[#782B3A]'
                        : 'bg-white border-[#C6A15B]/55 text-[#782B3A] hover:bg-[#F3E5C9]/45'
                    }`}
                    title="Click or drag over text inside the uploaded picture to cover and replace it"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {replaceTextMode ? 'Click/Drag Picture Text...' : 'Replace Picture Text'}
                    </span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className={`p-1.5 rounded-lg border text-xs ${
                  showGrid ? 'bg-[#782B3A] text-white border-[#782B3A]' : 'bg-white border-[#C6A15B]/40'
                }`}
                title="Toggle Alignment Grid"
              >
                <Grid3X3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                className="p-1.5 rounded-lg border border-[#C6A15B]/40 bg-white"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-semibold w-10 text-center tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
                className="p-1.5 rounded-lg border border-[#C6A15B]/40 bg-white"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={fitToScreen}
                className="p-1.5 rounded-lg border border-[#C6A15B]/40 bg-white"
                title="Fit to Screen"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {replaceTextMode && (
            <div className="px-4 py-2 bg-[#782B3A] text-[#FFF9F1] text-xs flex items-center justify-between gap-3">
              <span>
                Click or drag a box directly over any name, date, or venue on the picture to cover the old text and make it editable.
              </span>
              <button
                type="button"
                onClick={() => setReplaceTextMode(false)}
                className="px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 font-semibold shrink-0"
              >
                Cancel
              </button>
            </div>
          )}

          <div
            ref={viewportRef}
            onPointerDown={(e) => {
              if (e.target === viewportRef.current) {
                setSelectedElementId(null)
                setEditingTextId(null)
              }
            }}
            className="flex-1 overflow-auto p-6 flex items-center justify-center custom-scrollbar"
          >
            {activePage && (
              <InteractiveCanvas
                page={activePage}
                invitation={docState}
                width={pageWidth}
                height={pageHeight}
                zoom={zoom}
                showGrid={showGrid}
                galleryActions={mode === 'invitation' ? galleryUpload : null}
                coverActions={mode === 'invitation' ? coverUpload : null}
                selectedElementId={selectedElementId}
                mode={mode}
                replaceTextMode={replaceTextMode}
                onCreateMaskedTextBox={handleCreateMaskedTextBox}
                onAutoDetectAtPoint={handleAutoDetectImageText}
                onSelectElement={(elId) => {
                  setSelectedElementId(elId)
                  setEditingTextId(null)
                }}
                onPreviewUpdateElement={handlePreviewUpdateElement}
                onCommitElementTransform={handleCommitTransform}
                onInlineTextChange={(elId, text) => handleUpdateElement(elId, { text })}
                editingTextId={editingTextId}
                onSetEditingTextId={setEditingTextId}
              />
            )}
          </div>
        </main>

        {/* DESKTOP RIGHT PROPERTIES PANEL */}
        <aside className="hidden lg:block w-80 shrink-0 bg-[#FFFDF9] border-l border-[#C6A15B]/30 overflow-y-auto p-4 custom-scrollbar">
          <EditorRightPanel
            mode={mode}
            selectedElement={selectedElement}
            page={activePage}
            elements={activeElements}
            onUpdateElement={handleUpdateElement}
            onDuplicateElement={handleDuplicateElement}
            onDeleteElement={handleDeleteElement}
            onReorderLayer={handleReorderLayer}
            onSelectElement={setSelectedElementId}
            onOpenCropModal={(el) => setCropElement(el)}
            onCleanImageUnderElement={handleCleanImageUnderElement}
            onUpdatePageBackground={(bgPatch) =>
              handleUpdatePageMeta(activePageIndex, {
                background_json: { ...(activePage?.background_json || {}), ...bgPatch },
              })
            }
            onUpdateThemeField={(key, val) =>
              commitDocChange((prev) => ({
                ...prev,
                theme_config_json: { ...(prev.theme_config_json || {}), [key]: val },
                ...(mode === 'template'
                  ? { style_metadata_json: { ...(prev.style_metadata_json || {}), [key]: val } }
                  : {}),
              }))
            }
            theme={docState.theme_config_json || {}}
          />
        </aside>
      </div>

      {/* MOBILE BOTTOM EDITING TOOLBAR */}
      <div className="lg:hidden shrink-0 bg-[#FFFDF9] border-t border-[#C6A15B]/35 grid grid-cols-5 py-2 px-1 z-30">
        {[
          { id: 'text', label: 'Text', icon: Type },
          { id: 'photos', label: 'Gallery', icon: ImageIcon },
          { id: 'illustrations', label: 'Art', icon: Sparkles },
          { id: 'pages', label: 'Pages', icon: Layers },
          { id: 'props', label: 'Style', icon: Sliders },
        ].map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'props') {
                  setMobileSheet('properties')
                } else {
                  setActiveTab(item.id)
                  setMobileSheet('tools')
                }
              }}
              className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-[#352A29] hover:text-[#782B3A]"
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          )
        })}
      </div>

      {/* MOBILE BOTTOM SHEET */}
      {mobileSheet && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/45 flex flex-col justify-end">
          <div className="bg-[#FFFDF9] rounded-t-3xl max-h-[75vh] flex flex-col border-t border-[#C6A15B]/45">
            <div className="px-5 py-3 border-b border-[#C6A15B]/25 flex items-center justify-between">
              <div className="flex gap-2 overflow-x-auto custom-scrollbar">
                {mobileSheet === 'tools' ? (
                  SIDEBAR_TABS.slice(0, 8).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold ${
                        activeTab === t.id ? 'bg-[#782B3A] text-white' : 'bg-[#F3E5C9]/60'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))
                ) : (
                  <span className="font-serif font-semibold text-sm">Properties &amp; Layers</span>
                )}
              </div>
              <button type="button" onClick={() => setMobileSheet(null)} className="p-1 rounded-full hover:bg-[#F3E5C9]/60 ml-2">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto custom-scrollbar">
              {mobileSheet === 'properties' ? (
                <EditorRightPanel
                  mode={mode}
                  selectedElement={selectedElement}
                  page={activePage}
                  elements={activeElements}
                  onUpdateElement={handleUpdateElement}
                  onDuplicateElement={handleDuplicateElement}
                  onDeleteElement={handleDeleteElement}
                  onReorderLayer={handleReorderLayer}
                  onSelectElement={(elId) => {
                  setSelectedElementId(elId)
                  setEditingTextId(null)
                }}
                  onOpenCropModal={(el) => setCropElement(el)}
            onCleanImageUnderElement={handleCleanImageUnderElement}
                  onUpdatePageBackground={(bgPatch) =>
                    handleUpdatePageMeta(activePageIndex, {
                      background_json: { ...(activePage?.background_json || {}), ...bgPatch },
                    })
                  }
                  onUpdateThemeField={(key, val) =>
                    commitDocChange((prev) => ({
                      ...prev,
                      theme_config_json: { ...(prev.theme_config_json || {}), [key]: val },
                    }))
                  }
                  theme={docState.theme_config_json || {}}
                />
              ) : (
                <EditorLeftSidebar
                  activeTab={activeTab}
                  invitation={docState}
                  pages={pages}
                  activePageIndex={activePageIndex}
                  onSelectPage={setActivePageIndex}
                  onAddPage={handleAddPage}
                  onDuplicatePage={handleDuplicatePage}
                  onDeletePage={handleDeletePage}
                  onMovePage={handleMovePage}
                  onUpdatePageMeta={handleUpdatePageMeta}
                  onCopyPageTo={handleCopyPageTo}
                  onMoveElementToPage={handleMoveElementToPage}
                  selectedElement={selectedElement}
                  onAddElement={(el) => {
                    handleAddElement(el)
                    setMobileSheet(null)
                  }}
                  onSelectElement={(elId) => {
                  setSelectedElementId(elId)
                  setEditingTextId(null)
                }}
                  onUpdateElement={handleUpdateElement}
                  onReorderLayer={handleReorderLayer}
                  onDeleteElement={handleDeleteElement}
                  onUpdatePageBackground={(bgPatch) =>
                    handleUpdatePageMeta(activePageIndex, {
                      background_json: { ...(activePage?.background_json || {}), ...bgPatch },
                    })
                  }
                  onApplyTemplate={handleApplyTemplate}
                  onUpdateCoupleField={handleUpdateCoupleField}
                  replaceTextMode={replaceTextMode}
                  onToggleReplaceTextMode={() => {
                    setReplaceTextMode((v) => !v)
                    setMobileSheet(null)
                  }}
                  autoDetecting={autoDetecting}
                  onAutoDetectImageText={(pt) => {
                    handleAutoDetectImageText(pt)
                    setMobileSheet(null)
                  }}
                  onUpdateDesignField={(field, val) =>
                    commitDocChange((prev) => ({
                      ...prev,
                      design_json: { ...(prev.design_json || {}), [field]: val },
                    }))
                  }
                  galleryActions={mode === 'invitation' ? galleryUpload : null}
                  coverActions={mode === 'invitation' ? coverUpload : null}
                  onPhotosChange={handlePhotosChange}
                  onFocusGalleryPage={() => {
                    handleFocusGalleryPage()
                    setMobileSheet(null)
                  }}
                  onRefreshInvitation={fetchDocument}
                  mode={mode}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* IMAGE CROP MODAL */}
      {cropElement && (
        <ImageCropModal
          imageUrl={cropElement.url}
          onClose={() => setCropElement(null)}
          onApplyCrop={(patch) => handleUpdateElement(cropElement.id, patch)}
        />
      )}

      {/* SHARE MODAL */}
      {mode === 'invitation' && (
        <ShareInvitationModal
          isOpen={showShareModal}
          onClose={() => setShowShareModal(false)}
          invitation={docState}
        />
      )}

      <ExportDialog
        isOpen={showExportDialog}
        onClose={() => setShowExportDialog(false)}
        invitationId={mode === 'invitation' ? Number(id) : null}
        initialInvitation={docState}
        currentPageIndex={activePageIndex}
      />
    </div>
  )
}
