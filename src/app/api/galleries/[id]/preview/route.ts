import { and, asc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/db'
import { creatorBranding, galleries, galleryCollections, galleryPhotos, galleryThemes } from '@/db/schema'
import { getCurrentUserFromRequest } from '@/lib/auth/get-current-user'
import { isValidGalleryMediaKey } from '@/lib/gallery/media-access'
import { isClientPhotoVisible } from '@/lib/portfolio/gallery-curation'

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, context: Context) {
  const headers = { 'Cache-Control': 'private, no-store' }
  try {
    const creator = await getCurrentUserFromRequest(request)
    if (!creator) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers })
    const { id } = await context.params
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ error: 'Gallery not found.' }, { status: 404, headers })
    }
    const [gallery] = await db.select({
      id: galleries.id,
      title: galleries.title,
      description: galleries.description,
      coverPhotoId: galleries.coverPhotoId,
      clientId: galleries.clientId,
    }).from(galleries).where(and(eq(galleries.id, id), eq(galleries.creatorId, creator.id))).limit(1)
    if (!gallery) return NextResponse.json({ error: 'Gallery not found.' }, { status: 404, headers })

    const [[theme], [branding], sets, media] = await Promise.all([
      db.select().from(galleryThemes).where(eq(galleryThemes.galleryId, id)).limit(1),
      db.select().from(creatorBranding).where(eq(creatorBranding.userId, creator.id)).limit(1),
      db.select().from(galleryCollections).where(eq(galleryCollections.galleryId, id))
        .orderBy(asc(galleryCollections.sortOrder), asc(galleryCollections.createdAt)),
      db.select({
        id: galleryPhotos.id,
        filename: galleryPhotos.filename,
        displayUrl: galleryPhotos.displayUrl,
        displayPath: galleryPhotos.displayPath,
        thumbnailUrl: galleryPhotos.thumbnailUrl,
        thumbnailPath: galleryPhotos.thumbnailPath,
        storagePath: galleryPhotos.storagePath,
        mimeType: galleryPhotos.mimeType,
        sortOrder: galleryPhotos.sortOrder,
        collectionId: galleryPhotos.collectionId,
        width: galleryPhotos.width,
        height: galleryPhotos.height,
      }).from(galleryPhotos).where(and(eq(galleryPhotos.galleryId, id), eq(galleryPhotos.isHidden, false)))
        .orderBy(asc(galleryPhotos.sortOrder), asc(galleryPhotos.createdAt)),
    ]);

    const collections = sets.filter((set) => isClientPhotoVisible(set.clientVisibility as Parameters<typeof isClientPhotoVisible>[0], gallery.clientId))
      .map(({ id, title, description }) => ({ id, title, description }))
    const allowedSets = new Set(collections.map((set) => set.id))
    function previewUrl(path: string | null, legacyUrl: string | null) {
      if (path && isValidGalleryMediaKey(path)) return `/api/galleries/${id}/preview/media?key=${encodeURIComponent(path)}`
      return legacyUrl && /^https?:\/\//i.test(legacyUrl) ? legacyUrl : ''
    }
    const photos = media.filter((photo) => !photo.collectionId || allowedSets.has(photo.collectionId))
      .map(({ displayPath, thumbnailPath, storagePath, ...photo }) => ({
        ...photo,
        displayUrl: previewUrl(displayPath ?? storagePath, photo.displayUrl),
        thumbnailUrl: previewUrl(thumbnailPath ?? storagePath, photo.thumbnailUrl),
      }))
    return NextResponse.json({
      gallery: { id, title: gallery.title, description: gallery.description, coverPhotoId: gallery.coverPhotoId },
      photos, collections, theme: theme ? { ...theme, branding } : null, requiresPin: false,
    }, { headers })
  } catch (error) {
    console.error('GET creator gallery preview failed', error)
    return NextResponse.json({ error: 'Unable to load preview.' }, { status: 500, headers })
  }
}
