import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("@/lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/activity/service", () => ({ deliverDueActivityReminders: vi.fn().mockResolvedValue({ processed: 0, delivered: 0, failed: 0 }) }));

afterEach(() => vi.unstubAllEnvs());

describe("activity reminder cron route", () => {
  it("rejects requests without the configured bearer secret", async () => {
    vi.stubEnv("CRON_SECRET", "unit-test-secret");
    const response = await GET(new Request("http://localhost/api/cron/activity-reminders"));
    expect(response.status).toBe(401);
  });

  it("accepts the bearer secret and runs a delivery batch", async () => {
    vi.stubEnv("CRON_SECRET", "unit-test-secret");
    const response = await GET(new Request("http://localhost/api/cron/activity-reminders", { headers: { authorization: "Bearer unit-test-secret" } }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ processed: 0, delivered: 0, failed: 0 });
  });
});
