'use client'

import { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { ArrowDown, ArrowUp, Ellipsis, GripVertical, Share2, Trash2 as DeleteGalleryIcon } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Heart, Stack as Layers, CircleNotch as Loader2, Palette, Plus, PencilSimple, Gear as Settings, Upload, X, Trash as Trash2, Video, Check, CaretLeft, CaretRight, Circle, FolderSimple, Eye, EyeSlash, ImageSquare, ArrowsOut as Expand, ArrowsIn as Collapse } from "@phosphor-icons/react"
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { transformGalleryResponse } from '@/lib/gallery/transform'
import { cn } from '@/lib/utils'
import GalleryTopNav from '@/components/ui/GalleryTopNav'
import GalleryDesignTab from '@/components/gallery/GalleryDesignTab'
import GallerySettingsTab from '@/components/gallery/GallerySettingsTab'
import GalleryActivityTab from '@/components/gallery/GalleryActivityTab'
import PhotoUploader, { type PhotoUploaderHandle } from '@/components/admin/PhotoUploader'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { isPortfolioPhotoIncluded, type PortfolioMode, type SelectionOverride } from '@/lib/portfolio/gallery-selection'
import { SelectCompat } from '@/components/ui/select-compat';
import { useTrackRecentAccess } from '@/hooks/useTrackRecentAccess';
import { shareUrl } from '@/lib/share-url'

interface GalleryCollection {
  id: string
  galleryId: string
  title: string
  description: string | null
  sortOrder: number
  photo_count?: number
  portfolioSelection?: SelectionOverride
  clientVisibility?: 'all' | 'authorized' | 'guest' | 'none'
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
  captureDate?: string | null
  isHidden: boolean
  portfolioSelection?: SelectionOverride
  isFavorite: boolean
  isSelected: boolean
  createdAt: string
  updatedAt: string
}

type MoveReceipt = { movedTo: string | null; restoreCollections: Array<{ id: string; collectionId: string | null }> }

const visibilityLabels = {
  all: 'All visitors',
  authorized: 'Authorized clients only',
  guest: 'Guests only',
  none: 'Hidden from clients',
} as const

const EMPTY_GALLERY_PHOTOS: GalleryPhoto[] = []

interface GalleryData {
  id: string
  title: string
  description?: string | null
  category?: string | null
  slug: string
  hasAccessPin?: boolean
  copyableAccessPin?: string | null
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
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<string>('photos')
  const [activeCollectionId, setActiveCollectionId] = useState<string>('__all__')
  const [thumbnailSize, setThumbnailSize] = useState<'compact' | 'comfortable' | 'large'>('comfortable')
  const [thumbnailFit, setThumbnailFit] = useState<'cover' | 'contain'>('cover')
  const [focusMode, setFocusMode] = useState(false)
  const [uploadTrigger, setUploadTrigger] = useState(0)
  const [uploadDestinationOverride, setUploadDestinationOverride] = useState<string | null>(null)
  const [savingPortfolio, setSavingPortfolio] = useState(false)
  const [gallery, setGallery] = useState<GalleryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [deletingGallery, setDeletingGallery] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [creatingCollection, setCreatingCollection] = useState(false)
  const [collectionTitle, setCollectionTitle] = useState('')
  const [editingCollectionId, setEditingCollectionId] = useState<string | null>(null)
  const [editingCollectionTitle, setEditingCollectionTitle] = useState('')
  const [savingCollection, setSavingCollection] = useState(false)
  const [selectedPhotos, setSelectedPhotos] = useState<Set<string>>(new Set())
  const [bulkSelectMode, setBulkSelectMode] = useState(false)
  const [photoFilter, setPhotoFilter] = useState<'all' | 'included' | 'not-included' | 'published'>('all')
  const [previewPhotoId, setPreviewPhotoId] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<'custom' | 'filename_asc' | 'filename_desc' | 'date_taken_new' | 'date_taken_old' | 'date_uploaded_new' | 'date_uploaded_old'>('custom')
  const [showCollectionPicker, setShowCollectionPicker] = useState(false)
  const [moveDestination, setMoveDestination] = useState<string | null | undefined>(undefined)
  const [movingPhotos, setMovingPhotos] = useState(false)
  const [moveError, setMoveError] = useState<string | null>(null)
  const [moveReceipt, setMoveReceipt] = useState<MoveReceipt | null>(null)
  const [draggedPhotoId, setDraggedPhotoId] = useState<string | null>(null)
  const [arrangingMedia, setArrangingMedia] = useState(false)
  const [curationOpen, setCurationOpen] = useState(false)
  const [arrangingSets, setArrangingSets] = useState(false)
  const [collectionOrder, setCollectionOrder] = useState<string[]>([])
  const [draggedSetId, setDraggedSetId] = useState<string | null>(null)
  const [savingSetOrder, setSavingSetOrder] = useState(false)
  const lastSelectedPhoto = useRef<string | null>(null)
  const uploader = useRef<PhotoUploaderHandle>(null)
  const latestGalleryRequest = useRef(0)
  const [draggingFiles, setDraggingFiles] = useState(false)

