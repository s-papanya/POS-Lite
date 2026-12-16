#!/usr/bin/env node
// Journey: รูปวัตถุดิบ + รายการที่ต้องซื้อ. Admin adds two ingredients with a photo (picked through the
// file input, shrunk and uploaded by the app), a brand and a shop, and a recipe that uses them. The
// ต้องซื้อ tab, planning 3 batches, lists whole packs per shop with the photos and the total; ticking
// an item survives a reload. The upload is a `media` row with its file in $VERIFY_HOME/uploads, and the
// photo loads for a member too.
const fs = require('node:fs');
const path = require('node:path');
const v = require('../lib.cjs');

const VERIFY_HOME = process.env.VERIFY_HOME || '/tmp/pos-lite-verify';

v.run('recipe-shopping', async ({ page, step, shot, sql, login, nav }) => {
  const t = v.tag();
  const flour = `แป้ง${t}`, butter = `เนย${t}`, cake = `คุกกี้${t}`;
  const mediaBefore = Number(sql(`SELECT count(*) FROM media`)[0][0]);

  // A large camera-like PNG, made in the browser, to prove the app shrinks it before upload.
  await login('admin');
  const photoPng = Buffer.from(await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 3000; c.height = 2000;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 3000, 2000);
    g.addColorStop(0, '#e11d48'); g.addColorStop(1, '#facc15');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 3000, 2000);
    return c.toDataURL('image/png').split(',')[1];
  }), 'base64');
  step(`test photo: 3000×2000 PNG, ${photoPng.length} bytes`);

  await nav('ตั้งค่า');
  await page.getByRole('link', { name: /สูตรและต้นทุนขนม/ }).click();
  await page.getByRole('heading', { name: 'สูตรและต้นทุน' }).waitFor();
  await page.getByRole('button', { name: 'วัตถุดิบ', exact: true }).click();

  async function addIngredient(name, size, price, brand, shop, withPhoto) {
    await page.getByRole('button', { name: '+ เพิ่มวัตถุดิบ' }).click();
    await page.getByLabel('ชื่อวัตถุดิบ').fill(name);
    await page.getByLabel('ขนาดที่ซื้อ').fill(String(size));
    await page.getByLabel('หน่วย', { exact: true }).fill('กรัม');
    await page.getByLabel('ราคาที่ซื้อ').fill(String(price));
    await page.getByLabel('ยี่ห้อ').fill(brand);
    await page.getByLabel('ซื้อที่ร้าน').fill(shop);
    if (withPhoto) {
      await page.locator('input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: photoPng });
      await page.getByRole('img', { name: 'รูปสินค้าที่ซื้อ (ไม่บังคับ)' }).waitFor();
      await shot(`form-${name}`);
    }
    await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await page.getByRole('button', { name: new RegExp(name) }).waitFor();
    return sql(`SELECT id FROM ingredients WHERE name = '${name}'`)[0][0];
  }
  const flourId = await addIngredient(flour, 1000, 45, 'บัวแดง', 'แม็คโคร', true);
  const butterId = await addIngredient(butter, 227, 95.5, 'อลาวรี่', 'ร้านเบเกอรี่', false);
  step(`ingredients ${flour}=${flourId} (photo), ${butter}=${butterId}`);
  await page.getByRole('button', { name: new RegExp(flour) }).getByText(/บัวแดง/).waitFor();
  await page.getByRole('button', { name: new RegExp(flour) }).getByText(/แม็คโคร/).waitFor();
  await shot('ingredients-list');

  // DB: the photo is a media row; the stored file is the shrunk WebP, not the 3000×2000 PNG.
  const [[mediaId, kind, key, type, size]] = sql(
    `SELECT m.id, m.kind, m.storage_key, m.content_type, m.size_bytes FROM ingredients i JOIN media m ON m.id = i.photo_id WHERE i.id = ${flourId}`);
  step(`media ${mediaId} ${kind} ${key} ${type} ${size} bytes`);
  v.expectEqual([kind, type, key], ['image', 'image/webp', `${mediaId}.webp`], 'media row');
  const file = path.join(VERIFY_HOME, 'uploads', key);
  v.expectEqual(fs.existsSync(file) && fs.statSync(file).size === Number(size), true, `stored file ${file}`);
  if (Number(size) >= photoPng.length) throw new Error(`photo was not shrunk: ${size} >= ${photoPng.length}`);
  v.expectEqual(sql(`SELECT brand, shop FROM ingredients WHERE id = ${butterId}`), [['อลาวรี่', 'ร้านเบเกอรี่']], 'brand/shop');
  v.expectEqual(Number(sql(`SELECT count(*) FROM media`)[0][0]) - mediaBefore, 1, 'one new media row');

  // Recipe: แป้ง 400 + เนย 100 per batch.
  await page.getByRole('button', { name: 'สูตรขนม', exact: true }).click();
  await page.getByRole('button', { name: '+ เพิ่มสูตร' }).click();
  await page.getByLabel('ชื่อขนม').fill(cake);
  await page.getByPlaceholder('12').fill('20');
  await page.getByLabel('วัตถุดิบ', { exact: true }).first().selectOption(flourId);
  await page.getByLabel('ปริมาณ').first().fill('400');
  await page.getByRole('button', { name: '+ เพิ่มวัตถุดิบ' }).click();
  await page.getByLabel('วัตถุดิบ', { exact: true }).nth(1).selectOption(butterId);
  await page.getByLabel('ปริมาณ').nth(1).fill('100');
  await page.getByRole('button', { name: 'บันทึกสูตร' }).click();
  await page.getByRole('button', { name: new RegExp(cake) }).click();

  // One pack each: แป้ง 1000/400 = 2.5 batches = 50 ชิ้น, เนย 227/100 = 2.27 batches = 45 ชิ้น → เนย runs out first.
  const card = page.locator('li', { has: page.getByRole('button', { name: new RegExp(cake) }) });
  await card.getByText('1 แพ็ก (1,000 กรัม) พอทำ ~50 ชิ้น').waitFor();
  await card.getByText('1 แพ็ก (227 กรัม) พอทำ ~45 ชิ้น').waitFor();
  await card.getByText(`ซื้ออย่างละ 1 แพ็ก ทำได้ประมาณ 45 ชิ้น · ${butter}หมดก่อน`).waitFor();
  step('recipe card: แป้ง 1 แพ็ก ~50 ชิ้น, เนย ~45 ชิ้น, one pack each → ~45 ชิ้น, เนย runs out first');
  await shot('recipe-per-pack');

  // Shopping list: 3 batches → แป้ง 1200 g = 2 × 1000 g (90฿), เนย 300 g = 2 × 227 g (191฿).
  await page.getByRole('button', { name: 'ต้องซื้อ', exact: true }).click();
  const plan = page.getByRole('group', { name: `จำนวนครั้งที่ทำ ${cake}` });
  for (let i = 0; i < 3; i++) await plan.getByRole('button', { name: 'เพิ่ม' }).click();
  await plan.getByText('3 ครั้ง').waitFor();
  const list = page.locator('section', { has: page.getByRole('heading', { name: 'ต้องซื้อ' }) });
  const makro = list.locator('section', { has: page.getByRole('heading', { name: /^แม็คโคร/ }) });
  await makro.getByText(flour).waitFor();
  await makro.getByText('ซื้อ 2 × 1,000 กรัม').waitFor();
    const bakery = list.locator('section', { has: page.getByRole('heading', { name: /^ร้านเบเกอรี่/ }) });
  await bakery.getByText('ซื้อ 2 × 227 กรัม').waitFor();
  await bakery.getByText('ใช้ 300 กรัม · เหลือ 154 กรัม').waitFor();
  await makro.getByText('ใช้ 1,200 กรัม · เหลือ 800 กรัม').waitFor();
  // Bought แป้ง 2000/1200 (×1.67), เนย 454/300 (×1.51) → 60 × 1.513 = 90 ชิ้น, เนย first.
  await list.getByText('ของที่ซื้อพอทำได้ประมาณ').waitFor();
  await list.getByRole('listitem').filter({ hasText: '90 ชิ้น' }).filter({ hasText: '(ตั้งใจทำ 60)' }).waitFor();
  await list.getByText(`${butter}หมดก่อน · ของอื่นจะเหลือ`).waitFor();
  step('shopping: เหลือ แป้ง 800 / เนย 154 กรัม; bought packs make ~90 ชิ้น (planned 60), เนย first');
  // Other journeys' recipes are not planned, so the total is exactly this recipe's packs.
  await list.getByText('฿281', { exact: true }).waitFor();
  const img = makro.getByRole('img', { name: flour });
  v.expectEqual(await img.evaluate((el) => el.complete && el.naturalWidth), 1600, 'photo shown at 1600 px wide');
  step('ต้องซื้อ: แม็คโคร แป้ง 2×1000 (ใช้ 1200), ร้านเบเกอรี่ เนย 2×227 (ใช้ 300), total ฿281, photo loaded');
  await shot('shopping-list');

  await makro.getByRole('checkbox', { name: `ซื้อ ${flour} แล้ว` }).check();
  await page.reload();
  await page.getByRole('button', { name: 'ต้องซื้อ', exact: true }).click();
  v.expectEqual(await page.getByRole('checkbox', { name: `ซื้อ ${flour} แล้ว` }).isChecked(), true, 'ticked item kept after reload');
  await page.getByRole('group', { name: `จำนวนครั้งที่ทำ ${cake}` }).getByText('3 ครั้ง').waitFor();
  step('ticked แป้ง and plan (3 ครั้ง) survive a reload');
  await shot('shopping-ticked');
  await page.getByRole('button', { name: 'เริ่มรายการใหม่' }).click();
  await page.getByRole('heading', { name: 'ต้องซื้อ' }).waitFor({ state: 'detached' });

  // Member sees the photo, cannot upload.
  await page.context().clearCookies();
  await login('member');
  await nav('ตั้งค่า');
  await page.getByRole('link', { name: /สูตรและต้นทุนขนม/ }).click();
  await page.getByRole('button', { name: 'วัตถุดิบ', exact: true }).click();
  const row = page.getByRole('button', { name: new RegExp(flour) });
  v.expectEqual(await row.locator('img').evaluate((el) => el.complete && el.naturalWidth > 0), true, 'member sees photo');
  const upload = await page.evaluate(async () =>
    (await fetch('/api/media/uploads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'image', contentType: 'image/png', size: 10 }) })).status);
  v.expectEqual(upload, 403, 'member upload refused');
  step('member: photo visible, upload refused (403)');
  await shot('member-ingredients');
});
