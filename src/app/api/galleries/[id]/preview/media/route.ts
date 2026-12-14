import { and, eq, or } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { db } from '@/db'
import { galleries, galleryPhotos } from '@/db/schema'
import { getCurrentUserFromRequest } from '@/lib/auth/get-current-user'
import { getGalleryStorage } from '@/lib/gallery/storage'
import { isValidGalleryMediaKey } from '@/lib/gallery/media-access'
import { R2BudgetError } from '@/lib/gallery/r2-budget'

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, context: Context) {
  try {
    const creator = await getCurrentUserFromRequest(request)
    if (!creator) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { id } = await context.params
    const key = new URL(request.url).searchParams.get('key') || ''
    if (!isValidGalleryMediaKey(key)) return NextResponse.json({ error: 'Invalid media key.' }, { status: 400 })
    const [photo] = await db.select({ key: galleryPhotos.originalPath, display: galleryPhotos.displayPath, thumbnail: galleryPhotos.thumbnailPath, storage: galleryPhotos.storagePath })
      .from(galleryPhotos).innerJoin(galleries, eq(galleries.id, galleryPhotos.galleryId))
      .where(and(eq(galleries.id, id), eq(galleries.creatorId, creator.id), or(eq(galleryPhotos.originalPath, key), eq(galleryPhotos.displayPath, key), eq(galleryPhotos.thumbnailPath, key), eq(galleryPhotos.storagePath, key), eq(galleryPhotos.watermarkPath, key)))).limit(1)
    if (!photo) return NextResponse.json({ error: 'Media not found.' }, { status: 404 })
    const object = await getGalleryStorage().getObject(key)
    if (!object) return NextResponse.json({ error: 'Media not found.' }, { status: 404 })
    return new NextResponse(new Uint8Array(object.body), { headers: { 'Content-Type': object.contentType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
  } catch (error) {
    if (error instanceof R2BudgetError) return NextResponse.json({ error: error.message }, { status: 429 })
    console.error('GET creator gallery preview media failed', error)
    return NextResponse.json({ error: 'Unable to load preview media.' }, { status: 500 })
  }
}
