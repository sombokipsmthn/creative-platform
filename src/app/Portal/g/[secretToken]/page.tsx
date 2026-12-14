// src/app/portal/g/[secretToken]/page.tsx
'use client'

import { use, useEffect, useState } from 'react'
import Link from 'next/link'
import { Lock } from "@phosphor-icons/react"
import { GalleryViewer, type GalleryPhoto, type GalleryCollection, type GalleryViewerProps } from '@/components/gallery/viewers/wrapper'
import { isComposedGalleryTheme, isValidThemeId, type GalleryThemePreset } from '@/lib/gallery/themes'
import type { GalleryThemeId } from '@/lib/gallery/themes'
import ThemeToggle from '@/components/ThemeToggle'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useDesignSystem } from '@/components/ui/DesignSystemProvider';

interface GalleryPageProps {
  params: Promise<{ secretToken: string }>
  searchParams: Promise<{ preview?: string }>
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
  companionCoverImageId: string | null
  studioName: string | null
  logoUrl: string | null
  logoLightUrl: string | null
  logoDarkUrl: string | null
  logoTransparentUrl: string | null
  logoSize: string | null
  brandColor: string | null
  coverBrandingVisible: boolean
  navBrandingVisible: boolean
}

interface RawPhoto {
  id: string
  filename: string
  display_url: string
  original_url: string
  thumbnail_url: string
  mime_type?: string | null
  sort_order: number
  is_hidden: boolean
  is_favorite: boolean
  is_selected: boolean
  collection_id?: string | null
  width?: number
  height?: number
  collection_title?: string
}

interface RawCollection {
  id: string
  title: string
  description?: string | null
  sort_order: number
}

