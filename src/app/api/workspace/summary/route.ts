import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { creatorPortfolios, projects, users } from "@/db/schema";
import { withCreatorApi } from "@/lib/api/route-boundaries";
import { hasCuratedGalleryMedia } from "@/lib/portfolio/gallery-curation";
import { getBadgeCounts } from "@/lib/services/badge-counts";

async function getPortfolioHref(creatorId: string) {
  const [portfolio] = await db.select({
    selectedProjectIds: creatorPortfolios.selectedProjectIds,
    handle: users.handle,
  }).from(creatorPortfolios)
    .innerJoin(users, eq(creatorPortfolios.userId, users.id))
    .where(and(eq(creatorPortfolios.userId, creatorId), eq(creatorPortfolios.isPublished, true)))
    .limit(1);
  if (!portfolio?.handle) return null;

  const ids = Array.isArray(portfolio.selectedProjectIds)
    ? portfolio.selectedProjectIds.filter((id): id is string => typeof id === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
    : [];
  const [selected, hasGallery] = await Promise.all([
    ids.length ? db.select({ id: projects.id }).from(projects).where(and(
      eq(projects.creatorId, creatorId),
      eq(projects.visibility, "public"),
      eq(projects.status, "published"),
      isNotNull(projects.publishedAt),
      inArray(projects.id, ids),
    )).limit(1) : [],
    hasCuratedGalleryMedia(creatorId),
  ]);

  return selected.length || hasGallery ? `/p/${encodeURIComponent(portfolio.handle)}` : null;
}

export async function GET(request: Request) {
  return withCreatorApi(request, async (_request, user) => {
    const [badgeCounts, portfolioHref] = await Promise.all([
      getBadgeCounts(user.id),
      getPortfolioHref(user.id),
    ]);
    return NextResponse.json({ badgeCounts, portfolioHref }, { headers: { "Cache-Control": "private, no-store" } });
  });
}
