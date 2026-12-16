#!/usr/bin/env node
// Journey: วิธีทำ. Admin makes a recipe with a photo of the cake, two steps (the first with a photo and
// one ingredient chip, the second with a short clip; a 17 s clip is refused) and a YouTube link. The
// open card shows the photo, the steps with "แป้ง… 400 กรัม", a step clip that plays and pauses on tap,
// and a youtube-nocookie player; เริ่มทำตามสูตร opens one step at a time full screen, the clip playing by
// itself. Editing swaps the link for an uploaded recipe clip. A member sees all of it without edit buttons.
// The step clips are real MP4s recorded in the browser (MediaRecorder), so their playback is proven.
// Not proven here: YouTube playback (no network) and the recipe clip (filler bytes, not a real MP4).
const fs = require('node:fs');
const path = require('node:path');
const v = require('../lib.cjs');

const VERIFY_HOME = process.env.VERIFY_HOME || '/tmp/pos-lite-verify';
const YT = 'dQw4w9WgXcQ';

v.run('recipe-steps', async ({ page, step, shot, sql, login, nav }) => {
  const t = v.tag();
  const flour = `แป้ง${t}`, butter = `เนย${t}`, cake = `เค้ก${t}`;

  await login('admin');
  const png = async (from, to) => Buffer.from(await page.evaluate(([a, b]) => {
    const c = document.createElement('canvas');
    c.width = 1200; c.height = 900;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 1200, 900);
    g.addColorStop(0, a); g.addColorStop(1, b);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1200, 900);
    return c.toDataURL('image/png').split(',')[1];
  }, [from, to]), 'base64');
  const cakePhoto = await png('#7c2d12', '#fbbf24');
  const stepPhoto = await png('#1e3a8a', '#a7f3d0');
  // Real MP4 clips of a colour-cycling canvas, recorded in real time (so this takes ~17 s).
  const [shortClip, longClip] = (await page.evaluate((lengths) => Promise.all(lengths.map(async (ms) => {
    const c = document.createElement('canvas');
    c.width = 480; c.height = 480;
    const ctx = c.getContext('2d');
    let f = 0;
    const timer = setInterval(() => { ctx.fillStyle = `hsl(${(f += 8) % 360},70%,55%)`; ctx.fillRect(0, 0, 480, 480); }, 40);
    const rec = new MediaRecorder(c.captureStream(25), { mimeType: 'video/mp4;codecs=avc1' });
    const parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    rec.start();
    await new Promise((r) => setTimeout(r, ms));
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    clearInterval(timer);
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  })), [3000, 17000])).map((b64) => Buffer.from(b64, 'base64'));
  step(`recorded step clips: ${shortClip.length} and ${longClip.length} bytes`);

  await nav('ตั้งค่า');
  await page.getByRole('link', { name: /สูตรและต้นทุนขนม/ }).click();
  await page.getByRole('button', { name: 'วัตถุดิบ', exact: true }).click();
  for (const [name, size, price] of [[flour, 1000, 45], [butter, 227, 95]]) {
    await page.getByRole('button', { name: '+ เพิ่มวัตถุดิบ' }).click();
    await page.getByLabel('ชื่อวัตถุดิบ').fill(name);
    await page.getByLabel('ขนาดที่ซื้อ').fill(String(size));
    await page.getByLabel('ราคาที่ซื้อ').fill(String(price));
    await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await page.getByRole('button', { name: new RegExp(name) }).waitFor();
  }
  const [[flourId], [butterId]] = [flour, butter].map((n) => sql(`SELECT id FROM ingredients WHERE name = '${n}'`)[0]);

  // Recipe with photo, two steps and a YouTube link.
  await page.getByRole('button', { name: 'สูตรขนม', exact: true }).click();
  await page.getByRole('button', { name: '+ เพิ่มสูตร' }).click();
  const form = page.locator('form');
  await page.getByLabel('ชื่อขนม').fill(cake);
  await form.locator('input[type=file][accept="image/*"]').first().setInputFiles({ name: 'cake.png', mimeType: 'image/png', buffer: cakePhoto });
  await page.getByRole('img', { name: 'รูปขนม (ไม่บังคับ)' }).waitFor();
  await page.getByPlaceholder('12').fill('20');
  await page.getByLabel('วัตถุดิบ', { exact: true }).first().selectOption(flourId);
  await page.getByLabel('ปริมาณ').first().fill('400');
  await page.getByRole('button', { name: '+ เพิ่มวัตถุดิบ' }).click();
  await page.getByLabel('วัตถุดิบ', { exact: true }).nth(1).selectOption(butterId);
  await page.getByLabel('ปริมาณ').nth(1).fill('100');

  await page.getByRole('button', { name: '+ เพิ่มขั้นตอน' }).click();
  await page.getByLabel('วิธีทำขั้นที่ 1').fill('ร่อนแป้งให้ละเอียด');
  await page.getByRole('group', { name: 'วัตถุดิบที่ใช้ในขั้นที่ 1' }).getByRole('button', { name: flour }).click();
  await page.getByLabel('เลือกรูปขั้นที่ 1').setInputFiles({ name: 'step.png', mimeType: 'image/png', buffer: stepPhoto });
  await page.getByRole('img', { name: 'รูปขั้นที่ 1' }).waitFor();
  await page.getByRole('button', { name: '+ เพิ่มขั้นตอน' }).click();
  await page.getByLabel('วิธีทำขั้นที่ 2').fill('อบ 170 องศา 25 นาที');
  const step2Form = page.getByRole('listitem', { name: 'ขั้นที่ 2' });
  await page.getByLabel('เลือกคลิปขั้นที่ 2').setInputFiles({ name: 'long.mp4', mimeType: 'video/mp4', buffer: longClip });
  await step2Form.getByRole('alert').filter({ hasText: 'ใช้ได้ไม่เกิน 15 วินาที' }).waitFor();
  const longError = await step2Form.getByRole('alert').innerText();
  await page.getByLabel('เลือกคลิปขั้นที่ 2').setInputFiles({ name: 'short.mp4', mimeType: 'video/mp4', buffer: shortClip });
  await step2Form.locator('video[aria-label="คลิปขั้นที่ 2"]').waitFor();
  v.expectEqual(await step2Form.getByRole('alert').count(), 0, 'error cleared after a short clip');
  step(`step 2: 17 s clip refused ("${longError}"), 3 s clip uploaded and previewed`);

  await page.getByRole('button', { name: 'ลิงก์ YouTube' }).click();
  await page.getByLabel('ลิงก์ YouTube').fill('ไม่ใช่ลิงก์');
  await page.getByText('ลิงก์นี้ไม่ใช่วิดีโอ YouTube').waitFor();
  await page.getByLabel('ลิงก์ YouTube').fill(`https://youtu.be/${YT}?si=share`);
  await page.locator(`iframe[src*="youtube-nocookie.com/embed/${YT}"]`).waitFor();
  step('form: cake photo, step 1 text + แป้ง chip + photo, step 2 text, YouTube preview');
  await shot('form');
  await page.getByRole('button', { name: 'บันทึกสูตร' }).click();

  const cardButton = page.getByRole('button', { name: new RegExp(cake) });
  await cardButton.click();
  const card = page.locator('li', { has: cardButton });
  await card.getByRole('img', { name: cake }).waitFor();
  await card.getByText('วิธีทำ', { exact: true }).waitFor();
  const step1 = card.getByRole('listitem', { name: 'ขั้นที่ 1' });
  await step1.getByText('ร่อนแป้งให้ละเอียด').waitFor();
  await step1.getByText(`${flour} 400 กรัม`).waitFor();
  v.expectEqual(await step1.getByRole('img', { name: 'ขั้นที่ 1' }).evaluate((el) => el.complete && el.naturalWidth), 1200, 'step photo loaded');
  await card.getByRole('listitem', { name: 'ขั้นที่ 2' }).getByText('อบ 170 องศา 25 นาที').waitFor();
  v.expectEqual(await card.locator('iframe').getAttribute('src'), `https://www.youtube-nocookie.com/embed/${YT}?rel=0`, 'player src');
  step('card: photo, วิธีทำ 1–2 with step photo and "แป้ง… 400 กรัม", youtube-nocookie player');
  await shot('card');

  // Tap the step clip: it plays (silently, looping), tap again: it pauses.
  const clip2 = card.getByRole('listitem', { name: 'ขั้นที่ 2' }).locator('video');
  v.expectEqual(await clip2.evaluate((el) => [el.paused, el.muted, el.loop]), [true, true, true], 'step clip waits for a tap');
  await card.getByRole('button', { name: 'เล่นคลิปขั้นที่ 2' }).click();
  await page.waitForFunction((el) => el.currentTime > 0.5 && !el.paused, await clip2.elementHandle());
  await card.getByRole('button', { name: 'หยุดคลิปขั้นที่ 2' }).click();
  v.expectEqual(await clip2.evaluate((el) => el.paused), true, 'tap again pauses');
  const clipFrame = await clip2.evaluate((el) => [el.videoWidth, Math.round(el.duration)]);
  v.expectEqual(clipFrame, [480, 3], 'step clip decoded (480 px, 3 s)');
  step('card: step 2 clip plays on tap and pauses on the next tap (480 px, 3 s)');

  // Cook along, one step at a time.
  await card.getByRole('button', { name: '▶ เริ่มทำตามสูตร' }).click();
  const viewer = page.getByRole('dialog', { name: `ทำตามสูตร ${cake}` });
  await viewer.getByText('ขั้นที่ 1 จาก 2').waitFor();
  await viewer.getByText('ร่อนแป้งให้ละเอียด').waitFor();
  await viewer.getByText(`${flour} 400 กรัม`).waitFor();
  await viewer.getByRole('img', { name: 'ขั้นที่ 1' }).waitFor();
  v.expectEqual(await viewer.getByRole('button', { name: '← ก่อนหน้า' }).isDisabled(), true, 'no step before the first');
  await shot('viewer-step1');
  await viewer.getByRole('button', { name: 'ถัดไป →' }).click();
  await viewer.getByText('ขั้นที่ 2 จาก 2').waitFor();
  await page.waitForFunction((el) => el.currentTime > 0.3 && !el.paused, await viewer.locator('video').elementHandle());
  await shot('viewer-step2');
  await page.keyboard.press('ArrowLeft');
  await viewer.getByText('ขั้นที่ 1 จาก 2').waitFor();
  await page.keyboard.press('ArrowRight');
  await viewer.getByRole('button', { name: 'เสร็จแล้ว' }).click();
  await viewer.waitFor({ state: 'detached' });
  await card.getByRole('button', { name: 'ดูขั้นที่ 2 เต็มจอ' }).click();
  await viewer.getByText('ขั้นที่ 2 จาก 2').waitFor();
  await page.keyboard.press('Escape');
  await viewer.waitFor({ state: 'detached' });
  step('viewer: 1/2 photo + chip → ถัดไป → 2/2 clip plays by itself; ←/→ keys; เสร็จแล้ว and Esc close; ดูขั้นที่ 2 เต็มจอ opens at 2');

  const [[recipeId, photoId, videoId, yt]] = sql(`SELECT id, photo_id, video_id, video_youtube_id FROM recipes WHERE name = '${cake}'`);
  v.expectEqual([!!photoId, videoId, yt], [true, '', YT], 'recipe photo + youtube id (sql() shows NULL as "")');
  v.expectEqual(sql(`SELECT s.position, s.instruction, m.kind, m.size_bytes FROM recipe_steps s JOIN media m ON m.id = s.media_id WHERE s.recipe_id = ${recipeId} ORDER BY s.position`)
    .map((r) => r.slice(0, 3).concat(Number(r[3]) > 0)),
    [['0', 'ร่อนแป้งให้ละเอียด', 'image', true], ['1', 'อบ 170 องศา 25 นาที', 'video', true]], 'recipe_steps');
  v.expectEqual(Number(sql(`SELECT m.size_bytes FROM recipe_steps s JOIN media m ON m.id = s.media_id WHERE s.recipe_id = ${recipeId} AND s.position = 1`)[0][0]),
    shortClip.length, 'stored step clip is the short one');
  v.expectEqual(sql(`SELECT ingredient_id FROM recipe_step_ingredients si JOIN recipe_steps s ON s.id = si.step_id WHERE s.recipe_id = ${recipeId}`),
    [[flourId]], 'recipe_step_ingredients');

  // Edit: replace the link with an uploaded clip (20 MB, so the progress bar has time to show).
  await card.getByRole('button', { name: 'แก้ไขสูตร' }).click();
  await page.getByRole('button', { name: 'อัปคลิป' }).click();
  const clip = Buffer.alloc(20 * 1024 * 1024, 7);
  await page.getByLabel('เลือกคลิปวิดีโอวิธีทำ').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: clip });
  const sawProgress = await page.getByRole('progressbar', { name: 'กำลังอัปโหลดคลิป' }).waitFor({ timeout: 3000 }).then(() => true, () => false);
  await page.locator('form video[controls]').waitFor(); // the recipe clip preview (step clips have no controls)
  step(`clip uploaded (progress bar seen: ${sawProgress})`);
  await shot('form-clip');
  await page.getByRole('button', { name: 'บันทึกสูตร' }).click();
  await cardButton.click();
  const src = await card.getByLabel(`วิดีโอวิธีทำ ${cake}`).getAttribute('src');
  const [[clipId, clipKey, clipSize]] = sql(`SELECT m.id, m.storage_key, m.size_bytes FROM recipes r JOIN media m ON m.id = r.video_id WHERE r.id = ${recipeId}`);
  v.expectEqual(src, `/api/media/files/${clipKey}`, 'video src');
  v.expectEqual([Number(clipSize), fs.statSync(path.join(VERIFY_HOME, 'uploads', clipKey)).size], [clip.length, clip.length], 'clip stored');
  v.expectEqual(sql(`SELECT count(*) FROM recipes WHERE id = ${recipeId} AND video_youtube_id IS NULL`), [['1']], 'youtube link cleared');
  v.expectEqual(await card.locator('iframe').count(), 0, 'no YouTube player');
  step(`card shows <video src=${src}>, file ${clipId} stored (${clipSize} bytes), YouTube id cleared`);
  await shot('card-clip');

  // Member sees steps and video, no edit button.
  await page.context().clearCookies();
  await login('member');
  await nav('ตั้งค่า');
  await page.getByRole('link', { name: /สูตรและต้นทุนขนม/ }).click();
  await page.getByRole('button', { name: new RegExp(cake) }).click();
  const memberCard = page.locator('li', { has: page.getByRole('button', { name: new RegExp(cake) }) });
  await memberCard.getByRole('listitem', { name: 'ขั้นที่ 1' }).getByText('ร่อนแป้งให้ละเอียด').waitFor();
  await memberCard.getByLabel(`วิดีโอวิธีทำ ${cake}`).waitFor();
  await memberCard.getByRole('button', { name: 'เล่นคลิปขั้นที่ 2' }).waitFor();
  v.expectEqual(await memberCard.getByRole('button', { name: 'แก้ไขสูตร' }).count(), 0, 'member has no edit');
  step('member: steps, step clip and video visible, no แก้ไขสูตร');
  await shot('member-card');
});
