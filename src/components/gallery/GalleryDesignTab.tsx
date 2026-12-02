'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { CircleNotch as Loader2, WarningCircle as AlertCircle, Check, ArrowCounterClockwise as RotateCcw, X } from "@phosphor-icons/react"
import { GalleryMedia } from '@/components/gallery/viewers/media'
import { GALLERY_THEMES, type GalleryThemeId, type GalleryThemePreset, getGalleryTheme } from '@/lib/gallery/themes'
import GalleryThemeSelector from '@/components/gallery/GalleryThemeSelector'
import { GalleryViewer } from '@/components/gallery/viewers/wrapper'
import { SelectCompat } from '@/components/ui/select-compat';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from '@/components/ui/sheet';
import { useDesignSystem } from '@/components/ui/DesignSystemProvider';

interface GalleryPhoto {
  id: string
  thumbnailUrl: string
  displayUrl: string
  filename: string
  mimeType?: string | null
  width?: number
  height?: number
  captureDate?: string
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

interface CreatorBranding {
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
    { id: 'collection-1', title: 'Featured', photos: [] },
    { id: 'collection-2', title: 'Recent', photos: [] },
  ]

  const themeTitles: Record<GalleryThemeId, string> = {
    minimal: 'My Photography Collection',
    editorial: 'Visual Story',
    cinematic: 'Cinema Portfolio',
    mosaic: 'Image Grid',
    story: 'Narrative Journey',
  }

  return {
    photos: samplePhotos,
    title: themeTitles[themeId],
    collections: sampleCollections,
  }
}

