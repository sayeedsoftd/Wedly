import { useCallback, useState } from 'react'
import Cropper from 'react-easy-crop'
import { Check, X } from 'lucide-react'
import { Button } from '../common/UI'
import api, { getErrorMessage } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'

function createCroppedImageBlob(imageSrc, pixelCrop) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = pixelCrop.width
      canvas.height = pixelCrop.height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(
        img,
        pixelCrop.x,
        pixelCrop.y,
        pixelCrop.width,
        pixelCrop.height,
        0,
        0,
        pixelCrop.width,
        pixelCrop.height
      )
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob)
          else reject(new Error('Failed to generate cropped image'))
        },
        'image/jpeg',
        0.92
      )
    }
    img.onerror = () => reject(new Error('Image cannot be cropped cross-origin'))
    img.src = imageSrc
  })
}

export function ImageCropModal({ imageUrl, onClose, onApplyCrop }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [aspect, setAspect] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null)
  const [croppedAreaPct, setCroppedAreaPct] = useState(null)
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  const onCropComplete = useCallback((croppedArea, croppedPixels) => {
    setCroppedAreaPct(croppedArea)
    setCroppedAreaPixels(croppedPixels)
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const blob = await createCroppedImageBlob(imageUrl, croppedAreaPixels)
      const formData = new FormData()
      formData.append('files', new File([blob], 'cropped-photo.jpg', { type: 'image/jpeg' }))
      formData.append('folder', 'wedly/invitations')
      const res = await api.post('/uploads/images', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const uploadedUrl = res.data?.data?.asset?.url
      if (uploadedUrl) {
        onApplyCrop({ url: uploadedUrl, crop: null })
        toast.success('Cropped image saved to Cloudinary!')
        onClose()
        return
      }
    } catch (err) {
      // Fallback gracefully to non-destructive crop coordinates when Cloudinary is unconfigured or CORS blocks canvas
      const offsetX = croppedAreaPct ? Math.round(50 - (croppedAreaPct.x + croppedAreaPct.width / 2)) : 0
      const offsetY = croppedAreaPct ? Math.round(50 - (croppedAreaPct.y + croppedAreaPct.height / 2)) : 0
      onApplyCrop({ crop: { zoom, offsetX, offsetY } })
      const msg = getErrorMessage(err)
      toast.info(
        msg.includes('Cloudinary')
          ? 'Applied non-destructive crop preview (configure Cloudinary to save cropped file).'
          : 'Applied non-destructive crop.'
      )
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#FFFDF9] rounded-3xl max-w-lg w-full overflow-hidden shadow-editorial border border-[#C6A15B]/45">
        <div className="px-5 py-4 border-b border-[#C6A15B]/25 flex items-center justify-between">
          <h3 className="font-serif text-lg font-bold text-[#352A29]">Crop &amp; Frame Image</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-[#F3E5C9]/50">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative w-full h-80 bg-[#230B14]">
          <Cropper
            image={imageUrl}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
          />
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#6E5B58]">Aspect Ratio</span>
            <div className="flex gap-1.5">
              {[
                { label: '1:1', val: 1 },
                { label: '4:5', val: 4 / 5 },
                { label: '4:3', val: 4 / 3 },
                { label: '16:9', val: 16 / 9 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setAspect(opt.val)}
                  className={`px-3 py-1 rounded-full border font-medium ${
                    aspect === opt.val ? 'bg-[#782B3A] text-white border-[#782B3A]' : 'bg-white border-[#C6A15B]/40'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-[#6E5B58] mb-1">
              <span>Zoom</span>
              <span>{zoom.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={1}
              max={3}
              step={0.1}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full accent-[#782B3A]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button size="sm" disabled={saving} onClick={handleSave}>
              <Check className="w-4 h-4" /> {saving ? 'Applying...' : 'Apply Crop'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
