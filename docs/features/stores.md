# Stores

Add, rename, close, and reopen stores. A header selector switches between one store and **all stores combined**, and the choice is remembered on the device.

## Opening days (วันเปิด)

Each store has the weekdays it normally opens (every day by default), set with the day buttons under its
name in Settings → ร้านค้า. They are used only by the LINE "forgot to record" reminder and the daily
summary, so nobody is reminded on a day off. They do **not** change any numbers:

- Entries can be recorded on any day, including days off (e.g. buying stock on Sunday for Monday).
- For fixed costs and reports, a day counts as open when it has **income**, not by this setting. A purchase
  on a day off is that day's cost (the day shows a loss, the month total is unchanged) and does not charge
  per-day wages marked "เฉพาะวันที่เปิดร้าน".

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST · PATCH `/:id` | `/stores` | List (`?includeInactive=true`), create, update (name, note, isActive, openWeekdays: 0 = Sunday … 6 = Saturday) |

Writes require an admin (other users get 403).

General API rules (auth, dates, money) are in [../api.md](../api.md).
