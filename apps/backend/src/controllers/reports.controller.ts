import type { RequestHandler } from "express";
import { dateRangeQuery } from "../schemas/common.schema";
import * as reportsService from "../services/reports.service";

export const daily: RequestHandler = async (req, res) => {
  res.json(await reportsService.daily(dateRangeQuery.parse(req.query)));
};

export const byCategory: RequestHandler = async (req, res) => {
  res.json(await reportsService.byCategory(dateRangeQuery.parse(req.query)));
};
