const LOCAL_APP_ORIGIN = "http://localhost:3000";

/**
 * Resolves the single canonical origin used in outbound authentication links.
 * Request headers are intentionally not considered: they can be spoofed unless
 * every proxy in front of the application is configured to normalize them.
 */
export function getAppOrigin(
  appOrigin = process.env.APP_ORIGIN,
  nodeEnv = process.env.NODE_ENV,
): string {
  if (!appOrigin) {
    if (nodeEnv === "production") {
      throw new Error("APP_ORIGIN must be configured in production");
    }

    return LOCAL_APP_ORIGIN;
  }

  // Validate the supplied text before WHATWG URL parsing can normalize a path
  // such as `/path/..` back to `/`.
  if (!/^https:\/\/[^/?#\s]+\/?$/.test(appOrigin)) {
    throw new Error("APP_ORIGIN must be an HTTPS origin without a path, query, or hash");
  }

  let origin: URL;
  try {
    origin = new URL(appOrigin);
  } catch {
    throw new Error("APP_ORIGIN must be an HTTPS origin without a path, query, or hash");
  }

  if (
    origin.protocol !== "https:" ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash
  ) {
    throw new Error("APP_ORIGIN must be an HTTPS origin without a path, query, or hash");
  }

  return origin.origin;
}
