import { withCreatorApi } from "@/lib/api/route-boundaries";
import { getActivityFeed, listRecentAccess } from "@/lib/activity/service";
import { metric } from "@vercel/functions";

export async function GET(request: Request) {
  const startTime = Date.now();

  const response = await withCreatorApi(request, async (req, user) => {
    const url = new URL(req.url);
    const feed = await getActivityFeed(user.id, url.searchParams);
    const includeAccess = url.searchParams.get("includeAccess") === "true";
    const accessRows = includeAccess ? await listRecentAccess(user.id) : [];

    // Record feed latency metric
    const latency = Date.now() - startTime;
    metric("activity_feed_latency_ms", latency, { userId: user.id, filter: url.searchParams.get("filter") || "all" });

    return {
      ...feed,
      items: feed.items,
      recentAccess: accessRows,
    };
  });

  return response;
}