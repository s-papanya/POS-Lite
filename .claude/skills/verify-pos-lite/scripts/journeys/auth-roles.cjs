#!/usr/bin/env node
// Journey: login and roles. Wrong password is refused; admin creates a member account, adds, renames and
// closes a store (header shows "(ปิดแล้ว)", choice survives a reload), sees it in บันทึกกิจกรรม; then the
// new member logs in through the form, sees no admin settings, and gets 403 from an admin endpoint.
const v = require('../lib.cjs');

v.run('auth-roles', async ({ page, step, shot, sql, login, selectStore, nav, addStore }) => {
  const t = v.tag();
  const newUser = `verify_u_${t}`;
  const newPass = `pw-${t}-123`;
  const storeName = `ร้าน au ${t}`;
  const renamed = `ร้าน au ${t} ใหม่`;

  // au-login (wrong password)
  await page.goto(v.BASE_URL + '/');
  await page.getByLabel('ชื่อผู้ใช้').fill(v.USERS.admin);
  await page.getByLabel('รหัสผ่าน').fill('wrong-pass');
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  await page.getByRole('alert').getByText('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง').waitFor();
  v.expectEqual(await page.getByRole('navigation').count(), 0, 'still on login form');
  step('wrong password refused');
  await shot('wrong-password');

  // au-login (admin) + au-users
  await login('admin');
  await nav('ตั้งค่า');
  const users = page.locator('section', { has: page.getByRole('heading', { name: 'ผู้ใช้' }) });
  await users.getByRole('button', { name: '+ เพิ่มผู้ใช้' }).click();
  await users.getByLabel('ชื่อผู้ใช้ (ใช้ล็อกอิน)').fill(newUser);
  await users.getByLabel('ชื่อที่แสดง').fill(`ทดสอบ ${t}`);
  await users.getByLabel('รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)').fill(newPass);
  await users.getByRole('button', { name: 'ผู้ใช้ทั่วไป' }).click();
  await users.getByRole('button', { name: 'สร้างบัญชี' }).click();
  await users.getByText(`${newUser} · `).waitFor();
  v.expectEqual(sql(`SELECT role, is_active FROM users WHERE username = '${newUser}'`), [['member', 't']], 'new user row');
  step(`created member ${newUser}`);

  // au-stores: add, rename (prompt), close (confirm)
  const storeId = await addStore(storeName);
  const stores = page.locator('section', { has: page.getByRole('heading', { name: 'ร้านค้า' }) });
  page.once('dialog', (d) => d.accept(renamed));
  await stores.locator('li', { hasText: storeName }).getByRole('button', { name: 'แก้ชื่อ' }).click();
  await stores.locator('li', { hasText: renamed }).waitFor();
  page.once('dialog', (d) => d.accept());
  await stores.locator('li', { hasText: renamed }).getByRole('button', { name: 'ปิดร้าน' }).click();
  await stores.locator('li', { hasText: renamed }).getByRole('button', { name: 'เปิดร้าน' }).waitFor();
  v.expectEqual(sql(`SELECT name, is_active FROM stores WHERE id = ${storeId}`), [[renamed, 'f']], 'store renamed + closed');
  const header = page.getByRole('banner').getByLabel('เลือกร้าน');
  await header.locator('option', { hasText: `${renamed} (ปิดแล้ว)` }).waitFor({ state: 'attached' });
  step(`store ${storeId}: added, renamed to "${renamed}", closed; header shows (ปิดแล้ว)`);
  await shot('stores');

  // au-store-select persists across reload
  await selectStore(v.STORES.b);
  await page.reload();
  await page.getByRole('navigation').waitFor();
  v.expectEqual(await header.locator('option:checked').innerText(), v.STORES.b, 'header selection after reload');
  step('header store choice survived reload');

  // au-activity (the log follows the header store filter, so look at all stores)
  await selectStore('ทุกร้าน');
  await nav('ตั้งค่า');
  await page.getByRole('link', { name: /บันทึกกิจกรรม/ }).click();
  await page.getByRole('heading', { name: 'บันทึกกิจกรรม' }).waitFor();
  await page.getByRole('main').getByText(`ร้าน "${renamed}"`).first().waitFor();
  const audit = sql(`SELECT action FROM audit_logs WHERE entity = 'store' AND entity_id = ${storeId} ORDER BY id`);
  step(`store audit actions: ${JSON.stringify(audit)}`);
  v.expectEqual(audit.map((r) => r[0]), ['create', 'update', 'update'], 'store audit rows');
  await shot('activity');

  // logout → login as the new member
  await nav('ตั้งค่า');
  await page.getByRole('button', { name: 'ออกจากระบบ' }).click();
  await page.getByLabel('ชื่อผู้ใช้').fill(newUser);
  await page.getByLabel('รหัสผ่าน').fill(newPass);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  await page.getByRole('navigation').waitFor();
  await nav('ตั้งค่า');
  await page.getByText(`ทดสอบ ${t}`).waitFor();
  for (const heading of ['ผู้ใช้', 'ร้านค้า', 'ค่าใช้จ่ายประจำ']) {
    v.expectEqual(await page.getByRole('heading', { name: heading, exact: true }).count(), 0, `member sees no "${heading}"`);
  }
  v.expectEqual(await page.getByRole('link', { name: /รายการรอตรวจ|บันทึกกิจกรรม/ }).count(), 0, 'member sees no admin links');
  const res = await page.request.get(v.BASE_URL + '/api/users');
  v.expectEqual(res.status(), 403, 'member GET /api/users');
  step('member: no admin settings, /api/users → 403');
  await shot('member-settings');
});
