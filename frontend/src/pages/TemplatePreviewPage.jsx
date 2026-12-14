import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Monitor,
  ScrollText,
  Smartphone,
  Sparkles,
  BookOpen,
} from 'lucide-react'
import api, { getErrorMessage } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { Navbar } from '../components/layout/Navbar'
import { Footer } from '../components/layout/Footer'
import { Badge, Button, ErrorState, PageLoader } from '../components/common/UI'
import { InvitationPageCanvas } from '../components/invitation/InvitationPageCanvas'
import { ResponsiveCanvasCard, ScrollableWeddingInvitation } from '../components/invitation/ScrollableWeddingInvitation'
import { ExportDialog } from '../components/export/ExportDialog'

export function TemplatePreviewPage() {
  const { idOrSlug } = useParams()
  const [template, setTemplate] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [activePageIndex, setActivePageIndex] = useState(0)
  const [deviceMode, setDeviceMode] = useState('mobile')
  const [viewMode, setViewMode] = useState('scroll') // scroll | pages
  const [creating, setCreating] = useState(false)
  const [showExportDialog, setShowExportDialog] = useState(false)

  const { isAuthenticated } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .get(`/templates/${idOrSlug}`)
      .then((res) => {
        if (active) setTemplate(res.data?.data)
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Template could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [idOrSlug])

  const handleUseTemplate = async () => {
    if (!isAuthenticated) {
      toast.info('Sign in or create an account to start customizing this suite.')
      navigate('/login')
      return
    }
    setCreating(true)
    try {
      const res = await api.post('/invitations', { template_id: template.id })
      toast.success('Invitation initialized in your editor!')
      navigate(`/editor/${res.data.data.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setCreating(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FFF9F1]">
        <Navbar />
        <PageLoader />
      </div>
    )
  }

  if (error || !template) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FFF9F1]">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <ErrorState message={error || 'Template not found.'} />
        </div>
        <Footer />
      </div>
    )
  }

  const pages = template.pages || []
  const activePage = pages[activePageIndex] || pages[0]
  const sample = template.preview_config_json || {}
  const pseudoInvitation = {
    groom_name: sample.groom_name,
    bride_name: sample.bride_name,
    groom_parents: sample.groom_parents,
    bride_parents: sample.bride_parents,
    couple_intro: sample.couple_intro,
    wedding_title: sample.wedding_title,
    custom_message: sample.custom_message,
    wedding_date: sample.wedding_date,
    theme_config_json: template.style_metadata_json,
    design_json: { showIllustrations: true },
    pages: pages.map((p) => ({ ...p, content_json: p.layout_json })),
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F1] text-[#352A29]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <Link to="/templates" className="inline-flex items-center gap-2 text-sm font-medium text-[#6E5B58] hover:text-[#782B3A]">
            <ArrowLeft className="w-4 h-4" /> Back to Template Gallery
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 bg-[#FFFDF9] rounded-full p-1 border border-[#C6A15B]/40">
              <button
                type="button"
                onClick={() => setViewMode('scroll')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  viewMode === 'scroll' ? 'bg-[#782B3A] text-[#FFF9F1]' : 'text-[#6E5B58]'
                }`}
              >
                <ScrollText className="w-3.5 h-3.5" /> Full Invitation
              </button>
              <button
                type="button"
                onClick={() => setViewMode('pages')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  viewMode === 'pages' ? 'bg-[#782B3A] text-[#FFF9F1]' : 'text-[#6E5B58]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" /> Page Cards
              </button>
            </div>

            <div className="flex items-center gap-1 bg-[#FFFDF9] rounded-full p-1 border border-[#C6A15B]/40">
              <button
                type="button"
                onClick={() => setDeviceMode('mobile')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  deviceMode === 'mobile' ? 'bg-[#782B3A] text-[#FFF9F1]' : 'text-[#6E5B58]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> Mobile
              </button>
              <button
                type="button"
                onClick={() => setDeviceMode('desktop')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  deviceMode === 'desktop' ? 'bg-[#782B3A] text-[#FFF9F1]' : 'text-[#6E5B58]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> Desktop
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Preview Canvas */}
          <div className="lg:col-span-8 rounded-3xl bg-[#F3E5C9]/45 border border-[#C6A15B]/35 p-4 sm:p-8 flex flex-col items-center gap-6">
            <div
              className={`transition-all duration-300 w-full ${
                deviceMode === 'mobile'
                  ? 'max-w-[390px] rounded-[34px] border-[6px] border-[#352A29] bg-[#FFF9F1] p-1.5 shadow-editorial max-h-[760px] overflow-y-auto custom-scrollbar'
                  : 'max-w-[580px]'
              }`}
            >
              {viewMode === 'scroll' ? (
                <ScrollableWeddingInvitation
                  invitation={pseudoInvitation}
                  events={sample.events || []}
                  interactive={false}
                />
              ) : (
                activePage && (
                  activePage.background_json?.image_url ||
                  (Array.isArray(activePage.layout_json?.elements) && activePage.layout_json.elements.length > 0) ? (
                    <div className="flex justify-center">
                      <ResponsiveCanvasCard
                        page={{ ...activePage, content_json: activePage.layout_json || {} }}
                        invitation={pseudoInvitation}
                      />
                    </div>
                  ) : (
                    <InvitationPageCanvas
                      invitation={pseudoInvitation}
                      page={activePage}
                      events={sample.events || []}
                      className="min-h-[620px]"
                    />
                  )
                )
              )}
            </div>

            {viewMode === 'pages' && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={activePageIndex === 0}
                  onClick={() => setActivePageIndex((i) => Math.max(0, i - 1))}
                  className="p-2 rounded-full bg-[#FFF9F1] border border-[#C6A15B]/45 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {pages.map((p, idx) => (
                  <button
                    key={p.id || idx}
                    type="button"
                    onClick={() => setActivePageIndex(idx)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                      idx === activePageIndex
                        ? 'bg-[#782B3A] text-[#FFF9F1]'
                        : 'bg-[#FFF9F1] text-[#352A29] border border-[#C6A15B]/40'
                    }`}
                  >
                    {idx + 1}. {p.title}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={activePageIndex >= pages.length - 1}
                  onClick={() => setActivePageIndex((i) => Math.min(pages.length - 1, i + 1))}
                  className="p-2 rounded-full bg-[#FFF9F1] border border-[#C6A15B]/45 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Details Sidebar */}
          <div className="lg:col-span-4 rounded-3xl bg-[#FFFDF9] border border-[#C6A15B]/40 p-7 shadow-card space-y-6 lg:sticky lg:top-24">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold uppercase tracking-widest text-[#9F7C3B]">
                  {template.category?.name}
                </span>
                <Badge variant="success">Free Forever</Badge>
              </div>
              <h1 className="font-serif text-3xl font-bold text-[#352A29]">{template.name}</h1>
              <p className="text-sm text-[#6E5B58] mt-3 leading-relaxed">{template.description}</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFF9F1] border border-[#C6A15B]/30 space-y-2.5 text-xs">
              <p className="font-semibold uppercase tracking-wider text-[#782B3A]">Suite Specifications</p>
              <div className="flex justify-between">
                <span className="text-[#6E5B58]">Included Pages</span>
                <span className="font-medium text-[#352A29]">{pages.length} Customizable Sections</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E5B58]">Heading Font</span>
                <span className="font-medium text-[#352A29]">{template.style_metadata_json?.headingFont}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E5B58]">Body Font</span>
                <span className="font-medium text-[#352A29]">{template.style_metadata_json?.bodyFont}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6E5B58]">Palette</span>
                <div className="flex items-center gap-1.5">
                  {[
                    template.style_metadata_json?.primaryColor,
                    template.style_metadata_json?.secondaryColor,
                    template.style_metadata_json?.backgroundColor,
                  ]
                    .filter(Boolean)
                    .map((hex, i) => (
                      <span
                        key={i}
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                </div>
              </div>
            </div>

            <ul className="space-y-2.5 text-sm text-[#352A29]">
              {[
                'Illustrated couple & event scenes',
                'Supports Bengali & English typography',
                'Live Countdown, RSVP & Wishes wall',
                'High-resolution PDF, PNG & JPG export',
              ].map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#782B3A] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5">
              <Button size="lg" className="w-full" disabled={creating} onClick={handleUseTemplate}>
                <Sparkles className="w-4 h-4" />
                {creating ? 'Opening Studio...' : 'Customize This Template'}
              </Button>
              <Button size="lg" variant="outline" className="w-full" onClick={() => setShowExportDialog(true)}>
                <Download className="w-4 h-4" />
                Download Sample PDF / Images
              </Button>
            </div>
          </div>
        </div>
      </main>

      <Footer />

      <ExportDialog
        isOpen={showExportDialog}
        onClose={() => setShowExportDialog(false)}
        initialInvitation={pseudoInvitation}
        currentPageIndex={activePageIndex}
      />
    </div>
  )
}
