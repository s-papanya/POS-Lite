#!/usr/bin/env node
// Journey: Record page → หลายรายการ. Fill several rows (a new row appears by itself, a row inherits the
// category above it), see the running total on the button, save all at once. Checks transactions + audit_logs.
const v = require('../lib.cjs');

v.run('batch-entry', async ({ page, step, shot, sql, login, selectStore, nav }) => {
  const tag = v.tag();
  const [[storeId]] = sql(`SELECT id FROM stores WHERE name = '${v.STORES.a}'`);
  const baseTx = v.maxId('transactions');
  step(`baseline: max transaction id=${baseTx}, tag="${tag}"`);

  await login('member');
  await selectStore(v.STORES.a);
  await nav('บันทึก');
  await page.getByRole('button', { name: 'หลายรายการ' }).click();
  const main = page.getByRole('main');
  const category = (n) => main.locator(`select[aria-label="หมวด แถวที่ ${n}"]`);
  const amount = (n) => main.getByLabel(`จำนวนเงิน แถวที่ ${n}`);
  const note = (n) => main.getByLabel(`หมายเหตุ แถวที่ ${n}`);

  // be-validate: a 3-decimal amount is rejected before anything is sent.
  await amount(1).fill('1.234');
  await page.getByRole('button', { name: /^บันทึก 1 รายการ/ }).click();
  await page.getByRole('alert').getByText('แถวที่ 1: กรุณากรอกจำนวนเงินให้ถูกต้อง (ทศนิยมไม่เกิน 2 ตำแหน่ง)').waitFor();
  v.expectEqual(v.maxId('transactions'), baseTx, 'no row after invalid amount');
  step('invalid amount rejected, nothing saved');

  // be-rows: pick วัตถุดิบ once; rows 2 and 3 inherit it; row 3 switches to ค่าแก๊ส; Enter jumps rows.
  await category(1).selectOption({ label: 'วัตถุดิบ' });
  await amount(1).fill('500');
  await note(1).fill(`หมู ${tag}`);
  await amount(1).press('Enter');
  v.expectEqual(await amount(2).evaluate((el) => el === document.activeElement), true, 'Enter moves to row 2');
  await page.keyboard.type('1,200.50');
  await note(2).fill(`ไก่ ${tag}`);
  v.expectEqual(await category(2).evaluate((el) => el.selectedOptions[0].textContent), 'วัตถุดิบ', 'row 2 inherits category');
  await category(3).selectOption({ label: 'ค่าแก๊ส' });
  await amount(3).fill('400');
  await note(3).fill(`แก๊ส ${tag}`);
  // Filling the last row added an empty fourth row, which is ignored.
  await amount(4).waitFor();
  const button = page.getByRole('button', { name: 'บันทึก 3 รายการ · 2,100.5 บาท' });
  await button.waitFor();
  step('button shows 3 items, 2,100.5 baht; empty row 4 appeared');
  await shot('filled');

  await button.click();
  await page.getByRole('status').getByText(`บันทึกแล้ว 3 รายการ รวม 2,100.5 บาท (${v.STORES.a})`).waitFor();
  await shot('saved');

  const created = sql(`SELECT t.id, t.kind, c.name, t.amount, t.note, t.store_id FROM transactions t
                         JOIN categories c ON c.id = t.category_id WHERE t.id > ${baseTx} ORDER BY t.id`);
  step(`created: ${JSON.stringify(created)}`);
  v.expectEqual(
    created.map(([, ...rest]) => rest),
    [
      ['expense', 'วัตถุดิบ', '500.00', `หมู ${tag}`, storeId],
      ['expense', 'วัตถุดิบ', '1200.50', `ไก่ ${tag}`, storeId],
      ['expense', 'ค่าแก๊ส', '400.00', `แก๊ส ${tag}`, storeId],
    ],
    'stored rows',
  );
  const audits = sql(`SELECT count(*) FROM audit_logs WHERE entity='transaction' AND action='create' AND entity_id > ${baseTx}`);
  v.expectEqual(audits[0][0], '3', 'one create audit per row');

  // be-reset: rows are cleared for the next batch.
  v.expectEqual(await amount(1).inputValue(), '', 'rows cleared after save');
  await nav('ประวัติ');
  await page.getByRole('link').filter({ hasText: `ไก่ ${tag}` }).waitFor();
  await shot('history');
});
