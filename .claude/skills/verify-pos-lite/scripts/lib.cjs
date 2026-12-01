// Shared Playwright harness for POS-Lite verification journeys.
// Usage inside a journey:  const v = require('../lib.cjs'); await v.run('name', async ({ page, step, shot, sql }) => { ... })
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const REPO = path.resolve(__dirname, '../../../..');
const BASE_URL = process.env.VERIFY_BASE_URL || `http://127.0.0.1:${process.env.VERIFY_APP_PORT || 3901}`;
const DATABASE_URL = `postgres://pos_lite@127.0.0.1:${process.env.VERIFY_PG_PORT || 55432}/pos_lite_verify`;
const PASSWORD = 'verify-pass-123';
const USERS = { admin: 'verify_admin', member: 'verify_member' };
const STORES = { a: 'ร้านทดสอบ A', b: 'ร้านทดสอบ B' };
const EVIDENCE_ROOT = process.env.VERIFY_EVIDENCE || path.join(REPO, '.verify-evidence');

/** Read-only SQL against the throwaway verify DB only. Returns rows as arrays of strings. */
function sql(query) {
  if (!/pos_lite_verify$/.test(DATABASE_URL)) throw new Error('refusing: not the verify database');
  const out = execFileSync('psql', [DATABASE_URL, '-X', '-A', '-t', '-F', '\t', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf8' });
  return out.split('\n').filter(Boolean).map((line) => line.split('\t'));
}

/** Today in Thailand (what the app's date pickers default to in our Asia/Bangkok browser). */
function todayBangkok() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
}

async function login(page, role = 'admin') {
  await page.goto(BASE_URL + '/');
  await page.getByLabel('ชื่อผู้ใช้').fill(USERS[role]);
  await page.getByLabel('รหัสผ่าน').fill(PASSWORD);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'วันนี้' }).waitFor();
}

/** Header store selector: a store name from STORES, or 'ทุกร้าน'. */
async function selectStore(page, label) {
  await page.getByRole('banner').getByLabel('เลือกร้าน').selectOption({ label });
}

async function nav(page, tab) { // 'วันนี้' | 'ประวัติ' | 'บันทึก' | 'รายงาน' | 'ตั้งค่า'
  await page.getByRole('navigation').getByRole('link', { name: tab, exact: true }).click();
}

async function run(name, fn) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join(EVIDENCE_ROOT, `${name}-${stamp}`);
  fs.mkdirSync(dir, { recursive: true });
  const logFile = path.join(dir, 'steps.log');
  const step = (msg) => { const line = `[${new Date().toISOString()}] ${msg}`; console.log(line); fs.appendFileSync(logFile, line + '\n'); };
  let n = 0;
  const browser = await chromium.launch();
  // Phone-sized, Thai locale and Thailand time: how the real users run it.
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'th-TH', timezoneId: 'Asia/Bangkok',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const api = [];
  page.on('response', async (res) => {
    const url = res.url();
    if (!url.includes('/api/')) return;
    const req = res.request();
    api.push({ method: req.method(), url: url.replace(BASE_URL, ''), status: res.status(), body: req.postData() || undefined });
  });
  page.on('pageerror', (err) => step(`PAGE ERROR: ${err.message}`));
  const shot = async (label) => {
    const file = path.join(dir, `${String(++n).padStart(2, '0')}-${label}.png`);
    await page.screenshot({ path: file, fullPage: true });
    step(`screenshot ${path.basename(file)}`);
  };
  let failed = null;
  try {
    await fn({
      page, step, shot, sql, dir,
      login: (r) => login(page, r), selectStore: (s) => selectStore(page, s), nav: (t) => nav(page, t),
      quickEntry: (m, r) => quickEntry(page, m, r), addStore: (n) => addStore(page, n), apiGet: (p) => apiGet(page, p),
    });
  } catch (err) {
    failed = err;
    step(`FAIL: ${err.stack || err}`);
    await shot('failure').catch(() => {});
  } finally {
    fs.writeFileSync(path.join(dir, 'api.json'), JSON.stringify(api, null, 2));
    await browser.close();
  }
  step(failed ? `RESULT: FAIL  evidence=${dir}` : `RESULT: PASS  evidence=${dir}`);
  process.exitCode = failed ? 1 : 0;
}

/** Random lowercase Latin suffix. Digits would be parsed as prices by quick entry, so letters only. */
function tag(n = 5) {
  return Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');
}

/** Money as the app displays it (th-TH, up to 2 decimals): "3000.00" -> "3,000". */
function fmt(amount) {
  return new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 }).format(Number(amount));
}

/** Max id of a table, for baseline-delta assertions. */
function maxId(table) {
  return Number(sql(`SELECT coalesce(max(id),0) FROM ${table}`)[0][0]);
}

/** Record page → พิมพ์ข้อความ → type → wait for the save confirmation text. */
async function quickEntry(page, message, expectResult) {
  await nav(page, 'บันทึก');
  await page.getByRole('button', { name: 'พิมพ์ข้อความ' }).click();
  await page.getByLabel('พิมพ์สิ่งที่ซื้อหรือขายวันนี้').fill(message);
  // Wait for the debounced preview of the last item before saving.
  await page.locator('li', { hasText: /✓|⏳/ }).first().waitFor();
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click();
  await page.getByText(expectResult).waitFor();
}

/** Settings → ร้านค้า → add a store through the UI; returns its id. */
async function addStore(page, name) {
  await nav(page, 'ตั้งค่า');
  await page.getByPlaceholder('ชื่อร้านใหม่').fill(name);
  await page.getByRole('button', { name: 'เพิ่มร้าน' }).click();
  await page.locator('li', { hasText: name }).getByRole('button', { name: 'แก้ชื่อ' }).waitFor();
  return sql(`SELECT id FROM stores WHERE name = '${name.replace(/'/g, "''")}'`)[0][0];
}

/** GET an /api path with the page's own session cookie. */
async function apiGet(page, pathAndQuery) {
  const res = await page.request.get(BASE_URL + '/api' + pathAndQuery);
  if (!res.ok()) throw new Error(`GET ${pathAndQuery} -> ${res.status()}`);
  return res.json();
}

function expectEqual(actual, expected, what) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${what}: expected ${e}, got ${a}`);
}

module.exports = { run, sql, login, selectStore, nav, todayBangkok, expectEqual, tag, fmt, maxId, BASE_URL, USERS, STORES, PASSWORD };
