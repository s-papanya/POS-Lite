#!/usr/bin/env node
// Journey: รายงาน. In a fresh store record income 2000 and gas 300 today, then prove the Reports page for
// that store matches /api/reports (month to date), shows every section, and switching to ทุกร้าน adds the
// store comparison with this store in it. Also steps to the previous month and checks for page errors.
const v = require('../lib.cjs');

v.run('reports', async ({ page, step, shot, login, selectStore, nav, quickEntry, addStore, apiGet }) => {
  const store = `ร้าน rp ${v.tag()}`;
  const today = v.todayBangkok();
  const from = `${today.slice(0, 7)}-01`;
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await login('admin');
  const storeId = await addStore(store);
  await selectStore(store);
  await quickEntry('ขายได้ 2000 บาท แก๊ส 300 บาท', 'บันทึกแล้ว 2 รายการ');
  step(`store "${store}" id=${storeId}: income 2000, ค่าแก๊ส 300 today`);

  // rp-summary for the single store
  await nav('รายงาน');
  await page.getByRole('heading', { name: 'รายงาน' }).waitFor();
  const one = await apiGet(`/reports/daily?from=${from}&to=${today}&storeId=${storeId}`);
  v.expectEqual([one.total.income, one.total.expense, one.total.profit], ['2000.00', '300.00', '1700.00'], 'API month totals (store)');
  const profit = page.locator('section[aria-label^="กำไร"]');
  await profit.getByText(v.fmt(one.total.profit)).waitFor();
  await page.locator('section', { hasText: 'รายรับ' }).getByText(v.fmt(one.total.income), { exact: true }).first().waitFor();
  step(`profit card shows ${v.fmt(one.total.profit)} = API total.profit`);

  // rp-daily + rp-category
  await page.getByRole('heading', { name: 'กำไรขาดทุนรายวัน' }).waitFor();
  const catCard = page.locator('section', { has: page.getByRole('heading', { name: 'ต้นทุนแยกตามหมวด' }) });
  await catCard.getByText('ค่าแก๊ส').waitFor();
  const cats = await apiGet(`/reports/by-category?from=${from}&to=${today}&storeId=${storeId}`);
  const gas = cats.categories.find((c) => c.name === 'ค่าแก๊ส');
  step(`API by-category ค่าแก๊ส: ${JSON.stringify(gas)}`);
  if (!gas) throw new Error('ค่าแก๊ส missing from /reports/by-category');
  await catCard.getByText(v.fmt(300)).first().waitFor();
  v.expectEqual(await page.getByRole('heading', { name: 'เทียบแต่ละร้าน' }).count(), 0, 'no store comparison for a single store');
  await page.getByRole('heading', { name: 'วิเคราะห์ธุรกิจ' }).waitFor();
  await shot('report-one-store');

  // rp-stores
  await selectStore('ทุกร้าน');
  const all = await apiGet(`/reports/daily?from=${from}&to=${today}`);
  await profit.getByText(v.fmt(all.total.profit.replace('-', ''))).waitFor();
  const cmp = page.locator('section', { has: page.getByRole('heading', { name: 'เทียบแต่ละร้าน' }) });
  await cmp.getByText(store).waitFor();
  step(`ทุกร้าน: profit card = API all-store profit ${all.total.profit}; comparison lists "${store}"`);
  await shot('report-all-stores');

  // rp-month
  const label = page.getByRole('button', { name: 'ก่อนหน้า' }).locator('xpath=following-sibling::*[1]');
  const before = await label.innerText();
  await page.getByRole('button', { name: 'ก่อนหน้า' }).click();
  await page.waitForFunction((b) => !document.body.innerText.includes(b), before);
  step(`month stepper: "${before}" → "${(await label.innerText()).trim()}"`);
  await shot('previous-month');

  v.expectEqual(errors, [], 'page errors');
});
