import JSZip from 'jszip'
import { toJpeg, toPng } from 'html-to-image'
import { jsPDF } from 'jspdf'

export const PDF_PAGE_PRESETS = {
  digital: { label: 'Digital Invitation Size (Exact Canvas)', unit: 'px' },
  a4: { label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  a5: { label: 'A5 (148 × 210 mm)', widthMm: 148, heightMm: 210 },
  a6: { label: 'A6 (105 × 148 mm)', widthMm: 105, heightMm: 148 },
  custom: { label: 'Custom Size (mm)', widthMm: 150, heightMm: 220 },
}

export function sanitizeFilename(raw, fallback = 'wedly-wedding-invitation') {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-_]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return cleaned || fallback
}

export function buildDefaultFilename(invitation) {
  const groom = invitation?.groom_name?.trim()
  const bride = invitation?.bride_name?.trim()
  if (groom && bride) {
    return sanitizeFilename(`wedly-${groom}-${bride}-wedding`)
  }
  return sanitizeFilename(invitation?.slug || invitation?.title || 'wedly-wedding-invitation')
}

let isExportRunning = false

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function triggerDataUrlDownload(dataUrl, filename) {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(',')
  const mimeMatch = header.match(/:(.*?);/)
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream'
  const binary = atob(base64)
  const len = binary.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Blob([bytes], { type: mime })
}

export async function waitForExportFonts(invitation, pages = []) {
  const fontSet = new Set([
    'Playfair Display',
    'Cormorant Garamond',
    'Plus Jakarta Sans',
    'Noto Serif Bengali',
    'Hind Siliguri',
    'Noto Sans Bengali',
  ])

  const theme = invitation?.theme_config_json || {}
  if (theme.headingFont) fontSet.add(theme.headingFont)
  if (theme.bodyFont) fontSet.add(theme.bodyFont)
  if (theme.accentFont) fontSet.add(theme.accentFont)

  pages.forEach((p) => {
    ;(p?.content_json?.elements || []).forEach((el) => {
      if (el.fontFamily) fontSet.add(el.fontFamily)
    })
  })

  if (document.fonts) {
    await Promise.allSettled(
      Array.from(fontSet).map((family) => document.fonts.load(`16px "${family}"`))
    )
    await document.fonts.ready
  }
}

export async function waitForContainerImages(container) {
  if (!container) return
  const imgs = Array.from(container.querySelectorAll('img'))
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            if (typeof img.decode === 'function') {
              img.decode().then(resolve).catch(resolve)
            } else {
              resolve()
            }
            return
          }
          const timer = setTimeout(() => resolve(), 12000)
          const done = () => {
            clearTimeout(timer)
            resolve()
          }
          img.addEventListener('load', done, { once: true })
          img.addEventListener('error', done, { once: true })
          if (typeof img.decode === 'function') {
            img.decode().then(done).catch(() => {})
          }
        })
    )
  )
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

async function inlineContainerImagesForExport(container) {
  if (!container) return () => {}
  const imgs = Array.from(container.querySelectorAll('img'))
  const restores = []

  await Promise.all(
    imgs.map(async (img) => {
      const originalSrc = img.getAttribute('src') || ''
      if (!originalSrc || originalSrc.startsWith('data:')) return
      try {
        const res = await fetch(originalSrc, {
          mode: /^https?:/i.test(originalSrc) ? 'cors' : 'same-origin',
          credentials: 'omit',
          cache: 'no-cache',
        })
        if (!res.ok) return
        const blob = await res.blob()
        const dataUrl = await blobToDataUrl(blob)
        if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) {
          restores.push({ img, originalSrc })
          img.setAttribute('src', dataUrl)
          if (typeof img.decode === 'function') {
            await img.decode().catch(() => {})
          }
        }
      } catch {
        // Keep original src if remote host blocks fetch
      }
    })
  )

  return () => {
    restores.forEach(({ img, originalSrc }) => {
      img.setAttribute('src', originalSrc)
    })
  }
}

