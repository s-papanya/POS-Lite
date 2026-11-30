// Creates a login, or resets an existing one (which also logs it out everywhere).
// Usage: npm run user:create -- [--admin] <username> [display name]
// Without --admin the account is a member (can record entries and view reports).
// The password is asked for interactively so it does not end up in shell history.
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { pool } from "../configs/db";
import { createOrReset } from "../services/users.service";

async function main() {
  const args = process.argv.slice(2);
  const isAdmin = args.includes("--admin");
  const [username, ...nameParts] = args.filter((a) => a !== "--admin");
  if (!username) {
    console.error("Usage: npm run user:create -- [--admin] <username> [display name]");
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

  const role = isAdmin ? "admin" : "member";
  const result = await createOrReset(username, password, displayName, role);
  const login = username.trim().toLowerCase();
  console.log(`${result.created ? "created" : "reset"} ${role} "${login}"`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
