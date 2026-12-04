import "dotenv/config";
import { app } from "./app";
import { env } from "./configs/env";
import { runScheduledTasks } from "./services/line.service";

app.listen(env.port, () => {
  console.log(`Server running at http://localhost:${env.port}`);
});

// The daily LINE summary: check every 5 minutes (it is sent once a day, at the hour chosen in the
// app). On AWS there is no long-running server; EventBridge Scheduler calls the Lambda instead.
const SCHEDULE_EVERY_MS = 5 * 60 * 1000;
setInterval(() => {
  runScheduledTasks().catch((err: unknown) => console.error("scheduled LINE tasks failed", err));
}, SCHEDULE_EVERY_MS).unref();
