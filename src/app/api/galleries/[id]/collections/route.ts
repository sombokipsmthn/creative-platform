import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { sql } from "drizzle-orm";

import { db } from "@/db";
import { getLocalUser } from "@/lib/auth/get-local-user";
import { PortfolioGalleryLimitError, withPortfolioGalleryAllowance } from "@/lib/portfolio/entitlements";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

async function getCreator() {
  const session = await getCurrentSession();
    const userId = session?.user?.id ?? null;

  if (!userId) {
    return null;
  }

  try {
    return await getLocalUser(userId);
  } catch (e) {
    console.error("Creator not found for collections route:", e);
    return null;
  }
}

export async function GET(
  _request: Request,
  context: Context
) {
  try {
    const creator = await getCreator();

    if (!creator) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const collections = await db.execute(sql`
      SELECT
        c.*,
        (
          SELECT COUNT(*)::int
          FROM gallery_photos p
          WHERE p.collection_id = c.id
        ) AS photo_count
      FROM gallery_collections c
      INNER JOIN galleries g
        ON g.id = c.gallery_id
      WHERE c.gallery_id = ${id}
        AND g.creator_id = ${creator.id}
      ORDER BY c.sort_order ASC, c.created_at ASC
    `);

    return NextResponse.json({
      collections: collections.rows,
    });
  } catch (error) {
    console.error("GET collections", error);

    return NextResponse.json(
      { error: "Unable to load collections." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: Context
) {
  try {
    const creator = await getCreator();

    if (!creator) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const gallery = await db.execute(sql`
      SELECT id
      FROM galleries
      WHERE id = ${id}
        AND creator_id = ${creator.id}
      LIMIT 1
    `);

    if (!gallery.rows[0]) {
      return NextResponse.json(
        { error: "Gallery not found." },
        { status: 404 }
      );
    }

    const body = await request.json();

    const title =
      typeof body.title === "string"
        ? body.title.trim()
        : "";

    if (!title) {
      return NextResponse.json(
        { error: "Collection title is required." },
        { status: 400 }
      );
    }

    const maxOrder = await db.execute(sql`
      SELECT COALESCE(MAX(sort_order), -1)::int AS max_order
      FROM gallery_collections
      WHERE gallery_id = ${id}
    `);

    const nextOrder =
      Number(
        maxOrder.rows[0]?.max_order ?? -1
      ) + 1;

    const result = await db.execute(sql`
      INSERT INTO gallery_collections (
        gallery_id,
        title,
        description,
        sort_order
      )
      VALUES (
        ${id},
        ${title},
        ${body.description || null},
        ${nextOrder}
      )
      RETURNING *
    `);

    return NextResponse.json(
      {
        collection: result.rows[0],
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "POST collections",
      error
    );

    return NextResponse.json(
      { error: "Unable to create collection." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: Context
) {
  try {
    const creator = await getCreator();

    if (!creator) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const gallery = await db.execute(sql`
      SELECT id
      FROM galleries
      WHERE id = ${id}
        AND creator_id = ${creator.id}
      LIMIT 1
    `);

    if (!gallery.rows[0]) {
      return NextResponse.json(
        { error: "Gallery not found." },
        { status: 404 }
      );
    }

    const body = await request.json();
    if (body.order !== undefined) {
      const ids: unknown = body.order;
      const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
      if (!Array.isArray(ids) || ids.length === 0 || !ids.every((value) => typeof value === "string" && uuid.test(value)) || new Set(ids).size !== ids.length) {
        return NextResponse.json({ error: "Provide each set once in the new order." }, { status: 400 });
      }
      const order = sql.join(ids.map((id, index) => sql`(${id}::uuid, ${index}::integer)`), sql`, `);
      const result = await db.execute(sql`
        WITH requested(set_id, position) AS (VALUES ${order}),
        current_sets AS (SELECT id FROM gallery_collections WHERE gallery_id = ${id})
        UPDATE gallery_collections AS collection
        SET sort_order = requested.position, updated_at = now()
        FROM requested
        WHERE collection.id = requested.set_id AND collection.gallery_id = ${id}
          AND (SELECT COUNT(*) FROM current_sets) = ${ids.length}
          AND NOT EXISTS (SELECT set_id FROM requested EXCEPT SELECT id FROM current_sets)
      `);
      if (result.rowCount !== ids.length) {
        return NextResponse.json({ error: "The sets changed. Reopen Arrange sets and try again." }, { status: 409 });
      }
      return NextResponse.json({ success: true });
    }

    const collectionId = typeof body.collectionId === "string" ? body.collectionId : "";

    if (!collectionId) {
      return NextResponse.json(
        { error: "collectionId is required." },
        { status: 400 }
      );
    }

    const existing = await db.execute(sql`
      SELECT id FROM gallery_collections
      WHERE id = ${collectionId} AND gallery_id = ${id}
      LIMIT 1
    `);
    if (!existing.rows[0]) {
      return NextResponse.json({ error: "Set not found." }, { status: 404 });
    }

    const title =
      typeof body.title === "string" && body.title.trim().length > 0
        ? body.title.trim()
        : undefined;

    const description =
      body.description !== undefined ? body.description : undefined;

    const portfolioSelection = ["inherit", "include", "exclude"].includes(body.portfolioSelection)
      ? body.portfolioSelection
      : undefined;
    const clientVisibility = ["all", "authorized", "guest", "none"].includes(body.clientVisibility)
      ? body.clientVisibility
      : undefined;

    const sortOrder =
      typeof body.sortOrder === "number" ? body.sortOrder : undefined;

    const changesPortfolioExposure = portfolioSelection !== undefined || clientVisibility !== undefined;
    const updateCollection = (executor: typeof db) => executor.execute(sql`
      UPDATE gallery_collections
      SET
        title = COALESCE(${title ?? null}, title),
        description = ${description !== undefined ? description : sql`description`},
        portfolio_selection = COALESCE(${portfolioSelection ?? null}, portfolio_selection),
        client_visibility = COALESCE(${clientVisibility ?? null}, client_visibility),
        sort_order = COALESCE(${sortOrder ?? null}, sort_order),
        updated_at = now()
      WHERE id = ${collectionId}
        AND gallery_id = ${id}
      RETURNING *
    `);

    try {
      const result = changesPortfolioExposure
        ? await withPortfolioGalleryAllowance(creator.id, updateCollection)
        : await updateCollection(db);
      if (!result.rows[0]) return NextResponse.json({ error: "Collection not found." }, { status: 404 });
      return NextResponse.json({ collection: result.rows[0] });
    } catch (error) {
      if (error instanceof PortfolioGalleryLimitError) {
        return NextResponse.json({ error: error.message, published: error.published, limit: error.limit, upgrade: "Portfolio Pro coming soon" }, { status: 403 });
      }
      throw error;
    }
  } catch (error) {
    console.error("PATCH collections", error);

    return NextResponse.json(
      { error: "Unable to update collection." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: Context
) {
  try {
    const creator = await getCreator();

    if (!creator) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const gallery = await db.execute(sql`
      SELECT id
      FROM galleries
      WHERE id = ${id}
        AND creator_id = ${creator.id}
      LIMIT 1
    `);

    if (!gallery.rows[0]) {
      return NextResponse.json(
        { error: "Gallery not found." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const collectionId = body.collectionId;

    if (!collectionId) {
      return NextResponse.json(
        { error: "collectionId is required." },
        { status: 400 }
      );
    }

    // Unassign the set's photos and delete the set in one statement.
    // The data-modifying CTE ensures photos are never deleted with their set.
    const result = await db.execute(sql`
      WITH owned_set AS (
        SELECT id FROM gallery_collections
        WHERE id = ${collectionId} AND gallery_id = ${id}
      ),
      unassigned AS (
        UPDATE gallery_photos
        SET collection_id = NULL, updated_at = now()
        WHERE gallery_id = ${id}
          AND collection_id IN (SELECT id FROM owned_set)
        RETURNING id
      )
      DELETE FROM gallery_collections
      WHERE id IN (SELECT id FROM owned_set)
      RETURNING id
    `);

    if (!result.rows[0]) {
      return NextResponse.json(
        { error: "Collection not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      id: collectionId,
    });
  } catch (error) {
    console.error("DELETE collections", error);

    return NextResponse.json(
      { error: "Unable to delete collection." },
      { status: 500 }
    );
  }
}
