import { NextResponse } from "next/server";

import { and, eq, or, sql, asc, isNull } from "drizzle-orm";


import { db } from "@/db";
import { getGallerySession } from "@/lib/gallery/session";

import { comparePin } from "@/lib/gallery/pin";

import { galleries, clients, projects, galleryPhotos, galleryCollections, galleryPhotoActions, galleryApprovals, galleryThemes, users, creatorBranding } from "@/db/schema";

import { isClientPhotoVisible } from "@/lib/portfolio/gallery-curation";


type Context = {
  params: Promise<{
    slug: string;
  }>;
};


export async function GET(
  request: Request,
  context: Context,
) {
  try {
    const { slug } = await context.params;
    const params = new URL(request.url).searchParams;
    const pageParam = params.get("page");
    const page = pageParam === null ? null : Math.max(0, Math.min(10_000, Number.parseInt(pageParam, 10) || 0));
    const pageSize = 36;
    const photosOnly = page !== null && (page > 0 || params.get("view") === "photos");
    const collectionId = params.get("collection");
    if (collectionId && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(collectionId)) {
      return NextResponse.json({ error: "Invalid collection." }, { status: 400 });
    }


    const galleryResult = await db
      .select({
        id: galleries.id,
        slug: galleries.slug,
        title: galleries.title,
        description: galleries.description,
        category: galleries.category,
        accessPin: galleries.accessPin,
        allowDownloads: galleries.allowDownloads,
        allowFavorites: galleries.allowFavorites,
        allowSelections: galleries.allowSelections,
        status: galleries.status,
        coverPhotoId: galleries.coverPhotoId,
        publishedAt: galleries.publishedAt,
        createdAt: galleries.createdAt,
        updatedAt: galleries.updatedAt,
        expiresAt: galleries.expiresAt,
        clientId: galleries.clientId,
        clientName: clients.name,
        clientCompany: clients.company,
        projectName: projects.name,
        coverUrl: sql<string>`(SELECT p.display_url FROM gallery_photos p WHERE p.gallery_id = ${galleries.id} AND p.is_hidden = false ORDER BY p.sort_order ASC, p.created_at ASC LIMIT 1)`,
        creatorId: galleries.creatorId,
      })
      .from(galleries)
      .leftJoin(clients, eq(galleries.clientId, clients.id))
      .leftJoin(projects, eq(galleries.projectId, projects.id))
      .leftJoin(galleryPhotos, eq(galleries.coverPhotoId, galleryPhotos.id))
      .where(
        eq(galleries.slug, slug)
      )
      .limit(1);


    const gallery =
      galleryResult[0];


    if (!gallery || gallery.status !== "published" || !gallery.publishedAt) {
      return NextResponse.json(
        {
          error:
            "Gallery not found.",
        },
        {
          status: 404,
        },
      );
    }


    if (
      gallery.expiresAt &&
      new Date(gallery.expiresAt).getTime() <= Date.now()
    ) {
      return NextResponse.json(
        {
          error:
            "Gallery expired.",
          expired: true,
          title:
            gallery.title,
        },
        {
          status: 410,
        },
      );
    }


    const clientId =
      gallery.clientId
        ? String(gallery.clientId)
        : null;


    // Check if gallery requires PIN authentication
    let session = null;
    if (gallery.accessPin) {
      session = await getGallerySession(
        String(
          gallery.id,
        ),
        false,
        clientId,
      );

      if (!session) {
        const { accessPin: _accessPin, coverUrl: _coverUrl, ...lockedGallery } = gallery;

        return NextResponse.json({
          gallery: lockedGallery,
          requiresPin: true,
          collections: [],
          photos: [],
          approval: null,
          theme: null,
          sessionId: null,
        }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
      }
    }


    session ??= await getGallerySession(String(gallery.id), !photosOnly, clientId);
    if (!session && photosOnly) {
      return NextResponse.json({ error: "Gallery access has expired." }, { status: 401 });
    }

    const galleryId =
      String(
        gallery.id,
      );


    const photosQuery = db
      .select({
        id: galleryPhotos.id,
        filename: galleryPhotos.filename,
        originalUrl: sql<string>`'/api/public/galleries/media?key=' || COALESCE(${galleryPhotos.originalPath}, ${galleryPhotos.storagePath})`,

        displayUrl: sql<string>`'/api/public/galleries/media?key=' || COALESCE(${galleryPhotos.displayPath}, ${galleryPhotos.storagePath})`,

        thumbnailUrl: sql<string>`'/api/public/galleries/media?key=' || COALESCE(${galleryPhotos.thumbnailPath}, ${galleryPhotos.storagePath})`,

        mimeType: galleryPhotos.mimeType,

        sortOrder: galleryPhotos.sortOrder,

        isHidden: galleryPhotos.isHidden,

        width: galleryPhotos.width,

        height: galleryPhotos.height,

        isFavorite: sql<boolean>`COALESCE(${galleryPhotoActions.isFavorite}, ${galleryPhotos.isFavorite})`,

        isSelected: sql<boolean>`COALESCE(${galleryPhotoActions.isSelected}, ${galleryPhotos.isSelected})`,

        collectionId: galleryPhotos.collectionId,
        collectionTitle: galleryCollections.title,

        clientVisibility: galleryCollections.clientVisibility,

      })
      .from(galleryPhotos)
      .leftJoin(galleryCollections, eq(galleryPhotos.collectionId, galleryCollections.id))
      .leftJoin(
        galleryPhotoActions,
        and(
          eq(galleryPhotoActions.photoId, galleryPhotos.id),
          eq(galleryPhotoActions.sessionId, session?.id ?? sql`null`)
        )
      )
      .where(
        and(
          eq(galleryPhotos.galleryId, galleryId),
          eq(galleryPhotos.isHidden, false),
          collectionId ? eq(galleryPhotos.collectionId, collectionId) : undefined,
          or(isNull(galleryCollections.id), eq(galleryCollections.galleryId, galleryId)),
          sql`COALESCE(${galleryCollections.clientVisibility}, 'all') IN ('all', ${session?.clientId ? 'authorized' : 'guest'})`,
        )
      )
      .orderBy(
        asc(galleryPhotos.sortOrder),
        asc(galleryPhotos.createdAt),
        asc(galleryPhotos.id),
      );

    const photoRows = page === null ? photosQuery : photosQuery.limit(pageSize + 1).offset(page * pageSize);
    const pagination = (count: number) => ({ nextPage: page !== null && count > pageSize ? page + 1 : null });

    if (photosOnly) {
      const photos = await photoRows;
      return NextResponse.json({ photos: photos.slice(0, pageSize), ...pagination(photos.length) }, { headers: { "Cache-Control": "private, no-store" } });
    }




    const collectionsQuery = db
      .select({
        id: galleryCollections.id,
        title: galleryCollections.title,
        description: galleryCollections.description,
        clientVisibility: galleryCollections.clientVisibility,
        photoCount: sql<number>`(SELECT COUNT(*)::int FROM gallery_photos p WHERE p.collection_id = ${galleryCollections.id} AND p.is_hidden = false)`,
      })
      .from(galleryCollections)
      .where(eq(galleryCollections.galleryId, galleryId))
      .orderBy(
        asc(galleryCollections.sortOrder),
        asc(galleryCollections.createdAt)
      );


    const [photoResults, collectionRows, [approval], [theme], [brandingResult]] = await Promise.all([
      photoRows,
      collectionsQuery,
      db.select().from(galleryApprovals).where(eq(galleryApprovals.galleryId, galleryId)).limit(1),
      db.select().from(galleryThemes).where(eq(galleryThemes.galleryId, galleryId)).limit(1),
      gallery.creatorId
        ? db.select().from(creatorBranding).innerJoin(users, eq(creatorBranding.userId, users.id)).where(eq(users.id, gallery.creatorId)).limit(1)
        : [],
    ]);
    const photosResult = page === null ? photoResults : photoResults.slice(0, pageSize);
    const collectionsResult = collectionRows.filter((collection) =>
      isClientPhotoVisible((collection.clientVisibility ?? "all") as Parameters<typeof isClientPhotoVisible>[0], session?.clientId ?? null),
    );
    const branding = brandingResult?.creator_branding ?? null;

    const { accessPin: _accessPin, ...publicGallery } = gallery;


    return NextResponse.json({
      gallery: publicGallery,
      collections: collectionsResult,
      photos: photosResult,
      approval: approval ?? null,
      theme: theme ? { ...theme, branding } : null,
      sessionId: session?.id || null,
      ...(page === null ? {} : pagination(photoResults.length)),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error(
      "GET /api/public/galleries/[slug]",
      error,
    );


    return NextResponse.json(
      {
        error:
          "Unable to load public gallery.",
      },
      {
        status: 500,
      },
    );
  }
}