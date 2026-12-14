import { db } from "@/db";
import {
  creatorPortfolios,
  galleries,
  galleryPhotos,
  galleryAccessSessions,
  galleryDownloads,
  galleryPhotoActions,
  galleryComments,
  clients,
  projects,
  quotes,
  invoices,
  payments
} from "@/db/schema";
import { eq, and, gte, lt, sql, count, sum, desc, inArray } from "drizzle-orm";
import { publishAnalyticsSummary } from "@/lib/activity/service";

interface PortfolioStats {
  totalViews: number;
  uniqueVisitors: number;
  totalEnquiries: number;
  topProjects: Array<{ id: string; name: string; views: number }>;
  topGalleries: Array<{ id: string; title: string; views: number }>;
}

interface GalleryEngagementStats {
  galleryId: string;
  galleryTitle: string;
  views: number;
  downloads: number;
  favorites: number;
  selections: number;
  comments: number;
  uniqueClients: number;
}

interface ClientActivityStats {
  clientId: string;
  clientName: string;
  galleriesViewed: number;
  photosDownloaded: number;
  favouritesCount: number;
  selectionsCount: number;
  commentsCount: number;
  lastActivity: Date | null;
}

async function getPortfolioStats(creatorId: string, periodStart: Date, periodEnd: Date): Promise<PortfolioStats> {
  // Get portfolio
  const portfolio = await db.query.creatorPortfolios.findFirst({
    where: eq(creatorPortfolios.userId, creatorId),
    columns: { id: true }
  });

  if (!portfolio) {
    return { totalViews: 0, uniqueVisitors: 0, totalEnquiries: 0, topProjects: [], topGalleries: [] };
  }

  // For now, return mock stats since we don't have portfolio view tracking yet
  // In a real implementation, this would query portfolio analytics tables
  return {
    totalViews: 0,
    uniqueVisitors: 0,
    totalEnquiries: 0,
    topProjects: [],
    topGalleries: []
  };
}

async function getGalleryEngagementStats(creatorId: string, periodStart: Date, periodEnd: Date): Promise<GalleryEngagementStats[]> {
  // Get all galleries for this creator
  const creatorGalleries = await db.select({ id: galleries.id, title: galleries.title })
    .from(galleries)
    .where(eq(galleries.creatorId, creatorId));

  const galleryIds = creatorGalleries.map(g => g.id);
  if (galleryIds.length === 0) return [];

  // Get access sessions (views) in period
  const viewsResult = await db.select({
    galleryId: galleryAccessSessions.galleryId,
    views: count(),
    uniqueClients: sql<number>`count(distinct ${galleryAccessSessions.clientId})`.as("unique_clients")
  })
  .from(galleryAccessSessions)
  .where(and(
    inArray(galleryAccessSessions.galleryId, galleryIds),
    gte(galleryAccessSessions.createdAt, periodStart),
    lt(galleryAccessSessions.createdAt, periodEnd)
  ))
  .groupBy(galleryAccessSessions.galleryId);

  // Get downloads in period
  const downloadsResult = await db.select({
    galleryId: galleryDownloads.galleryId,
    downloads: count(),
    totalBytes: sum(galleryDownloads.bytes)
  })
  .from(galleryDownloads)
  .where(and(
    inArray(galleryDownloads.galleryId, galleryIds),
    gte(galleryDownloads.createdAt, periodStart),
    lt(galleryDownloads.createdAt, periodEnd)
  ))
  .groupBy(galleryDownloads.galleryId);

  // Get favorites in period
  const favoritesResult = await db.select({
    galleryId: galleryPhotoActions.galleryId,
    favorites: count()
  })
  .from(galleryPhotoActions)
  .where(and(
    inArray(galleryPhotoActions.galleryId, galleryIds),
    eq(galleryPhotoActions.isFavorite, true),
    gte(galleryPhotoActions.updatedAt, periodStart),
    lt(galleryPhotoActions.updatedAt, periodEnd)
  ))
  .groupBy(galleryPhotoActions.galleryId);

  // Get selections in period
  const selectionsResult = await db.select({
    galleryId: galleryPhotoActions.galleryId,
    selections: count()
  })
  .from(galleryPhotoActions)
  .where(and(
    inArray(galleryPhotoActions.galleryId, galleryIds),
    eq(galleryPhotoActions.isSelected, true),
    gte(galleryPhotoActions.updatedAt, periodStart),
    lt(galleryPhotoActions.updatedAt, periodEnd)
  ))
  .groupBy(galleryPhotoActions.galleryId);

  // Get comments in period
  const commentsResult = await db.select({
    galleryId: galleryComments.galleryId,
    comments: count()
  })
  .from(galleryComments)
  .where(and(
    inArray(galleryComments.galleryId, galleryIds),
    gte(galleryComments.createdAt, periodStart),
    lt(galleryComments.createdAt, periodEnd)
  ))
  .groupBy(galleryComments.galleryId);

  // Build lookup maps
  const viewsMap = new Map(viewsResult.map(v => [v.galleryId, v]));
  const downloadsMap = new Map(downloadsResult.map(d => [d.galleryId, d]));
  const favoritesMap = new Map(favoritesResult.map(f => [f.galleryId, f]));
  const selectionsMap = new Map(selectionsResult.map(s => [s.galleryId, s]));
  const commentsMap = new Map(commentsResult.map(c => [c.galleryId, c]));

  return creatorGalleries.map(gallery => {
    const views = viewsMap.get(gallery.id);
    const downloads = downloadsMap.get(gallery.id);
    const favorites = favoritesMap.get(gallery.id);
    const selections = selectionsMap.get(gallery.id);
    const comments = commentsMap.get(gallery.id);

    return {
      galleryId: gallery.id,
      galleryTitle: gallery.title,
      views: Number(views?.views ?? 0),
      downloads: Number(downloads?.downloads ?? 0),
      favorites: Number(favorites?.favorites ?? 0),
      selections: Number(selections?.selections ?? 0),
      comments: Number(comments?.comments ?? 0),
      uniqueClients: Number(views?.uniqueClients ?? 0),
    };
  }).filter(g => g.views > 0 || g.downloads > 0 || g.favorites > 0 || g.selections > 0 || g.comments > 0);
}

