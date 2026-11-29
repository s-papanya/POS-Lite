const isProduction = process.env.NODE_ENV === "production";

export const env = {
  isProduction,
  port: Number(process.env.PORT) || 3001,
  databaseUrl:
    process.env.DATABASE_URL ?? "postgres://pos_lite:pos_lite@localhost:5432/pos_lite",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
};
