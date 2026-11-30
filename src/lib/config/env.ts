/**
 * Centralized, typed environment configuration.
 *
 * Rules:
 * - Every `process.env` read in the application lives here, exactly once.
 * - Only values that are safe to ship to the browser may live in NEXT_PUBLIC_*.
 * - No secrets are permitted in this application: the dashboard is a pure
 *   client over the FastAPI backend.
 * - Configuration problems must be visible at the point of use (fail loud),
 *   never silently papered over with hardcoded fallbacks.
 */

function cleanEnv(value: string | undefined): string | undefined {
  return value && value.trim().length > 0 ? value.trim() : undefined;
}

export const env = {
  /**
   * Base URL of the FastAPI backend. Defaults to the same-origin `/api/v1`
   * path, which the Next.js rewrite proxies (dev) or the platform edge
   * proxies (production). Never falls back to a hardcoded localhost.
   */
  apiBaseUrl: cleanEnv(process.env.NEXT_PUBLIC_API_URL) ?? '/api/v1',

  isProduction: process.env.NODE_ENV === 'production',

  appVersion: cleanEnv(process.env['NEXT_PUBLIC_APP_VERSION']) ?? 'dev',
} as const;