async function getClientActivityStats(creatorId: string, periodStart: Date, periodEnd: Date): Promise<ClientActivityStats[]> {
  // Get clients who had activity in period
  const creatorGalleries = await db.select({ id: galleries.id })
    .from(galleries)
    .where(eq(galleries.creatorId, creatorId));

  const galleryIds = creatorGalleries.map(g => g.id);
  if (galleryIds.length === 0) return [];

  // Get access sessions with client info
  const accessResult = await db.select({
    clientId: galleryAccessSessions.clientId,
    galleryId: galleryAccessSessions.galleryId,
    createdAt: galleryAccessSessions.createdAt,
  })
  .from(galleryAccessSessions)
  .where(and(
    inArray(galleryAccessSessions.galleryId, galleryIds),
    gte(galleryAccessSessions.createdAt, periodStart),
    lt(galleryAccessSessions.createdAt, periodEnd),
    sql`${galleryAccessSessions.clientId} IS NOT NULL`
  ));

  // Get downloads with client info
  const downloadsResult = await db.select({
    clientId: galleryAccessSessions.clientId, // Need to join through session
    galleryId: galleryDownloads.galleryId,
  })
  .from(galleryDownloads)
  .innerJoin(galleryAccessSessions, eq(galleryDownloads.sessionId, galleryAccessSessions.id))
  .where(and(
    inArray(galleryDownloads.galleryId, galleryIds),
    gte(galleryDownloads.createdAt, periodStart),
    lt(galleryDownloads.createdAt, periodEnd),
    sql`${galleryAccessSessions.clientId} IS NOT NULL`
  ));

  // Get favorites with client info
  const favoritesResult = await db.select({
    clientId: galleryAccessSessions.clientId,
    galleryId: galleryPhotoActions.galleryId,
  })
  .from(galleryPhotoActions)
  .innerJoin(galleryAccessSessions, eq(galleryPhotoActions.sessionId, galleryAccessSessions.id))
  .where(and(
    inArray(galleryPhotoActions.galleryId, galleryIds),
    eq(galleryPhotoActions.isFavorite, true),
    gte(galleryPhotoActions.updatedAt, periodStart),
    lt(galleryPhotoActions.updatedAt, periodEnd),
    sql`${galleryAccessSessions.clientId} IS NOT NULL`
  ));

  // Get selections with client info
  const selectionsResult = await db.select({
    clientId: galleryAccessSessions.clientId,
    galleryId: galleryPhotoActions.galleryId,
  })
  .from(galleryPhotoActions)
  .innerJoin(galleryAccessSessions, eq(galleryPhotoActions.sessionId, galleryAccessSessions.id))
  .where(and(
    inArray(galleryPhotoActions.galleryId, galleryIds),
    eq(galleryPhotoActions.isSelected, true),
    gte(galleryPhotoActions.updatedAt, periodStart),
    lt(galleryPhotoActions.updatedAt, periodEnd),
    sql`${galleryAccessSessions.clientId} IS NOT NULL`
  ));

  // Get comments with client info
  const commentsResult = await db.select({
    clientId: galleryComments.sessionId, // Not directly available, need different approach
  })
  .from(galleryComments)
  .where(and(
    inArray(galleryComments.galleryId, galleryIds),
    gte(galleryComments.createdAt, periodStart),
    lt(galleryComments.createdAt, periodEnd)
  ));

  // Group by client
  const clientMap = new Map<string, ClientActivityStats>();

  for (const access of accessResult) {
    if (!access.clientId) continue;
    const clientId = String(access.clientId);
    let stats = clientMap.get(clientId);
    if (!stats) {
      const client = await db.query.clients.findFirst({
        where: eq(clients.id, clientId),
        columns: { name: true }
      });
      stats = {
        clientId,
        clientName: client?.name || "Unknown Client",
        galleriesViewed: 0,
        photosDownloaded: 0,
        favouritesCount: 0,
        selectionsCount: 0,
        commentsCount: 0,
        lastActivity: null,
      };
      clientMap.set(clientId, stats);
    }
    stats.galleriesViewed += 1;
    if (!stats.lastActivity || access.createdAt > stats.lastActivity) {
      stats.lastActivity = access.createdAt;
    }
  }

  for (const download of downloadsResult) {
    if (!download.clientId) continue;
    const clientId = String(download.clientId);
    const stats = clientMap.get(clientId);
    if (stats) stats.photosDownloaded += 1;
  }

  for (const fav of favoritesResult) {
    if (!fav.clientId) continue;
    const clientId = String(fav.clientId);
    const stats = clientMap.get(clientId);
    if (stats) stats.favouritesCount += 1;
  }

  for (const sel of selectionsResult) {
    if (!sel.clientId) continue;
    const clientId = String(sel.clientId);
    const stats = clientMap.get(clientId);
    if (stats) stats.selectionsCount += 1;
  }

  return Array.from(clientMap.values())
    .sort((a, b) => (b.lastActivity?.getTime() ?? 0) - (a.lastActivity?.getTime() ?? 0))
    .slice(0, 10); // Top 10 most active clients
}

