import { useEffect, useRef, useState } from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Copy,
  Crop,
  Italic,
  Lock,
  ShieldCheck,
  Trash2,
  Underline,
  Unlock,
  Upload,
} from 'lucide-react'
import api, { getErrorMessage } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { EDITOR_FONTS, TEMPLATE_ELEMENT_KINDS, isElementEditableForMode } from '../../editor/elementDefaults'
import { Button } from '../common/UI'
import { LayersPanel } from './LayersPanel'

export function EditorRightPanel({
  selectedElement,
  page,
  elements = [],
  onUpdateElement,
  onDuplicateElement,
  onDeleteElement,
  onReorderLayer,
  onSelectElement,
  onOpenCropModal,
  onCleanImageUnderElement = null,
  onUpdatePageBackground,
  onUpdateThemeField,
  theme = {},
  mode = 'invitation',
}) {
  const toast = useToast()
  const [uploadingImg, setUploadingImg] = useState(false)
  const textAreaRef = useRef(null)

  useEffect(() => {
    if (selectedElement?.type === 'text' && textAreaRef.current) {
      textAreaRef.current.focus()
    }
  }, [selectedElement?.id, selectedElement?.type])
  if (!selectedElement) {
    return (
      <div className="space-y-5 text-xs">
        <div>
          <h3 className="font-serif text-base font-bold text-[#352A29]">Page &amp; Theme Properties</h3>
          <p className="text-[11px] text-[#6E5B58] mt-0.5">
            Select any element on the canvas to edit its properties, or customize the page below.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <ColorField
            label="Page Bg"
            value={page?.background_json?.color || theme.backgroundColor || '#FFF9F1'}
            onChange={(v) => onUpdatePageBackground({ color: v, gradient: '' })}
          />
          <ColorField
            label="Theme Accent"
            value={theme.primaryColor || '#782B3A'}
            onChange={(v) => onUpdateThemeField('primaryColor', v)}
          />
          <ColorField
            label="Gold Accent"
            value={theme.secondaryColor || '#C6A15B'}
            onChange={(v) => onUpdateThemeField('secondaryColor', v)}
          />
          <ColorField
            label="Default Text"
            value={theme.textColor || '#352A29'}
            onChange={(v) => onUpdateThemeField('textColor', v)}
          />
        </div>

        <div className="pt-3 border-t border-[#C6A15B]/25">
          <LayersPanel
            elements={elements}
            selectedElementId={null}
            onSelect={onSelectElement}
            onUpdateElement={onUpdateElement}
            onReorderLayer={onReorderLayer}
            onDeleteElement={onDeleteElement}
          />
        </div>
      </div>
    )
  }

  const el = selectedElement
  const canEdit = isElementEditableForMode(el, mode)

  const handleReplaceElementImage = async (file) => {
    if (!file) return
    setUploadingImg(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('folder', mode === 'template' ? 'wedly/templates' : 'wedly/invitations')
      const res = await api.post('/uploads/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      if (res.data?.data?.image_url) {
        onUpdateElement(el.id, { url: res.data.data.image_url })
        toast.success('Element image updated!')
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not upload image.'))
    } finally {
      setUploadingImg(false)
    }
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between border-b border-[#C6A15B]/25 pb-3">
        <div>
          <span className="text-[10px] uppercase tracking-wider font-semibold text-[#9F7C3B]">
            {el.elementKind ? el.elementKind.replace('_', ' ') : el.type}
          </span>
          <h3 className="font-serif text-base font-bold text-[#352A29] truncate max-w-[160px]">
            {el.label || el.name || el.type}
          </h3>
        </div>
        {(mode === 'template' || canEdit) && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onUpdateElement(el.id, { locked: !el.locked })}
              className="p-1.5 rounded-lg border border-[#C6A15B]/35 hover:bg-[#FFF9F1]"
              title={el.locked ? 'Unlock' : 'Lock'}
            >
              {el.locked ? <Lock className="w-3.5 h-3.5 text-[#9F7C3B]" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onDuplicateElement(el.id)}
              className="p-1.5 rounded-lg border border-[#C6A15B]/35 hover:bg-[#FFF9F1]"
              title="Duplicate (Ctrl+D)"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteElement(el.id)}
              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
              title="Delete (Del)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* PROTECTED STATIC ELEMENT FOR USERS */}
      {mode === 'invitation' && !canEdit && (
        <div className="rounded-2xl border border-[#C6A15B]/50 bg-[#FFF9F1] p-4 space-y-2 text-center">
          <ShieldCheck className="w-6 h-6 text-[#782B3A] mx-auto" />
          <p className="font-serif font-bold text-sm text-[#352A29]">Protected Template Design</p>
          <p className="text-[11px] text-[#6E5B58] leading-relaxed">
            This element is locked by the template designer to keep the invitation artwork intact. Select editable text, date, venue, or photo fields to customize.
          </p>
        </div>
      )}

      {/* ADMIN TEMPLATE FIELD PERMISSIONS */}
      {mode === 'template' && (
        <div className="rounded-2xl border border-[#782B3A]/25 bg-[#FFF9F1] p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#782B3A]">
              User Customization
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[11px]">
              <input
                type="checkbox"
                checked={el.editable !== false}
                onChange={(e) => onUpdateElement(el.id, { editable: e.target.checked })}
                className="accent-[#782B3A]"
              />
              {el.editable !== false ? 'Editable' : 'Static (Locked)'}
            </label>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
              Field Label
            </label>
            <input
              type="text"
              value={el.label ?? el.name ?? ''}
              onChange={(e) => onUpdateElement(el.id, { label: e.target.value, name: e.target.value })}
              placeholder="e.g. Groom Name, Wedding Date"
              className="w-full px-2.5 py-1.5 rounded-xl border border-[#C6A15B]/40 bg-white text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
              Element Type
            </label>
            <select
              value={el.elementKind || (el.type === 'image' ? 'editable_image' : 'editable_text')}
              onChange={(e) => {
                const kind = e.target.value
                const meta = TEMPLATE_ELEMENT_KINDS.find((k) => k.value === kind)
                onUpdateElement(el.id, {
                  elementKind: kind,
                  editable: meta ? meta.defaultEditable : el.editable !== false,
                })
              }}
              className="w-full px-2.5 py-1.5 rounded-xl border border-[#C6A15B]/40 bg-white text-xs"
            >
              {TEMPLATE_ELEMENT_KINDS.map((k) => (
                <option key={k.value} value={k.value}>{k.label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 items-end">
            <label className="flex items-center gap-1.5 text-[11px] font-medium py-1.5">
              <input
                type="checkbox"
                checked={Boolean(el.required)}
                onChange={(e) => onUpdateElement(el.id, { required: e.target.checked })}
                className="accent-[#782B3A]"
              />
              Required Field
            </label>
            {el.type === 'text' && (
              <NumberField
                label="Char Limit (0=None)"
                value={el.maxLength || 0}
                min={0}
                max={1000}
                onChange={(v) => onUpdateElement(el.id, { maxLength: v > 0 ? v : undefined })}
              />
            )}
          </div>

          {el.type === 'text' && (
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                Sync With Sidebar Field
              </label>
              <select
                value={el.dataField || ''}
                onChange={(e) => onUpdateElement(el.id, { dataField: e.target.value || undefined })}
                className="w-full px-2.5 py-1.5 rounded-xl border border-[#C6A15B]/40 bg-white text-xs"
              >
                <option value="">Standalone Text (Manual)</option>
                <option value="couple_names">Couple Names (Groom &amp; Bride)</option>
                <option value="groom_name">Groom Name</option>
                <option value="bride_name">Bride Name</option>
                <option value="wedding_date">Wedding Date</option>
                <option value="wedding_title">Wedding Title</option>
                <option value="custom_message">Invitation Message</option>
              </select>
            </div>
          )}
        </div>
      )}

      {/* TEXT PROPERTIES */}
      {canEdit && el.type === 'text' && (
        <div className="space-y-3">
          {el.elementKind === 'editable_date' && (
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                Pick Wedding Date
              </label>
              <input
                type="date"
                value={/^\d{4}-\d{2}-\d{2}$/.test(el.text || '') ? el.text : ''}
                onChange={(e) => onUpdateElement(el.id, { text: e.target.value })}
                className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
              />
            </div>
          )}
          {el.elementKind === 'editable_time' && (
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
                Pick Ceremony Time
              </label>
              <input
                type="time"
                value={/^\d{2}:\d{2}$/.test(el.text || '') ? el.text : ''}
                onChange={(e) => onUpdateElement(el.id, { text: e.target.value })}
                className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
              />
            </div>
          )}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58]">
                {el.label ? `${el.label}${el.required ? ' *' : ''}` : 'Text Content (English / বাংলা)'}
              </label>
              {el.maxLength > 0 && (
                <span className="text-[10px] text-[#6E5B58] tabular-nums">
                  {(el.text || '').length}/{el.maxLength}
                </span>
              )}
            </div>
            <textarea
              ref={textAreaRef}
              rows={3}
              maxLength={el.maxLength > 0 ? el.maxLength : undefined}
              value={el.text || ''}
              onChange={(e) => onUpdateElement(el.id, { text: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs focus:outline-none focus:border-[#782B3A]"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
              Font Family
            </label>
            <select
              value={el.fontFamily || 'Playfair Display'}
              onChange={(e) => onUpdateElement(el.id, { fontFamily: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
            >
              {EDITOR_FONTS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <NumberField label="Font Size" value={el.fontSize || 16} min={8} max={96} onChange={(v) => onUpdateElement(el.id, { fontSize: v })} />
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">Weight</label>
              <select
                value={el.fontWeight || 400}
                onChange={(e) => onUpdateElement(el.id, { fontWeight: Number(e.target.value) })}
                className="w-full px-2.5 py-2 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
              >
                <option value={400}>Regular</option>
                <option value={500}>Medium</option>
                <option value={600}>Semibold</option>
                <option value={700}>Bold</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => onUpdateElement(el.id, { fontStyle: el.fontStyle === 'italic' ? 'normal' : 'italic' })}
                className={`p-2 rounded-lg border ${el.fontStyle === 'italic' ? 'bg-[#782B3A] text-white border-[#782B3A]' : 'bg-[#FFF9F1] border-[#C6A15B]/40'}`}
                title="Italic"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onUpdateElement(el.id, { textDecoration: el.textDecoration === 'underline' ? 'none' : 'underline' })}
                className={`p-2 rounded-lg border ${el.textDecoration === 'underline' ? 'bg-[#782B3A] text-white border-[#782B3A]' : 'bg-[#FFF9F1] border-[#C6A15B]/40'}`}
                title="Underline"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex gap-1">
              {[
                { val: 'left', icon: AlignLeft },
                { val: 'center', icon: AlignCenter },
                { val: 'right', icon: AlignRight },
              ].map((a) => {
                const Icon = a.icon
                return (
                  <button
                    key={a.val}
                    type="button"
                    onClick={() => onUpdateElement(el.id, { textAlign: a.val })}
                    className={`p-2 rounded-lg border ${
                      (el.textAlign || 'center') === a.val
                        ? 'bg-[#782B3A] text-white border-[#782B3A]'
                        : 'bg-[#FFF9F1] border-[#C6A15B]/40'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                )
              })}
            </div>
          </div>

          <ColorField label="Text Color" value={el.color || '#352A29'} onChange={(v) => onUpdateElement(el.id, { color: v })} />

          <div className="rounded-xl border border-[#C6A15B]/35 bg-[#FFF9F1] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58]">
                Text Box Background
              </span>
              {el.backgroundColor ? (
                <button
                  type="button"
                  onClick={() => onUpdateElement(el.id, { backgroundColor: '' })}
                  className="text-[10px] font-semibold text-rose-700 hover:underline"
                >
                  Clear Box (Transparent)
                </button>
              ) : (
                <span className="text-[10px] text-emerald-700 font-semibold">Transparent (Original Bg)</span>
              )}
            </div>
            {page?.background_json?.image_url && onCleanImageUnderElement && (
              <button
                type="button"
                onClick={() => onCleanImageUnderElement(el)}
                className="w-full py-1.5 px-2.5 rounded-lg border border-[#782B3A]/40 bg-white hover:bg-[#F3E5C9]/45 text-[11px] font-semibold text-[#782B3A]"
              >
                Erase Old Text &amp; Keep Original Card Bg
              </button>
            )}
            {el.backgroundColor && (
              <div className="flex items-center justify-between gap-2">
                <ColorField
                  label="Mask Color"
                  value={el.backgroundColor}
                  onChange={(v) => onUpdateElement(el.id, { backgroundColor: v })}
                />
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium pt-3 shrink-0">
                  <input
                    type="checkbox"
                    checked={el.backgroundFeather !== false}
                    onChange={(e) => onUpdateElement(el.id, { backgroundFeather: e.target.checked })}
                    className="accent-[#782B3A]"
                  />
                  Soft Blend
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <NumberField label="Line Height" value={el.lineHeight || 1.35} min={0.8} max={3} step={0.05} onChange={(v) => onUpdateElement(el.id, { lineHeight: v })} />
            <NumberField label="Letter Space" value={el.letterSpacing || 0} min={-2} max={16} step={0.5} onChange={(v) => onUpdateElement(el.id, { letterSpacing: v })} />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">Transform</label>
            <select
              value={el.textTransform || 'none'}
              onChange={(e) => onUpdateElement(el.id, { textTransform: e.target.value })}
              className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
            >
              <option value="none">Normal</option>
              <option value="uppercase">UPPERCASE</option>
              <option value="capitalize">Capitalize</option>
              <option value="lowercase">lowercase</option>
            </select>
          </div>
        </div>
      )}

      {/* IMAGE PROPERTIES */}
      {canEdit && el.type === 'image' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full bg-[#782B3A] text-[#FFF9F1] text-xs font-semibold cursor-pointer hover:bg-[#5C1F30]">
              <Upload className="w-3.5 h-3.5 text-[#C6A15B]" />
              {uploadingImg ? 'Uploading...' : 'Upload Photo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingImg}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleReplaceElementImage(f)
                  e.target.value = ''
                }}
              />
            </label>
            <Button size="sm" variant="secondary" onClick={() => onOpenCropModal(el)}>
              <Crop className="w-3.5 h-3.5" /> Crop
            </Button>
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
              Image URL (Replace)
            </label>
            <input
              type="url"
              value={el.url || ''}
              onChange={(e) => onUpdateElement(el.id, { url: e.target.value })}
              className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <NumberField label="Corner Radius" value={el.borderRadius || 0} min={0} max={200} onChange={(v) => onUpdateElement(el.id, { borderRadius: v })} />
            <NumberField label="Border Width" value={el.borderWidth || 0} min={0} max={20} onChange={(v) => onUpdateElement(el.id, { borderWidth: v })} />
          </div>
          <ColorField label="Border Color" value={el.borderColor || '#C6A15B'} onChange={(v) => onUpdateElement(el.id, { borderColor: v })} />
          <select
            value={el.objectFit || 'cover'}
            onChange={(e) => onUpdateElement(el.id, { objectFit: e.target.value })}
            className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
          >
            <option value="cover">Fit: Cover (Fill Frame)</option>
            <option value="contain">Fit: Contain (Full Image)</option>
          </select>
        </div>
      )}

      {/* 4-PHOTO GALLERY PROPERTIES */}
      {canEdit && el.type === 'gallery' && (
        <div className="space-y-3">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">
              Default Photo Framing
            </label>
            <select
              value={el.objectPosition || 'center center'}
              onChange={(e) => onUpdateElement(el.id, { objectPosition: e.target.value })}
              className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
            >
              <option value="center center">Center</option>
              <option value="center top">Top (Keep Faces Centered)</option>
              <option value="center bottom">Bottom</option>
              <option value="left center">Left</option>
              <option value="right center">Right</option>
            </select>
          </div>
          <select
            value={el.objectFit || 'cover'}
            onChange={(e) => onUpdateElement(el.id, { objectFit: e.target.value })}
            className="w-full px-3 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
          >
            <option value="cover">Fit: Cover (Crop Cleanly)</option>
            <option value="contain">Fit: Contain (Full Photo)</option>
          </select>
          <div className="grid grid-cols-3 gap-2">
            <NumberField label="Radius" value={el.borderRadius ?? 12} min={0} max={40} onChange={(v) => onUpdateElement(el.id, { borderRadius: v })} />
            <NumberField label="Border" value={el.borderWidth ?? 1.5} min={0} max={10} step={0.5} onChange={(v) => onUpdateElement(el.id, { borderWidth: v })} />
            <NumberField label="Gap (px)" value={el.spacing ?? 8} min={2} max={24} onChange={(v) => onUpdateElement(el.id, { spacing: v })} />
          </div>
          <ColorField label="Frame Border" value={el.borderColor || '#C6A15B'} onChange={(v) => onUpdateElement(el.id, { borderColor: v })} />
        </div>
      )}

      {/* ILLUSTRATION / DECORATION PROPERTIES */}
      {canEdit && (el.type === 'illustration' || el.type === 'decoration') && (
        <div className="grid grid-cols-2 gap-2.5">
          <ColorField label="Primary" value={el.primaryColor || '#782B3A'} onChange={(v) => onUpdateElement(el.id, { primaryColor: v })} />
          <ColorField label="Gold / Accent" value={el.secondaryColor || '#C6A15B'} onChange={(v) => onUpdateElement(el.id, { secondaryColor: v })} />
        </div>
      )}

      {/* SHAPE PROPERTIES */}
      {canEdit && el.type === 'shape' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <ColorField label="Fill Color" value={el.fillColor === 'transparent' ? '#FFF9F1' : (el.fillColor || '#F3E5C9')} onChange={(v) => onUpdateElement(el.id, { fillColor: v })} />
            <ColorField label="Stroke Color" value={el.strokeColor || '#C6A15B'} onChange={(v) => onUpdateElement(el.id, { strokeColor: v })} />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <NumberField label="Stroke Width" value={el.strokeWidth || 2} min={0} max={20} onChange={(v) => onUpdateElement(el.id, { strokeWidth: v })} />
            <NumberField label="Radius" value={el.borderRadius || 0} min={0} max={120} onChange={(v) => onUpdateElement(el.id, { borderRadius: v })} />
          </div>
        </div>
      )}

      {/* SHARED TRANSFORM & OPACITY */}
      {canEdit && (
      <div className="pt-3 border-t border-[#C6A15B]/25 space-y-3">
        <div>
          <div className="flex justify-between text-[11px] font-medium text-[#6E5B58] mb-1">
            <span>Opacity</span>
            <span>{Math.round((el.opacity ?? 1) * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value={el.opacity ?? 1}
            onChange={(e) => onUpdateElement(el.id, { opacity: Number(e.target.value) })}
            className="w-full accent-[#782B3A]"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <NumberField label="X" value={Math.round(el.x)} min={-200} max={1000} onChange={(v) => onUpdateElement(el.id, { x: v })} />
          <NumberField label="Y" value={Math.round(el.y)} min={-200} max={1200} onChange={(v) => onUpdateElement(el.id, { y: v })} />
          <NumberField label="Rotate°" value={Math.round(el.rotation || 0)} min={-180} max={180} onChange={(v) => onUpdateElement(el.id, { rotation: v })} />
          <NumberField label="Width" value={Math.round(el.width)} min={20} max={1000} onChange={(v) => onUpdateElement(el.id, { width: v })} />
          <NumberField label="Height" value={Math.round(el.height)} min={12} max={1200} onChange={(v) => onUpdateElement(el.id, { height: v })} />
          <NumberField label="Layer Z" value={el.zIndex || 1} min={1} max={100} onChange={(v) => onUpdateElement(el.id, { zIndex: v })} />
        </div>
      </div>
      )}
    </div>
  )
}

function ColorField({ label, value, onChange }) {
  return (
    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1]">
      <span className="text-[11px] font-medium text-[#352A29] truncate">{label}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
      />
    </div>
  )
}

function NumberField({ label, value, min, max, step = 1, onChange }) {
  return (
    <div>
      <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6E5B58] mb-1">{label}</label>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full px-2.5 py-1.5 rounded-xl border border-[#C6A15B]/45 bg-[#FFF9F1] text-xs"
      />
    </div>
  )
}
