#!/usr/bin/env node
// Journey: History → search box and ตัวกรอง. Seeds three entries in a fresh store through the API
// (as the logged-in member), then finds them by supplier text, exact amount, kind and payment
// method; checks the result summary, that filters survive opening an entry and going back, and
// the "ย้อนหลัง 1 ปี" period.
const v = require('../lib.cjs');

v.run('history-search', async ({ page, step, shot, login, selectStore, nav }) => {
  const t = v.tag();
  const today = v.todayBangkok();
  await login('member');
  // Members cannot add stores, so the entries go into seeded store A with unique words (the tag).
  await selectStore(v.STORES.a);

  const categories = await page.evaluate(async () => (await (await fetch('/api/categories')).json()).categories);
  const cat = (name) => categories.find((c) => c.name === name && c.parentId === null).id;
  const [[storeId]] = v.sql(`SELECT id FROM stores WHERE name = '${v.STORES.a}'`);
  const seed = (body) =>
    page.evaluate(async (b) => {
      const r = await fetch('/api/transactions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
      if (r.status !== 201) throw new Error(`seed failed ${r.status} ${await r.text()}`);
      return (await r.json()).transaction.id;
    }, { storeId: Number(storeId), date: today, note: null, ...body });
  const pork = await seed({ categoryId: cat('วัตถุดิบ'), amount: '777', supplier: `ตลาด${t}`, paymentMethod: 'cash', note: `หมู ${t}` });
  const gas = await seed({ categoryId: cat('ค่าแก๊ส'), amount: '1234', note: `ถังใหญ่ ${t}`, paymentMethod: 'transfer' });
  const sale = await seed({ categoryId: cat('ยอดขาย'), amount: '4321', channel: 'Grab', note: `ขาย ${t}` });
  step(`seeded via API: pork=${pork} gas=${gas} sale=${sale} (tag ${t})`);

  await nav('ประวัติ');
  await page.getByRole('heading', { name: 'ประวัติรายการ' }).waitFor();
  const main = page.getByRole('main');
  const search = page.getByLabel('ค้นหารายการ');
  const summary = main.locator('section', { hasText: 'พบ' });

  // Supplier text, partial word: only the pork row.
  await search.fill(`ตลาด${t}`);
  await summary.getByText('พบ 1 รายการ').waitFor();
  await main.getByText(`หมู ${t}`).waitFor();
  v.expectEqual(await main.getByText(`ถังใหญ่ ${t}`).count(), 0, 'gas row hidden when searching supplier');
  await summary.getByText('−777').waitFor();
  step('supplier search finds one entry with total −777');
  await shot('search-supplier');

  // Two words: tag + exact amount with a thousands separator.
  await search.fill(`${t} 1,234`);
  await summary.getByText('พบ 1 รายการ').waitFor();
  await main.getByText(`ถังใหญ่ ${t}`).waitFor();
  step('"tag 1,234" finds the gas entry by exact amount');
  await shot('search-amount');

  // Only the tag: all three; then filter income.
  await search.fill(t);
  await summary.getByText('พบ 3 รายการ').waitFor();
  await page.getByRole('button', { name: /^ตัวกรอง/ }).click();
  await page.getByRole('button', { name: 'รายรับ', exact: true }).click();
  await summary.getByText('พบ 1 รายการ').waitFor();
  await main.getByText(`ขาย ${t}`).waitFor();
  await summary.getByText('+4,321').waitFor();
  step('kind = รายรับ leaves the sale');
  await shot('filter-income');

  // Expense + payment method transfer → gas only. Category chips follow the kind.
  await page.getByRole('button', { name: 'รายจ่าย', exact: true }).click();
  await page.getByRole('button', { name: 'โอน / QR' }).click();
  await summary.getByText('พบ 1 รายการ').waitFor();
  await main.getByText(`ถังใหญ่ ${t}`).waitFor();
  v.expectEqual(await page.getByRole('button', { name: 'ตัวกรอง (2)' }).count(), 1, 'filter button counts 2 filters');
  step('expense + โอน / QR leaves the gas entry; button shows ตัวกรอง (2)');
  await shot('filter-expense-transfer');

  // Open the entry and come back: the filters are still applied (kept in the URL).
  const urlBefore = page.url();
  step(`url with filters: ${urlBefore.replace(v.BASE_URL, '')}`);
  await main.getByRole('link').filter({ hasText: `ถังใหญ่ ${t}` }).click();
  await page.waitForURL(`**/transactions/${gas}`);
  await page.goBack();
  await page.getByRole('heading', { name: 'ประวัติรายการ' }).waitFor();
  await summary.getByText('พบ 1 รายการ').waitFor();
  v.expectEqual(await page.getByLabel('ค้นหารายการ').inputValue(), t, 'search text kept after back');
  v.expectEqual(page.url(), urlBefore, 'url kept after back');
  step('back from the entry keeps search and filters');

  // Clear, then the year period.
  await summary.getByRole('button', { name: 'ล้างตัวกรอง' }).click();
  await page.waitForFunction(() => !location.search.includes('q='));
  v.expectEqual(await page.getByLabel('ค้นหารายการ').inputValue(), '', 'search box cleared');
  const filterButton = page.getByRole('button', { name: /^ตัวกรอง/ });
  step(`filter panel after back: aria-expanded=${await filterButton.getAttribute('aria-expanded')}`);
  if ((await filterButton.getAttribute('aria-expanded')) !== 'true') await filterButton.click();
  await page.getByRole('button', { name: 'ย้อนหลัง 1 ปี' }).click();
  await main.getByText(/^ย้อนหลัง 1 ปี ·/).waitFor();
  await main.getByText(`หมู ${t}`).waitFor();
  step('cleared; ย้อนหลัง 1 ปี shows the range and today\'s entries');
  await shot('year-scope');

  // Nothing matches.
  await page.getByLabel('ค้นหารายการ').fill(`ไม่มีแน่นอน${t}`);
  await main.getByText('ไม่พบรายการที่ตรงกับการค้นหา').waitFor();
  await shot('no-match');
  step('no-match message shown');
});