function formatWeekKey(date: Date): string {
  const year = date.getFullYear();
  const week = Math.ceil((date.getDate() + date.getDay()) / 7);
  return `${year}-W${week.toString().padStart(2, '0')}`;
}

function formatMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export async function runWeeklyAnalyticsAggregation(creatorId: string) {
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay()); // Start of week (Sunday)
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 7);

  const weekKey = formatWeekKey(now);

  // Get gallery engagement
  const galleryStats = await getGalleryEngagementStats(creatorId, weekStart, weekEnd);

  // Publish gallery engagement summaries for galleries with significant activity
  for (const gallery of galleryStats) {
    if (gallery.views > 10 || gallery.downloads > 5 || gallery.favorites > 3 || gallery.selections > 3) {
      await publishAnalyticsSummary({
        creatorId,
        module: "analytics",
        eventType: "gallery_engagement",
        entityType: "gallery",
        entityId: gallery.galleryId,
        title: `${gallery.galleryTitle} engagement summary`,
        description: `${gallery.views} views, ${gallery.downloads} downloads, ${gallery.favorites} favorites, ${gallery.selections} selections this week`,
        href: `/admin/galleries/${gallery.galleryId}?tab=analytics`,
        metadata: {
          period: weekKey,
          views: gallery.views,
          downloads: gallery.downloads,
          favorites: gallery.favorites,
          selections: gallery.selections,
          comments: gallery.comments,
          uniqueClients: gallery.uniqueClients,
        },
        groupingKey: `analytics:gallery_engagement:${gallery.galleryId}:${weekKey}`,
      });
    }
  }

  // Get client activity
  const clientStats = await getClientActivityStats(creatorId, weekStart, weekEnd);

  // Publish client activity summary if there's meaningful activity
  const activeClients = clientStats.filter(c =>
    c.galleriesViewed > 0 || c.photosDownloaded > 0 || c.favouritesCount > 0 || c.selectionsCount > 0
  ).length;

  if (activeClients > 0) {
    const totalViews = clientStats.reduce((sum, c) => sum + c.galleriesViewed, 0);
    const totalDownloads = clientStats.reduce((sum, c) => sum + c.photosDownloaded, 0);
    const totalFavorites = clientStats.reduce((sum, c) => sum + c.favouritesCount, 0);
    const totalSelections = clientStats.reduce((sum, c) => sum + c.selectionsCount, 0);

    await publishAnalyticsSummary({
      creatorId,
      module: "analytics",
      eventType: "client_activity_summary",
      entityType: "client",
      entityId: "weekly",
      title: "Weekly client activity summary",
      description: `${activeClients} active clients · ${totalViews} gallery views · ${totalDownloads} downloads · ${totalFavorites} favorites · ${totalSelections} selections`,
      href: `/admin/clients?tab=activity`,
      metadata: {
        period: weekKey,
        activeClients,
        totalViews,
        totalDownloads,
        totalFavorites,
        totalSelections,
        topClients: clientStats.slice(0, 5),
      },
      groupingKey: `analytics:client_activity_summary:${creatorId}:${weekKey}`,
    });
  }

  // Get portfolio stats
  const portfolioStats = await getPortfolioStats(creatorId, weekStart, weekEnd);

  if (portfolioStats.totalViews > 0) {
    await publishAnalyticsSummary({
      creatorId,
      module: "analytics",
      eventType: "portfolio_weekly",
      entityType: "portfolio",
      entityId: "weekly",
      title: "Weekly portfolio summary",
      description: `${portfolioStats.totalViews} portfolio views · ${portfolioStats.uniqueVisitors} unique visitors · ${portfolioStats.totalEnquiries} enquiries`,
      href: `/admin/portfolio?tab=analytics`,
      metadata: {
        period: weekKey,
        totalViews: portfolioStats.totalViews,
        uniqueVisitors: portfolioStats.uniqueVisitors,
        totalEnquiries: portfolioStats.totalEnquiries,
        topProjects: portfolioStats.topProjects,
        topGalleries: portfolioStats.topGalleries,
      },
      groupingKey: `analytics:portfolio_weekly:${creatorId}:${weekKey}`,
    });
  }
}

