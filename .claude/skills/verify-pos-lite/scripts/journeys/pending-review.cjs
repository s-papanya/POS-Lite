#!/usr/bin/env node
// Journey: รายการรอตรวจ. Admin types two unknown words via quick entry, opens the review page from the
// Today banner, approves one with "remember" (→ transaction + learned word), dismisses the other, proves
// the learned word files the next message automatically, then forgets the word.
const v = require('../lib.cjs');

v.run('pending-review', async ({ page, step, shot, sql, login, selectStore, nav, quickEntry }) => {
  const t = v.tag();
  const keep = `ผักชี${t}`; // letters only: digits would be read as a price
  const drop = `ของแถม${t}`;
  const [[storeId]] = sql(`SELECT id FROM stores WHERE name = '${v.STORES.a}'`);
  const [[catId]] = sql(`SELECT id FROM categories WHERE name = 'วัตถุดิบ' AND parent_id IS NULL`);
  const baseTx = v.maxId('transactions');
  const baseItem = v.maxId('quick_entry_items');
  step(`baseline: tx=${baseTx} item=${baseItem}; words "${keep}", "${drop}"`);

  await login('admin');
  await selectStore(v.STORES.a);
  await quickEntry(`${keep} 50 บาท ${drop} 20 บาท`, 'รอผู้ดูแลตรวจ 2 รายการ');
  v.expectEqual(v.maxId('transactions'), baseTx, 'nothing recorded for unknown words');

  // pr-list via the Today banner
  await nav('วันนี้');
  await page.getByText(/มี \d+ รายการรอตรวจ/).waitFor();
  await page.getByRole('link', { name: /ตรวจ →/ }).click();
  await page.waitForURL('**/pending');
  const keepCard = page.locator('section', { hasText: `ส่วนนี้: ${keep} 50 บาท` });
  const dropCard = page.locator('section', { hasText: `ส่วนนี้: ${drop} 20 บาท` });
  await keepCard.waitFor();
  await dropCard.waitFor();
  await keepCard.getByText(`${v.STORES.a}`).first().waitFor();
  await shot('pending-list');

  // pr-approve + pr-remember
  await keepCard.getByRole('button', { name: 'วัตถุดิบ', exact: true }).click();
  const remember = keepCard.getByRole('checkbox');
  v.expectEqual(await remember.isChecked(), true, 'remember checked by default');
  await keepCard.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await keepCard.waitFor({ state: 'detached' });
  const approved = sql(`SELECT i.status, t.kind, t.amount, t.category_id, t.store_id FROM quick_entry_items i JOIN transactions t ON t.id = i.transaction_id
                        WHERE i.id > ${baseItem} AND i.name = '${keep}'`);
  step(`approved: ${JSON.stringify(approved)}`);
  v.expectEqual(approved, [['recorded', 'expense', '50.00', catId, storeId]], 'approved item → transaction');
  v.expectEqual(sql(`SELECT category_id FROM category_keywords WHERE keyword = '${keep}'`), [[catId]], 'learned word');

  // pr-dismiss
  page.once('dialog', (d) => d.accept());
  await dropCard.getByRole('button', { name: 'ไม่บันทึก' }).click();
  await dropCard.waitFor({ state: 'detached' });
  v.expectEqual(sql(`SELECT status, transaction_id FROM quick_entry_items WHERE id > ${baseItem} AND name = '${drop}'`), [['dismissed', '']], 'dismissed item');
  v.expectEqual(v.maxId('transactions') - baseTx, 1, 'only the approved item created a transaction');
  step('dismissed: no transaction');
  await shot('after-review');

  // learned word now files automatically
  await nav('บันทึก');
  await page.getByRole('button', { name: 'พิมพ์ข้อความ' }).click();
  await page.getByLabel('พิมพ์สิ่งที่ซื้อหรือขายวันนี้').fill(`${keep} 30 บาท`);
  await page.getByText('✓ วัตถุดิบ').waitFor();
  step(`"${keep} 30 บาท" now previews as ✓ วัตถุดิบ`);
  await shot('learned-preview');
  await page.getByLabel('พิมพ์สิ่งที่ซื้อหรือขายวันนี้').fill('');

  // pr-keywords: forget the word
  await nav('ตั้งค่า');
  await page.getByRole('link', { name: /รายการรอตรวจ/ }).click();
  await page.getByText(/คำที่จำไว้/).click();
  const kwRow = page.locator('li', { hasText: keep });
  await kwRow.waitFor();
  page.once('dialog', (d) => d.accept());
  await kwRow.getByRole('button', { name: 'ลบ' }).click();
  await kwRow.waitFor({ state: 'detached' });
  v.expectEqual(sql(`SELECT count(*) FROM category_keywords WHERE keyword = '${keep}'`)[0][0], '0', 'word forgotten');
  step('learned word removed');
  await shot('keyword-removed');
});
