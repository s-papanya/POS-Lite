import type { Request } from "express";
import { env } from "../configs/env";

/**
 * The caller's IP address. Behind CloudFront (CLIENT_IP_HEADER=cloudfront-viewer-address) the
 * header holds "ip:port"; it can be trusted because the origin only accepts requests carrying
 * CloudFront's secret header. Otherwise falls back to Express's req.ip (see TRUST_PROXY).
 */
export function clientIp(req: Request): string {
  if (env.clientIpHeader) {
    const value = req.get(env.clientIpHeader);
    if (value) return value.replace(/:\d+$/, "");
  }
  return req.ip ?? "unknown";
}
