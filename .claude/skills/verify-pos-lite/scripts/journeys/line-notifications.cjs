#!/usr/bin/env node
// Journey: Settings → แจ้งเตือน LINE (admin). The real LINE API is not reachable from the throwaway
// stack, so: (1) connecting with made-up keys must show an error and save nothing; (2) the
// "connected" state is then seeded straight into pos_lite_verify (fake token, two chats) to drive the
// rest of the page: switch a chat on, save the daily-summary settings, and disconnect. A member
// must not see the card. Nothing here sends a real LINE message.
const { execFileSync } = require('node:child_process');
const v = require('../lib.cjs');

const DB = `postgres://pos_lite@127.0.0.1:${process.env.VERIFY_PG_PORT || 55432}/pos_lite_verify`;
const seedSql = (query) => execFileSync('psql', [DB, '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-c', query]);
const hex = (n) => [...Array(n)].map(() => Math.floor(Math.random() * 16).toString(16)).join('');

v.run('line-notifications', async ({ page, step, shot, sql, login, nav }) => {
  seedSql('DELETE FROM line_recipients; DELETE FROM line_settings;');
  const baseAudit = v.maxId('audit_logs');

  await login('admin');
  await nav('ตั้งค่า');

  // Opening days: store A closes on Sundays (tap อา), then opens again at the end.
  const [[storeA]] = sql(`SELECT id FROM stores WHERE name = '${v.STORES.a}'`);
  const days = page.getByRole('group', { name: `วันเปิดร้าน ${v.STORES.a}` });
  await days.getByRole('button', { name: 'อา เปิด' }).click();
  await days.getByRole('button', { name: 'อา หยุด' }).waitFor();
  v.expectEqual(sql(`SELECT open_weekdays FROM stores WHERE id = ${storeA}`), [['{1,2,3,4,5,6}']], 'Sunday off stored');
  step('store A: Sunday switched off in Settings → ร้านค้า');
  await shot('open-days');

  await page.getByRole('link', { name: /แจ้งเตือน LINE/ }).click();
  await page.getByRole('heading', { name: 'แจ้งเตือน LINE' }).waitFor();
  const webhookUrl = await page.getByLabel('Webhook URL').inputValue();
  v.expectEqual(webhookUrl, `${v.BASE_URL}/api/line/webhook`, 'webhook URL shown for copying');
  step(`setup guide and webhook URL shown: ${webhookUrl}`);
  await shot('not-connected');

  // Made-up keys: LINE is unreachable (or rejects them) → an error, nothing saved.
  await page.getByLabel('Channel secret').fill(hex(32));
  await page.getByLabel('Channel access token (long-lived)').fill('fake' + hex(60));
  await page.getByRole('button', { name: 'เชื่อมต่อ', exact: true }).click();
  const alert = page.getByRole('alert');
  await alert.waitFor();
  step(`connect with made-up keys → "${await alert.innerText()}"`);
  v.expectEqual(sql(`SELECT count(*) FROM line_settings WHERE channel_access_token IS NOT NULL`), [['0']], 'nothing saved');
  await shot('connect-error');

  // Seed the connected state (precondition only reachable with a real LINE account).
  const onId = 'U' + hex(32);
  const goneId = 'C' + hex(32);
  seedSql(`INSERT INTO line_settings (channel_secret, channel_access_token, bot_name, bot_basic_id, app_url)
           VALUES ('${hex(32)}', 'seeded-${hex(20)}', 'ร้านทดสอบ LINE', '@123abcde', '${v.BASE_URL}');
           INSERT INTO line_recipients (line_id, type, name) VALUES ('${onId}', 'user', 'แม่ (ทดสอบ)');
           INSERT INTO line_recipients (line_id, type, name, is_connected) VALUES ('${goneId}', 'group', 'กลุ่มเก่า', FALSE);`);
  step('seeded via SQL: connected settings + 2 chats (one left its group)');
  await page.reload();
  await page.getByText('เชื่อมต่อแล้ว ✅').waitFor();
  await page.getByText('ร้านทดสอบ LINE').waitFor();
  await page.getByText('บอทออกจากกลุ่มแล้ว').waitFor();
  const html = await page.content();
  v.expectEqual(html.includes('seeded-'), false, 'access token never reaches the page');
  await shot('connected');

  // Switch the person on.
  const row = page.locator('li', { hasText: 'แม่ (ทดสอบ)' });
  await row.getByRole('checkbox', { name: 'รับแจ้งเตือน' }).check();
  for (let i = 0; i < 20 && sql(`SELECT is_enabled FROM line_recipients WHERE line_id='${onId}'`)[0][0] !== 't'; i++) {
    await page.waitForTimeout(100);
  }
  v.expectEqual(sql(`SELECT is_enabled FROM line_recipients WHERE line_id='${onId}'`), [['t']], 'chat switched on');
  v.expectEqual(
    await page.locator('li', { hasText: 'กลุ่มเก่า' }).getByRole('checkbox').isDisabled(),
    true,
    'a chat that left cannot be switched on',
  );
  step('chat switched on; the group that left is disabled');

  // Reminder at 20:00, daily summary at 07:00 about yesterday.
  const settings = page.locator('section', { has: page.getByRole('heading', { name: 'แจ้งเตือนอะไรบ้าง' }) });
  await settings.getByRole('checkbox', { name: /เตือนให้บันทึก/ }).check();
  await settings.getByLabel('เตือนเวลา (เวลาไทย)').selectOption('20');
  await settings.getByRole('checkbox', { name: /สรุปยอดประจำวัน/ }).check();
  await settings.getByLabel('ส่งเวลา (เวลาไทย)').selectOption('7');
  await settings.getByRole('button', { name: 'เมื่อวาน (ส่งตอนเช้า)' }).click();
  await settings.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await settings.getByText('บันทึกแล้ว ✓').waitFor();
  v.expectEqual(
    sql(`SELECT notify_pending, daily_summary, summary_hour, summary_day, reminder, reminder_hour FROM line_settings`),
    [['t', 't', '7', 'yesterday', 't', '20']],
    'settings stored',
  );
  await settings.getByText(/ยังไม่พบตัวตั้งเวลาของระบบ/).waitFor();
  step('reminder 20:00 and daily summary 07:00 / yesterday saved; warning shown while no timer has run yet');
  await shot('settings-saved');

  const audit = sql(`SELECT action, summary FROM audit_logs WHERE id > ${baseAudit} AND entity = 'line' ORDER BY id`);
  step(`audit: ${JSON.stringify(audit)}`);
  v.expectEqual(audit.map((r) => r[0]), ['update', 'update'], 'switch-on and settings are in the activity log');

  // Disconnect.
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'ยกเลิกการเชื่อมต่อ' }).click();
  await page.getByRole('button', { name: 'เชื่อมต่อ', exact: true }).waitFor();
  v.expectEqual(sql(`SELECT count(*) FROM line_recipients`), [['0']], 'chats deleted on disconnect');
  v.expectEqual(sql(`SELECT channel_secret IS NULL, channel_access_token IS NULL FROM line_settings`), [['t', 't']], 'keys deleted');
  step('disconnected: keys and chats removed');
  await shot('disconnected');

  // Put store A back to every day (other journeys expect the seed state).
  await nav('ตั้งค่า');
  await page.getByRole('group', { name: `วันเปิดร้าน ${v.STORES.a}` }).getByRole('button', { name: 'อา หยุด' }).click();
  await page.getByRole('group', { name: `วันเปิดร้าน ${v.STORES.a}` }).getByRole('button', { name: 'อา เปิด' }).waitFor();
  v.expectEqual(sql(`SELECT open_weekdays FROM stores WHERE id = ${storeA}`), [['{0,1,2,3,4,5,6}']], 'Sunday back on');

  // A member does not see the card and cannot open the API.
  await page.context().clearCookies();
  await login('member');
  await nav('ตั้งค่า');
  await page.getByRole('heading', { name: 'ตั้งค่า' }).waitFor();
  v.expectEqual(await page.getByRole('link', { name: /แจ้งเตือน LINE/ }).count(), 0, 'no LINE card for members');
  const status = await page.evaluate(async () => (await fetch('/api/line')).status);
  v.expectEqual(status, 403, 'member gets 403 from /api/line');
  step('member: no card, /api/line → 403');
});
