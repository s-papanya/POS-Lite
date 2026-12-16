# Recipe photo, steps and video (วิธีทำ)

In the recipe form an admin can add a photo of the finished cake, ordered steps (text, a photo or a short clip ≤ 15 s, the ingredients used in that step) and one video: a YouTube link or a clip uploaded from the phone (MP4/MOV ≤ 100 MB, with a progress bar). An open recipe card shows the big photo, `วิธีทำ` with each step's photo or clip (plays muted and looping on tap) and ingredient chips with amounts (`แป้ง 400 กรัม`), and the video. `▶ เริ่มทำตามสูตร` shows one step at a time full screen. Members see all of it but cannot edit.

## Sub-features

- `st-photo` `รูปขนม (ไม่บังคับ)` in the recipe form; the card shows a thumbnail when collapsed and the big photo (alt = recipe name) when open.
- `st-steps` `+ เพิ่มขั้นตอน`, textarea `วิธีทำขั้นที่ N`, chips group `วัตถุดิบที่ใช้ในขั้นที่ N`, step media inputs `เลือกรูปขั้นที่ N` / `เลือกคลิปขั้นที่ N` (preview img `รูปขั้นที่ N` or video `คลิปขั้นที่ N`), buttons `เลื่อนขึ้น` / `เลื่อนลง` / `ลบขั้นตอน`; empty text blocks save with `กรุณาเขียนวิธีทำขั้นที่ N`.
- `st-step-clip` a clip over 15 s is refused in the form (`คลิปยาว N วินาที ใช้ได้ไม่เกิน 15 วินาที …`, role alert); in the card the button `เล่นคลิปขั้นที่ N` plays it (muted, loop), `หยุดคลิปขั้นที่ N` pauses it.
- `st-viewer` `▶ เริ่มทำตามสูตร` → dialog `ทำตามสูตร <recipe>`, `ขั้นที่ i จาก n`, `← ก่อนหน้า` / `ถัดไป →` / `เสร็จแล้ว`, arrow keys, Esc and `ปิด`; `ดูขั้นที่ N เต็มจอ` opens at step N; the clip plays by itself.
- `st-youtube` video `ลิงก์ YouTube`; the card shows an iframe `https://www.youtube-nocookie.com/embed/<id>?rel=0`.
- `st-clip` video `อัปคลิป`: progressbar `กำลังอัปโหลดคลิป`, preview `<video>`, save shows `รออัปโหลด…` until done; the card shows `<video src="/api/media/files/<id>.mp4">`.
- `st-member` member sees steps, step clips and video, no `แก้ไขสูตร`.

## How to get to it (user POV)

- `ตั้งค่า` → card `สูตรและต้นทุนขนม` → tab `สูตรขนม` → `+ เพิ่มสูตร` or open a recipe → `แก้ไขสูตร`.

## Driving it with Playwright (lib.cjs)

Preconditions: baseline stack. The journey makes its own ingredients and recipe with a random suffix.

- **Run the journey.** `node .claude/skills/verify-pos-lite/scripts/journeys/recipe-steps.cjs` → `RESULT: PASS`. Covers every sub-feature above.
- **Steps.** `getByRole('listitem', { name: 'ขั้นที่ N' })` in the form and in the card; chips are toggle buttons named after the ingredient.
- **Step clips.** Real MP4s can be recorded in the page: `MediaRecorder(canvas.captureStream(25), { mimeType: 'video/mp4;codecs=avc1' })` (real time, so a 17 s clip takes 17 s); return base64 to Node and `getByLabel('เลือกคลิปขั้นที่ N').setInputFiles({ name, mimeType: 'video/mp4', buffer })`. Check playback with `page.waitForFunction((el) => el.currentTime > 0.5 && !el.paused, handle)`.
- **Recipe clip.** `getByLabel('เลือกคลิปวิดีโอวิธีทำ').setInputFiles(...)`; any bytes are accepted (no length check for this one). 20 MB makes the progress bar visible locally. In the card it is `getByLabel('วิดีโอวิธีทำ <recipe>')` (step clips are videos too).
- **DB / files.** `recipes.photo_id`, `video_id`, `video_youtube_id`; `recipe_steps (recipe_id, position, instruction, media_id → media.kind image|video)`; `recipe_step_ingredients (step_id, ingredient_id)`; the clip file is `$VERIFY_HOME/uploads/<storage_key>`.

## Gotchas

- `sql()` drops empty lines, so a single NULL column returns `[]`, and NULL inside a row reads as `''`; assert NULL with `count(*) … IS NULL`.
- The sandbox has no internet: the YouTube iframe stays gray; check its `src` only. The filler recipe clip cannot be played; check its `src` and stored size. A clip whose length the browser cannot read is accepted (only the 20 MB limit applies).
- Step clip `src` ends with `#t=0.1` (first frame on iPhones).
- Saving replaces all steps (new ids each time); match on `position`, not on ids.
