const isProduction = process.env.NODE_ENV === "production";

/** "loopback" (default), a hop count like "1", or "true"/"false". See Express "trust proxy". */
function parseTrustProxy(value: string | undefined): boolean | number | string {
  if (!value) return "loopback";
  if (value === "true") return true;
  if (value === "false") return false;
  return /^\d+$/.test(value) ? Number(value) : value;
}

export const env = {
  isProduction,
  port: Number(process.env.PORT) || 3001,
  databaseUrl:
    process.env.DATABASE_URL ?? "postgres://pos_lite:pos_lite@localhost:5432/pos_lite",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  /** Built frontend (apps/frontend/dist). When set, the API server also serves the web app. */
  frontendDist: process.env.FRONTEND_DIST || null,
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  /** Max PostgreSQL connections per process. Keep small on Lambda (each instance has its own pool). */
  pgPoolMax: Number(process.env.PG_POOL_MAX) || 10,
  /** When set, /api requests must carry this value in X-Origin-Verify (added by CloudFront). */
  originSecret: process.env.ORIGIN_SECRET || null,
  /** Header holding the client IP set by a trusted CDN, e.g. cloudfront-viewer-address. */
  clientIpHeader: process.env.CLIENT_IP_HEADER || null,
  /** S3 bucket for uploaded photos and videos (AWS). Unset: files go to `mediaDir` on this machine. */
  mediaBucket: process.env.MEDIA_BUCKET || null,
  /** Folder for uploaded files when there is no bucket (DEV, single server). */
  mediaDir: process.env.MEDIA_DIR || "uploads",
};