  const activeUploadSet = gallery?.collections.some((set) => set.id === activeCollectionId) ? activeCollectionId : ''
  const uploadDestinationCollectionId = uploadDestinationOverride === '' ||
    gallery?.collections.some((set) => set.id === uploadDestinationOverride) ? uploadDestinationOverride ?? '' : activeUploadSet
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
    const request = ++latestGalleryRequest.current
    const response = await fetch(`/api/galleries/${id}`, { cache: 'no-store' })
    if (!response.ok) throw new Error('Failed to refresh gallery')
    const rawData = await response.json() as Record<string, unknown>
    if (request !== latestGalleryRequest.current) return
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

  const handlePhotoToggle = (photoId: string, range = false) => {
    const displayed = filteredPhotos.map((photo) => photo.id)
    const anchor = lastSelectedPhoto.current
    setSelectedPhotos((previous) => {
      const next = new Set(previous)
      const from = anchor ? displayed.indexOf(anchor) : -1
      const to = displayed.indexOf(photoId)
      if (range && from >= 0 && to >= 0) {
        displayed.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((id) => next.add(id))
      } else if (next.has(photoId)) next.delete(photoId)
      else next.add(photoId)
      return next
    })
    lastSelectedPhoto.current = photoId
  }

  const handleSelectAll = () => {
    const visibleIds = filteredPhotos.map((photo) => photo.id)
    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((photoId) => selectedPhotos.has(photoId))
    setSelectedPhotos((current) => {
      const next = new Set(current)
      visibleIds.forEach((photoId) => allVisibleSelected ? next.delete(photoId) : next.add(photoId))
      return next
    })
  }

