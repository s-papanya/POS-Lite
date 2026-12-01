/** Connection string of the throwaway test database. Its name must end in "_test". */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://pos_lite:pos_lite@localhost:5432/pos_lite_test";

/** Refuses anything but a *_test database, so a wrong URL can never wipe real data. */
export function assertTestDatabase(url: string): string {
  const name = new URL(url).pathname.slice(1);
  if (!name.endsWith("_test")) {
    throw new Error(`Refusing to run tests against database "${name}": its name must end in "_test".`);
  }
  return name;
}
