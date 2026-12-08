import { withCreatorApi } from "@/lib/api/route-boundaries";
import { getActivityFeed, listRecentAccess } from "@/lib/activity/service";

export async function GET(request: Request) {
  return withCreatorApi(request, async (req, user) => {
    const url = new URL(req.url);
    const feed = await getActivityFeed(user.id, url.searchParams);
    const includeAccess = url.searchParams.get("includeAccess") === "true";
    const accessRows = includeAccess ? await listRecentAccess(user.id) : [];
    return {
      ...feed,
      items: feed.items,
      recentAccess: accessRows,
    };
  });
}