  async function sendMediaMove(payload: Record<string, unknown>) {
    const response = await fetch(`/api/galleries/${id}/photos`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const body = await response.json().catch(() => null)
    if (!response.ok) throw new Error(body?.error || 'Unable to update set assignment')
    return body as { previousCollectionAssignments?: MoveReceipt['restoreCollections'] }
  }

  const handleMoveToCollection = async (collectionId: string | null) => {
    if (!selectedPhotos.size || movingPhotos) return
    setMoveError(null)
    setMovingPhotos(true)
    try {
      const { previousCollectionAssignments } = await sendMediaMove({ photoIds: [...selectedPhotos], collectionId })
      const restoreCollections = previousCollectionAssignments?.filter((photo) => photo.collectionId !== collectionId) ?? []
      setMoveReceipt(restoreCollections.length ? { movedTo: collectionId, restoreCollections } : null)
      const destination = gallery?.collections.find((item) => item.id === collectionId)?.title ?? 'Unassigned'
      setNotice(`Moved ${restoreCollections.length || selectedPhotos.size} media to ${destination}.`)
      setSelectedPhotos(new Set())
      lastSelectedPhoto.current = null
      setBulkSelectMode(false)
      setShowCollectionPicker(false)
      await refreshGallery()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to move media'
      setMoveError(message)
      setError(message)
    } finally {
      setMovingPhotos(false)
    }
  }

  async function undoMove() {
    if (!moveReceipt || movingPhotos) return
    setMovingPhotos(true)
    setError(null)
    try {
      await sendMediaMove(moveReceipt)
      setMoveReceipt(null)
      setNotice('Media returned to their previous sets.')
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to undo move')
    } finally {
      setMovingPhotos(false)
    }
  }

  const handlePersistSetOrder = async () => {
    setSavingSetOrder(true)
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}/collections`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order: collectionOrder }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw new Error(body?.error || 'Unable to save set order')
      }
      setArrangingSets(false)
      await refreshGallery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save set order')
    } finally {
      setSavingSetOrder(false)
    }
  }

  function moveSet(from: number, to: number) {
    if (from < 0 || to < 0 || from === to) return
    setCollectionOrder((current) => {
      if (to >= current.length) return current
      const next = [...current]
      const [moving] = next.splice(from, 1)
      next.splice(to, 0, moving)
      return next
    })
  }

  const handlePersistMediaOrder = async (collectionId: string | null, orderedPhotos: GalleryPhoto[]) => {
    try {
      const response = await fetch(`/api/galleries/${id}/reorder`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photos: orderedPhotos.map((photo, index) => ({ id: photo.id, collectionId, sortOrder: index })) }),
      })
      if (!response.ok) throw new Error('Unable to save custom media order')
      await refreshGallery()
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save custom media order') }
  }

  const shiftPhoto = (photo: GalleryPhoto, direction: -1 | 1) => {
    const siblings = [...collectionPhotos.filter((item) => item.collectionId === photo.collectionId)].sort((a, b) => a.sortOrder - b.sortOrder)
    const index = siblings.findIndex((item) => item.id === photo.id)
    const target = index + direction
    if (target < 0 || target >= siblings.length) return
    const [moving] = siblings.splice(index, 1)
    siblings.splice(target, 0, moving)
    void handlePersistMediaOrder(photo.collectionId, siblings)
  }

  const handleDropPhotoIntoCollection = (photoId: string, collectionId: string | null) => {
    setDraggedPhotoId(null)
    const photo = gallery?.photos.find((item) => item.id === photoId)
    if (!photo || photo.collectionId === collectionId) return
    if (!selectedPhotos.has(photoId)) setSelectedPhotos(new Set([photoId]))
    setMoveDestination(collectionId)
    setMoveError(null)
    setShowCollectionPicker(true)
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
      if (activeCollectionId === collectionId) setActiveCollectionId('__all__')
      if (uploadDestinationOverride === collectionId) setUploadDestinationOverride(null)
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
      setCurationOpen(true)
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

  const saveBulkClientVisibility = async (clientVisibility: 'all' | 'authorized' | 'guest' | 'none') => {
    const collectionIds = [...new Set((gallery?.photos ?? []).filter((photo) => selectedPhotos.has(photo.id) && photo.collectionId).map((photo) => photo.collectionId as string))]
    try {
      const responses = await Promise.all(collectionIds.map((collectionId) => fetch(`/api/galleries/${id}/collections`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collectionId, clientVisibility }) })))
      if (responses.some((response) => !response.ok)) throw new Error('Unable to update client visibility for all selected sets')
      await refreshGallery()
      setNotice(collectionIds.length ? `Client visibility updated for ${collectionIds.length} set${collectionIds.length === 1 ? '' : 's'}. Unassigned media has no set-level client visibility.` : 'Select media assigned to a set to change client visibility.')
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to update client visibility') }
  }

  const handleBulkVisibility = async (isHidden: boolean) => {
    if (!selectedPhotos.size) return
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${id}/photos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoIds: [...selectedPhotos], isHidden }),
      })
      if (!response.ok) throw new Error('Unable to update selected items')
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
    if (!confirm(`Delete exactly ${selectedPhotos.size} selected media item${selectedPhotos.size === 1 ? '' : 's'}? This permanently deletes the selected originals and generated variants.`)) return
    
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

  const photoGroups = (() => {
    const visibleByCollection = new Map<string | null, GalleryPhoto[]>()
    const shouldInclude = (photo: GalleryPhoto) => {
      if (photoFilter === 'included') return isPortfolioIncluded(photo)
      if (photoFilter === 'not-included') return !isPortfolioIncluded(photo)
      if (photoFilter === 'published') return gallery?.status === 'published' && isPortfolioIncluded(photo) && !photo.isHidden
      return true
    }

    for (const photo of collectionPhotos) {
      if (activeCollectionId !== '__all__' && (activeCollectionId === '__unassigned__' ? photo.collectionId !== null : photo.collectionId !== activeCollectionId)) continue
      if (!shouldInclude(photo)) continue
      const group = visibleByCollection.get(photo.collectionId) ?? []
      group.push(photo)
      visibleByCollection.set(photo.collectionId, group)
    }

    const compare = (a: GalleryPhoto, b: GalleryPhoto) => {
      if (sortBy === 'filename_asc') return a.filename.localeCompare(b.filename)
      if (sortBy === 'filename_desc') return b.filename.localeCompare(a.filename)
      if (sortBy === 'date_uploaded_new') return Date.parse(b.createdAt) - Date.parse(a.createdAt)
      if (sortBy === 'date_uploaded_old') return Date.parse(a.createdAt) - Date.parse(b.createdAt)
      if (sortBy === 'date_taken_new' || sortBy === 'date_taken_old') {
        const first = Date.parse(a.captureDate ?? '')
        const second = Date.parse(b.captureDate ?? '')
        if (!Number.isFinite(first)) return Number.isFinite(second) ? 1 : 0
        if (!Number.isFinite(second)) return -1
        return sortBy === 'date_taken_new' ? second - first : first - second
      }
      return a.sortOrder - b.sortOrder || Date.parse(a.createdAt) - Date.parse(b.createdAt)
    }
    return [
      { id: '__unassigned__', title: 'Unassigned', photos: (visibleByCollection.get(null) ?? []).toSorted(compare) },
      ...(gallery?.collections || []).map((item) => ({
        id: item.id,
        title: item.title,
        photos: (visibleByCollection.get(item.id) ?? []).toSorted(compare),
      })),
    ]
  })()

  const filteredPhotos = photoGroups
    .filter((group) => activeCollectionId === '__all__' || group.id === activeCollectionId)
    .flatMap((group) => group.photos)
  const destinationSet = gallery?.collections.find((collection) => collection.id === moveDestination)
  const selectedMedia = collectionPhotos.filter((photo) => selectedPhotos.has(photo.id))
  const destinationPortfolioCount = selectedMedia.filter((photo) =>
    !photo.isHidden && (destinationSet?.clientVisibility ?? 'all') === 'all' &&
    isPortfolioPhotoIncluded(portfolioMode, destinationSet?.portfolioSelection, photo.portfolioSelection)
  ).length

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

  const clientPath = gallery.slug ? `/Portal/g/${encodeURIComponent(gallery.slug)}` : null

  async function shareClientLink() {
    if (!clientPath) return
    setError(null)
    setNotice(null)
    const result = await shareUrl({ url: new URL(clientPath, window.location.origin).href, title: gallery?.title || 'Client gallery' })
    if (result === 'copied') setNotice('Client link copied.')
    if (result === 'unavailable') setError('Sharing is unavailable in this browser. Open the client gallery and copy its address.')
  }

  async function copyAccessPin() {
    if (!gallery?.copyableAccessPin) return
    setError(null)
    setNotice(null)
    try {
      await navigator.clipboard.writeText(gallery.copyableAccessPin)
      setNotice('Access PIN copied.')
    } catch {
      setError('Unable to copy the access PIN.')
    }
  }

  async function deleteGallery() {
    if (!gallery || deletingGallery || !window.confirm(`Delete "${gallery.title}" and all its sets and media? This is permanent.`)) return
    setDeletingGallery(true)
    setError(null)
    setNotice(null)
    try {
      const response = await fetch(`/api/galleries/${id}`, { method: 'DELETE' })
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(body?.error || 'Unable to delete the gallery.')
      }
      router.replace('/admin/galleries')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete the gallery.')
      setDeletingGallery(false)
    }
  }

  function openPortfolioCuration() {
    setActiveTab('photos')
    setCurationOpen(true)
  }

  return (
    <div className={cn('min-h-screen bg-background', focusMode && 'fixed inset-0 z-40 overflow-y-auto')}>
      <main className="p-3 sm:p-4 md:p-5 lg:p-6">
          {/* HEADER */}
          {!focusMode && <header className="mb-4">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <Link href="/admin/galleries" className="mb-1 inline-flex min-h-8 items-center rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  <span aria-hidden="true" className="mr-1.5">←</span> All galleries
                </Link>
                <h1 className="ui-page-title truncate">{gallery.title}</h1>
                <p className="ui-body text-[var(--color-text-muted)]">
                  {gallery.category || 'Client gallery'}{gallery.slug ? ` · /${gallery.slug}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href={`/Portal/g/${id}?preview=1`} target="_blank" rel="noreferrer">
                    <Eye aria-hidden="true" className="size-4" /> Preview as client
                  </Link>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline" size="sm">
                      <Share2 aria-hidden="true" className="size-4" /> Share
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem disabled={!clientPath} onSelect={() => void shareClientLink()}>
                      Share client link
                    </DropdownMenuItem>
                    {clientPath && gallery.status === 'published' && <DropdownMenuItem asChild>
                      <Link href={clientPath} target="_blank" rel="noreferrer">Open client gallery</Link>
                    </DropdownMenuItem>}
                    <DropdownMenuItem disabled={!gallery.copyableAccessPin} onSelect={() => void copyAccessPin()}>
                      {gallery.hasAccessPin && !gallery.copyableAccessPin ? 'Access PIN is set' : 'Copy access PIN'}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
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
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Gallery actions" disabled={deletingGallery}>
                      <Ellipsis aria-hidden="true" className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={openPortfolioCuration}>Portfolio curation</DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => void deleteGallery()}>
                      <DeleteGalleryIcon aria-hidden="true" className="size-4" /> Delete gallery
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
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
            <div role="alert" className="mt-6 ui-alert ui-alert-error flex items-start gap-3">
              <div className="flex-1">
                <p className="text-sm">{error}</p>
              </div>
              <button
                onClick={() => setError(null)}
                aria-label="Dismiss gallery error"
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {notice && <div className="mt-3 flex items-center gap-2 text-sm">
            <p role="status" className="text-muted-foreground">{notice}</p>
            {moveReceipt && <Button size="sm" variant="ghost" disabled={movingPhotos} onClick={() => void undoMove()}>Undo move</Button>}
          </div>}

