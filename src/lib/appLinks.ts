/**
 * Single source of truth for where "get / download the app" CTAs point.
 *
 * kickr is **iOS-only for now**, so every player-facing app CTA leads here.
 * (Facility sign-up is the one exception — those CTAs go to /facilities.)
 *
 * ⚠ BEFORE LAUNCH: replace the placeholder id below with kickr's real App Store
 * id. Apple app URLs look like https://apps.apple.com/app/id1234567890 — grab it
 * from App Store Connect (or the Share → Copy Link on the store listing). This is
 * the only place the URL is defined; update it here and every CTA follows.
 */
export const APP_STORE_URL = "https://apps.apple.com/app/id0000000000";

/** kickr ships on iOS first; flip to false when Android is live. */
export const IOS_ONLY = true;
