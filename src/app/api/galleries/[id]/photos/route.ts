import crypto from "node:crypto";

import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { sql } from "drizzle-orm";

import { db } from "@/db";
import { getLocalUser } from "@/lib/auth/get-local-user";
import { getGalleryStorage } from "@/lib/gallery/storage";
import { R2BudgetError } from "@/lib/gallery/r2-budget";
import { processImage } from "@/lib/gallery/image-processing";
import { PortfolioGalleryLimitError, withPortfolioGalleryAllowance } from "@/lib/portfolio/entitlements";
import { publishActivity } from "@/lib/activity/service";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

const MAX_IMAGE_BYTES =
  100 * 1024 * 1024;

async function getCreator() {
  const session = await getCurrentSession();
  const userId = session?.user?.id ?? null;

  if (!userId) {
    return null;
  }

  try {
    return await getLocalUser(userId);
  } catch (e) {
    console.error("Creator not found for photos route:", e);
    return null;
  }
}

async function ownsGallery(
  galleryId: string,
  creatorId: string,
) {
  const result =
    await db.execute(sql`
      SELECT id
      FROM galleries
      WHERE id = ${galleryId}
        AND creator_id = ${creatorId}
      LIMIT 1
    `);

  return Boolean(
    result.rows[0],
  );
}

function dataUrlToBuffer(
  value: string,
) {
  const match = value.match(
    /^data:([^;]+);base64,(.+)$/,
  );

  if (!match) {
    return null;
  }

  const buffer =
    Buffer.from(
      match[2],
      "base64",
    );

  if (
    buffer.byteLength >
    MAX_IMAGE_BYTES
  ) {
    throw new Error(
      "Image exceeds the 100MB upload limit.",
    );
  }

  return {
    buffer,
    contentType: match[1],
  };
}

async function fetchRemoteImage(
  value: string,
) {
  const response =
    await fetch(value, {
      cache: "no-store",
      redirect: "follow",
    });

  if (!response.ok) {
    throw new Error(
      `Unable to fetch image (${response.status}).`,
    );
  }

  const contentLength =
    Number(
      response.headers.get(
        "content-length",
      ) || 0,
    );

  if (
    contentLength >
    MAX_IMAGE_BYTES
  ) {
    throw new Error(
      "Image exceeds the 100MB upload limit.",
    );
  }

  const buffer =
    Buffer.from(
      await response.arrayBuffer(),
    );

  if (
    buffer.byteLength >
    MAX_IMAGE_BYTES
  ) {
    throw new Error(
      "Image exceeds the 100MB upload limit.",
    );
  }

  return {
    buffer,
    contentType:
      response.headers.get(
        "content-type",
      ) || "image/jpeg",
  };
}

async function resolveImage(
  value: string,
) {
  if (
    value.startsWith(
      "data:",
    )
  ) {
    const result =
      dataUrlToBuffer(value);

    if (!result) {
      throw new Error(
        "Invalid image data.",
      );
    }

    return result;
  }

  if (
    !/^https?:\/\//i.test(
      value,
    )
  ) {
    throw new Error(
      "Photo URL must be an http(s) URL or a data URL.",
    );
  }

  return fetchRemoteImage(
    value,
  );
}

function safeFilename(
  filename: string,
) {
  return (
    filename
      .replace(
        /[^a-zA-Z0-9._-]+/g,
        "-",
      )
      .slice(0, 180) ||
    "photo.jpg"
  );
}

async function getWatermarkSettings(
  galleryId: string,
) {
  const result =
    await db.execute(sql`
      SELECT
        enabled,
        text,
        position,
        opacity,
        font_size,
        image_path
      FROM gallery_watermarks
      WHERE gallery_id = ${galleryId}
      LIMIT 1
    `);

  const row =
    result.rows[0];

  return {
    enabled:
      row?.enabled !== false,
    text: String(
      row?.text ||
        "KIPSMTHN",
    ),
    position:
      (row?.position ||
        "bottom-right") as
        | "top-left"
        | "top-right"
        | "bottom-left"
        | "bottom-right"
        | "center",
    opacity: Number(
      row?.opacity ?? 55,
    ),
    fontSize: Number(
      row?.font_size ?? 42,
    ),
    imageBuffer: row?.image_path
      ? (await getGalleryStorage().getObject(String(row.image_path)))?.body ?? null
      : null,
  };
}