          <Dialog open={curationOpen} onOpenChange={setCurationOpen}>
            <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Portfolio curation</DialogTitle>
                <DialogDescription>Choose which sets and media appear on your public portfolio.</DialogDescription>
              </DialogHeader>
              <SelectCompat aria-label="Gallery portfolio inclusion" value={portfolioMode} disabled={savingPortfolio}
                onChange={(event) => void savePortfolioSelection('', { portfolioPublishMode: event.target.value })}>
                {portfolioMode === 'none' && <option value="none">Choose portfolio inclusion</option>}
                <option value="selected">Selected sets and media</option>
                <option value="all">Entire gallery</option>
                <option value="off">Hidden from portfolio</option>
              </SelectCompat>
              {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                {gallery.collections.map((collection) => {
                  const media = gallery.photos.filter((photo) => photo.collectionId === collection.id && !photo.isHidden)
                  const cover = media.find((photo) => photo.thumbnailUrl || getMediaType(photo) === 'image')
                  const restricted = collection.clientVisibility !== undefined && collection.clientVisibility !== 'all'
                  return <article key={collection.id} className="overflow-hidden rounded-lg border bg-card">
                    {cover && <div className="relative aspect-[4/3] bg-muted">
                      <Image src={cover.thumbnailUrl || cover.displayUrl} alt="" fill sizes="(max-width: 640px) 90vw, 300px" unoptimized className="object-cover" />
                    </div>}
                    <div className="space-y-2 p-3">
                      <div><h3 className="font-medium">{collection.title}</h3>
                      <p className="text-xs text-muted-foreground">{restricted ? visibilityLabels[collection.clientVisibility!] : `${media.length} visible media`}</p></div>
                      {restricted && <p className="text-xs text-muted-foreground">Only sets visible to all visitors can appear in the portfolio.</p>}
                      <SelectCompat aria-label={`Portfolio inclusion for ${collection.title}`} value={collection.portfolioSelection ?? 'inherit'}
                        disabled={savingPortfolio || portfolioMode === 'off' || restricted}
                        onChange={(event) => void savePortfolioSelection('/collections', { collectionId: collection.id, portfolioSelection: event.target.value })}>
                        <option value="inherit">Follow gallery</option>
                        <option value="include">Include set</option>
                        <option value="exclude">Exclude set</option>
                      </SelectCompat>
                    </div>
                  </article>
                })}
              </div>
              <p className="text-sm text-muted-foreground">To curate individual items, select them in Photos &amp; Videos and open Portfolio.</p>
            </DialogContent>
          </Dialog>

          {/* TAB CONTENT */}
          <div className={cn(focusMode ? 'mt-0' : 'mt-4')}>
            {/* PHOTOS TAB */}
            {activeTab === 'photos' && (
              <section className="os-reveal space-y-4">
                {/* COMPACT BULK-ACTION TOOLBAR */}
                {selectedPhotos.size > 0 && (
                  <div className="sticky top-2 z-10 ui-card flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border-subtle)] px-3 py-2 shadow-sm">
                    <span className="shrink-0 text-xs font-semibold tabular-nums">
                      {selectedPhotos.size} selected
                    </span>
                    <Button type="button" size="sm" variant="outline" onClick={() => setSelectedPhotos(new Set())}>Clear selection</Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button type="button" size="sm" variant="outline">Set access</Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => void saveBulkClientVisibility('all')}>Visible to all visitors</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => void saveBulkClientVisibility('authorized')}>Authorized clients only</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => void saveBulkClientVisibility('none')}>Hide from clients</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
                      <Button type="button" variant="outline" size="sm" onClick={() => {
                        setMoveDestination(undefined)
                        setMoveError(null)
                        setShowCollectionPicker(true)
                      }}><FolderSimple aria-hidden="true" />Move to set</Button>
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

                <Dialog open={showCollectionPicker} onOpenChange={(open) => { if (!movingPhotos) setShowCollectionPicker(open) }}>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Move {selectedPhotos.size} {selectedPhotos.size === 1 ? 'item' : 'items'} to a set</DialogTitle>
                      <DialogDescription>The destination determines who can see the media.</DialogDescription>
                    </DialogHeader>
                    <fieldset className="max-h-52 space-y-1 overflow-y-auto">
                      <legend className="sr-only">Destination set</legend>
                      {[{ id: null, title: 'Unassigned', clientVisibility: 'all' as const }, ...gallery.collections].map((set) => (
                        <label key={set.id ?? 'unassigned'} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-muted">
                          <input type="radio" name="move-destination" checked={moveDestination === set.id}
                            onChange={() => setMoveDestination(set.id)} className="size-4 accent-primary" />
                          <span className="min-w-0 flex-1 font-medium">{set.title}</span>
                          <span className="text-xs text-muted-foreground">{visibilityLabels[set.clientVisibility ?? 'all']}</span>
                        </label>
                      ))}
                    </fieldset>
                    {moveDestination !== undefined && <p className="rounded-md bg-muted p-3 text-sm" aria-live="polite">
                      {destinationPortfolioCount} of {selectedPhotos.size} items meet the destination’s portfolio selection and visibility rules.
                    </p>}
                    {moveError && <p role="alert" className="text-sm text-destructive">{moveError}</p>}
                    <DialogFooter>
                      <Button variant="outline" disabled={movingPhotos} onClick={() => setShowCollectionPicker(false)}>Cancel</Button>
                      <Button variant="primary" disabled={movingPhotos || moveDestination === undefined || selectedMedia.every((photo) => photo.collectionId === moveDestination)}
                        onClick={() => { if (moveDestination !== undefined) void handleMoveToCollection(moveDestination) }}>
                        {movingPhotos ? 'Moving…' : 'Move items'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                {/* PHOTOS GRID */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold">Photos &amp; Videos</h2>
                      <p className="text-xs text-muted-foreground">{filteredPhotos.length} of {gallery.photos.length} items</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <SelectCompat aria-label="Upload destination" value={uploadDestinationOverride ?? '__active__'}
                        onChange={(event) => setUploadDestinationOverride(event.target.value === '__active__' ? null : event.target.value)} className="min-h-10 max-w-52">
                        <option value="__active__">Upload to {gallery.collections.find((set) => set.id === activeUploadSet)?.title ?? 'Unassigned'}</option>
                        {(activeUploadSet || uploadDestinationOverride === '') && <option value="">Unassigned</option>}
                        {gallery.collections.filter((set) => set.id !== activeUploadSet || set.id === uploadDestinationOverride).map((set) => <option key={set.id} value={set.id}>{set.title}</option>)}
                      </SelectCompat>
                      <Button type="button" variant="primary" onClick={() => setUploadTrigger((trigger) => trigger + 1)}
                        onDragOver={(event) => {
                          if (!event.dataTransfer.types.includes('Files')) return
                          event.preventDefault()
                          event.dataTransfer.dropEffect = 'copy'
                          setDraggingFiles(true)
                        }}
                        onDragLeave={() => setDraggingFiles(false)}
                        onDrop={(event) => {
                          if (!event.dataTransfer.files.length) return
                          event.preventDefault()
                          setDraggingFiles(false)
                          uploader.current?.addFiles(event.dataTransfer.files)
                        }}>
                        <Upload aria-hidden="true" />{draggingFiles ? 'Drop to upload' : 'Add media'}
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button type="button" variant="outline" size="sm" onClick={openPortfolioCuration}>Portfolio curation</Button>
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
                        onChange={(e) => { setPhotoFilter(e.target.value as typeof photoFilter); setSelectedPhotos(new Set()); lastSelectedPhoto.current = null }}
                        aria-label="Filter gallery media"
                        className="gallery-input text-sm py-2"
                      >
                        <option value="all">All media</option>
                        <option value="included">In portfolio</option>
                        <option value="not-included">Not selected</option>
                        <option value="published">In published gallery</option>
                      </SelectCompat>
                      <SelectCompat
                        value={sortBy}
                        onChange={(e) => { setSortBy(e.target.value as typeof sortBy); setSelectedPhotos(new Set()); lastSelectedPhoto.current = null }}
                        aria-label="Sort gallery media"
                        className="gallery-input text-sm py-2"
                      >
                        <option value="custom">Custom Order</option>
                        <option value="filename_asc">Filename A–Z</option>
                        <option value="filename_desc">Filename Z–A</option>
                         {collectionPhotos.some((photo) => photo.captureDate) && <option value="date_taken_new">Capture date (newest)</option>}
                        {collectionPhotos.some((photo) => photo.captureDate) && <option value="date_taken_old">Capture date (oldest)</option>}
                        <option value="date_uploaded_new">Uploaded (newest)</option>
                        <option value="date_uploaded_old">Uploaded (oldest)</option>
                      </SelectCompat>
                      <Button size="sm" variant={bulkSelectMode ? 'secondary' : 'outline'} aria-pressed={bulkSelectMode}
                        onClick={() => { setBulkSelectMode(!bulkSelectMode); setSelectedPhotos(new Set()); lastSelectedPhoto.current = null }}>
                        {bulkSelectMode ? 'Done selecting' : 'Select'}
                      </Button>
                      {bulkSelectMode && <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-soft)] cursor-pointer transition text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={filteredPhotos.length > 0 && filteredPhotos.every((photo) => selectedPhotos.has(photo.id))}
                          ref={(el) => {
                            if (el) {
                              const visible = filteredPhotos
                              el.indeterminate = visible.some((photo) => selectedPhotos.has(photo.id)) && !visible.every((photo) => selectedPhotos.has(photo.id))
                            }
                          }}
                          onChange={() => handleSelectAll()}
                          className="w-4 h-4 rounded border-[var(--color-border-subtle)] accent-[var(--color-accent)] cursor-pointer"
                        />
                        <span>Select visible</span>
                      </label>}
                    </div>
                  </div>

                  {photoGroups.length > 0 ? (
                    <div className="space-y-5">
                      <nav aria-label="Gallery sets" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/60 pb-3">
                        <button type="button" onClick={() => { setActiveCollectionId('__all__'); setArrangingMedia(false); setSelectedPhotos(new Set()); lastSelectedPhoto.current = null }} aria-pressed={activeCollectionId === '__all__'} className={cn('text-sm transition-colors', activeCollectionId === '__all__' ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground')}>All media</button>
                        {photoGroups.map((group) => <div key={group.id} className="flex items-center gap-1">
                          <button type="button" aria-label={group.title} aria-pressed={activeCollectionId === group.id}
                            onClick={() => {
                              setActiveCollectionId(group.id)
                              setArrangingMedia(false)
                              setSelectedPhotos(new Set())
                              lastSelectedPhoto.current = null
                            }}
                            onDragOver={(event) => { if (draggedPhotoId) event.preventDefault() }}
                            onDrop={(event) => {
                              if (!draggedPhotoId) return
                              event.preventDefault()
                              handleDropPhotoIntoCollection(draggedPhotoId, group.id === '__unassigned__' ? null : group.id)
                            }}
                            className={cn('min-h-9 rounded-md px-2 text-sm transition-colors', activeCollectionId === group.id
                              ? 'bg-secondary font-medium text-secondary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                            {group.title}<span className="ml-1.5 text-xs text-muted-foreground">{group.photos.length}</span>
                          </button>
                          {group.id !== '__unassigned__' && <>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Actions for ${group.title}`}><Ellipsis aria-hidden="true" className="size-4" /></Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="start">
                                <DropdownMenuItem onSelect={() => { setEditingCollectionId(group.id); setEditingCollectionTitle(group.title) }}>
                                  <PencilSimple aria-hidden="true" />Rename set
                                </DropdownMenuItem>
                                <DropdownMenuItem variant="destructive" onSelect={() => void handleDeleteCollection(group.id, group.title)}>
                                  <Trash2 aria-hidden="true" />Delete set
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </>}
                        </div>)}
                        <div className="ml-auto flex min-w-0 items-center gap-2">
                          <input id="new-collection-input" value={collectionTitle} onChange={(event) => setCollectionTitle(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void handleCreateCollection() }} placeholder="New set" aria-label="New set name" className="gallery-input h-9 w-32 sm:w-40" />
                          <button type="button" onClick={() => void handleCreateCollection()} disabled={creatingCollection || !collectionTitle.trim()} aria-label="Create set" title="Create set" className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"><Plus className="h-4 w-4" /></button>
                          <Button type="button" size="sm" variant="outline" disabled={gallery.collections.length < 2} onClick={() => {
                            setCollectionOrder(gallery.collections.map((collection) => collection.id))
                            setArrangingSets(true)
                          }}>Arrange sets</Button>
                        </div>
                      </nav>
                      {arrangingSets && <section aria-label="Arrange sets" className="rounded-lg border bg-card p-3">
                        <ol className="divide-y">
                          {collectionOrder.map((setId, index) => {
                            const set = gallery.collections.find((collection) => collection.id === setId)
                            if (!set) return null
                            return <li key={setId} draggable={!savingSetOrder}
                              onDragStart={(event) => {
                                event.dataTransfer.setData('application/x-gallery-set', setId)
                                event.dataTransfer.effectAllowed = 'move'
                                setDraggedSetId(setId)
                              }}
                              onDragEnd={() => setDraggedSetId(null)}
                              onDragOver={(event) => { if (draggedSetId) event.preventDefault() }}
                              onDrop={(event) => {
                                if (!draggedSetId) return
                                event.preventDefault()
                                moveSet(collectionOrder.indexOf(draggedSetId), index)
                                setDraggedSetId(null)
                              }}
                              className={cn('flex items-center gap-2 py-1.5', draggedSetId === setId && 'opacity-50')}>
                              <GripVertical aria-hidden="true" className="size-4 cursor-grab text-muted-foreground" />
                              <span className="min-w-0 flex-1 truncate text-sm">{set.title}</span>
                              <Button variant="ghost" size="icon-sm" aria-label={`Move ${set.title} earlier`}
                                onClick={() => moveSet(index, index - 1)} disabled={savingSetOrder || index === 0}><ArrowUp /></Button>
                              <Button variant="ghost" size="icon-sm" aria-label={`Move ${set.title} later`}
                                onClick={() => moveSet(index, index + 1)} disabled={savingSetOrder || index === collectionOrder.length - 1}><ArrowDown /></Button>
                            </li>
                          })}
                        </ol>
                        <div className="mt-3 flex justify-end gap-2">
                          <Button variant="outline" size="sm" disabled={savingSetOrder} onClick={() => setArrangingSets(false)}>Cancel</Button>
                          <Button variant="primary" size="sm" disabled={savingSetOrder} onClick={() => void handlePersistSetOrder()}>Save set order</Button>
                        </div>
                      </section>}
                      {photoGroups.filter((group) => activeCollectionId === '__all__' || group.id === activeCollectionId).map((group) => (
                        <section key={group.id} onDragOver={(event) => { if (draggedPhotoId) { event.preventDefault(); event.dataTransfer.dropEffect = 'move' } }} onDrop={(event) => { if (!draggedPhotoId) return; event.preventDefault(); const photoId = draggedPhotoId; if (photoId) void handleDropPhotoIntoCollection(photoId, group.id === '__unassigned__' ? null : group.id) }} className={cn('border-b border-border/40 pb-4 transition-colors', draggedPhotoId && 'border-dashed border-primary/60')}>
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-medium">{group.title}</h3>
                              <p className="text-xs text-muted-foreground">{group.photos.length} {group.photos.length === 1 ? 'item' : 'items'}</p>
                            </div>
                            {draggedPhotoId && <span className="text-xs text-primary">Drop to move here</span>}
                            {sortBy === 'custom' && photoFilter === 'all' && group.photos.length > 1 && activeCollectionId !== '__all__' &&
                              <Button variant="outline" size="sm" aria-pressed={arrangingMedia} onClick={() => setArrangingMedia(!arrangingMedia)}>
                                {arrangingMedia ? 'Done arranging' : 'Arrange media'}
                              </Button>}
                          </div>
                          {group.photos.length > 0 ? (
                    <div className={cn(
                      'admin-media-grid grid',
                      thumbnailSize === 'compact' && 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 2xl:grid-cols-12',
                      thumbnailSize === 'comfortable' && 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8',
                      thumbnailSize === 'large' && 'grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6',
                    )}>
                      {group.photos.map((photo, photoIndex) => {
                        const mediaType = getMediaType(photo)
                        
                        const isSelected = selectedPhotos.has(photo.id)

                        return (
                          <div
                            key={photo.id}
                            draggable={photoFilter === 'all'}
                            onDragStart={(event) => {
                              event.dataTransfer.effectAllowed = 'move'
                              event.dataTransfer.setData('text/plain', photo.id)
                              setDraggedPhotoId(photo.id)
                            }}
                            onDragEnd={() => setDraggedPhotoId(null)}
                            onDragOver={(event) => { if (arrangingMedia && draggedPhotoId) event.preventDefault() }}
                            onDrop={(event) => { if (!arrangingMedia || !draggedPhotoId) return; event.preventDefault(); const fromId = event.dataTransfer.getData('text/plain'); const ordered = [...group.photos]; const fromIndex = ordered.findIndex((item) => item.id === fromId); if (fromIndex < 0) return; event.stopPropagation(); if (fromId === photo.id) return; const [moving] = ordered.splice(fromIndex, 1); ordered.splice(photoIndex, 0, moving); void handlePersistMediaOrder(moving.collectionId, ordered) }}
                            className={cn(
                              'group relative aspect-square overflow-hidden rounded-sm transition-colors',
                              isSelected && 'ring-2 ring-[var(--color-accent)] ring-offset-2 ring-offset-[var(--color-bg)]'
                            )}
                          >
                            {/* Small, neutral selector: nothing is selected until the user clicks it. */}
                            <button
                              type="button"
                              onClick={(event) => {
                                setBulkSelectMode(true)
                                handlePhotoToggle(photo.id, event.shiftKey)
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

                            {arrangingMedia && sortBy === 'custom' && photoFilter === 'all' && <div className="absolute left-1 top-1 z-20 flex gap-1"><button type="button" aria-label={`Move ${photo.filename} earlier`} disabled={photoIndex === 0} onClick={() => shiftPhoto(photo, -1)} className="rounded bg-background/90 px-2 py-1 text-xs disabled:opacity-40">↑</button><button type="button" aria-label={`Move ${photo.filename} later`} disabled={photoIndex === group.photos.length - 1} onClick={() => shiftPhoto(photo, 1)} className="rounded bg-background/90 px-2 py-1 text-xs disabled:opacity-40">↓</button></div>}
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

                <Dialog open={Boolean(editingCollectionId)} onOpenChange={(open) => {
                  if (!open && !savingCollection) setEditingCollectionId(null)
                }}>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Rename set</DialogTitle>
                      <DialogDescription>Give this set a name your clients can recognize.</DialogDescription>
                    </DialogHeader>
                    <form className="space-y-4" onSubmit={(event) => {
                      event.preventDefault()
                      if (editingCollectionId) void handleSaveCollection(editingCollectionId)
                    }}>
                      <label className="block space-y-1 text-sm">Set name
                        <input value={editingCollectionTitle} onChange={(event) => setEditingCollectionTitle(event.target.value)}
                          className="gallery-input w-full" />
                      </label>
                      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                      <DialogFooter>
                        <Button type="button" variant="outline" disabled={savingCollection} onClick={() => setEditingCollectionId(null)}>Cancel</Button>
                        <Button type="submit" variant="primary" disabled={savingCollection || !editingCollectionTitle.trim()}>Save name</Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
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
        <PhotoUploader
          ref={uploader}
          galleryId={id}
          onUploadComplete={() => { void refreshGallery().catch(() => setError('Media uploaded, but the gallery could not refresh.')) }}
          triggerUpload={uploadTrigger}
          compact
          collectionId={uploadDestinationCollectionId || null}
          collections={(gallery.collections ?? []).map((collection) => ({ id: collection.id, title: collection.title }))}
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 w-[min(25rem,calc(100vw-2rem))] has-[section]:shadow-lg lg:bottom-4"
        />
      </main>
    </div>
  )
}
