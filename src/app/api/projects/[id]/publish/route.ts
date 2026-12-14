import { NextResponse } from "next/server";
import { sql, and, eq } from "drizzle-orm";

import { db } from "@/db";
import { withCreatorApi } from "@/lib/api/route-boundaries";
import { projects } from "@/db/schema";
import { PortfolioGalleryLimitError, withPortfolioGalleryAllowance } from "@/lib/portfolio/entitlements";

type Context = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: Context) {
  return withCreatorApi(request, async (_req, user) => {
    try {
      const { id } = await context.params;

      if (!id) {
        return NextResponse.json({ error: "Project ID is required." }, { status: 400 });
      }

      const body = await request.json();
      const publish = Boolean(body.publish);
      const existing = await db.select({ status: projects.status, visibility: projects.visibility }).from(projects)
        .where(and(eq(projects.id, id), eq(projects.creatorId, user.id))).limit(1);
      const wasPublic = existing[0]?.status === "published" && existing[0]?.visibility === "public";

      const publishProject = (executor: typeof db) => executor
        .update(projects)
        .set({
          visibility: publish ? "public" : "private",
          publishedAt: publish ? new Date() : null,
          status: publish ? "published" : "draft",
          updatedAt: new Date(),
        })
        .where(and(eq(projects.id, id), eq(projects.creatorId, user.id)))
        .returning();
      let result;
      try {
        result = publish && !wasPublic
          ? await withPortfolioGalleryAllowance(user.id, async (transaction) => publishProject(transaction as typeof db))
          : await publishProject(db);
      } catch (error) {
        if (error instanceof PortfolioGalleryLimitError) {
          return NextResponse.json({ error: error.message, published: error.published, limit: error.limit, upgrade: "Portfolio Pro coming soon" }, { status: 403 });
        }
        throw error;
      }

      if (result.length === 0) {
        return NextResponse.json({ error: "Project not found." }, { status: 404 });
      }

      return NextResponse.json({ project: result[0] });
    } catch (error) {
      console.error("POST /api/projects/[id]/publish error:", error);
      return NextResponse.json({ error: "Failed to change project publish status." }, { status: 500 });
    }
  });
}