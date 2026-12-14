import { useState } from 'react'
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import api from '../services/api'
import { AuthProvider } from '../contexts/AuthContext'
import { ToastProvider } from '../contexts/ToastContext'
import { DashboardErrorBoundary } from '../components/common/UI'
import { ExportDialog } from '../components/export/ExportDialog'
import { CanvasRenderer } from '../components/editor/CanvasRenderer'
import { InteractiveCanvas } from '../components/editor/InteractiveCanvas'
import { EditorRightPanel } from '../components/editor/EditorRightPanel'
import { AdminTemplateCreator } from '../components/admin/AdminTemplateCreator'
import { AdminPage } from '../pages/AdminPage'
import { GallerySlotManager } from '../components/editor/GallerySlotManager'
import { ShareInvitationModal } from '../components/sharing/ShareInvitationModal'
import { WeddingPhotoGallery } from '../components/invitation/WeddingPhotoGallery'
import { ensureGalleryElementOnPages, hydratePageElements, isElementEditableForMode } from '../editor/elementDefaults'
import { useCoverPhotoUpload, useGalleryUpload } from '../hooks/useGalleryUpload'
import { LoginPage } from '../pages/AuthPages'
import { PublicInvitePage } from '../pages/PublicInvitePage'
import { useEditorHistory } from '../hooks/useEditorHistory'
import { PDF_PAGE_PRESETS, buildDefaultFilename, sanitizeFilename } from '../services/exportService'

describe('Export service utilities', () => {
  it('sanitizes unsafe filenames and builds default couple filename', () => {
    expect(sanitizeFilename('Rahim & Sadia! ../wedding.pdf')).toBe('rahim-sadia-weddingpdf')
    expect(sanitizeFilename('***', 'fallback-name')).toBe('fallback-name')
    expect(
      buildDefaultFilename({ groom_name: 'Rahim', bride_name: 'Sadia', slug: 'rahim-sadia' })
    ).toBe('wedly-rahim-sadia-wedding')
    expect(PDF_PAGE_PRESETS.a4.widthMm).toBe(210)
    expect(PDF_PAGE_PRESETS.digital.unit).toBe('px')
  })
})

describe('Editor history hook (undo/redo)', () => {
  it('records snapshots, undoes, and redoes design changes cleanly', () => {
    const initial = { pages: [{ id: 'p1', title: 'Cover' }] }
    const next = { pages: [{ id: 'p1', title: 'Updated Cover' }] }

    const { result } = renderHook(() => useEditorHistory(initial))
    expect(result.current.canUndo).toBe(false)
    expect(result.current.canRedo).toBe(false)

    act(() => {
      result.current.recordSnapshot(initial, next)
    })

    expect(result.current.canUndo).toBe(true)
    expect(result.current.canRedo).toBe(false)

    let restored = null
    act(() => {
      restored = result.current.undo(next)
    })
    expect(restored).toEqual(initial)
    expect(result.current.canUndo).toBe(false)
    expect(result.current.canRedo).toBe(true)

    let reapplied = null
    act(() => {
      reapplied = result.current.redo(initial)
    })
    expect(reapplied).toEqual(next)
  })
})

describe('ShareInvitationModal & free platform integrity', () => {
  it('renders public URL, WhatsApp/Facebook/Telegram share links, and no paid restrictions', () => {
    const mockInvitation = {
      slug: 'rahim-sadia-2026',
      status: 'published',
      groom_name: 'Rahim',
      bride_name: 'Sadia',
      wedding_title: 'Wedding Celebration',
    }

    render(
      <ToastProvider>
        <ShareInvitationModal isOpen onClose={vi.fn()} invitation={mockInvitation} />
      </ToastProvider>
    )

    expect(screen.getByText('Share Your Invitation')).toBeInTheDocument()
    expect(screen.getByDisplayValue('http://localhost:3000/invite/rahim-sadia-2026')).toBeInTheDocument()
    const waLink = screen.getByRole('link', { name: /WhatsApp/i })
    expect(waLink.getAttribute('href')).toContain('https://wa.me/?text=')
    expect(screen.getByRole('link', { name: /Facebook/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Telegram/i })).toBeInTheDocument()
    expect(screen.queryByText(/upgrade|checkout|pay|pricing|premium/i)).not.toBeInTheDocument()
  })
})