export default function ClientGalleryPage({ params, searchParams }: GalleryPageProps) {
  const resolvedParams = use(params)
  const resolvedSearchParams = use(searchParams)
  const isOwnerPreview = resolvedSearchParams?.preview === '1'
  const token = resolvedParams.secretToken

  const { theme } = useDesignSystem()

  const [loading, setLoading] = useState(true)
  const [clientContentReady, setClientContentReady] = useState(false)
  const [verified, setVerified] = useState(false)
  const [pinError, setPinError] = useState(false)
  const [pin, setPin] = useState('')

  const [galleryId, setGalleryId] = useState<string>('')
  const [title, setTitle] = useState<string>('Gallery')
  const [description, setDescription] = useState<string | undefined>()
  const [allowDownloads, setAllowDownloads] = useState(true)
  const [allowFavorites, setAllowFavorites] = useState(true)
  const [allowSelections, setAllowSelections] = useState(true)
  const [allowComments, setAllowComments] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [themeId, setThemeId] = useState<GalleryThemeId>('minimal')
  const [themePreset, setThemePreset] = useState<GalleryViewerProps['themePreset']>(undefined)

  // Apply design system theme on mount
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark')
    } else {
      document.documentElement.removeAttribute('data-theme')
    }
  }, [theme])
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [collections, setCollections] = useState<GalleryCollection[]>([])

  // Load gallery data
  useEffect(() => {
    const fetchGallery = async () => {
      try {
        setLoading(true)
        setLoadError(null)
        const response = await fetch(isOwnerPreview ? `/api/galleries/${token}/preview` : `/api/public/galleries/${token}`, {
          cache: 'no-store',
        })

        if (!response.ok) {
          const body = await response.json().catch(() => null)
          setLoadError(response.status === 401 && isOwnerPreview ? 'Sign in as the gallery owner to open this preview.' : body?.error || 'Unable to load this gallery.')
          return
        }

        const data = await response.json()
        const gal = data.gallery

        setGalleryId(gal.id)
        setTitle(gal.title || 'Gallery')
        setDescription(gal.description)
        setAllowDownloads(!isOwnerPreview && gal.allowDownloads !== false)
        setAllowFavorites(!isOwnerPreview && gal.allowFavorites !== false)
        setAllowSelections(!isOwnerPreview && gal.allowSelections !== false)
        setAllowComments(!isOwnerPreview && Boolean(data.allowComments ?? true))

        // Determine theme ID from saved theme
        const savedTheme = data.theme as (SavedTheme & { branding?: typeof import("@/db/schema").creatorBranding.$inferSelect }) | null
        if (savedTheme) {
          const branding = savedTheme.branding
          setThemePreset({
            layout: savedTheme.layout as GalleryThemePreset['layout'],
            aspectRatio: savedTheme.aspectRatio as GalleryThemePreset['aspectRatio'],
            masonryColumns: Number(savedTheme.masonryColumns ?? 4),
            showTitle: Boolean(savedTheme.showTitle),
            showDescription: Boolean(savedTheme.showDescription),
            showCollections: Boolean(savedTheme.showCollections),
            showLogo: Boolean(savedTheme.showLogo),
            accentColor: savedTheme.accentColor,
            backgroundColor: savedTheme.backgroundColor,
            textColor: savedTheme.textColor,
            borderRadius: Number(savedTheme.borderRadius ?? 0),
            fontFamily: savedTheme.fontFamily as GalleryThemePreset['fontFamily'],
            coverStyle: savedTheme.coverStyle as GalleryThemePreset['coverStyle'],
            coverComposition: savedTheme.coverComposition as GalleryThemePreset['coverComposition'],
            coverFocalX: Number(savedTheme.coverFocalX ?? 50),
            coverFocalY: Number(savedTheme.coverFocalY ?? 50),
            coverOverlayOpacity: Number(savedTheme.coverOverlayOpacity ?? 25),
            gridStyle: savedTheme.gridStyle as GalleryThemePreset['gridStyle'],
            thumbnailSize: savedTheme.thumbnailSize as GalleryThemePreset['thumbnailSize'],
            gridSpacing: savedTheme.gridSpacing as GalleryThemePreset['gridSpacing'],
            navigationStyle: savedTheme.navigationStyle as GalleryThemePreset['navigationStyle'],
            imageLayout: savedTheme.imageLayout as GalleryThemePreset['imageLayout'],
            imageOrientation: savedTheme.imageOrientation as GalleryThemePreset['imageOrientation'],
            imageSizing: savedTheme.imageSizing as GalleryThemePreset['imageSizing'],
            galleryWidth: savedTheme.galleryWidth as GalleryThemePreset['galleryWidth'],
            coverImageId: savedTheme.coverImageId ?? gal.coverPhotoId ?? null,
            companionCoverImageId: savedTheme.companionCoverImageId ?? null,
            studioName: branding?.studioName ?? savedTheme.studioName ?? undefined,
            logoUrl: branding?.logoLightUrl ?? savedTheme.logoUrl ?? undefined,
            logoLightUrl: branding?.logoLightUrl ?? savedTheme.logoLightUrl ?? undefined,
            logoDarkUrl: branding?.logoDarkUrl ?? savedTheme.logoDarkUrl ?? undefined,
            logoTransparentUrl: branding?.logoTransparentUrl ?? savedTheme.logoTransparentUrl ?? undefined,
            logoSize: branding?.logoSize ?? savedTheme.logoSize ?? undefined,
            brandColor: branding?.brandColor ?? savedTheme.brandColor ?? undefined,
            coverBrandingVisible: branding?.coverBrandingVisible ?? savedTheme.coverBrandingVisible ?? true,
            navBrandingVisible: branding?.navBrandingVisible ?? savedTheme.navBrandingVisible ?? true,
          })
          // Resolve theme ID robustly:
          // 1. Check if `type` stores a valid preset id (preset themes set type = preset id)
          // 2. Check if the lowercased name is a valid theme id
          // 3. Fall back to a label→id map for backward compat
          // 4. Default to 'minimal'
          const themeMap: Record<string, GalleryThemeId> = {
            'Minimal': 'minimal', 'Editorial': 'editorial', 'Cinematic': 'cinematic', 'Mosaic': 'mosaic', 'Story': 'story',
            'Monograph': 'monograph', 'Contact Sheet': 'contact', 'Diptych': 'diptych', 'Screening Room': 'screening',
          }
          const resolvedId: GalleryThemeId =
            (isValidThemeId(savedTheme.type) && savedTheme.type) ||
            (isValidThemeId(savedTheme.name?.toLowerCase()) && (savedTheme.name.toLowerCase() as GalleryThemeId)) ||
            themeMap[savedTheme.name] ||
            'minimal'
          setThemeId(resolvedId)
        }

        // Transform photos
        if (data.photos && Array.isArray(data.photos)) {
          const transformedPhotos: GalleryPhoto[] = (data.photos as Array<RawPhoto & Record<string, unknown>>).map(p => ({
            id: p.id,
            filename: p.filename,
            displayUrl: String(p.displayUrl ?? p.display_url ?? ''),
            thumbnailUrl: String(p.thumbnailUrl ?? p.thumbnail_url ?? ''),
            mimeType: (p.mimeType ?? p.mime_type ?? null) as string | null,
            width: Number(p.width) || undefined,
            height: Number(p.height) || undefined,
            sortOrder: Number(p.sortOrder ?? p.sort_order ?? 0),
            collectionId: typeof p.collectionId === 'string' ? p.collectionId : p.collection_id ?? null,
            isHidden: Boolean(p.isHidden ?? p.is_hidden),
            isFavorite: Boolean(p.isFavorite ?? p.is_favorite),
            isSelected: Boolean(p.isSelected ?? p.is_selected),
            downloadCount: 0,
          }))
          setPhotos(transformedPhotos)
        }

        // Transform collections
        if (data.collections && Array.isArray(data.collections)) {
          const transformedCollections: GalleryCollection[] = (data.collections as RawCollection[]).map(c => ({
            id: c.id,
            title: c.title,
            description: c.description || undefined,
            photos: [],
          }))
          setCollections(transformedCollections)
        }

        // Auto-verify if no PIN is required
        setClientContentReady(Boolean(gal.id && Array.isArray(data.photos)))
        setVerified(!data.requiresPin)
      } catch (error) {
        console.error('Failed to load gallery:', error)
        setLoadError('Unable to load this gallery.')
      } finally {
        setLoading(false)
      }
    }

    fetchGallery()
  }, [token, isOwnerPreview])

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault()
    setPinError(false)
    try {
      const response = await fetch(`/api/public/galleries/${encodeURIComponent(token)}/access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pin.trim() }),
      })
      if (!response.ok) {
        setPinError(true)
        return
      }
      const galleryResponse = await fetch(`/api/public/galleries/${encodeURIComponent(token)}`, { cache: 'no-store' })
      const data = await galleryResponse.json().catch(() => null)
      if (!galleryResponse.ok || !data?.gallery || data.requiresPin) {
        throw new Error(data?.error || 'PIN accepted, but gallery content did not load.')
      }
      const gal = data.gallery as Record<string, unknown>
      setGalleryId(String(gal.id))
      setTitle(String(gal.title || 'Gallery'))
      setDescription(typeof gal.description === 'string' ? gal.description : undefined)
      setAllowDownloads(gal.allowDownloads !== false)
      setAllowFavorites(gal.allowFavorites !== false)
      setAllowSelections(gal.allowSelections !== false)
      setAllowComments(Boolean(data.allowComments ?? true))
      const savedTheme = data.theme as (SavedTheme & { branding?: typeof import('@/db/schema').creatorBranding.$inferSelect }) | null
      if (savedTheme) {
        setThemePreset({ ...savedTheme, ...savedTheme.branding } as GalleryViewerProps['themePreset'])
        const labels: Record<string, GalleryThemeId> = { Minimal: 'minimal', Editorial: 'editorial', Cinematic: 'cinematic', Mosaic: 'mosaic', Story: 'story', 'Monograph': 'monograph', 'Contact Sheet': 'contact', Diptych: 'diptych', 'Screening Room': 'screening' }
        const name = savedTheme.name
        setThemeId(isValidThemeId(savedTheme.type) ? savedTheme.type : labels[name] ?? 'minimal')
      }
      setPhotos((data.photos ?? []).map((photo: RawPhoto & Record<string, unknown>) => ({
        id: String(photo.id), filename: String(photo.filename ?? 'Media'),
        displayUrl: String(photo.displayUrl ?? photo.display_url ?? ''), thumbnailUrl: String(photo.thumbnailUrl ?? photo.thumbnail_url ?? ''),
        mimeType: (photo.mimeType ?? photo.mime_type ?? null) as string | null, width: Number(photo.width) || undefined,
        height: Number(photo.height) || undefined, sortOrder: Number(photo.sortOrder ?? photo.sort_order ?? 0),
        collectionId: typeof photo.collectionId === 'string' ? photo.collectionId : photo.collection_id ?? null,
        isHidden: Boolean(photo.isHidden ?? photo.is_hidden), isFavorite: Boolean(photo.isFavorite ?? photo.is_favorite),
        isSelected: Boolean(photo.isSelected ?? photo.is_selected), downloadCount: 0,
      })))
      setCollections((data.collections ?? []).map((collection: RawCollection) => ({ id: collection.id, title: collection.title, description: collection.description ?? undefined, photos: [] })))
      setClientContentReady(Boolean(gal.id && Array.isArray(data.photos) && data.theme))
      setVerified(true)
      setLoading(false)
    } catch (error) {
      console.error('Failed to verify gallery PIN:', error)
      setPinError(true)
    }
  }

  async function updateClientPhoto(photoId: string, action: 'isFavorite' | 'isSelected', value: boolean) {
    if (isOwnerPreview) return
    setDownloadError(null)
    try {
      const response = await fetch(`/api/public/galleries/${encodeURIComponent(token)}/photos`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoId, [action]: value }),
      })
      if (!response.ok) throw new Error('Unable to update this item.')
      setPhotos((previous) => previous.map((photo) => photo.id === photoId ? { ...photo, [action]: value } : photo))
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : 'Unable to update this item.')
    }
  }

  const handlePhotoDownload = async (photoId: string, resolution = 'web') => {
    if (isOwnerPreview) return
    const photo = photos.find((item) => item.id === photoId)
    if (!photo || !galleryId || !allowDownloads) return
    const response = await fetch(`/api/public/galleries/${encodeURIComponent(token)}/download`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoIds: [photoId], type: 'single', resolution }),
    })
    if (!response.ok) throw new Error('Unable to download this item.')
    const blob = await response.blob()
    const href = URL.createObjectURL(blob)
    const link = document.createElement('a'); link.href = href; link.download = photo.filename; document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(href), 1000)
  }

  const handlePhotoComment = async (photoId: string, comment: string) => {
    if (isOwnerPreview || !comment.trim()) return
    const response = await fetch(`/api/public/galleries/${encodeURIComponent(token)}/comments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoId, body: comment.trim() }),
    })
    if (!response.ok) throw new Error('Unable to send comment.')
  }

  // Loading state
  if (loading || (verified && !isOwnerPreview && !clientContentReady)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#09090b]">
        <p className="text-xs font-sans uppercase tracking-widest text-slate-500">
          Loading Gallery...
        </p>
      </div>
    )
  }

  if (loadError) {
    return <main className="grid min-h-screen place-items-center bg-background p-6 text-center">
      <p role="alert" className="text-sm text-muted-foreground">{loadError}</p>
    </main>
  }

  // PIN verification state
  if (!verified && !isOwnerPreview) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#09090b] px-6">
        <form
          onSubmit={handleVerifyPin}
          className="max-w-md w-full bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-3xl p-8 shadow-2xl space-y-6 text-center"
        >
          <div className="w-14 h-14 rounded-full bg-primary/10 text-primary dark:text-primary mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>

          <div>
            <h1 className="text-2xl font-light text-slate-900 dark:text-white">
              {title}
            </h1>
            <p className="text-xs font-sans uppercase tracking-widest text-primary mt-2">
              Private Client Gallery
            </p>
          </div>

          <p className="text-xs text-slate-500 font-sans">
            Enter the PIN provided by your photographer to access this private gallery.
          </p>

          <Input value={pin} onChange={(e) => { setPin(e.target.value); setPinError(false) }} maxLength={8} aria-label="Gallery PIN" placeholder="PIN" inputMode="numeric" type="password" className="w-full text-center text-3xl tracking-[0.5em]" />

          {pinError && (
            <p className="text-xs font-sans text-red-500">
              Incorrect PIN. Please try again.
            </p>
          )}

          <Button type="submit" variant="primary" className="w-full py-4 text-xs uppercase tracking-widest">Unlock Gallery</Button>
        </form>
      </main>
    )
  }

  const composed = isComposedGalleryTheme(themeId)
  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950">
      {/* Header */}
      {!composed && <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex justify-between items-center">
          <Link href="/" className="font-bold tracking-widest text-sm uppercase">
            KIPSMTHN<span className="text-primary">.</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </div>
      </header>}

      {/* Gallery Viewer */}
      {isOwnerPreview && <div role="status" className="mx-auto max-w-7xl border-b border-border px-4 py-2 text-center text-sm text-muted-foreground">Private creator preview · client actions are disabled</div>}
      {downloadError && <div role="alert" className="mx-auto max-w-7xl px-4 py-2 text-sm text-destructive">{downloadError}</div>}
      <GalleryViewer
        id={galleryId}
        title={title}
        description={description}
        themeId={themeId}
        themePreset={themePreset}
        photos={photos}
        collections={collections}
        allowDownloads={allowDownloads}
        allowFavorites={allowFavorites}
        allowSelections={allowSelections}
        allowComments={allowComments}
        isClient
        onPhotoFavorite={(photoId, favorite) => { void updateClientPhoto(photoId, 'isFavorite', favorite) }}
        onPhotoSelect={(photoId) => {
          const photo = photos.find((item) => item.id === photoId)
          if (photo) void updateClientPhoto(photoId, 'isSelected', !photo.isSelected)
        }}
        onPhotoDownload={(photoId, presetId) => { void handlePhotoDownload(photoId, presetId).catch((error) => setDownloadError(error instanceof Error ? error.message : 'Download failed.')) }}
        onPhotoComment={handlePhotoComment}
      />
      {composed && <footer className="flex items-center justify-between border-t bg-background px-5 py-3 text-xs text-muted-foreground">
        <Link href="/" className="tracking-wider hover:text-foreground">KIPSMTHN</Link>
        <ThemeToggle />
      </footer>}
    </div>
  )
}
