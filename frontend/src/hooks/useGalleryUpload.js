import { useCallback, useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../services/api'
import { useToast } from '../contexts/ToastContext'

export const MAX_GALLERY_PHOTOS = 4
export const MAX_COVER_PHOTOS = 2
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_EXT_RE = /\.(jpe?g|png|webp)$/i
const MAX_FILE_BYTES = 5 * 1024 * 1024

async function uploadImageToEndpoint(file, onProgress) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('folder', 'wedly/invitations')

  onProgress?.(15)
  const res = await api.post('/uploads/image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (evt) => {
      if (evt.total) {
        const pct = Math.min(92, Math.max(18, Math.round((evt.loaded / evt.total) * 92)))
        onProgress?.(pct)
      }
    },
  })
  return res.data?.data
}

export function validateGalleryImageFile(file) {
  if (!file) return 'No file selected.'
  const mimeOk = ALLOWED_MIME.has(file.type)
  const extOk = ALLOWED_EXT_RE.test(file.name || '')
  if (!mimeOk && !extOk) {
    return 'Only JPG, JPEG, PNG, and WEBP images are supported.'
  }
  if (file.type && !mimeOk) {
    return 'Unsupported image format. Allowed: JPG, JPEG, PNG, WEBP.'
  }
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return 'Each photo must be between 1 byte and 5 MB.'
  }
  return ''
}

