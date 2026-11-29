import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./configs/env";
import { apiRoutes } from "./routes";
import { errorHandler } from "./middlewares/errorHandler";

export const app = express();

app.set("trust proxy", "loopback");
app.use(cors({ origin: env.corsOrigin, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use("/api", apiRoutes);
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use(errorHandler);
