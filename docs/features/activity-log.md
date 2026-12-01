# Activity log

Admin only (Settings → บันทึกกิจกรรม). Every create, update and delete of entries, fixed costs, stores, categories and users, with who, when, and the before → after values. Each entry also shows who recorded it and when, and who last edited it. Passwords are never logged.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/audit-logs?from&to[&userId&entity&entityId&storeId&limit]` | **Admin.** Activity log, newest first (dates in Thailand time) |

General API rules (auth, dates, money) are in [../api.md](../api.md).
