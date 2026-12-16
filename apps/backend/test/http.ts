// Starts the real Express app on a random port for HTTP tests.
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { expect } from "vitest";
import { app } from "../src/app";

export interface Api {
  call: (method: string, path: string, body?: unknown, cookie?: string) => Promise<{ status: number; headers: Headers; json: any }>;
  /** Sends `body` exactly as given (e.g. a signed webhook payload). */
  callRaw: (method: string, path: string, body: string, headers: Record<string, string>) => Promise<{ status: number; json: any }>;
  /** Any request (binary bodies, file downloads); `path` starts with /api. */
  send: (method: string, path: string, body: Uint8Array | undefined, headers: Record<string, string>) => Promise<Response>;
  login: (username: string, password: string) => Promise<string>;
  close: () => Promise<void>;
}

export async function startApi(): Promise<Api> {
  const server: Server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

  const call: Api["call"] = async (method, path, body, cookie) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...(cookie ? { cookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, headers: res.headers, json: text ? JSON.parse(text) : null };
  };

  const callRaw: Api["callRaw"] = async (method, path, body, headers) => {
    const res = await fetch(base + path, { method, headers, body });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  };

  const send: Api["send"] = (method, path, body, headers) =>
    fetch(base.replace(/\/api$/, "") + path, { method, headers, body: body && new Uint8Array(body) });

  const login: Api["login"] = async (username, password) => {
    const res = await call("POST", "/auth/login", { username, password });
    expect(res.status).toBe(200);
    return res.headers.get("set-cookie")!.split(";")[0]!;
  };

  const close = () => new Promise<void>((resolve) => server.close(() => resolve()));
  return { call, callRaw, send, login, close };
}
