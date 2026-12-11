import { NextResponse } from "next/server";

import { getCurrentSession } from "@/lib/auth";

import { getCurrentUserFromRequest } from "@/lib/auth/get-current-user";

import { sql, eq, and, asc, desc } from "drizzle-orm";



import { db } from "@/db";

import { getLocalUser } from "@/lib/auth/get-local-user";

import { hashPin } from "@/lib/gallery/pin";

import { getGalleryStorage } from "@/lib/gallery/storage";
import { PortfolioGalleryLimitError, withPortfolioGalleryAllowance } from "@/lib/portfolio/entitlements";

import { galleries, galleryCollections, galleryPhotos, galleryApprovals, galleryDownloadPresets, galleryWatermarks, galleryAccessSessions, clients, projects } from "@/db/schema";



type Context = {

  params: Promise<{ id: string }>;

};



async function getCreator(request?: Request) {

  if (request) return getCurrentUserFromRequest(request);

  const session = await getCurrentSession();

  const userId = session?.user?.id ?? null;

  if (!userId) return null;

  try { return await getLocalUser(userId); } catch { return null; }

}



export async function GET(request: Request, context: Context) {

  try {

    const creator = await getCreator(request);



    if (!creator) {

      return NextResponse.json(

        { error: "Unauthorized" },

        { status: 401 }

      );

    }



    const { id } = await context.params;



    if (!id) {

      return NextResponse.json(

        { error: "Gallery ID is required." },

        { status: 400 }

      );

    }



    /*

     * --------------------------------------------------------

     * CORE GALLERY

     * --------------------------------------------------------

     *

     * This is the critical query. If this succeeds, the gallery

     * editor can load its main data.

     */

    const galleryResult = await db

      .select({

        id: galleries.id,

        title: galleries.title,

        description: galleries.description,

        category: galleries.category,

        slug: galleries.slug,

        accessPin: galleries.accessPin,
        clientId: galleries.clientId,
        allowDownloads: galleries.allowDownloads,
        allowFavorites: galleries.allowFavorites,
        allowSelections: galleries.allowSelections,
        expiresAt: galleries.expiresAt,
        focalPoint: galleries.focal_point,


        status: galleries.status,

        coverPhotoId: galleries.coverPhotoId,

        publishedAt: galleries.publishedAt,

        portfolioPublishMode: galleries.portfolioPublishMode,

        createdAt: galleries.createdAt,

        updatedAt: galleries.updatedAt,

        clientName: clients.name,

        clientEmail: clients.email,

        clientCompany: clients.company,

        projectName: projects.name,

        coverPath: sql<string | null>`(
          SELECT COALESCE(p.display_path, p.storage_path, p.display_url)
          FROM gallery_photos p
          WHERE p.gallery_id = ${galleries.id}
            AND p.id = COALESCE(
              (
                SELECT selected.id
                FROM gallery_photos selected
                WHERE selected.gallery_id = ${galleries.id}
                  AND selected.id = ${galleries.coverPhotoId}
                LIMIT 1
              ),
              (
                SELECT fallback.id
                FROM gallery_photos fallback
                WHERE fallback.gallery_id = ${galleries.id}
                  AND fallback.is_hidden = false
                ORDER BY fallback.sort_order ASC, fallback.created_at ASC
                LIMIT 1
              )
            )
          LIMIT 1
        )`, 

      })

      .from(galleries)

      .leftJoin(clients, eq(galleries.clientId, clients.id))

      .leftJoin(projects, eq(galleries.projectId, projects.id))

      .leftJoin(galleryPhotos, eq(galleries.coverPhotoId, galleryPhotos.id))

      .where(and(eq(galleries.id, id), eq(galleries.creatorId, creator.id)))

      .limit(1)



    const galleryRow = galleryResult[0];

    const gallery = galleryRow ? {
      ...galleryRow,
      coverUrl: galleryRow.coverPath
        ? galleryRow.coverPath.startsWith("http")
          ? galleryRow.coverPath
          : `/api/public/galleries/media?key=${encodeURIComponent(galleryRow.coverPath)}`
        : "",
    } : undefined;



    if (!gallery) {

      return NextResponse.json(

        { error: "Gallery not found." },

        { status: 404 }

      );

    }



    /*

     * --------------------------------------------------------

     * CORE COLLECTIONS

     * --------------------------------------------------------

     */

    const collectionsResult = await db

      .select({

        id: galleryCollections.id,

        title: galleryCollections.title,

        description: galleryCollections.description,

        portfolioSelection: galleryCollections.portfolioSelection,

        clientVisibility: galleryCollections.clientVisibility,

        photoCount: sql<number>`(SELECT COUNT(*)::int FROM gallery_photos p WHERE p.collection_id = ${galleryCollections.id})`,

      })

      .from(galleryCollections)

      .where(eq(galleryCollections.galleryId, id))

      .orderBy(

        asc(galleryCollections.sortOrder),

        asc(galleryCollections.createdAt)

      )



    /*

     * --------------------------------------------------------

     * CORE PHOTOS

     * --------------------------------------------------------

     */

    const photosResult = await db

      .select({

        id: galleryPhotos.id,

        filename: galleryPhotos.filename,

        originalUrl: sql<string>`CASE WHEN ${galleryPhotos.originalPath} IS NULL AND ${galleryPhotos.storagePath} LIKE 'http%' THEN ${galleryPhotos.originalUrl} ELSE '/api/public/galleries/media?key=' || COALESCE(${galleryPhotos.originalPath}, ${galleryPhotos.storagePath}) END`,

        displayUrl: sql<string>`CASE WHEN ${galleryPhotos.displayPath} IS NULL AND ${galleryPhotos.storagePath} LIKE 'http%' THEN ${galleryPhotos.displayUrl} ELSE '/api/public/galleries/media?key=' || COALESCE(${galleryPhotos.displayPath}, ${galleryPhotos.storagePath}) END`,

        thumbnailUrl: sql<string>`CASE WHEN ${galleryPhotos.thumbnailPath} IS NULL AND ${galleryPhotos.storagePath} LIKE 'http%' THEN ${galleryPhotos.thumbnailUrl} ELSE '/api/public/galleries/media?key=' || COALESCE(${galleryPhotos.thumbnailPath}, ${galleryPhotos.storagePath}) END`,

        mimeType: galleryPhotos.mimeType,

        captureDate: galleryPhotos.captureDate,

        sortOrder: galleryPhotos.sortOrder,

        collectionId: galleryPhotos.collectionId,

        isHidden: galleryPhotos.isHidden,

        portfolioSelection: galleryPhotos.portfolioSelection,

        width: galleryPhotos.width,

        height: galleryPhotos.height,

        altText: galleryPhotos.altText,

        caption: galleryPhotos.caption,

        isCover: galleryPhotos.isCover,

        createdAt: galleryPhotos.createdAt,

        updatedAt: galleryPhotos.updatedAt,

        collectionTitle: galleryCollections.title,

      })

      .from(galleryPhotos)

      .leftJoin(galleryCollections, eq(galleryPhotos.collectionId, galleryCollections.id))

      .where(eq(galleryPhotos.galleryId, id))

      .orderBy(

        asc(galleryPhotos.sortOrder),

        asc(galleryPhotos.createdAt)

      )



    /*

     * --------------------------------------------------------

     * OPTIONAL GALLERY FEATURES

     * --------------------------------------------------------

     *

     * These should never prevent the main gallery from loading.

     *

     * This is particularly useful while the database is being

     * migrated between Gallery Manager versions.

     */



    let approval: Record<string, unknown> | null = null;

    let presets: Record<string, unknown>[] = [];

    let watermark: Record<string, unknown> | null = null;



    try {

      const approvalResult = await db

        .select()

        .from(galleryApprovals)

        .where(eq(galleryApprovals.galleryId, id))

        .limit(1)

  

      approval = approvalResult[0] ?? null;

    } catch (error) {

      console.warn(

        "Gallery approval data unavailable:",

        error

      );

    }



    try {

      const presetsResult = await db

        .select()

        .from(galleryDownloadPresets)

        .where(eq(galleryDownloadPresets.galleryId, id))

        .orderBy(asc(galleryDownloadPresets.createdAt))

  

      presets = presetsResult;

    } catch (error) {

      console.warn(

        "Gallery download presets unavailable:",

        error

      );

    }



    try {

      const watermarkResult = await db

        .select()

        .from(galleryWatermarks)

        .where(eq(galleryWatermarks.galleryId, id))

        .limit(1)

  

      watermark = watermarkResult[0] ?? null;

    } catch (error) {

      console.warn(

        "Gallery watermark data unavailable:",

        error

      );

    }



    /*

     * --------------------------------------------------------

     * RESPONSE

     * --------------------------------------------------------

     */

    return NextResponse.json({

      gallery: {
        ...gallery,
        hasAccessPin: Boolean(gallery.accessPin),
        accessPin: gallery.accessPin?.startsWith("$2") ? null : gallery.accessPin,
      },

      collections: collectionsResult,

      photos: photosResult,

      approval,

      presets,

      watermark,

    });

  } catch (error) {

    console.error(

      "GET /api/galleries/[id] failed:",

      error

    );



    return NextResponse.json(

      {

        error: "Unable to load gallery.",

      },

      { status: 500 }

    );

  }

}



