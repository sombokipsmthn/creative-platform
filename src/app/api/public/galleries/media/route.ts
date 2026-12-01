import { and, eq, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { galleries, galleryCollections, galleryPhotos, projects } from "@/db/schema";
import { canAccessGalleryMedia, isValidGalleryMediaKey } from "@/lib/gallery/media-access";
import { getCurrentUserFromRequest } from "@/lib/auth/get-current-user";
import { getGallerySession } from "@/lib/gallery/session";
import { getGalleryStorage } from "@/lib/gallery/storage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const key = new URL(request.url).searchParams.get("key") || "";
    if (!isValidGalleryMediaKey(key)) return NextResponse.json({ error: "Invalid media key." }, { status: 400 });

    const rows = await db.select({
      galleryId: galleryPhotos.galleryId,
      originalPath: galleryPhotos.originalPath,
      isHidden: galleryPhotos.isHidden,
      clientVisibility: galleryCollections.clientVisibility,
      photoSelection: galleryPhotos.portfolioSelection,
      collectionSelection: galleryCollections.portfolioSelection,
      portfolioMode: galleries.portfolioPublishMode,
      galleryStatus: galleries.status,
      galleryPublishedAt: galleries.publishedAt,
      accessPin: galleries.accessPin,
      expiresAt: galleries.expiresAt,
      creatorId: galleries.creatorId,
      projectCreatorId: projects.creatorId,
      projectVisibility: projects.visibility,
      projectPublishedAt: projects.publishedAt,
    })
      .from(galleryPhotos)
      .innerJoin(galleries, eq(galleryPhotos.galleryId, galleries.id))
      .leftJoin(galleryCollections, eq(galleryPhotos.collectionId, galleryCollections.id))
      .leftJoin(projects, eq(galleries.projectId, projects.id))
      .where(and(
        or(
          eq(galleryPhotos.storagePath, key),
          eq(galleryPhotos.originalPath, key),
          eq(galleryPhotos.displayPath, key),
          eq(galleryPhotos.thumbnailPath, key),
          eq(galleryPhotos.watermarkPath, key),
        ),
        sql`(${galleryCollections.id} IS NULL OR ${galleryCollections.galleryId} = ${galleryPhotos.galleryId})`,
      ))
      .limit(1);
    const media = rows[0];
    if (!media) return NextResponse.json({ error: "Media not found." }, { status: 404 });

    const user = await getCurrentUserFromRequest(request);
    const owned = Boolean(user && media.creatorId === user.id);
    const now = new Date();
    const expired = Boolean(media.expiresAt && media.expiresAt <= now);
    const session = !owned && !expired ? await getGallerySession(media.galleryId, false) : null;
    const publicPortfolio = !owned && !session && canAccessGalleryMedia({
      owner: false,
      hasSession: false,
      clientVisibility: (media.clientVisibility || "all") as "all" | "authorized" | "guest" | "none",
      isHidden: media.isHidden,
      expired,
      galleryStatus: media.galleryStatus,
      galleryPublishedAt: media.galleryPublishedAt,
      accessPin: media.accessPin,
      projectPublic: media.projectCreatorId === media.creatorId && media.projectVisibility === "public",
      projectPublishedAt: media.projectPublishedAt,
      portfolioMode: media.portfolioMode as "none" | "all" | "selected",
      collectionSelection: media.collectionSelection as "inherit" | "include" | "exclude" | null,
      photoSelection: media.photoSelection as "inherit" | "include" | "exclude" | null,
    });
    const authorizedSession = !owned && Boolean(session && canAccessGalleryMedia({
      owner: false,
      hasSession: true,
      sessionClientId: session?.clientId,
      clientVisibility: (media.clientVisibility || "all") as "all" | "authorized" | "guest" | "none",
      isHidden: media.isHidden,
      expired,
      galleryStatus: media.galleryStatus,
      galleryPublishedAt: media.galleryPublishedAt,
      accessPin: media.accessPin,
      projectPublic: false,
      projectPublishedAt: null,
      portfolioMode: "none",
      collectionSelection: null,
      photoSelection: null,
    }));
    if (media.originalPath === key && !owned) return NextResponse.json({ error: "Not available." }, { status: 403 });
    if (!owned && !authorizedSession && !publicPortfolio) return NextResponse.json({ error: expired ? "Gallery expired." : "Unauthorized." }, { status: expired ? 410 : 401 });

    const object = await getGalleryStorage().openObject(key, request.headers.get("Range"));
    if (!object) return NextResponse.json({ error: "Media not found." }, { status: 404 });

    const sharedMaxAge = media.expiresAt
      ? Math.max(0, Math.min(60, Math.floor((media.expiresAt.getTime() - now.getTime()) / 1000)))
      : 60;
    const headers = new Headers({
      "Content-Type": object.headers.get("Content-Type") || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": publicPortfolio && object.status === 200
        ? `public, max-age=0, s-maxage=${sharedMaxAge}, must-revalidate`
        : "private, no-store",
    });
    for (const name of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
      const value = object.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new NextResponse(object.body, { status: object.status, headers });
  } catch (error) {
    console.error("GET /api/public/galleries/media", error);
    return NextResponse.json({ error: "Unable to load media." }, { status: 500 });
  }
}