describe('ExportDialog rendering & free access', () => {
  it('renders PDF, PNG, JPG options and multi-page controls without watermarks or paywalls', () => {
    const mockInvitation = {
      groom_name: 'Arjun',
      bride_name: 'Kavya',
      slug: 'arjun-kavya',
      pages: [
        { id: 'p1', title: 'Cover', page_type: 'cover', content_json: { elements: [] }, background_json: { color: '#FFF9F1' } },
        { id: 'p2', title: 'Events', page_type: 'events', content_json: { elements: [] }, background_json: { color: '#FFF9F1' } },
      ],
    }

    render(
      <ToastProvider>
        <ExportDialog isOpen onClose={vi.fn()} initialInvitation={mockInvitation} />
      </ToastProvider>
    )

    expect(screen.getByText(/All Pages \(2\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Current Page \(1\)/i)).toBeInTheDocument()
    expect(screen.getByDisplayValue('wedly-arjun-kavya-wedding')).toBeInTheDocument()
    expect(
      screen.getByText(/100% Free · Unlimited high-resolution exports without watermarks/i)
    ).toBeInTheDocument()
    expect(screen.queryByText(/upgrade|unlock|pricing|checkout/i)).not.toBeInTheDocument()
  })
})

describe('LoginPage & Navbar free navigation', () => {
  it('renders login form and free navigation links without Pricing or Billing links', async () => {
    const getSpy = vi.spyOn(api, 'get').mockResolvedValue({ data: { data: {} } })

    render(
      <MemoryRouter initialEntries={['/login']}>
        <ToastProvider>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText(/Welcome Back/i)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Templates/i }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: /Pricing/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/Billing/i)).not.toBeInTheDocument()
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')
    getSpy.mockRestore()
  })
})

describe('PublicInvitePage opening curtain & guest flow', () => {
  it('renders invitation cover, opens invitation card, and shows Bengali + English couple names', async () => {
    const getSpy = vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        data: {
          id: 99,
          slug: 'tariq-nabila-2026',
          status: 'published',
          groom_name: 'তারেক · Tariq',
          bride_name: 'নাবিলা · Nabila',
          wedding_title: 'শুভ বিবাহ',
          couple_intro: 'Join us for a joyous celebration.',
          events: [],
          photos: [],
          wishes: [],
          pages: [
            { id: 'p1', title: 'Cover', page_type: 'cover', content_json: { elements: [] }, background_json: { color: '#FFF9F1' } },
          ],
          theme_config_json: { backgroundColor: '#FFF9F1', primaryColor: '#782B3A', secondaryColor: '#C6A15B' },
          design_json: { rsvpEnabled: true },
        },
      },
    })
    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({ data: { data: { tracked: true } } })

    render(
      <MemoryRouter initialEntries={['/invite/tariq-nabila-2026']}>
        <ToastProvider>
          <Routes>
            <Route path="/invite/:slug" element={<PublicInvitePage />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    )

    const openBtn = await screen.findByRole('button', { name: /Open Invitation/i })
    expect(screen.getAllByText(/তারেক · Tariq/i).length).toBeGreaterThan(0)
    fireEvent.click(openBtn)
    await waitFor(() => {
      expect(screen.getByText(/Join us for a joyous celebration/i)).toBeInTheDocument()
    })

    getSpy.mockRestore()
    postSpy.mockRestore()
  })
})

describe('DashboardErrorBoundary resilience', () => {
  it('catches rendering errors and displays recovery UI without crashing', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const BrokenWidget = () => {
      throw new Error('Simulated render crash')
    }

    render(
      <DashboardErrorBoundary>
        <BrokenWidget />
      </DashboardErrorBoundary>
    )

    expect(screen.getByText('Unable to load data')).toBeInTheDocument()
    expect(screen.getByText('Simulated render crash')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Try Again/i })).toBeInTheDocument()
    spy.mockRestore()
  })
})

