'use client'

import { useEffect, useMemo, useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Heart, Stack as Layers, CircleNotch as Loader2, Palette, Plus, PencilSimple, Gear as Settings, Upload, X, Trash as Trash2, Video, Check, CaretLeft, CaretRight, Circle, FolderSimple, Eye, EyeSlash, ImageSquare, ArrowsOut as Expand, ArrowsIn as Collapse } from "@phosphor-icons/react"
import { useParams } from 'next/navigation'
import Image from 'next/image'
import { transformGalleryResponse } from '@/lib/gallery/transform'
import { cn } from '@/lib/utils'
import GalleryTopNav from '@/components/ui/GalleryTopNav'
import GalleryDesignTab from '@/components/gallery/GalleryDesignTab'
import GallerySettingsTab from '@/components/gallery/GallerySettingsTab'
import GalleryActivityTab from '@/components/gallery/GalleryActivityTab'
import PhotoUploader from '@/components/admin/PhotoUploader'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { isPortfolioPhotoIncluded, type PortfolioMode, type SelectionOverride } from '@/lib/portfolio/gallery-selection'
import { SelectCompat } from '@/components/ui/select-compat';
import { useTrackRecentAccess } from '@/hooks/useTrackRecentAccess';

interface GalleryCollection {
  id: string
  galleryId: string
  title: string
  description: string | null
  sortOrder: number
  photo_count?: number
  portfolioSelection?: SelectionOverride
  createdAt: string
}

interface GalleryPhoto {
  id: string
  galleryId: string
  collectionId: string | null
  filename: string
  originalUrl: string
  displayUrl: string
  thumbnailUrl: string
  mimeType: string
  duration: number | null
  videoCodec: string | null
  audioCodec: string | null
  sortOrder: number
  isHidden: boolean
  portfolioSelection?: SelectionOverride
  isFavorite: boolean
  isSelected: boolean
  createdAt: string
  updatedAt: string
}

const EMPTY_GALLERY_PHOTOS: GalleryPhoto[] = []

interface GalleryData {
  id: string
  title: string
  description?: string | null
  category?: string | null
  slug: string
  status: string
  coverPhotoId?: string | null
  portfolioPublishMode?: PortfolioMode
  allowDownloads?: boolean
  allowFavorites?: boolean
  allowSelections?: boolean
  focal_point?: Record<string, unknown>
  photos: GalleryPhoto[]
  collections: GalleryCollection[]
  [key: string]: unknown
}

