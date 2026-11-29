// Creates a login, or resets the password of an existing one (which also logs it out everywhere).
// Usage: npm run user:create -- <username> [display name]
// The password is asked for interactively so it does not end up in shell history.
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { pool } from "../configs/db";
import { createOrResetUser } from "../services/auth.service";

async function main() {
  const [username, ...nameParts] = process.argv.slice(2);
  if (!username) {
    console.error("Usage: npm run user:create -- <username> [display name]");
    process.exit(1);
  }
  const displayName = nameParts.join(" ") || username;

  // POS_LITE_PASSWORD allows non-interactive use (e.g. scripted setup).
  let password = process.env.POS_LITE_PASSWORD ?? "";
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question("Password (at least 6 characters): ");
    rl.close();
  }
  if (password.length < 6) {
    console.error("Password must be at least 6 characters");
    process.exit(1);
  }

  const result = await createOrResetUser(username, password, displayName);
  const login = username.trim().toLowerCase();
  console.log(result.created ? `created user "${login}"` : `reset password for "${login}"`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
