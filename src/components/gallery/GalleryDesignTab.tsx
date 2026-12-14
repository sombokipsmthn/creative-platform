'use client'

import { useState, useEffect, useCallback } from 'react'
import { CircleNotch as Loader2, Check, ArrowCounterClockwise as RotateCcw } from "@phosphor-icons/react"
import { GalleryMedia } from '@/components/gallery/viewers/media'
import { GALLERY_THEMES, type GalleryThemeId, type GalleryThemePreset, isComposedGalleryTheme, getGalleryTheme } from '@/lib/gallery/themes'
import GalleryThemeSelector from '@/components/gallery/GalleryThemeSelector'
import { GalleryViewer } from '@/components/gallery/viewers/wrapper'
import { SelectCompat } from '@/components/ui/select-compat';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Columns2, Maximize2, Monitor, PanelLeftClose, PanelLeftOpen, SlidersHorizontal, Smartphone } from 'lucide-react'
import { cn } from '@/lib/utils'

interface GalleryPhoto {
  id: string
  thumbnailUrl: string
  displayUrl: string
  filename: string
  mimeType?: string | null
  width?: number
  height?: number
  captureDate?: string
  collectionId?: string | null
  sortOrder: number
  isHidden: boolean
  isFavorite: boolean
  isSelected: boolean
  downloadCount: number
}

interface GalleryCollection {
  id: string
  title: string
  description?: string
  photos: GalleryPhoto[]
}

interface GalleryDesignTabProps {
  galleryId: string
  gallery: Record<string, unknown>
  onRefresh: () => Promise<void>
}

interface SavedTheme {
  id: string
  galleryId: string
  name: string
  type: string
  layout: string
  accentColor: string
  backgroundColor: string
  textColor: string
  borderRadius: number
  showTitle: boolean
  showDescription: boolean
  showCollections: boolean
  showLogo: boolean
  masonryColumns: number
  aspectRatio: string
  customCSS: string | null
  fontFamily: string
  coverStyle: string
  coverComposition: string
  coverFocalX: number
  coverFocalY: number
  coverOverlayOpacity: number
  gridStyle: string
  thumbnailSize: string
  gridSpacing: string
  navigationStyle: string
  imageLayout: string
  imageOrientation: string
  imageSizing: string
  galleryWidth: string
  coverImageId: string | null
  companionCoverImageId?: string | null
  // Branding fields (from creator_branding table)
  studioName: string | null
  logoUrl: string | null
  logoLightUrl: string | null
  logoDarkUrl: string | null
  logoTransparentUrl: string | null
  logoSvgUrl: string | null
  logoSize: string | null
  brandColor: string | null
  coverBrandingVisible: boolean
  navBrandingVisible: boolean
  canUseBranding?: boolean
  createdAt: string
  updatedAt: string
}

type ActiveSection = 'theme' | 'cover' | 'typography' | 'colors' | 'grid' | 'general' | 'branding'

type CreatorBrandingDraft = {
  studioName: string | null
  logoLightUrl: string | null
  logoDarkUrl: string | null
  logoTransparentUrl: string | null
  logoSvgUrl: string | null
  logoSize: string
  brandColor: string
  coverBrandingVisible: boolean
  navBrandingVisible: boolean
}

/**
 * Sample gallery data for empty galleries - used only in preview mode.
 * Never mixed with actual gallery data.
 */
function getSampleGallery(themeId: GalleryThemeId): {
  photos: GalleryPhoto[]
  title: string
  collections: Array<{ id: string; title: string; photos: GalleryPhoto[] }>
} {
  const samplePhotos: GalleryPhoto[] = [
    {
      id: 'sample-1',
      filename: 'Portrait 1',
      displayUrl: '/sample-portrait-1.svg',
      thumbnailUrl: '/sample-portrait-1-thumb.svg',
      mimeType: 'image/svg+xml',
      width: 1200,
      height: 800,
      captureDate: '2024-01-15T10:00:00Z',
      sortOrder: 0,
      isHidden: false,
      isFavorite: false,
      isSelected: false,
      downloadCount: 0,
    },
    {
      id: 'sample-2',
      filename: 'Landscape 1',
      displayUrl: '/sample-landscape-1.svg',
      thumbnailUrl: '/sample-landscape-1-thumb.svg',
      mimeType: 'image/svg+xml',
      width: 1200,
      height: 800,
      captureDate: '2024-01-16T14:30:00Z',
      sortOrder: 1,
      isHidden: false,
      isFavorite: false,
      isSelected: false,
      downloadCount: 0,
    },
    {
      id: 'sample-3',
      filename: 'Portrait 2',
      displayUrl: '/sample-portrait-2.svg',
      thumbnailUrl: '/sample-portrait-2-thumb.svg',
      mimeType: 'image/svg+xml',
      width: 1200,
      height: 800,
      captureDate: '2024-01-17T09:15:00Z',
      sortOrder: 2,
      isHidden: false,
      isFavorite: false,
      isSelected: false,
      downloadCount: 0,
    },
    {
      id: 'sample-4',
      filename: 'Landscape 2',
      displayUrl: '/sample-landscape-2.svg',
      thumbnailUrl: '/sample-landscape-2-thumb.svg',
      mimeType: 'image/svg+xml',
      width: 1200,
      height: 800,
      captureDate: '2024-01-18T16:45:00Z',
      sortOrder: 3,
      isHidden: false,
      isFavorite: false,
      isSelected: false,
      downloadCount: 0,
    },
    {
      id: 'sample-5',
      filename: 'Detail Shot',
      displayUrl: '/sample-detail-1.svg',
      thumbnailUrl: '/sample-detail-1-thumb.svg',
      mimeType: 'image/svg+xml',
      width: 1200,
      height: 800,
      captureDate: '2024-01-19T11:20:00Z',
      sortOrder: 4,
      isHidden: false,
      isFavorite: false,
      isSelected: false,
      downloadCount: 0,
    },
  ]

  const sampleCollections = [
    { id: 'collection-1', title: 'Featured', photos: samplePhotos.slice(0, 3) },
    { id: 'collection-2', title: 'Recent', photos: samplePhotos.slice(3) },
  ]

  const themeTitles: Record<GalleryThemeId, string> = {
    minimal: 'My Photography Collection', editorial: 'Visual Story', cinematic: 'Cinema Portfolio',
    mosaic: 'Image Grid', story: 'Narrative Journey', monograph: 'A Photographic Monograph',
    contact: 'Contact Sheet', diptych: 'Two Perspectives', screening: 'Screening Room',
  }

  return {
    photos: samplePhotos.map((photo, index) => ({ ...photo, collectionId: index < 3 ? 'collection-1' : 'collection-2' })),
    title: themeTitles[themeId],
    collections: sampleCollections,
  }
}