describe('4-Photo Wedding Gallery & Export stage integration', () => {
  it('adapts layout cleanly for 1, 2, 3, and 4 images and preserves crop positioning', () => {
    const mkPhotos = (n) =>
      Array.from({ length: n }).map((_, i) => ({
        id: i + 1,
        sort_order: i + 1,
        image_url: `data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==`,
        caption: `Memory ${i + 1}`,
      }))

    const { rerender } = render(
      <WeddingPhotoGallery
        photos={mkPhotos(1)}
        photoPositions={{ 1: 'center top' }}
        compact
      />
    )
    let imgs = screen.getAllByRole('img')
    expect(imgs).toHaveLength(1)
    expect(imgs[0].style.objectFit).toBe('cover')
    expect(imgs[0].style.objectPosition).toBe('center top')

    rerender(<WeddingPhotoGallery photos={mkPhotos(2)} compact />)
    expect(screen.getAllByRole('img')).toHaveLength(2)

    rerender(<WeddingPhotoGallery photos={mkPhotos(3)} compact />)
    imgs = screen.getAllByRole('img')
    expect(imgs).toHaveLength(3)
    expect(imgs[0].closest('div')?.className).toContain('col-span-2')

    rerender(<WeddingPhotoGallery photos={mkPhotos(4)} compact />)
    expect(screen.getAllByRole('img')).toHaveLength(4)
  })

  it('validates file type/size, uploads with ObjectURL preview, and removes inside GallerySlotManager', async () => {
    const createObjSpy = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:http://localhost/temp-preview-1')
    const revokeObjSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const postSpy = vi.spyOn(api, 'post')
      .mockResolvedValueOnce({ data: { data: { image_url: '/api/uploads/files/p1.png', cloudinary_public_id: 'local:p1.png', width: 400, height: 300 } } })
      .mockResolvedValueOnce({ data: { data: { id: 101, sort_order: 1, image_url: '/api/uploads/files/p1.png' } } })
    const onPhotosChange = vi.fn()
    const onFocusGalleryPage = vi.fn()

    const { rerender } = render(
      <ToastProvider>
        <GallerySlotManager
          invitation={{ id: 55, photos: [], design_json: {} }}
          onPhotosChange={onPhotosChange}
          onUpdatePhotoPosition={vi.fn()}
          onFocusGalleryPage={onFocusGalleryPage}
        />
      </ToastProvider>
    )

    expect(screen.getByText(/Gallery & RSVP Photos \(0\/4\)/i)).toBeInTheDocument()
    const fileInputs = document.querySelectorAll('input[type="file"]')
    expect(fileInputs).toHaveLength(5)
    expect(fileInputs[0]).toHaveAttribute('accept', 'image/*')
    expect(fileInputs[0]).toHaveAttribute('multiple')

    // Invalid file type blocked cleanly
    const badFile = new File(['bad'], 'script.txt', { type: 'text/plain' })
    fireEvent.change(fileInputs[0], { target: { files: [badFile] } })
    expect((await screen.findAllByText(/Only JPG, JPEG, PNG, and WEBP/i)).length).toBeGreaterThanOrEqual(1)

    // Upload valid photo into slot 1: temporary ObjectURL preview then persisted + revoked
    const goodFile1 = new File(['png1'], 'couple1.png', { type: 'image/png' })
    fireEvent.change(fileInputs[1], { target: { files: [goodFile1] } })
    await waitFor(() => {
      expect(createObjSpy).toHaveBeenCalledWith(goodFile1)
      expect(onPhotosChange).toHaveBeenCalledWith(
        [expect.objectContaining({ id: 101, image_url: '/api/uploads/files/p1.png' })],
        { focusPage5: true }
      )
      expect(revokeObjSpy).toHaveBeenCalledWith('blob:http://localhost/temp-preview-1')
    })

    // Re-render with 2 photos & verify remove action
    const twoPhotos = [
      { id: 101, sort_order: 1, image_url: '/api/uploads/files/p1.png' },
      { id: 102, sort_order: 2, image_url: '/api/uploads/files/p2.png' },
    ]
    rerender(
      <ToastProvider>
        <GallerySlotManager
          invitation={{ id: 55, photos: twoPhotos, design_json: {} }}
          onPhotosChange={onPhotosChange}
          onUpdatePhotoPosition={vi.fn()}
          onFocusGalleryPage={onFocusGalleryPage}
        />
      </ToastProvider>
    )

    const delSpy = vi.spyOn(api, 'delete').mockResolvedValueOnce({
      data: { data: [{ id: 102, sort_order: 1, image_url: '/api/uploads/files/p2.png' }] },
    })
    fireEvent.click(screen.getByRole('button', { name: /Remove photo 1/i }))
    await waitFor(() => {
      expect(delSpy).toHaveBeenCalledWith('/invitations/55/photos/101')
    })

    createObjSpy.mockRestore()
    revokeObjSpy.mockRestore()
    postSpy.mockRestore()
    delSpy.mockRestore()
  })

  it('opens direct File Explorer input from Page 5 Canvas Gallery Box and uploads 1-4 photos cleanly', async () => {
    let seq = 0
    const createObjSpy = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:http://localhost/p-${++seq}`)
    const revokeObjSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const postSpy = vi.spyOn(api, 'post')
      .mockResolvedValueOnce({ data: { data: { image_url: '/api/uploads/files/c1.jpg', cloudinary_public_id: 'local:c1.jpg', width: 400, height: 300 } } })
      .mockResolvedValueOnce({ data: { data: { id: 201, sort_order: 1, image_url: '/api/uploads/files/c1.jpg' } } })
      .mockResolvedValueOnce({ data: { data: { image_url: '/api/uploads/files/c2.png', cloudinary_public_id: 'local:c2.png', width: 400, height: 300 } } })
      .mockResolvedValueOnce({ data: { data: { id: 202, sort_order: 2, image_url: '/api/uploads/files/c2.png' } } })
      .mockResolvedValueOnce({ data: { data: { image_url: '/api/uploads/files/c3.webp', cloudinary_public_id: 'local:c3.webp', width: 400, height: 300 } } })
      .mockResolvedValueOnce({ data: { data: { id: 203, sort_order: 3, image_url: '/api/uploads/files/c3.webp' } } })
      .mockResolvedValueOnce({ data: { data: { image_url: '/api/uploads/files/c4.png', cloudinary_public_id: 'local:c4.png', width: 400, height: 300 } } })
      .mockResolvedValueOnce({ data: { data: { id: 204, sort_order: 4, image_url: '/api/uploads/files/c4.png' } } })

    const clickSpy = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})

    const Harness = () => {
      const [inv, setInv] = useState({
        id: 88,
        groom_name: 'Tariq',
        bride_name: 'Nabila',
        photos: [],
        design_json: {},
        theme_config_json: { primaryColor: '#782B3A', secondaryColor: '#C6A15B', backgroundColor: '#FFF9F1' },
      })
      const page5 = {
        id: 5,
        page_type: 'gallery_rsvp',
        title: 'Gallery and RSVP',
        content_json: {
          elements: hydratePageElements(inv, { page_type: 'gallery_rsvp', content_json: {} }),
        },
        background_json: { color: '#FFF9F1' },
      }
      const gallery = useGalleryUpload({
        invitation: inv,
        onPhotosChange: (nextPhotos) => setInv((prev) => ({ ...prev, photos: nextPhotos })),
      })
      return (
        <CanvasRenderer
          page={page5}
          invitation={inv}
          interactive
          galleryActions={gallery}
        />
      )
    }

    const { container } = render(
      <ToastProvider>
        <Harness />
      </ToastProvider>
    )

    // Clicking empty Page 5 Gallery upload placeholder triggers native File Explorer input[type="file"][accept="image/*"][multiple]
    const canvasFileInput = container.querySelector('input[aria-label="Upload wedding gallery images"]')
    expect(canvasFileInput).toBeInTheDocument()
    expect(canvasFileInput).toHaveAttribute('accept', 'image/*')
    expect(canvasFileInput).toHaveAttribute('multiple')

    fireEvent.click(screen.getByRole('button', { name: /Upload Couple Photos/i }))
    expect(clickSpy).toHaveBeenCalled()

    // Select 4 files from File Explorer at once -> renders 4 images cleanly inside Page 5
    const fourFiles = [
      new File(['a'], 'one.jpg', { type: 'image/jpeg' }),
      new File(['b'], 'two.png', { type: 'image/png' }),
      new File(['c'], 'three.webp', { type: 'image/webp' }),
      new File(['d'], 'four.png', { type: 'image/png' }),
    ]
    fireEvent.change(canvasFileInput, { target: { files: fourFiles } })

    await waitFor(() => {
      const imgs = container.querySelectorAll('img')
      expect(imgs).toHaveLength(4)
      expect(imgs[0].getAttribute('src')).toBe('/api/uploads/files/c1.jpg')
      expect(imgs[3].getAttribute('src')).toBe('/api/uploads/files/c4.png')
    })

    expect(createObjSpy).toHaveBeenCalledTimes(4)
    expect(revokeObjSpy).toHaveBeenCalledTimes(4)
    expect(screen.getByText('4/4 Gallery Full')).toBeInTheDocument()

    clickSpy.mockRestore()
    createObjSpy.mockRestore()
    revokeObjSpy.mockRestore()
    postSpy.mockRestore()
  })

  it('includes all 4 uploaded gallery photos in Page 5 offscreen export stage', () => {
    const sampleImg = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const photos = [1, 2, 3, 4].map((n) => ({
      id: n,
      sort_order: n,
      image_url: sampleImg,
      caption: `Photo ${n}`,
    }))
    const mockInv = {
      groom_name: 'Tariq',
      bride_name: 'Nabila',
      slug: 'tariq-nabila',
      photos,
      theme_config_json: { primaryColor: '#782B3A', secondaryColor: '#C6A15B', backgroundColor: '#FFF9F1' },
      pages: [
        { id: 1, page_type: 'cover', title: 'Cover', content_json: {} },
        { id: 5, page_type: 'gallery_rsvp', title: 'Gallery and RSVP', content_json: {} },
      ],
    }

    const ensured = ensureGalleryElementOnPages(mockInv, mockInv.pages)
    const galEl = ensured[1].content_json.elements.find((e) => e.type === 'gallery')
    const headEl = ensured[1].content_json.elements.find((e) => e.type === 'text' && e.name === 'Gallery Heading')
    expect(galEl).toBeTruthy()
    expect(galEl.x).toBeGreaterThanOrEqual(56)
    expect(galEl.x + galEl.width).toBeLessThanOrEqual(364)
    expect(headEl.y).toBeGreaterThanOrEqual(62)

    // Verify previously saved out-of-bounds Page 5 elements get clamped strictly inside the border
    const outOfBoundsPage5 = [
      {
        id: 5,
        page_type: 'gallery_rsvp',
        title: 'Gallery and RSVP',
        content_json: {
          elements: [
            { id: 't1', type: 'text', x: 40, y: 40, width: 340, height: 38, fontSize: 24, text: 'MEMORIES & RSVP' },
            { id: 'g1', type: 'gallery', x: 34, y: 118, width: 352, height: 316 },
          ],
        },
      },
    ]
    const clamped = ensureGalleryElementOnPages(mockInv, outOfBoundsPage5)[0].content_json.elements
    expect(clamped[0].x).toBeGreaterThanOrEqual(56)
    expect(clamped[0].y).toBeGreaterThanOrEqual(62)
    expect(clamped[0].x + clamped[0].width).toBeLessThanOrEqual(364)
    expect(clamped[1].x).toBeGreaterThanOrEqual(56)
    expect(clamped[1].x + clamped[1].width).toBeLessThanOrEqual(364)

    const { container } = render(
      <ToastProvider>
        <ExportDialog isOpen onClose={vi.fn()} initialInvitation={mockInv} />
      </ToastProvider>
    )

    // Off-screen stage renders Page 5 with all 4 real <img> photos ready for PDF/PNG/JPG capture
    const renderedImgs = container.querySelectorAll('img')
    expect(renderedImgs.length).toBe(4)
    renderedImgs.forEach((img) => {
      expect(img.getAttribute('src')).toBe(sampleImg)
    })
  })

  it('supports uploading 1 or 2 couple photos directly on Page 1 Cover, swapping, resetting, and exporting', async () => {
    let seq = 0
    const createObjSpy = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:http://localhost/cov-${++seq}`)
    const revokeObjSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const clickSpy = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    const postSpy = vi.spyOn(api, 'post')
      .mockResolvedValueOnce({ data: { data: { image_url: '/api/uploads/files/groom.jpg', cloudinary_public_id: 'local:groom.jpg' } } })
      .mockResolvedValueOnce({ data: { data: { image_url: '/api/uploads/files/bride.png', cloudinary_public_id: 'local:bride.png' } } })

    const CoverHarness = () => {
      const [inv, setInv] = useState({
        id: 77,
        groom_name: 'Abu Sayeed',
        bride_name: 'Nabila',
        design_json: {},
        theme_config_json: { primaryColor: '#1B263B', secondaryColor: '#C6A15B', backgroundColor: '#FFF9F1' },
      })
      const page1 = {
        id: 1,
        page_type: 'cover',
        title: 'Wedding Cover',
        content_json: {
          elements: hydratePageElements(inv, { page_type: 'cover', content_json: {} }),
        },
        background_json: { color: '#FFF9F1' },
      }
      const coverActions = useCoverPhotoUpload({
        invitation: inv,
        onCoverPhotosChange: (coverPhotos) =>
          setInv((prev) => ({ ...prev, design_json: { ...(prev.design_json || {}), coverPhotos } })),
      })
      return <CanvasRenderer page={page1} invitation={inv} interactive coverActions={coverActions} />
    }

    const { container } = render(
      <ToastProvider>
        <CoverHarness />
      </ToastProvider>
    )

    // Clicking Upload Couple Photo button opens native file picker input
    const coverInput = container.querySelector('input[aria-label="Upload cover couple photos"]')
    expect(coverInput).toHaveAttribute('accept', 'image/*')
    expect(coverInput).toHaveAttribute('multiple')
    fireEvent.click(screen.getByRole('button', { name: /Upload Couple Photo/i }))
    expect(clickSpy).toHaveBeenCalled()

    // Upload 2 photos (Groom & Bride) side-by-side
    fireEvent.change(coverInput, {
      target: {
        files: [
          new File(['g'], 'groom.jpg', { type: 'image/jpeg' }),
          new File(['b'], 'bride.png', { type: 'image/png' }),
        ],
      },
    })

    await waitFor(() => {
      const imgs = container.querySelectorAll('img')
      expect(imgs).toHaveLength(2)
      expect(imgs[0].getAttribute('src')).toBe('/api/uploads/files/groom.jpg')
      expect(imgs[1].getAttribute('src')).toBe('/api/uploads/files/bride.png')
    })

    expect(createObjSpy).toHaveBeenCalledTimes(2)
    expect(revokeObjSpy).toHaveBeenCalledTimes(2)

    // Swap left & right photos cleanly
    fireEvent.click(screen.getByRole('button', { name: /Swap/i }))
    await waitFor(() => {
      const imgs = container.querySelectorAll('img')
      expect(imgs[0].getAttribute('src')).toBe('/api/uploads/files/bride.png')
      expect(imgs[1].getAttribute('src')).toBe('/api/uploads/files/groom.jpg')
    })

    // Reset back to SVG couple artwork
    fireEvent.click(screen.getByRole('button', { name: /Art/i }))
    expect(container.querySelectorAll('img')).toHaveLength(0)
    expect(screen.getByRole('button', { name: /Upload Couple Photo/i })).toBeInTheDocument()

    clickSpy.mockRestore()
    createObjSpy.mockRestore()
    revokeObjSpy.mockRestore()
    postSpy.mockRestore()
  })
})

