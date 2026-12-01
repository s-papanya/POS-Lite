// The Lambda entry point must return the session cookie in the Function URL `cookies` array;
// serverless-http alone leaves a single Set-Cookie in `headers`, which broke login on AWS.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "../src/configs/db";
import { handler } from "../src/lambda";
import { createUser, resetDatabase, testPassword } from "./helpers";

const MOM_PASSWORD = testPassword();

function functionUrlEvent(method: string, path: string, body?: unknown, cookies?: string[]) {
  return {
    version: "2.0",
    rawPath: path,
    rawQueryString: "",
    cookies,
    headers: { host: "example.lambda-url.ap-southeast-1.on.aws", ...(body ? { "content-type": "application/json" } : {}) },
    requestContext: { http: { method, path, sourceIp: "203.0.113.1" } },
    body: body ? JSON.stringify(body) : undefined,
    isBase64Encoded: false,
  };
}

beforeAll(async () => {
  await resetDatabase();
  await createUser("mom", MOM_PASSWORD, "member");
});

afterAll(async () => {
  await pool.end();
});

describe("lambda handler", () => {
  it("returns the session cookie in `cookies` and accepts it back", async () => {
    const login = await handler(functionUrlEvent("POST", "/api/auth/login", { username: "mom", password: MOM_PASSWORD }), {});
    expect(login.statusCode).toBe(200);
    expect(login.headers?.["set-cookie"]).toBeUndefined();
    expect(login.cookies).toHaveLength(1);
    expect(login.cookies![0]).toMatch(/^pos_session=.+HttpOnly/i);

    const cookie = login.cookies![0]!.split(";")[0]!;
    const me = await handler(functionUrlEvent("GET", "/api/auth/me", undefined, [cookie]), {});
    expect(me.statusCode).toBe(200);
    expect(JSON.parse(me.body!).user.username).toBe("mom");
  });
});
