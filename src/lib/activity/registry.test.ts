import { describe, expect, it } from "vitest";
import { groupableEvents, resolveActivity, scoreActivity } from "@/lib/activity/registry";

describe("activity registry", () => {
  it("resolves only registered event types", () => {
    expect(resolveActivity("galleries", "created")?.label).toBe("Gallery created");
    expect(resolveActivity("galleries", "client_favourite")).toBeUndefined();
  });

  it("prioritizes pins and attention above routine activity", () => {
    const now = new Date("2026-11-05T12:00:00.000Z");
    const routine = scoreActivity({ createdAt: now, basePriority: 1 }, now);
    const urgent = scoreActivity({ createdAt: now, basePriority: 1, attention: true }, now);
    const pinned = scoreActivity({ createdAt: now, basePriority: 1, pinnedAt: now }, now);
    expect(urgent).toBeGreaterThan(routine);
    expect(pinned).toBeGreaterThan(urgent);
  });

  it("groups same-record activity while leaving finance events ungrouped", () => {
    const events = [
      { module: "galleries", eventType: "created", entityId: "g1", id: "g1", actorId: "u1", createdAt: new Date("2026-11-05T12:00:00Z") },
      { module: "galleries", eventType: "created", entityId: "g1", id: "g1", actorId: "u1", createdAt: new Date("2026-11-05T12:01:00Z") },
      { module: "payments", eventType: "created", entityId: "p1", id: "p1", actorId: "u1", createdAt: new Date("2026-11-05T12:00:00Z") },
      { module: "payments", eventType: "created", entityId: "p1", id: "p1", actorId: "u1", createdAt: new Date("2026-11-05T12:01:00Z") },
    ];
    const groups = groupableEvents(events);
    expect(groups).toHaveLength(3);
    expect(groups.find((group) => group[0].module === "galleries")).toHaveLength(2);
  });
});