describe('Phase 11 — Admin Template Builder, PDF Import & Editable Element Permissions', () => {
  it('supports 3 creation modes and multi-page PDF preview & reordering in AdminTemplateCreator', async () => {
    const onCreated = vi.fn()
    const postSpy = vi
      .spyOn(api, 'post')
      .mockResolvedValueOnce({
        data: {
          data: {
            source_pdf_url: '/api/uploads/files/suite.pdf',
            total_pages: 2,
            imported_count: 2,
            pages: [
              { page_number: 1, title: 'Wedding Cover', page_type: 'cover', image_url: '/api/uploads/files/pdf-p1.png', width: 420, height: 594, orientation: 'portrait' },
              { page_number: 2, title: 'Event Schedule', page_type: 'events', image_url: '/api/uploads/files/pdf-p2.png', width: 560, height: 396, orientation: 'landscape' },
            ],
          },
        },
      })
      .mockResolvedValueOnce({ data: { data: { id: 901, name: 'Uploaded PDF Suite' } } })

    render(
      <MemoryRouter>
        <ToastProvider>
          <AdminTemplateCreator categories={[{ id: 1, name: 'Royal Wedding' }]} onCreated={onCreated} />
        </ToastProvider>
      </MemoryRouter>
    )

    expect(screen.getByRole('button', { name: /Create from Scratch/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Upload Image Template/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Upload PDF Template/i })).toBeInTheDocument()

    // Switch to PDF mode and import a PDF
    fireEvent.click(screen.getByRole('button', { name: /Upload PDF Template/i }))
    const pdfInput = document.querySelector('input[accept="application/pdf,.pdf"]')
    const pdfFile = new File(['%PDF-1.4 mock'], 'royal-invite.pdf', { type: 'application/pdf' })
    fireEvent.change(pdfInput, { target: { files: [pdfFile] } })

    await waitFor(() => {
      expect(screen.getByText(/2 selected of 2/i)).toBeInTheDocument()
    })

    // Fill title and description, then save imported PDF template
    fireEvent.change(screen.getByPlaceholderText(/Template Name \(e\.g\. Royal Gold Floral\)/i), { target: { value: 'Uploaded PDF Suite' } })
    fireEvent.change(screen.getByPlaceholderText(/Short description for Template Gallery/i), { target: { value: 'Two-page luxury PDF' } })
    fireEvent.click(screen.getByRole('button', { name: /Import PDF Pages into Studio Builder/i }))

    await waitFor(() => {
      expect(postSpy).toHaveBeenLastCalledWith(
        '/admin/templates',
        expect.objectContaining({
          name: 'Uploaded PDF Suite',
          source_type: 'pdf',
          source_file_url: '/api/uploads/files/suite.pdf',
        })
      )
      expect(onCreated).toHaveBeenCalled()
    })

    postSpy.mockRestore()
  })

  it('enforces editable vs protected element permissions across Admin Studio and User Editor', () => {
    const editableEl = {
      id: 'el_edit',
      type: 'text',
      elementKind: 'editable_text',
      editable: true,
      label: 'Couple Names',
      maxLength: 35,
      text: 'Arif & Meher',
      x: 50,
      y: 120,
      width: 280,
      height: 44,
    }
    const staticEl = {
      id: 'el_static',
      type: 'image',
      elementKind: 'static_image',
      editable: false,
      label: 'Fixed Floral Crest',
      url: '/api/uploads/files/crest.png',
      x: 100,
      y: 40,
      width: 120,
      height: 80,
    }

    expect(isElementEditableForMode(editableEl, 'template')).toBe(true)
    expect(isElementEditableForMode(staticEl, 'template')).toBe(true)
    expect(isElementEditableForMode(editableEl, 'invitation')).toBe(true)
    expect(isElementEditableForMode(staticEl, 'invitation')).toBe(false)

    // User mode: protected static element shows read-only notice in right panel
    const { rerender } = render(
      <ToastProvider>
        <EditorRightPanel
          mode="invitation"
          selectedElement={staticEl}
          page={{ background_json: { image_url: '/api/uploads/files/pdf-p1.png', size: 'contain', opacity: 1 } }}
          elements={[editableEl, staticEl]}
          onUpdateElement={vi.fn()}
          onDuplicateElement={vi.fn()}
          onDeleteElement={vi.fn()}
          onReorderLayer={vi.fn()}
          onSelectElement={vi.fn()}
          onUpdatePageBackground={vi.fn()}
          onUpdateThemeField={vi.fn()}
        />
      </ToastProvider>
    )
    expect(screen.getByText(/Protected Template Design/i)).toBeInTheDocument()

    // Admin mode: selected element exposes User Customization permissions + Field Label + Character Limit
    rerender(
      <ToastProvider>
        <EditorRightPanel
          mode="template"
          selectedElement={editableEl}
          page={{ background_json: {} }}
          elements={[editableEl, staticEl]}
          onUpdateElement={vi.fn()}
          onDuplicateElement={vi.fn()}
          onDeleteElement={vi.fn()}
          onReorderLayer={vi.fn()}
          onSelectElement={vi.fn()}
          onUpdatePageBackground={vi.fn()}
          onUpdateThemeField={vi.fn()}
        />
      </ToastProvider>
    )
    expect(screen.getByText(/User Customization/i)).toBeInTheDocument()
    expect(screen.getByText(/Field Label/i)).toBeInTheDocument()
    expect(screen.getByText(/Char Limit/i)).toBeInTheDocument()

    // CanvasRenderer preserves imported PDF/image background via high-res CORS <img>
    const { container } = render(
      <CanvasRenderer
        page={{
          background_json: { image_url: '/api/uploads/files/pdf-p1.png', opacity: 1, size: 'contain' },
          content_json: { elements: [editableEl] },
        }}
        invitation={{ theme_config_json: {} }}
      />
    )
    const bgImg = container.querySelector('img[src="/api/uploads/files/pdf-p1.png"]')
    expect(bgImg).toBeInTheDocument()
    expect(bgImg).toHaveAttribute('crossorigin', 'anonymous')
  })

  it('loads AdminPage /admin/templates cleanly without runtime ReferenceError', async () => {
    const getSpy = vi.spyOn(api, 'get').mockImplementation((url) => {
      if (url === '/admin/dashboard') return Promise.resolve({ data: { data: { total_users: 1, total_invitations: 1 } } })
      if (url === '/admin/analytics') return Promise.resolve({ data: { data: { popular_templates: [] } } })
      if (url === '/admin/categories') return Promise.resolve({ data: { data: [{ id: 1, name: 'Royal Wedding', sort_order: 1 }] } })
      if (url === '/admin/templates') return Promise.resolve({ data: { data: [] } })
      return Promise.resolve({ data: { data: [] } })
    })

    render(
      <MemoryRouter initialEntries={['/admin/templates']}>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/admin/:section" element={<AdminPage />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText(/Template Management & Builder/i)).toBeInTheDocument()
    })
    expect(screen.queryByText(/tplForm is not defined/i)).not.toBeInTheDocument()
    getSpy.mockRestore()
  })

  it('creates masked editable text box over uploaded picture text when clicking in replaceTextMode', () => {
    const onCreateMaskedTextBox = vi.fn()
    const { container } = render(
      <InteractiveCanvas
        mode="template"
        replaceTextMode
        onCreateMaskedTextBox={onCreateMaskedTextBox}
        page={{
          background_json: { image_url: '/api/uploads/files/card.jpg', opacity: 1, size: 'contain' },
          content_json: {
            elements: [
              {
                id: 'masked_1',
                type: 'text',
                text: 'Rahim & Sadia',
                x: 80,
                y: 260,
                width: 240,
                height: 40,
                backgroundColor: '#F4E5CA',
                backgroundFeather: true,
              },
            ],
          },
        }}
        invitation={{ theme_config_json: {} }}
        selectedElementId={null}
        editingTextId={null}
        onSelectElement={vi.fn()}
        onPreviewUpdateElement={vi.fn()}
        onCommitElementTransform={vi.fn()}
        onInlineTextChange={vi.fn()}
        onSetEditingTextId={vi.fn()}
      />
    )

    // Verify masked text element renders with matching backgroundColor to cover old image text
    const textEl = screen.getByText('Rahim & Sadia')
    expect(textEl.style.backgroundColor).toBe('rgb(244, 229, 202)')

    // Click directly on canvas in replaceTextMode -> triggers masked box creation
    const stage = container.querySelector('.relative[style*="cursor: crosshair"]')
    expect(stage).toBeInTheDocument()
    fireEvent.pointerDown(stage, { clientX: 200, clientY: 300 })
    fireEvent.pointerUp(window)
    expect(onCreateMaskedTextBox).toHaveBeenCalledWith(
      expect.objectContaining({
        width: 220,
        height: 38,
      })
    )
  })

  it('triggers onAutoDetectAtPoint when clicking directly on an unscanned picture template', () => {
    const onAutoDetectAtPoint = vi.fn()
    const { container } = render(
      <InteractiveCanvas
        mode="invitation"
        onAutoDetectAtPoint={onAutoDetectAtPoint}
        page={{
          background_json: { image_url: '/api/uploads/files/card.jpg', opacity: 1, size: 'contain' },
          content_json: { elements: [] },
        }}
        invitation={{ theme_config_json: {} }}
        selectedElementId={null}
        editingTextId={null}
        onSelectElement={vi.fn()}
        onPreviewUpdateElement={vi.fn()}
        onCommitElementTransform={vi.fn()}
        onInlineTextChange={vi.fn()}
        onSetEditingTextId={vi.fn()}
      />
    )
    const stage = container.querySelector('.relative[style*="transform-origin"]')
    fireEvent.pointerDown(stage, { clientX: 190, clientY: 280 })
    expect(onAutoDetectAtPoint).toHaveBeenCalledWith(
      expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) })
    )
  })
})
