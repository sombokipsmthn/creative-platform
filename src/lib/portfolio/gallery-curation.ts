import { and, asc, eq, gt, inArray, isNull, isNotNull, or } from "drizzle-orm";

import { db } from "@/db";

import { galleries, galleryCollections, galleryPhotos, projects } from "@/db/schema";



import { isPortfolioPhotoIncluded, type PortfolioMode, type SelectionOverride } from "./gallery-selection";

export { isPortfolioPhotoIncluded, type PortfolioMode, type SelectionOverride } from "./gallery-selection";

export function galleryMediaProxyUrl(objectPath: string | null | undefined) {

  return objectPath ? `/api/public/galleries/media?key=${encodeURIComponent(objectPath)}` : "";

}



export function isClientPhotoVisible(visibility: "all" | "authorized" | "guest" | "none", clientId: string | null) {

  if (visibility === "none") return false;

  if (visibility === "authorized") return Boolean(clientId);

  if (visibility === "guest") return !clientId;

  return true;

}



export function orderSelectedIds<T extends string>(selectedIds: readonly T[], eligibleIds: readonly T[]) {
  const eligible = new Set(eligibleIds);
  return selectedIds.filter((id, index) => eligible.has(id) && selectedIds.indexOf(id) === index);
}

export async function getCuratedGalleryMedia(creatorId: string) {

  const rows = await db

    .select({

      gallery: galleries,

      collection: galleryCollections,

      photo: galleryPhotos,

    })

    .from(galleries)

    .leftJoin(projects, eq(galleries.projectId, projects.id))

    .innerJoin(galleryPhotos, eq(galleryPhotos.galleryId, galleries.id))

    .leftJoin(galleryCollections, eq(galleryPhotos.collectionId, galleryCollections.id))

    .where(and(

      eq(galleries.creatorId, creatorId),

      eq(galleries.status, "published"),

      isNotNull(galleries.publishedAt),

      or(
        and(isNull(galleries.projectId), inArray(galleries.portfolioPublishMode, ["all", "selected"])),
        and(
          eq(projects.creatorId, creatorId),
          eq(projects.visibility, "public"),
          eq(projects.status, "published"),
          isNotNull(projects.publishedAt),
        ),
      ),

      isNull(galleries.accessPin),

      or(isNull(galleries.expiresAt), gt(galleries.expiresAt, new Date())),

      eq(galleryPhotos.isHidden, false),

      or(
        and(eq(galleryCollections.clientVisibility, "all"), eq(galleryCollections.galleryId, galleries.id)),
        isNull(galleryPhotos.collectionId),
      ),

    ))

    .orderBy(asc(galleries.createdAt), asc(galleryPhotos.sortOrder), asc(galleryPhotos.createdAt));



  return rows.filter(({ gallery, collection, photo }) =>

    isPortfolioPhotoIncluded(

      gallery.portfolioPublishMode as PortfolioMode,

      collection?.portfolioSelection as SelectionOverride | undefined,

      photo.portfolioSelection as SelectionOverride,

    ),

  ).map((entry) => ({

    ...entry,

    photo: {

      ...entry.photo,

      originalUrl: galleryMediaProxyUrl(entry.photo.displayPath || entry.photo.storagePath) || entry.photo.displayUrl,

      originalPath: null,

      displayUrl: galleryMediaProxyUrl(entry.photo.displayPath || entry.photo.storagePath) || entry.photo.displayUrl,

      thumbnailUrl: galleryMediaProxyUrl(entry.photo.thumbnailPath || entry.photo.storagePath) || entry.photo.thumbnailUrl,

    },

  }));

}



export async function hasPublishedPortfolioContent(creatorId: string) {

  const media = await getCuratedGalleryMedia(creatorId);

  if (media.length) return true;

  return false;

}