export async function runInvitationExport({
  invitation,
  selectedPages,
  pageElements,
  stageContainer,
  options,
  onProgress,
}) {
  if (isExportRunning) {
    throw new Error('An export is already in progress. Please wait for it to finish.')
  }

  const validEntries = selectedPages
    .map((page, i) => ({ page, el: pageElements[i], index: i }))
    .filter((entry) => Boolean(entry.el))

  if (validEntries.length === 0) {
    throw new Error('Select at least one page to export.')
  }

  isExportRunning = true
  try {
    const {
      format = 'pdf',
      resolution = 2,
      imageQuality = 0.92,
      pageSize = 'digital',
      orientation = 'portrait',
      customWidthMm = 150,
      customHeightMm = 220,
      includeBackground = true,
      jpgBackgroundColor = '#FFF9F1',
      downloadAsZip = true,
      filename = buildDefaultFilename(invitation),
    } = options

    const safeBaseName = sanitizeFilename(filename)

    onProgress?.({ stage: 'preparing', percent: 8, detail: 'Preparing invitation layout...' })
    await new Promise((r) => setTimeout(r, 80))

    onProgress?.({ stage: 'loading_images', percent: 20, detail: 'Loading invitation images...' })
    await waitForContainerImages(stageContainer)
    const restoreInlinedImages = await inlineContainerImagesForExport(stageContainer)

    try {
      onProgress?.({ stage: 'loading_fonts', percent: 34, detail: 'Loading fonts & Bengali typography...' })
      await waitForExportFonts(invitation, selectedPages)

    const renderedImages = []
    const total = validEntries.length

    for (let i = 0; i < total; i += 1) {
      const { el, page } = validEntries[i]
      const pct = 38 + Math.round(((i + 1) / total) * 42)
      onProgress?.({
        stage: 'rendering',
        percent: pct,
        detail: `Rendering page ${i + 1} of ${total} (${page.title || `Page ${i + 1}`})...`,
      })

      const commonOpts = {
        pixelRatio: Number(resolution) || 2,
        cacheBust: true,
        backgroundColor:
          format === 'jpg'
            ? jpgBackgroundColor
            : includeBackground
            ? undefined
            : null,
      }

      const dataUrl =
        format === 'jpg'
          ? await toJpeg(el, { ...commonOpts, quality: Number(imageQuality) || 0.92 })
          : await toPng(el, { ...commonOpts, quality: 1 })

      const rect = el.getBoundingClientRect()
      renderedImages.push({
        dataUrl,
        widthPx: Math.max(rect.width, page?.style_json?.width || 420),
        heightPx: Math.max(rect.height, page?.style_json?.height || 620),
        pageNumber: String(i + 1).padStart(2, '0'),
      })
    }

    onProgress?.({
      stage: 'generating',
      percent: 88,
      detail: format === 'pdf' ? 'Generating multi-page PDF...' : 'Packaging high-resolution image(s)...',
    })

    if (format === 'pdf') {
      const isDigital = pageSize === 'digital'
      const first = renderedImages[0]

      const resolvePdfDimensions = (img) => {
        if (isDigital) {
          const w = orientation === 'landscape' ? Math.max(img.widthPx, img.heightPx) : Math.min(img.widthPx, img.heightPx)
          const h = orientation === 'landscape' ? Math.min(img.widthPx, img.heightPx) : Math.max(img.widthPx, img.heightPx)
          return { unit: 'px', w, h }
        }
        const preset =
          pageSize === 'custom'
            ? { widthMm: Math.max(40, Number(customWidthMm) || 150), heightMm: Math.max(40, Number(customHeightMm) || 220) }
            : PDF_PAGE_PRESETS[pageSize] || PDF_PAGE_PRESETS.a4
        const w = orientation === 'landscape' ? Math.max(preset.widthMm, preset.heightMm) : Math.min(preset.widthMm, preset.heightMm)
        const h = orientation === 'landscape' ? Math.min(preset.widthMm, preset.heightMm) : Math.max(preset.widthMm, preset.heightMm)
        return { unit: 'mm', w, h }
      }

      const firstDims = resolvePdfDimensions(first)
      const pdf = new jsPDF({
        orientation: firstDims.w > firstDims.h ? 'landscape' : 'portrait',
        unit: firstDims.unit,
        format: [firstDims.w, firstDims.h],
        compress: true,
      })

      for (let i = 0; i < renderedImages.length; i += 1) {
        const img = renderedImages[i]
        const dims = resolvePdfDimensions(img)
        if (i > 0) {
          pdf.addPage([dims.w, dims.h], dims.w > dims.h ? 'landscape' : 'portrait')
        }

        if (!isDigital && includeBackground) {
          const bgHex = invitation?.theme_config_json?.backgroundColor || '#FFF9F1'
          pdf.setFillColor(bgHex)
          pdf.rect(0, 0, dims.w, dims.h, 'F')
        }

        const scale = Math.min(dims.w / img.widthPx, dims.h / img.heightPx)
        const drawW = img.widthPx * scale
        const drawH = img.heightPx * scale
        const offsetX = (dims.w - drawW) / 2
        const offsetY = (dims.h - drawH) / 2

        pdf.addImage(img.dataUrl, 'PNG', offsetX, offsetY, drawW, drawH, undefined, 'FAST')
      }

      pdf.save(`${safeBaseName}.pdf`)
    } else if (renderedImages.length === 1 || !downloadAsZip) {
      for (const img of renderedImages) {
        const ext = format === 'jpg' ? 'jpg' : 'png'
        triggerDataUrlDownload(img.dataUrl, `${safeBaseName}-page-${img.pageNumber}.${ext}`)
        if (renderedImages.length > 1) {
          await new Promise((r) => setTimeout(r, 150))
        }
      }
    } else {
      const zip = new JSZip()
      const ext = format === 'jpg' ? 'jpg' : 'png'
      renderedImages.forEach((img) => {
        zip.file(`${safeBaseName}-page-${img.pageNumber}.${ext}`, dataUrlToBlob(img.dataUrl))
      })
      const zipBlob = await zip.generateAsync({ type: 'blob' })
      triggerBlobDownload(zipBlob, `${safeBaseName}-pages.zip`)
    }

    onProgress?.({ stage: 'done', percent: 100, detail: 'Download ready!' })
    return true
    } finally {
      restoreInlinedImages()
    }
  } finally {
    isExportRunning = false
  }
}

