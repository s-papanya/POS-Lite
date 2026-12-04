# Stores

Add, rename, close, and reopen stores. A header selector switches between one store and **all stores combined**, and the choice is remembered on the device.

## Opening days (วันเปิด) and days off (วันหยุดพิเศษ)

A store is open on a day when the weekday is one of its **opening days** and no **closure** covers it:

- **Opening days**: the weekdays it normally opens (every day by default), set with the day buttons under
  its name in Settings → ร้านค้า (admin).
- **ปิดร้านวันนี้**: the Today page shows each store's status for the day shown, with a button to close the
  store for that day and to undo it. Anyone logged in can do this (the person at the store knows).
- **วันหยุดพิเศษ**: Settings → วันหยุดพิเศษ (admin) plans a day or a range for one store or all stores,
  e.g. Songkran, and lists the coming ones.

Closing and reopening are in the activity log. Open days decide only the LINE "forgot to record" reminder
and the daily summary ("วันหยุด" instead of a warning), so nobody is reminded on a day off. They do **not**
change any numbers:

- Entries can be recorded on any day, including days off (e.g. buying stock on Sunday for Monday).
- For fixed costs and reports, a day counts as open when it has **income**, not by this setting. A purchase
  on a day off is that day's cost (the day shows a loss, the month total is unchanged) and does not charge
  per-day wages marked "เฉพาะวันที่เปิดร้าน".

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST · PATCH `/:id` | `/stores` | List (`?includeInactive=true`), create, update (name, note, isActive, openWeekdays: 0 = Sunday … 6 = Saturday) |

Writes require an admin (other users get 403).

| GET · POST · DELETE `/:id` | `/store-closures` | Closures overlapping `?from&to[&storeId]`; close (`storeIds`, `startDate`, `endDate`, `note`), one row per store; reopen. Any logged-in user |

General API rules (auth, dates, money) are in [../api.md](../api.md).
