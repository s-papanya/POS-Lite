# Ingredient photos and shopping list (รูปวัตถุดิบ / ต้องซื้อ)

On the recipes page an admin can give each ingredient a photo of the product to buy (taken or picked on the phone, shrunk to WebP ≤ 1600 px and uploaded), a brand and a shop. The `ต้องซื้อ` tab lets anyone pick how many batches of each recipe to make and lists what to buy: whole packs per ingredient, grouped by shop, with photo, brand, the amount used and the price; items can be ticked off, and the plan and ticks stay on the phone.

## Sub-features

- `rs-photo` upload a photo in the ingredient form (`รูปสินค้าที่ซื้อ (ไม่บังคับ)`); preview appears before saving; stored as a `media` row + file.
- `rs-brand-shop` `ยี่ห้อ` and `ซื้อที่ร้าน` fields; shown in the ingredient list.
- `rs-shopping` `ต้องซื้อ` tab: `+`/`−` batches per recipe, packs rounded up, grouped by shop (no shop last), total `ประมาณ ฿…`.
- `rs-per-pack` open recipe card: `1 แพ็ก (<size> <unit>) พอทำ ~N <yield unit>` per ingredient and `ซื้ออย่างละ 1 แพ็ก ทำได้ประมาณ N ชิ้น · <ingredient>หมดก่อน`.
- `rs-capacity` ต้องซื้อ: `ใช้ X · เหลือ Y` per line and a box `ของที่ซื้อพอทำได้ประมาณ` → `<recipe> N ชิ้น (ตั้งใจทำ M)`, `<ingredient>หมดก่อน · ของอื่นจะเหลือ`.
- `rs-ticked` ticking `ซื้อ <name> แล้ว` and the plan survive a reload; `เริ่มรายการใหม่` clears both.
- `rs-member` members see photos and the shopping list but cannot upload (`POST /api/media/uploads` → 403).

## How to get to it (user POV)

- `ตั้งค่า` → card `สูตรและต้นทุนขนม` → `/recipes`, tabs `วัตถุดิบ` (photo, brand, shop) and `ต้องซื้อ`.

## Driving it with Playwright (lib.cjs)

Preconditions: baseline stack. The journey makes its own ingredients and recipe with a random suffix.

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/recipe-shopping.cjs` → `RESULT: PASS`. Covers every sub-feature above.
- **Photo.** `page.locator('input[type=file]').setInputFiles({ name, mimeType: 'image/png', buffer })` inside the open ingredient form; wait for `getByRole('img', { name: 'รูปสินค้าที่ซื้อ (ไม่บังคับ)' })` before `บันทึก` (the save button reads `รออัปโหลดรูป…` meanwhile). The image must be a real picture: the app decodes and re-encodes it.
- **Plan.** `getByRole('group', { name: 'จำนวนครั้งที่ทำ <recipe>' })` → buttons `เพิ่ม` / `ลด`; text `N ครั้ง`.
- **List.** Card `section` with heading `ต้องซื้อ`; one inner `section` per shop with heading starting with the shop name. Lines read `ซื้อ 2 × 1,000 กรัม`, `ใช้ 1,200 กรัม`.
- **Expected numbers.** แป้ง 1000 g ×400, เนย 227 g ×100, 20 ชิ้น per batch → card `~50` / `~45 ชิ้น`, one pack each `45 ชิ้น`, เนย first; 3 batches → buy 2 × 1,000 (เหลือ 800) and 2 × 227 (เหลือ 154), `90 ชิ้น (ตั้งใจทำ 60)`.
- **DB / files.** `ingredients.photo_id → media (kind, storage_key, content_type, size_bytes)`; locally the file is `$VERIFY_HOME/uploads/<storage_key>` (the backend runs with cwd `$VERIFY_HOME`).

## Gotchas

- The plan lives in `localStorage` (`pos-lite:shopping-plan`) of the browser context; other journeys' recipes are at 0 unless planned, so totals are exact for a fresh context.
- Thai sorting puts `แม็คโคร` before `ร้านเบเกอรี่` (leading vowels are ignored), so do not assert shop order by first character.
- Unused uploads are deleted by the hourly clean-up a day after upload; a test that uploads without saving leaves a row only until then.
