import path from "node:path";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./configs/env";
import { apiRoutes } from "./routes";
import { errorHandler } from "./middlewares/errorHandler";
import { originVerify } from "./middlewares/originVerify";

export const app = express();

app.set("trust proxy", env.trustProxy);
app.disable("x-powered-by");
app.use(cors({ origin: env.corsOrigin, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use("/api", originVerify);
app.use("/api", apiRoutes);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// In production the same server serves the built web app, so pages and API share one origin.
if (env.frontendDist) {
  const dist = path.resolve(env.frontendDist);
  // Hashed asset files can be cached for a long time; index.html must always be revalidated.
  app.use("/assets", express.static(path.join(dist, "assets"), { immutable: true, maxAge: "1y" }));
  app.use(express.static(dist, { index: false, maxAge: 0 }));
  // Client-side routes (/history, /reports, ...) all load the single-page app.
  app.get(/.*/, (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(dist, "index.html"));
  });
}

app.use(errorHandler);
