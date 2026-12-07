import { afterEach, describe, expect, it, vi } from "vitest";
import { portfolioFreeGalleryLimit, portfolioDowngradeGraceDays, PORTFOLIO_FEATURES } from "./entitlements";
import { getPortfolioAccessState } from "./access";

describe("portfolio freemium entitlement configuration", () => {
  const originalLimit = process.env.PORTFOLIO_FREE_PUBLISHED_GALLERY_LIMIT;
  const originalGrace = process.env.PORTFOLIO_DOWNGRADE_GRACE_DAYS;
  const originalDevAccess = process.env.PORTFOLIO_PRO_DEV_ACCESS;

  afterEach(() => {
    if (originalLimit === undefined) delete process.env.PORTFOLIO_FREE_PUBLISHED_GALLERY_LIMIT;
    else process.env.PORTFOLIO_FREE_PUBLISHED_GALLERY_LIMIT = originalLimit;
    if (originalGrace === undefined) delete process.env.PORTFOLIO_DOWNGRADE_GRACE_DAYS;
    else process.env.PORTFOLIO_DOWNGRADE_GRACE_DAYS = originalGrace;
    if (originalDevAccess === undefined) delete process.env.PORTFOLIO_PRO_DEV_ACCESS;
    else process.env.PORTFOLIO_PRO_DEV_ACCESS = originalDevAccess;
  });

  it("defaults free publishing to five published galleries", () => {
    expect(portfolioFreeGalleryLimit()).toBe(5);
  });

  it("supports a configurable non-negative publishing allowance", () => {
    process.env.PORTFOLIO_FREE_PUBLISHED_GALLERY_LIMIT = "8";
    expect(portfolioFreeGalleryLimit()).toBe(8);
    process.env.PORTFOLIO_FREE_PUBLISHED_GALLERY_LIMIT = "-1";
    expect(portfolioFreeGalleryLimit()).toBe(5);
  });

  it("exposes distinct premium capability keys for future gating", () => {
    expect(Object.values(PORTFOLIO_FEATURES)).toEqual(expect.arrayContaining([
      "portfolio_pro", "portfolio_premium_templates", "portfolio_custom_domains",
      "portfolio_remove_branding", "portfolio_advanced_design", "portfolio_analytics",
      "portfolio_advanced_video", "portfolio_private_collections", "portfolio_advanced_enquiries",
      "portfolio_ai_curation",
    ]));
  });

  it("has a configurable downgrade grace period", () => {
    expect(portfolioDowngradeGraceDays()).toBeGreaterThan(0);
  });

  it("separates authorized development access, free core editing, and commercial access", () => {
    expect(getPortfolioAccessState({ nodeEnv: "development", devAccess: "true", commercialAccess: false, authorizedDeveloper: true })).toEqual({
      authorizedDevelopmentAccess: true,
      commercialAccess: false,
      editorAvailable: true,
      premiumFeaturesAvailable: true,
    });
    expect(getPortfolioAccessState({ nodeEnv: "development", devAccess: "true", commercialAccess: false, authorizedDeveloper: false })).toEqual({
      authorizedDevelopmentAccess: false,
      commercialAccess: false,
      editorAvailable: true,
      premiumFeaturesAvailable: false,
    });
    expect(getPortfolioAccessState({ nodeEnv: "production", devAccess: "true", commercialAccess: false }).authorizedDevelopmentAccess).toBe(false);
    expect(getPortfolioAccessState({ nodeEnv: "production", devAccess: "false", commercialAccess: true }).premiumFeaturesAvailable).toBe(true);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PORTFOLIO_PRO_DEV_ACCESS", "true");
    expect(getPortfolioAccessState({ nodeEnv: "development", commercialAccess: false, authorizedDeveloper: false }).authorizedDevelopmentAccess).toBe(false);
    expect(getPortfolioAccessState({ nodeEnv: "development", commercialAccess: false, authorizedDeveloper: true }).authorizedDevelopmentAccess).toBe(true);
    vi.unstubAllEnvs();
  });
});
