// หน้าตั้งค่า 3 แท็บ (รูปแบบหน้าเว็บ · Widget · เกี่ยวกับ) — แท็บรูปแบบหน้าเว็บเหลือเฉพาะโหมดสี สว่าง/มืด/ตามระบบ (js/app.js: SETTINGS_TABS · settingsLookHtml · bindSettingsLook)
//   ระบบธีมที่ผู้ใช้สร้างเอง (พื้นหลัง/สีหลัก/ความโปร่งใส/ชุดตั้งค่าของฉัน) ถูกถอดออกแล้ว · ธีมสำเร็จรูปให้เลือกจะเพิ่มภายหลัง
// วิธีรัน: node tests/settings-tabs.test.js
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
let pass = 0, fail = 0;
const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m + (!c && x !== undefined ? ' ' + JSON.stringify(x) : '')); };
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://example.test/', runScripts: 'outside-only' });
const w = dom.window;
w.matchMedia = () => ({ matches: false, addEventListener() {} });
w.eval(read('js/theme.js'));

// ดึงเฉพาะส่วนที่ต้องทดสอบจาก app.js (ไฟล์ทั้งไฟล์ผูกกับ DOM/Firebase)
const src = read('js/app.js');
const grab = (startRe, endRe) => { const a = src.search(startRe); const b = src.slice(a).search(endRe); return src.slice(a, a + b); };
const code = [
  grab(/const SETTINGS_TABS/, /\nfunction settingsLookHtml/),
  grab(/function settingsLookHtml/, /\n\/\/ -{10} ติดตั้งแอป/),
  grab(/function bindSettingsLook/, /\nfunction renderSettings/)
].join('\n');
w.icon = () => '';
w.escapeHtml = s => String(s);
w.initNavPill = () => {};
w.eval(code + '\nwindow.__t = { SETTINGS_TABS, settingsLookHtml, bindSettingsLook };');
const t = w.__t;

console.log('แท็บ');
ok(t.SETTINGS_TABS.length === 3 && t.SETTINGS_TABS.map(x => x[0]).join() === 'look,widget,about', 'มี 3 แท็บ: look (รูปแบบหน้าเว็บ) · widget (Widget) · about (เกี่ยวกับ)', t.SETTINGS_TABS);

console.log('รูปแบบหน้าเว็บ (เหลือเฉพาะโหมดสี)');
const view = w.document.createElement('div');
view.innerHTML = t.settingsLookHtml();
ok(['auto', 'light', 'dark'].every(m => !!view.querySelector('.theme-opt[data-theme-pref="' + m + '"]')) && view.querySelectorAll('.theme-opt').length === 3, 'มีปุ่มโหมดสี 3 ปุ่ม: ตามระบบ / สว่าง / มืด');
ok(!view.querySelector('[data-bg-pref],[data-bg-mode],[data-bg-pat],#bg-custom-panel,.bg-opt'), 'ไม่มีช่องเลือก/สร้างพื้นหลังแล้ว');
ok(!view.querySelector('[data-look-color],[data-look-reset],input[type="range"],input[type="color"],#look-glass'), 'ไม่มีตัวปรับสีหลัก/ความโปร่งใส/กระจกแล้ว');
ok(!view.querySelector('#preset-name,.preset-list,[data-preset-save]'), 'ไม่มี "ชุดตั้งค่าของฉัน" แล้ว');
t.bindSettingsLook(view);
const press = m => view.querySelector('.theme-opt[data-theme-pref="' + m + '"]').getAttribute('aria-pressed');
ok(press('auto') === 'true' && press('dark') === 'false', 'เริ่มต้น: ปุ่ม "ตามระบบ" ถูกเลือก');
view.querySelector('.theme-opt[data-theme-pref="dark"]').click();
ok(w.getThemePref() === 'dark' && w.document.documentElement.dataset.theme === 'dark' && press('dark') === 'true' && press('auto') === 'false', 'กดโหมดมืด → ใช้ทันที และปุ่มอัปเดตสถานะ');