export async function PATCH(

  request: Request,

  context: Context

) {

  try {

    const creator = await getCreator(request);



    if (!creator) {

      return NextResponse.json(

        { error: "Unauthorized" },

        { status: 401 }

      );

    }



    const { id } = await context.params;



    if (!id) {

      return NextResponse.json(

        { error: "Gallery ID is required." },

        { status: 400 }

      );

    }



    const body = await request.json();



    const [currentGalleryResult] = await db

      .select()

      .from(galleries)

      .where(and(eq(galleries.id, id), eq(galleries.creatorId, creator.id)))

      .limit(1)



    if (!currentGalleryResult) {

      return NextResponse.json(

        { error: "Gallery not found." },

        { status: 404 }

      );

    }



    const title =

      typeof body.title === "string" && body.title.trim()

        ? body.title.trim()

        : undefined;



    const description =

      body.description !== undefined

        ? body.description

        : undefined;



    const category =

      body.category !== undefined

        ? body.category

        : undefined;



    const clientId =

      body.clientId !== undefined

        ? body.clientId || null

        : undefined;



    const projectId =

      body.projectId !== undefined

        ? body.projectId || null

        : undefined;



    const slug =

      typeof body.slug === "string" && body.slug.trim()

        ? body.slug

            .trim()

            .toLowerCase()

            .replace(/[^a-z0-9-_]+/g, "-")

        : undefined;



    const accessPin =

      body.accessPin !== undefined

        ? (typeof body.accessPin === "string" && body.accessPin.trim()

            ? await hashPin(body.accessPin.trim())

            : (body.accessPin === "" ? null : body.accessPin))

        : undefined;



    const status =

      body.status === "published" ||

      body.status === "draft"

        ? body.status

        : undefined;



    const coverPhotoId =

      body.coverPhotoId !== undefined

        ? body.coverPhotoId || null

        : undefined;



    const allowDownloads =

      body.allowDownloads !== undefined

        ? Boolean(body.allowDownloads)

        : undefined;



    const allowFavorites =

      body.allowFavorites !== undefined

        ? Boolean(body.allowFavorites)

        : undefined;



    const allowSelections =

      body.allowSelections !== undefined

        ? Boolean(body.allowSelections)

        : undefined;



    const portfolioPublishMode =

      body.portfolioPublishMode === "all" || body.portfolioPublishMode === "selected" || body.portfolioPublishMode === "off" || body.portfolioPublishMode === "none"

        ? body.portfolioPublishMode

        : undefined;



    const expiresAt =

      body.expiresAt === undefined

        ? undefined

        : body.expiresAt

          ? new Date(body.expiresAt)

          : null;



    const expiryBehavior =

      body.expiryBehavior === "delete" ||

      body.expiryBehavior === "hide"

        ? body.expiryBehavior

        : undefined;



    if (

      expiresAt instanceof Date &&

      Number.isNaN(expiresAt.getTime())

    ) {

      return NextResponse.json(

        { error: "Invalid expiry date." },

        { status: 400 }

      );

    }



    const publishedAt =

      status === "published"

        ? sql`COALESCE(published_at, now())`

        : status === "draft"

          ? sql`NULL`

          : sql`published_at`;



    const changesPortfolioExposure =
      status !== undefined || portfolioPublishMode !== undefined ||
      body.accessPin !== undefined || body.expiresAt !== undefined || body.projectId !== undefined;
    const operation = async (executor: typeof db) => {
      const result = await executor.update(galleries)

      .set({

        title: title ?? undefined,

        description: description ?? undefined,

        category: category ?? undefined,

        clientId,

        projectId,

        slug: slug ?? undefined,

        accessPin,

        status: status ?? undefined,

        coverPhotoId,

        allowDownloads: allowDownloads ?? undefined,

        allowFavorites: allowFavorites ?? undefined,

        allowSelections: allowSelections ?? undefined,

        portfolioPublishMode: portfolioPublishMode ?? undefined,

        expiresAt,

        expiryBehavior: expiryBehavior ?? undefined,

        publishedAt: status === undefined ? undefined : publishedAt,

        updatedAt: new Date(),

      })

      .where(and(eq(galleries.id, id), eq(galleries.creatorId, creator.id)))

      .returning();
      if (result.length && accessPin !== undefined) {
        await executor.update(galleryAccessSessions)
          .set({ expiresAt: new Date() })
          .where(eq(galleryAccessSessions.galleryId, id));
      }
      return result.map(({ accessPin, ...gallery }) => ({
        ...gallery,
        hasAccessPin: Boolean(accessPin),
        accessPin: accessPin?.startsWith("$2") ? null : accessPin,
      }));
    };

    try {
      const result = changesPortfolioExposure
        ? await withPortfolioGalleryAllowance(creator.id, async (transaction) => operation(transaction as typeof db))
        : await operation(db);
      return NextResponse.json({ gallery: result });
    } catch (error) {
      if (error instanceof PortfolioGalleryLimitError) {
        return NextResponse.json({ error: error.message, published: error.published, limit: error.limit, upgrade: "Portfolio Pro coming soon" }, { status: 403 });
      }
      throw error;
    }

  } catch (error) {

    console.error(

      "PATCH /api/galleries/[id] failed:",

      error

    );



    return NextResponse.json(

      {

        error: "Unable to update gallery.",

      },

      { status: 500 }

    );

  }

}



