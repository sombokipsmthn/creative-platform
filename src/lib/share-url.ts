export type ShareUrlOptions = {
  url: string;
  title: string;
  text?: string;
};

export type ShareUrlResult = "shared" | "copied" | "cancelled" | "unavailable";

/** Use the platform share sheet when available, then fall back to clipboard. */
export async function shareUrl(options: ShareUrlOptions): Promise<ShareUrlResult> {
  if (typeof window === "undefined" || typeof navigator === "undefined") return "unavailable";

  if (typeof navigator.share === "function") {
    try {
      if (typeof navigator.canShare !== "function" || navigator.canShare({ url: options.url, title: options.title, text: options.text })) {
        await navigator.share(options);
        return "shared";
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // A rejected or unsupported native share path falls through to clipboard.
    }
  }

  if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function" || !window.isSecureContext) {
    return "unavailable";
  }

  try {
    await navigator.clipboard.writeText(options.url);
    return "copied";
  } catch {
    return "unavailable";
  }
}
