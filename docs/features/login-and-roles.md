# Login and roles

Username and password. The session is kept in an httpOnly cookie for 30 days and renewed while in use. There is no sign-up page.

- **Admin**: everything, including managing stores, fixed costs, categories, and user accounts (Settings → ผู้ใช้).
- **Member**: records, edits, and deletes entries, views Today, History, and Reports, and can change their own password.
- The first admin is created from the command line; after that, admins create accounts in the app.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check |
| POST | `/auth/login` · `/auth/logout` | Start or end a session |
| GET | `/auth/me` | Current user (including `role`) |
| POST | `/auth/password` | Change your own password (signs out your other sessions) |
| GET, POST · PATCH `/:id` | `/users` | **Admin.** List, create, and update users (displayName, role, isActive, password) |

Every `/users` endpoint requires an admin (other users get 403). The list also carries
`monthlyPoints`: this month's points for recording sales after the LINE reminder (see
[LINE notifications](line-notifications.md)).

General API rules (auth, dates, money) are in [../api.md](../api.md).
