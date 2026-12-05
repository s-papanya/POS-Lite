# Days off (ปิดร้านวันนี้ / วันหยุดพิเศษ)

Each store is open on its weekly opening days unless a closure covers the day. On the Today page anyone can close a store for the day shown ("ปิดร้านวันนี้") and undo it; admins plan holidays for one or all stores in Settings → วันหยุดพิเศษ. Closed days get no LINE reminder to record and show "วันหยุด" in the daily summary; entries can still be recorded.

## Sub-features

- Today page status per store: เปิด / ปิด (with note or range) / หยุดประจำ (weekly schedule).
- ปิดร้านวันนี้ and ยกเลิก (ร้านเปิด); reopening a range asks to confirm.
- Settings → วันหยุดพิเศษ: store or ทุกร้าน, date range, note; list of coming closures with ลบ.

## How to get to it (user POV)

Bottom nav วันนี้ (status rows under the pending banner); admin: ตั้งค่า → card วันหยุดพิเศษ.

## Driving it with Playwright (lib.cjs)

- Journey: `scripts/journeys/store-closures.cjs` (member on Today, admin in Settings).
- Today rows are `<li>` in main: `main.locator('li', { hasText: storeName })`, texts start with `🟢` / `🌙`.
- The reminder and summary effects are covered by `apps/backend/test/storeClosures.test.ts`.

## Gotchas

- Store names also appear in hidden header `<option>`s: scope to `getByRole('main')` or the card.
- The holiday is set ~60 days ahead: the card lists only the coming year, and it must never be other journeys' "today".
