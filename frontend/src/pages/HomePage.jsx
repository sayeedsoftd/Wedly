import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  CalendarCheck,
  Check,
  ChevronDown,
  Download,
  Heart,
  Image as ImageIcon,
  Layers,
  Palette,
  Share2,
  Sparkles,
  Star,
} from 'lucide-react'
import api from '../services/api'
import { Navbar } from '../components/layout/Navbar'
import { Footer } from '../components/layout/Footer'
import { usePublicSettings } from '../hooks/usePublicSettings'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { Badge, Button, SkeletonCard } from '../components/common/UI'
import { InvitationPageCanvas } from '../components/invitation/InvitationPageCanvas'
import { FloralCorner, FloralDivider } from '../components/invitation/WeddingIllustrations'

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Select an Illustrated Suite',
    description: 'Choose from curated Bengali, South Asian, Royal, Floral, and Modern wedding suites.',
    icon: Layers,
  },
  {
    step: '02',
    title: 'Customize Text & Artwork',
    description: 'Personalize couple details in English or Bengali, add ceremony schedules, photos, and floral motifs.',
    icon: Palette,
  },
  {
    step: '03',
    title: 'Share & Collect RSVPs',
    description: 'Publish your mobile-first invitation link, share on WhatsApp, and export keepsake PDFs.',
    icon: Share2,
  },
]

const WHY_WEDLY = [
  {
    title: 'Illustrated Storytelling',
    description: 'Original traditional Bengali and South Asian couple artwork replaces cold corporate templates.',
  },
  {
    title: 'Bengali & English Typography',
    description: 'Native support for Noto Serif Bengali and Hind Siliguri alongside classic editorial serifs.',
  },
  {
    title: 'Physical Card Feel on Mobile',
    description: 'Thoughtful vertical pacing, warm ivory paper texture, and delicate floral dividers on every phone.',
  },
]

const FEATURES = [
  {
    title: '9-Section Scrollable Invitation',
    description: 'Cover, Family Invitation, Story, Events, Gallery, Live Countdown, RSVP, Wishes, and Footer.',
    icon: Layers,
  },
  {
    title: 'Real-Time RSVP & Wishes',
    description: 'Guests joyfully accept or decline in one tap while leaving moderated blessings.',
    icon: CalendarCheck,
  },
  {
    title: 'Multi-Ceremony Schedules',
    description: 'Haldi, Mehendi, Sangeet, Subho Bibaho, Nikah & Reception with Maps and Calendar buttons.',
    icon: Sparkles,
  },
  {
    title: 'Couple Photo Gallery',
    description: 'Responsive two-column mobile gallery with full-screen lightbox and Cloudinary storage.',
    icon: ImageIcon,
  },
  {
    title: 'PDF, PNG & JPG Exports',
    description: 'Download crisp, watermark-free keepsakes preserving every font and floral border.',
    icon: Download,
  },
  {
    title: 'One-Tap WhatsApp Sharing',
    description: 'Send your bespoke /invite/couple-name link across family groups instantaneously.',
    icon: Share2,
  },
]

const TESTIMONIALS = [
  {
    quote:
      'Seeing the illustrated Subho Drishti couple on warm ivory paper brought tears to my mother’s eyes. Every relative asked who designed our card.',
    couple: 'Aarav & Raima',
    location: 'Kolkata & London',
  },
  {
    quote:
      'The Bengali font rendering and separate illustrated cards for Gaye Holud, Bibaho, and Reception felt truly crafted for our family.',
    couple: 'Subhojit & Tithi',
    location: 'Dhaka, Bangladesh',
  },
  {
    quote:
      'Guests loved the mobile countdown and instant Google Maps pins. Tracking 220 RSVPs was effortless.',
    couple: 'Zayn & Amina',
    location: 'London, UK',
  },
]

const FAQS = [
  {
    q: 'Can I write my wedding invitation in Bengali script?',
    a: 'Yes! WEDLY includes Noto Serif Bengali and Hind Siliguri fonts so Bengali text renders beautifully across mobile and desktop.',
  },
  {
    q: 'Do guests need an account to RSVP or send wishes?',
    a: 'No account is needed. Guests open your /invite/slug link, enjoy the animated opening card, and submit their RSVP or blessing immediately.',
  },
  {
    q: 'Can I add multiple ceremonies like Haldi, Mehendi, and Reception?',
    a: 'Yes. Each event gets its own illustrated stationery card with date, timings, venue, Google Maps directions, and Add to Calendar.',
  },
  {
    q: 'Can I download the invitation as a PDF or image?',
    a: 'Yes! Both the Studio Editor and public invitation support high-resolution PDF export as well as individual PNG and JPG page downloads.',
  },
]

