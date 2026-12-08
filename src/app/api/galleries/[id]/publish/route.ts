import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getCurrentUserFromRequest } from "@/lib/auth/get-current-user";
import { db } from "@/db";
import { galleries } from "@/db/schema";
import { PortfolioGalleryLimitError, withPortfolioGalleryAllowance } from "@/lib/portfolio/entitlements";
import { publishActivity } from "@/lib/activity/service";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const creator = await getCurrentUserFromRequest(request);
    if (!creator) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await context.params;
    const body = await request.json();
    const publish = Boolean(body.publish);
    const [current] = await db.select({ status: galleries.status, title: galleries.title }).from(galleries)
      .where(and(eq(galleries.id, id), eq(galleries.creatorId, creator.id))).limit(1);
    if (!current) return NextResponse.json({ error: "Gallery not found." }, { status: 404 });

    const updateGallery = (executor: typeof db) => executor.update(galleries).set({
      status: publish ? "published" : "draft",
      publishedAt: publish ? new Date() : null,
      updatedAt: new Date(),
    }).where(and(eq(galleries.id, id), eq(galleries.creatorId, creator.id))).returning();

    try {
      const result = publish && current.status !== "published"
        ? await withPortfolioGalleryAllowance(creator.id, async (transaction) => updateGallery(transaction as typeof db))
        : await updateGallery(db);
      if (!result[0]) return NextResponse.json({ error: "Gallery not found." }, { status: 404 });

      // Publish activity for gallery published
      if (publish && current.status !== "published") {
        await publishActivity({
          creatorId: creator.id,
          module: "galleries",
          eventType: "published",
          entityType: "gallery",
          entityId: id,
          title: "Gallery published",
          description: current.title,
          href: `/admin/galleries/${id}`,
          idempotencyKey: `${creator.id}:galleries:published:${id}`
        });
      }

      return NextResponse.json({ gallery: result[0] });
    } catch (error) {
      if (error instanceof PortfolioGalleryLimitError) {
        return NextResponse.json({ error: error.message, published: error.published, limit: error.limit, upgrade: "Portfolio Pro coming soon" }, { status: 403 });
      }
      throw error;
    }
  } catch (error) {
    console.error("POST /api/galleries/[id]/publish", error);
    return NextResponse.json({ error: "Unable to change gallery status." }, { status: 500 });
  }
}
