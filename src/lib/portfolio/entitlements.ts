import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { entitlements, subscriptions, subscriptionPlans, users } from "@/db/schema";
import { getPortfolioAccessState } from "@/lib/portfolio/access";

export const PORTFOLIO_FEATURES = {
  portfolioPro: "portfolio_pro",
  premiumTemplates: "portfolio_premium_templates",
  customDomains: "portfolio_custom_domains",
  removeBranding: "portfolio_remove_branding",
  advancedDesign: "portfolio_advanced_design",
  analytics: "portfolio_analytics",
  advancedVideo: "portfolio_advanced_video",
  privateCollections: "portfolio_private_collections",
  advancedEnquiries: "portfolio_advanced_enquiries",
  aiCuration: "portfolio_ai_curation",
} as const;

export function portfolioFreeGalleryLimit() {
  const configuredLimit = Number.parseInt(process.env.PORTFOLIO_FREE_PUBLISHED_GALLERY_LIMIT || "5", 10);
  return Number.isFinite(configuredLimit) && configuredLimit >= 0 ? configuredLimit : 5;
}

export function portfolioDowngradeGraceDays() {
  const configuredDays = Number.parseInt(process.env.PORTFOLIO_DOWNGRADE_GRACE_DAYS || "30", 10);
  return Number.isFinite(configuredDays) && configuredDays >= 0 ? configuredDays : 30;
}

async function getGrantedPortfolioFeatures(userId: string) {
  try {
    const [user] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const isAuthorizedDeveloper = Boolean(adminEmail && user?.email.toLowerCase() === adminEmail);
    const developmentAccess = getPortfolioAccessState({ commercialAccess: false, authorizedDeveloper: isAuthorizedDeveloper });
    if (developmentAccess.authorizedDevelopmentAccess) {
      return new Set<string>(Object.values(PORTFOLIO_FEATURES));
    }
    if (isAuthorizedDeveloper) {
      return new Set<string>(Object.values(PORTFOLIO_FEATURES));
    }

    const [explicit, plans] = await Promise.all([
      db.select({ featureKey: entitlements.featureKey, enabled: entitlements.enabled, expiresAt: entitlements.expiresAt })
        .from(entitlements)
        .where(eq(entitlements.userId, userId)),
      db.select({ features: subscriptionPlans.features, status: subscriptions.status, expiresAt: subscriptions.currentPeriodEnd })
        .from(subscriptions)
        .innerJoin(subscriptionPlans, eq(subscriptions.planId, subscriptionPlans.id))
        .where(eq(subscriptions.userId, userId)),
    ]);

    const now = new Date();
    const granted = new Set(explicit
      .filter((row) => row.enabled && (!row.expiresAt || row.expiresAt > now))
      .map((row) => row.featureKey));
    for (const plan of plans) {
      if ((plan.status === "active" || plan.status === "trialing") &&
          (!plan.expiresAt || plan.expiresAt > now) && Array.isArray(plan.features)) {
        for (const feature of plan.features) if (typeof feature === "string") granted.add(feature);
      }
    }
    if (granted.has(PORTFOLIO_FEATURES.portfolioPro)) {
      for (const feature of Object.values(PORTFOLIO_FEATURES)) granted.add(feature);
    }
    return granted;
  } catch (error) {
    console.error("[portfolio-entitlements] feature check failed:", error);
    return new Set<string>();
  }
}

export async function hasPortfolioPremiumAccess(userId: string) {
  return (await getGrantedPortfolioFeatures(userId)).has(PORTFOLIO_FEATURES.portfolioPro);
}

export async function hasPortfolioFeatureAccess(userId: string, featureKey: string) {
  return (await getGrantedPortfolioFeatures(userId)).has(featureKey);
}