export function HomePage() {
  const [featuredTemplates, setFeaturedTemplates] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [openFaq, setOpenFaq] = useState(0)
  const { brand, content, testimonials: dynamicTestimonials, faqs: dynamicFaqs } = usePublicSettings()
  const prefersReducedMotion = useReducedMotion()

  useDocumentMeta({
    title: `${brand?.name || 'WEDLY'} — Your Love Story, Beautifully Invited`,
    description: 'Design, customize, share, and download beautiful digital wedding invitations 100% free on WEDLY.',
    url: typeof window !== 'undefined' ? `${window.location.origin}/` : undefined,
    canonicalUrl: typeof window !== 'undefined' ? `${window.location.origin}/` : undefined,
    robots: 'index, follow',
  })

  const heroContent = content?.hero || {}
  const howContent = content?.how_it_works || {}
  const featuresContent = content?.features || {}
  const activeTestimonials = dynamicTestimonials?.length > 0
    ? dynamicTestimonials.map((t) => ({ couple: t.couple_name, location: t.location, quote: t.quote }))
    : TESTIMONIALS
  const activeFaqs = dynamicFaqs?.length > 0
    ? dynamicFaqs.map((f) => ({ q: f.question, a: f.answer }))
    : FAQS
  const activeSteps = Array.isArray(howContent.content_json?.steps) && howContent.content_json.steps.length > 0
    ? howContent.content_json.steps.map((s, idx) => ({ ...s, icon: HOW_IT_WORKS[idx % HOW_IT_WORKS.length].icon }))
    : HOW_IT_WORKS

  useEffect(() => {
    let active = true
    async function loadHomeData() {
      try {
        const [tplRes, catRes] = await Promise.all([
          api.get('/templates', { params: { featured: true, page_size: 6 } }),
          api.get('/templates/categories'),
        ])
        if (!active) return
        setFeaturedTemplates(tplRes.data?.data || [])
        setCategories(catRes.data?.data || [])
      } catch {
        // Handled cleanly via empty fallbacks
      } finally {
        if (active) setLoading(false)
      }
    }
    loadHomeData()
    return () => {
      active = false
    }
  }, [])

  const bengaliOrFirst =
    featuredTemplates.find((t) => t.slug === 'shonar-bangla-alpana') || featuredTemplates[0]

  const heroInvitationPreview = bengaliOrFirst
    ? {
        groom_name: bengaliOrFirst.preview_config_json?.groom_name || 'Aarav Chatterjee',
        bride_name: bengaliOrFirst.preview_config_json?.bride_name || 'Raima Sen',
        wedding_title: bengaliOrFirst.preview_config_json?.wedding_title || 'Subho Bibaho',
        wedding_date: bengaliOrFirst.preview_config_json?.wedding_date || '2027-11-24',
        theme_config_json: {
          ...bengaliOrFirst.style_metadata_json,
          backgroundColor: '#FFF9F1',
          primaryColor: '#782B3A',
          secondaryColor: '#C6A15B',
        },
        design_json: { showIllustrations: true, coverIllustration: 'bengali-wedding' },
      }
    : {
        groom_name: 'Aarav Chatterjee',
        bride_name: 'Raima Sen',
        wedding_title: 'Subho Bibaho',
        wedding_date: '2027-11-24',
        theme_config_json: {
          primaryColor: '#782B3A',
          secondaryColor: '#C6A15B',
          backgroundColor: '#FFF9F1',
          textColor: '#352A29',
          mutedColor: '#6E5B58',
          headingFont: 'Playfair Display',
          bodyFont: 'Plus Jakarta Sans',
          accentFont: 'Great Vibes',
          motif: 'alpana-lotus',
          borderStyle: 'double-ornate',
        },
        design_json: { showIllustrations: true, coverIllustration: 'bengali-wedding' },
      }

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F1] text-[#352A29]">
      <Navbar />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden paper-surface pt-12 pb-20 lg:pt-20 lg:pb-24 border-b border-[#C6A15B]/25">
        <FloralCorner className="pointer-events-none hidden lg:block absolute top-6 left-6 w-28 h-28 opacity-55" />
        <FloralCorner className="pointer-events-none hidden lg:block absolute bottom-6 right-6 w-28 h-28 -scale-x-100 -scale-y-100 opacity-55" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-7 space-y-6"
          >
            <Badge variant="premium" className="px-3.5 py-1 text-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#782B3A]" />
              {heroContent.subtitle || brand.tagline || 'Illustrated Digital Wedding Stationery'}
            </Badge>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold text-[#352A29] leading-[1.12] tracking-tight">
              {heroContent.title || (
                <>
                  Your Love Story,{' '}
                  <span className="italic text-[#782B3A]">Beautifully Invited.</span>
                </>
              )}
            </h1>

            <p className="text-base sm:text-lg text-[#6E5B58] max-w-xl leading-relaxed">
              {heroContent.body ||
                'Craft illustrated traditional & modern digital wedding invitations that feel like opening fine heirloom stationery on every phone. Share schedules, collect RSVPs, and preserve memories forever.'}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/register">
                <Button size="lg">
                  {heroContent.content_json?.primary_cta || 'Create Your Invitation'} <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/templates">
                <Button variant="outline" size="lg">
                  {heroContent.content_json?.secondary_cta || 'Explore Templates'}
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-3 text-xs sm:text-sm text-[#6E5B58]">
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[#782B3A]" /> Original Wedding Illustrations
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[#782B3A]" /> English &amp; Bengali Fonts
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[#782B3A]" /> Live RSVP &amp; Countdown
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-5 flex justify-center"
          >
            <div className="relative w-full max-w-[390px]">
              <div className="rounded-[28px] p-3 bg-[#FFFDF9] border border-[#C6A15B]/55 shadow-editorial">
                <InvitationPageCanvas
                  invitation={heroInvitationPreview}
                  page={{
                    page_type: 'cover',
                    content_json: {
                      subtitle: 'Subho Bibaho · Wedding Invitation',
                    },
                  }}
                  className="min-h-[470px]"
                />
              </div>
              <div className="hidden sm:flex absolute -bottom-4 -left-6 bg-[#FFFDF9] rounded-2xl px-4 py-3 shadow-card border border-[#C6A15B]/45 items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#F4DFDF] text-[#782B3A] flex items-center justify-center">
                  <Heart className="w-4 h-4 fill-[#782B3A]" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#352A29]">Illustrated Heirloom Cards</p>
                  <p className="text-[11px] text-[#6E5B58]">Mobile-first &amp; print-ready</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* FEATURED WEDDING TEMPLATES */}
      <section className="py-18 py-16 bg-[#FFFCF7] border-b border-[#C6A15B]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9F7C3B] mb-2">
                Curated Collection
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#352A29]">
                Featured Wedding Templates
              </h2>
            </div>
            <Link to="/templates" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#782B3A] hover:underline">
              Explore all suites <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
              {[1, 2, 3].map((i) => <SkeletonCard key={i} />)}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
              {featuredTemplates.slice(0, 6).map((tpl) => (
                <Link
                  key={tpl.id}
                  to={`/templates/${tpl.slug}`}
                  className="group rounded-3xl bg-[#FFF9F1] border border-[#C6A15B]/35 overflow-hidden shadow-card hover:shadow-editorial transition-all duration-300 hover:-translate-y-1 flex flex-col"
                >
                  <div className="p-4 bg-[#F3E5C9]/45">
                    <InvitationPageCanvas
                      compact
                      invitation={{
                        groom_name: tpl.preview_config_json?.groom_name,
                        bride_name: tpl.preview_config_json?.bride_name,
                        wedding_title: tpl.preview_config_json?.wedding_title,
                        wedding_date: tpl.preview_config_json?.wedding_date,
                        theme_config_json: tpl.style_metadata_json,
                        design_json: { showIllustrations: true },
                      }}
                      page={{ page_type: 'cover', content_json: {} }}
                      className="aspect-[3/4]"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-2 bg-[#FFFDF9]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] uppercase tracking-wider font-semibold text-[#9F7C3B]">
                        {tpl.category?.name || 'Wedding Suite'}
                      </span>
                      <Badge variant="success">Free</Badge>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#352A29] group-hover:text-[#782B3A] transition-colors">
                      {tpl.name}
                    </h3>
                    <p className="text-xs text-[#6E5B58] line-clamp-2">{tpl.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-18 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9F7C3B] mb-2">
              {howContent.subtitle || 'Simple & Joyful'}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#352A29]">
              {howContent.title || 'How WEDLY Works'}
            </h2>
            <div className="flex justify-center mt-3">
              <FloralDivider className="w-48 h-6" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {activeSteps.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.step}
                  className="rounded-3xl bg-[#FFFDF9] border border-[#C6A15B]/35 p-8 shadow-card relative overflow-hidden"
                >
                  <span className="font-serif text-5xl font-bold text-[#F3E5C9] absolute top-4 right-6 select-none">
                    {item.step}
                  </span>
                  <div className="w-11 h-11 rounded-2xl bg-[#F4DFDF] text-[#782B3A] flex items-center justify-center mb-5">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-[#352A29] mb-2">{item.title}</h3>
                  <p className="text-sm text-[#6E5B58] leading-relaxed">{item.description}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* WEDDING INVITATION CATEGORIES */}
      <section className="py-16 bg-[#F3E5C9]/35 border-y border-[#C6A15B]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9F7C3B] mb-2">
              Every Tradition Honored
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#352A29]">
              Wedding Invitation Categories
            </h2>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/templates?category=${cat.slug}`}
                className="px-5 py-2.5 rounded-full bg-[#FFF9F1] border border-[#C6A15B]/45 text-sm font-medium text-[#352A29] hover:border-[#782B3A] hover:text-[#782B3A] transition-colors"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE WEDLY */}
      <section className="py-16 bg-[#FFFCF7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9F7C3B] mb-2">
              Artisanal Craft
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#352A29]">
              Why Choose WEDLY
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {WHY_WEDLY.map((item) => (
              <div key={item.title} className="rounded-3xl bg-[#FFF9F1] border border-[#C6A15B]/35 p-7">
                <h3 className="font-serif text-xl font-semibold text-[#5C1F30] mb-2">{item.title}</h3>
                <p className="text-sm text-[#6E5B58] leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* STUDIO FEATURES */}
      <section id="features" className="py-16 border-t border-[#C6A15B]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9F7C3B] mb-2">
              {featuresContent.subtitle || 'Studio Capabilities'}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#352A29]">
              {featuresContent.title || 'Everything You Need to Celebrate'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feat) => {
              const Icon = feat.icon
              return (
                <div
                  key={feat.title}
                  className="rounded-3xl bg-[#FFFDF9] border border-[#C6A15B]/35 p-7 shadow-card hover:border-[#782B3A]/45 transition-colors"
                >
                  <div className="w-10 h-10 rounded-2xl bg-[#F3E5C9]/70 text-[#782B3A] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-[#352A29] mb-2">{feat.title}</h3>
                  <p className="text-sm text-[#6E5B58] leading-relaxed">{feat.description}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* 100% FREE BANNER */}
      <section className="py-16 bg-[#FFFCF7] border-y border-[#C6A15B]/20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
          <Badge variant="default" className="px-4 py-1 text-xs">100% Free Wedding Invitation Platform</Badge>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#352A29]">
            Every Suite, Every Feature, Completely Free
          </h2>
          <p className="text-sm sm:text-base text-[#6E5B58] max-w-2xl mx-auto leading-relaxed">
            Every couple receives equal, unlimited access to all illustrated templates, multi-page design tools, live RSVPs, and high-resolution PDF, PNG, and JPG exports without watermarks.
          </p>
          <div className="pt-2">
            <Link to="/register">
              <Button size="lg">Start Creating For Free <ArrowRight className="w-4 h-4" /></Button>
            </Link>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-16 bg-[#5C1F30] text-[#FFF9F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C6A15B] mb-2">
              Loved by Couples
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold">Celebrated Across Traditions</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {activeTestimonials.map((t) => (
              <div key={t.couple} className="rounded-3xl bg-[#782B3A]/60 border border-[#C6A15B]/30 p-7 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex gap-1 text-[#C6A15B]">
                    {[1, 2, 3, 4, 5].map((n) => <Star key={n} className="w-4 h-4 fill-[#C6A15B]" />)}
                  </div>
                  <p className="text-sm text-[#FFF9F1] leading-relaxed italic">“{t.quote}”</p>
                </div>
                <div>
                  <p className="font-serif font-semibold text-[#FFF9F1]">{t.couple}</p>
                  <p className="text-xs text-[#F3E5C9]">{t.location}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 bg-[#FFF9F1]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9F7C3B] mb-2">
              Questions &amp; Answers
            </p>
            <h2 className="font-serif text-3xl font-bold text-[#352A29]">Frequently Asked Questions</h2>
          </div>

          <div className="space-y-3">
            {activeFaqs.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div
                  key={item.q}
                  className="rounded-2xl bg-[#FFFDF9] border border-[#C6A15B]/35 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-medium text-[#352A29]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-[#6E5B58] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
