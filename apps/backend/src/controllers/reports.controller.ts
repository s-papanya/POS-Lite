import type { RequestHandler } from "express";
import { dateRangeQuery } from "../schemas/common.schema";
import { monthRangeQuery } from "../schemas/reports.schema";
import * as reportsService from "../services/reports.service";

export const daily: RequestHandler = async (req, res) => {
  res.json(await reportsService.daily(dateRangeQuery.parse(req.query)));
};

export const byCategory: RequestHandler = async (req, res) => {
  res.json(await reportsService.byCategory(dateRangeQuery.parse(req.query)));
};

export const monthly: RequestHandler = async (req, res) => {
  res.json(await reportsService.monthly(monthRangeQuery.parse(req.query)));
};

export const byStore: RequestHandler = async (req, res) => {
  const { from, to } = dateRangeQuery.parse(req.query);
  res.json(await reportsService.byStore({ from, to }));
};
