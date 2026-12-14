import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronRight, Plus, Sparkles, Trash2 } from 'lucide-react'
import api, { getErrorMessage } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { Button } from '../common/UI'
import { InvitationPageCanvas } from '../invitation/InvitationPageCanvas'

const STEPS = [
  '1. Select Template',
  '2. Couple Info',
  '3. Wedding Events',
  '4. Open Editor',
  '5. Customize & Save',
  '6. Preview & Publish',
]

export function CreateInvitationWizard({ templates = [], onDraftSaved }) {
  const toast = useToast()
  const navigate = useNavigate()

  const [step, setStep] = useState(1)
  const [tplSearch, setTplSearch] = useState('')
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [couple, setCouple] = useState({
    groom_name: '',
    bride_name: '',
    wedding_title: 'The Wedding Celebration',
    wedding_date: '',
    groom_parents: '',
    bride_parents: '',
    slug: '',
  })

  const [eventsList, setEventsList] = useState([])
  const [evDraft, setEvDraft] = useState({
    event_type: 'Wedding Ceremony',
    title: '',
    event_date: '',
    start_time: '',
    venue_name: '',
    venue_address: '',
  })
  const [submitting, setSubmitting] = useState(false)

  const filteredTemplates = templates.filter(
    (t) =>
      !tplSearch.trim() ||
      t.name.toLowerCase().includes(tplSearch.trim().toLowerCase()) ||
      (t.category?.name || '').toLowerCase().includes(tplSearch.trim().toLowerCase())
  )

  const handleAddEventToQueue = (e) => {
    e.preventDefault()
    if (!evDraft.title.trim()) return
    setEventsList((prev) => [...prev, { ...evDraft, tempId: Date.now() }])
    setEvDraft({
      event_type: 'Reception',
      title: '',
      event_date: couple.wedding_date || '',
      start_time: '',
      venue_name: '',
      venue_address: '',
    })
  }

  const handleFinishCreation = async (openEditorAfter) => {
    setSubmitting(true)
    try {
      const createRes = await api.post('/invitations', {
        template_id: selectedTemplateId ? Number(selectedTemplateId) : null,
        groom_name: couple.groom_name.trim() || undefined,
        bride_name: couple.bride_name.trim() || undefined,
        wedding_date: couple.wedding_date || undefined,
        slug: couple.slug.trim() || undefined,
      })
      const created = createRes.data?.data
      const invId = created.id

      if (couple.wedding_title.trim() || couple.groom_parents.trim() || couple.bride_parents.trim()) {
        await api.put(`/invitations/${invId}`, {
          wedding_title: couple.wedding_title.trim() || created.wedding_title,
          groom_parents: couple.groom_parents.trim() || created.groom_parents,
          bride_parents: couple.bride_parents.trim() || created.bride_parents,
        })
      }

      for (const ev of eventsList) {
        await api.post(`/invitations/${invId}/events`, {
          event_type: ev.event_type,
          title: ev.title,
          event_date: ev.event_date || couple.wedding_date || null,
          start_time: ev.start_time || null,
          venue_name: ev.venue_name || '',
          venue_address: ev.venue_address || '',
        })
      }

      if (openEditorAfter) {
        toast.success('Invitation ready! Opening editor...')
        navigate(`/editor/${invId}`)
      } else {
        toast.success('Draft saved! You can customize and publish it anytime.')
        onDraftSaved?.()
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#352A29]">Create Wedding Invitation</h1>
        <p className="text-sm text-[#6E5B58]">Follow the guided steps below — completely free with unlimited drafts &amp; exports.</p>
      </div>

      {/* 6-STEP ROADMAP BAR */}
      <div className="flex flex-wrap gap-1.5">
        {STEPS.map((label, idx) => {
          const num = idx + 1
          const active = step === num
          const done = step > num
          return (
            <button
              key={label}
              type="button"
              disabled={num > 3}
              onClick={() => num <= 3 && setStep(num)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-[#782B3A] text-[#FFF9F1] border-[#782B3A]'
                  : done
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-white text-[#6E5B58] border-[#C6A15B]/35'
              } ${num > 3 ? 'opacity-70 cursor-default' : ''}`}
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* STEP 1: SELECT TEMPLATE */}
      {step === 1 && (
        <div className="rounded-3xl bg-white border border-[#C6A15B]/30 p-6 shadow-card space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-bold text-[#352A29]">Step 1: Choose Your Wedding Suite</h2>
            <input
              type="text"
              placeholder="Search templates..."
              value={tplSearch}
              onChange={(e) => setTplSearch(e.target.value)}
              className="px-4 py-2 rounded-full border border-[#C6A15B]/40 bg-[#FFF9F1] text-xs"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setSelectedTemplateId('')}
              className={`rounded-2xl border p-3 text-left transition-all flex flex-col justify-between ${
                selectedTemplateId === ''
                  ? 'border-[#782B3A] ring-2 ring-[#782B3A]/20 bg-[#FFF9F1]'
                  : 'border-[#C6A15B]/30 hover:border-[#782B3A]'
              }`}
            >
              <div className="aspect-[3/4] rounded-xl border border-dashed border-[#C6A15B] bg-[#FFFDF9] flex items-center justify-center p-3 text-center">
                <span className="font-serif text-sm text-[#782B3A] font-semibold">Classic Blank Suite</span>
              </div>
              <p className="font-serif text-sm font-bold text-[#352A29] mt-2">Default Classic</p>
            </button>

            {filteredTemplates.map((tpl) => {
              const selected = String(selectedTemplateId) === String(tpl.id)
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(String(tpl.id))}
                  className={`rounded-2xl border p-3 text-left transition-all relative ${
                    selected
                      ? 'border-[#782B3A] ring-2 ring-[#782B3A]/20 bg-[#FFF9F1]'
                      : 'border-[#C6A15B]/30 hover:border-[#782B3A]'
                  }`}
                >
                  {selected && (
                    <span className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-[#782B3A] text-white flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <InvitationPageCanvas
                    compact
                    invitation={{
                      groom_name: tpl.preview_config_json?.groom_name,
                      bride_name: tpl.preview_config_json?.bride_name,
                      wedding_title: tpl.preview_config_json?.wedding_title,
                      theme_config_json: tpl.style_metadata_json,
                    }}
                    page={{ page_type: 'cover', content_json: {} }}
                    className="aspect-[3/4]"
                  />
                  <p className="font-serif text-sm font-bold text-[#352A29] mt-2 truncate">{tpl.name}</p>
                  <p className="text-[11px] text-[#6E5B58] truncate">{tpl.category?.name}</p>
                </button>
              )
            })}
          </div>

          <div className="flex justify-end">
            <Button onClick={() => setStep(2)}>
              Continue to Couple Info <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 2: COUPLE INFORMATION */}
      {step === 2 && (
        <div className="rounded-3xl bg-white border border-[#C6A15B]/30 p-6 shadow-card space-y-4">
          <h2 className="font-serif text-xl font-bold text-[#352A29]">Step 2: Couple &amp; Family Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#5F4B52] mb-1">Groom Name</label>
              <input
                placeholder="e.g. Rahim"
                value={couple.groom_name}
                onChange={(e) => setCouple({ ...couple, groom_name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1]"
              />
            </div>
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#5F4B52] mb-1">Bride Name</label>
              <input
                placeholder="e.g. Sadia"
                value={couple.bride_name}
                onChange={(e) => setCouple({ ...couple, bride_name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1]"
              />
            </div>
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#5F4B52] mb-1">Wedding Title</label>
              <input
                placeholder="The Wedding Celebration"
                value={couple.wedding_title}
                onChange={(e) => setCouple({ ...couple, wedding_title: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1]"
              />
            </div>
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#5F4B52] mb-1">Wedding Date (optional)</label>
              <input
                type="date"
                value={couple.wedding_date}
                onChange={(e) => setCouple({ ...couple, wedding_date: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1]"
              />
            </div>
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#5F4B52] mb-1">Groom&apos;s Parents (optional)</label>
              <input
                placeholder="Mr. & Mrs. ..."
                value={couple.groom_parents}
                onChange={(e) => setCouple({ ...couple, groom_parents: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1]"
              />
            </div>
            <div>
              <label className="block font-semibold uppercase tracking-wider text-[#5F4B52] mb-1">Bride&apos;s Parents (optional)</label>
              <input
                placeholder="Mr. & Mrs. ..."
                value={couple.bride_parents}
                onChange={(e) => setCouple({ ...couple, bride_parents: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold uppercase tracking-wider text-[#5F4B52] mb-1">Custom Public URL Slug (optional)</label>
              <input
                placeholder="rahim-sadia-wedding"
                value={couple.slug}
                onChange={(e) => setCouple({ ...couple, slug: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-[#C6A15B]/40 bg-[#FFF9F1] font-mono"
              />
            </div>
          </div>

          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
            <Button onClick={() => setStep(3)}>
              Continue to Wedding Events <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: ADD WEDDING EVENTS & LAUNCH EDITOR */}
      {step === 3 && (
        <div className="rounded-3xl bg-white border border-[#C6A15B]/30 p-6 shadow-card space-y-5">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#352A29]">Step 3: Add Wedding Events (Optional)</h2>
            <p className="text-xs text-[#6E5B58]">Your chosen template includes default ceremonies; add extra ceremonies here or customize them later in the editor.</p>
          </div>

          <form onSubmit={handleAddEventToQueue} className="rounded-2xl border border-[#C6A15B]/35 bg-[#FFF9F1] p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <select
              value={evDraft.event_type}
              onChange={(e) => setEvDraft({ ...evDraft, event_type: e.target.value })}
              className="px-3 py-2 rounded-xl border border-[#C6A15B]/40 bg-white"
            >
              {['Engagement', 'Mehendi', 'Haldi', 'Sangeet', 'Wedding Ceremony', 'Reception', 'Walima'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <input
              placeholder="Event Title *"
              value={evDraft.title}
              onChange={(e) => setEvDraft({ ...evDraft, title: e.target.value })}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#C6A15B]/40 bg-white"
            />
            <input
              type="date"
              value={evDraft.event_date}
              onChange={(e) => setEvDraft({ ...evDraft, event_date: e.target.value })}
              className="px-3 py-2 rounded-xl border border-[#C6A15B]/40 bg-white"
            />
            <input
              type="time"
              value={evDraft.start_time}
              onChange={(e) => setEvDraft({ ...evDraft, start_time: e.target.value })}
              className="px-3 py-2 rounded-xl border border-[#C6A15B]/40 bg-white"
            />
            <input
              placeholder="Venue Name"
              value={evDraft.venue_name}
              onChange={(e) => setEvDraft({ ...evDraft, venue_name: e.target.value })}
              className="px-3 py-2 rounded-xl border border-[#C6A15B]/40 bg-white"
            />
            <input
              placeholder="Complete Venue Address"
              value={evDraft.venue_address}
              onChange={(e) => setEvDraft({ ...evDraft, venue_address: e.target.value })}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#C6A15B]/40 bg-white"
            />
            <Button type="submit" size="sm" variant="outline">
              <Plus className="w-3.5 h-3.5" /> Add Event
            </Button>
          </form>

          {eventsList.length > 0 && (
            <div className="space-y-2">
              {eventsList.map((ev) => (
                <div key={ev.tempId} className="flex items-center justify-between px-4 py-2.5 rounded-2xl border border-[#C6A15B]/35 bg-white text-xs">
                  <div>
                    <p className="font-semibold text-[#352A29]">{ev.title} ({ev.event_type})</p>
                    <p className="text-[#6E5B58]">{ev.event_date || 'Date TBD'} · {ev.venue_name || 'Venue TBD'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEventsList((prev) => prev.filter((item) => item.tempId !== ev.tempId))}
                    className="text-rose-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#C6A15B]/25">
            <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="outline" disabled={submitting} onClick={() => handleFinishCreation(false)}>
                Save Draft &amp; Continue Later
              </Button>
              <Button disabled={submitting} onClick={() => handleFinishCreation(true)}>
                <Sparkles className="w-4 h-4" /> {submitting ? 'Creating...' : 'Open Invitation Editor'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
