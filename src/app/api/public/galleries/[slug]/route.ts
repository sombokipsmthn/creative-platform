import { NextResponse } from "next/server";

import { and, eq, or, sql, asc } from "drizzle-orm";


import { db } from "@/db";
import { getGallerySession, requireGallerySession } from "@/lib/gallery/session";

import { comparePin } from "@/lib/gallery/pin";

import { galleries, clients, projects, galleryPhotos, galleryCollections, galleryPhotoActions, galleryApprovals, galleryThemes, users, creatorBranding } from "@/db/schema";

import { isClientPhotoVisible } from "@/lib/portfolio/gallery-curation";


type Context = {
  params: Promise<{
    slug: string;
  }>;
};


export async function GET(
  _request: Request,
  context: Context,
) {
  try {
    const { slug } =
      await context.params;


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
    if (gallery.accessPin) {
      const existingSession = await getGallerySession(
        String(
          gallery.id,
        ),
        false,
        clientId,
      );

      if (!existingSession) {
        return NextResponse.json({
          gallery: { id: gallery.id, slug: gallery.slug, title: gallery.title },
          requiresPin: true,
          collections: [],
          photos: [],
          approval: null,
          theme: null,
          sessionId: null,
        });
      }
    }


    const session =
      await getGallerySession(
        String(
          gallery.id,
        ),
        true,
        clientId,
      );


    const galleryId =
      String(
        gallery.id,
      );


    const collectionsResult = (await db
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
      )).filter((collection) => isClientPhotoVisible(String(collection.clientVisibility ?? "all") as "all" | "authorized" | "guest" | "none", session?.clientId ?? null));


    const photosResult = (await db
      .select({
        id: galleryPhotos.id,
        filename: galleryPhotos.filename,
        originalUrl: sql<string>`CASE WHEN ${galleryPhotos.displayPath} IS NULL AND ${galleryPhotos.storagePath} LIKE 'http%' THEN ${galleryPhotos.displayUrl} ELSE '/api/public/galleries/media?key=' || COALESCE(${galleryPhotos.displayPath}, ${galleryPhotos.storagePath}) END`,

        displayUrl: sql<string>`CASE WHEN ${galleryPhotos.displayPath} IS NULL AND ${galleryPhotos.storagePath} LIKE 'http%' THEN ${galleryPhotos.displayUrl} ELSE '/api/public/galleries/media?key=' || COALESCE(${galleryPhotos.displayPath}, ${galleryPhotos.storagePath}) END`,

        thumbnailUrl: sql<string>`CASE WHEN ${galleryPhotos.thumbnailPath} IS NULL AND ${galleryPhotos.storagePath} LIKE 'http%' THEN ${galleryPhotos.thumbnailUrl} ELSE '/api/public/galleries/media?key=' || COALESCE(${galleryPhotos.thumbnailPath}, ${galleryPhotos.storagePath}) END`,

        mimeType: galleryPhotos.mimeType,

        sortOrder: galleryPhotos.sortOrder,

        collectionId: galleryPhotos.collectionId,

        isHidden: galleryPhotos.isHidden,

        width: galleryPhotos.width,

        height: galleryPhotos.height,

        isFavorite: sql<boolean>`COALESCE(${galleryPhotoActions.isFavorite}, ${galleryPhotos.isFavorite})`,

        isSelected: sql<boolean>`COALESCE(${galleryPhotoActions.isSelected}, ${galleryPhotos.isSelected})`,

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
          sql`COALESCE(${galleryCollections.clientVisibility}, 'all') IN ('all', 'authorized', 'guest')`,
        )
      )
      .orderBy(
        asc(galleryPhotos.sortOrder),
        asc(galleryPhotos.createdAt)
      )).filter((photo) => isClientPhotoVisible(String(photo.clientVisibility ?? "all") as "all" | "authorized" | "guest" | "none", session?.clientId ?? null)).map((photo) => ({
        ...photo,
      }));


    const [approvalResult] = await db
      .select()
      .from(galleryApprovals)
      .where(eq(galleryApprovals.galleryId, galleryId))
      .limit(1);


    const approval = approvalResult ?? null;


    const [themeResult] = await db
      .select()
      .from(galleryThemes)
      .where(eq(galleryThemes.galleryId, galleryId))
      .limit(1);


    const theme = themeResult ?? null;

    // Fetch creator branding for the gallery
    let branding = null;
    if (gallery.creatorId) {
      const [brandingResult] = await db
        .select()
        .from(creatorBranding)
        .innerJoin(users, eq(creatorBranding.userId, users.id))
        .where(eq(users.id, gallery.creatorId))
        .limit(1);
      branding = brandingResult?.creator_branding ?? null;
    }


    const { accessPin: _accessPin, creatorId: _creatorId, ...publicGallery } = gallery;
    const publicPhotos = photosResult.map((photo) => ({
      id: photo.id, filename: photo.filename, originalUrl: photo.originalUrl, displayUrl: photo.displayUrl,
      thumbnailUrl: photo.thumbnailUrl, mimeType: photo.mimeType, sortOrder: photo.sortOrder,
      collectionId: photo.collectionId, isHidden: photo.isHidden, width: photo.width, height: photo.height,
      isFavorite: photo.isFavorite, isSelected: photo.isSelected, collectionTitle: photo.collectionTitle,
    }))

    return NextResponse.json({
      gallery: publicGallery,
      collections: collectionsResult,
      photos: publicPhotos,
      approval,
      theme: theme ? { ...theme, branding } : null,
      sessionId: session?.id || null,
    });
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