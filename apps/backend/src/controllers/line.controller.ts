import type { RequestHandler } from "express";
import type { RawBodyRequest } from "../app";
import { idParam } from "../schemas/common.schema";
import { connectBody, recipientCreateBody, recipientUpdateBody, settingsBody } from "../schemas/line.schema";
import * as lineService from "../services/line.service";
import { currentUser } from "../middlewares/auth";

/** Called by LINE, not by the app: no session, checked by its signature instead. */
export const webhook: RequestHandler = async (req, res) => {
  await lineService.handleWebhook((req as RawBodyRequest).rawBody, req.get("x-line-signature"), req.body);
  res.json({});
};

export const status: RequestHandler = async (_req, res) => {
  res.json(await lineService.getStatus());
};

export const updateSettings: RequestHandler = async (req, res) => {
  res.json(await lineService.updateSettings(settingsBody.parse(req.body), currentUser(res)));
};

export const connect: RequestHandler = async (req, res) => {
  res.json(await lineService.connect(connectBody.parse(req.body), currentUser(res)));
};

export const disconnect: RequestHandler = async (_req, res) => {
  res.json(await lineService.disconnect(currentUser(res)));
};

export const quota: RequestHandler = async (_req, res) => {
  res.json(await lineService.quota());
};

export const addRecipient: RequestHandler = async (req, res) => {
  const { lineId } = recipientCreateBody.parse(req.body);
  res.status(201).json({ recipient: await lineService.addRecipient(lineId, currentUser(res)) });
};

export const updateRecipient: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { isEnabled } = recipientUpdateBody.parse(req.body);
  res.json({ recipient: await lineService.setRecipientEnabled(id, isEnabled, currentUser(res)) });
};

export const removeRecipient: RequestHandler = async (req, res) => {
  const { id } = idParam.parse(req.params);
  await lineService.removeRecipient(id, currentUser(res));
  res.status(204).end();
};

export const sendTest: RequestHandler = async (_req, res) => {
  res.json(await lineService.sendTest(currentUser(res)));
};

export const sendDailySummary: RequestHandler = async (_req, res) => {
  res.json(await lineService.sendDailySummaryNow());
};
