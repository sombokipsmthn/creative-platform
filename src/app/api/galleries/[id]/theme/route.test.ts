import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb, mockGetCurrentUserFromRequest, mockCanUseCustomBranding } = vi.hoisted(() => ({
  mockDb: {
    execute: vi.fn(),
    select: vi.fn(),
  },
  mockGetCurrentUserFromRequest: vi.fn(),
  mockCanUseCustomBranding: vi.fn(),
}));

vi.mock("@/db", () => ({ db: mockDb }));
vi.mock("@/db/schema", () => ({ creatorBranding: { userId: "user_id" } }));
vi.mock("@/lib/auth/get-current-user", () => ({ getCurrentUserFromRequest: mockGetCurrentUserFromRequest }));
vi.mock("@/lib/entitlements", () => ({ canUseCustomBranding: mockCanUseCustomBranding }));
vi.mock("drizzle-orm", () => ({
  eq: vi.fn(() => ({ operator: "eq" })),
  sql: Object.assign(
    (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }),
    { raw: (value: string) => value },
  ),
}));

import { GET } from "./route";

const owner = { id: "creator-owner" };
const galleryRow = {
  id: "gallery-owned",
  title: "Owned gallery",
  description: null,
  cover_photo_id: null,
  slug: "owned-gallery",
};
const themeRow = {
  id: "theme-owned",
  gallery_id: "gallery-owned",
  name: "Minimal",
  type: "preset",
  layout: "small_columns",
};

function createRequest() {
  return new Request("https://example.test/api/galleries/gallery-owned/theme");
}

function configureOwnerThemeQueries() {
  mockDb.execute
    .mockResolvedValueOnce({ rows: [galleryRow] })
    .mockResolvedValueOnce({ rows: [themeRow] });
  const query = {
    from: vi.fn(() => query),
    where: vi.fn(() => query),
    limit: vi.fn(() => Promise.resolve([])),
  };
  mockDb.select.mockReturnValue(query);
}

describe("gallery theme ownership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUserFromRequest.mockResolvedValue(owner);
    mockCanUseCustomBranding.mockResolvedValue(false);
  });

  it("allows the owning creator to read the gallery theme", async () => {
    configureOwnerThemeQueries();

    const request = createRequest();
    const response = await GET(request, {
      params: Promise.resolve({ id: galleryRow.id }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      gallery: { id: galleryRow.id, slug: galleryRow.slug },
      theme: { id: themeRow.id, galleryId: galleryRow.id },
    });
    expect(mockGetCurrentUserFromRequest).toHaveBeenCalledWith(request);
    expect(mockDb.execute).toHaveBeenCalledTimes(2);
  });

  it("does not reveal a gallery theme to a different creator", async () => {
    mockGetCurrentUserFromRequest.mockResolvedValue({ id: "creator-other" });
    mockDb.execute.mockResolvedValueOnce({ rows: [] });

    const response = await GET(createRequest(), {
      params: Promise.resolve({ id: galleryRow.id }),
    });

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "Gallery not found." });
    expect(mockDb.execute).toHaveBeenCalledTimes(1);
    expect(mockDb.select).not.toHaveBeenCalled();
  });
});
