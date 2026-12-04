#!/usr/bin/env node
// Journey: days off. A member closes store A for today on the Today page and undoes it; an admin
// plans a holiday for all stores in Settings → วันหยุดพิเศษ and deletes it. Checks store_closures and
// the activity log.
const v = require('../lib.cjs');

v.run('store-closures', async ({ page, step, shot, sql, login, selectStore, nav }) => {
  const today = v.todayBangkok();
  const [[storeA]] = sql(`SELECT id FROM stores WHERE name = '${v.STORES.a}'`);
  const base = v.maxId('store_closures');
  const baseAudit = v.maxId('audit_logs');

  await login('member');
  await selectStore(v.STORES.a);
  await nav('วันนี้');
  const main = page.getByRole('main');
  const row = main.locator('li', { hasText: v.STORES.a });
  await row.getByText(`🟢 ${v.STORES.a} เปิด`).waitFor();
  await shot('open');

  await row.getByRole('button', { name: 'ปิดร้านวันนี้' }).click();
  await row.getByText(`🌙 ${v.STORES.a} ปิด`).waitFor();
  const created = sql(`SELECT store_id, start_date, end_date FROM store_closures WHERE id > ${base}`);
  v.expectEqual(created, [[storeA, today, today]], 'one closure for today');
  step('member closed store A for today');
  await shot('closed');

  await row.getByRole('button', { name: 'ยกเลิก (ร้านเปิด)' }).click();
  await row.getByText(`🟢 ${v.STORES.a} เปิด`).waitFor();
  v.expectEqual(sql(`SELECT count(*) FROM store_closures WHERE id > ${base}`), [['0']], 'closure removed');
  step('member reopened it');

  // Admin: a holiday for all stores.
  await page.context().clearCookies();
  await login('admin');
  await nav('ตั้งค่า');
  const card = page.locator('section', { has: page.getByRole('heading', { name: 'วันหยุดพิเศษ' }) });
  // ~2 months ahead: inside the card's one-year list, never "today" for other journeys.
  const plus = (days) => new Date(Date.parse(`${today}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
  const start = plus(60);
  const end = plus(62);
  const note = `สงกรานต์ ${v.tag()}`;
  await card.getByLabel('ตั้งแต่').fill(start);
  await card.getByLabel('ถึง').fill(end);
  await card.getByLabel('หมายเหตุ (ไม่บังคับ)').fill(note);
  await shot('holiday-form');
  await card.getByRole('button', { name: 'เพิ่มวันหยุด' }).click();
  await card.getByText(`${v.STORES.b} · ${note}`).waitFor();
  const holiday = sql(`SELECT count(*), min(start_date), max(end_date) FROM store_closures WHERE id > ${base} AND note = '${note}'`);
  const activeStores = sql(`SELECT count(*) FROM stores WHERE is_active`)[0][0];
  v.expectEqual(holiday, [[activeStores, start, end]], 'one closure per active store');
  step(`holiday added for ${activeStores} stores`);
  await shot('holiday-listed');

  const rowB = card.locator('li', { hasText: `${v.STORES.b} · ${note}` });
  page.once('dialog', (d) => d.accept());
  await rowB.getByRole('button', { name: 'ลบ' }).click();
  await rowB.waitFor({ state: 'detached' });
  v.expectEqual(sql(`SELECT count(*) FROM store_closures WHERE note = '${note}'`), [[String(activeStores - 1)]], 'one holiday row deleted');
  step('deleted the holiday for store B');

  const audit = sql(`SELECT action FROM audit_logs WHERE id > ${baseAudit} AND entity = 'store' ORDER BY id`).map((r) => r[0]);
  v.expectEqual(audit.filter((a) => a === 'delete').length, 2, 'reopen + delete are logged');
  step(`audit actions: ${audit.join(', ')}`);
});