console.log('ซอร์สไม่เหลือของระบบธีมเดิม');
const css = read('css/style.css'), rulesTxt = read('firestore.rules');
const gone = ['BG_OPTIONS', 'BG_SHOWN', 'bgShownGroupsHtml', 'getBgPref', 'setBgPref', 'setBgCustom', 'getLookPref', 'setLookPref', 'LookPreset', 'initBgCustom', 'initPresets', 'initLook'];
const appSrc = src + read('js/theme.js') + read('js/auth.js');
ok(gone.every(n => !appSrc.includes(n)), 'js/app.js · theme.js · auth.js ไม่อ้างถึงฟังก์ชันของระบบธีมเดิม', gone.filter(n => appSrc.includes(n)));
ok(!/--bgp-|data-bg|\.bg-opt|\.bg-grid|\.preset-|\.look-sw|\.set-bg|\.set-look|\.set-preset/.test(css), 'css/style.css ไม่เหลือสไตล์ของพื้นหลัง/ชุดตั้งค่า/สีหลักที่ผู้ใช้ปรับ');

// ---------- เอฟเฟกต์กระจกของการ์ด (theme.js ตั้ง data-glass="on" ตายตัว · style.css: :root[data-glass="on"]) ----------
console.log('เอฟเฟกต์กระจก');
const docsPart = css.slice(css.indexOf('/* @bundle docs'));
ok(w.document.documentElement.dataset.glass === 'on', 'theme.js ตั้ง data-glass="on" ให้เป็นค่าเริ่มต้น');
ok(/--card-bf:\s*blur\(/.test(css) && /@media \(prefers-reduced-transparency: reduce\)\s*\{\s*:root\s*\{\s*--card-bf:\s*none/.test(css), 'มีตัวแปร --card-bf และปิดเบลอเมื่อผู้ใช้ตั้ง "ลดความโปร่งใส" ในระบบ');
ok(/@media print\s*\{\s*:root\s*\{\s*--card-bf:\s*none/.test(css), 'ปิดเบลอตอนพิมพ์');
ok(/:root\[data-glass="on"\] \.card,[^{]*\.rec-card\s*\{[^}]*var\(--card-glass\)[^}]*backdrop-filter/.test(css), '.card / .rec-card ที่พื้นทึบ → พื้นโปร่ง + เบลอเมื่อเปิดกระจก');
ok(/:root\[data-glass="on"\] \.doc-section/.test(docsPart) && !/:root\[data-glass="on"\] \.doc-section/.test(css.slice(0, css.indexOf('/* @bundle docs'))), 'การ์ดฟอร์มเอกสารอยู่ในบล็อก docs (ไม่ปนกับ CSS หน้าหลัก)');
ok(/hasOnly\(\[[^\]]*'glass'[^\]]*\]\)/.test(rulesTxt), 'firestore.rules ยังรับ look.glass (ฟิลด์เก่าในเอกสารผู้ใช้เดิม)');

// ---------- ปุ่มติดตั้งแอป (js/pwa.js: PwaInstall · js/app.js: installCardHtml / bindInstallCard) ----------
console.log('ติดตั้งแอป');
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
const AND = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36';
const DESK = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36';
function pwaEnv(userAgent, standalone) {
  const d = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.test/', runScripts: 'outside-only' });
  Object.defineProperty(d.window.navigator, 'userAgent', { get: () => userAgent });
  d.window.matchMedia = () => ({ matches: !!standalone, addEventListener() {} });
  d.window.eval(read('js/pwa.js'));
  return d.window;
}
function fireInstall(win, outcome) {
  const e = new win.Event('beforeinstallprompt', { cancelable: true });
  e.prompt = () => { e.called = true; };
  e.userChoice = Promise.resolve({ outcome });
  win.dispatchEvent(e);
  return e;
}
(async () => {
  let p = pwaEnv(DESK); fireInstall(p, 'accepted');
  ok(p.PwaInstall.mode() === 'none', 'คอมพิวเตอร์ → ไม่แสดงปุ่มติดตั้ง (แสดงเฉพาะมือถือ)');
  p = pwaEnv(AND);
  ok(p.PwaInstall.mode() === 'none', 'Android ที่เบราว์เซอร์ยังไม่ส่ง beforeinstallprompt → ไม่แสดง');
  let changed = 0; p.PwaInstall.onChange(() => changed++);
  const ev = fireInstall(p, 'accepted');
  ok(p.PwaInstall.mode() === 'prompt' && changed === 1 && ev.defaultPrevented, 'Android + beforeinstallprompt → mode prompt และแจ้งผู้ฟัง');
  ok((await p.PwaInstall.prompt()) === true && ev.called === true, 'กดติดตั้ง → เรียก prompt() และคืน true เมื่อผู้ใช้ยอมรับ');
  ok(p.PwaInstall.mode() === 'none' && (await p.PwaInstall.prompt()) === false, 'หลังใช้ event แล้วเรียกซ้ำไม่ได้');
  p = pwaEnv(AND); fireInstall(p, 'dismissed');
  ok((await p.PwaInstall.prompt()) === false, 'ผู้ใช้ปฏิเสธ → คืน false');
  p = pwaEnv(AND); fireInstall(p, 'accepted'); p.dispatchEvent(new p.Event('appinstalled'));
  ok(p.PwaInstall.mode() === 'installed', 'appinstalled → installed (ซ่อนการ์ด)');
  p = pwaEnv(IOS);
  ok(p.PwaInstall.mode() === 'ios', 'iPhone (Safari) → mode ios แสดงขั้นตอน');
  p = pwaEnv(IOS, true);
  ok(p.PwaInstall.mode() === 'installed', 'เปิดจากแอปที่ติดตั้งแล้ว (standalone) → installed (ซ่อนการ์ด)');
  p = pwaEnv(AND, true); fireInstall(p, 'accepted');
  ok(p.PwaInstall.mode() === 'installed', 'Android เปิดจากแอปที่ติดตั้งแล้ว → installed');

  // การ์ดในหน้า: ใช้โค้ดจริงจาก app.js
  const cardCode = grab(/function installCardHtml/, /\nfunction settingsAboutHtml/);
  const run = (win, mode) => {
    win.document.body.innerHTML = '<div id="install-slot"></div>';
    win.PwaInstall = { _m: mode, mode() { return this._m; }, subs: [], onChange(fn) { this.subs.push(fn); return () => {}; }, async prompt() { this.asked = true; return true; } };
    win.toasts = []; win.showToast = (m) => win.toasts.push(m);
    win.eval(cardCode + '\nwindow.bindInstallCard = bindInstallCard;');
    win.bindInstallCard(win.document.getElementById('install-slot'));
    return win.document.getElementById('install-slot');
  };
  let slot = run(w, 'none');
  ok(slot.innerHTML === '', 'mode none/installed → ไม่มีการ์ด');
  slot = run(w, 'ios');
  const btn = slot.querySelector('#pwa-install-btn'), steps = slot.querySelector('#pwa-ios-steps');
  ok(!!btn && !!steps && steps.classList.contains('hidden') && btn.getAttribute('aria-expanded') === 'false', 'iPhone: มีปุ่ม "ดูวิธีติดตั้ง" และขั้นตอนซ่อนอยู่');
  btn.click();
  ok(!steps.classList.contains('hidden') && btn.getAttribute('aria-expanded') === 'true' && steps.querySelectorAll('li').length === 3, 'กดแล้วแสดงขั้นตอน 3 ข้อ');
  btn.click();
  ok(steps.classList.contains('hidden'), 'กดอีกครั้งซ่อนขั้นตอน');
  slot = run(w, 'prompt');
  ok(!slot.querySelector('#pwa-ios-steps') && slot.querySelector('#pwa-install-btn').textContent === 'ติดตั้งแอป', 'Android: ปุ่ม "ติดตั้งแอป" ไม่มีขั้นตอน iOS');
  slot.querySelector('#pwa-install-btn').click();
  await new Promise(r => setTimeout(r, 0));
  ok(w.PwaInstall.asked === true && w.toasts.length === 1, 'กดแล้วเรียก PwaInstall.prompt() และแจ้งเมื่อสำเร็จ');

})().then(() => {
console.log('\n' + pass + ' ผ่าน · ' + fail + ' ไม่ผ่าน');
process.exit(fail ? 1 : 0);
});
