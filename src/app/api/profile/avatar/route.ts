import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { creatorPortfolios, creatorProfiles } from "@/db/schema";
import { ApiError } from "@/lib/api/route-boundaries";
import { creatorAvatarUrl, isCreatorAvatarKey, profileMediaError } from "@/lib/auth/creator-profile-media";
import { getCurrentUserFromRequest } from "@/lib/auth/get-current-user";
import { getGalleryStorage } from "@/lib/gallery/storage";

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key") || "";
  if (!isCreatorAvatarKey(key)) return NextResponse.json({ error: "Avatar not found." }, { status: 404 });
  const userId = key.split("/")[2];
  try {
    const [avatar] = await db.select({ published: creatorPortfolios.isPublished })
      .from(creatorProfiles)
      .leftJoin(creatorPortfolios, eq(creatorPortfolios.userId, creatorProfiles.userId))
      .where(and(eq(creatorProfiles.userId, userId), eq(creatorProfiles.avatarUrl, creatorAvatarUrl(key))))
      .limit(1);
    if (!avatar || (!avatar.published && (await getCurrentUserFromRequest(request))?.id !== userId)) {
      return NextResponse.json({ error: "Avatar not found." }, { status: 404 });
    }
    const object = await getGalleryStorage().getObject(key);
    if (!object) return NextResponse.json({ error: "Avatar not found." }, { status: 404 });
    return new NextResponse(new Uint8Array(object.body), { headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": avatar.published ? "public, max-age=300" : "private, no-store",
    } });
  } catch (error) {
    const failure = profileMediaError(error);
    if (failure instanceof ApiError) return NextResponse.json({ error: failure.message }, { status: failure.statusCode });
    console.error("GET /api/profile/avatar failed");
    return NextResponse.json({ error: "Unable to load avatar." }, { status: 500 });
  }
}
