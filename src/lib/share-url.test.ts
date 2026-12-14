import { afterEach, describe, expect, it, vi } from "vitest";
import { shareUrl } from "./share-url";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("shareUrl capability fallback", () => {
  it("uses the native share sheet when available", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("window", { isSecureContext: true });
    vi.stubGlobal("navigator", { share, canShare: () => true, clipboard: { writeText: vi.fn() } });
    const result = await shareUrl({ url: "https://example.test/p/demo", title: "Portfolio" });
    expect(result).toBe("shared");
    expect(share).toHaveBeenCalledOnce();
  });

  it("copies the URL when native sharing is unavailable", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("window", { isSecureContext: true });
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    expect(await shareUrl({ url: "https://example.test/p/demo", title: "Portfolio" })).toBe("copied");
    expect(writeText).toHaveBeenCalledWith("https://example.test/p/demo");
  });

  it("returns unavailable when neither native share nor secure clipboard exists", async () => {
    vi.stubGlobal("window", { isSecureContext: false });
    vi.stubGlobal("navigator", {});
    expect(await shareUrl({ url: "https://example.test/p/demo", title: "Portfolio" })).toBe("unavailable");
  });

  it("treats native share cancellation as cancellation rather than an error", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError"));
    vi.stubGlobal("window", { isSecureContext: true });
    vi.stubGlobal("navigator", { share, canShare: () => true, clipboard: { writeText: vi.fn() } });
    expect(await shareUrl({ url: "https://example.test/p/demo", title: "Portfolio" })).toBe("cancelled");
  });
});
