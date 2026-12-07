import { eq } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { creatorProfiles, users } from "@/db/schema";
import { ApiError } from "@/lib/api/route-boundaries";
import { R2BudgetError } from "@/lib/gallery/r2-budget";
import { getGalleryStorage, isR2WriteEnabled } from "@/lib/gallery/storage";

const AVATAR_ROUTE = "/api/profile/avatar?key=";
const IMAGE_DATA = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
type CreatorProfileUpdate = Partial<Pick<typeof creatorProfiles.$inferInsert, "avatarUrl" | "bio" | "website" | "location">>;

export function creatorAvatarUrl(key: string) {
  return AVATAR_ROUTE + encodeURIComponent(key);
}

export function isCreatorAvatarKey(key: string) {
  return /^r2\/avatars\/[^/]+\/[a-f0-9-]{36}\/avatar\.webp$/.test(key);
}

export function profileMediaError(error: unknown) {
  return error instanceof R2BudgetError ? new ApiError(error.message, 429) : error;
}

async function storeAvatar(userId: string, value: string | null | undefined, allowExternal: boolean) {
  if (!value || value.startsWith(AVATAR_ROUTE)) return value;
  if (value.length > 900_000) throw new ApiError("Profile image is too large. Please choose a smaller image.", 413);
  const inline = IMAGE_DATA.exec(value);
  if (!inline) {
    if (allowExternal && !/^data:/i.test(value)) return value;
    throw new ApiError("Profile image must be a valid JPEG, PNG, or WebP image.", 400);
  }
  if (!isR2WriteEnabled()) return value;

  let image: Buffer;
  try {
    image = await sharp(Buffer.from(inline[2], "base64"), { limitInputPixels: 16_000_000 })
      .rotate().resize(768, 768, { fit: "inside", withoutEnlargement: true }).webp().toBuffer();
  } catch {
    throw new ApiError("Profile image could not be decoded.", 400);
  }
  try {
    const object = await getGalleryStorage().putObject({ path: `avatars/${userId}/avatar.webp`, body: image, contentType: "image/webp" });
    return creatorAvatarUrl(object.path);
  } catch (error) {
    throw profileMediaError(error);
  }
}

export async function saveCreatorProfile(userId: string, updates: CreatorProfileUpdate, allowExternalAvatar = false) {
  const submittedAvatar = updates.avatarUrl;
  const avatarUrl = await storeAvatar(userId, submittedAvatar, allowExternalAvatar);
  const { profile, oldAvatar } = await db.transaction(async (tx) => {
    // Serialize changes for this creator, including the first profile save.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    const previous = submittedAvatar === undefined ? null
      : await tx.query.creatorProfiles.findFirst({ columns: { avatarUrl: true }, where: eq(creatorProfiles.userId, userId) });
    if (submittedAvatar?.startsWith(AVATAR_ROUTE) && submittedAvatar !== previous?.avatarUrl) {
      throw new ApiError("Choose a new profile image or keep your current image.", 400);
    }
    const values = { ...updates, avatarUrl, updatedAt: new Date() };
    const [saved] = await tx.insert(creatorProfiles).values({ userId, ...values }).onConflictDoUpdate({
      target: creatorProfiles.userId,
      set: values,
    }).returning();
    return { profile: saved, oldAvatar: previous?.avatarUrl };
  });
  if (oldAvatar && oldAvatar !== profile.avatarUrl && oldAvatar.startsWith(AVATAR_ROUTE)) {
    const key = new URL(oldAvatar, "http://localhost").searchParams.get("key") || "";
    if (isCreatorAvatarKey(key) && key.startsWith(`r2/avatars/${userId}/`)) {
      try {
        await getGalleryStorage().deleteObject(key);
      } catch {
        console.warn("Unable to remove replaced profile image.");
      }
    }
  }
  return profile;
}