export default function GalleryDesignTab({ galleryId, gallery, onRefresh }: GalleryDesignTabProps) {
  const [activeSection, setActiveSection] = useState<ActiveSection>('theme')
  const [savedTheme, setSavedTheme] = useState<SavedTheme | null>(null)
  const [draftTheme, setDraftTheme] = useState<SavedTheme | null>(null)
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [loading, setLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [coverPhotoId, setCoverPhotoId] = useState<string | null>(null)
  const [companionCoverPhotoId, setCompanionCoverPhotoId] = useState<string | null>(null)
  const [focalPoint, setFocalPoint] = useState({ x: 0.5, y: 0.5 })
  const [showResetDialog, setShowResetDialog] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [showMobileSheet, setShowMobileSheet] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(true)
  const [compareOpen, setCompareOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [compareLeft, setCompareLeft] = useState<GalleryThemeId>('monograph')
  const [compareRight, setCompareRight] = useState<GalleryThemeId>('contact')
  const [canUseBranding, setCanUseBranding] = useState(false)
  const [savedBranding, setSavedBranding] = useState<CreatorBrandingDraft | null>(null)
  const [brandingDraft, setBrandingDraft] = useState<CreatorBrandingDraft | null>(null)
  const [isSavingBranding, setIsSavingBranding] = useState(false)

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 1023px)')
    const checkMobile = () => {
      setIsMobile(narrow.matches)
      setShowMobileSheet(false)
    }
    if (narrow.matches) setPreviewDevice('mobile')
    checkMobile()
    narrow.addEventListener('change', checkMobile)
    return () => narrow.removeEventListener('change', checkMobile)
  }, [])

  const photos = (gallery.photos as GalleryPhoto[] | undefined) || []
  const galleryTitle = (gallery.title as string) || 'My Gallery'
  const galleryDescription = (gallery.description as string | undefined) || undefined

  // Derive current theme ID from saved theme name/type more robustly
  const currentThemeId = (draftTheme?.type && GALLERY_THEMES.some((theme) => theme.id === draftTheme.type)
    ? draftTheme.type as GalleryThemeId
    : GALLERY_THEMES.find((theme) => theme.label === draftTheme?.name)?.id) ?? 'minimal'

  // Load saved theme and creator branding on mount
  useEffect(() => {
    const loadTheme = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await fetch(`/api/galleries/${galleryId}/theme`)
        if (!response.ok) throw new Error('Failed to load design settings')
        const data = await response.json()
        setSavedTheme(data.theme)
        setDraftTheme(data.theme)
        setCanUseBranding(Boolean(data.theme?.canUseBranding))
        const brandingResponse = await fetch('/api/creator/branding', { cache: 'no-store' })
        if (brandingResponse.ok) {
          const brandingData = await brandingResponse.json()
          const branding = brandingData.branding as CreatorBrandingDraft
          setSavedBranding(branding)
          setBrandingDraft(branding)
          setCanUseBranding(Boolean(brandingData.canUseBranding))
        } else {
          const brandingError = await brandingResponse.json().catch(() => null) as { error?: string } | null
          throw new Error(brandingError?.error || 'Unable to load studio branding')
        }
        setCoverPhotoId(data.theme?.coverImageId ?? data.gallery?.coverPhotoId ?? null)
        setCompanionCoverPhotoId(data.theme?.companionCoverImageId ?? null)
        setFocalPoint({ x: (data.theme?.coverFocalX ?? 50) / 100, y: (data.theme?.coverFocalY ?? 50) / 100 })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load design settings')
      } finally {
        setLoading(false)
      }
    }

    loadTheme()
  }, [galleryId])

  // Editing stays local. The database is only updated when the creator presses Save.
  const updateTheme = useCallback((updates: Partial<SavedTheme>) => {
    setDraftTheme(current => current ? { ...current, ...updates, type: updates.type ?? current.type ?? 'custom' } : current)
  }, [])

  const saveTheme = useCallback(async () => {
    if (!draftTheme || !savedTheme) return
    setIsSaving(true)
    setError(null)
    try {
      const payload = {
        ...draftTheme, coverImageId: coverPhotoId || null, companionCoverImageId: companionCoverPhotoId || null,
        coverFocalX: Math.round(focalPoint.x * 100), coverFocalY: Math.round(focalPoint.y * 100),
        presetId: currentThemeId, type: draftTheme.type,
      }
      const response = await fetch(`/api/galleries/${galleryId}/theme`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to save theme')
      setSavedTheme(data.theme)
      setDraftTheme(data.theme)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save design')
    } finally {
      setIsSaving(false)
    }
  }, [draftTheme, savedTheme, galleryId, onRefresh, currentThemeId, coverPhotoId, companionCoverPhotoId, focalPoint])

  const discardThemeChanges = () => {
    setDraftTheme(savedTheme)
    setCoverPhotoId(savedTheme?.coverImageId ?? ((gallery.coverPhotoId as string) || null))
    setCompanionCoverPhotoId(savedTheme?.companionCoverImageId ?? null)
    setFocalPoint({ x: (savedTheme?.coverFocalX ?? 50) / 100, y: (savedTheme?.coverFocalY ?? 50) / 100 })
    setError(null)
  }

  const updateBrandingDraft = (updates: Partial<CreatorBrandingDraft>) => {
    setBrandingDraft((current) => current ? { ...current, ...updates } : current)
    setDraftTheme((current) => current ? { ...current, ...updates } : current)
  }

  const discardBrandingChanges = () => {
    setBrandingDraft(savedBranding)
    setDraftTheme((current) => current && savedBranding ? { ...current, ...savedBranding } : current)
    setError(null)
  }

  const saveBranding = async () => {
    if (!brandingDraft || !canUseBranding || isSavingBranding) return
    setIsSavingBranding(true)
    setError(null)
    try {
      const response = await fetch('/api/creator/branding', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(brandingDraft),
      })
      const result = await response.json() as { branding?: CreatorBrandingDraft; error?: string }
      if (!response.ok || !result.branding) throw new Error(result.error || 'Failed to save studio branding')
      setSavedBranding(result.branding)
      setBrandingDraft(result.branding)
      setDraftTheme((current) => current ? { ...current, ...result.branding } : current)
      setSavedTheme((current) => current ? { ...current, ...result.branding } : current)
      const refreshedTheme = await fetch(`/api/galleries/${galleryId}/theme`, { cache: 'no-store' })
      if (refreshedTheme.ok) {
        const payload = await refreshedTheme.json() as { theme?: SavedTheme }
        if (payload.theme) {
          const sharedBrandFields = {
            studioName: payload.theme.studioName,
            logoUrl: payload.theme.logoUrl,
            logoLightUrl: payload.theme.logoLightUrl,
            logoDarkUrl: payload.theme.logoDarkUrl,
            logoTransparentUrl: payload.theme.logoTransparentUrl,
            logoSvgUrl: payload.theme.logoSvgUrl,
            logoSize: payload.theme.logoSize,
            brandColor: payload.theme.brandColor,
            coverBrandingVisible: payload.theme.coverBrandingVisible,
            navBrandingVisible: payload.theme.navBrandingVisible,
          }
          setSavedTheme((current) => current ? { ...current, ...sharedBrandFields } : payload.theme!)
          setDraftTheme((current) => current ? { ...current, ...sharedBrandFields } : payload.theme!)
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Failed to save studio branding')
    } finally {
      setIsSavingBranding(false)
    }
  }

  const applyThemePreset = (themeId: GalleryThemeId | null) => {
    if (!themeId) return
    const theme = getGalleryTheme(themeId)
    setFocalPoint({ x: theme.preset.coverFocalX / 100, y: theme.preset.coverFocalY / 100 })
    updateTheme({ ...theme.preset, name: theme.label, type: theme.id } as Partial<SavedTheme>)
  }

  const resetToThemeDefaults = () => {
    applyThemePreset(currentThemeId)
    setShowResetDialog(false)
  }

  // Build preview data: use real gallery photos when available, sample data when empty
  const mergedTheme = getGalleryTheme(currentThemeId)
  const composed = isComposedGalleryTheme(currentThemeId)
  const sampleGallery = getSampleGallery(currentThemeId)
  const hasRealPhotos = photos.length > 0
  const isPreviewMode = !hasRealPhotos
  const previewTitle = hasRealPhotos ? galleryTitle : sampleGallery.title
  const previewDescription = hasRealPhotos ? galleryDescription : undefined
  const visibleSets = ((gallery.collections as Array<Record<string, unknown>> | undefined) ?? [])
    .filter((set) => set.clientVisibility !== 'none' && (gallery.clientId ? set.clientVisibility !== 'guest' : set.clientVisibility !== 'authorized'))
  const allowedSets = new Set(visibleSets.map((set) => String(set.id)))
  const visiblePhotos = photos.filter((photo) => !photo.isHidden && (!photo.collectionId || allowedSets.has(photo.collectionId)))
  const previewPhotos = hasRealPhotos ? visiblePhotos : sampleGallery.photos
  const previewCollections = hasRealPhotos ? visibleSets.map((set) => ({
    id: String(set.id),
    title: String(set.title ?? 'Set'),
    description: typeof set.description === 'string' ? set.description : undefined,
    photos: visiblePhotos.filter((photo) => photo.collectionId === set.id),
  })) : sampleGallery.collections

  if (loading || !savedTheme || !draftTheme) {
    return <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
      {loading ? <p role="status" className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" />Loading design settings…</p>
        : <p role="alert">{error ?? 'Unable to load design settings.'}</p>}
    </div>
  }

  const selectedCover = previewPhotos.find((photo) => photo.id === coverPhotoId) ?? previewPhotos.find((photo) => !photo.mimeType?.startsWith('video/'))
  const previewImageUrl = selectedCover?.displayUrl || selectedCover?.thumbnailUrl || ''
  const galleryDesignDraft = draftTheme ? { ...draftTheme, studioName: savedTheme.studioName, logoUrl: savedTheme.logoUrl, logoLightUrl: savedTheme.logoLightUrl, logoDarkUrl: savedTheme.logoDarkUrl, logoTransparentUrl: savedTheme.logoTransparentUrl, logoSvgUrl: savedTheme.logoSvgUrl, logoSize: savedTheme.logoSize, brandColor: savedTheme.brandColor, coverBrandingVisible: savedTheme.coverBrandingVisible, navBrandingVisible: savedTheme.navBrandingVisible } : draftTheme
  const hasChanges = JSON.stringify(savedTheme) !== JSON.stringify(galleryDesignDraft) ||
    (coverPhotoId ?? null) !== (savedTheme.coverImageId ?? ((gallery.coverPhotoId as string) || null)) ||
    (companionCoverPhotoId ?? null) !== (savedTheme.companionCoverImageId ?? null) ||
    Math.round(focalPoint.x * 100) !== savedTheme.coverFocalX || Math.round(focalPoint.y * 100) !== savedTheme.coverFocalY

  // Section navigation for desktop
  const sections = [
    { id: 'theme' as const, label: 'Theme' },
    { id: 'cover' as const, label: 'Cover' },
    { id: 'typography' as const, label: 'Typography' },
    { id: 'colors' as const, label: 'Colors' },
    { id: 'grid' as const, label: 'Grid' },
    { id: 'general' as const, label: 'General' },
    { id: 'branding' as const, label: 'Branding' },
  ]

  const inspector = <div className="space-y-4">
    <nav className="flex flex-wrap gap-1 border-b pb-3" aria-label="Design sections">
      {sections.map((section) => <Button key={section.id} type="button" size="sm"
        variant={activeSection === section.id ? 'secondary' : 'ghost'} aria-pressed={activeSection === section.id}
        onClick={() => setActiveSection(section.id)}>{section.label}</Button>)}
    </nav>
          {/* THEME SECTION */}
          {activeSection === 'theme' && (
            <div className="space-y-4">
              <GalleryThemeSelector
                galleryId={galleryId}
                onThemeChange={applyThemePreset}
                currentThemeId={currentThemeId}
                isSaving={isSaving}
                previewPhotos={previewPhotos}
                previewCollections={previewCollections}
              />
            </div>
          )}

          {/* COVER SECTION */}
          {activeSection === 'cover' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-[var(--color-text-primary)]">Cover Settings</h3>
                {currentThemeId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowResetDialog(true)}
                    disabled={isSaving}
                    className="text-xs text-red-600 hover:bg-red-50"
                  >
                    <RotateCcw className="w-3 h-3 mr-1" />
                    Reset to Defaults
                  </Button>
                )}
              </div>

          {/* Theme-aware cover preview */}
          <div className="space-y-3">
            {/* Theme-colored cover placeholder */}
            <div className="relative aspect-video rounded-lg overflow-hidden bg-[var(--color-bg-soft)] border border-[var(--color-border-subtle)]">
              {/* Show sample gallery when no real cover photo, or real photos otherwise */}
              {previewImageUrl ? (
                <GalleryMedia
                  src={previewImageUrl}
                  alt={selectedCover?.filename || 'Gallery cover preview'}
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <div
                  className="absolute inset-0 flex items-center justify-center"
                  style={{
                    backgroundColor: mergedTheme?.preset.backgroundColor || '#F8F9FA',
                    color: mergedTheme?.preset.textColor || '#6B7280',
                  }}
                >
                  <div className="text-center">
                    <h4 className="text-lg font-light">
                      {previewTitle || 'My Gallery'}
                    </h4>
                    <p className="text-sm text-gray-400">
                      Upload photos to see your gallery with {savedTheme?.name || 'a theme'}
                    </p>
                  </div>
                </div>
              )}
              <div
                className="absolute w-6 h-6 border-2 border-white rounded-full shadow-lg"
                style={{
                  left: `${focalPoint.x * 100}%`,
                  top: `${focalPoint.y * 100}%`,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <div className="absolute inset-0 rounded-full border border-black/30" />
              </div>
            </div>

            <div className="border-t border-[var(--color-border-subtle)] pt-4">
              <label className="block space-y-2 text-xs font-medium text-muted-foreground">Horizontal focal point · {Math.round(focalPoint.x * 100)}%
                <input type="range" min="0" max="100" value={focalPoint.x * 100}
                  onChange={(event) => setFocalPoint({ ...focalPoint, x: Number(event.target.value) / 100 })} className="w-full accent-primary" />
              </label>
            </div>

            <label className="block space-y-2 text-xs font-medium text-muted-foreground">Vertical focal point · {Math.round(focalPoint.y * 100)}%
              <input type="range" min="0" max="100" value={focalPoint.y * 100}
                onChange={(event) => setFocalPoint({ ...focalPoint, y: Number(event.target.value) / 100 })} className="w-full accent-primary" />
            </label>

            <label className="block space-y-2 text-xs font-medium text-muted-foreground">Cover image
              <SelectCompat aria-label="Cover image" value={coverPhotoId || ''} onChange={(event) => setCoverPhotoId(event.target.value || null)} className="w-full">
                <option value="">Automatic cover</option>
                {visiblePhotos.filter((photo) => !photo.mimeType?.startsWith('video/')).map((photo) => <option key={photo.id} value={photo.id}>{photo.filename}</option>)}
              </SelectCompat>
            </label>
                {currentThemeId === 'diptych' && <label className="block space-y-2 text-xs font-medium text-[var(--color-text-muted)]">Second cover image
                  <SelectCompat aria-label="Second cover image" value={companionCoverPhotoId || ''} onChange={(event) => setCompanionCoverPhotoId(event.target.value || null)} className="w-full gallery-input">
                    <option value="">Automatic eligible still</option>
                    {visiblePhotos.filter((photo) => photo.id !== coverPhotoId && !photo.mimeType?.startsWith('video/')).map((photo) => <option key={photo.id} value={photo.id}>{photo.filename}</option>)}
                  </SelectCompat>
                </label>}
                {(!composed || currentThemeId === 'monograph') && (<div className="border-t border-[var(--color-border-subtle)] pt-4">
                  <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Cover Composition</label>
                  <SelectCompat
                    value={draftTheme.coverComposition || 'full_image'}
                    onChange={(e) => void updateTheme({ coverComposition: e.target.value })}
                    className="w-full gallery-input"
                  >
                    <option value="full_image">{composed ? 'Unframed' : 'Full image'}</option>
                    <option value="framed">Framed</option>
                    {!composed && <option value="split">Split (Image + Text)</option>}
                    {!composed && <option value="offset">Offset (Asymmetric)</option>}
                    {!composed && <option value="centered">Centered</option>}
                    {!composed && <option value="minimal">Minimal (Text Only)</option>}
                    {!composed && <option value="label">Label (Typography)</option>}
                    {!composed && <option value="editorial">Editorial (Magazine)</option>}
                  </SelectCompat>
                </div>)}
              </div>
            </div>
          )}

          {/* TYPOGRAPHY SECTION */}
          {activeSection === 'typography' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-[var(--color-text-primary)]">Typography</h3>
                {currentThemeId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowResetDialog(true)}
                    disabled={isSaving}
                    className="text-xs text-red-600 hover:bg-red-50"
                  >
                    <RotateCcw className="w-3 h-3 mr-1" />
                    Reset to Defaults
                  </Button>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">
                  Font Family
                </label>
                <SelectCompat
                  value={draftTheme.fontFamily}
                  onChange={(e) => void updateTheme({ fontFamily: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="sans">Sans Serif (Modern)</option>
                  <option value="serif">Serif (Editorial)</option>
                  <option value="modern">Modern (Geometric)</option>
                  <option value="editorial">Editorial (Story)</option>
                  <option value="system-rounded">Soft Rounded</option>
                </SelectCompat>
              </div>

              <p className="text-xs text-[var(--color-text-muted)]">
                Font family changes how your gallery title, descriptions, and labels appear.
              </p>
            </div>
          )}

          {/* COLORS SECTION */}
          {activeSection === 'colors' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-[var(--color-text-primary)]">Color Scheme</h3>
                {currentThemeId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowResetDialog(true)}
                    disabled={isSaving}
                    className="text-xs text-red-600 hover:bg-red-50"
                  >
                    <RotateCcw className="w-3 h-3 mr-1" />
                    Reset to Defaults
                  </Button>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draftTheme.accentColor}
                    onChange={(e) => void updateTheme({ accentColor: e.target.value })}
                    className="w-12 h-10 rounded-lg border border-[var(--color-border-subtle)] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={draftTheme.accentColor}
                    onChange={(e) => void updateTheme({ accentColor: e.target.value })}
                    className="flex-1 gallery-input text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Background Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draftTheme.backgroundColor}
                    onChange={(e) => void updateTheme({ backgroundColor: e.target.value })}
                    className="w-12 h-10 rounded-lg border border-[var(--color-border-subtle)] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={draftTheme.backgroundColor}
                    onChange={(e) => void updateTheme({ backgroundColor: e.target.value })}
                    className="flex-1 gallery-input text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Text Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draftTheme.textColor}
                    onChange={(e) => void updateTheme({ textColor: e.target.value })}
                    className="w-12 h-10 rounded-lg border border-[var(--color-border-subtle)] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={draftTheme.textColor}
                    onChange={(e) => void updateTheme({ textColor: e.target.value })}
                    className="flex-1 gallery-input text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">
                  Border Radius: {draftTheme.borderRadius}px
                </label>
                <input
                  type="range"
                  aria-label="Horizontal focal point"
                  min="0"
                  max="24"
                  value={draftTheme.borderRadius}
                  onChange={(e) => void updateTheme({ borderRadius: parseInt(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          )}

          {/* GRID SECTION */}
          {activeSection === 'grid' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-[var(--color-text-primary)]">Grid & Layout</h3>
                {currentThemeId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowResetDialog(true)}
                    disabled={isSaving}
                    className="text-xs text-red-600 hover:bg-red-50"
                  >
                    <RotateCcw className="w-3 h-3 mr-1" />
                    Reset to Defaults
                  </Button>
                )}
              </div>

              {!composed && <>
              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Grid Style</label>
                <SelectCompat
                  value={draftTheme.gridStyle}
                  onChange={(e) => void updateTheme({ gridStyle: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="masonry">Masonry (Varied Heights)</option>
                  <option value="vertical">Vertical (Column Stack)</option>
                  <option value="horizontal">Horizontal (Row Stack)</option>
                  <option value="uniform">Uniform (Equal Sizes)</option>
                </SelectCompat>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Thumbnail Size</label>
                <SelectCompat
                  value={draftTheme.thumbnailSize}
                  onChange={(e) => void updateTheme({ thumbnailSize: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="small">Small (Compact View)</option>
                  <option value="regular">Regular (Balanced)</option>
                  <option value="large">Large (Spacious)</option>
                </SelectCompat>
              </div>
              </>}

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Grid Spacing</label>
                <SelectCompat
                  value={draftTheme.gridSpacing}
                  onChange={(e) => void updateTheme({ gridSpacing: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="tight">Tight (Minimal Gap)</option>
                  <option value="regular">Regular (Balanced Gap)</option>
                  <option value="wide">Wide (Spacious Gap)</option>
                </SelectCompat>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Aspect Ratio</label>
                <SelectCompat
                  value={draftTheme.aspectRatio}
                  onChange={(e) => void updateTheme({ aspectRatio: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="auto">Auto (Original Proportions)</option>
                  <option value="1:1">Square (1:1)</option>
                  <option value="16:9">Widescreen (16:9)</option>
                  <option value="4:3">Standard (4:3)</option>
                  <option value="3:2">Classic (3:2)</option>
                </SelectCompat>
              </div>

              {((!composed && draftTheme.gridStyle === 'masonry') || currentThemeId === 'contact' || currentThemeId === 'screening') && (
                <div>
                  <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">
                    {composed ? 'Columns' : 'Masonry columns'} · {draftTheme.masonryColumns}
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="6"
                    value={draftTheme.masonryColumns}
                    onChange={(e) => void updateTheme({ masonryColumns: parseInt(e.target.value) })}
                    className="w-full"
                  />
                </div>
              )}

              {!composed && <>
              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Image Layout</label>
                <SelectCompat
                  value={draftTheme.imageLayout || 'small_columns'}
                  onChange={(e) => void updateTheme({ imageLayout: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="small_columns">Small Columns (Masonry Grid)</option>
                  <option value="small_rows">Small Rows (Horizontal Strips)</option>
                  <option value="large_rows">Large Rows (Editorial)</option>
                </SelectCompat>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Image Orientation</label>
                <SelectCompat
                  value={draftTheme.imageOrientation || 'balanced'}
                  onChange={(e) => void updateTheme({ imageOrientation: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="balanced">Balanced (Mixed)</option>
                  <option value="portrait">Portrait Optimized</option>
                  <option value="landscape">Landscape Optimized</option>
                </SelectCompat>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Image Sizing</label>
                <SelectCompat
                  value={draftTheme.imageSizing || 'medium'}
                  onChange={(e) => void updateTheme({ imageSizing: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="small">Small (Compact)</option>
                  <option value="medium">Medium (Balanced)</option>
                  <option value="large">Large (Spacious)</option>
                </SelectCompat>
              </div>
              </>}

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Gallery Width</label>
                <SelectCompat
                  value={draftTheme.galleryWidth || 'focused'}
                  onChange={(e) => void updateTheme({ galleryWidth: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="focused">Focused (Narrow)</option>
                  <option value="wide">Wide</option>
                  <option value="full">Full Width</option>
                </SelectCompat>
              </div>
            </div>
          )}

          {/* GENERAL SECTION */}
          {activeSection === 'general' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-[var(--color-text-primary)]">General Settings</h3>
                {currentThemeId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowResetDialog(true)}
                    disabled={isSaving}
                    className="text-xs text-red-600 hover:bg-red-50"
                  >
                    <RotateCcw className="w-3 h-3 mr-1" />
                    Reset to Defaults
                  </Button>
                )}
              </div>

              {!composed && (<div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Navigation Style</label>
                <SelectCompat
                  value={draftTheme.navigationStyle}
                  onChange={(e) => void updateTheme({ navigationStyle: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="icons-and-text">Icons with Text</option>
                  <option value="icons-only">Icons Only</option>
                </SelectCompat>
              </div>)}

              <div className="border-t border-[var(--color-border-subtle)] pt-4 space-y-3">
                <h4 className="text-xs font-medium text-[var(--color-text-primary)] uppercase tracking-widest">
                  Visibility Options
                </h4>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftTheme.showCollections}
                    onChange={(e) => void updateTheme({ showCollections: e.target.checked })}
                    className="w-4 h-4 rounded border-[var(--color-border-subtle)] accent-[var(--color-accent)]"
                  />
                  <span className="text-sm text-[var(--color-text-primary)]">Show Collections</span>
                </label>
              </div>

              <div className="bg-[var(--color-bg-soft)] border border-[var(--color-border-subtle)] rounded-lg p-3">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Current theme: <span className="font-semibold text-[var(--color-text-primary)]">
                    {draftTheme.name}
                  </span>
                </p>
                <p className="text-xs text-[var(--color-text-muted)] mt-1">Type: {draftTheme.type}</p>
              </div>
            </div>
          )}

          {/* BRANDING SECTION */}
          {activeSection === 'branding' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div><h3 className="text-sm font-medium text-[var(--color-text-primary)]">Studio branding</h3><p className="mt-1 text-xs text-muted-foreground">Shared across your galleries. Save separately from this gallery’s design.</p></div>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {canUseBranding ? 'Custom branding enabled' : 'Upgrade to enable custom branding'}
                </p>
              </div>

              {!canUseBranding && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-sm text-amber-800">
                    Custom branding is a paid feature. <a href="/settings/billing" className="underline hover:text-amber-600">Upgrade your plan</a> to unlock.
                  </p>
                </div>
              )}

              {canUseBranding && <>
              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Studio Name</label>
                <Input
                  value={brandingDraft?.studioName || ''}
                  onChange={(e) => updateBrandingDraft({ studioName: e.target.value || null })}
                  placeholder="Your Studio Name"
                  className="gallery-input"
                  disabled={!canUseBranding}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Brand Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={brandingDraft?.brandColor || '#000000'}
                    onChange={(e) => updateBrandingDraft({ brandColor: e.target.value })}
                    className="w-12 h-10 rounded-lg border border-[var(--color-border-subtle)] cursor-pointer"
                    disabled={!canUseBranding}
                  />
                  <input
                    type="text"
                    value={brandingDraft?.brandColor || '#000000'}
                    onChange={(e) => updateBrandingDraft({ brandColor: e.target.value })}
                    className="flex-1 gallery-input text-xs"
                    disabled={!canUseBranding}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Logo (Light)</label>
                <div className="flex items-center gap-2">
                  <Input
                    value={brandingDraft?.logoLightUrl || ''}
                    onChange={(e) => updateBrandingDraft({ logoLightUrl: e.target.value || null })}
                    placeholder="https://example.com/logo-light.png"
                    className="flex-1 gallery-input"
                    disabled={!canUseBranding}
                  />
                  {brandingDraft?.logoLightUrl && (
                    <img src={brandingDraft.logoLightUrl} alt="Logo preview" className="h-8 w-auto rounded" />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Logo (Dark)</label>
                <div className="flex items-center gap-2">
                  <Input
                    value={brandingDraft?.logoDarkUrl || ''}
                    onChange={(e) => updateBrandingDraft({ logoDarkUrl: e.target.value || null })}
                    placeholder="https://example.com/logo-dark.png"
                    className="flex-1 gallery-input"
                    disabled={!canUseBranding}
                  />
                  {brandingDraft?.logoDarkUrl && (
                    <img src={brandingDraft.logoDarkUrl} alt="Logo preview" className="h-8 w-auto rounded" />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Logo (Transparent)</label>
                <div className="flex items-center gap-2">
                  <Input
                    value={brandingDraft?.logoTransparentUrl || ''}
                    onChange={(e) => updateBrandingDraft({ logoTransparentUrl: e.target.value || null })}
                    placeholder="https://example.com/logo-transparent.png"
                    className="flex-1 gallery-input"
                    disabled={!canUseBranding}
                  />
                  {brandingDraft?.logoTransparentUrl && (
                    <img src={brandingDraft.logoTransparentUrl} alt="Logo preview" className="h-8 w-auto rounded bg-gray-100" />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Logo Size</label>
                <SelectCompat
                  value={brandingDraft?.logoSize || 'medium'}
                  onChange={(e) => updateBrandingDraft({ logoSize: e.target.value })}
                  className="w-full gallery-input"
                  disabled={!canUseBranding}
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </SelectCompat>
              </div>

              <div className="border-t border-[var(--color-border-subtle)] pt-4 space-y-3">
                <h4 className="text-xs font-medium text-[var(--color-text-primary)] uppercase tracking-widest">
                  Visibility
                </h4>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={brandingDraft?.coverBrandingVisible ?? true}
                    onChange={(e) => updateBrandingDraft({ coverBrandingVisible: e.target.checked })}
                    className="w-4 h-4 rounded border-[var(--color-border-subtle)] accent-[var(--color-accent)]"
                    disabled={!canUseBranding}
                  />
                  <span className="text-sm text-[var(--color-text-primary)]">Show branding on cover</span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={brandingDraft?.navBrandingVisible ?? true}
                    onChange={(e) => updateBrandingDraft({ navBrandingVisible: e.target.checked })}
                    className="w-4 h-4 rounded border-[var(--color-border-subtle)] accent-[var(--color-accent)]"
                    disabled={!canUseBranding}
                  />
                  <span className="text-sm text-[var(--color-text-primary)]">Show branding in navigation</span>
                </label>
              </div>
              </>}
              {canUseBranding && <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                <Button type="button" variant="outline" disabled={isSavingBranding || JSON.stringify(brandingDraft) === JSON.stringify(savedBranding)} onClick={discardBrandingChanges}>Discard studio branding</Button>
                <Button type="button" variant="primary" disabled={!canUseBranding || isSavingBranding || JSON.stringify(brandingDraft) === JSON.stringify(savedBranding)} onClick={() => void saveBranding()}>{isSavingBranding ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}{isSavingBranding ? 'Saving branding…' : 'Save studio branding'}</Button>
              </div>}
            </div>
          )}

  </div>

  function renderPreview(themeId: GalleryThemeId, useDraft: boolean, mediaLimit?: number) {
    const theme = getGalleryTheme(themeId)
    const settings = useDraft ? {
      ...draftTheme,
      ...brandingDraft,
      coverImageId: coverPhotoId,
      companionCoverImageId: companionCoverPhotoId,
      coverFocalX: Math.round(focalPoint.x * 100),
      coverFocalY: Math.round(focalPoint.y * 100),
      masonryColumns: previewDevice === 'mobile' ? Math.min(2, draftTheme!.masonryColumns) : draftTheme!.masonryColumns,
    } : theme.preset
    return <GalleryViewer key={themeId} id={galleryId} title={previewTitle} description={previewDescription}
      themeId={themeId} themePreset={{ ...settings, studioName: brandingDraft?.studioName, logoLightUrl: brandingDraft?.logoLightUrl, logoDarkUrl: brandingDraft?.logoDarkUrl, logoTransparentUrl: brandingDraft?.logoTransparentUrl, logoSvgUrl: brandingDraft?.logoSvgUrl, logoSize: brandingDraft?.logoSize, brandColor: brandingDraft?.brandColor, coverBrandingVisible: brandingDraft?.coverBrandingVisible, navBrandingVisible: brandingDraft?.navBrandingVisible } as GalleryThemePreset} photos={mediaLimit ? previewPhotos.slice(0, mediaLimit) : previewPhotos}
      collections={previewCollections} allowDownloads={false} allowFavorites={false} allowSelections={false}
      allowComments={false} isClient />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div>
          <h3 className="text-sm font-semibold">Gallery design</h3>
          <p className="text-xs text-muted-foreground" role="status">{isSaving ? 'Saving design…' : hasChanges ? 'Unsaved changes' : 'All gallery design changes saved'}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={discardThemeChanges} disabled={isSaving || !hasChanges}>Discard</Button>
          <Button type="button" variant="primary" size="sm" onClick={() => void saveTheme()} disabled={isSaving || !hasChanges}>
            {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            {isSaving ? 'Saving…' : 'Save design'}
          </Button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}

      <Sheet open={showMobileSheet} onOpenChange={setShowMobileSheet}>
        <SheetContent side="bottom" className="max-h-[85svh]">
          <SheetHeader><SheetTitle>Design controls</SheetTitle><SheetDescription>Changes appear in the live preview.</SheetDescription></SheetHeader>
          {isMobile && <div className="min-h-0 overflow-y-auto px-4 pb-6">{inspector}</div>}
        </SheetContent>
      </Sheet>
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-h-[92svh] overflow-auto sm:max-w-6xl">
          <DialogHeader>
            <DialogTitle>Compare themes</DialogTitle>
            <DialogDescription>Explore two layouts with the same photos. Apply one to your design draft.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 md:grid-cols-2">
            {[{ side: 'First', id: compareLeft, set: setCompareLeft }, { side: 'Second', id: compareRight, set: setCompareRight }].map((comparison) => (
              <section key={comparison.side} className="min-w-0 space-y-2">
                <div className="flex items-center gap-2">
                  <SelectCompat aria-label={`${comparison.side} comparison theme`} value={comparison.id}
                    onChange={(event) => comparison.set(event.target.value as GalleryThemeId)}>
                    {GALLERY_THEMES.map((theme) => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
                  </SelectCompat>
                  <Button type="button" size="sm" variant="outline" onClick={() => {
                    applyThemePreset(comparison.id)
                    setCompareOpen(false)
                  }}>Use {getGalleryTheme(comparison.id).label}</Button>
                </div>
                <div className="max-h-[49svh] overflow-auto rounded-md border">
                  {renderPreview(comparison.id, false, 8)}
                </div>
              </section>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={expanded} onOpenChange={setExpanded}>
        <DialogContent className="max-h-[94svh] overflow-y-auto sm:max-w-[min(94vw,90rem)]">
          <DialogHeader><DialogTitle>Gallery preview</DialogTitle><DialogDescription>{mergedTheme.label} · design draft</DialogDescription></DialogHeader>
          <div className={previewDevice === 'mobile' ? 'mx-auto w-full max-w-[390px]' : 'w-full'}>{renderPreview(currentThemeId, true)}</div>
        </DialogContent>
      </Dialog>

      {/* Reset to Defaults Dialog */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reset to Theme Defaults?</DialogTitle>
            <DialogDescription>
              This will discard all your custom changes and restore the original &ldquo;{currentThemeId ? getGalleryTheme(currentThemeId).label : 'theme'}&rdquo; preset settings. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowResetDialog(false)}>Cancel</Button>
            <Button variant="destructive" onClick={resetToThemeDefaults} disabled={isSaving}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset to Defaults
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Canvas preview with an optional, narrow inspector */}
      <div className="flex min-h-[72vh] flex-col gap-3 lg:flex-row">
        {!isMobile && <aside className={cn('shrink-0 border-r pr-3', inspectorOpen ? 'w-72' : 'w-12')} aria-label="Design inspector">
          <Button type="button" variant="ghost" size={inspectorOpen ? 'sm' : 'icon-sm'} className={inspectorOpen ? 'mb-2 w-full justify-between' : ''}
            onClick={() => setInspectorOpen(!inspectorOpen)} aria-expanded={inspectorOpen} aria-label={inspectorOpen ? 'Collapse design inspector' : 'Expand design inspector'}>
            {inspectorOpen ? <>Design inspector <PanelLeftClose aria-hidden="true" /></> : <PanelLeftOpen aria-hidden="true" />}
          </Button>
          {inspectorOpen && <div className="max-h-[75svh] overflow-y-auto px-1 pb-2">{inspector}</div>}
        </aside>}

        <section className="order-1 min-w-0 flex-1 overflow-hidden rounded-lg border lg:order-2" aria-label="Live gallery preview">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-card px-3 py-2">
            <div className="min-w-0">
              <p className="text-sm font-medium">Live preview</p>
              <p className="text-xs text-muted-foreground">{mergedTheme.label}{isPreviewMode ? ' · Sample media' : ''}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {isMobile && <Button type="button" variant="outline" size="sm" onClick={() => setShowMobileSheet(true)}>
                <SlidersHorizontal aria-hidden="true" />Design controls
              </Button>}
              <Button type="button" size="icon-sm" aria-label="Compare themes" title="Compare themes" variant="ghost" onClick={() => setCompareOpen(true)}><Columns2 /></Button>
              <Button type="button" size="icon-sm" aria-label="Desktop preview" title="Desktop preview" aria-pressed={previewDevice === 'desktop'} variant={previewDevice === 'desktop' ? 'secondary' : 'ghost'} onClick={() => setPreviewDevice('desktop')}><Monitor /></Button>
              <Button type="button" size="icon-sm" aria-label="Phone preview" title="Phone preview" aria-pressed={previewDevice === 'mobile'} variant={previewDevice === 'mobile' ? 'secondary' : 'ghost'} onClick={() => setPreviewDevice('mobile')}><Smartphone /></Button>
              <Button type="button" size="icon-sm" aria-label="Expand preview" title="Expand preview" variant="ghost" onClick={() => setExpanded(true)}><Maximize2 /></Button>
            </div>
          </div>
          <div className="max-h-[75svh] overflow-auto bg-muted/45">
            <div className={cn(previewDevice === 'mobile' ? 'mx-auto w-full max-w-[390px] border-x' : 'w-full')}>
              {renderPreview(currentThemeId, true)}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
