import { useRef, useState } from 'react'
import { Edit3, RotateCw } from 'lucide-react'
import { isElementEditableForMode } from '../../editor/elementDefaults'
import { CanvasRenderer } from './CanvasRenderer'

export function InteractiveCanvas({
  page,
  invitation,
  width = 420,
  height = 620,
  zoom = 1,
  showGrid = false,
  mode = 'invitation',
  replaceTextMode = false,
  onCreateMaskedTextBox = null,
  onAutoDetectAtPoint = null,
  galleryActions = null,
  coverActions = null,
  selectedElementId,
  onSelectElement,
  onPreviewUpdateElement,
  onCommitElementTransform,
  onInlineTextChange,
  editingTextId,
  onSetEditingTextId,
}) {
  const containerRef = useRef(null)
  const [snapLines, setSnapLines] = useState({ x: null, y: null })
  const [drawBox, setDrawBox] = useState(null)

  const elements = page?.content_json?.elements || []
  const selectedEl = elements.find((el) => el.id === selectedElementId)

  const handleElementPointerDown = (e, el) => {
    e.stopPropagation()
    onSelectElement(el.id)
    if (el.locked || !isElementEditableForMode(el, mode)) return

    const startX = e.clientX
    const startY = e.clientY
    const origX = el.x
    const origY = el.y
    let lastX = origX
    let lastY = origY
    let moved = false

    const handleMove = (ev) => {
      const dx = (ev.clientX - startX) / zoom
      const dy = (ev.clientY - startY) / zoom
      if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) moved = true

      let nextX = Math.round(origX + dx)
      let nextY = Math.round(origY + dy)

      // Snap to canvas center and 16px margin guides
      const centerX = width / 2
      const centerY = height / 2
      const elCenterX = nextX + el.width / 2
      const elCenterY = nextY + el.height / 2

      let snapX = null
      let snapY = null

      if (Math.abs(elCenterX - centerX) < 6) {
        nextX = Math.round(centerX - el.width / 2)
        snapX = centerX
      } else if (Math.abs(nextX - 16) < 5) {
        nextX = 16
        snapX = 16
      } else if (Math.abs(nextX + el.width - (width - 16)) < 5) {
        nextX = width - 16 - el.width
        snapX = width - 16
      }

      if (Math.abs(elCenterY - centerY) < 6) {
        nextY = Math.round(centerY - el.height / 2)
        snapY = centerY
      } else if (Math.abs(nextY - 16) < 5) {
        nextY = 16
        snapY = 16
      }

      lastX = nextX
      lastY = nextY
      setSnapLines({ x: snapX, y: snapY })
      onPreviewUpdateElement(el.id, { x: nextX, y: nextY })
    }

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      setSnapLines({ x: null, y: null })
      if (moved) {
        onCommitElementTransform(el.id, { x: lastX, y: lastY })
      }
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
  }

  const handleResizePointerDown = (e, handle) => {
    e.stopPropagation()
    if (!selectedEl || selectedEl.locked) return

    const startX = e.clientX
    const startY = e.clientY
    const orig = {
      x: selectedEl.x,
      y: selectedEl.y,
      width: selectedEl.width,
      height: selectedEl.height,
    }
    let latest = { ...orig }

    const handleMove = (ev) => {
      const dx = (ev.clientX - startX) / zoom
      const dy = (ev.clientY - startY) / zoom
      let { x, y, width: w, height: h } = orig

      if (handle.includes('e')) w = Math.max(24, Math.round(orig.width + dx))
      if (handle.includes('s')) h = Math.max(16, Math.round(orig.height + dy))
      if (handle.includes('w')) {
        const nextW = Math.max(24, Math.round(orig.width - dx))
        x = Math.round(orig.x + (orig.width - nextW))
        w = nextW
      }
      if (handle.includes('n')) {
        const nextH = Math.max(16, Math.round(orig.height - dy))
        y = Math.round(orig.y + (orig.height - nextH))
        h = nextH
      }

      latest = { x, y, width: w, height: h }
      onPreviewUpdateElement(selectedEl.id, latest)
    }

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      onCommitElementTransform(selectedEl.id, latest)
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
  }

  const handleRotatePointerDown = (e) => {
    e.stopPropagation()
    if (!selectedEl || selectedEl.locked || !containerRef.current) return

    const rect = containerRef.current.getBoundingClientRect()
    const centerX = rect.left + (selectedEl.x + selectedEl.width / 2) * zoom
    const centerY = rect.top + (selectedEl.y + selectedEl.height / 2) * zoom
    let latestRot = selectedEl.rotation || 0

    const handleMove = (ev) => {
      const angleRad = Math.atan2(ev.clientY - centerY, ev.clientX - centerX)
      let deg = Math.round((angleRad * 180) / Math.PI + 90)
      if (Math.abs(deg) < 4) deg = 0
      if (Math.abs(deg - 90) < 4) deg = 90
      if (Math.abs(deg + 90) < 4) deg = -90
      latestRot = deg
      onPreviewUpdateElement(selectedEl.id, { rotation: deg })
    }

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
      onCommitElementTransform(selectedEl.id, { rotation: latestRot })
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
  }

  const handles = [
    { id: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
    { id: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
    { id: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
    { id: 'e', cls: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize' },
    { id: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
    { id: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
    { id: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
    { id: 'w', cls: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize' },
  ]

  return (
    <div
      style={{
        width: `${width * zoom}px`,
        height: `${height * zoom}px`,
      }}
      className="relative shrink-0 mx-auto"
    >
      <div
        ref={containerRef}
        onPointerDown={(e) => {
          if (replaceTextMode && containerRef.current && onCreateMaskedTextBox) {
            e.stopPropagation()
            const rect = containerRef.current.getBoundingClientRect()
            const startX = Math.max(0, Math.min(width, (e.clientX - rect.left) / zoom))
            const startY = Math.max(0, Math.min(height, (e.clientY - rect.top) / zoom))
            let curBox = { x: startX, y: startY, width: 0, height: 0 }
            setDrawBox(curBox)

            const handleMove = (ev) => {
              const curX = Math.max(0, Math.min(width, (ev.clientX - rect.left) / zoom))
              const curY = Math.max(0, Math.min(height, (ev.clientY - rect.top) / zoom))
              curBox = {
                x: Math.round(Math.min(startX, curX)),
                y: Math.round(Math.min(startY, curY)),
                width: Math.round(Math.abs(curX - startX)),
                height: Math.round(Math.abs(curY - startY)),
              }
              setDrawBox(curBox)
            }

            const handleUp = () => {
              window.removeEventListener('pointermove', handleMove)
              window.removeEventListener('pointerup', handleUp)
              setDrawBox(null)
              const finalBox =
                curBox.width < 24 || curBox.height < 14
                  ? {
                      x: Math.max(16, Math.min(width - 236, Math.round(startX - 110))),
                      y: Math.max(16, Math.min(height - 54, Math.round(startY - 19))),
                      width: 220,
                      height: 38,
                    }
                  : curBox
              onCreateMaskedTextBox(finalBox)
            }

            window.addEventListener('pointermove', handleMove)
            window.addEventListener('pointerup', handleUp)
            return
          }
          if (
            !replaceTextMode &&
            containerRef.current &&
            page?.background_json?.image_url &&
            elements.length === 0 &&
            !page?.content_json?.ocrScanned &&
            onAutoDetectAtPoint
          ) {
            const rect = containerRef.current.getBoundingClientRect()
            const clickX = Math.max(0, Math.min(width, (e.clientX - rect.left) / zoom))
            const clickY = Math.max(0, Math.min(height, (e.clientY - rect.top) / zoom))
            onAutoDetectAtPoint({ x: clickX, y: clickY })
            return
          }
          onSelectElement(null)
          onSetEditingTextId(null)
        }}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          cursor: replaceTextMode ? 'crosshair' : undefined,
        }}
        className="relative"
      >
        <CanvasRenderer
          page={page}
          invitation={invitation}
          width={width}
          height={height}
          interactive
          mode={mode}
          galleryActions={galleryActions}
          coverActions={coverActions}
          showGrid={showGrid}
          selectedElementId={selectedElementId}
          editingTextId={editingTextId}
          onInlineTextChange={onInlineTextChange}
          onFinishTextEdit={() => onSetEditingTextId(null)}
          onElementPointerDown={handleElementPointerDown}
          onElementDoubleClick={(el) => {
            if (el.type === 'text' && !el.locked && isElementEditableForMode(el, mode)) {
              onSetEditingTextId(el.id)
            }
          }}
        />

        {/* Snap Alignment Guides */}
        {snapLines.x !== null && (
          <div
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#782B3A] z-50"
            style={{ left: `${snapLines.x}px` }}
          />
        )}
        {snapLines.y !== null && (
          <div
            className="pointer-events-none absolute left-0 right-0 h-px bg-[#782B3A] z-50"
            style={{ top: `${snapLines.y}px` }}
          />
        )}

        {/* Selection Bounding Box + Resize + Rotation Handles */}
        {selectedEl && !selectedEl.locked && isElementEditableForMode(selectedEl, mode) && editingTextId !== selectedEl.id && (
          <div
            style={{
              position: 'absolute',
              left: `${selectedEl.x}px`,
              top: `${selectedEl.y}px`,
              width: `${selectedEl.width}px`,
              height: `${selectedEl.height}px`,
              transform: `rotate(${selectedEl.rotation || 0}deg)`,
              zIndex: 999,
            }}
            className="pointer-events-none border-2 border-[#782B3A]"
          >
            {selectedEl.type === 'text' && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  onSetEditingTextId(selectedEl.id)
                }}
                className="pointer-events-auto absolute -top-8 right-0 px-2 py-0.5 rounded-full bg-[#782B3A] text-[#FFF9F1] text-[10px] font-semibold shadow-sm flex items-center gap-1 hover:bg-[#5C1F30]"
                title="Edit text directly"
              >
                <Edit3 className="w-2.5 h-2.5" /> Edit
              </button>
            )}
            <button
              type="button"
              onPointerDown={handleRotatePointerDown}
              title="Rotate element"
              className="pointer-events-auto absolute -top-8 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white border border-[#782B3A] text-[#782B3A] flex items-center justify-center shadow-sm cursor-grab active:cursor-grabbing"
            >
              <RotateCw className="w-3 h-3" />
            </button>
            {handles.map((h) => (
              <span
                key={h.id}
                onPointerDown={(e) => handleResizePointerDown(e, h.id)}
                className={`pointer-events-auto absolute w-3 h-3 rounded-sm bg-white border-2 border-[#782B3A] ${h.cls}`}
              />
            ))}
          </div>
        )}

        {/* Replace-Text-on-Picture Drag Preview */}
        {drawBox && drawBox.width > 4 && drawBox.height > 4 && (
          <div
            style={{
              position: 'absolute',
              left: `${drawBox.x}px`,
              top: `${drawBox.y}px`,
              width: `${drawBox.width}px`,
              height: `${drawBox.height}px`,
              zIndex: 1000,
            }}
            className="pointer-events-none border-2 border-dashed border-[#782B3A] bg-[#782B3A]/15 rounded"
          />
        )}
      </div>
    </div>
  )
}
