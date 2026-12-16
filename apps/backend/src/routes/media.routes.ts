import express, { Router } from "express";
import * as mediaController from "../controllers/media.controller";
import { requireAdmin } from "../middlewares/auth";
import { MAX_BYTES } from "../schemas/media.schema";

// Admins upload photos and videos; everyone logged in can see them.
export const mediaRoutes = Router();
mediaRoutes.post("/uploads", requireAdmin, mediaController.startUpload);
// Only used without an S3 bucket (DEV, single server): the bytes of an upload, and the files.
mediaRoutes.put(
  "/local/:id",
  requireAdmin,
  express.raw({ type: () => true, limit: MAX_BYTES.video }),
  mediaController.receiveLocal,
);
mediaRoutes.get("/files/:key", mediaController.sendLocal);
