// AWS Lambda entry point: runs the same Express app behind a Lambda Function URL.
// Bundled by `npm run build:lambda` into dist-lambda/index.js (see infra/terraform).
import serverless from "serverless-http";
import { app } from "./app";

const expressHandler = serverless(app);

interface FunctionUrlResult {
  statusCode: number;
  headers?: Record<string, string | string[]>;
  cookies?: string[];
  body?: string;
  isBase64Encoded?: boolean;
}

/**
 * Function URLs (payload v2) return cookies through the `cookies` array. serverless-http leaves a
 * single Set-Cookie in `headers`, so move it to make sure the session cookie reaches the browser.
 */
export async function handler(event: unknown, context: unknown): Promise<FunctionUrlResult> {
  const result = (await expressHandler(event as never, context as never)) as FunctionUrlResult;
  const setCookie = result.headers?.["set-cookie"];
  if (setCookie && result.headers) {
    result.cookies = [...(result.cookies ?? []), ...(Array.isArray(setCookie) ? setCookie : [setCookie])];
    delete result.headers["set-cookie"];
  }
  return result;
}
