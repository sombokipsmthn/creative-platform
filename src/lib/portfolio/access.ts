export type PortfolioAccessState = {
  authorizedDevelopmentAccess: boolean;
  commercialAccess: boolean;
  editorAvailable: boolean;
  premiumFeaturesAvailable: boolean;
};

/** Product rollout gate is separate from premium subscription entitlement. */
export function getPortfolioAccessState({
  nodeEnv = process.env.NODE_ENV,
  devAccess = process.env.PORTFOLIO_PRO_DEV_ACCESS,
  commercialAccess,
  authorizedDeveloper = false,
}: {
  nodeEnv?: string;
  devAccess?: string;
  commercialAccess: boolean;
  authorizedDeveloper?: boolean;
}): PortfolioAccessState {
  const authorizedDevelopmentAccess = nodeEnv === "development" && devAccess === "true" && authorizedDeveloper;
  return {
    authorizedDevelopmentAccess,
    commercialAccess,
    // Core editor/publication already exists for free-tier users; paid capabilities
    // stay separate in the feature entitlement map and the server-side publish limit.
    editorAvailable: true,
    premiumFeaturesAvailable: authorizedDevelopmentAccess || commercialAccess,
  };
}
