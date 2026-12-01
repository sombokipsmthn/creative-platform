import { cache } from "react";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { creatorPortfolios, creatorProfiles, projectMedia, projects, users } from "@/db/schema";
import type { PortfolioData } from "@/components/portfolio-renderer";
import { getCuratedGalleryMedia } from "@/lib/portfolio/gallery-curation";

export const getPublishedPortfolio = cache(async (handle: string, mediaLimit?: number): Promise<PortfolioData | null> => {
  const user = await db.query.users.findFirst({ where: eq(users.handle, handle) });
  if (!user) return null;

  const portfolio = await db.query.creatorPortfolios.findFirst({
    where: and(eq(creatorPortfolios.userId, user.id), eq(creatorPortfolios.isPublished, true)),
  });
  if (!portfolio) return null;

  const selected = Array.isArray(portfolio.selectedProjectIds)
    ? portfolio.selectedProjectIds.filter((id): id is string => typeof id === "string")
    : [];
  const [profile, rows, galleryMedia] = await Promise.all([
    db.query.creatorProfiles.findFirst({ where: eq(creatorProfiles.userId, user.id) }),
    selected.length ? db.select().from(projects).where(and(
      eq(projects.creatorId, user.id),
      eq(projects.visibility, "public"),
      eq(projects.status, "published"),
      inArray(projects.id, selected),
    )) : [],
    getCuratedGalleryMedia(user.id),
  ]);
  if (!rows.length && !galleryMedia.length) return null;

  const media = rows.length ? await db.select().from(projectMedia).where(and(
    eq(projectMedia.creatorId, user.id),
    inArray(projectMedia.projectId, rows.map(({ id }) => id)),
    eq(projectMedia.isHidden, false),
  )).orderBy(asc(projectMedia.sortOrder), asc(projectMedia.createdAt)) : [];
  const byProject = new Map<string, typeof media>();
  for (const item of media) {
    const group = byProject.get(item.projectId) ?? [];
    group.push(item);
    byProject.set(item.projectId, group);
  }

  const rowById = new Map(rows.map((row) => [row.id, row]));
  const ordered = selected.flatMap((id) => {
    const row = rowById.get(id);
    if (!row) return [];
    const allMedia = byProject.get(id) ?? [];
    const cover = allMedia.find(({ isCover }) => isCover);
    const limited = mediaLimit === undefined ? allMedia
      : cover ? [cover, ...allMedia.filter((item) => item.id !== cover.id).slice(0, mediaLimit - 1)]
      : allMedia.slice(0, mediaLimit);
    return [{ ...row, media: limited }];
  });

  const galleryProjects = new Map<string, Record<string, unknown> & { media: Array<Record<string, unknown>> }>();
  for (const { gallery, photo } of galleryMedia) {
    const id = `gallery-${gallery.id}`;
    const group = galleryProjects.get(id) ?? {
      id,
      name: gallery.title,
      description: gallery.description,
      shortDescription: gallery.description,
      year: null,
      location: null,
      visibility: "public",
      publishedAt: gallery.publishedAt,
      media: [],
    };
    if (mediaLimit === undefined || group.media.length < mediaLimit) {
      group.media.push({ ...photo, projectId: id, isHidden: false, isCover: false });
    }
    galleryProjects.set(id, group);
  }

  return {
    user,
    profile: profile ?? null,
    portfolio,
    projects: [...ordered, ...galleryProjects.values()] as PortfolioData["projects"],
  };
});
