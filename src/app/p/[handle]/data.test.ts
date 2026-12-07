import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb, mockGetCuratedGalleryMedia } = vi.hoisted(() => ({
  mockDb: {
    query: { users: { findFirst: vi.fn() }, creatorPortfolios: { findFirst: vi.fn() }, creatorProfiles: { findFirst: vi.fn() } },
    select: vi.fn(),
  },
  mockGetCuratedGalleryMedia: vi.fn(),
}));

vi.mock("@/db", () => ({ db: mockDb }));
vi.mock("@/lib/portfolio/gallery-curation", () => ({
  getCuratedGalleryMedia: mockGetCuratedGalleryMedia,
  orderSelectedIds: (selectedIds: string[], eligibleIds: string[]) => selectedIds.filter((id, index) => eligibleIds.includes(id) && selectedIds.indexOf(id) === index),
}));

import { getPublishedPortfolio } from "./data";

type ProjectFixture = { id: string; name: string; creatorId: string; visibility: string; status: string; publishedAt: Date | null };
type MediaFixture = { id: string; projectId: string; creatorId: string; isHidden: boolean; sortOrder: number; mimeType: string; displayUrl: string; thumbnailUrl: string };

const owner = { id: "owner-1", handle: "studio", name: "Studio", email: "studio@example.test" };
const published = { id: "portfolio-1", userId: owner.id, isPublished: true, selectedProjectIds: ["project-b", "project-a", "private-project", "project-b"] };
const projects: ProjectFixture[] = [
  { id: "project-a", name: "A", creatorId: owner.id, visibility: "public", status: "published", publishedAt: new Date("2026-01-01") },
  { id: "project-b", name: "B", creatorId: owner.id, visibility: "public", status: "published", publishedAt: new Date("2026-01-02") },
  { id: "private-project", name: "Private", creatorId: owner.id, visibility: "private", status: "published", publishedAt: new Date("2026-01-03") },
];
const media: MediaFixture[] = [
  { id: "media-b", projectId: "project-b", creatorId: owner.id, isHidden: false, sortOrder: 0, mimeType: "image/jpeg", displayUrl: "/media/b.jpg", thumbnailUrl: "/media/b-thumb.jpg" },
  { id: "media-b-hidden", projectId: "project-b", creatorId: owner.id, isHidden: true, sortOrder: 1, mimeType: "image/jpeg", displayUrl: "/media/private.jpg", thumbnailUrl: "/media/private-thumb.jpg" },
  { id: "media-a", projectId: "project-a", creatorId: owner.id, isHidden: false, sortOrder: 0, mimeType: "video/mp4", displayUrl: "/media/a.mp4", thumbnailUrl: "/media/a-poster.jpg" },
  { id: "media-other-owner", projectId: "project-a", creatorId: "other-owner", isHidden: false, sortOrder: 1, mimeType: "image/jpeg", displayUrl: "/media/other.jpg", thumbnailUrl: "/media/other-thumb.jpg" },
];

function queryChain(rows: unknown[]) {
  const query = { from: vi.fn(), where: vi.fn(), orderBy: vi.fn(), then: undefined as unknown };
  query.from.mockReturnValue(query);
  query.where.mockReturnValue(query);
  query.orderBy.mockReturnThis();
  query.then = (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve);
  return query;
}

describe("published portfolio public data loader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.query.users.findFirst.mockResolvedValue(owner);
    mockDb.query.creatorPortfolios.findFirst.mockResolvedValue(published);
    mockDb.query.creatorProfiles.findFirst.mockResolvedValue(null);
    mockGetCuratedGalleryMedia.mockResolvedValue([]);
    const projectQuery = queryChain(projects);
    const mediaQuery = queryChain(media);
    mockDb.select.mockReturnValueOnce(projectQuery).mockReturnValueOnce(mediaQuery);
  });

  it("returns no portfolio when the public handle has no owner or the owner has not published", async () => {
    mockDb.query.users.findFirst.mockResolvedValueOnce(null);
    expect(await getPublishedPortfolio("missing")).toBeNull();
    expect(mockDb.query.creatorPortfolios.findFirst).not.toHaveBeenCalled();

    mockDb.query.users.findFirst.mockResolvedValue(owner);
    mockDb.query.creatorPortfolios.findFirst.mockResolvedValueOnce({ ...published, isPublished: false });
    expect(await getPublishedPortfolio("studio")).toBeNull();
  });

  it("keeps explicit project order and includes only eligible owned visible media", async () => {
    const result = await getPublishedPortfolio("studio");
    expect(result?.projects.map((project) => project.id)).toEqual(["project-b", "project-a"]);
    expect(result?.projects[0].media.map((item) => item.id)).toEqual(["media-b"]);
    expect(result?.projects[1].media.map((item) => item.id)).toEqual(["media-a"]);
    expect(result?.projects.flatMap((project) => project.media).some((item) => item.id.includes("hidden") || item.id.includes("other-owner"))).toBe(false);
  });

  it("returns only curated gallery preview media supplied by the shared curator", async () => {
    mockGetCuratedGalleryMedia.mockResolvedValueOnce([{
      gallery: { id: "gallery-public", title: "Public wedding" },
      photo: { id: "gallery-photo-public", displayUrl: "/public/curated.jpg", isHidden: false },
    }]);
    const result = await getPublishedPortfolio("studio");
    expect(result?.projects.map((project) => project.id)).toEqual(["project-b", "project-a", "gallery-gallery-public"]);
    expect(result?.projects.at(-1)?.media.map((item) => item.id)).toEqual(["gallery-photo-public"]);
  });

  it("does not expose an unpublished portfolio even when curated content exists", async () => {
    mockDb.query.creatorPortfolios.findFirst.mockResolvedValueOnce({ ...published, isPublished: false });
    mockGetCuratedGalleryMedia.mockResolvedValueOnce([{ gallery: { id: "private-gallery" }, photo: { id: "private-photo" } }]);
    expect(await getPublishedPortfolio("studio")).toBeNull();
    expect(mockGetCuratedGalleryMedia).not.toHaveBeenCalled();
  });
});
