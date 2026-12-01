import type { RequestHandler } from "express";
import { idParam } from "../schemas/common.schema";
import { approveBody, createBody, previewBody } from "../schemas/quickEntries.schema";
import * as quickEntriesService from "../services/quickEntries.service";
import { currentUser } from "../middlewares/auth";

export const preview: RequestHandler = async (req, res) => {
  const { message, today } = previewBody.parse(req.body);
  res.json(await quickEntriesService.preview(message, today));
};

export const create: RequestHandler = async (req, res) => {
  const body = createBody.parse(req.body);
  res.status(201).json(await quickEntriesService.create(body, currentUser(res)));
};

export const listPending: RequestHandler = async (_req, res) => {
  res.json({ items: await quickEntriesService.listPending() });
};

export const countPending: RequestHandler = async (_req, res) => {
  res.json({ count: await quickEntriesService.countPending() });
};

export const approve: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const body = approveBody.parse(req.body);
  res.json({ transaction: await quickEntriesService.approve(id, body, currentUser(res)) });
};

export const dismiss: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  await quickEntriesService.dismiss(id, currentUser(res));
  res.status(204).end();
};

export const listKeywords: RequestHandler = async (_req, res) => {
  res.json({ keywords: await quickEntriesService.listKeywords() });
};

export const removeKeyword: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  await quickEntriesService.removeKeyword(id);
  res.status(204).end();
};