export function useGalleryUpload({ invitation, onPhotosChange }) {
  const toast = useToast()
  const [slotProgress, setSlotProgress] = useState({})
  const [uploadingCount, setUploadingCount] = useState(0)
  const [reordering, setReordering] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const objectUrlsRef = useRef(new Set())
  const photosRef = useRef([])

  const sortedPhotos = [...(invitation?.photos || [])]
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
    .slice(0, MAX_GALLERY_PHOTOS)
  if (uploadingCount === 0 && !reordering) {
    photosRef.current = sortedPhotos
  }

  const revokeUrlLater = useCallback((url) => {
    if (!url || !String(url).startsWith('blob:')) return
    try {
      URL.revokeObjectURL(url)
    } catch {
      // ignore revoke errors
    }
    objectUrlsRef.current.delete(url)
  }, [])

  useEffect(() => {
    const tracked = objectUrlsRef.current
    return () => {
      tracked.forEach((url) => {
        try {
          URL.revokeObjectURL(url)
        } catch {
          // ignore
        }
      })
      tracked.clear()
    }
  }, [])

  const uploadSingleToServer = async (file, progressKey) => {
    return uploadImageToEndpoint(file, (pct) =>
      setSlotProgress((prev) => ({ ...prev, [progressKey]: pct }))
    )
  }

  const uploadGalleryFiles = useCallback(
    async (fileList) => {
      if (!invitation?.id) return
      const rawFiles = Array.from(fileList || [])
      if (rawFiles.length === 0) return

      const currentPhotos = [...photosRef.current]
      const remaining = MAX_GALLERY_PHOTOS - currentPhotos.length
      if (remaining <= 0) {
        const limitMsg = 'Maximum of 4 gallery images uploaded. Replace or remove an image to add another.'
        setErrorMsg(limitMsg)
        toast.error(limitMsg)
        return
      }

      const validFiles = []
      let firstValidationErr = ''
      for (const file of rawFiles) {
        const err = validateGalleryImageFile(file)
        if (err) {
          if (!firstValidationErr) firstValidationErr = err
        } else {
          validFiles.push(file)
        }
      }

      if (firstValidationErr && validFiles.length === 0) {
        setErrorMsg(firstValidationErr)
        toast.error(firstValidationErr)
        return
      }

      let acceptedFiles = validFiles
      if (validFiles.length > remaining) {
        acceptedFiles = validFiles.slice(0, remaining)
        const trimMsg = `Maximum 4 images allowed in the gallery. Uploading the first ${remaining} photo(s).`
        setErrorMsg(trimMsg)
        toast.info(trimMsg)
      } else {
        setErrorMsg(firstValidationErr || '')
      }

      // Create instant temporary previews using URL.createObjectURL
      const pendingItems = acceptedFiles.map((file, idx) => {
        const tempUrl = URL.createObjectURL(file)
        objectUrlsRef.current.add(tempUrl)
        const slotIdx = currentPhotos.length + idx
        return {
          file,
          slotIdx,
          tempId: `temp_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          tempUrl,
          sort_order: slotIdx + 1,
        }
      })

      let workingList = [
        ...currentPhotos,
        ...pendingItems.map((item) => ({
          id: item.tempId,
          image_url: item.tempUrl,
          sort_order: item.sort_order,
          isUploading: true,
        })),
      ]
      photosRef.current = workingList
      onPhotosChange?.(workingList, { focusPage5: true })
      setUploadingCount((c) => c + pendingItems.length)

      let uploadedOk = 0
      for (const item of pendingItems) {
        try {
          const uploaded = await uploadSingleToServer(item.file, item.slotIdx)
          if (!uploaded?.image_url) {
            throw new Error('Server did not return an uploaded image URL.')
          }
          setSlotProgress((prev) => ({ ...prev, [item.slotIdx]: 98 }))
          const res = await api.post(`/invitations/${invitation.id}/photos`, {
            category: 'gallery',
            image_url: uploaded.image_url,
            cloudinary_public_id: uploaded.cloudinary_public_id || null,
            sort_order: item.sort_order,
            width: uploaded.width || null,
            height: uploaded.height || null,
          })
          const createdPhoto = res.data?.data
          workingList = photosRef.current.map((p) => (p.id === item.tempId ? createdPhoto : p))
          photosRef.current = workingList
          onPhotosChange?.(workingList, { focusPage5: true })
          uploadedOk += 1
        } catch (err) {
          const msg = getErrorMessage(err, 'Could not upload gallery photo.')
          setErrorMsg(msg)
          toast.error(msg)
          workingList = photosRef.current.filter((p) => p.id !== item.tempId)
          photosRef.current = workingList
          onPhotosChange?.(workingList, { focusPage5: false })
        } finally {
          revokeUrlLater(item.tempUrl)
          setSlotProgress((prev) => {
            const copy = { ...prev }
            delete copy[item.slotIdx]
            return copy
          })
          setUploadingCount((c) => Math.max(0, c - 1))
        }
      }

      if (uploadedOk > 0) {
        toast.success(`Added ${uploadedOk} photo${uploadedOk > 1 ? 's' : ''} to Page 5 Gallery!`)
      }
      return workingList
    },
    [invitation?.id, onPhotosChange, revokeUrlLater, toast]
  )

  const replaceGalleryPhoto = useCallback(
    async (file, existingPhoto, slotIdx = 0) => {
      if (!invitation?.id || !existingPhoto?.id || !file) return
      const validationErr = validateGalleryImageFile(file)
      if (validationErr) {
        setErrorMsg(validationErr)
        toast.error(validationErr)
        return
      }

      setErrorMsg('')
      const tempUrl = URL.createObjectURL(file)
      objectUrlsRef.current.add(tempUrl)
      const previousUrl = existingPhoto.image_url

      // Instant visual preview during upload
      const optimistic = photosRef.current.map((p) =>
        p.id === existingPhoto.id ? { ...p, image_url: tempUrl, isUploading: true } : p
      )
      photosRef.current = optimistic
      onPhotosChange?.(optimistic, { focusPage5: true })
      setUploadingCount((c) => c + 1)

      try {
        const uploaded = await uploadSingleToServer(file, slotIdx)
        if (!uploaded?.image_url) {
          throw new Error('Server did not return an uploaded image URL.')
        }
        setSlotProgress((prev) => ({ ...prev, [slotIdx]: 98 }))
        const res = await api.put(`/invitations/${invitation.id}/photos/${existingPhoto.id}`, {
          image_url: uploaded.image_url,
          cloudinary_public_id: uploaded.cloudinary_public_id || null,
          width: uploaded.width || null,
          height: uploaded.height || null,
        })
        const updatedPhoto = res.data?.data
        const nextPhotos = photosRef.current.map((p) => (p.id === existingPhoto.id ? updatedPhoto : p))
        photosRef.current = nextPhotos
        onPhotosChange?.(nextPhotos, { focusPage5: true })
        toast.success(`Photo ${slotIdx + 1} replaced!`)
      } catch (err) {
        const msg = getErrorMessage(err, 'Could not replace gallery photo.')
        setErrorMsg(msg)
        toast.error(msg)
        const reverted = photosRef.current.map((p) =>
          p.id === existingPhoto.id ? { ...p, image_url: previousUrl, isUploading: false } : p
        )
        photosRef.current = reverted
        onPhotosChange?.(reverted, { focusPage5: false })
      } finally {
        revokeUrlLater(tempUrl)
        setSlotProgress((prev) => {
          const copy = { ...prev }
          delete copy[slotIdx]
          return copy
        })
        setUploadingCount((c) => Math.max(0, c - 1))
      }
    },
    [invitation?.id, onPhotosChange, revokeUrlLater, toast]
  )

  const removeGalleryPhoto = useCallback(
    async (photo, slotIdx = 0) => {
      if (!invitation?.id || !photo?.id) return
      setErrorMsg('')
      setSlotProgress((prev) => ({ ...prev, [slotIdx]: 50 }))
      try {
        const res = await api.delete(`/invitations/${invitation.id}/photos/${photo.id}`)
        const serverRemaining = res.data?.data
        const nextPhotos = Array.isArray(serverRemaining)
          ? serverRemaining
          : photosRef.current.filter((p) => p.id !== photo.id).map((p, i) => ({ ...p, sort_order: i + 1 }))
        photosRef.current = nextPhotos
        onPhotosChange?.(nextPhotos, { focusPage5: false })
        toast.info('Photo removed from gallery.')
      } catch (err) {
        const msg = getErrorMessage(err, 'Could not remove photo.')
        setErrorMsg(msg)
        toast.error(msg)
      } finally {
        setSlotProgress((prev) => {
          const copy = { ...prev }
          delete copy[slotIdx]
          return copy
        })
      }
    },
    [invitation?.id, onPhotosChange, toast]
  )

  const reorderGalleryPhotos = useCallback(
    async (fromIdx, toIdx) => {
      const current = [...photosRef.current]
      if (
        !invitation?.id ||
        fromIdx === toIdx ||
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= current.length ||
        toIdx >= current.length
      ) {
        return
      }
      const reordered = [...current]
      const [moved] = reordered.splice(fromIdx, 1)
      reordered.splice(toIdx, 0, moved)
      const normalized = reordered.map((p, i) => ({ ...p, sort_order: i + 1 }))

      photosRef.current = normalized
      onPhotosChange?.(normalized, { focusPage5: true })
      setReordering(true)
      setErrorMsg('')
      try {
        const persIds = normalized.filter((p) => typeof p.id === 'number').map((p) => p.id)
        if (persIds.length > 0) {
          const res = await api.post(`/invitations/${invitation.id}/photos/reorder`, {
            ordered_ids: persIds,
          })
          if (Array.isArray(res.data?.data)) {
            photosRef.current = res.data.data
            onPhotosChange?.(res.data.data, { focusPage5: false })
          }
        }
        toast.success('Gallery photo order updated.')
      } catch (err) {
        photosRef.current = current
        onPhotosChange?.(current, { focusPage5: false })
        const msg = getErrorMessage(err, 'Could not reorder gallery photos.')
        setErrorMsg(msg)
        toast.error(msg)
      } finally {
        setReordering(false)
      }
    },
    [invitation?.id, onPhotosChange, toast]
  )

  return {
    sortedPhotos,
    slotProgress,
    uploading: uploadingCount > 0,
    reordering,
    errorMsg,
    clearError: () => setErrorMsg(''),
    uploadGalleryFiles,
    replaceGalleryPhoto,
    removeGalleryPhoto,
    reorderGalleryPhotos,
  }
}

export function useCoverPhotoUpload({ invitation, onCoverPhotosChange }) {
  const toast = useToast()
  const [uploading, setUploading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const objectUrlsRef = useRef(new Set())
  const coverRef = useRef([])

  const coverPhotos = Array.isArray(invitation?.design_json?.coverPhotos)
    ? invitation.design_json.coverPhotos.slice(0, MAX_COVER_PHOTOS)
    : []
  if (!uploading) {
    coverRef.current = coverPhotos
  }

  useEffect(() => {
    const tracked = objectUrlsRef.current
    return () => {
      tracked.forEach((url) => {
        try {
          URL.revokeObjectURL(url)
        } catch {
          // ignore
        }
      })
      tracked.clear()
    }
  }, [])

  const revokeUrl = (url) => {
    if (!url || !String(url).startsWith('blob:')) return
    try {
      URL.revokeObjectURL(url)
    } catch {
      // ignore
    }
    objectUrlsRef.current.delete(url)
  }

  const uploadCoverFiles = useCallback(
    async (fileList) => {
      if (!invitation?.id) return
      const rawFiles = Array.from(fileList || [])
      if (rawFiles.length === 0) return

      const current = [...coverRef.current]
      const remaining = MAX_COVER_PHOTOS - current.length
      if (remaining <= 0) {
        const msg = 'Maximum 2 cover photos allowed (Groom & Bride). Replace or remove a photo first.'
        setErrorMsg(msg)
        toast.error(msg)
        return
      }

      const validFiles = []
      let firstErr = ''
      for (const file of rawFiles) {
        const err = validateGalleryImageFile(file)
        if (err) {
          if (!firstErr) firstErr = err
        } else {
          validFiles.push(file)
        }
      }
      if (firstErr && validFiles.length === 0) {
        setErrorMsg(firstErr)
        toast.error(firstErr)
        return
      }

      const accepted = validFiles.slice(0, remaining)
      if (validFiles.length > remaining) {
        toast.info(`Maximum 2 cover photos allowed. Uploading first ${remaining} photo(s).`)
      }
      setErrorMsg('')
      setUploading(true)

      const pending = accepted.map((file, i) => {
        const tempUrl = URL.createObjectURL(file)
        objectUrlsRef.current.add(tempUrl)
        return {
          file,
          tempId: `cov_${Date.now()}_${i}`,
          tempUrl,
        }
      })

      let working = [
        ...current,
        ...pending.map((p) => ({
          id: p.tempId,
          image_url: p.tempUrl,
          position: 'center top',
          isUploading: true,
        })),
      ]
      coverRef.current = working
      onCoverPhotosChange?.(working)

      let uploadedOk = 0
      for (const item of pending) {
        try {
          const uploaded = await uploadImageToEndpoint(item.file)
          if (!uploaded?.image_url) throw new Error('No image URL returned.')
          working = coverRef.current.map((c) =>
            c.id === item.tempId
              ? {
                  id: item.tempId,
                  image_url: uploaded.image_url,
                  cloudinary_public_id: uploaded.cloudinary_public_id || null,
                  position: 'center top',
                  isUploading: false,
                }
              : c
          )
          coverRef.current = working
          onCoverPhotosChange?.(working)
          uploadedOk += 1
        } catch (err) {
          const msg = getErrorMessage(err, 'Could not upload cover photo.')
          setErrorMsg(msg)
          toast.error(msg)
          working = coverRef.current.filter((c) => c.id !== item.tempId)
          coverRef.current = working
          onCoverPhotosChange?.(working)
        } finally {
          revokeUrl(item.tempUrl)
        }
      }

      setUploading(false)
      if (uploadedOk > 0) {
        toast.success('Cover couple photo updated!')
      }
    },
    [invitation?.id, onCoverPhotosChange, toast]
  )

  const replaceCoverPhoto = useCallback(
    async (file, index) => {
      if (!invitation?.id || !file) return
      const err = validateGalleryImageFile(file)
      if (err) {
        setErrorMsg(err)
        toast.error(err)
        return
      }
      setErrorMsg('')
      setUploading(true)
      const tempUrl = URL.createObjectURL(file)
      objectUrlsRef.current.add(tempUrl)
      const prevList = [...coverRef.current]

      const optimistic = prevList.map((c, idx) =>
        idx === index ? { ...c, image_url: tempUrl, isUploading: true } : c
      )
      coverRef.current = optimistic
      onCoverPhotosChange?.(optimistic)

      try {
        const uploaded = await uploadImageToEndpoint(file)
        if (!uploaded?.image_url) throw new Error('No image URL returned.')
        const nextList = coverRef.current.map((c, idx) =>
          idx === index
            ? {
                ...c,
                image_url: uploaded.image_url,
                cloudinary_public_id: uploaded.cloudinary_public_id || null,
                isUploading: false,
              }
            : c
        )
        coverRef.current = nextList
        onCoverPhotosChange?.(nextList)
        toast.success('Cover photo replaced!')
      } catch (err) {
        const msg = getErrorMessage(err, 'Could not replace cover photo.')
        setErrorMsg(msg)
        toast.error(msg)
        coverRef.current = prevList
        onCoverPhotosChange?.(prevList)
      } finally {
        revokeUrl(tempUrl)
        setUploading(false)
      }
    },
    [invitation?.id, onCoverPhotosChange, toast]
  )

  const removeCoverPhoto = useCallback(
    (index) => {
      const nextList = coverRef.current.filter((_, idx) => idx !== index)
      coverRef.current = nextList
      onCoverPhotosChange?.(nextList)
      toast.info(nextList.length === 0 ? 'Restored cover couple illustration.' : 'Removed cover photo.')
    },
    [onCoverPhotosChange, toast]
  )

  const swapCoverPhotos = useCallback(() => {
    if (coverRef.current.length < 2) return
    const nextList = [coverRef.current[1], coverRef.current[0]]
    coverRef.current = nextList
    onCoverPhotosChange?.(nextList)
  }, [onCoverPhotosChange])

  const updateCoverPhotoPosition = useCallback(
    (index, position) => {
      const nextList = coverRef.current.map((c, idx) => (idx === index ? { ...c, position } : c))
      coverRef.current = nextList
      onCoverPhotosChange?.(nextList)
    },
    [onCoverPhotosChange]
  )

  const resetToIllustration = useCallback(() => {
    coverRef.current = []
    onCoverPhotosChange?.([])
    toast.info('Restored illustrated couple art on cover.')
  }, [onCoverPhotosChange, toast])

  return {
    coverPhotos,
    uploading,
    errorMsg,
    uploadCoverFiles,
    replaceCoverPhoto,
    removeCoverPhoto,
    swapCoverPhotos,
    updateCoverPhotoPosition,
    resetToIllustration,
  }
}
