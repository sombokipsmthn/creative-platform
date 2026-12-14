'use client'

import './composed.css'
import { useId, useState, type FormEvent } from 'react'
import { Check, Download, Heart, MessageSquare, Play } from 'lucide-react'
import type { GalleryPhoto, GalleryViewerProps } from './wrapper'
import type { GalleryThemeDefinition } from '@/lib/gallery/themes'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { GalleryMedia } from './media'

type Props = Omit<GalleryViewerProps, 'themeId'> & { theme: GalleryThemeDefinition }
const isVideo = (photo?: GalleryPhoto) => photo?.mimeType?.startsWith('video/')
const color = (value: string, fallback: string) => /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value) ? value : fallback
const percent = (value: number) => Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50

export function GalleryViewerComposed({
  title, description, theme, photos, collections = [], allowDownloads, allowFavorites, allowSelections,
  allowComments, onPhotoSelect, onPhotoFavorite, onPhotoComment, onPhotoDownload,
}: Props) {
  const instance = useId().replace(/[^a-z0-9_-]/gi, '')
  const [activeCollection, setActiveCollection] = useState<string | null>(null)
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null)
  const [playingFilmId, setPlayingFilmId] = useState<string | null>(null)
  const [commentDraft, setCommentDraft] = useState('')
  const [commentStatus, setCommentStatus] = useState('')
  const [sendingComment, setSendingComment] = useState(false)
  const preset = theme.preset
  const allMedia = photos.filter((photo) => !photo.isHidden).toSorted((a, b) => a.sortOrder - b.sortOrder)
  const mediaBySet = new Map<string, GalleryPhoto[]>()
  for (const photo of allMedia) {
    if (!photo.collectionId) continue
    const items = mediaBySet.get(photo.collectionId) ?? []
    items.push(photo)
    mediaBySet.set(photo.collectionId, items)
  }
  const visibleMedia = activeCollection ? mediaBySet.get(activeCollection) ?? [] : allMedia
  const cover = visibleMedia.find((photo) => photo.id === preset.coverImageId && !isVideo(photo)) ??
    visibleMedia.find((photo) => !isVideo(photo)) ?? visibleMedia[0]
  const secondCover = visibleMedia.find((photo) => photo.id === preset.companionCoverImageId && photo.id !== cover?.id && !isVideo(photo)) ??
    visibleMedia.find((photo) => photo.id !== cover?.id && !isVideo(photo))
  const selectedPhoto = visibleMedia.find((photo) => photo.id === activePhotoId)
  const screeningFilm = visibleMedia.find(isVideo)
  const selectedCollection = collections.find((collection) => collection.id === activeCollection)
  const sectionTitle = selectedCollection?.title ?? 'All media'
  const logo = preset.logoTransparentUrl || (theme.id === 'screening' ? preset.logoDarkUrl : preset.logoLightUrl) || preset.logoUrl
  const screenIsPlaying = screeningFilm && screeningFilm.id === playingFilmId

  function openPhoto(photo: GalleryPhoto) {
    setCommentDraft('')
    setCommentStatus('')
    setActivePhotoId(photo.id)
  }

  async function sendComment(event: FormEvent) {
    event.preventDefault()
    const text = commentDraft.trim()
    if (!text || !selectedPhoto || !onPhotoComment || sendingComment) return
    setSendingComment(true)
    setCommentStatus('')
    try {
      await onPhotoComment(selectedPhoto.id, text)
      setCommentDraft('')
      setCommentStatus('Comment sent.')
    } catch (error) {
      setCommentStatus(error instanceof Error ? error.message : 'Unable to send comment.')
    } finally {
      setSendingComment(false)
    }
  }

  function still(photo: GalleryPhoto | undefined, className: string, sizes = '100vw') {
    return <GalleryMedia
      src={isVideo(photo) ? photo?.thumbnailUrl : photo?.displayUrl || photo?.thumbnailUrl}
      alt={photo?.filename ?? ''}
      fill sizes={sizes} className={className}
    />
  }

  function favorite(photo: GalleryPhoto) {
    return allowFavorites && <Button type="button" variant="outline" size="sm" aria-pressed={photo.isFavorite}
      onClick={() => onPhotoFavorite?.(photo.id, !photo.isFavorite)}>
      <Heart aria-hidden="true" className={photo.isFavorite ? 'fill-current' : undefined} />
      {photo.isFavorite ? 'Favorited' : 'Favorite'}
    </Button>
  }

  const setOptions = [{ id: null, title: 'All media' }, ...collections]
  const setControls = preset.showCollections && collections.length > 0 && (
    <nav aria-label="Gallery sets" className="gallery-composed-sets">
      {setOptions.map((set) => {
        const media = set.id ? mediaBySet.get(set.id) ?? [] : allMedia
        const artwork = media.find((photo) => photo.thumbnailUrl || !isVideo(photo))
        return <button key={set.id ?? 'all'} type="button" aria-pressed={activeCollection === set.id}
          onClick={() => { setActiveCollection(set.id); setPlayingFilmId(null) }}>
          {theme.id === 'screening' && <span className="gallery-screening-set-image">
            {artwork && <GalleryMedia src={artwork.thumbnailUrl || artwork.displayUrl} alt="" fill sizes="120px" className="object-cover" />}
          </span>}
          <span>{set.title}</span>
          <small>{media.length}</small>
        </button>
      })}
    </nav>
  )

  const actions = cover && (allowFavorites || allowDownloads) && <div className="gallery-composed-actions">
    {favorite(cover)}
    {allowDownloads && <Button type="button" variant="outline" size="sm" onClick={() => onPhotoDownload?.(cover.id, 'web')}>
      <Download aria-hidden="true" />Download
    </Button>}
  </div>

  const titleBlock = <div className="gallery-composed-title">
    {preset.showLogo && preset.coverBrandingVisible !== false && (logo || preset.studioName) &&
      <div className="gallery-composed-brand">
        {logo && <GalleryMedia src={logo} alt={preset.studioName ?? 'Studio logo'} width={112} height={40} unoptimized />}
        {!logo && preset.studioName}
      </div>}
    <h1 className={preset.showTitle ? undefined : 'sr-only'}>{title}</h1>
    {preset.showDescription && description && <p>{description}</p>}
  </div>

  const grid = <section aria-label={sectionTitle} className="gallery-composed-grid">
    {visibleMedia.map((photo) => (
      <article key={photo.id} className="gallery-composed-tile">
        <button type="button" className="gallery-composed-media" onClick={() => openPhoto(photo)} aria-label={`Open ${photo.filename}`}>
          <GalleryMedia src={photo.thumbnailUrl || (isVideo(photo) ? '' : photo.displayUrl)}
            alt="" fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover" />
          {isVideo(photo) && <span className="gallery-composed-play"><Play aria-hidden="true" /></span>}
        </button>
        {theme.id === 'contact' && <p className="gallery-composed-filename" title={photo.filename}>{photo.filename}</p>}
      </article>
    ))}
    {!visibleMedia.length && <p className="gallery-composed-empty">No media in this set.</p>}
  </section>

  const themeAttributes = {
    'data-font': preset.fontFamily,
    'data-spacing': preset.gridSpacing,
    'data-width': preset.galleryWidth,
    'data-ratio': preset.aspectRatio,
    'data-cover': preset.coverComposition,
    'data-size': preset.thumbnailSize,
  }
  const background = color(preset.backgroundColor, '#ffffff')
  const foreground = color(preset.textColor, '#161616')
  const accent = color(preset.accentColor, foreground)
  const safeRadius = Number.isFinite(preset.borderRadius) ? Math.max(0, Math.min(32, preset.borderRadius)) : 0
  const columns = Number.isFinite(preset.masonryColumns) ? Math.max(1, Math.min(6, Math.round(preset.masonryColumns))) : 4
  return <div className="gallery-composed-container">
    <style>{`[data-gallery-composition="${instance}"]{--gallery-paper:${background};--gallery-ink:${foreground};--gallery-accent:${accent};--gallery-radius:${safeRadius}px;--gallery-focal:${percent(preset.coverFocalX)}% ${percent(preset.coverFocalY)}%;--gallery-columns:${columns};}`}</style>
    <div className={cn('gallery-composed', `gallery-composed-${theme.id}`)} data-gallery-composition={instance} {...themeAttributes}>
      {theme.id === 'monograph' && <>
        <header className="gallery-monograph-head">{titleBlock}</header>
        {cover && <figure className="gallery-monograph-cover">{still(cover, 'gallery-composed-cover-image')}</figure>}
        <div className="gallery-monograph-index">{setControls}{actions}</div>
        {grid}
      </>}
      {theme.id === 'contact' && <>
        <header className="gallery-contact-masthead">{titleBlock}{actions}</header>
        <div className={cn('gallery-contact-workspace', setControls && 'gallery-contact-workspace-with-sets')}>
          {setControls}
          <div className="gallery-contact-content">
            <p className="gallery-contact-count">{sectionTitle} <span>{visibleMedia.length} items</span></p>
            {grid}
          </div>
        </div>
      </>}
      {theme.id === 'diptych' && <>
        <header className="gallery-diptych-head">{titleBlock}{setControls}</header>
        {cover && <div className={cn('gallery-diptych-spread', secondCover && 'gallery-diptych-spread-with-pair')}>
          <button type="button" onClick={() => openPhoto(cover)} aria-label={`Open cover ${cover.filename}`}>
            {still(cover, 'gallery-composed-cover-image', '60vw')}
          </button>
          {secondCover && <button type="button" onClick={() => openPhoto(secondCover)} aria-label={`Open second cover ${secondCover.filename}`}>
            {still(secondCover, 'gallery-composed-cover-image', '45vw')}
          </button>}
        </div>}
        {actions && <div className="gallery-diptych-actions">{actions}</div>}
        {grid}
      </>}
      {theme.id === 'screening' && <>
        {(cover || screeningFilm) && <div className="gallery-screening-player">
          {screenIsPlaying ? <video src={screeningFilm.displayUrl} poster={screeningFilm.thumbnailUrl || undefined}
            controls autoPlay playsInline className="gallery-composed-cover-image" aria-label={screeningFilm.filename} /> :
            still(screeningFilm?.thumbnailUrl ? screeningFilm : cover, 'gallery-composed-cover-image')}
          {screeningFilm && !screenIsPlaying && <button type="button" className="gallery-screening-play" aria-label={`Play ${screeningFilm.filename}`}
            onClick={() => setPlayingFilmId(screeningFilm.id)}><Play aria-hidden="true" /></button>}
        </div>}
        <header className="gallery-screening-details">{titleBlock}{actions}</header>
        {setControls && <div className="gallery-screening-strip">{setControls}</div>}
        {grid}
      </>}
    </div>
    <Dialog open={Boolean(selectedPhoto)} onOpenChange={(open) => { if (!open) setActivePhotoId(null) }}>
      {selectedPhoto && <DialogContent className="max-h-[96svh] overflow-y-auto sm:max-w-[min(92vw,70rem)]">
        <DialogTitle className="pr-8">{selectedPhoto.filename}</DialogTitle>
        <DialogDescription className="sr-only">Gallery media preview</DialogDescription>
        <div className="relative h-[min(61svh,44rem)] overflow-hidden rounded-md bg-black">
          <GalleryMedia src={selectedPhoto.displayUrl} poster={selectedPhoto.thumbnailUrl} mimeType={selectedPhoto.mimeType}
            alt={selectedPhoto.filename} fill sizes="90vw" className="object-contain" />
        </div>
        <div className="flex flex-wrap gap-2">
          {favorite(selectedPhoto)}
          {allowSelections && <Button type="button" size="sm" variant="outline" aria-pressed={selectedPhoto.isSelected} onClick={() => onPhotoSelect?.(selectedPhoto.id)}>
            <Check aria-hidden="true" />{selectedPhoto.isSelected ? 'Selected' : 'Select'}
          </Button>}
          {allowDownloads && <>
            <Button type="button" size="sm" variant="outline" onClick={() => onPhotoDownload?.(selectedPhoto.id, 'web')}><Download aria-hidden="true" />Web</Button>
            {!isVideo(selectedPhoto) && <Button type="button" size="sm" variant="outline" onClick={() => onPhotoDownload?.(selectedPhoto.id, 'high')}>High-res</Button>}
            <Button type="button" size="sm" variant="outline" onClick={() => onPhotoDownload?.(selectedPhoto.id, 'original')}>Original</Button>
          </>}
        </div>
        {allowComments && onPhotoComment && <form onSubmit={(event) => void sendComment(event)} className="flex flex-wrap items-center gap-2">
          <Input aria-label="Comment" placeholder="Write a comment" className="min-w-32 flex-1"
            value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} maxLength={2000} />
          <Button type="submit" variant="outline" disabled={!commentDraft.trim() || sendingComment}><MessageSquare aria-hidden="true" />Send comment</Button>
          {commentStatus && <p role="status" className="w-full text-sm text-muted-foreground">{commentStatus}</p>}
        </form>}
      </DialogContent>}
    </Dialog>
  </div>
}