export default function GalleryDesignTab({ galleryId, gallery, onRefresh }: GalleryDesignTabProps) {
  const [activeSection, setActiveSection] = useState<ActiveSection>('theme')
  const { theme: systemTheme, setTheme } = useDesignSystem()
  const [savedTheme, setSavedTheme] = useState<SavedTheme | null>(null)
  const [draftTheme, setDraftTheme] = useState<SavedTheme | null>(null)
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [loading, setLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [coverPhotoId, setCoverPhotoId] = useState<string | null>(null)
  const [focalPoint, setFocalPoint] = useState({ x: 0.5, y: 0.5 })
  const [customThemeName, setCustomThemeName] = useState('')
  const [showResetDialog, setShowResetDialog] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [showMobileSheet, setShowMobileSheet] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(true)
  const [creatorBranding, setCreatorBranding] = useState<CreatorBranding | null>(null)
  const [canUseBranding, setCanUseBranding] = useState(false)

  // For keyboard navigation in theme selector
  const themeSelectorRef = useRef<HTMLDivElement>(null)

  // Detect mobile viewport
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  const photos = (gallery.photos as GalleryPhoto[] | undefined) || []
  const galleryTitle = (gallery.title as string) || 'My Gallery'
  const galleryDescription = (gallery.description as string | undefined) || undefined

  // Derive current theme ID from saved theme name/type more robustly
  const currentThemeId = GALLERY_THEMES.find(
    t => t.label === draftTheme?.name
  )?.id ?? 'minimal'

  // Load saved theme and creator branding on mount
  useEffect(() => {
    const loadTheme = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await fetch(`/api/galleries/${galleryId}/theme`)
        if (response.ok) {
          const data = await response.json()
          setSavedTheme(data.theme)
          setDraftTheme(data.theme)
        }

        // Load cover photo separately
        const coverResponse = await fetch(`/api/galleries/${galleryId}`)
        if (coverResponse.ok) {
          const coverData = await coverResponse.json() as { gallery?: Record<string, unknown> }
          const g = coverData.gallery || {}
          setCoverPhotoId(String(g.cover_photo_id || ''))
          const fp = g.focal_point as Record<string, number> | undefined
          if (fp) {
            setFocalPoint({ x: fp.x ?? 0.5, y: fp.y ?? 0.5 })
          }
        }

        // Load creator branding and check entitlement
        const brandingResponse = await fetch(`/api/creator/branding`)
        if (brandingResponse.ok) {
          const brandingData = await brandingResponse.json()
          setCreatorBranding(brandingData.branding)
          setCanUseBranding(brandingData.canUseBranding)
        }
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
    setDraftTheme(current => current ? { ...current, ...updates, type: updates.type ?? 'custom' } : current)
  }, [])

  const saveTheme = useCallback(async () => {
    if (!draftTheme || !savedTheme) return
    setIsSaving(true)
    setError(null)
    try {
      const payload = { ...draftTheme }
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
  }, [draftTheme, savedTheme, galleryId, onRefresh])

  const discardThemeChanges = useCallback(() => {
    if (savedTheme) setDraftTheme(savedTheme)
  }, [savedTheme])

  const applyThemePreset = useCallback(async (themeId: GalleryThemeId | null, customName: string) => {
    if (!themeId) return
    const theme = GALLERY_THEMES.find(t => t.id === themeId)
    if (!theme) return

    const preset = theme.preset
    const themeName = customName.trim() ? customName : theme.label
    await updateTheme({
      name: themeName,
      type: customName.trim() ? 'custom' : 'preset',
      layout: preset.layout,
      accentColor: preset.accentColor,
      backgroundColor: preset.backgroundColor,
      textColor: preset.textColor,
      borderRadius: preset.borderRadius,
      showTitle: preset.showTitle,
      showDescription: preset.showDescription,
      showCollections: preset.showCollections,
      showLogo: preset.showLogo,
      masonryColumns: preset.masonryColumns,
      aspectRatio: preset.aspectRatio,
      fontFamily: preset.fontFamily,
      coverStyle: preset.coverStyle,
      coverComposition: preset.coverComposition,
      coverFocalX: preset.coverFocalX,
      coverFocalY: preset.coverFocalY,
      coverOverlayOpacity: preset.coverOverlayOpacity,
      gridStyle: preset.gridStyle,
      thumbnailSize: preset.thumbnailSize,
      gridSpacing: preset.gridSpacing,
      navigationStyle: preset.navigationStyle,
      imageLayout: preset.imageLayout,
      imageOrientation: preset.imageOrientation,
      imageSizing: preset.imageSizing,
      galleryWidth: preset.galleryWidth,
    } as Partial<SavedTheme>)
  }, [updateTheme])

  const resetToThemeDefaults = useCallback(async () => {
    if (!currentThemeId) return
    const theme = GALLERY_THEMES.find(t => t.id === currentThemeId)
    if (!theme) return

    const preset = theme.preset
    await updateTheme({
      name: theme.label,
      type: 'preset',
      layout: preset.layout,
      accentColor: preset.accentColor,
      backgroundColor: preset.backgroundColor,
      textColor: preset.textColor,
      borderRadius: preset.borderRadius,
      showTitle: preset.showTitle,
      showDescription: preset.showDescription,
      showCollections: preset.showCollections,
      showLogo: preset.showLogo,
      masonryColumns: preset.masonryColumns,
      aspectRatio: preset.aspectRatio,
      fontFamily: preset.fontFamily,
      coverStyle: preset.coverStyle,
      coverComposition: preset.coverComposition,
      coverFocalX: preset.coverFocalX,
      coverFocalY: preset.coverFocalY,
      coverOverlayOpacity: preset.coverOverlayOpacity,
      gridStyle: preset.gridStyle,
      thumbnailSize: preset.thumbnailSize,
      gridSpacing: preset.gridSpacing,
      navigationStyle: preset.navigationStyle,
      imageLayout: preset.imageLayout,
      imageOrientation: preset.imageOrientation,
      imageSizing: preset.imageSizing,
      galleryWidth: preset.galleryWidth,
    } as Partial<SavedTheme>)
    setShowResetDialog(false)
  }, [currentThemeId, updateTheme])

  const handleSetCover = useCallback(async (photoId: string) => {
    setIsSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${galleryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coverPhotoId: photoId }),
      })
      if (!response.ok) throw new Error('Failed to set cover')
      setCoverPhotoId(photoId)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set cover')
    } finally {
      setIsSaving(false)
    }
  }, [galleryId, onRefresh])

  const handleSaveFocalPoint = useCallback(async () => {
    setIsSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/galleries/${galleryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ focal_point: focalPoint }),
      })
      if (!response.ok) throw new Error('Failed to save focal point')
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save focal point')
    } finally {
      setIsSaving(false)
    }
  }, [focalPoint, galleryId, onRefresh])

  // Build preview data: use real gallery photos when available, sample data when empty
  const baseTheme = currentThemeId ? GALLERY_THEMES.find(t => t.id === currentThemeId) : null
  const mergedTheme = baseTheme && draftTheme ? { ...baseTheme, preset: { ...baseTheme.preset, ...draftTheme } } : null
  const sampleGallery = mergedTheme ? getSampleGallery(mergedTheme.id) : null
  const hasRealPhotos = photos.length > 0

  const previewPhotos = hasRealPhotos ? photos : (sampleGallery?.photos || [])
  const previewTitle = hasRealPhotos ? galleryTitle : (sampleGallery?.title || 'My Gallery')
  const previewDescription = hasRealPhotos ? galleryDescription : undefined
  const previewCollections = hasRealPhotos ? [] : (sampleGallery?.collections || [])
  const isPreviewMode = !hasRealPhotos

  if (loading || !savedTheme || !draftTheme) {
    return (
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6">
        <div className="flex items-center gap-2 text-[var(--color-text-muted)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading design settings...</span>
        </div>
      </div>
    )
  }

  const currentCover = photos.find(p => p.id === coverPhotoId)
  const previewImageUrl = previewPhotos[0]?.displayUrl?.trim() || previewPhotos[0]?.thumbnailUrl?.trim() || ''

  // Compute theme-aware styles for the preview
  const bgStyle = mergedTheme
    ? {
        backgroundColor: mergedTheme.preset.backgroundColor,
        color: mergedTheme.preset.textColor,
      }
    : {}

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

  return (
    <div className="space-y-4">
      {/* Draft actions */}
      <div className="flex flex-col gap-3 border-b border-border/70 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">Gallery designer</h3>
            <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${JSON.stringify(savedTheme) === JSON.stringify(draftTheme) ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              {JSON.stringify(savedTheme) === JSON.stringify(draftTheme) ? 'All changes saved' : 'Unsaved changes'}
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">Adjust your design and see the gallery update immediately. Save when you are happy.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={discardThemeChanges} disabled={isSaving || JSON.stringify(savedTheme) === JSON.stringify(draftTheme)}>Discard</Button>
          <Button type="button" variant="primary" size="sm" onClick={() => void saveTheme()} disabled={isSaving || JSON.stringify(savedTheme) === JSON.stringify(draftTheme)}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
            {isSaving ? 'Saving…' : 'Save design'}
          </Button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Section Navigation - Desktop (visible at md and above) */}
      <nav className="hidden md:flex border-b border-[var(--color-border-subtle)] gap-6 overflow-x-auto pb-3" aria-label="Design sections">
        {sections.map(section => (
          <button
            key={section.id}
            onClick={() => setActiveSection(section.id)}
            className={`pb-3 text-xs font-sans uppercase tracking-widest cursor-pointer transition-all border-b-2 whitespace-nowrap ${
              activeSection === section.id
                ? 'border-[var(--color-accent)] text-[var(--color-accent)] font-bold'
                : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            }`}
          >
            {section.label}
          </button>
        ))}
      </nav>

      {/* Mobile Sheet Trigger & Sheet */}
      <Sheet open={showMobileSheet} onOpenChange={setShowMobileSheet}>
        <SheetTrigger asChild>
          <Button variant="outline" className="md:hidden w-full justify-between">
            <span>{sections.find(s => s.id === activeSection)?.label || 'Settings'}</span>
            <X className="w-4 h-4" />
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom" className="h-[80vh] max-h-[80vh]">
          <SheetHeader>
            <SheetTitle>Design Settings</SheetTitle>
            <SheetDescription>Customize your gallery appearance</SheetDescription>
          </SheetHeader>
          <div className="space-y-4 pb-8 overflow-y-auto">
            {sections.map(section => (
              <button
                key={section.id}
                onClick={() => { setActiveSection(section.id); setShowMobileSheet(false); }}
                className={`w-full text-left py-2 px-4 rounded-lg text-sm font-medium transition-colors ${
                  activeSection === section.id
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-foreground)]'
                    : 'text-[var(--color-text-muted)] hover:bg-[var(--color-accent)] hover:text-[var(--color-accent-foreground)]'
                }`}
              >
                {section.label}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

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
        <aside className={`order-2 shrink-0 space-y-4 border-t border-border/60 pt-3 lg:order-1 lg:border-r lg:border-t-0 lg:pr-3 lg:pt-0 ${inspectorOpen ? 'lg:w-80' : 'lg:w-12'}`} aria-label="Design inspector">
          <button type="button" onClick={() => setInspectorOpen((open) => !open)} aria-expanded={inspectorOpen} aria-label={inspectorOpen ? 'Collapse design inspector' : 'Expand design inspector'} title={inspectorOpen ? 'Collapse inspector' : 'Expand inspector'} className="flex h-9 w-full items-center justify-between rounded-md px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className={inspectorOpen ? '' : 'sr-only'}>Design inspector</span><span aria-hidden="true">{inspectorOpen ? '−' : '+'}</span>
          </button>
          {inspectorOpen && <div className="space-y-4">
          {/* THEME SECTION */}
          {activeSection === 'theme' && (
            <div className="space-y-4" ref={themeSelectorRef}>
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
                  alt={previewPhotos[0]?.filename || 'Gallery cover preview'}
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
              <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">
                Focal Point X: {Math.round(focalPoint.x * 100)}%
              </label>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={focalPoint.x * 100}
                onChange={(e) => setFocalPoint({ ...focalPoint, x: Number(e.target.value) / 100 })}
                className="w-full"
              />
            </div>

                {currentCover && (
                  <div className="border-t border-[var(--color-border-subtle)] pt-4">
                    <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">
                      Focal Point Y: {Math.round(focalPoint.y * 100)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={focalPoint.y * 100}
                      onChange={(e) => setFocalPoint({ ...focalPoint, y: Number(e.target.value) / 100 })}
                      className="w-full"
                    />
                  </div>
                )}

                {currentCover && (
                  <Button
                    type="button"
                    onClick={() => void handleSaveFocalPoint()}
                    disabled={isSaving}
                    variant="primary"
                    className="w-full"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Save Focal Point'
                    )}
                  </Button>
                )}

                <div className="border-t border-[var(--color-border-subtle)] pt-4">
                  <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Cover Composition</label>
                  <SelectCompat
                    value={draftTheme.coverComposition || 'full_image'}
                    onChange={(e) => void updateTheme({ coverComposition: e.target.value })}
                    className="w-full gallery-input"
                  >
                    <option value="full_image">Full Image (Bleed)</option>
                    <option value="framed">Framed (Bordered)</option>
                    <option value="split">Split (Image + Text)</option>
                    <option value="offset">Offset (Asymmetric)</option>
                    <option value="centered">Centered</option>
                    <option value="minimal">Minimal (Text Only)</option>
                    <option value="label">Label (Typography)</option>
                    <option value="editorial">Editorial (Magazine)</option>
                  </SelectCompat>
                </div>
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

              {draftTheme.gridStyle === 'masonry' && (
                <div>
                  <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">
                    Masonry Columns: {draftTheme.masonryColumns}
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

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Navigation Style</label>
                <SelectCompat
                  value={draftTheme.navigationStyle}
                  onChange={(e) => void updateTheme({ navigationStyle: e.target.value })}
                  className="w-full gallery-input"
                >
                  <option value="icons-and-text">Icons with Text</option>
                  <option value="icons-only">Icons Only</option>
                </SelectCompat>
              </div>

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
                <h3 className="text-sm font-medium text-[var(--color-text-primary)]">Creator Branding</h3>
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

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Studio Name</label>
                <Input
                  value={draftTheme.studioName || ''}
                  onChange={(e) => void updateTheme({ studioName: e.target.value || null })}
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
                    value={draftTheme.brandColor || '#000000'}
                    onChange={(e) => void updateTheme({ brandColor: e.target.value })}
                    className="w-12 h-10 rounded-lg border border-[var(--color-border-subtle)] cursor-pointer"
                    disabled={!canUseBranding}
                  />
                  <input
                    type="text"
                    value={draftTheme.brandColor || '#000000'}
                    onChange={(e) => void updateTheme({ brandColor: e.target.value })}
                    className="flex-1 gallery-input text-xs"
                    disabled={!canUseBranding}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Logo (Light)</label>
                <div className="flex items-center gap-2">
                  <Input
                    value={draftTheme.logoLightUrl || ''}
                    onChange={(e) => void updateTheme({ logoLightUrl: e.target.value || null })}
                    placeholder="https://example.com/logo-light.png"
                    className="flex-1 gallery-input"
                    disabled={!canUseBranding}
                  />
                  {draftTheme.logoLightUrl && (
                    <img src={draftTheme.logoLightUrl} alt="Logo preview" className="h-8 w-auto rounded" />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Logo (Dark)</label>
                <div className="flex items-center gap-2">
                  <Input
                    value={draftTheme.logoDarkUrl || ''}
                    onChange={(e) => void updateTheme({ logoDarkUrl: e.target.value || null })}
                    placeholder="https://example.com/logo-dark.png"
                    className="flex-1 gallery-input"
                    disabled={!canUseBranding}
                  />
                  {draftTheme.logoDarkUrl && (
                    <img src={draftTheme.logoDarkUrl} alt="Logo preview" className="h-8 w-auto rounded" />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Logo (Transparent)</label>
                <div className="flex items-center gap-2">
                  <Input
                    value={draftTheme.logoTransparentUrl || ''}
                    onChange={(e) => void updateTheme({ logoTransparentUrl: e.target.value || null })}
                    placeholder="https://example.com/logo-transparent.png"
                    className="flex-1 gallery-input"
                    disabled={!canUseBranding}
                  />
                  {draftTheme.logoTransparentUrl && (
                    <img src={draftTheme.logoTransparentUrl} alt="Logo preview" className="h-8 w-auto rounded bg-gray-100" />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-2">Logo Size</label>
                <SelectCompat
                  value={draftTheme.logoSize || 'medium'}
                  onChange={(e) => void updateTheme({ logoSize: e.target.value })}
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
                    checked={draftTheme.coverBrandingVisible}
                    onChange={(e) => void updateTheme({ coverBrandingVisible: e.target.checked })}
                    className="w-4 h-4 rounded border-[var(--color-border-subtle)] accent-[var(--color-accent)]"
                    disabled={!canUseBranding}
                  />
                  <span className="text-sm text-[var(--color-text-primary)]">Show branding on cover</span>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftTheme.navBrandingVisible}
                    onChange={(e) => void updateTheme({ navBrandingVisible: e.target.checked })}
                    className="w-4 h-4 rounded border-[var(--color-border-subtle)] accent-[var(--color-accent)]"
                    disabled={!canUseBranding}
                  />
                  <span className="text-sm text-[var(--color-text-primary)]">Show branding in navigation</span>
                </label>
              </div>
            </div>
          )}
          </div>}
        </aside>

        {/* Live preview remains the primary canvas */}
        <main className="order-1 min-w-0 flex-1 lg:order-2">
          <div className="relative min-h-[72vh] overflow-hidden">
            {/* Preview Header */}
            <div className="flex items-center justify-between border-b border-border/60 px-2 py-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[var(--color-text-primary)] uppercase tracking-wider">
                  Live Preview
                </span>
                {isPreviewMode && (
                  <span className="px-2 py-0.5 text-[10px] font-medium bg-amber-100 text-amber-800 rounded">
                    Demo Content
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setPreviewDevice('desktop')} aria-label="Desktop preview" className={`rounded-md p-2 ${previewDevice === 'desktop' ? 'bg-[var(--color-bg-soft)] text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]'}`}>▣</button>
                <button type="button" onClick={() => setPreviewDevice('mobile')} aria-label="Mobile preview" className={`rounded-md p-2 ${previewDevice === 'mobile' ? 'bg-[var(--color-bg-soft)] text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]'}`}>▯</button>
                {mergedTheme && <span className="text-xs text-[var(--color-text-muted)]">{mergedTheme.label} theme</span>}
              </div>
            </div>

            {/* Live Gallery Preview */}
            <div className="relative min-h-[68vh] max-h-[calc(100vh-14rem)] overflow-auto bg-background">
              <div className={previewDevice === 'mobile' ? 'mx-auto min-h-[68vh] max-w-[390px] overflow-hidden border-x border-border/40 bg-background' : 'min-h-[68vh] w-full overflow-hidden'}>
              {mergedTheme && (
                <GalleryViewer
                  id={galleryId}
                  title={previewTitle}
                  description={previewDescription}
                  themeId={mergedTheme.id}
                  themePreset={{ ...draftTheme, masonryColumns: previewDevice === 'mobile' ? Math.min(2, draftTheme.masonryColumns) : draftTheme.masonryColumns } as unknown as GalleryThemePreset}
                  photos={previewPhotos}
                  collections={previewCollections}
                  allowDownloads={false}
                  allowFavorites={false}
                  allowSelections={false}
                  allowComments={false}
                  isClient={true}
                  onPhotoSelect={() => {}}
                  onPhotoFavorite={() => {}}
                  onPhotoComment={() => {}}
                  onPhotoDownload={() => {}}
                />
              )}
              {!mergedTheme && (
                <div className="flex h-[60vh] items-center justify-center text-[var(--color-text-muted)]">
                  Select a theme to see preview
                </div>
              )}
              </div>
            </div>

            {/* Preview Mode Notice */}
            {isPreviewMode && (
              <div className="border-t border-border/60 px-2 py-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="w-4 h-4 flex-shrink-0">ℹ</span>
                  <span>
                    This preview uses sample images. Upload your own photos to see them with the selected theme.
                  </span>
                </div>
              </div>
            )}

            {/* Loading/Saving Overlay */}
            {isSaving && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/80">
                <div className="flex items-center gap-2 text-[var(--color-text-muted)]">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="text-sm">Saving theme...</span>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {isSaving && (
        <div className="fixed bottom-4 right-4 flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
          <Loader2 className="w-3 h-3 animate-spin" />
          Saving...
        </div>
      )}
    </div>
  )
}