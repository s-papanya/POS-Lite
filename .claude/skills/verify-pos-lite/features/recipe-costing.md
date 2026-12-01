# Recipe costing (สูตรและต้นทุนขนม)

Ingredient prices as bought (pack size, unit, price) and recipes (ingredients per batch, pieces per batch, optional selling price). The app shows the planned cost per batch and per piece, cost as % of the selling price, and gross profit per piece; changing an ingredient's price recalculates every recipe. Everyone can view; admins edit.

## Sub-features

- `rc-ingredient` add/edit an ingredient; list shows cost per unit (e.g. 45฿ / 1000 กรัม → ฿0.045).
- `rc-recipe` add a recipe with ingredient rows; the form shows ต้นทุนต่อครั้ง, ต้นทุนต่อชิ้น, % and กำไรขั้นต้น live.
- `rc-recalc` changing an ingredient price updates every recipe's cost.
- `rc-used` an ingredient used by a recipe shows `ใช้อยู่ใน N สูตร จึงลบไม่ได้ (เอาออกจากสูตรก่อน)` and no delete button.
- `rc-member` members can view recipes but see no `+ เพิ่มสูตร` / `+ เพิ่มวัตถุดิบ`.
- `rc-audit` creates/updates write `audit_logs` with entity `ingredient` / `recipe`.

## How to get to it (user POV)

- `ตั้งค่า` → card `สูตรและต้นทุนขนม` → page `/recipes` (heading `สูตรและต้นทุน`), tabs `สูตรขนม` / `วัตถุดิบ`.

## Driving it with Playwright (lib.cjs)

Preconditions: baseline stack. The journey creates its own ingredients and recipe with a random suffix.

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/recipe-costing.cjs` → `RESULT: PASS`. Covers every sub-feature above.
- **Ingredient.** Tab `วัตถุดิบ` → `+ เพิ่มวัตถุดิบ`; `getByLabel('ชื่อวัตถุดิบ')`, `getByLabel('ขนาดที่ซื้อ')`, `getByLabel('หน่วย', { exact: true })`, `getByLabel('ราคาที่ซื้อ')`; `บันทึก`.
- **Recipe.** Tab `สูตรขนม` → `+ เพิ่มสูตร`; `getByLabel('ชื่อขนม')`, yield `getByPlaceholder('12')`, `getByLabel(/^ราคาขาย/)`, rows `getByLabel('วัตถุดิบ', { exact: true }).nth(i).selectOption(<ingredient id>)` and `getByLabel('ปริมาณ').nth(i)`; `+ เพิ่มวัตถุดิบ` adds a row; `บันทึกสูตร`.
- **Expected numbers.** แป้ง 1000 g 45฿ ×200 g + เนย 500 g 120฿ ×100 g, 12 ชิ้น, sell 25฿ → `฿33` batch, `฿2.75` per piece, `ต้นทุน 11%`, `฿22.25` profit; เนย at 240฿ → `฿4.75`.
- **DB.** `ingredients`, `recipes` (`yield_qty`, `selling_price`), `recipe_items` (`ingredient_id`, `quantity`), `audit_logs`.

## Gotchas

- The `วัตถุดิบ` tab button and the `+ เพิ่มวัตถุดิบ` buttons share words; use `exact: true` for the tab.
- Ingredient `<option>` text includes extra info; select rows by value (the ingredient id from `sql()`).
- Recipe cards are buttons (expand on click); scope price checks to `getByRole('button', { name: /<recipe name>/ })`.
