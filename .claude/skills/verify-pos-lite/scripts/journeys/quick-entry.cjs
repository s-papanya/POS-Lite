#!/usr/bin/env node
// Journey: Record page → พิมพ์ข้อความ. Admin types one Thai message with 3 items; 2 are recognised and
// recorded at once, 1 (unknown word) waits in รายการรอตรวจ. Proves preview, save, Today totals,
// pending banner, and the DB rows (transactions, quick_entry_items, audit_logs).
const v = require('../lib.cjs');

const MESSAGE = 'ขายได้ 3000 บาท แก๊ส 400 บาท ผักชี 50 บาท';

v.run('quick-entry', async ({ page, step, shot, sql, login, selectStore, nav }) => {
  const today = v.todayBangkok();
  const [[storeId]] = sql(`SELECT id FROM stores WHERE name = '${v.STORES.a}'`);
  const maxTx = Number(sql('SELECT coalesce(max(id),0) FROM transactions')[0][0]);
  const maxItem = Number(sql('SELECT coalesce(max(id),0) FROM quick_entry_items')[0][0]);
  step(`baseline: store A id=${storeId}, max transaction id=${maxTx}, max quick item id=${maxItem}, today=${today}`);

  await login('admin');
  await selectStore(v.STORES.a);
  await nav('บันทึก');
  await page.getByRole('button', { name: 'พิมพ์ข้อความ' }).click();
  await page.getByLabel('พิมพ์สิ่งที่ซื้อหรือขายวันนี้').fill(MESSAGE);
  step(`typed: ${MESSAGE}`);

  // Live preview (debounced 400 ms): two ✓ rows, one ⏳ row.
  await page.getByText('✓ ยอดขาย').waitFor();
  await page.getByText('✓ ค่าแก๊ส').waitFor();
  await page.getByText('⏳ รอผู้ดูแลตรวจ · ไม่รู้หมวด').waitFor();
  await page.getByText('รายจ่ายที่จะบันทึกทันที 400 บาท · รอตรวจ 1 รายการ').waitFor();
  await shot('preview');

  await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await page.getByText('บันทึกแล้ว 2 รายการ · รอผู้ดูแลตรวจ 1 รายการ').waitFor();
  await shot('saved');

  // Side effects in the DB.
  const tx = sql(`SELECT t.kind, c.name, t.amount, t.store_id, t.date FROM transactions t JOIN categories c ON c.id = t.category_id
                  WHERE t.id > ${maxTx} ORDER BY t.id`);
  step(`new transactions: ${JSON.stringify(tx)}`);
  v.expectEqual(tx, [['income', 'ยอดขาย', '3000.00', storeId, today], ['expense', 'ค่าแก๊ส', '400.00', storeId, today]], 'new transactions');
  const items = sql(`SELECT name, status, amount FROM quick_entry_items WHERE id > ${maxItem} ORDER BY position`);
  step(`new quick_entry_items: ${JSON.stringify(items)}`);
  v.expectEqual(items.map((i) => i[0]), ['ขายได้', 'แก๊ส', 'ผักชี'], 'quick item names');
  v.expectEqual(items.find((i) => i[0] === 'ผักชี')[1], 'pending', 'ผักชี status');
  const audit = sql(`SELECT count(*) FROM audit_logs WHERE entity = 'transaction' AND action = 'create' AND entity_id > ${maxTx}`);
  step(`audit_logs creates for new transactions: ${audit[0][0]}`);
  v.expectEqual(audit[0][0], '2', 'audit log rows');

  // Today page reflects the DB totals for store A and shows the pending banner.
  const [[income, expense]] = sql(`SELECT coalesce(sum(amount) FILTER (WHERE kind='income'),0), coalesce(sum(amount) FILTER (WHERE kind='expense'),0)
                                  FROM transactions WHERE store_id = ${storeId} AND date = '${today}'`);
  await nav('วันนี้');
  const fmt = (n) => new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 }).format(Number(n));
  const incomeCard = page.locator('section', { hasText: 'รายรับ' }).first();
  await incomeCard.getByText(fmt(income), { exact: true }).waitFor();
  await page.getByText(`จ่ายจริง ${fmt(expense)}`).waitFor();
  const pending = sql(`SELECT count(*) FROM quick_entry_items WHERE status = 'pending'`)[0][0];
  await page.getByText(`มี ${pending} รายการรอตรวจ`).waitFor();
  step(`Today shows income ${fmt(income)}, expense ${fmt(expense)}, pending banner ${pending}`);
  await shot('today');
});
