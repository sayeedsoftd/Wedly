import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, Heart, Search, Sparkles, Wand2 } from 'lucide-react'
import api, { getErrorMessage, resolveMediaUrl } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useDebounce } from '../hooks/useDebounce'
import { useDocumentMeta } from '../hooks/useDocumentMeta'
import { Navbar } from '../components/layout/Navbar'
import { Footer } from '../components/layout/Footer'
import { Badge, Button, EmptyState, ErrorState, SkeletonCard } from '../components/common/UI'
import { InvitationPageCanvas } from '../components/invitation/InvitationPageCanvas'

export function TemplatesPage() {
  useDocumentMeta({
    title: 'Wedding Invitation Templates Gallery | WEDLY',
    description: 'Explore free illustrated Bengali, Indian, Islamic, Hindu, Royal, Minimal, and Modern digital wedding invitation suites.',
    url: typeof window !== 'undefined' ? `${window.location.origin}/templates` : undefined,
    canonicalUrl: typeof window !== 'undefined' ? `${window.location.origin}/templates` : undefined,
    robots: 'index, follow',
  })
  const [searchParams, setSearchParams] = useSearchParams()
  const [templates, setTemplates] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [creatingId, setCreatingId] = useState(null)

  const [search, setSearch] = useState(searchParams.get('search') || '')
  const debouncedSearch = useDebounce(search, 250)
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all')
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured')

  const { isAuthenticated } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    api.get('/templates/categories').then((res) => {
      setCategories(res.data?.data || [])
    }).catch(() => {})
  }, [])

  const fetchTemplates = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get('/templates', {
        params: {
          search: debouncedSearch.trim() || undefined,
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
          sort,
          page_size: 48,
        },
      })
      setTemplates(res.data?.data || [])
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load invitation templates.'))
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, selectedCategory, sort])

  useEffect(() => {
    fetchTemplates()
  }, [fetchTemplates])

  const updateFilterParam = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (!value || value === 'all') next.delete(key)
    else next.set(key, value)
    setSearchParams(next, { replace: true })
  }

  const handleToggleFavorite = async (tpl) => {
    if (!isAuthenticated) {
      toast.info('Please sign in to save favorite templates.')
      navigate('/login')
      return
    }
    try {
      if (tpl.is_favorited) {
        await api.delete(`/users/favorites/${tpl.id}`)
        toast.info('Removed from saved templates.')
      } else {
        await api.post(`/users/favorites/${tpl.id}`)
        toast.success('Saved to your favorites!')
      }
      setTemplates((prev) =>
        prev.map((item) => (item.id === tpl.id ? { ...item, is_favorited: !tpl.is_favorited } : item))
      )
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleCustomizeTemplate = async (tpl) => {
    if (!isAuthenticated) {
      toast.info('Create a free account or sign in to customize this template.')
      navigate(`/login?next=/templates/${tpl.slug}`)
      return
    }
    setCreatingId(tpl.id)
    try {
      const res = await api.post('/invitations', { template_id: tpl.id })
      toast.success('Invitation studio ready!')
      navigate(`/editor/${res.data.data.id}`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setCreatingId(null)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F1] text-[#352A29]">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9F7C3B] mb-2">
            Illustrated Invitation Gallery
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#352A29] mb-3">
            Choose Your Wedding Suite
          </h1>
          <p className="text-sm sm:text-base text-[#6E5B58]">
            Each suite pairs original illustrated couple artwork with bespoke serif &amp; Bengali typography.
          </p>
        </div>

        {/* Search & Controls */}
        <div className="rounded-3xl bg-[#FFFDF9] border border-[#C6A15B]/35 p-5 shadow-card mb-8 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8 relative">
              <Search className="w-4 h-4 text-[#6E5B58] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  updateFilterParam('search', e.target.value)
                }}
                placeholder="Search suites by name, tradition, or style..."
                className="w-full pl-11 pr-4 py-2.5 rounded-full border border-[#C6A15B]/45 bg-[#FFF9F1] text-sm focus:outline-none focus:border-[#782B3A]"
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value)
                  updateFilterParam('sort', e.target.value)
                }}
                className="w-full px-4 py-2.5 rounded-full border border-[#C6A15B]/45 bg-[#FFF9F1] text-sm focus:outline-none focus:border-[#782B3A]"
              >
                <option value="featured">Sort: Featured</option>
                <option value="popular">Sort: Most Popular</option>
                <option value="newest">Sort: Newest</option>
                <option value="name">Sort: Name (A–Z)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all')
                updateFilterParam('category', 'all')
              }}
              className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                selectedCategory === 'all'
                  ? 'bg-[#782B3A] text-[#FFF9F1]'
                  : 'bg-[#F3E5C9]/55 text-[#352A29] hover:bg-[#F3E5C9]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.slug)
                  updateFilterParam('category', cat.slug)
                }}
                className={`shrink-0 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  selectedCategory === cat.slug
                    ? 'bg-[#782B3A] text-[#FFF9F1]'
                    : 'bg-[#F3E5C9]/55 text-[#352A29] hover:bg-[#F3E5C9]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3, 4, 5, 6].map((n) => <SkeletonCard key={n} />)}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={fetchTemplates} />
        ) : templates.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No matching templates found"
            description="Try adjusting your category filter or search terms to discover other wedding suites."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('')
                  setSelectedCategory('all')
                  setSearchParams({})
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="group rounded-3xl bg-[#FFFDF9] border border-[#C6A15B]/35 overflow-hidden shadow-card hover:shadow-editorial hover:-translate-y-1 transition-all duration-300 flex flex-col"
              >
                <div className="relative p-4 bg-[#F3E5C9]/40">
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(tpl)}
                    aria-label="Favorite template"
                    className="absolute top-6 right-6 z-20 w-9 h-9 rounded-full bg-[#FFF9F1] border border-[#C6A15B]/45 shadow-sm flex items-center justify-center text-[#782B3A] hover:scale-110 transition-transform"
                  >
                    <Heart className={`w-4 h-4 ${tpl.is_favorited ? 'fill-[#782B3A]' : ''}`} />
                  </button>
                  <Link to={`/templates/${tpl.slug}`}>
                    {tpl.thumbnail_url ? (
                      <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#FFFDF9] border border-[#C6A15B]/35">
                        <img
                          src={resolveMediaUrl(tpl.thumbnail_url)}
                          alt={tpl.name}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          loading="lazy"
                        />
                      </div>
                    ) : (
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
                    )}
                  </Link>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] uppercase tracking-wider font-semibold text-[#9F7C3B]">
                        {tpl.category?.name}
                      </span>
                      <Badge variant="success">Free</Badge>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#352A29]">{tpl.name}</h3>
                    <p className="text-xs text-[#6E5B58] mt-1 line-clamp-2">{tpl.description}</p>
                  </div>

                  <div className="flex items-center gap-2.5 pt-2 border-t border-[#C6A15B]/20">
                    <Link to={`/templates/${tpl.slug}`} className="flex-1">
                      <Button variant="outline" size="sm" className="w-full">
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </Button>
                    </Link>
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={creatingId === tpl.id}
                      onClick={() => handleCustomizeTemplate(tpl)}
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      {creatingId === tpl.id ? 'Opening...' : 'Customize'}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