export async function DELETE(

  request: Request,

  context: Context

) {

  try {

    const creator = await getCreator(request);



    if (!creator) {

      return NextResponse.json(

        { error: "Unauthorized" },

        { status: 401 }

      );

    }



    const { id } = await context.params;



    if (!id) {

      return NextResponse.json(

        { error: "Gallery ID is required." },

        { status: 400 }

      );

    }



    const ownedGallery = await db.select({ id: galleries.id }).from(galleries)

      .where(and(eq(galleries.id, id), eq(galleries.creatorId, creator.id))).limit(1);

    if (!ownedGallery.length) {

      return NextResponse.json(

        { error: "Gallery not found." },

        { status: 404 }

      );

    }



    const mediaRows = await db.execute(sql`

      SELECT storage_path, original_path, display_path, thumbnail_path, watermark_path

      FROM gallery_photos

      WHERE gallery_id = ${id}

    `);

    const objectPaths = [...new Set(mediaRows.rows.flatMap((row) => [

      row.storage_path, row.original_path, row.display_path, row.thumbnail_path, row.watermark_path,

    ].filter((value): value is string => typeof value === "string" && value.length > 0)))];

    const storage = getGalleryStorage();

    await Promise.allSettled(objectPaths.map((objectPath) => storage.deleteObject(objectPath)));

    await db.delete(galleries).where(and(eq(galleries.id, id), eq(galleries.creatorId, creator.id)));
    // gallery_themes intentionally has no FK to galleries because it is initialized lazily.
    await db.execute(sql`DELETE FROM gallery_themes WHERE gallery_id = ${id}`);



    return NextResponse.json({

      success: true,

      id,

    });

  } catch (error) {

    console.error(

      "DELETE /api/galleries/[id] failed:",

      error

    );



    return NextResponse.json(

      {

        error: "Unable to delete gallery.",

      },

      { status: 500 }

    );

  }

}
