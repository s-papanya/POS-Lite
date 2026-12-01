#!/usr/bin/env node
// Journey: ค่าใช้จ่ายประจำ. In a fresh store (so totals are only this run's), record 3000 income today,
// then add three fixed costs through Settings: 10% of sales, 3000 per month, 200 per open day.
// Proves Today's ประจำ figure equals the sum of the shares, yesterday (before the start date) carries
// nothing, and edit + delete change the stored rows.
const v = require('../lib.cjs');

const round2 = (n) => Math.round(n * 100) / 100;

v.run('fixed-costs', async ({ page, step, shot, sql, login, selectStore, nav, quickEntry, addStore, apiGet }) => {
  const store = `ร้าน fc ${v.tag()}`;
  const today = v.todayBangkok();
  const [y, m] = today.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const baseFc = v.maxId('fixed_costs');

  await login('admin');
  const storeId = await addStore(store);
  step(`created store "${store}" id=${storeId}`);
  await selectStore(store);
  await quickEntry('ขายได้ 3000 บาท', 'บันทึกแล้ว 1 รายการ');
  step('recorded income 3000 today');

  const card = page.locator('section', { has: page.getByRole('heading', { name: 'ค่าใช้จ่ายประจำ' }) });
  async function addCost({ name, period, value, category }) {
    await nav('ตั้งค่า');
    await card.getByRole('button', { name: '+ เพิ่มค่าใช้จ่ายประจำ' }).click();
    await card.getByLabel('ชื่อ เช่น ค่าแรงลูกจ้าง, ค่าเช่าร้าน').fill(name);
    await card.locator('label:has(> span:text-is("ร้าน")) select').selectOption({ label: store });
    await card.getByRole('button', { name: category, exact: true }).click();
    await card.getByRole('button', { name: period, exact: true }).click();
    const label = period === '% ยอดขาย' ? 'เปอร์เซ็นต์ของยอดขายในวันนั้น (%)' : period === 'ต่อวัน' ? 'จำนวนเงินต่อวัน (บาท)' : 'จำนวนเงินต่อเดือน (บาท)';
    await card.getByLabel(label).fill(String(value));
    v.expectEqual(await card.getByLabel('เริ่มนับวันที่').inputValue(), today, 'start date defaults to today');
    if (period === 'ต่อวัน') v.expectEqual(await card.getByRole('checkbox').isChecked(), true, 'open-days-only default');
    await card.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await card.getByRole('button', { name: new RegExp(name) }).waitFor();
    step(`added fixed cost "${name}" (${period} ${value})`);
  }

  await addCost({ name: 'ค่าเช่า % verify', period: '% ยอดขาย', value: 10, category: 'ค่าเช่า' });
  await addCost({ name: 'ค่าไฟ เดือน verify', period: 'ต่อเดือน', value: 3000, category: 'ค่าไฟ/ค่าน้ำ' });
  await addCost({ name: 'ค่าแรง วัน verify', period: 'ต่อวัน', value: 200, category: 'ค่าแรง' });
  await shot('fixed-costs-list');

  const rows = sql(`SELECT name, period, amount, rate, open_days_only, start_date, store_id FROM fixed_costs WHERE id > ${baseFc} ORDER BY id`);
  step(`stored: ${JSON.stringify(rows)}`);
  v.expectEqual(rows, [
    ['ค่าเช่า % verify', 'percent_of_sales', '', '10.00', 'f', today, storeId],
    ['ค่าไฟ เดือน verify', 'monthly', '3000.00', '', 'f', today, storeId],
    ['ค่าแรง วัน verify', 'daily', '200.00', '', 't', today, storeId],
  ], 'fixed_costs rows');

  // Expected share today: 10% of 3000 + 3000/daysInMonth (rounded per share) + 200 (open day: has income)
  const expected = round2(300 + round2(3000 / daysInMonth) + 200);
  const report = await apiGet(`/reports/daily?from=${today}&to=${today}&storeId=${storeId}`);
  step(`API fixedCost today=${report.total.fixedCost}, expected=${expected.toFixed(2)} (month has ${daysInMonth} days)`);
  v.expectEqual(report.total.fixedCost, expected.toFixed(2), 'API fixed cost today');

  await nav('วันนี้');
  await page.getByText(`ประจำ ${v.fmt(expected)}`).waitFor();
  await page.getByText(`ต้นทุนรวมค่าใช้จ่ายประจำของวันนี้แล้ว ${v.fmt(expected)} บาท`).waitFor();
  await page.locator('section[aria-label="กำไร"]').getByText(v.fmt(3000 - expected)).waitFor();
  step(`Today shows ประจำ ${v.fmt(expected)} and profit ${v.fmt(3000 - expected)}`);
  await shot('today-with-fixed');

  // fc-range: yesterday is before every start date → nothing carried.
  await page.getByRole('button', { name: 'ก่อนหน้า' }).click();
  await page.getByText('ยังไม่มีรายการในวันนี้').waitFor();
  const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1);
  const yesterday = d.toISOString().slice(0, 10);
  const yReport = await apiGet(`/reports/daily?from=${yesterday}&to=${yesterday}&storeId=${storeId}`);
  v.expectEqual(yReport.total.fixedCost, '0.00', 'yesterday fixed cost (before start date)');
  await page.getByText('จ่ายจริง 0 · ประจำ 0').waitFor();
  step('yesterday carries no fixed cost');
  await shot('yesterday');

  // fc-edit-delete
  await nav('ตั้งค่า');
  await card.getByRole('button', { name: /ค่าแรง วัน verify/ }).click();
  await card.getByLabel('จำนวนเงินต่อวัน (บาท)').fill('250');
  await card.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await card.getByRole('button', { name: /ค่าแรง วัน verify/ }).waitFor();
  v.expectEqual(sql(`SELECT amount FROM fixed_costs WHERE id > ${baseFc} AND name = 'ค่าแรง วัน verify'`), [['250.00']], 'edited amount');
  await card.getByRole('button', { name: /ค่าไฟ เดือน verify/ }).click();
  page.once('dialog', (dlg) => dlg.accept());
  await card.getByRole('button', { name: 'ลบ' }).click();
  await card.getByRole('button', { name: /ค่าไฟ เดือน verify/ }).waitFor({ state: 'detached' });
  v.expectEqual(sql(`SELECT count(*) FROM fixed_costs WHERE id > ${baseFc} AND name = 'ค่าไฟ เดือน verify'`)[0][0], '0', 'deleted');
  const after = await apiGet(`/reports/daily?from=${today}&to=${today}&storeId=${storeId}`);
  v.expectEqual(after.total.fixedCost, '550.00', 'fixed cost after edit+delete (300 + 250)');
  step('edit 200→250 and delete monthly: today fixed cost now 550.00');
  await shot('after-edit-delete');
});
