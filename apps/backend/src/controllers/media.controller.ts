import type { RequestHandler } from "express";
import { currentUser } from "../middlewares/auth";
import { mediaIdParam, mediaKeyParam, uploadBody } from "../schemas/media.schema";
import * as mediaService from "../services/media.service";
import * as storage from "../services/mediaStorage";
import { notFound } from "../helpers/httpError";

export const startUpload: RequestHandler = async (req, res) => {
  res.status(201).json(await mediaService.startUpload(uploadBody.parse(req.body), currentUser(res).id));
};

export const receiveLocal: RequestHandler = async (req, res) => {
  const { id } = mediaIdParam.parse(req.params);
  await mediaService.receiveLocal(id, req.headers["content-type"], Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0));
  res.status(204).end();
};

export const sendLocal: RequestHandler = (req, res) => {
  if (!storage.isLocal()) throw notFound("File");
  const { key } = mediaKeyParam.parse(req.params);
  // Names are random and never reused, so the browser may keep a copy.
  res.sendFile(storage.localFile(key), { maxAge: "365d", immutable: true, headers: { "Cache-Control": "private, max-age=31536000, immutable" } }, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: "File not found" });
  });
};
