# Recipe photo, steps and video (วิธีทำ)

In the recipe form an admin can add a photo of the finished cake, ordered steps (text, optional photo, the ingredients used in that step) and one video: a YouTube link or a clip uploaded from the phone (MP4/MOV ≤ 100 MB, with a progress bar). An open recipe card shows the big photo, `วิธีทำ` with each step's photo and ingredient chips with amounts (`แป้ง 400 กรัม`), and the video. Members see all of it but cannot edit.

## Sub-features

- `st-photo` `รูปขนม (ไม่บังคับ)` in the recipe form; the card shows a thumbnail when collapsed and the big photo (alt = recipe name) when open.
- `st-steps` `+ เพิ่มขั้นตอน`, textarea `วิธีทำขั้นที่ N`, chips group `วัตถุดิบที่ใช้ในขั้นที่ N`, photo `รูปขั้นที่ N`, buttons `เลื่อนขึ้น` / `เลื่อนลง` / `ลบขั้นตอน`; empty text blocks save with `กรุณาเขียนวิธีทำขั้นที่ N`.
- `st-youtube` video `ลิงก์ YouTube`; the card shows an iframe `https://www.youtube-nocookie.com/embed/<id>?rel=0`.
- `st-clip` video `อัปคลิป`: progressbar `กำลังอัปโหลดคลิป`, preview `<video>`, save shows `รออัปโหลด…` until done; the card shows `<video src="/api/media/files/<id>.mp4">`.
- `st-member` member sees steps and video, no `แก้ไขสูตร`.

## How to get to it (user POV)

- `ตั้งค่า` → card `สูตรและต้นทุนขนม` → tab `สูตรขนม` → `+ เพิ่มสูตร` or open a recipe → `แก้ไขสูตร`.

## Driving it with Playwright (lib.cjs)

Preconditions: baseline stack. The journey makes its own ingredients and recipe with a random suffix.

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/recipe-steps.cjs` → `RESULT: PASS`. Covers every sub-feature above.
- **Steps.** `getByRole('listitem', { name: 'ขั้นที่ N' })` in the form and in the card; chips are toggle buttons named after the ingredient.
- **Clip.** `page.locator('input[type=file][accept="video/mp4,video/quicktime"]').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer })`; any bytes are accepted (the app does not decode videos). 20 MB makes the progress bar visible locally.
- **DB / files.** `recipes.photo_id`, `video_id`, `video_youtube_id`; `recipe_steps (recipe_id, position, instruction, photo_id)`; `recipe_step_ingredients (step_id, ingredient_id)`; the clip file is `$VERIFY_HOME/uploads/<storage_key>`.

## Gotchas

- `sql()` drops empty lines, so a single NULL column returns `[]`, and NULL inside a row reads as `''`; assert NULL with `count(*) … IS NULL`.
- The sandbox has no internet: the YouTube iframe stays gray; check its `src` only. A fake clip cannot be played; check the `src` and the stored file size.
- Saving replaces all steps (new ids each time); match on `position`, not on ids.
