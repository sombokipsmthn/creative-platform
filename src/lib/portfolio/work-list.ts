import { sql, eq, and, isNotNull, asc, desc } from "drizzle-orm";

import { db } from "@/db";
import { projects, clients, projectMedia, users } from "@/db/schema";

export function getStudioHandle() {
  return process.env.PUBLIC_STUDIO_HANDLE?.trim().toLowerCase() || "kipsmthn";
}

export async function listPublicWork(studioHandle?: string) {
  return db
    .select({
      id: projects.id,
      name: projects.name,
      shortDescription: projects.shortDescription,
      slug: projects.slug,
      category: projects.category,
      year: projects.year,
      location: projects.location,
      featured: projects.featured,
      publishedAt: projects.publishedAt,
      visibility: projects.visibility,
      clientName: clients.name,
      clientCompany: clients.company,
      mediaId: projectMedia.id,
      coverDisplayUrl: projectMedia.displayUrl,
      coverThumbnailUrl: projectMedia.thumbnailUrl,
      coverAltText: projectMedia.altText,
      coverCaption: projectMedia.caption,
    })
    .from(projects)
    .leftJoin(users, eq(projects.creatorId, users.id))
    .leftJoin(clients, eq(projects.clientId, clients.id))
    .leftJoin(projectMedia, and(eq(projects.coverMediaId, projectMedia.id), eq(projectMedia.projectId, projects.id), eq(projectMedia.isHidden, false)))
    .where(
      and(
        eq(projects.visibility, 'public'),
        eq(projects.status, 'published'),
        isNotNull(projects.publishedAt),
        studioHandle ? sql`lower(${users.handle}) = ${studioHandle}` : undefined
      )
    )
    .orderBy(
      asc(sql`CASE WHEN ${projects.featured} THEN 0 ELSE 1 END`),
      desc(projects.publishedAt),
      desc(projects.createdAt)
    );
}
