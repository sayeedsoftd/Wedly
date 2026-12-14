import { Mail, Sparkles } from 'lucide-react'
import { Navbar } from '../components/layout/Navbar'
import { Footer } from '../components/layout/Footer'
import { usePublicSettings } from '../hooks/usePublicSettings'

export function CmsInfoPage({ sectionKey }) {
  const { content, brand } = usePublicSettings()
  const section = content?.[sectionKey] || {}

  const fallbackMap = {
    about: {
      title: 'About WEDLY',
      subtitle: 'Handcrafted Cultural Stationery for Modern Couples',
      body: 'WEDLY provides 100% free illustrated digital wedding invitations honoring Bengali, South Asian, and global wedding traditions.',
    },
    contact: {
      title: 'Contact WEDLY',
      subtitle: 'We Would Love to Hear From You',
      body: 'Questions about invitations, Bengali fonts, or RSVPs? Reach out to our team by email.',
    },
    terms: {
      title: 'Terms and Conditions',
      subtitle: 'Fair & Free Platform Guidelines',
      body: 'WEDLY is free to use. Couples retain full ownership of their photos and invitation text and agree not to publish spam or unlawful material.',
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'Couple & Guest Privacy',
      body: 'WEDLY collects only necessary account, invitation, RSVP, and aggregated anonymous visit data. Guest contact information is accessible only to the invitation owner.',
    },
  }

  const fb = fallbackMap[sectionKey] || fallbackMap.about

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F1] text-[#352A29]">
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-16 space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F3E5C9]/60 border border-[#C6A15B]/45 text-xs font-semibold text-[#5C1F30]">
          <Sparkles className="w-3.5 h-3.5 text-[#782B3A]" />
          {section.subtitle || fb.subtitle}
        </div>
        <h1 className="font-serif text-4xl font-bold text-[#352A29]">{section.title || fb.title}</h1>
        <div className="rounded-3xl bg-[#FFFDF9] border border-[#C6A15B]/35 p-8 shadow-card space-y-4 leading-relaxed text-[#4A383E] text-sm sm:text-base whitespace-pre-line">
          {section.body || fb.body}
          {sectionKey === 'contact' && brand?.support_email && (
            <div className="pt-4 border-t border-[#C6A15B]/25">
              <a
                href={`mailto:${brand.support_email}`}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#782B3A] hover:underline"
              >
                <Mail className="w-4 h-4" /> {brand.support_email}
              </a>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
