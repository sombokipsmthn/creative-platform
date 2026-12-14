"use client";

import { useEffect, useRef } from "react";

const EXCLUDED_ROUTES = [
  "/admin/settings",
  "/admin/login",
  "/admin/onboarding",
  "/admin/profile",
  "/api/",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
];

const DEBOUNCE_MS = 1000;

export function useTrackRecentAccess(entityType: string, entityId: string) {
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const lastTrackedRef = useRef<string>("");

  useEffect(() => {
    // Check if current route should be excluded
    const currentPath = typeof window !== "undefined" ? window.location.pathname : "";
    const isExcluded = EXCLUDED_ROUTES.some(route => currentPath.startsWith(route));
    if (isExcluded) return;

    const key = `${entityType}:${entityId}`;
    if (lastTrackedRef.current === key) return;

    // Debounce the tracking call
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      try {
        await fetch("/api/activity/track-access", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entityType, entityId }),
        });
        lastTrackedRef.current = key;
      } catch (error) {
        console.warn("Failed to track recent access:", error);
      }
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [entityType, entityId]);
}

// For server-side tracking (used in server components)
export async function trackRecentAccessServer(userId: string, entityType: string, entityId: string) {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/activity/track-access`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entityType, entityId, userId }),
    });
    return response.ok;
  } catch {
    return false;
  }
}