export async function POST(
  request: Request,
  context: Context,
) {
  try {
    const creator =
      await getCreator();

    if (!creator) {
      return NextResponse.json(
        {
          error:
            "Unauthorized",
        },
        {
          status: 401,
        },
      );
    }

    const {
      id: galleryId,
    } = await context.params;

    if (
      !(await ownsGallery(
        galleryId,
        creator.id,
      ))
    ) {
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

    const body =
      await request.json();

    const photosList =
      Array.isArray(
        body.photos,
      )
        ? body.photos
        : body.url
          ? [
              {
                url: body.url,
                filename:
                  body.filename ||
                  "photo.jpg",
                collectionId:
                  body.collectionId ||
                  null,
              },
            ]
          : [];

    if (
      !photosList.length
    ) {
      return NextResponse.json(
        {
          error:
            "No photo data provided.",
        },
        {
          status: 400,
        },
      );
    }

    // creator is guaranteed non-null here due to earlier check
    const creatorId = creator!.id;

    const maxOrder =
      await db.execute(sql`
        SELECT
          COALESCE(
            MAX(sort_order),
            -1
          )::int AS max_order
        FROM gallery_photos
        WHERE gallery_id = ${galleryId}
      `);

    let currentSortOrder =
      Number(
        maxOrder.rows[0]
          ?.max_order ?? -1,
      ) + 1;

    const insertedPhotos =
      [];

    const storage =
      getGalleryStorage();

    const watermark =
      await getWatermarkSettings(
        galleryId,
      );

    for (
      const item of photosList
    ) {
      const sourceUrl =
        item.url ||
        item.displayUrl ||
        item.originalUrl;

      if (!sourceUrl) {
        continue;
      }

      const source =
        await resolveImage(
          String(sourceUrl),
        );

      const processed =
        await processImage(
          source.buffer,
          watermark,
        );

      const photoId =
        crypto.randomUUID();

      const filename =
        safeFilename(
          String(
            item.filename ||
              "photo.jpg",
          ),
        );

      const basePath =
        `galleries/${galleryId}/${photoId}`;

      const variants = [
        ["original", processed.original],
        ["display", processed.display],
        ["thumbnail", processed.thumbnail],
        ["watermark", processed.watermark],
      ] as const;
      const uploads = await Promise.allSettled(variants.map(async ([variant, buffer]) => storage.putObject({
        path: `${basePath}/${variant}.jpg`,
        body: buffer,
        contentType: "image/jpeg",
      })));
      const stored = uploads.flatMap((upload) => upload.status === "fulfilled" ? [upload.value] : []);
      const failed = uploads.find((upload) => upload.status === "rejected");
      if (failed) {
        await Promise.allSettled(stored.map((object) => storage.deleteObject(object.path)));
        throw failed.reason;
      }
      const [original, display, thumbnail, watermarked] = stored;

      const result =
        await db.execute(sql`
          INSERT INTO gallery_photos (
            id,
            gallery_id,
            collection_id,
            filename,
            original_url,
            display_url,
            thumbnail_url,
            storage_path,
            original_path,
            display_path,
            thumbnail_path,
            watermark_path,
            mime_type,
            file_size,
            width,
            height,
            processing_status,
            sort_order
          )
          VALUES (
            ${photoId},
            ${galleryId},
            ${
              item.collectionId ||
              null
            },
            ${filename},
            ${original.url},
            ${display.url},
            ${thumbnail.url},
            ${original.path},
            ${original.path},
            ${display.path},
            ${thumbnail.path},
            ${watermarked.path},
            ${processed.mimeType},
            ${processed.original.byteLength},
            ${
              processed.width ||
              null
            },
            ${
              processed.height ||
              null
            },
            'ready',
            ${currentSortOrder}
          )
          RETURNING *
        `);

      if (result.rows[0]) {
        insertedPhotos.push(
          result.rows[0],
        );
      }

      currentSortOrder += 1;
    }

    return NextResponse.json(
      {
        photos:
          insertedPhotos,
      },
      {
        status: 201,
      },
    );

    // Publish activity for upload completed
    for (const photo of insertedPhotos) {
      await publishActivity({
        creatorId: creatorId,
        module: "media",
        eventType: "upload_completed",
        entityType: "gallery_photo",
        entityId: photo.id,
        title: "Upload completed",
        description: `Photo ${photo.filename} uploaded to gallery`,
        href: `/admin/galleries/${galleryId}?tab=media`,
        idempotencyKey: `${creatorId}:media:upload_completed:${photo.id}`,
        actorType: "user"
      });
    }
  } catch (error) {
    if (error instanceof R2BudgetError) return NextResponse.json({ error: error.message }, { status: 429 });
    console.error(
      "POST gallery photos",
      error,
    );

    return NextResponse.json(
      {
        error: "Unable to add photos.",
      },
      {
        status: 500,
      },
    );
  }
}

export async function PATCH(
  request: Request,
  context: Context,
) {
  try {
    const creator =
      await getCreator();

    if (!creator) {
      return NextResponse.json(
        {
          error:
            "Unauthorized",
        },
        {
          status: 401,
        },
      );
    }

    const {
      id: galleryId,
    } = await context.params;

    if (
      !(await ownsGallery(
        galleryId,
        creator.id,
      ))
    ) {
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

    const body =
      await request.json();

    if (body.restoreCollections !== undefined) {
      const { restoreCollections, movedTo } = body;
      const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
      const isId = (value: unknown): value is string => typeof value === "string" && uuid.test(value);
      const isSet = (value: unknown) => value === null || isId(value);
      if (!isSet(movedTo) || !Array.isArray(restoreCollections) || !restoreCollections.length ||
        restoreCollections.some((entry) => !entry || !isId(entry.id) || !isSet(entry.collectionId)) ||
        new Set(restoreCollections.map((entry) => entry.id)).size !== restoreCollections.length) {
        return NextResponse.json({ error: "The previous set assignment is invalid." }, { status: 400 });
      }
      const targetRows = sql.join(restoreCollections.map((entry: { id: string; collectionId: string | null }) =>
        sql`(${entry.id}::uuid, ${entry.collectionId}::uuid)`), sql`, `);
      try {
        return await withPortfolioGalleryAllowance(creator.id, async (transaction) => {
          const result = await transaction.execute(sql`
            WITH requested(photo_id, set_id) AS (VALUES ${targetRows}),
            eligible AS (
              SELECT photo.id, requested.set_id FROM requested
              JOIN gallery_photos AS photo ON photo.id = requested.photo_id
              WHERE photo.gallery_id = ${galleryId}
                AND photo.collection_id IS NOT DISTINCT FROM ${movedTo}::uuid
                AND (requested.set_id IS NULL OR EXISTS (
                  SELECT 1 FROM gallery_collections AS collection
                  WHERE collection.id = requested.set_id AND collection.gallery_id = ${galleryId}
                ))
            )
            UPDATE gallery_photos AS photo
            SET collection_id = eligible.set_id, updated_at = now()
            FROM eligible
            WHERE photo.id = eligible.id AND (SELECT COUNT(*) FROM eligible) = ${restoreCollections.length}
          `);
          if (result.rowCount !== restoreCollections.length) {
            return NextResponse.json({ error: "Undo is unavailable because the media or its previous sets changed." }, { status: 409 });
          }
          return NextResponse.json({ success: true });
        });
      } catch (error) {
        if (error instanceof PortfolioGalleryLimitError) return NextResponse.json({ error: error.message }, { status: 403 });
        throw error;
      }
    }

    const photoIds: string[] = Array.isArray(body.photoIds)
      ? [...new Set(body.photoIds.filter((value: unknown): value is string => typeof value === "string" && value.length > 0))]
      : typeof body.photoId === "string" && body.photoId.length > 0
        ? [body.photoId]
        : [];

    if (!photoIds.length) {
      return NextResponse.json({ error: "photoId or photoIds is required." }, { status: 400 });
    }

    if (body.collectionId !== undefined && body.collectionId !== null && body.collectionId !== "") {
      const destination = await db.execute(sql`
        SELECT id FROM gallery_collections
        WHERE id = ${body.collectionId} AND gallery_id = ${galleryId}
        LIMIT 1
      `);
      if (!destination.rows[0]) {
        return NextResponse.json({ error: "Destination set not found." }, { status: 404 });
      }
    }

    const photoId = photoIds[0];
    const photoIdList = sql.join(photoIds.map((value) => sql`${value}`), sql`, `);
    const ownedPhotos = await db.execute(sql`
      SELECT id FROM gallery_photos
      WHERE gallery_id = ${galleryId} AND id IN (${photoIdList})
    `);
    if (ownedPhotos.rows.length !== photoIds.length) {
      return NextResponse.json({ error: "One or more photos were not found in this gallery." }, { status: 404 });
    }

    const changesPortfolioSelection = ["inherit", "include", "exclude"].includes(body.portfolioSelection);
    const changesPortfolioExposure = changesPortfolioSelection || body.collectionId !== undefined || body.isHidden !== undefined;
    const updatePhoto = async (executor: typeof db) => {
    if (changesPortfolioSelection) {
      await executor.execute(sql`
        UPDATE gallery_photos
        SET portfolio_selection = ${body.portfolioSelection}, updated_at = now()
        WHERE id IN (${photoIdList}) AND gallery_id = ${galleryId}
      `);
    }

    const previousCollectionAssignments = body.collectionId !== undefined
      ? (await executor.execute(sql`
          SELECT id, collection_id AS "collectionId"
          FROM gallery_photos WHERE id IN (${photoIdList}) AND gallery_id = ${galleryId}
          FOR UPDATE
        `)).rows
      : undefined;

    if (body.collectionId !== undefined) {
      await executor.execute(sql`
        UPDATE gallery_photos
        SET collection_id = ${body.collectionId || null}, updated_at = now()
        WHERE id IN (${photoIdList}) AND gallery_id = ${galleryId}
      `);
    }

    if (
      body.isHidden !==
      undefined
    ) {
      await executor.execute(sql`
        UPDATE gallery_photos
        SET
          is_hidden = ${Boolean(
            body.isHidden,
          )},
          updated_at = now()
        WHERE id IN (${photoIdList})
          AND gallery_id = ${galleryId}
      `);
    }

    if (
      body.isFavorite !==
      undefined
    ) {
      await executor.execute(sql`
        UPDATE gallery_photos
        SET
          is_favorite = ${Boolean(
            body.isFavorite,
          )},
          updated_at = now()
        WHERE id IN (${photoIdList})
          AND gallery_id = ${galleryId}
      `);
    }

    if (
      body.isSelected !==
      undefined
    ) {
      await executor.execute(sql`
        UPDATE gallery_photos
        SET
          is_selected = ${Boolean(
            body.isSelected,
          )},
          updated_at = now()
        WHERE id IN (${photoIdList})
          AND gallery_id = ${galleryId}
      `);
    }

    if (body.isCover) {
      await executor.execute(sql`
        UPDATE galleries
        SET cover_photo_id = ${photoId}, updated_at = now()
        WHERE id = ${galleryId} AND creator_id = ${creator.id}
      `);
    }

    const result = await executor.execute(sql`
      SELECT *
      FROM gallery_photos
      WHERE id IN (${photoIdList}) AND gallery_id = ${galleryId}
      ORDER BY sort_order ASC, created_at ASC
    `);

    return { result, previousCollectionAssignments };
    };

    if (body.isCover && photoIds.length !== 1) {
      return NextResponse.json({ error: "Select exactly one photo to set as cover." }, { status: 400 });
    }

    try {
      const { result, previousCollectionAssignments } = changesPortfolioExposure
        ? await withPortfolioGalleryAllowance(creator.id, updatePhoto)
        : await updatePhoto(db);
      return NextResponse.json({ photo: result.rows[0], photos: result.rows, previousCollectionAssignments });
    } catch (error) {
      if (error instanceof PortfolioGalleryLimitError) {
        return NextResponse.json({ error: error.message, published: error.published, limit: error.limit, upgrade: "Portfolio Pro coming soon" }, { status: 403 });
      }
      throw error;
    }
  } catch (error) {
    console.error(
      "PATCH gallery photo",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Unable to update photo.",
      },
      {
        status: 500,
      },
    );
  }
}

export async function DELETE(
  request: Request,
  context: Context,
) {
  try {
    const creator =
      await getCreator();

    if (!creator) {
      return NextResponse.json(
        {
          error:
            "Unauthorized",
        },
        {
          status: 401,
        },
      );
    }

    const {
      id: galleryId,
    } = await context.params;

    if (
      !(await ownsGallery(
        galleryId,
        creator.id,
      ))
    ) {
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

    const body =
      await request.json();

    const ids: string[] =
      Array.isArray(
        body.photoIds,
      )
        ? body.photoIds
        : [];

    if (!ids.length) {
      return NextResponse.json(
        {
          error:
            "No photos selected.",
        },
        {
          status: 400,
        },
      );
    }

    const storage =
      getGalleryStorage();

    for (
      const photoId of ids
    ) {
      const result =
        await db.execute(sql`
          SELECT
            storage_path,
            original_path,
            display_path,
            thumbnail_path,
            watermark_path
          FROM gallery_photos
          WHERE id = ${photoId}
            AND gallery_id = ${galleryId}
          LIMIT 1
        `);

      const photo =
        result.rows[0];

      if (!photo) {
        continue;
      }

      for (const path of new Set([
        photo.storage_path,
        photo.original_path,
        photo.display_path,
        photo.thumbnail_path,
        photo.watermark_path,
      ].filter(Boolean).map(String))) {
        if (path) {
          try {
            await storage.deleteObject(
              String(path),
            );
          } catch (
            storageError
          ) {
            console.warn(
              "Failed to delete storage object",
              storageError,
            );
          }
        }
      }

      await db.execute(sql`
        DELETE FROM gallery_photos
        WHERE id = ${photoId}
          AND gallery_id = ${galleryId}
      `);
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error(
      "DELETE gallery photos",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Unable to delete photos.",
      },
      {
        status: 500,
      },
    );
  }
}
