import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { creatorPortfolios, creatorProfiles, projectMedia, projects, users } from "@/db/schema";
import type { PortfolioData } from "@/components/portfolio-renderer";
import { getCuratedGalleryMedia, orderSelectedIds } from "@/lib/portfolio/gallery-curation";
export async function getPublishedPortfolio(handle: string): Promise<PortfolioData | null> {
  const user = await db.query.users.findFirst({ where: eq(users.handle, handle) });
  if (!user) return null;

  const portfolio = await db.query.creatorPortfolios.findFirst({
    where: and(eq(creatorPortfolios.userId, user.id), eq(creatorPortfolios.isPublished, true)),
  });
  if (!portfolio || !portfolio.isPublished) return null;

  const profile = await db.query.creatorProfiles.findFirst({ where: eq(creatorProfiles.userId, user.id) });
  const requestedIds = Array.isArray(portfolio.selectedProjectIds)
    ? portfolio.selectedProjectIds.filter((id): id is string => typeof id === "string")
    : [];
  const rows = requestedIds.length
    ? await db.select().from(projects).where(and(
        eq(projects.creatorId, user.id),
        eq(projects.visibility, "public"),
        eq(projects.status, "published"),
        inArray(projects.id, requestedIds),
      ))
    : [];
  const publiclyEligibleRows = rows.filter((row) =>
    row.creatorId === user.id && row.visibility === "public" && row.status === "published" && row.publishedAt !== null,
  );
  const orderedIds = orderSelectedIds(requestedIds, publiclyEligibleRows.map((row) => row.id));
  const mediaRows = publiclyEligibleRows.length
    ? await db.select().from(projectMedia).where(and(
        eq(projectMedia.creatorId, user.id),
        inArray(projectMedia.projectId, publiclyEligibleRows.map((row) => row.id)),
        eq(projectMedia.isHidden, false),
      )).orderBy(asc(projectMedia.sortOrder), asc(projectMedia.createdAt))
    : [];
  const publiclyOwnedMedia = mediaRows.filter((item) => item.creatorId === user.id && !item.isHidden);
  const byProject = new Map<string, typeof publiclyOwnedMedia>();
  publiclyOwnedMedia.forEach((item) => byProject.set(item.projectId, [...(byProject.get(item.projectId) ?? []), item]));
  const orderedProjects = orderedIds
    .map((id) => publiclyEligibleRows.find((row) => row.id === id))
    .filter((row): row is typeof rows[number] => Boolean(row))
    .map((row) => ({ ...row, media: byProject.get(row.id) ?? [] }));

  const galleryMedia = await getCuratedGalleryMedia(user.id);
  const galleryProjects = galleryMedia.reduce((items, entry) => {
    const key = `gallery-${entry.gallery.id}`;
    const current = items.find((item) => item.id === key);
    const mediaItem = { ...entry.photo, projectId: key, isHidden: false, isCover: entry.gallery.coverPhotoId === entry.photo.id };
    if (current) current.media.push(mediaItem);
    else items.push({
      id: key,
      name: entry.gallery.title,
      description: entry.gallery.description,
      shortDescription: entry.gallery.description,
      year: null,
      location: null,
      visibility: "public",
      publishedAt: new Date(),
      media: [mediaItem],
    });
    return items;
  }, [] as Array<Record<string, unknown> & { id: string; name: string; media: Array<Record<string, unknown>> }>);

  if (!orderedProjects.length && !galleryProjects.length) return null;
  return { user, profile: profile ?? null, portfolio, projects: [...orderedProjects, ...galleryProjects] as PortfolioData["projects"] };
}
