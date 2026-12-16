import type { RequestHandler } from "express";
import { breakEvenQuery } from "../schemas/breakEven.schema";
import * as breakEvenService from "../services/breakEven.service";

export const forStore: RequestHandler = async (req, res) => {
  res.json(await breakEvenService.forStore(breakEvenQuery.parse(req.query)));
};
