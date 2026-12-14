import { describe, expect, it, vi } from "vitest";
import { deliverDueActivityReminders } from "@/lib/activity/service";

vi.mock("@/db", () => ({ db: { transaction: vi.fn() } }));
vi.mock("@/db/schema", () => ({ activityEvents: {}, activityUserState: {}, activityReminders: { status: {}, scheduledAt: {}, id: {}, userId: {}, eventId: {}, entityType: {}, entityId: {} }, recentAccess: {}, clients: {}, projects: {}, galleries: {}, quotes: {}, invoices: {}, contracts: {}, creatorPortfolios: {}, users: {} }));

describe("activity reminder delivery helper", () => {
  it("claims no jobs and sends nothing when no reminders are due", async () => {
    const { db } = await import("@/db");
    vi.mocked(db.transaction).mockImplementationOnce(async (callback) => callback({ select: vi.fn(() => ({ from: vi.fn(() => ({ where: vi.fn(() => ({ orderBy: vi.fn(() => ({ limit: vi.fn(() => ({ for: vi.fn().mockResolvedValue([]) })) })) })) })) })) } as never));
    const send = vi.fn();
    await expect(deliverDueActivityReminders({ send, now: new Date("2026-11-05T12:00:00Z") })).resolves.toEqual({ processed: 0, delivered: 0, failed: 0 });
    expect(send).not.toHaveBeenCalled();
  });
});