const tabs = [
  { id: 'photos', label: 'Photos & Videos', icon: <Layers className="h-4 w-4" /> },
  { id: 'design', label: 'Design', icon: <Palette className="h-4 w-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
  { id: 'activity', label: 'Activity', icon: <Heart className="h-4 w-4" /> },
]

export default function GalleryWorkspacePage() {
  const { id } = useParams<{ id: string }>()
  const [activeTab, setActiveTab] = useState<string>('photos')
  const [activeCollectionId, setActiveCollectionId] = useState<string>('__all__')
  const [thumbnailSize, setThumbnailSize] = useState<'compact' | 'comfortable' | 'large'>('comfortable')
  const [thumbnailFit, setThumbnailFit] = useState<'cover' | 'contain'>('cover')
  const [focusMode, setFocusMode] = useState(false)
  const [uploadTrigger, setUploadTrigger] = useState(0)
  const [savingPortfolio, setSavingPortfolio] = useState(false)
  const [gallery, setGallery] = useState<GalleryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [creatingCollection, setCreatingCollection] = useState(false)
  const [collectionTitle, setCollectionTitle] = useState('')
  const [editingCollectionId, setEditingCollectionId] = useState<string | null>(null)
  const [editingCollectionTitle, setEditingCollectionTitle] = useState('')
  const [savingCollection, setSavingCollection] = useState(false)
  const [selectedPhotos, setSelectedPhotos] = useState<Set<string>>(new Set())
  const [bulkSelectMode, setBulkSelectMode] = useState(false)
  const [photoFilter, setPhotoFilter] = useState<'all' | 'included' | 'not-included' | 'published'>('all')
  const [previewPhotoId, setPreviewPhotoId] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<'custom' | 'filename_asc' | 'filename_desc' | 'date_taken_new' | 'date_taken_old' | 'date_uploaded_new' | 'date_uploaded_old' | 'random'>('custom')
  const [showCollectionPicker, setShowCollectionPicker] = useState(false)
  const [moveDestination, setMoveDestination] = useState<string | null>(null)
  const [draggedPhotoId, setDraggedPhotoId] = useState<string | null>(null)

  // Track recent access
  useTrackRecentAccess("galleries", id || "");

  useEffect(() => {
    const savedSize = window.localStorage.getItem('gallery-thumbnail-size')
    if (savedSize === 'compact' || savedSize === 'comfortable' || savedSize === 'large') setThumbnailSize(savedSize)
  }, [])

  useEffect(() => {
    if (!focusMode) return
    const handleEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setFocusMode(false) }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [focusMode])

  const refreshGallery = useCallback(async () => {
    const response = await fetch(`/api/galleries/${id}`, { cache: 'no-store' })
    if (!response.ok) throw new Error('Failed to refresh gallery')
    const rawData = await response.json() as Record<string, unknown>
    const transformed = transformGalleryResponse(rawData)
    setGallery({
      ...(transformed.gallery || {}),
      photos: Array.isArray(transformed.photos) ? transformed.photos : [],
      collections: Array.isArray(transformed.collections) ? transformed.collections : [],
      approval: transformed.approval || null,
      presets: Array.isArray(transformed.presets) ? transformed.presets : [],
      watermark: transformed.watermark || null,
    } as unknown as GalleryData)
  }, [id])

  useEffect(() => {
    const fetchGallery = async () => {
      try {
        setLoading(true)
        await refreshGallery()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load gallery')
      } finally {
        setLoading(false)
      }
    }

    void fetchGallery()
  }, [refreshGallery])

  const handlePhotoToggle = (photoId: string) => {
    setSelectedPhotos((prev) => {
      const next = new Set(prev)
      if (next.has(photoId)) {
        next.delete(photoId)
      } else {
        next.add(photoId)
      }
      return next
    })
  }

  const handleSelectAll = () => {
    if (selectedPhotos.size === (gallery?.photos?.length || 0)) {
      setSelectedPhotos(new Set())
    } else {
      const photoIds = new Set((gallery?.photos || []).map(p => p.id))
      setSelectedPhotos(photoIds)
    }
  }

  const handleMoveToCollection = async (collectionId: string | null) => {
    if (selectedPhotos.size === 0) return
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}/photos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoIds: Array.from(selectedPhotos), collectionId }),
      })
      const body = await response.json().catch(() => null) as { error?: string } | null
      if (!response.ok) throw new Error(body?.error || 'Unable to move selected items')
      setSelectedPhotos(new Set())
      setBulkSelectMode(false)
      setShowCollectionPicker(false)
      setMoveDestination(null)
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to move photos')
    }
  }
  const handleDropPhotoIntoCollection = async (photoId: string, collectionId: string | null) => {
    setDraggedPhotoId(null)
    const photo = gallery?.photos.find((item) => item.id === photoId)
    if (!photo || photo.collectionId === collectionId) return
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}/photos`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ photoId, collectionId }) })
      if (!response.ok) throw new Error('Unable to move photo to this set')
      await refreshGallery()
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to move photo') }
  }

  const handleSaveCollection = async (collectionId: string) => {
    const title = editingCollectionTitle.trim()
    if (!title || savingCollection) return
    setSavingCollection(true)
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}/collections`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collectionId, title }),
      })
      const body = await response.json().catch(() => null) as { error?: string } | null
      if (!response.ok) throw new Error(body?.error || 'Unable to rename set')
      setEditingCollectionId(null)
      setEditingCollectionTitle('')
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to rename set')
    } finally {
      setSavingCollection(false)
    }
  }

  const handleDeleteCollection = async (collectionId: string, title: string) => {
    if (!confirm(`Delete "${title}"? Its photos will be moved to Unassigned, not deleted.`)) return
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}/collections`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collectionId }),
      })
      const body = await response.json().catch(() => null) as { error?: string } | null
      if (!response.ok) throw new Error(body?.error || 'Unable to delete set')
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete set')
    }
  }

  const handleCreateCollection = async () => {
    const title = collectionTitle.trim()

    if (!title || creatingCollection) return

    setCreatingCollection(true)
    setError(null)

    try {
      const response = await fetch(`/api/galleries/${id}/collections`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title,
        }),
      })

      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(body?.error || 'Unable to create collection')
      }

      setCollectionTitle('')
      await refreshGallery()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create collection'
      )
    } finally {
      setCreatingCollection(false)
    }
  }
  const collectionSelectionById = useMemo(
    () => new Map((gallery?.collections || []).map((item) => [item.id, item.portfolioSelection])),
    [gallery?.collections],
  )
  useEffect(() => {
    if (!loading && activeTab === 'photos' && window.location.hash === '#portfolio-curation') {
      document.getElementById('portfolio-curation')?.scrollIntoView()
    }
  }, [activeTab, loading])

  const portfolioMode = gallery?.portfolioPublishMode ?? 'none'
  const isPortfolioIncluded = useCallback((photo: GalleryPhoto) => (
    isPortfolioPhotoIncluded(
      portfolioMode,
      photo.collectionId ? collectionSelectionById.get(photo.collectionId) : undefined,
      photo.portfolioSelection,
    )
  ), [collectionSelectionById, portfolioMode])

  const savePortfolioSelection = async (resource: '' | '/photos' | '/collections', values: Record<string, unknown>) => {
    if (savingPortfolio) return
    setSavingPortfolio(true)
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}${resource}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(body?.error || 'Unable to update portfolio selection')
      }
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update portfolio selection')
    } finally {
      setSavingPortfolio(false)
    }
  }

  const updatePortfolioSelection = (photoIds: string[], selection: SelectionOverride) =>
    savePortfolioSelection('/photos', { photoIds, portfolioSelection: selection })

  const handlePortfolioToggle = (photo: GalleryPhoto) =>
    updatePortfolioSelection([photo.id], isPortfolioIncluded(photo) ? 'exclude' : 'include')

  const handleToggleHidden = async (photoId: string, isHidden: boolean) => {
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}/photos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoId, isHidden: !isHidden }),
      })
      if (!response.ok) throw new Error('Unable to update photo visibility')
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update photo')
    }
  }

  const handleBulkVisibility = async (isHidden: boolean) => {
    if (!selectedPhotos.size) return
    setError(null)
    try {
      const responses = await Promise.all(Array.from(selectedPhotos).map((photoId) => fetch(`/api/galleries/${id}/photos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoId, isHidden }),
      })))
      if (responses.some((response) => !response.ok)) throw new Error('Unable to update all selected items')
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update selected item visibility')
    }
  }

  const handleSetCover = async () => {
    if (!canSetCover) return
    const [photoId] = Array.from(selectedPhotos)
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}/photos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoId, isCover: true }),
      })
      if (!response.ok) throw new Error('Unable to set gallery cover')
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to set gallery cover')
    }
  }

  const handleDeletePhotos = async () => {
    if (selectedPhotos.size === 0) return
    if (!confirm(`Delete ${selectedPhotos.size} photo(s)?`)) return
    
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}/photos`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoIds: Array.from(selectedPhotos) }),
      })
      if (!response.ok) throw new Error('Unable to delete selected items')
      setSelectedPhotos(new Set())
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete photos')
    }
  }

  const handlePublish = async () => {
    setPublishing(true)
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publish: gallery?.status !== 'published' }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(body?.error || 'Unable to update gallery status')
      }
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update gallery status')
    } finally {
      setPublishing(false)
    }
  }

  // Helper to determine media type
  const getMediaType = (photo: GalleryPhoto): 'image' | 'video' => {
    if (photo.mimeType?.startsWith('video/')) return 'video'
    if (photo.duration !== null) return 'video'
    return 'image'
  }

  // Format duration in seconds to readable format
  const formatDuration = (duration: number | null): string => {
    if (!duration) return ''
    const minutes = Math.floor(duration / 60)
    const seconds = duration % 60
    if (minutes > 0) {
      return `${minutes}:${seconds.toString().padStart(2, '0')}`
    }
    return `${seconds}s`
  }

  const collectionPhotos = gallery?.photos ?? EMPTY_GALLERY_PHOTOS

  const filteredPhotos = useMemo(() => collectionPhotos.filter((photo) => {
    if (photoFilter === 'included') return isPortfolioIncluded(photo)
    if (photoFilter === 'not-included') return !isPortfolioIncluded(photo)
    if (photoFilter === 'published') return gallery?.status === 'published' && isPortfolioIncluded(photo) && !photo.isHidden
    return true
  }), [collectionPhotos, photoFilter, gallery?.status, isPortfolioIncluded])

  const photoGroups = useMemo(() => {
    const visibleByCollection = new Map<string | null, GalleryPhoto[]>()
    const shouldInclude = (photo: GalleryPhoto) => {
      if (photoFilter === 'included') return isPortfolioIncluded(photo)
      if (photoFilter === 'not-included') return !isPortfolioIncluded(photo)
      if (photoFilter === 'published') return gallery?.status === 'published' && isPortfolioIncluded(photo) && !photo.isHidden
      return true
    }

    for (const photo of collectionPhotos) {
      if (!shouldInclude(photo)) continue
      const group = visibleByCollection.get(photo.collectionId) ?? []
      group.push(photo)
      visibleByCollection.set(photo.collectionId, group)
    }

    return [
      { id: '__unassigned__', title: 'Unassigned', photos: visibleByCollection.get(null) ?? [] },
      ...(gallery?.collections || []).map((item) => ({
        id: item.id,
        title: item.title,
        photos: visibleByCollection.get(item.id) ?? [],
      })),
    ]
  }, [collectionPhotos, gallery?.collections, gallery?.status, isPortfolioIncluded, photoFilter])

  const selectedPhotoRecords = (gallery?.photos || []).filter((photo) => selectedPhotos.has(photo.id))
  const allSelectedHidden = selectedPhotoRecords.length > 0 && selectedPhotoRecords.every((photo) => photo.isHidden)
  const canSetCover = selectedPhotoRecords.length === 1 && getMediaType(selectedPhotoRecords[0]) === 'image'

  const previewPhoto = filteredPhotos.find((photo) => photo.id === previewPhotoId) || gallery?.photos.find((photo) => photo.id === previewPhotoId) || null
  const previewIndex = previewPhoto ? filteredPhotos.findIndex((photo) => photo.id === previewPhoto.id) : -1
  const goToPreview = (direction: -1 | 1) => {
    if (!filteredPhotos.length || previewIndex < 0) return
    const nextIndex = (previewIndex + direction + filteredPhotos.length) % filteredPhotos.length
    setPreviewPhotoId(filteredPhotos[nextIndex].id)
  }

  useEffect(() => {
    if (!previewPhotoId) return
    const handlePreviewKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreviewPhotoId(null)
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setPreviewPhotoId((current) => {
          const currentIndex = filteredPhotos.findIndex((photo) => photo.id === current)
          if (currentIndex < 0 || !filteredPhotos.length) return current
          return filteredPhotos[(currentIndex - 1 + filteredPhotos.length) % filteredPhotos.length].id
        })
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        setPreviewPhotoId((current) => {
          const currentIndex = filteredPhotos.findIndex((photo) => photo.id === current)
          if (currentIndex < 0 || !filteredPhotos.length) return current
          return filteredPhotos[(currentIndex + 1) % filteredPhotos.length].id
        })
      }
    }
    document.addEventListener('keydown', handlePreviewKeys)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handlePreviewKeys)
      document.body.style.overflow = ''
    }
  }, [previewPhotoId, filteredPhotos])

  if (loading) {
    return (
      <div className="min-h-screen">
        <main className="p-4 md:p-6 lg:p-8">
          <div role="status" aria-label="Loading gallery" className="space-y-6">
            <span className="sr-only">Loading gallery…</span>
            <div className="ui-card p-6">
              <div className="h-3 w-20 animate-pulse rounded-full bg-muted" />
              <div className="mt-4 h-7 w-64 max-w-full animate-pulse rounded-lg bg-muted" />
              <div className="mt-2 h-4 w-96 max-w-full animate-pulse rounded-lg bg-muted" />
            </div>
            <div className="flex gap-2 border-b pb-3">{[0, 1, 2, 3].map((item) => <div key={item} className="h-10 w-24 animate-pulse rounded-lg bg-muted" />)}</div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((item) => <div key={item} className="aspect-square animate-pulse rounded-xl bg-muted" />)}</div>
          </div>
        </main>
      </div>
    )
  }

  if (error && !gallery) {
    return (
      <div className="min-h-screen">
        <main className="p-4 md:p-6 lg:p-8">
          <div className="ui-card p-6">
            <div className="ui-alert ui-alert-error">
              <p>{error}</p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  if (!gallery) {
    return (
      <div className="min-h-screen">
        <main className="p-4 md:p-6 lg:p-8">
          <div className="ui-card p-6">
            <p className="ui-eyebrow">Gallery Tools</p>
            <h1 className="ui-page-title">No gallery data available</h1>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className={cn('min-h-screen bg-background', focusMode && 'fixed inset-0 z-40 overflow-y-auto')}>
      <main className="p-3 sm:p-4 md:p-5 lg:p-6">
          {/* HEADER */}
          {!focusMode && <header className="mb-4">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="ui-eyebrow">Gallery Tools</p>
                <h1 className="ui-page-title truncate">{gallery.title}</h1>
                <p className="ui-body text-[var(--color-text-muted)]">
                  {gallery.category || 'Client gallery'}{gallery.slug ? ` · /${gallery.slug}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {gallery.slug && (
                  <a
                    href={`/Portal/g/${gallery.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="gallery-btn gallery-btn-secondary"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Preview
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setUploadTrigger((trigger) => trigger + 1)}
                  disabled={false}
                  className="gallery-btn gallery-btn-primary"
                >
                  <Upload className="w-4 h-4" />
                  Upload Photos
                </button>
                <button
                  type="button"
                  onClick={() => void handlePublish()}
                  disabled={publishing}
                  className="gallery-btn gallery-btn-secondary"
                >
                  {publishing && <Loader2 className="w-4 h-4 animate-spin" />}
                  {gallery.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
                <span className="ui-meta">
                  {gallery.status} · {gallery.photos?.length || 0} items
                </span>
              </div>
            </div>
          </header>}

          {/* TABS */}
          {!focusMode && <GalleryTopNav
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />}

          {/* ERROR ALERT */}
          {error && (
            <div className="mt-6 ui-alert ui-alert-error flex items-start gap-3">
              <div className="flex-1">
                <p className="text-sm">{error}</p>
              </div>
              <button
                onClick={() => setError(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB CONTENT */}
          <div className={cn(focusMode ? 'mt-0' : 'mt-4')}>
            {/* PHOTOS TAB */}
            {activeTab === 'photos' && (
              <section className="os-reveal space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{gallery.photos.length} media items</span>
                  {focusMode && <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setUploadTrigger((trigger) => trigger + 1)} className="inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm text-foreground hover:bg-muted" aria-label="Upload gallery media">
                      <Upload className="h-4 w-4" />Upload
                    </button>
                    <button type="button" onClick={() => setFocusMode(false)} className="inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm text-foreground hover:bg-muted" aria-label="Exit media focus mode">
                      <Collapse className="h-4 w-4" />Exit focus
                    </button>
                  </div>}
                </div>
                <PhotoUploader
                  galleryId={id}
                  onUploadComplete={() => {
                    refreshGallery()
                  }}
                  triggerUpload={uploadTrigger}
                  compact={focusMode}
                />

                {/* COMPACT BULK-ACTION TOOLBAR */}
                {selectedPhotos.size > 0 && (
                  <div className="sticky top-2 z-10 ui-card flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border-subtle)] px-3 py-2 shadow-sm">
                    <span className="shrink-0 text-xs font-semibold tabular-nums">
                      {selectedPhotos.size} selected
                    </span>
                    <div className="flex min-w-0 flex-wrap items-center gap-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" variant="ghost" size="sm" className="min-h-10" disabled={savingPortfolio || portfolioMode === 'off'}>
                            Portfolio
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => void updatePortfolioSelection(Array.from(selectedPhotos), 'include')}>Include selected media</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => void updatePortfolioSelection(Array.from(selectedPhotos), 'exclude')}>Exclude selected media</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => void updatePortfolioSelection(Array.from(selectedPhotos), 'inherit')}>Follow set or gallery</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCollectionPicker(true)
                          setMoveDestination(null)
                        }}
                        aria-label="Move selected items to a set"
                        title="Move to set"
                        className="rounded-lg p-2 transition hover:bg-[var(--color-bg-soft)]"
                      >
                        <FolderSimple className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSetCover()}
                        disabled={!canSetCover}
                        aria-label="Set selected image as gallery cover"
                        title={canSetCover ? 'Set as cover' : 'Select exactly one image to set as cover'}
                        className="rounded-lg p-2 transition hover:bg-[var(--color-bg-soft)] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ImageSquare className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleBulkVisibility(!allSelectedHidden)}
                        aria-label={allSelectedHidden ? 'Show selected items in gallery' : 'Hide selected items from gallery'}
                        title={allSelectedHidden ? 'Show in gallery' : 'Hide from gallery'}
                        className="rounded-lg p-2 transition hover:bg-[var(--color-bg-soft)]"
                      >
                        {allSelectedHidden ? <Eye className="h-4 w-4" /> : <EyeSlash className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeletePhotos()}
                        aria-label="Delete selected items"
                        title="Delete"
                        className="rounded-lg p-2 text-destructive transition hover:bg-[var(--color-bg-soft)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <span className="mx-1 h-5 w-px bg-[var(--color-border-subtle)]" />
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPhotos(new Set())
                          setBulkSelectMode(false)
                        }}
                        aria-label="Exit selection mode"
                        title="Clear selection"
                        className="rounded-lg p-2 transition hover:bg-[var(--color-bg-soft)]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* MOVE DIALOG */}
                {showCollectionPicker && selectedPhotos.size > 0 && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-bg-overlay)]">
                    <div className="ui-modal bg-[var(--color-bg-card)] rounded-2xl p-6 w-full max-w-md">
                      <div className="mb-4">
                        <p className="font-medium">
                          Move {selectedPhotos.size} selected item{selectedPhotos.size !== 1 ? 's' : ''} to:
                        </p>
                      </div>
                      <div className="space-y-3">
                        <label className="flex items-center space-x-3">
                          <input
                            type="radio"
                            name="move-destination"
                            value="null"
                            checked={moveDestination === null}
                            onChange={() => setMoveDestination(null)}
                            className="w-4 h-4 accent-[var(--color-accent)] border-[var(--color-border-subtle)]"
                          />
                          <span>All Photos (no collection)</span>
                        </label>
                        {gallery.collections?.map((coll) => (
                          <label key={coll.id} className="flex items-center space-x-3">
                            <input
                              type="radio"
                              name="move-destination"
                              value={coll.id}
                              checked={moveDestination === coll.id}
                              onChange={() => setMoveDestination(coll.id)}
                              className="w-4 h-4 accent-[var(--color-accent)] border-[var(--color-border-subtle)]"
                            />
                            <span className="flex-1">
                              {coll.title}
                            </span>
                            <span className="ui-meta">
                              {coll.photo_count || 0} items
                            </span>
                          </label>
                        ))}
                      </div>
                      <div className="mt-4 flex justify-end space-x-3">
                        <button
                          onClick={() => {
                            setShowCollectionPicker(false)
                            setMoveDestination(null)
                          }}
                          className="px-4 py-2 ui-button ui-button-secondary"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => {
                            handleMoveToCollection(moveDestination)
                            setShowCollectionPicker(false)
                            setMoveDestination(null)
                          }}
                          className="px-4 py-2 ui-button ui-button-primary"
                        >
                          Move items
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <section id="portfolio-curation" aria-labelledby="portfolio-curation-title" className="flex scroll-mt-20 flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 id="portfolio-curation-title" className="text-sm font-semibold">Portfolio curation</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {portfolioMode === 'off'
                        ? 'Choose an inclusion option to restore your saved set and media selections.'
                        : 'Choose sets below or select individual photos and videos and open Portfolio.'}
                    </p>
                  </div>
                  <SelectCompat
                    aria-label="Gallery portfolio inclusion"
                    value={portfolioMode}
                    onChange={(event) => void savePortfolioSelection('', { portfolioPublishMode: event.target.value })}
                    className="min-h-11 w-full sm:w-60"
                    disabled={savingPortfolio}
                  >
                    {portfolioMode === 'none' && <option value="none">Choose portfolio inclusion</option>}
                    <option value="selected">Selected sets and media</option>
                    <option value="all">Entire gallery</option>
                    <option value="off">Hidden from portfolio</option>
                  </SelectCompat>
                </section>

                {/* PHOTOS GRID */}
                <section className="space-y-3">
                  <div className="flex flex-col gap-3 border-b border-border/70 pb-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-base font-semibold">Photos & Videos</h2>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <label className="sr-only" htmlFor="gallery-thumbnail-size">Thumbnail size</label>
                      <SelectCompat
                        id="gallery-thumbnail-size"
                        value={thumbnailSize}
                        onChange={(event) => {
                          const size = event.target.value as typeof thumbnailSize
                          setThumbnailSize(size)
                          window.localStorage.setItem('gallery-thumbnail-size', size)
                        }}
                        className="gallery-input h-9 w-auto text-sm"
                        aria-label="Thumbnail size"
                      >
                        <option value="compact">Compact thumbnails</option>
                        <option value="comfortable">Medium thumbnails</option>
                        <option value="large">Large thumbnails</option>
                      </SelectCompat>
                      <button
                        type="button"
                        onClick={() => setFocusMode((enabled) => !enabled)}
                        className="inline-flex h-9 items-center gap-2 rounded-md px-2 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={focusMode ? 'Exit media focus mode' : 'Enter media focus mode'}
                        title={focusMode ? 'Exit focus mode (Esc)' : 'Focus on media'}
                      >
                        {focusMode ? <Collapse className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
                        <span className="hidden sm:inline">{focusMode ? 'Exit focus' : 'Focus'}</span>
                      </button>
                      <SelectCompat
                        value={thumbnailFit}
                        onChange={(event) => setThumbnailFit(event.target.value as typeof thumbnailFit)}
                        className="gallery-input h-9 w-auto text-sm"
                        aria-label="Thumbnail crop"
                      >
                        <option value="cover">Fill frame</option>
                        <option value="contain">Fit full image</option>
                      </SelectCompat>
                      <SelectCompat
                        value={photoFilter}
                        onChange={(e) => setPhotoFilter(e.target.value as typeof photoFilter)}
                        aria-label="Filter gallery media"
                        className="gallery-input text-sm py-2"
                      >
                        <option value="all">All media</option>
                        <option value="included">In portfolio</option>
                        <option value="not-included">Not selected</option>
                        <option value="published">In published gallery</option>
                      </SelectCompat>
                      {bulkSelectMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setBulkSelectMode(false)
                            setSelectedPhotos(new Set())
                          }}
                          aria-label="Exit selection mode"
                          title="Exit selection mode"
                          className="rounded-lg border border-[var(--color-border-subtle)] p-2 text-[var(--color-text-muted)] transition hover:bg-[var(--color-bg-soft)]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                      <SelectCompat
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                        className="gallery-input text-sm py-2"
                      >
                        <option value="custom">Custom Order</option>
                        <option value="filename_asc">Filename A–Z</option>
                        <option value="filename_desc">Filename Z–A</option>
                        <option value="date_uploaded_new">Uploaded (newest)</option>
                        <option value="date_uploaded_old">Uploaded (oldest)</option>
                      </SelectCompat>
                      {bulkSelectMode && <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-soft)] cursor-pointer transition text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={selectedPhotos.size === (gallery?.photos?.length || 0) && (gallery?.photos?.length || 0) > 0}
                          ref={(el) => {
                            if (el) {
                              el.indeterminate = selectedPhotos.size > 0 && selectedPhotos.size < (gallery?.photos?.length || 0)
                            }
                          }}
                          onChange={() => handleSelectAll()}
                          className="w-4 h-4 rounded border-[var(--color-border-subtle)] accent-[var(--color-accent)] cursor-pointer"
                        />
                        <span>Select All</span>
                      </label>}
                    </div>
                  </div>

                  {photoGroups.length > 0 ? (
                    <div className="space-y-5">
                      <nav aria-label="Gallery sets" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/60 pb-3">
                        <button type="button" onClick={() => setActiveCollectionId('__all__')} aria-pressed={activeCollectionId === '__all__'} className={cn('text-sm transition-colors', activeCollectionId === '__all__' ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}>All media</button>
                        {photoGroups.map((group) => <div key={group.id} className="flex items-center gap-1">
                          <button type="button" onClick={() => setActiveCollectionId(group.id)} aria-pressed={activeCollectionId === group.id} className={cn('text-sm transition-colors', activeCollectionId === group.id ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}>{group.title}<span className="ml-1.5 text-xs text-muted-foreground">{group.photos.length}</span></button>
                          {group.id !== '__unassigned__' && <>
                            <button type="button" onClick={() => { setEditingCollectionId(group.id); setEditingCollectionTitle(group.title) }} aria-label={`Rename ${group.title}`} title={`Rename ${group.title}`} className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"><PencilSimple className="h-3.5 w-3.5" /></button>
                            <button type="button" onClick={() => { const collection = gallery.collections.find((item) => item.id === group.id); if (collection) void handleDeleteCollection(collection.id, collection.title) }} aria-label={`Delete ${group.title}`} title={`Delete ${group.title}`} className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                          </>}
                        </div>)}
                        <div className="ml-auto flex min-w-0 items-center gap-2">
                          <input id="new-collection-input" value={collectionTitle} onChange={(event) => setCollectionTitle(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void handleCreateCollection() }} placeholder="New set" aria-label="New set name" className="gallery-input h-9 w-32 sm:w-40" />
                          <button type="button" onClick={() => void handleCreateCollection()} disabled={creatingCollection || !collectionTitle.trim()} aria-label="Create set" title="Create set" className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"><Plus className="h-4 w-4" /></button>
                        </div>
                      </nav>
                      {photoGroups.filter((group) => activeCollectionId === '__all__' || group.id === activeCollectionId).map((group) => (
                        <section key={group.id} onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move' }} onDrop={(event) => { event.preventDefault(); const photoId = event.dataTransfer.getData('text/plain') || draggedPhotoId; if (photoId) void handleDropPhotoIntoCollection(photoId, group.id === '__unassigned__' ? null : group.id) }} className={cn('border-b border-border/40 pb-4 transition-colors', draggedPhotoId && 'border-dashed border-primary/60')}>
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-medium">{group.title}</h3><p className="text-xs text-[var(--color-text-muted)]">{group.photos.length} {group.photos.length === 1 ? 'item' : 'items'} · Drop media here to move</p></div>{draggedPhotoId && <span className="text-xs text-[var(--color-accent)]">Drop to move</span>}
                            {group.id !== '__unassigned__' && (
                              <SelectCompat
                                aria-label={`Portfolio inclusion for ${group.title}`}
                                value={collectionSelectionById.get(group.id) ?? 'inherit'}
                                onChange={(event) => void savePortfolioSelection('/collections', {
                                  collectionId: group.id,
                                  portfolioSelection: event.target.value,
                                })}
                                className="min-h-11 w-auto max-w-full"
                                disabled={savingPortfolio || portfolioMode === 'off'}
                              >
                                <option value="inherit">Follow gallery</option>
                                <option value="include">Include set</option>
                                <option value="exclude">Exclude set</option>
                              </SelectCompat>
                            )}
                          </div>
                          {group.photos.length > 0 ? (
                    <div className={cn(
                      'admin-media-grid grid',
                      thumbnailSize === 'compact' && 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 2xl:grid-cols-12',
                      thumbnailSize === 'comfortable' && 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8',
                      thumbnailSize === 'large' && 'grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6',
                    )}>
                      {group.photos.map((photo) => {
                        const mediaType = getMediaType(photo)
                        
                        const isSelected = selectedPhotos.has(photo.id)

                        return (
                          <div
                            key={photo.id}
                            draggable
                            onDragStart={(event) => {
                              event.dataTransfer.effectAllowed = 'move'
                              event.dataTransfer.setData('text/plain', photo.id)
                              setDraggedPhotoId(photo.id)
                            }}
                            onDragEnd={() => setDraggedPhotoId(null)}
                            className={cn(
                              'group relative aspect-square overflow-hidden rounded-sm transition-colors',
                              isSelected && 'ring-2 ring-[var(--color-accent)] ring-offset-2 ring-offset-[var(--color-bg)]'
                            )}
                          >
                            {/* Small, neutral selector: nothing is selected until the user clicks it. */}
                            <button
                              type="button"
                              onClick={() => {
                                setBulkSelectMode(true)
                                handlePhotoToggle(photo.id)
                              }}
                              aria-label={`${isSelected ? 'Deselect' : 'Select'} ${photo.filename}`}
                              aria-pressed={isSelected}
                              title={isSelected ? 'Deselect item' : 'Select item'}
                              className={cn(
                                'absolute right-2 top-2 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-white/80 shadow-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                                'opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100',
                                isSelected && 'opacity-100',
                                isSelected ? 'bg-[var(--color-accent)] text-white' : 'bg-black/55 text-white hover:bg-black/80'
                              )}
                            >
                              {isSelected ? <Check className="h-3.5 w-3.5" weight="bold" /> : <Circle className="h-3.5 w-3.5" weight="regular" />}
                            </button>

                            {/* MEDIA DISPLAY */}
                            <button
                              type="button"
                              onClick={() => setPreviewPhotoId(photo.id)}
                              aria-label={`Preview ${photo.filename}`}
                              className="absolute inset-0 z-[1] cursor-zoom-in"
                            />
                            {mediaType === 'video' ? (
                              <div className="relative w-full h-full">
                                <video
                                  src={photo.displayUrl || photo.originalUrl}
                                  className="h-full w-full object-contain"
                                  poster={photo.thumbnailUrl || undefined}
                                  preload="none"
                                />
                                {/* Video Icon Overlay */}
                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
                                  <Video className="w-8 h-8 text-white" />
                                </div>
                                {/* Duration Badge */}
                                {photo.duration && (
                                  <div className="pointer-events-none absolute bottom-2 right-2 rounded bg-[var(--color-bg-overlay)] px-2 py-1 text-[10px] text-white">
                                    {formatDuration(photo.duration)}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <Image
                                src={photo.thumbnailUrl || photo.displayUrl || photo.originalUrl || '/og-image.svg'}
                                alt={photo.filename}
                                fill
                                unoptimized
                                className={`${thumbnailFit === 'cover' ? 'object-cover' : 'object-contain bg-black/90'} transition duration-300 ${selectedPhotos.has(photo.id) ? 'brightness-75' : 'group-hover:brightness-90'}`}
                                onError={(e) => {
                                  const target = e.target as HTMLImageElement
                                  target.src = '/og-image.svg'
                                }}
                                onClick={() => setPreviewPhotoId(photo.id)}
                              />
                            )}

                            {/* FILENAME OVERLAY - show on mobile, hover on desktop */}
                            <div className={cn(
                              'pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-3 pb-2.5 pt-8 transition-opacity',
                              'md:opacity-0 md:group-hover:opacity-100'
                            )}>
                              <p className="truncate text-[10px] font-medium text-white">
                                {photo.filename.split('.').slice(0, -1).join('.')}
                              </p>
                            </div>

                            {/* Visibility is managed in the preview, not on every thumbnail. */}
                          </div>
                        )
                      })}
                    </div>
                          ) : (
                            <div className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-[var(--color-border-subtle)] px-4 py-6 text-center text-xs text-[var(--color-text-muted)]">This set is empty. Drag photos here to add them.</div>
                          )}
                        </section>
                      ))}
                    </div>
                  ) : (
                    <div className="py-12 text-center"><p className="text-sm text-[var(--color-text-muted)]">No media matches the current filter.</p></div>
                  )}
                </section>

                {previewPhoto && (
                  <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-3 sm:p-6"
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Preview ${previewPhoto.filename}`}
                    onClick={() => setPreviewPhotoId(null)}
                    tabIndex={-1}
                  >
                    <div className="relative flex h-full max-h-[92vh] w-full max-w-7xl flex-col" onClick={(event) => event.stopPropagation()}>
                      <div className="flex shrink-0 items-center justify-between gap-3 pb-3 text-white">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{previewPhoto.filename}</p>
                          <p className="text-xs text-white/60">{Math.max(0, previewIndex) + 1} of {filteredPhotos.length}</p>
                        </div>
                        <button type="button" onClick={() => setPreviewPhotoId(null)} aria-label="Close preview" className="min-h-10 min-w-10 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
                        <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-black/40">
                          {getMediaType(previewPhoto) === 'video' ? (
                            <video key={previewPhoto.id} src={previewPhoto.displayUrl || previewPhoto.originalUrl} poster={previewPhoto.thumbnailUrl || undefined} controls className="h-full w-full object-contain" />
                          ) : (
                            <Image src={previewPhoto.displayUrl || previewPhoto.originalUrl || previewPhoto.thumbnailUrl || '/og-image.svg'} alt={previewPhoto.filename} fill unoptimized priority sizes="100vw" className="object-contain" />
                          )}
                        </div>
                        <aside aria-label="Media details and actions" className="flex shrink-0 flex-col gap-3 overflow-y-auto rounded-xl border border-white/15 bg-white/5 p-4 text-white lg:w-72">
                          <div><p className="text-xs font-medium uppercase tracking-wide text-white/60">Media details</p><p className="mt-1 break-all text-sm">{previewPhoto.filename}</p><p className="mt-2 text-sm text-white/70">{isPortfolioIncluded(previewPhoto) ? 'Included in portfolio' : 'Not included in portfolio'}</p><p className="text-sm text-white/70">{previewPhoto.isHidden ? 'Hidden from gallery' : 'Visible in gallery'}</p><p className="text-sm text-white/70">{previewPhoto.createdAt ? new Date(previewPhoto.createdAt).toLocaleDateString('en-KE') : ''}</p></div>
                          <Button type="button" variant={isPortfolioIncluded(previewPhoto) ? 'secondary' : 'primary'} className="min-h-11 justify-start" disabled={savingPortfolio || portfolioMode === 'off'} onClick={() => void handlePortfolioToggle(previewPhoto)}>{isPortfolioIncluded(previewPhoto) && <Check className="h-4 w-4" />}{isPortfolioIncluded(previewPhoto) ? 'Remove from portfolio' : 'Add to portfolio'}</Button>
                          <Button type="button" variant="secondary" className="min-h-11 justify-start" onClick={() => void handleToggleHidden(previewPhoto.id, previewPhoto.isHidden)}>{previewPhoto.isHidden ? 'Show in gallery' : 'Hide from gallery'}</Button>
                        </aside>
                      </div>
                      <div className="flex shrink-0 items-center justify-between pt-3 text-white">
                        <Button type="button" variant="secondary" className="min-h-11" onClick={() => goToPreview(-1)} disabled={filteredPhotos.length < 2}><CaretLeft className="h-4 w-4" />Previous</Button>
                        <span className="hidden text-xs text-white/60 sm:inline">Use arrow keys to navigate · Escape to close</span>
                        <Button type="button" variant="secondary" className="min-h-11" onClick={() => goToPreview(1)} disabled={filteredPhotos.length < 2}>Next<CaretRight className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Compact set management */}
                {!focusMode && gallery.collections.length > 0 && (
                    <div className="divide-y divide-border/50">
                      {gallery.collections.map((collection) => editingCollectionId === collection.id && (
                        <div key={collection.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                          {editingCollectionId === collection.id ? (
                            <>
                              <input
                                autoFocus
                                value={editingCollectionTitle}
                                onChange={(event) => setEditingCollectionTitle(event.target.value)}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter') void handleSaveCollection(collection.id)
                                  if (event.key === 'Escape') { setEditingCollectionId(null); setEditingCollectionTitle('') }
                                }}
                                aria-label={`Rename ${collection.title}`}
                                className="gallery-input min-w-0 flex-1"
                              />
                              <button type="button" onClick={() => void handleSaveCollection(collection.id)} disabled={savingCollection || !editingCollectionTitle.trim()} className="gallery-btn gallery-btn-primary">Save</button>
                              <button type="button" onClick={() => { setEditingCollectionId(null); setEditingCollectionTitle('') }} className="gallery-btn gallery-btn-secondary">Cancel</button>
                            </>
                          ) : (
                            <>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium">{collection.title}</p>
                                <p className="text-xs text-[var(--color-text-muted)]">{collection.photo_count || 0} photos</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => { setEditingCollectionId(collection.id); setEditingCollectionTitle(collection.title) }}
                                className="gallery-btn gallery-btn-secondary"
                              >Rename</button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteCollection(collection.id, collection.title)}
                                className="gallery-btn gallery-btn-secondary text-destructive"
                              ><Trash2 className="h-4 w-4" /> Delete</button>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                )}
              </section>
            )}

            {/* DESIGN TAB */}
            {activeTab === 'design' && (
              <GalleryDesignTab galleryId={id} gallery={gallery} onRefresh={refreshGallery} />
            )}

            {/* SETTINGS TAB */}
            {activeTab === 'settings' && (
              <GallerySettingsTab galleryId={id} gallery={gallery} onRefresh={refreshGallery} />
            )}

            {/* ACTIVITY TAB */}
            {activeTab === 'activity' && (
              <GalleryActivityTab galleryId={id} />
            )}
          </div>
      </main>
    </div>
  )
}
