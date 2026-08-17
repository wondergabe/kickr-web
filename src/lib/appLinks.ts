/**
 * Single source of truth for where "get / download the app" CTAs point.
 *
 * kickr is **iOS-only for now**, so every player-facing app CTA leads here.
 * (Facility sign-up is the one exception — those CTAs go to /facilities.)
 *
 * The locale-less `/app/id…` form is deliberate: Apple redirects it to the
 * visitor's own storefront, so it works outside the US. This is the only place
 * the URL is defined; update it here and every CTA follows.
 */
export const APP_STORE_URL = "https://apps.apple.com/app/id6792904637";

/** kickr ships on iOS first; flip to false when Android is live. */
export const IOS_ONLY = true;
