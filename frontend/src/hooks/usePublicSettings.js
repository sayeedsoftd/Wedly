import { useEffect, useState } from 'react'
import api from '../services/api'

const DEFAULT_SETTINGS = {
  brand: {
    name: 'WEDLY',
    tagline: 'Create Your Beautiful Wedding Story',
    logo_url: '',
    favicon_url: '',
    support_email: 'concierge@wedly.app',
    footer_text:
      'Bespoke illustrated digital wedding invitations designed with South Asian & Bengali heritage warmth and modern ease.',
  },
  seo: {
    default_title: 'WEDLY — Your Love Story, Beautifully Invited',
    default_description:
      'Create, customize, share, and download beautiful digital wedding invitations for free on WEDLY.',
  },
  social: {
    instagram: 'https://instagram.com',
    pinterest: 'https://pinterest.com',
    twitter: 'https://x.com',
  },
  content: {},
  testimonials: [],
  faqs: [],
}

let cachedSettings = null

export function usePublicSettings() {
  const [settings, setSettings] = useState(cachedSettings || DEFAULT_SETTINGS)

  useEffect(() => {
    let active = true
    api
      .get('/public/settings')
      .then((res) => {
        const data = res.data?.data
        if (data && active) {
          const merged = {
            brand: { ...DEFAULT_SETTINGS.brand, ...(data.brand || {}) },
            seo: { ...DEFAULT_SETTINGS.seo, ...(data.seo || {}) },
            social: { ...DEFAULT_SETTINGS.social, ...(data.social || {}) },
            content: data.content || {},
            testimonials: data.testimonials || [],
            faqs: data.faqs || [],
          }
          cachedSettings = merged
          setSettings(merged)

          if (merged.brand.favicon_url && typeof document !== 'undefined') {
            let link = document.head.querySelector('link[rel="icon"]')
            if (!link) {
              link = document.createElement('link')
              link.setAttribute('rel', 'icon')
              document.head.appendChild(link)
            }
            link.setAttribute('href', merged.brand.favicon_url)
          }
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return settings
}
