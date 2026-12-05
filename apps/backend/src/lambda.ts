// AWS Lambda entry point: runs the same Express app behind a Lambda Function URL.
// Bundled by `npm run build:lambda` into dist-lambda/index.js (see infra/terraform).
import serverless from "serverless-http";

type ExpressHandler = ReturnType<typeof serverless>;

interface FunctionUrlResult {
  statusCode: number;
  headers?: Record<string, string | string[]>;
  cookies?: string[];
  body?: string;
  isBase64Encoded?: boolean;
}

/**
 * Runs once per Lambda instance (cold start). The database URL is read from SSM Parameter Store
 * (DATABASE_URL_SSM_PARAM) so it never appears in Terraform state or the function configuration.
 * The app is imported only afterwards, because its config reads process.env when first loaded.
 */
async function init(): Promise<ExpressHandler> {
  const parameterName = process.env.DATABASE_URL_SSM_PARAM;
  if (parameterName && !process.env.DATABASE_URL) {
    // Provided by the Lambda Node.js runtime; not bundled.
    const { SSMClient, GetParameterCommand } = await import("@aws-sdk/client-ssm");
    const { Parameter } = await new SSMClient({}).send(
      new GetParameterCommand({ Name: parameterName, WithDecryption: true }),
    );
    if (!Parameter?.Value) throw new Error(`SSM parameter ${parameterName} is empty`);
    process.env.DATABASE_URL = Parameter.Value;
  }
  const { app } = await import("./app.js");
  return serverless(app);
}

let ready: Promise<ExpressHandler> | undefined;

/** The payload EventBridge Scheduler sends every hour (infra/terraform/schedule.tf). */
export const SCHEDULED_TASKS_EVENT = { task: "scheduled-tasks" } as const;

const isScheduledEvent = (event: unknown) =>
  typeof event === "object" && event !== null && (event as { task?: unknown }).task === SCHEDULED_TASKS_EVENT.task;

export async function handler(event: unknown, context: unknown): Promise<FunctionUrlResult> {
  // Retry initialisation on the next request if it failed (e.g. a transient SSM error).
  ready ??= init().catch((err: unknown) => {
    ready = undefined;
    throw err;
  });
  const expressHandler = await ready;

  // Not an HTTP request: the hourly timer for the daily LINE summary. Only callers with IAM
  // permission to invoke the function directly (the scheduler) can send this; the public
  // function URL always delivers HTTP events.
  if (isScheduledEvent(event)) {
    const { runScheduledTasks } = await import("./services/line.service.js");
    const result = await runScheduledTasks();
    console.log("scheduled tasks", JSON.stringify(result));
    return { statusCode: 200, body: JSON.stringify(result) };
  }

  const result = (await expressHandler(event as never, context as never)) as FunctionUrlResult;

  // Function URLs (payload v2) return cookies through the `cookies` array. serverless-http leaves
  // a single Set-Cookie in `headers`, so move it to make sure the session cookie reaches the browser.
  const setCookie = result.headers?.["set-cookie"];
  if (setCookie && result.headers) {
    result.cookies = [...(result.cookies ?? []), ...(Array.isArray(setCookie) ? setCookie : [setCookie])];
    delete result.headers["set-cookie"];
  }
  return result;
}