export async function getPortfolioFeatureAccess(userId: string) {
  const features = await getGrantedPortfolioFeatures(userId);
  const isPremium = features.has(PORTFOLIO_FEATURES.portfolioPro);
  const [user] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const authorizedDeveloper = Boolean(adminEmail && user?.email.toLowerCase() === adminEmail);
  const access = getPortfolioAccessState({ commercialAccess: isPremium, authorizedDeveloper });
  return {
    ...access,
    isPremium,
    publishedGalleryLimit: isPremium ? null : portfolioFreeGalleryLimit(),
    features: Object.fromEntries(
      Object.entries(PORTFOLIO_FEATURES).map(([key, feature]) => [key, features.has(feature)]),
    ) as Record<keyof typeof PORTFOLIO_FEATURES, boolean>,
  };
}

/** Count distinct galleries currently contributing eligible public portfolio media. */
export async function countPublishedPortfolioGalleries(executor: { execute: (query: ReturnType<typeof sql>) => Promise<{ rows: Record<string, unknown>[] }> }, creatorId: string) {
  const result = await executor.execute(sql`
    SELECT COUNT(DISTINCT g.id)::int AS count
    FROM galleries g
    INNER JOIN creator_portfolios cp ON cp.user_id = g.creator_id AND cp.is_published = true
    LEFT JOIN projects p ON p.id = g.project_id
    INNER JOIN gallery_photos photo ON photo.gallery_id = g.id
    LEFT JOIN gallery_collections collection ON collection.id = photo.collection_id
    WHERE g.creator_id = ${creatorId}
      AND g.status = 'published'
      AND g.published_at IS NOT NULL
      AND g.access_pin IS NULL
      AND (g.expires_at IS NULL OR g.expires_at > now())
      AND (
        (g.project_id IS NULL AND g.portfolio_publish_mode IN ('all', 'selected'))
        OR (p.creator_id = ${creatorId} AND p.visibility = 'public' AND p.status = 'published' AND p.published_at IS NOT NULL)
      )
      AND g.portfolio_publish_mode <> 'off'
      AND photo.is_hidden = false
      AND (photo.collection_id IS NULL OR (collection.gallery_id = g.id AND collection.client_visibility = 'all'))
      AND (
        COALESCE(photo.portfolio_selection, 'inherit') = 'include'
        OR (COALESCE(photo.portfolio_selection, 'inherit') <> 'exclude' AND COALESCE(collection.portfolio_selection, 'inherit') = 'include')
        OR (COALESCE(photo.portfolio_selection, 'inherit') = 'inherit' AND COALESCE(collection.portfolio_selection, 'inherit') = 'inherit' AND g.portfolio_publish_mode = 'all')
      )
  `);
  return Number(result.rows[0]?.count ?? 0);
}

export class PortfolioGalleryLimitError extends Error {
  readonly status = 403;
  constructor(readonly limit: number, readonly published: number) {
    super(`You have reached the free limit of ${limit} published portfolio galleries. Unpublish an existing gallery to publish another, or explore Portfolio Pro (coming soon).`);
    this.name = "PortfolioGalleryLimitError";
  }
}

/** Serialize visibility mutations per creator and roll back newly over-limit exposure. */
export async function withPortfolioGalleryAllowance<T>(creatorId: string, operation: (transaction: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>) {
  const access = await getPortfolioFeatureAccess(creatorId);
  return db.transaction(async (transaction) => {
    await transaction.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${creatorId}, 0))`);
    const before = await countPublishedPortfolioGalleries(transaction, creatorId);
    const result = await operation(transaction);
    const after = await countPublishedPortfolioGalleries(transaction, creatorId);
    if (access.publishedGalleryLimit !== null && after > access.publishedGalleryLimit && after > before) {
      throw new PortfolioGalleryLimitError(access.publishedGalleryLimit, before);
    }
    return result;
  });
}

export async function getPortfolioUsage(userId: string) {
  const [published, access] = await Promise.all([
    countPublishedPortfolioGalleries(db, userId),
    getPortfolioFeatureAccess(userId),
  ]);
  return { published, ...access };
}

