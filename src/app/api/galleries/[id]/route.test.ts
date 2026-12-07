import { beforeEach, describe, expect, it, vi } from "vitest";

const { db, getCreator } = vi.hoisted(() => {
  const db = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn(),
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    returning: vi.fn(),
  };
  return { db, getCreator: vi.fn() };
});

vi.mock("@/db", () => ({ db }));
vi.mock("@/lib/auth", () => ({ getCurrentSession: vi.fn() }));
vi.mock("@/lib/auth/get-local-user", () => ({ getLocalUser: vi.fn() }));
vi.mock("@/lib/auth/get-current-user", () => ({ getCurrentUserFromRequest: getCreator }));
vi.mock("@/lib/portfolio/entitlements", () => ({
  withPortfolioGalleryAllowance: (_creatorId: string, operation: (executor: typeof db) => unknown) => operation(db),
}));

import { PATCH } from "./route";

function patch(values: Record<string, unknown>) {
  return PATCH(new Request("https://creative.test/api/galleries/gallery-1", {
    method: "PATCH",
    body: JSON.stringify(values),
  }), { params: Promise.resolve({ id: "gallery-1" }) });
}

describe("gallery portfolio settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCreator.mockResolvedValue({ id: "creator-1" });
    db.limit.mockResolvedValue([{ id: "gallery-1" }]);
    db.returning.mockResolvedValue([{ id: "gallery-1" }]);
  });

  it("updates portfolio mode without overwriting omitted gallery settings", async () => {
    expect((await patch({ portfolioPublishMode: "all" })).status).toBe(200);
    expect(db.set).toHaveBeenCalledWith(expect.objectContaining({
      portfolioPublishMode: "all",
      clientId: undefined,
      projectId: undefined,
      coverPhotoId: undefined,
      publishedAt: undefined,
      accessPin: undefined,
      expiresAt: undefined,
    }));
  });

  it("still accepts explicit clears and can turn off an existing selection", async () => {
    expect((await patch({
      portfolioPublishMode: "off",
      clientId: null,
      projectId: null,
      coverPhotoId: null,
      accessPin: null,
      expiresAt: null,
    })).status).toBe(200);
    expect(db.set).toHaveBeenCalledWith(expect.objectContaining({
      portfolioPublishMode: "off",
      clientId: null,
      projectId: null,
      coverPhotoId: null,
      accessPin: null,
      expiresAt: null,
    }));
  });

  it("rejects a gallery outside the current creator's scope", async () => {
    db.limit.mockResolvedValueOnce([]);
    expect((await patch({ portfolioPublishMode: "all" })).status).toBe(404);
    expect(db.update).not.toHaveBeenCalled();
  });
});
