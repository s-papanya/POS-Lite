#!/usr/bin/env node
// Journey: Record page → กรอกทีละรายการ. Validation errors, save an expense with details, find it in
// History, edit the amount, then delete it. Checks transactions + audit_logs (create/update/delete).
const v = require('../lib.cjs');

v.run('record-entry', async ({ page, step, shot, sql, login, selectStore, nav }) => {
  const note = `verify ${v.tag()}`;
  const [[storeId]] = sql(`SELECT id FROM stores WHERE name = '${v.STORES.a}'`);
  const baseTx = v.maxId('transactions');
  step(`baseline: max transaction id=${baseTx}, note="${note}"`);

  await login('member'); // members can record, edit and delete
  await selectStore(v.STORES.a);
  await nav('บันทึก');
  await page.getByRole('button', { name: 'กรอกทีละรายการ' }).click();
  await page.getByRole('button', { name: 'รายจ่าย / ต้นทุน' }).click();

  // re-validate: an amount with 3 decimals is rejected before anything is sent.
  await page.getByRole('button', { name: 'วัตถุดิบ', exact: true }).click();
  await page.getByLabel('จำนวนเงิน (บาท)').fill('12.345');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await page.getByRole('alert').getByText('กรุณากรอกจำนวนเงินให้ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)').waitFor();
  v.expectEqual(v.maxId('transactions'), baseTx, 'no row after invalid amount');
  step('invalid amount rejected, nothing saved');
  await shot('invalid-amount');

  // re-expense with details: quantity × unit price fills the amount.
  await page.getByRole('button', { name: /รายละเอียดเพิ่มเติม/ }).click();
  await page.getByLabel('จำนวน', { exact: true }).fill('2');
  await page.getByLabel('หน่วย', { exact: true }).fill('กก.');
  await page.getByLabel('ราคา/หน่วย').fill('125.25');
  const amount = await page.getByLabel('จำนวนเงิน (บาท)').inputValue();
  step(`amount auto-filled from 2 × 125.25: "${amount}"`);
  v.expectEqual(Number(amount), 250.5, 'auto-filled amount');
  await page.getByLabel('ซื้อจาก (ร้าน / ซัพพลายเออร์)').fill('ตลาดสด');
  await page.getByLabel('หมายเหตุ (ไม่บังคับ)').fill(note);
  await shot('filled');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await page.getByRole('status').getByText(`บันทึกแล้ว: วัตถุดิบ 250.5 บาท (${v.STORES.a})`).waitFor();
  await shot('saved');

  const created = sql(`SELECT id, kind, amount, quantity, unit, unit_price, supplier, note, store_id FROM transactions WHERE id > ${baseTx}`);
  step(`created: ${JSON.stringify(created)}`);
  v.expectEqual(created.length, 1, 'one new transaction');
  const [id, ...rest] = created[0];
  v.expectEqual(rest, ['expense', '250.50', '2.000', 'กก.', '125.25', 'ตลาดสด', note, storeId], 'stored fields');

  // re-history → re-edit
  await nav('ประวัติ');
  await page.getByRole('heading', { name: 'ประวัติรายการ' }).waitFor();
  const row = page.getByRole('link').filter({ hasText: note });
  await row.waitFor();
  await shot('history');
  await row.click();
  await page.waitForURL(`**/transactions/${id}`);
  await page.getByLabel('จำนวนเงิน (บาท)').fill('300');
  await page.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/transactions/'));
  v.expectEqual(sql(`SELECT amount FROM transactions WHERE id = ${id}`)[0][0], '300.00', 'edited amount');
  const upd = sql(`SELECT before->>'amount', after->>'amount', user_name FROM audit_logs WHERE entity='transaction' AND action='update' AND entity_id=${id}`);
  step(`update audit: ${JSON.stringify(upd)}`);
  v.expectEqual(upd.length, 1, 'one update audit row');
  await shot('after-edit');

  // re-delete
  await nav('ประวัติ');
  await page.getByRole('link').filter({ hasText: note }).click();
  await page.waitForURL(`**/transactions/${id}`);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'ลบรายการนี้' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/transactions/'));
  v.expectEqual(sql(`SELECT count(*) FROM transactions WHERE id = ${id}`)[0][0], '0', 'row deleted');
  v.expectEqual(sql(`SELECT count(*) FROM audit_logs WHERE entity='transaction' AND action='delete' AND entity_id=${id}`)[0][0], '1', 'delete audit row');
  await nav('ประวัติ');
  await page.getByRole('heading', { name: 'ประวัติรายการ' }).waitFor();
  v.expectEqual(await page.getByRole('link').filter({ hasText: note }).count(), 0, 'gone from History');
  step('deleted: row gone, audit delete logged, not in History');
  await shot('after-delete');
});
