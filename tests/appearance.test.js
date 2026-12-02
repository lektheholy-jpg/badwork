// หน้าตาแอปตามบัญชี Google (เหลือเฉพาะโหมดสว่าง/มืด/ตามระบบ): theme.js (getAppearance / setAppearance / resetAppearance + เหตุการณ์ myscore:appearance)
//   + appearanceSync ใน js/auth.js (ดึงตอนล็อกอิน · ส่งขึ้นแบบหน่วงเวลา · เครื่องที่ใช้ร่วมกัน) + firestore.rules ต้องยอมรับฟิลด์ appearance
//   ระบบธีมที่ผู้ใช้สร้างเอง (พื้นหลัง/สีหลัก/ความโปร่งใส/ชุดตั้งค่าของฉัน) ถูกถอดออกแล้ว — เทสต์นี้ตรวจว่าถอดออกจริงและค่าเก่าที่ค้างไม่ทำให้พัง
// วิธีรัน: npm run test:appearance
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
let pass = 0, fail = 0;
const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m + (!c && x !== undefined ? ' ' + JSON.stringify(x) : '')); };
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ---------- 1) theme.js ----------
function themeEnv(local = {}, style = '') {
  const dom = new JSDOM('<!doctype html><html' + (style ? ' style="' + style + '"' : '') + '><head><meta name="theme-color" content="#fff"></head><body></body></html>', { url: 'https://example.test/', runScripts: 'outside-only' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  Object.entries(local).forEach(([k, v]) => w.localStorage.setItem(k, v));
  w.eval(read('js/theme.js'));
  return w;
}

(function themeTests() {
  console.log('theme.js');
  const w = themeEnv();
  const gone = ['getBgPref', 'setBgPref', 'getBgCustom', 'setBgCustom', 'BG_OPTIONS', 'BG_PATTERNS', 'bgCssOf', 'bgPresetCss', 'presetBgCss',
    'getLookPref', 'setLookPref', 'resetLookPref', 'getLookDefaults', 'getLookPresets', 'saveLookPreset', 'applyLookPreset', 'deleteLookPreset'];
  ok(gone.every(n => typeof w[n] === 'undefined'), 'ถอด API ธีมที่ผู้ใช้สร้างเอง (พื้นหลัง/สีหลัก/ชุดตั้งค่า) ออกครบ', gone.filter(n => typeof w[n] !== 'undefined'));
  ok(w.document.documentElement.dataset.theme === 'light' && w.getThemePref() === 'auto', 'เริ่มต้น: ตามระบบ (สว่าง)');
  ok(w.document.documentElement.dataset.glass === 'on', 'เอฟเฟกต์กระจกเปิดตายตัว (ค่าเริ่มต้นเดิม)');

  let fired = 0;
  w.document.addEventListener('myscore:appearance', () => fired++);
  w.setThemePref('dark');
  ok(fired === 1 && w.getThemePref() === 'dark' && w.document.documentElement.dataset.theme === 'dark', 'เลือกโหมดมืด → ส่งเหตุการณ์ 1 ครั้ง ใช้กับหน้า และบันทึกค่า');
  ok(w.document.querySelector('meta[name="theme-color"]').getAttribute('content') === '#1A1210', 'แถบสถานะมือถือเปลี่ยนตามโหมดมืด');
  w.setThemePref('light');
  ok(fired === 2 && w.document.querySelector('meta[name="theme-color"]').getAttribute('content') === '#FFF8F0', 'กลับโหมดสว่าง → ส่งเหตุการณ์ และสีแถบสถานะกลับ');

  const a = w.getAppearance();
  ok(Object.keys(a).join() === 'theme' && a.theme === 'light', 'getAppearance คืนเฉพาะ theme', a);

  // นำค่าไปใช้บนเครื่องใหม่ → เหมือนเดิมและไม่ส่งเหตุการณ์ (กันวนส่งกลับคลาวด์)
  const w2 = themeEnv();
  let fired2 = 0;
  w2.document.addEventListener('myscore:appearance', () => fired2++);
  ok(w2.setAppearance({ theme: 'dark' }) === true && w2.getAppearance().theme === 'dark', 'setAppearance รับค่าจากคลาวด์');
  ok(fired2 === 0, 'setAppearance ไม่ส่งเหตุการณ์');
  ok(w2.document.documentElement.dataset.theme === 'dark', 'ธีมมืดถูกนำไปใช้กับหน้า');

  // ค่าเสียจากคลาวด์ต้องถูกกรอง ไม่ทำให้แอปพัง · ฟิลด์เก่าของระบบธีมเดิมถูกเมิน
  const w3 = themeEnv();
  w3.setAppearance({ theme: 'neon', bg: '{"t":"solid","c":["javascript:alert(1)"]}', look: { pc: 'red', card: 999 }, presets: '[{"name":"x"}]' });
  ok(w3.getAppearance().theme === 'auto', 'theme ที่ไม่รู้จัก → auto');
  w3.setAppearance({ theme: 'dark', bg: 'berry', look: { pc: '#e83e7a' }, presets: '[]' });
  ok(w3.getAppearance().theme === 'dark' && w3.localStorage.getItem('myscore-bg') === null && w3.localStorage.getItem('myscore-look') === null && w3.localStorage.getItem('myscore-presets') === null,
    'ฟิลด์เก่า bg / look / presets จากคลาวด์ถูกเมิน ไม่เขียนลงเครื่อง');
  ok(w3.setAppearance(null) === false && w3.setAppearance('x') === false, 'ข้อมูลที่ไม่ใช่ object ถูกปฏิเสธ');

  w2.resetAppearance();
  ok(w2.getAppearance().theme === 'auto' && fired2 === 0, 'resetAppearance กลับค่าเริ่มต้น และไม่ส่งเหตุการณ์');

  // ค่าเก่าที่ค้างในเครื่องจากระบบเดิมต้องถูกล้าง (พื้นหลัง/สีหลัก/ความโปร่งใส/ชุดตั้งค่า + ตัวแปรบน :root)
  const w4 = themeEnv({ 'myscore-bg': 'uisky', 'myscore-look': '{"pc":"#7b52e6","card":40}', 'myscore-presets': '[{"id":"a"}]', 'myscore-theme': 'dark' },
    '--page-bg:linear-gradient(red,blue);--primary:#7b52e6;--card-glass:rgb(0 0 0 / 50%);--on-bg:#fff');
  const st = w4.document.documentElement.style;
  ok(['myscore-bg', 'myscore-look', 'myscore-presets'].every(k => w4.localStorage.getItem(k) === null), 'ล้างค่าพื้นหลัง/สี/ชุดตั้งค่าเก่าที่ค้างในเครื่อง');
  ok(!st.getPropertyValue('--page-bg') && !st.getPropertyValue('--primary') && !st.getPropertyValue('--card-glass') && !st.getPropertyValue('--on-bg'), 'ล้างตัวแปรสีที่ระบบเดิมเคยตั้งบน :root');
  ok(w4.getThemePref() === 'dark', 'โหมดสว่าง/มืดที่ผู้ใช้เลือกไว้ยังอยู่');
})();

// ---------- 2) appearanceSync ใน auth.js ----------
// สร้างสภาพแวดล้อมจำลอง Firebase แล้วรัน js/auth.js จริง · docs = { uid: ข้อมูลเอกสาร users/{uid} }
async function syncEnv({ docs = {}, local = {}, failGet = false, failSet = null }) {
  const dom = new JSDOM(`<!doctype html><html><head><meta name="theme-color" content="#fff"></head><body>
    <button id="google-signin-btn"></button><button id="logout-btn"></button>
    <div id="login-screen"></div><div id="app" class="hidden"></div><div id="auth-loading"></div>
    <span id="user-name"></span><span id="user-email"></span><img id="user-photo"></body></html>`, { url: 'https://example.test/', runScripts: 'outside-only', virtualConsole: new (require('jsdom').VirtualConsole)().sendTo(console, { omitJSDOMErrors: true }) });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  Object.entries(local).forEach(([k, v]) => w.localStorage.setItem(k, v));
  w.eval(read('js/theme.js'));

  const sets = [], toasts = [];
  let authCb = null, renders = 0;
  w.firebase = { firestore: { FieldValue: { serverTimestamp: () => '__TS__' } } };
  w.auth = { onAuthStateChanged: (cb) => { authCb = cb; }, getRedirectResult: () => Promise.resolve(null), signInWithPopup() {}, signOut: async () => {} };
  w.googleProvider = {};
  w.db = {
    waitForPendingWrites: () => Promise.resolve(), terminate: async () => {}, clearPersistence: async () => {},
    collection: () => ({ doc: (uid) => ({
      get: async () => { if (failGet) throw Object.assign(new Error('offline'), { code: 'unavailable' }); return { exists: uid in docs, get: (f) => (docs[uid] || {})[f] }; },
      set: async (data, opt) => { if (failSet && data.appearance) throw Object.assign(new Error('denied'), { code: failSet }); sets.push({ uid, data, opt }); },
    }) }),
  };
  w.showToast = (m) => { toasts.push(m); }; w.safePhotoUrl = () => ''; w.navigate = () => {}; w.closeMobileNav = () => {};
  w.renderSettings = () => { renders++; };
  w.eval(read('js/auth.js') + '\nwindow.__AppState = AppState;');
  const login = async (uid) => {
    await authCb({ uid, displayName: 'ครู', email: uid + '@x.test', photoURL: null });
    await sleep(20);
  };
  const logout = async () => { w.document.getElementById('logout-btn').click(); await sleep(40); };
  const storage = () => Object.fromEntries(Object.keys(w.localStorage).map(k => [k, w.localStorage.getItem(k)]));
  return { w, sets, toasts, login, logout, storage, renders: () => renders };
}
const appearanceSets = (e) => e.sets.filter(s => s.data.appearance);
const lsOf = (e, k) => e.w.localStorage.getItem(k);


(async function syncTests() {
  console.log('appearanceSync (auth.js)');

  // A) มีค่าบนคลาวด์ → ใช้ค่าบนคลาวด์ ไม่อัปโหลดทับ
  let e = await syncEnv({ docs: { u1: { appearance: { theme: 'dark' } } } });
  await e.login('u1');
  ok(e.w.getAppearance().theme === 'dark', 'A: ล็อกอิน → นำค่าจากบัญชีมาใช้');
  ok(appearanceSets(e).length === 0, 'A: ไม่อัปโหลดทับค่าบนคลาวด์');
  ok(lsOf(e, 'myscore-appearance-owner') === 'u1', 'A: จำเจ้าของค่าในเครื่องเป็นบัญชีนี้');

  // A2) เอกสารเก่าที่ยังมีฟิลด์ bg/look/presets จากระบบเดิม → ใช้เฉพาะ theme ไม่พัง
  e = await syncEnv({ docs: { u1: { appearance: { theme: 'light', bg: 'berry', look: { pc: '#e83e7a', card: 20 }, presets: '[]' } } } });
  await e.login('u1');
  ok(e.w.getAppearance().theme === 'light' && lsOf(e, 'myscore-bg') === null && lsOf(e, 'myscore-look') === null, 'A2: เอกสารเก่ามีฟิลด์ธีมเดิม → ใช้เฉพาะ theme ไม่เขียนค่าเก่าลงเครื่อง');

  // B) ยังไม่มีบนคลาวด์ + เครื่องยังไม่มีเจ้าของ → อัปโหลดค่าในเครื่อง
  e = await syncEnv({ docs: { u1: { displayName: 'x' } }, local: { 'myscore-theme': 'light' } });
  await e.login('u1');
  let up = appearanceSets(e);
  ok(up.length === 1 && up[0].uid === 'u1' && up[0].opt.merge === true, 'B: อัปโหลดค่าในเครื่องขึ้นบัญชี (merge ไม่ลบฟิลด์อื่น)');
  ok(up[0] && up[0].data.appearance.theme === 'light' && up[0].data.appearance.updatedAt === '__TS__', 'B: ข้อมูลที่ส่งตรงกับค่าในเครื่อง');
  ok(up[0] && Object.keys(up[0].data.appearance).sort().join() === 'theme,updatedAt', 'B: ส่งเฉพาะ theme + updatedAt (ไม่ส่งฟิลด์ธีมเดิม)', up[0] && Object.keys(up[0].data.appearance));

  // C) เครื่องเป็นของบัญชีอื่น + บัญชีนี้ยังไม่มีค่า → กลับค่าเริ่มต้น ไม่อัปโหลด
  e = await syncEnv({ docs: { u2: {} }, local: { 'myscore-theme': 'dark', 'myscore-appearance-owner': 'u1' } });
  await e.login('u2');
  ok(e.w.getAppearance().theme === 'auto', 'C: ไม่เอาโหมดของบัญชีก่อนหน้ามาใช้');
  ok(appearanceSets(e).length === 0, 'C: ไม่อัปโหลดหน้าตาของคนอื่นขึ้นบัญชีนี้');
  ok(lsOf(e, 'myscore-appearance-owner') === 'u2', 'C: เจ้าของค่าในเครื่องเปลี่ยนเป็นบัญชีนี้');

  // D) ค่าในเครื่องแก้ไว้แต่ยังไม่ขึ้นคลาวด์ (DIRTY) → ส่งค่าในเครื่องขึ้น ไม่ถูกค่าเก่าบนคลาวด์ทับ
  e = await syncEnv({ docs: { u1: { appearance: { theme: 'light' } } },
    local: { 'myscore-theme': 'dark', 'myscore-appearance-owner': 'u1', 'myscore-appearance-dirty': '1' } });
  await e.login('u1');
  up = appearanceSets(e);
  ok(e.w.getAppearance().theme === 'dark' && up.length === 1 && up[0].data.appearance.theme === 'dark', 'D: ค่าที่แก้ค้างไว้ในเครื่องชนะค่าเก่าบนคลาวด์');
  await sleep(20);
  ok(lsOf(e, 'myscore-appearance-dirty') === null, 'D: ส่งสำเร็จแล้วเคลียร์สถานะค้าง');

  // E) แก้หลังล็อกอิน → หน่วงเวลาแล้วส่งครั้งเดียว (กดสลับรัว ๆ)
  e = await syncEnv({ docs: { u1: { appearance: { theme: 'auto' } } } });
  await e.login('u1');
  e.w.setThemePref('dark'); e.w.setThemePref('light'); e.w.setThemePref('dark');
  ok(appearanceSets(e).length === 0 && lsOf(e, 'myscore-appearance-dirty') === 'u1', 'E: ยังไม่ส่งทันที และทำเครื่องหมายค้าง');
  await sleep(1000);
  up = appearanceSets(e);
  ok(up.length === 1 && up[0].data.appearance.theme === 'dark', 'E: ส่งครั้งเดียวด้วยค่าสุดท้าย', up.length);
  ok(lsOf(e, 'myscore-appearance-dirty') === null, 'E: ส่งสำเร็จแล้วเคลียร์สถานะค้าง');

  // F) ดึงจากบัญชีไม่ได้ (ออฟไลน์) → ใช้ค่าในเครื่องต่อ และไม่เขียนทับคลาวด์
  e = await syncEnv({ docs: {}, failGet: true, local: { 'myscore-theme': 'light' } });
  await e.login('u1');
  e.w.setThemePref('dark');
  await sleep(1000);
  ok(e.w.getAppearance().theme === 'dark', 'F: ออฟไลน์ → ใช้ค่าในเครื่องได้ตามปกติ');
  ok(appearanceSets(e).length === 0, 'F: ยังไม่รู้สถานะคลาวด์ → ไม่เขียนทับ');

  // G) เปิดหน้าตั้งค่าค้างอยู่ตอนค่าจากคลาวด์มาถึง → วาดหน้าใหม่
  e = await syncEnv({ docs: { u1: { appearance: { theme: 'dark' } } } });
  e.w.__AppState.currentRoute = 'settings';
  await e.login('u1');
  ok(e.renders() === 1, 'G: วาดหน้าตั้งค่าใหม่ให้ตรงกับค่าที่ซิงค์');

  // H) ออกจากระบบโดยไม่ได้แก้อะไร → ห้ามส่งค่าในเครื่องไปทับคลาวด์ (เครื่องอื่นอาจเพิ่งแก้ใหม่กว่า)
  const docH = { u1: { appearance: { theme: 'light' } } };
  e = await syncEnv({ docs: docH });
  await e.login('u1');
  docH.u1.appearance.theme = 'dark'; // เครื่องอื่นแก้ค่าบนคลาวด์ระหว่างที่เครื่องนี้เปิดค้างไว้
  await e.logout();
  ok(appearanceSets(e).length === 0, 'H: ออกจากระบบโดยไม่ได้แก้ → ไม่เขียนทับคลาวด์', appearanceSets(e).map(x => x.data.appearance.theme));
  // H2) แก้แล้วยังรอส่งแล้วกดออกจากระบบ → ต้องส่งก่อนออก
  e = await syncEnv({ docs: { u1: { appearance: { theme: 'auto' } } } });
  await e.login('u1');
  e.w.setThemePref('dark');
  await e.logout();
  ok(appearanceSets(e).length === 1 && appearanceSets(e)[0].data.appearance.theme === 'dark', 'H2: แก้ค้างอยู่แล้วออกจากระบบ → ส่งขึ้นก่อนออก');

  // I) ธงค้างของบัญชีอื่นต้องไม่ถูกบัญชีนี้ใช้ต่อ (ไม่งั้นครั้งถัดไปจะส่งค่าเก่าทับค่าใหม่บนคลาวด์)
  const docI = { uB: { appearance: { theme: 'light' } } };
  e = await syncEnv({ docs: docI, local: { 'myscore-theme': 'dark', 'myscore-appearance-owner': 'uA', 'myscore-appearance-dirty': 'uA' } });
  await e.login('uB');
  ok(e.w.getAppearance().theme === 'light' && lsOf(e, 'myscore-appearance-dirty') === null, 'I: เปลี่ยนบัญชี → ใช้ค่าของบัญชีใหม่ และล้างธงค้างของบัญชีเดิม');
  docI.uB.appearance.theme = 'dark'; // เครื่องอื่นแก้ค่าของ B
  const e2 = await syncEnv({ docs: docI, local: e.storage() }); // เปิดแอปใหม่ในเครื่องเดิม
  await e2.login('uB');
  ok(e2.w.getAppearance().theme === 'dark' && appearanceSets(e2).length === 0, 'I: ล็อกอินครั้งถัดไปได้ค่าล่าสุดจากคลาวด์ ไม่ถูกค่าเก่าทับ', e2.w.getAppearance().theme);

  // J) เขียนขึ้นบัญชีไม่ผ่าน (rules ยังไม่ deploy) → แจ้งผู้ใช้ครั้งเดียว ไม่เงียบ
  e = await syncEnv({ docs: { u1: { displayName: 'x' } }, failSet: 'permission-denied', local: { 'myscore-theme': 'light' } });
  await e.login('u1');
  e.w.setThemePref('dark'); await sleep(1000); e.w.setThemePref('light'); await sleep(1000);
  ok(e.toasts.filter(m => /ซิงค์หน้าตา/.test(m)).length === 1, 'J: permission-denied → แจ้งเตือนครั้งเดียว', e.toasts);
  ok(e.w.getAppearance().theme === 'light', 'J: ค่ายังใช้ได้ในเครื่อง');

  // ---------- 3) firestore.rules ----------
  // rules ยังต้องรับฟิลด์ bg / look / presets ของระบบเดิม: เอกสารผู้ใช้เก่ายังมีฟิลด์เหล่านี้ และ merge ทำให้ตัวตรวจเห็นทั้ง map
  console.log('firestore.rules');
  const rules = read('firestore.rules');
  const prof = rules.match(/function validProfile\(\)[\s\S]*?\n    }\n/);
  ok(!!prof && /hasOnly\(\[[^\]]*'appearance'[^\]]*\]\)/.test(prof[0]) && /validAppearance\(d\.get\('appearance', null\)\)/.test(prof[0]), 'validProfile ยอมรับและตรวจฟิลด์ appearance');
  const va = rules.match(/function validAppearance\(a\)[\s\S]*?\n    }\n/);
  const keys = va ? [...va[0].matchAll(/hasOnly\(\[([^\]]*)\]\)/g)].map(m => [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1])) : [];
  const sent = ['theme', 'updatedAt'];
  ok(keys.length >= 1 && sent.every(k => keys[0].includes(k)), 'ฟิลด์ที่ appearanceSync ส่ง (theme, updatedAt) อยู่ในรายการที่ rules อนุญาต', keys);
  ok(keys.length === 2 && ['bg', 'look', 'presets'].every(k => keys[0].includes(k)), 'rules ยังรับฟิลด์เก่า bg/look/presets (เอกสารเดิมไม่ถูกปฏิเสธ)', keys);

  console.log(`\n${pass} ผ่าน · ${fail} ไม่ผ่าน`);
  process.exit(fail ? 1 : 0);
})();
