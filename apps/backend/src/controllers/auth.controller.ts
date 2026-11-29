import type { RequestHandler } from "express";
import { loginBody } from "../schemas/auth.schema";
import * as authService from "../services/auth.service";
import {
  clearSessionCookie,
  currentUser,
  getSessionToken,
  setSessionCookie,
} from "../middlewares/auth";

export const login: RequestHandler = async (req, res) => {
  const { username, password } = loginBody.parse(req.body);
  const { token, expiresAt, user } = await authService.login(username, password);
  setSessionCookie(res, token, expiresAt);
  res.json({ user });
};

export const logout: RequestHandler = async (req, res) => {
  const token = getSessionToken(req.cookies);
  if (token) await authService.logout(token);
  clearSessionCookie(res);
  res.status(204).end();
};

export const me: RequestHandler = (_req, res) => {
  res.json({ user: currentUser(res) });
};