export async function runMonthlyAnalyticsAggregation(creatorId: string) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const monthKey = formatMonthKey(now);

  // Similar to weekly but for monthly period
  const galleryStats = await getGalleryEngagementStats(creatorId, monthStart, monthEnd);

  for (const gallery of galleryStats) {
    if (gallery.views > 50 || gallery.downloads > 20 || gallery.favorites > 10 || gallery.selections > 10) {
      await publishAnalyticsSummary({
        creatorId,
        module: "analytics",
        eventType: "gallery_engagement",
        entityType: "gallery",
        entityId: gallery.galleryId,
        title: `${gallery.galleryTitle} monthly engagement`,
        description: `${gallery.views} views, ${gallery.downloads} downloads, ${gallery.favorites} favorites, ${gallery.selections} selections this month`,
        href: `/admin/galleries/${gallery.galleryId}?tab=analytics`,
        metadata: {
          period: monthKey,
          views: gallery.views,
          downloads: gallery.downloads,
          favorites: gallery.favorites,
          selections: gallery.selections,
          comments: gallery.comments,
          uniqueClients: gallery.uniqueClients,
        },
        groupingKey: `analytics:gallery_engagement:${gallery.galleryId}:${monthKey}`,
      });
    }
  }

  const portfolioStats = await getPortfolioStats(creatorId, monthStart, monthEnd);

  if (portfolioStats.totalViews > 0) {
    await publishAnalyticsSummary({
      creatorId,
      module: "analytics",
      eventType: "portfolio_monthly",
      entityType: "portfolio",
      entityId: "monthly",
      title: "Monthly portfolio summary",
      description: `${portfolioStats.totalViews} portfolio views · ${portfolioStats.uniqueVisitors} unique visitors · ${portfolioStats.totalEnquiries} enquiries`,
      href: `/admin/portfolio?tab=analytics`,
      metadata: {
        period: monthKey,
        totalViews: portfolioStats.totalViews,
        uniqueVisitors: portfolioStats.uniqueVisitors,
        totalEnquiries: portfolioStats.totalEnquiries,
        topProjects: portfolioStats.topProjects,
        topGalleries: portfolioStats.topGalleries,
      },
      groupingKey: `analytics:portfolio_monthly:${creatorId}:${monthKey}`,
    });
  }
}

export async function runAllAnalyticsAggregation() {
  // Get all creators
  const creators = await db.select({ id: creatorPortfolios.userId })
    .from(creatorPortfolios)
    .where(eq(creatorPortfolios.isPublished, true));

  for (const creator of creators) {
    try {
      await runWeeklyAnalyticsAggregation(creator.id);
      await runMonthlyAnalyticsAggregation(creator.id);
    } catch (error) {
      console.error(`Analytics aggregation failed for creator ${creator.id}:`, error);
    }
  }
}