// Backward-compatible quick helpers
export async function exportPageAsPng(element, filename = 'wedly-invitation-page.png') {
  if (!element) throw new Error('Export target not ready.')
  const dataUrl = await toPng(element, { quality: 1, pixelRatio: 2, cacheBust: true })
  triggerDataUrlDownload(dataUrl, filename)
}

export async function exportPageAsJpg(element, filename = 'wedly-invitation-page.jpg') {
  if (!element) throw new Error('Export target not ready.')
  const dataUrl = await toJpeg(element, { quality: 0.95, pixelRatio: 2, backgroundColor: '#FFF9F1', cacheBust: true })
  triggerDataUrlDownload(dataUrl, filename)
}

export async function exportAllPagesAsPdf(pageElements, filename = 'wedly-invitation.pdf') {
  const validElements = pageElements.filter(Boolean)
  if (validElements.length === 0) throw new Error('No pages available to export.')
  const firstRect = validElements[0].getBoundingClientRect()
  const pageWidth = Math.max(firstRect.width, 420)
  const pageHeight = Math.max(firstRect.height, 620)
  const pdf = new jsPDF({
    orientation: pageWidth > pageHeight ? 'landscape' : 'portrait',
    unit: 'px',
    format: [pageWidth, pageHeight],
    compress: true,
  })
  for (let i = 0; i < validElements.length; i += 1) {
    const el = validElements[i]
    const rect = el.getBoundingClientRect()
    const w = Math.max(rect.width, pageWidth)
    const h = Math.max(rect.height, pageHeight)
    const dataUrl = await toPng(el, { quality: 1, pixelRatio: 2, cacheBust: true })
    if (i > 0) pdf.addPage([w, h], w > h ? 'landscape' : 'portrait')
    pdf.addImage(dataUrl, 'PNG', 0, 0, w, h, undefined, 'FAST')
  }
  pdf.save(filename)
}
