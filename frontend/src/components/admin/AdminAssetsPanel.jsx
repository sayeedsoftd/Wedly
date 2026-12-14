import { useCallback, useEffect, useState } from 'react'
import { Edit3, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import api, { getErrorMessage } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { Badge, Button, ConfirmDialog, EmptyState } from '../common/UI'
import { DesignDecorationSvg, WeddingIllustration } from '../invitation/WeddingIllustrations'

const ASSET_CATEGORIES = [
  'Bride and Groom',
  'Wedding Couples',
  'Floral Elements',
  'Backgrounds',
  'Borders',
  'Decorative Objects',
  'Traditional Art',
  'Wedding Icons',
  'Wedding Illustrations',
  'Floral Decorations',
  'Traditional Elements',
  'General Elements',
]

export function AdminAssetsPanel() {
  const toast = useToast()
  const [assets, setAssets] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')

  const [newAsset, setNewAsset] = useState({
    name: '',
    asset_type: 'illustration',
    category: 'Bride and Groom',
    url: '',
    svg_key: '',
    tags: '',
  })
  const [uploading, setUploading] = useState(false)
  const [editingAsset, setEditingAsset] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const loadAssets = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.get('/admin/assets', {
        params: {
          search: search.trim() || undefined,
          category: categoryFilter !== 'all' ? categoryFilter : undefined,
        },
      })
      setAssets(res.data?.data || [])
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load asset library.'))
    } finally {
      setLoading(false)
    }
  }, [search, categoryFilter, toast])

  useEffect(() => {
    loadAssets()
  }, [loadAssets])

  const handleUploadAssetFile = async (file, onUrlReady) => {
    if (!file) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('files', file)
      fd.append('folder', 'wedly/assets')
      fd.append('asset_type', newAsset.asset_type)
      fd.append('category', newAsset.category)
      const res = await api.post('/uploads/images', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const url = res.data?.data?.assets?.[0]?.url
      if (url) {
        onUrlReady(url)
        toast.success('Uploaded to asset storage!')
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Asset upload failed.'))
    } finally {
      setUploading(false)
    }
  }

  const handleCreateAsset = async (e) => {
    e.preventDefault()
    try {
      await api.post('/admin/assets', {
        name: newAsset.name.trim(),
        asset_type: newAsset.asset_type,
        category: newAsset.category,
        url: newAsset.url.trim() || null,
        svg_key: newAsset.svg_key.trim() || null,
        tags_json: newAsset.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      })
      setNewAsset({ name: '', asset_type: 'illustration', category: 'Bride and Groom', url: '', svg_key: '', tags: '' })
      toast.success('Asset added to library!')
      loadAssets()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleSaveEditedAsset = async (e) => {
    e.preventDefault()
    if (!editingAsset) return
    try {
      await api.put(`/admin/assets/${editingAsset.id}`, {
        name: editingAsset.name,
        category: editingAsset.category,
        asset_type: editingAsset.asset_type,
        url: editingAsset.url || null,
        svg_key: editingAsset.svg_key || null,
      })
      setEditingAsset(null)
      toast.success('Asset updated!')
      loadAssets()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleDeleteAsset = async (assetId) => {
    try {
      await api.delete(`/admin/assets/${assetId}`)
      toast.info('Asset deleted from library.')
      loadAssets()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-[#2A1B20]">Illustration &amp; Asset Library</h1>
        <p className="text-sm text-[#6E5A60]">Manage illustrations, backgrounds, borders, traditional motifs, and uploaded visual assets.</p>
      </div>

      {/* ADD NEW ASSET */}
      <form onSubmit={handleCreateAsset} className="rounded-3xl bg-white border border-[#2A1B20]/10 p-6 shadow-card space-y-4 text-xs">
        <h2 className="font-serif text-lg font-semibold text-[#2A1B20]">Add Central Asset / Upload Artwork</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            required
            placeholder="Asset Name *"
            value={newAsset.name}
            onChange={(e) => setNewAsset({ ...newAsset, name: e.target.value })}
            className="px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3]"
          />
          <select
            value={newAsset.category}
            onChange={(e) => setNewAsset({ ...newAsset, category: e.target.value })}
            className="px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3]"
          >
            {ASSET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select
            value={newAsset.asset_type}
            onChange={(e) => setNewAsset({ ...newAsset, asset_type: e.target.value })}
            className="px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3]"
          >
            <option value="illustration">Illustration</option>
            <option value="decoration">Decoration / Border</option>
            <option value="background">Background</option>
            <option value="pattern">Pattern</option>
            <option value="image">Image</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <input
            type="url"
            placeholder="Asset Image URL (or upload below)"
            value={newAsset.url}
            onChange={(e) => setNewAsset({ ...newAsset, url: e.target.value })}
            className="px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3]"
          />
          <input
            placeholder="Tags (comma separated)"
            value={newAsset.tags}
            onChange={(e) => setNewAsset({ ...newAsset, tags: e.target.value })}
            className="px-3.5 py-2 rounded-xl border border-[#2A1B20]/15 bg-[#FBF8F3]"
          />
          <div className="flex gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C6A15B]/50 bg-[#FFF9F1] cursor-pointer hover:border-[#782B3A]">
              <Upload className="w-3.5 h-3.5 text-[#782B3A]" />
              {uploading ? 'Uploading...' : 'Upload'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploading}
                onChange={(e) => handleUploadAssetFile(e.target.files?.[0], (url) => setNewAsset((prev) => ({ ...prev, url })))}
              />
            </label>
            <Button type="submit" size="sm" className="flex-1"><Plus className="w-3.5 h-3.5" /> Add Asset</Button>
          </div>
        </div>
      </form>

      {/* FILTER BAR */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-[#7A5C66] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Search assets..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-full border border-[#2A1B20]/15 bg-white text-xs"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-4 py-2 rounded-full border border-[#2A1B20]/15 bg-white text-xs font-medium"
        >
          <option value="all">All Asset Categories</option>
          {ASSET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {/* ASSETS GRID */}
      {loading ? (
        <div className="p-8 text-center text-xs text-[#7A5C66]">Loading assets...</div>
      ) : assets.length === 0 ? (
        <EmptyState title="No assets found" description="Upload artwork or clear your asset search filters." />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {assets.map((asset) => (
            <div key={asset.id} className="rounded-2xl bg-white border border-[#2A1B20]/10 p-3.5 shadow-card flex flex-col justify-between gap-3">
              <div className="h-28 rounded-xl bg-[#FFF9F1] border border-[#C6A15B]/30 flex items-center justify-center overflow-hidden p-2">
                {asset.url ? (
                  <img src={asset.url} alt={asset.name} className="w-full h-full object-contain" />
                ) : asset.asset_type === 'illustration' && asset.svg_key ? (
                  <WeddingIllustration scene={asset.svg_key} className="w-20 h-20" />
                ) : asset.svg_key ? (
                  <DesignDecorationSvg svgKey={asset.svg_key} className="w-16 h-16" />
                ) : (
                  <span className="text-[11px] text-[#7A5C66]">No Preview</span>
                )}
              </div>
              <div className="space-y-1">
                <p className="font-serif text-sm font-bold text-[#2A1B20] truncate">{asset.name}</p>
                <div className="flex flex-wrap gap-1">
                  <Badge>{asset.category}</Badge>
                  <Badge variant="default">{asset.asset_type}</Badge>
                </div>
              </div>
              <div className="flex justify-end gap-1.5 pt-1 border-t border-[#2A1B20]/6">
                <button type="button" onClick={() => setEditingAsset({ ...asset })} className="p-1.5 rounded-lg hover:bg-[#F3E5C9]/60 text-[#6D1A36]" title="Edit / Replace">
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => setConfirmDelete(asset)} className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600" title="Delete Asset">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* EDIT / REPLACE ASSET MODAL */}
      {editingAsset && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={() => setEditingAsset(null)}>
          <form onSubmit={handleSaveEditedAsset} className="bg-white rounded-3xl max-w-md w-full p-6 shadow-editorial space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-[#2A1B20]">Edit / Replace Asset</h3>
              <button type="button" onClick={() => setEditingAsset(null)}><X className="w-5 h-5" /></button>
            </div>
            <input
              required
              value={editingAsset.name}
              onChange={(e) => setEditingAsset({ ...editingAsset, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-[#2A1B20]/15"
              placeholder="Asset Name"
            />
            <select
              value={editingAsset.category}
              onChange={(e) => setEditingAsset({ ...editingAsset, category: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-[#2A1B20]/15"
            >
              {ASSET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input
              type="url"
              value={editingAsset.url || ''}
              onChange={(e) => setEditingAsset({ ...editingAsset, url: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-[#2A1B20]/15"
              placeholder="Image URL"
            />
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C6A15B]/50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Replace via Upload
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleUploadAssetFile(e.target.files?.[0], (url) => setEditingAsset((prev) => ({ ...prev, url })))}
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingAsset(null)}>Cancel</Button>
              <Button type="submit" size="sm">Save Asset</Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDelete !== null}
        title="Delete Asset?"
        description={`Remove "${confirmDelete?.name}" from the central asset library?`}
        confirmLabel="Delete Asset"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          const id = confirmDelete.id
          setConfirmDelete(null)
          handleDeleteAsset(id)
        }}
      />
    </div>
  )
}
