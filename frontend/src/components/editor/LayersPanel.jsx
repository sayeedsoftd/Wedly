import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Eye,
  EyeOff,
  Lock,
  Trash2,
  Unlock,
} from 'lucide-react'

export function LayersPanel({
  elements = [],
  selectedElementId,
  onSelect,
  onUpdateElement,
  onReorderLayer,
  onDeleteElement,
}) {
  const [renamingId, setRenamingId] = useState(null)

  const sortedTopDown = [...elements].sort((a, b) => (b.zIndex || 0) - (a.zIndex || 0))

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-serif text-base font-bold text-[#352A29]">Layers ({elements.length})</h3>
        <span className="text-[11px] text-[#6E5B58]">Top to bottom</span>
      </div>

      {sortedTopDown.length === 0 ? (
        <p className="text-xs text-[#6E5B58] py-4 text-center border border-dashed border-[#C6A15B]/40 rounded-2xl">
          No elements on this page yet.
        </p>
      ) : (
        <div className="space-y-1.5">
          {sortedTopDown.map((el) => {
            const selected = el.id === selectedElementId
            return (
              <div
                key={el.id}
                onClick={() => onSelect(el.id)}
                className={`rounded-xl border p-2.5 text-xs transition-all cursor-pointer ${
                  selected
                    ? 'border-[#782B3A] bg-[#F4DFDF]/40'
                    : 'border-[#C6A15B]/30 bg-[#FFFDF9] hover:border-[#782B3A]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {renamingId === el.id ? (
                      <input
                        autoFocus
                        value={el.name || el.type}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onUpdateElement(el.id, { name: e.target.value })}
                        onBlur={() => setRenamingId(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === 'Escape') setRenamingId(null)
                        }}
                        className="w-full px-1.5 py-0.5 rounded border border-[#782B3A] bg-white text-xs"
                      />
                    ) : (
                      <p
                        onDoubleClick={(e) => {
                          e.stopPropagation()
                          setRenamingId(el.id)
                        }}
                        className="font-semibold text-[#352A29] truncate"
                        title="Double-click to rename layer"
                      >
                        {el.name || el.type}
                      </p>
                    )}
                    <p className="text-[10px] text-[#6E5B58] capitalize">{el.type} · z:{el.zIndex || 1}</p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => onUpdateElement(el.id, { visible: el.visible === false })}
                      className="p-1 rounded hover:bg-white"
                      title={el.visible === false ? 'Show layer' : 'Hide layer'}
                    >
                      {el.visible === false ? <EyeOff className="w-3.5 h-3.5 text-rose-600" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateElement(el.id, { locked: !el.locked })}
                      className="p-1 rounded hover:bg-white"
                      title={el.locked ? 'Unlock layer' : 'Lock layer'}
                    >
                      {el.locked ? <Lock className="w-3.5 h-3.5 text-[#9F7C3B]" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteElement(el.id)}
                      className="p-1 rounded hover:bg-white text-rose-600"
                      title="Delete layer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {selected && (
                  <div className="mt-2 pt-2 border-t border-[#C6A15B]/25 flex items-center justify-between gap-1" onClick={(e) => e.stopPropagation()}>
                    <button type="button" onClick={() => onReorderLayer(el.id, 'front')} className="px-2 py-1 rounded bg-white border border-[#C6A15B]/35 text-[10px] flex items-center gap-0.5" title="Bring to front">
                      <ChevronsUp className="w-3 h-3" /> Front
                    </button>
                    <button type="button" onClick={() => onReorderLayer(el.id, 'forward')} className="px-2 py-1 rounded bg-white border border-[#C6A15B]/35 text-[10px] flex items-center gap-0.5" title="Move forward">
                      <ArrowUp className="w-3 h-3" /> Up
                    </button>
                    <button type="button" onClick={() => onReorderLayer(el.id, 'backward')} className="px-2 py-1 rounded bg-white border border-[#C6A15B]/35 text-[10px] flex items-center gap-0.5" title="Move backward">
                      <ArrowDown className="w-3 h-3" /> Down
                    </button>
                    <button type="button" onClick={() => onReorderLayer(el.id, 'back')} className="px-2 py-1 rounded bg-white border border-[#C6A15B]/35 text-[10px] flex items-center gap-0.5" title="Send to back">
                      <ChevronsDown className="w-3 h-3" /> Back
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
