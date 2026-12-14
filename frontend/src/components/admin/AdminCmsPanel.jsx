import { useEffect, useState } from 'react'
import { Plus, Trash2, Upload } from 'lucide-react'
import api, { getErrorMessage } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { Button } from '../common/UI'

export function AdminCmsPanel({ mode = 'settings' }) {
  const toast = useToast()
  const [settingsRows, setSettingsRows] = useState([])
  const [sections, setSections] = useState([])
  const [testimonials, setTestimonials] = useState([])
  const [faqs, setFaqs] = useState([])

  const [newTest, setNewTest] = useState({ couple_name: '', location: '', quote: '', rating: 5 })
  const [newFaq, setNewFaq] = useState({ question: '', answer: '' })

  const loadAll = async () => {
    try {
      const [setRes, cmsRes] = await Promise.all([api.get('/admin/settings'), api.get('/admin/content')])
      setSettingsRows(setRes.data?.data || [])
      setSections(cmsRes.data?.data?.sections || [])
      setTestimonials(cmsRes.data?.data?.testimonials || [])
      setFaqs(cmsRes.data?.data?.faqs || [])
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load website CMS data.'))
    }
  }

  useEffect(() => {
    loadAll()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveSetting = async (row) => {
    try {
      await api.put(`/admin/settings/${row.setting_key}`, {
        setting_value_json: row.setting_value_json,
        description: row.description,
      })
      toast.success(`Saved '${row.setting_key}' settings.`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleUploadBrandAsset = async (file, rowIdx, fieldKey) => {
    if (!file) return
    try {
      const fd = new FormData()
      fd.append('files', file)
      fd.append('folder', 'wedly/brand')
      fd.append('asset_type', 'image')
      const res = await api.post('/uploads/images', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const url = res.data?.data?.assets?.[0]?.url
      if (url) {
        setSettingsRows((prev) =>
          prev.map((r, i) =>
            i === rowIdx ? { ...r, setting_value_json: { ...r.setting_value_json, [fieldKey]: url } } : r
          )
        )
        toast.success('Uploaded! Click Save to publish changes.')
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleSaveSection = async (sec) => {
    try {
      await api.put(`/admin/content/${sec.section_key}`, {
        title: sec.title,
        subtitle: sec.subtitle,
        body: sec.body,
        content_json: sec.content_json || {},
      })
      toast.success(`Saved '${sec.section_key}' content.`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleAddTestimonial = async (e) => {
    e.preventDefault()
    try {
      await api.post('/admin/testimonials', newTest)
      setNewTest({ couple_name: '', location: '', quote: '', rating: 5 })
      toast.success('Testimonial added!')
      loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteTestimonial = async (id) => {
    try {
      await api.delete(`/admin/testimonials/${id}`)
      toast.info('Testimonial deleted.')
      loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleAddFaq = async (e) => {
    e.preventDefault()
    try {
      await api.post('/admin/faqs', newFaq)
      setNewFaq({ question: '', answer: '' })
      toast.success('FAQ item added!')
      loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteFaq = async (id) => {
    try {
      await api.delete(`/admin/faqs/${id}`)
      toast.info('FAQ item deleted.')
      loadAll()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  if (mode === 'settings') {
    return (
      <div className="space-y-5 max-w-3xl">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Website Settings</h1>
          <p className="text-sm text-[#6E5A60]">Configure site branding, logo, favicon, SEO metadata, social links, and footer text.</p>
        </div>
        {settingsRows.map((row, idx) => (
          <div key={row.id} className="rounded-3xl bg-white border border-[#2A1B20]/10 p-6 shadow-card space-y-3.5">
            <h2 className="font-serif text-lg font-semibold capitalize text-[#2A1B20]">{row.setting_key}</h2>
            {Object.entries(row.setting_value_json || {}).map(([k, v]) => (
              <div key={k} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#5F4B52]">{k.replaceAll('_', ' ')}</label>
                {typeof v === 'boolean' ? (
                  <input
                    type="checkbox"
                    checked={v}
                    onChange={(e) => {
                      const next = [...settingsRows]
                      next[idx] = {
                        ...row,
                        setting_value_json: { ...row.setting_value_json, [k]: e.target.checked },
                      }
                      setSettingsRows(next)
                    }}
                  />
                ) : (
                  <div className="flex items-center gap-2 sm:w-80">
                    <input
                      type="text"
                      value={String(v)}
                      onChange={(e) => {
                        const next = [...settingsRows]
                        next[idx] = {
                          ...row,
                          setting_value_json: { ...row.setting_value_json, [k]: e.target.value },
                        }
                        setSettingsRows(next)
                      }}
                      className="flex-1 px-3 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3] text-sm"
                    />
                    {(k === 'logo_url' || k === 'favicon_url' || k === 'default_og_image') && (
                      <label className="p-2 rounded-xl border border-[#C6A15B]/50 bg-[#FFF9F1] cursor-pointer" title="Upload image">
                        <Upload className="w-3.5 h-3.5 text-[#782B3A]" />
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => handleUploadBrandAsset(e.target.files?.[0], idx, k)}
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>
            ))}
            <Button size="sm" onClick={() => handleSaveSetting(row)}>Save {row.setting_key}</Button>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Website Content Management</h1>
        <p className="text-sm text-[#6E5A60]">Edit homepage sections, Testimonials, FAQs, About, Contact, Terms, and Privacy pages.</p>
      </div>

      {/* CMS SECTIONS */}
      <div className="space-y-4">
        {sections.map((sec, idx) => (
          <div key={sec.section_key} className="rounded-3xl bg-white border border-[#2A1B20]/10 p-6 shadow-card space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold uppercase tracking-wide text-[#782B3A]">
                {sec.section_key.replaceAll('_', ' ')}
              </h2>
              <Button size="sm" onClick={() => handleSaveSection(sec)}>Save Section</Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={sec.title}
                placeholder="Section Title"
                onChange={(e) => {
                  const next = [...sections]
                  next[idx] = { ...sec, title: e.target.value }
                  setSections(next)
                }}
                className="px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3]"
              />
              <input
                value={sec.subtitle}
                placeholder="Subtitle / Eyebrow"
                onChange={(e) => {
                  const next = [...sections]
                  next[idx] = { ...sec, subtitle: e.target.value }
                  setSections(next)
                }}
                className="px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3]"
              />
            </div>
            <textarea
              rows={3}
              value={sec.body}
              placeholder="Section Body Copy"
              onChange={(e) => {
                const next = [...sections]
                next[idx] = { ...sec, body: e.target.value }
                setSections(next)
              }}
              className="w-full px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3]"
            />
          </div>
        ))}
      </div>

      {/* TESTIMONIALS CRUD */}
      <div className="rounded-3xl bg-white border border-[#2A1B20]/10 p-6 shadow-card space-y-4 text-xs">
        <h2 className="font-serif text-lg font-semibold text-[#2A1B20]">Couple Testimonials ({testimonials.length})</h2>
        <form onSubmit={handleAddTestimonial} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-[#FFF9F1] p-4 rounded-2xl border border-[#C6A15B]/35">
          <input
            required
            placeholder="Couple Names *"
            value={newTest.couple_name}
            onChange={(e) => setNewTest({ ...newTest, couple_name: e.target.value })}
            className="px-3 py-2 rounded-xl border bg-white"
          />
          <input
            placeholder="City / Location"
            value={newTest.location}
            onChange={(e) => setNewTest({ ...newTest, location: e.target.value })}
            className="px-3 py-2 rounded-xl border bg-white"
          />
          <Button type="submit" size="sm"><Plus className="w-3.5 h-3.5" /> Add Testimonial</Button>
          <textarea
            required
            rows={2}
            placeholder="Testimonial quote *"
            value={newTest.quote}
            onChange={(e) => setNewTest({ ...newTest, quote: e.target.value })}
            className="sm:col-span-3 px-3 py-2 rounded-xl border bg-white"
          />
        </form>
        <div className="space-y-2">
          {testimonials.map((t) => (
            <div key={t.id} className="flex items-start justify-between gap-3 p-3.5 rounded-2xl border border-[#2A1B20]/8">
              <div>
                <p className="font-semibold text-[#2A1B20]">{t.couple_name} <span className="font-normal text-[#7A5C66]">· {t.location}</span></p>
                <p className="text-[#5F4B52] mt-1">{t.quote}</p>
              </div>
              <button type="button" onClick={() => handleDeleteTestimonial(t.id)} className="text-rose-600 p-1">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* FAQ CRUD */}
      <div className="rounded-3xl bg-white border border-[#2A1B20]/10 p-6 shadow-card space-y-4 text-xs">
        <h2 className="font-serif text-lg font-semibold text-[#2A1B20]">Frequently Asked Questions ({faqs.length})</h2>
        <form onSubmit={handleAddFaq} className="space-y-2.5 bg-[#FFF9F1] p-4 rounded-2xl border border-[#C6A15B]/35">
          <input
            required
            placeholder="Question *"
            value={newFaq.question}
            onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border bg-white"
          />
          <textarea
            required
            rows={2}
            placeholder="Answer *"
            value={newFaq.answer}
            onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border bg-white"
          />
          <Button type="submit" size="sm"><Plus className="w-3.5 h-3.5" /> Add FAQ</Button>
        </form>
        <div className="space-y-2">
          {faqs.map((f) => (
            <div key={f.id} className="flex items-start justify-between gap-3 p-3.5 rounded-2xl border border-[#2A1B20]/8">
              <div>
                <p className="font-semibold text-[#2A1B20]">{f.question}</p>
                <p className="text-[#5F4B52] mt-1">{f.answer}</p>
              </div>
              <button type="button" onClick={() => handleDeleteFaq(f.id)} className="text-rose-600 p-1">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
