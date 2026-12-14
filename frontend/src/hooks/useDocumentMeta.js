import { useEffect } from 'react'

function upsertMetaTag(attrName, attrValue, content) {
  if (typeof document === 'undefined' || !content) return null
  let tag = document.head.querySelector(`meta[${attrName}="${attrValue}"]`)
  const existed = Boolean(tag)
  const previousContent = tag?.getAttribute('content') ?? null
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attrName, attrValue)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
  return () => {
    if (existed && previousContent !== null) {
      tag.setAttribute('content', previousContent)
    } else if (!existed) {
      tag.remove()
    }
  }
}

function upsertCanonical(href) {
  if (typeof document === 'undefined' || !href) return null
  let link = document.head.querySelector('link[rel="canonical"]')
  const existed = Boolean(link)
  const prevHref = link?.getAttribute('href') ?? null
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', href)
  return () => {
    if (existed && prevHref !== null) {
      link.setAttribute('href', prevHref)
    } else if (!existed) {
      link.remove()
    }
  }
}

export function useDocumentMeta({
  title,
  description,
  image,
  url,
  canonicalUrl,
  robots = 'index, follow',
}) {
  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const prevTitle = document.title
    if (title) document.title = title

    const cleanups = [
      upsertMetaTag('name', 'description', description),
      upsertMetaTag('name', 'robots', robots),
      upsertMetaTag('property', 'og:type', 'website'),
      upsertMetaTag('property', 'og:site_name', 'WEDLY'),
      upsertMetaTag('property', 'og:title', title),
      upsertMetaTag('property', 'og:description', description),
      upsertMetaTag('property', 'og:image', image),
      upsertMetaTag('property', 'og:url', url),
      upsertMetaTag('name', 'twitter:card', 'summary_large_image'),
      upsertMetaTag('name', 'twitter:title', title),
      upsertMetaTag('name', 'twitter:description', description),
      upsertMetaTag('name', 'twitter:image', image),
      upsertCanonical(canonicalUrl || url),
    ].filter(Boolean)

    return () => {
      document.title = prevTitle
      cleanups.forEach((fn) => fn())
    }
  }, [title, description, image, url, canonicalUrl, robots])
}
