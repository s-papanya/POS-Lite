# Login and roles

Username/password login with a 30-day httpOnly session cookie; no sign-up. Admins manage stores, categories, fixed costs, users and see the activity log and pending review; members record, edit, delete entries and view Today/History/Reports and change their own password.

## Sub-features

- `au-login` correct credentials land on Today (bottom nav visible); wrong ones show an error and stay on the login form.
- `au-member-limits` member sees no admin-only cards in Settings; admin endpoints return 403.
- `au-stores` admin adds (`ชื่อร้านใหม่` + `เพิ่มร้าน`), renames (`แก้ชื่อ`, prompt), closes/reopens (`ปิดร้าน`/`เปิดร้าน`, confirm) stores.
- `au-users` admin adds a user in `ผู้ใช้` (ชื่อผู้ใช้ (ใช้ล็อกอิน), ชื่อที่แสดง, รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)).
- `au-activity` admin activity log (บันทึกกิจกรรม, `/activity`) lists creates/updates/deletes with who and before → after.
- `au-store-select` header `เลือกร้าน` choice persists across reloads on the device.

## How to get to it (user POV)

- Any URL while signed out shows the login form (`ชื่อผู้ใช้`, `รหัสผ่าน`, `เข้าสู่ระบบ`).
- `ตั้งค่า` → cards `ร้านค้า`, `ผู้ใช้`, activity log link.

## Driving it with Playwright (lib.cjs)

Preconditions: baseline stack.

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/auth-roles.cjs` → `RESULT: PASS`. Wrong password → `ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง`; admin creates a member (`+ เพิ่มผู้ใช้`, `ผู้ใช้ทั่วไป`, `สร้างบัญชี`); adds, renames and closes a fresh store; header choice survives reload; บันทึกกิจกรรม shows the store and `audit_logs` has create/update/update; `ออกจากระบบ`, then the new member logs in, sees no ผู้ใช้/ร้านค้า/ค่าใช้จ่ายประจำ or admin links, and `GET /api/users` → 403.

- **Login.** `login('admin')` → nav link `วันนี้` visible. Wrong password: fill `รหัสผ่าน` with `wrong-pass`, click `เข้าสู่ระบบ` → error text, still on form.
- **Member limits.** `login('member')`; `nav('ตั้งค่า')` → no `ผู้ใช้` card; `curl -b <member jar> $BASE_URL/api/users` → 403.
- **Add store.** Admin: `nav('ตั้งค่า')`; `getByPlaceholder('ชื่อร้านใหม่').fill('ร้าน verify C')`; `getByRole('button', { name: 'เพิ่มร้าน' }).click()`; row appears; header select has the option; `stores` row + `audit_logs` create.
- **Close store.** `page.once('dialog', d => d.accept())`; click `ปิดร้าน` on that row → name struck through; header option shows `(ปิดแล้ว)`.

## Gotchas

- Failed logins are rate-limited in memory per process; many wrong attempts in one run can lock the verify user until `verify.sh down`/`up`.
- บันทึกกิจกรรม follows the header store filter; switch to `ทุกร้าน` before looking for store/user events.
- Closing `ร้านทดสอบ A`/`B` breaks other journeys' preconditions; create a fresh store for close/rename proofs.
- `user:create` resets password and signs the user out everywhere; `verify.sh up` re-runs it, so existing browser sessions for verify users end after a re-`up`.
