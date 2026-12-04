# LINE notifications (แจ้งเตือน LINE)

Admin-only page (ตั้งค่า → แจ้งเตือน LINE) to connect the store's LINE Official Account, choose which registered chats receive notifications, and set the pending-items alert and the daily summary (hour, today or yesterday). Members see no card and get 403 from `/api/line`.

## Sub-features

- Setup guide, Webhook URL with copy button, connect with Channel secret + access token (checked with LINE).
- Chats list: switch รับแจ้งเตือน on/off, chats that left are disabled, remove, add by User ID.
- แจ้งเตือนอะไรบ้าง: pending items, daily summary hour and day; warning while no timer has run.
- ทดลองส่ง and the monthly quota; disconnect.

## How to get to it (user POV)

Log in as admin → ตั้งค่า → card แจ้งเตือน LINE → `/line`.

## Driving it with Playwright (lib.cjs)

- Journey: `scripts/journeys/line-notifications.cjs`.
- LINE's API cannot be reached from the throwaway stack: connecting with made-up keys must show `ติดต่อ LINE ไม่ได้ กรุณาลองใหม่` and save nothing. The connected state is then **seeded with psql** into `line_settings` / `line_recipients` (a fake token); that is a precondition, not proof of connecting.
- Not verifiable here: a real connection, webhook registration from LINE, and actually delivered messages (ทดลองส่ง, pending alert, daily summary). Those are covered by `apps/backend/test/line.test.ts` against a fake LINE API.

## Gotchas

- The journey clears `line_settings` and `line_recipients` at its start.
- Disconnect asks `window.confirm`: register `page.once('dialog', d => d.accept())` first.
