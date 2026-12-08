# LINE notifications (แจ้งเตือน LINE)

Admin only (Settings → แจ้งเตือน LINE). Sends notifications into LINE chats through the store's own
**LINE Official Account** and the Messaging API. (LINE Notify, the old free service, closed in 2025.)

## What is sent

- **รายการรอตรวจ** (on by default): right after someone saves a typed message (พิมพ์ข้อความ) that left
  items for review, with who sent it, the store, the items and a link to the review page.
- **เตือนให้บันทึก** (off by default): once a day at the chosen hour (e.g. 20:00), lists each store that
  opens that weekday but has **no sales recorded yet** for the day: "ยังไม่มีรายการเลย", or "มีรายจ่ายแล้ว
  แต่ยังไม่มียอดขาย" when only purchases were entered. Nothing is sent when every open store has sales, and
  stores are skipped on their days off: weekly opening days, a day closed with "ปิดร้านวันนี้" on the
  Today page, or a planned holiday (see [Stores](stores.md)). The message says how to mark today closed.
- **สรุปยอดประจำวัน** (off by default): once a day at the chosen hour (Thailand time), the income, total
  cost and profit or loss of every store, the total of all stores, a warning for stores with nothing
  recorded (or "วันหยุด" on that store's day off), and how many items wait for review. It covers either the day it is sent ("วันนี้", e.g. at
  21:00 after closing) or the day before ("เมื่อวาน", e.g. at 07:00).
- **อัปเดตยอดขายแล้ว** (answers เตือนให้บันทึก, same switch): when a store listed in a reminder
  that reached at least one chat later gets sales for that day (a new entry, several rows, an
  approved รอตรวจ item, or an entry edited into sales or onto that day), LINE is told the store, the
  day and who recorded it, and that user gets **+1 คะแนน**: "✅ อัปเดตยอดขายแล้ว: ร้าน… / โดย แม่ +1
  คะแนน (เดือนนี้ 3 คะแนน)". Only the first sales entry per store and day counts. Points count in
  the month they are earned (Thailand time) and show next to each user in Settings → ผู้ใช้.
- **ทดลองส่ง**: a test message, or today's summary right away.

A LINE problem (no quota left, a blocked chat) never fails the action that triggered it; the error is
shown next to that chat in Settings.

## Who receives it

Only chats an admin has switched on. A chat registers itself when a person adds the account as a friend,
the account is invited to a LINE group, or someone writes to it; it then appears in Settings switched
**off**, so a stranger who finds the account never receives sales figures. An admin can also add their own
LINE user ID by hand. A chat that blocks the account or removes it from the group is marked as such.

## Setup

1. Create a LINE Official Account (free plan) at [LINE Official Account Manager](https://manager.line.biz)
   and enable the Messaging API in its settings. Turn off "Auto-reply messages" there.
2. In the [LINE Developers Console](https://developers.line.biz/console/), open the account's channel: copy
   the **Channel secret** (Basic settings) and issue a **Channel access token (long-lived)** (Messaging API).
3. In POS-Lite, Settings → แจ้งเตือน LINE, paste both and press เชื่อมต่อ. The app checks the token with LINE.
4. Copy the **Webhook URL** shown there (`https://<your app>/api/line/webhook`) into the channel's
   Messaging API tab and turn on **Use webhook**.
5. Add the account as a friend (or invite it to the store's LINE group), press รีเฟรช, and tick รับแจ้งเตือน.
6. For the daily summary on AWS, turn on the hourly timer once: [deploy-aws.md](../deploy-aws.md#line-daily-summary-timer).
   On a single server (Lightsail, `npm run dev`) the app runs its own timer every 5 minutes.

The free plan has a monthly message quota (shown in Settings). Each push counts per recipient; replies
to webhook events (the welcome message) are free.

## Security

- The channel secret and access token are stored in the database, are never sent back to the browser, and
  never appear in the activity log. Disconnecting deletes them and every registered chat.
- The webhook accepts only requests signed with the channel secret (`X-Line-Signature`, HMAC-SHA256).
- Connecting, disconnecting, notification settings and switching a chat on or off are in the activity log.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/line/webhook` | **Public, signed by LINE.** Registers chats (follow, join, first message) and marks those that leave |
| GET | `/line` | **Admin.** Connection status, notification settings and chats (never the keys) |
| PUT · DELETE | `/line/connection` | **Admin.** Connect (`channelSecret`, `channelAccessToken`, `appUrl`) or disconnect |
| PUT | `/line/settings` | **Admin.** `notifyPending`, `dailySummary`, `summaryHour` (0–23), `summaryDay` (`today`/`yesterday`), `reminder`, `reminderHour` (0–23), `appUrl` |
| POST · PATCH, DELETE `/:id` | `/line/recipients` | **Admin.** Add a chat by LINE id (`lineId`); switch on/off (`isEnabled`); remove |
| POST | `/line/test` · `/line/daily-summary` | **Admin.** Send a test message, or today's summary now |
| GET | `/line/quota` | **Admin.** Messages used this month and the plan's limit |

`appUrl` is the app's address as the admin's browser sees it, used for links inside messages.

The daily summary runs from `runScheduledTasks()` in `line.service.ts`: on a server every 5 minutes
(`src/index.ts`), on AWS every hour from EventBridge Scheduler, which invokes the Lambda with
`{"task": "scheduled-tasks"}` (`src/lambda.ts`, `infra/terraform/schedule.tf`). It sends once per Thailand
day, at or after the chosen hour, so extra or missed runs are harmless. The reminder works the same way:
it is checked once a day at its hour, and what was recorded by then decides whether anything is sent.

General API rules (auth, dates, money) are in [../api.md](../api.md).
