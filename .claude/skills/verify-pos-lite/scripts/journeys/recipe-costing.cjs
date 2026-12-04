#!/usr/bin/env node
// Journey: สูตรและต้นทุนขนม. Admin opens it from Settings, adds two ingredients (แป้ง 1000 กรัม 45฿,
// เนย 500 กรัม 120฿) and a recipe (แป้ง 200 + เนย 100, 12 ชิ้น, sell 25฿) → 33฿/batch, 2.75฿/piece,
// cost 11%, profit 22.25฿. Raising เนย to 240฿ recalculates to 4.75฿/piece. An ingredient a recipe
// uses offers no delete. A member sees the recipe but cannot add one. DB rows and audit log checked.
const v = require('../lib.cjs');

v.run('recipe-costing', async ({ page, step, shot, sql, login, nav }) => {
  const t = v.tag();
  const flour = `แป้ง${t}`, butter = `เนย${t}`, cake = `บราวนี่${t}`;

  await login('admin');
  await nav('ตั้งค่า');
  await page.getByRole('link', { name: /สูตรและต้นทุนขนม/ }).click();
  await page.getByRole('heading', { name: 'สูตรและต้นทุน' }).waitFor();

  // Ingredients
  await page.getByRole('button', { name: 'วัตถุดิบ', exact: true }).click();
  async function addIngredient(name, size, price) {
    await page.getByRole('button', { name: '+ เพิ่มวัตถุดิบ' }).click();
    await page.getByLabel('ชื่อวัตถุดิบ').fill(name);
    await page.getByLabel('ขนาดที่ซื้อ').fill(String(size));
    await page.getByLabel('หน่วย', { exact: true }).fill('กรัม');
    await page.getByLabel('ราคาที่ซื้อ').fill(String(price));
    await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await page.getByRole('button', { name: new RegExp(name) }).waitFor();
    return sql(`SELECT id FROM ingredients WHERE name = '${name}'`)[0][0];
  }
  const flourId = await addIngredient(flour, 1000, 45);
  const butterId = await addIngredient(butter, 500, 120);
  step(`ingredients: ${flour} id=${flourId} (0.045฿/g), ${butter} id=${butterId} (0.24฿/g)`);
  await shot('ingredients');

  // Recipe
  await page.getByRole('button', { name: 'สูตรขนม', exact: true }).click();
  await page.getByRole('button', { name: '+ เพิ่มสูตร' }).click();
  await page.getByLabel('ชื่อขนม').fill(cake);
  await page.getByPlaceholder('12').fill('12');
  await page.getByLabel(/^ราคาขาย/).fill('25');
  await page.getByLabel('วัตถุดิบ', { exact: true }).first().selectOption(flourId);
  await page.getByLabel('ปริมาณ').first().fill('200');
  await page.getByRole('button', { name: '+ เพิ่มวัตถุดิบ' }).click();
  await page.getByLabel('วัตถุดิบ', { exact: true }).nth(1).selectOption(butterId);
  await page.getByLabel('ปริมาณ').nth(1).fill('100');
  // Live cost in the form before saving.
  await page.getByText('฿33', { exact: true }).waitFor();
  await page.getByText('฿2.75', { exact: true }).waitFor();
  await page.getByText('฿22.25', { exact: true }).waitFor();
  step('form shows batch ฿33, per piece ฿2.75, profit ฿22.25 before saving');
  await shot('recipe-form');
  await page.getByRole('button', { name: 'บันทึกสูตร' }).click();
  const card = page.getByRole('button', { name: new RegExp(cake) });
  await card.getByText('฿2.75').waitFor();
  await card.getByText('ต้นทุน 11%').waitFor();
  await card.click();
  await page.getByText('ต้นทุนต่อครั้ง').locator('xpath=following-sibling::dd[1]').getByText('฿33').waitFor();
  step('saved card: ฿2.75 /ชิ้น, ต้นทุน 11%, batch ฿33');
  await shot('recipe-card');

  const [[recipeId, yieldQty, price]] = sql(`SELECT id, yield_qty, selling_price FROM recipes WHERE name = '${cake}'`);
  v.expectEqual([yieldQty, price], ['12.000', '25.00'], 'recipe row');
  v.expectEqual(sql(`SELECT ingredient_id, quantity FROM recipe_items WHERE recipe_id = ${recipeId} ORDER BY ingredient_id`),
    [[flourId, '200.000'], [butterId, '100.000']].sort((a, b) => a[0] - b[0]), 'recipe_items');

  // Price change recalculates the recipe: เนย 240฿/500g → (9 + 48) / 12 = 4.75
  await page.getByRole('button', { name: 'วัตถุดิบ', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(butter) }).click();
  await page.getByLabel('ราคาที่ซื้อ').fill('240');
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(butter) }).getByText('฿0.48').waitFor();
  await page.getByRole('button', { name: 'สูตรขนม', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(cake) }).getByText('฿4.75').waitFor();
  step('เนย 120→240฿: recipe now ฿4.75 /ชิ้น');
  await shot('after-price-change');

  // An ingredient a recipe uses cannot be deleted: the form explains why and offers no delete button.
  await page.getByRole('button', { name: 'วัตถุดิบ', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(flour) }).click();
  await page.getByText('ใช้อยู่ใน 1 สูตร จึงลบไม่ได้ (เอาออกจากสูตรก่อน)').waitFor();
  v.expectEqual(await page.getByRole('button', { name: 'ลบวัตถุดิบนี้' }).count(), 0, 'no delete button for a used ingredient');
  step('used ingredient: "ใช้อยู่ใน 1 สูตร จึงลบไม่ได้", no delete button');
  await shot('delete-blocked');
  await page.getByRole('button', { name: 'ยกเลิก' }).click();

  const audit = sql(`SELECT entity, action FROM audit_logs WHERE (entity='ingredient' AND entity_id IN (${flourId},${butterId})) OR (entity='recipe' AND entity_id=${recipeId}) ORDER BY id`);
  step(`audit: ${JSON.stringify(audit)}`);
  v.expectEqual(audit, [['ingredient', 'create'], ['ingredient', 'create'], ['recipe', 'create'], ['ingredient', 'update']], 'audit rows');

  // Member: can view, cannot add
  await page.context().clearCookies();
  await login('member');
  await nav('ตั้งค่า');
  await page.getByRole('link', { name: /สูตรและต้นทุนขนม/ }).click();
  await page.getByRole('button', { name: new RegExp(cake) }).getByText('฿4.75').waitFor();
  v.expectEqual(await page.getByRole('button', { name: '+ เพิ่มสูตร' }).count(), 0, 'member has no add button');
  step('member sees the recipe, no + เพิ่มสูตร');
  await shot('member-view');
});
