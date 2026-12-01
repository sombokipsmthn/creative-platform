"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

const key = ["workspace-summary"];

export function useWorkspaceSummary(accountId: string | undefined) {
  return useQuery({
    queryKey: [...key, accountId],
    enabled: Boolean(accountId),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }): Promise<{ badgeCounts: Record<string, number>; portfolioHref: string | null }> => {
      const response = await fetch("/api/workspace/summary", { cache: "no-store", signal });
      if (!response.ok) throw new Error("Workspace summary is unavailable.");
      return response.json();
    },
  });
}

export function useInvalidateWorkspaceSummary() {
  const client = useQueryClient();
  return () => void client.invalidateQueries({ queryKey: key });
}
