import { afterEach, describe, expect, it, vi } from "vitest";

const originalEnv = { ...process.env };
const budget = vi.hoisted(() => ({
  reserveR2Operation: vi.fn(async () => {}),
  reserveR2Storage: vi.fn(async () => {}),
  releaseR2Storage: vi.fn(async () => {}),
}));
vi.mock("./r2-budget", () => budget);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  process.env = { ...originalEnv };
  vi.resetModules();
});

describe("gallery storage provider selection", () => {
  it("uses local storage outside production by default", async () => {
    delete process.env.STORAGE_PROVIDER;
    vi.stubEnv("NODE_ENV", "test");
    const storage = await import("./storage");
    expect(storage.getGalleryStorageProvider()).toBe("local");
  });

  it("keeps existing production blob configuration as the default", async () => {
    delete process.env.STORAGE_PROVIDER;
    vi.stubEnv("NODE_ENV", "production");
    process.env.BLOB_READ_WRITE_TOKEN = "test-token";
    const storage = await import("./storage");
    expect(storage.getGalleryStorageProvider()).toBe("vercel-blob");
  });

  it("fails explicitly for unconfigured production storage", async () => {
    delete process.env.STORAGE_PROVIDER;
    delete process.env.BLOB_READ_WRITE_TOKEN;
    delete process.env.R2_ACCOUNT_ID;
    delete process.env.R2_BUCKET;
    vi.stubEnv("NODE_ENV", "production");
    const storage = await import("./storage");
    expect(() => storage.getGalleryStorage()).toThrow(/Gallery storage is not configured/);
  });

  it("rejects unsafe local storage paths and supports MIME lookup for stored videos", async () => {
    process.env.STORAGE_PROVIDER = "local";
    const storage = await import("./storage");
    const provider = storage.getGalleryStorage();
    await expect(provider.getObject("galleries/../outside" )).rejects.toThrow(/Invalid storage path/);
    const objectPath = "galleries/test-gallery/test-media/display.mp4";
    const object = await provider.putObject({ path: objectPath, body: Buffer.from("video"), contentType: "video/mp4" });
    expect(object.contentType).toBe("video/mp4");
    expect((await provider.getObject(objectPath))?.contentType).toBe("video/mp4");
    await provider.deleteObject(object.url);
    expect(await provider.getObject(objectPath)).toBeNull();
    expect(await provider.getObject("galleries/does-not-exist/display.mp4")).toBeNull();
  });

  it("rejects unsupported providers", async () => {
    process.env.STORAGE_PROVIDER = "unknown";
    const storage = await import("./storage");
    expect(() => storage.getGalleryStorage()).toThrow(/Unsupported storage provider/);
  });
});

describe("private R2 storage", () => {
  const key = "r2/galleries/gallery/photo/unique/display.jpg";

  function configureR2() {
    vi.stubEnv("STORAGE_PROVIDER", "r2");
    vi.stubEnv("R2_ACCOUNT_ID", "a".repeat(32));
    vi.stubEnv("R2_BUCKET", "creative-media");
    vi.stubEnv("R2_ACCESS_KEY_ID", "test-key");
    vi.stubEnv("R2_SECRET_ACCESS_KEY", "test-secret");
  }

  it("blocks reads and writes before contacting R2 when the corresponding cap is reached", async () => {
    configureR2();
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    budget.reserveR2Operation.mockRejectedValueOnce(new Error("Read limit reached."));
    budget.reserveR2Storage.mockRejectedValueOnce(new Error("Storage limit reached."));
    const storage = (await import("./storage")).getGalleryStorage();

    await expect(storage.getObject(key)).rejects.toThrow("Read limit reached.");
    await expect(storage.putObject({ path: "galleries/gallery/photo/display.jpg", body: Buffer.from("abc"), contentType: "image/jpeg" }))
      .rejects.toThrow("Storage limit reached.");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uses the configured jurisdiction-specific S3 endpoint", async () => {
    configureR2();
    vi.stubEnv("R2_ENDPOINT", "https://6d183252a841f7d3a31f37a43540af6b.r2.cloudflarestorage.com");
    const fetch = vi.fn(async (_request: Request) => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    const storage = (await import("./storage")).getGalleryStorage();

    await expect(storage.putObject({ path: "galleries/gallery/photo/display.jpg", body: Buffer.from("abc"), contentType: "image/jpeg" }))
      .rejects.toThrow("R2 upload failed (503).");
    expect(fetch.mock.calls[0][0].url).toMatch(/^https:\/\/6d183252a841f7d3a31f37a43540af6b\.r2\.cloudflarestorage\.com\/creative-media\/r2\//);
  });

  it("rejects non-Cloudflare or malformed R2 endpoint overrides", async () => {
    configureR2();
    vi.stubEnv("R2_ENDPOINT", "http://localhost:9000");
    const storage = (await import("./storage")).getGalleryStorage();

    await expect(storage.putObject({ path: "galleries/gallery/photo/display.jpg", body: Buffer.from("abc"), contentType: "image/jpeg" }))
      .rejects.toThrow(/R2_ENDPOINT must be an HTTPS Cloudflare R2 endpoint URL/);
  });

  it("signs a single Standard upload and retains the reservation when R2 fails", async () => {
    configureR2();
    const fetch = vi.fn(async (_request: Request) => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    const storage = (await import("./storage")).getGalleryStorage();

    await expect(storage.putObject({ path: "galleries/gallery/photo/display.jpg", body: Buffer.from("abc"), contentType: "image/jpeg" }))
      .rejects.toThrow("R2 upload failed (503).");
    expect(fetch).toHaveBeenCalledTimes(1);
    const request = fetch.mock.calls[0][0];
    expect(request.url).toMatch(/\.r2\.cloudflarestorage\.com\/creative-media\/r2\/galleries\/gallery\/photo\/[^/]+\/display\.jpg$/);
    expect(request.headers.get("x-amz-storage-class")).toBe("STANDARD");
    expect(request.headers.get("authorization")).toContain("AWS4-HMAC-SHA256");
    expect(budget.releaseR2Storage).not.toHaveBeenCalled();
  });

  it("releases reserved bytes only after a successful R2 delete", async () => {
    configureR2();
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 })));
    const storage = (await import("./storage")).getGalleryStorage();
    await expect(storage.deleteObject(key)).rejects.toThrow("R2 delete failed (503).");
    expect(budget.releaseR2Storage).not.toHaveBeenCalled();
    await storage.deleteObject(`/api/public/galleries/media?key=${encodeURIComponent(key)}`);
    expect(budget.releaseR2Storage).toHaveBeenCalledWith(`${"a".repeat(32)}/creative-media`, key);
  });

  it("routes existing untagged objects to legacy storage after enabling R2", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("STORAGE_PROVIDER", "local");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "unused-blob-token");
    const { getGalleryStorage } = await import("./storage");
    const object = await getGalleryStorage().putObject({
      path: "galleries/r2-legacy-test/display.jpg",
      body: Buffer.from("legacy"),
      contentType: "image/jpeg",
    });
    configureR2();

    try {
      expect((await getGalleryStorage().getObject(object.path))?.body.toString()).toBe("legacy");
      expect(budget.reserveR2Operation).not.toHaveBeenCalled();
    } finally {
      await getGalleryStorage().deleteObject(object.path);
    }
  });
});
