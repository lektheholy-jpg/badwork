// ทดสอบโหมดแก้ไขหน้าแรก + หน้าตั้งค่า > Widget (js/dashboard-widgets.js): แท็ก data-dw · ซ่อน/แสดง · สลับลำดับ + บันทึก · จัดคู่การ์ดครึ่งแถว · ไม่มี CSS ใน JS
// + ประสบการณ์แบบมือถือ: ปุ่มใต้แบนเนอร์ · กดค้างเข้าโหมด · มุมมองย่อ · นำออก+เลิกทำ · แผงเพิ่ม widget · ยืนยันรีเซ็ต
// วิธีรัน: node tests/dash-widgets.test.js   (หรือ npm run test:dashw)
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

let pass = 0, fail = 0;
const ok = (c, msg, extra) => { if (c) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra) : ''); } };

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'js', 'dashboard-widgets.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');

const dom = new JSDOM('<!doctype html><div id="view"></div>', { url: 'https://example.test/', runScripts: 'outside-only' });
const w = dom.window;
w.AppState = { user: { uid: 'u1' }, currentRoute: 'dashboard' };
w.icon = () => '';
w.scrollTo = () => {};  // jsdom ไม่มี scrollTo
w.buildHeroHtml = () => '<section class="hero"><header class="hero-top">hero</header></section>';  
w.buildNotesHtml = () => '<section class="notes" id="notes">notes</section>';
w.buildRoomsHtml = () => '<section class="rooms">rooms</section>';
w.renderRoomCompare = () => '<section class="rc-card">rc</section>';
w.renderProgressChart = () => '';
w.renderStudentDonut = () => '';
// ฟังก์ชันจริงจาก js/dashboard.js ที่ widget ใหม่ใช้ร่วม (ตารางสรุปผลการเรียน · ชุดสภาพอากาศ) — ดึงจากซอร์สมาทดสอบ ไม่จำลองซ้ำ
const dashSrc = fs.readFileSync(path.join(root, 'js', 'dashboard.js'), 'utf8');
const gsSrc = dashSrc.match(/const GS_GRADE_COLS[^\n]*\n/)[0] + dashSrc.match(/function gradeSummaryCounts[\s\S]*?\n}\n/)[0];
const wxSrc = dashSrc.slice(dashSrc.indexOf('const WX_CODES'), dashSrc.indexOf('function getWxPosition'));
w.eval(gsSrc + wxSrc + '\nObject.assign(window, { GS_GRADE_COLS, gradeSummaryCounts, wxSky, wxDescribe });');
// widget ความคืบหน้าเอกสารอ่านข้อมูลตอนวาด — ค่าเริ่มต้น = ไม่มีเอกสารเลย (เทสต์ของ widget นั้นจะแทนที่ด้านล่าง)
w.loadModules = async () => {};
w.LAZY_BUNDLES = { docConfigs: [] };
w.docSystem = () => ({ col: () => ({ get: async () => ({ docs: [] }) }) });
w.__rerenders = 0;
w.renderDashboard = () => { w.__rerenders++; };
// ตัวช่วยของแอป (js/utils.js) — จำลองเท่าที่ widget ใช้: ป๊อปอัปลงใน #modal-root · ถามยืนยัน · แถบเลิกทำ
w.document.body.insertAdjacentHTML('beforeend', '<div id="modal-root"></div>');
w.openModal = html => { w.document.getElementById('modal-root').innerHTML = `<div class="modal-backdrop" id="modal-backdrop"><div class="modal">${html}</div></div>`; };
w.closeModal = () => { w.document.getElementById('modal-root').innerHTML = ''; };
w.openConfirmModal = o => { w.__confirm = o; };
w.islandUndo = (text, fn, ms) => { w.__undo = { text, fn, ms }; };
w.eval(src + '\nwindow.__dw = { DW_CATEGORIES, DASH_WIDGETS, DW_LONGPRESS_MS, DW_LIFT_MS };'); // const ใน eval มองไม่เห็นจากข้างนอก → ส่งออกให้เทสต์ใช้

const ids = dash => [...dash.querySelectorAll(':scope > [data-dw]')].map(e => e.dataset.dw);
const solo = dash => [...dash.querySelectorAll(':scope > .dw-solo')].map(e => e.dataset.dw);
const stored = () => JSON.parse(w.localStorage.getItem('dashWidgets:u1') || 'null');
w.innerWidth = 1400; // จอกว้าง ≥1360 → ค่าเริ่มต้นครึ่งแถวทำงาน (jsdom ปกติกว้าง 1024)
const mount = () => {
  const view = w.document.getElementById('view');
  view.innerHTML = `<div class="dash">${w.buildDashWithWidgets([], null, [{ id: 'c1', name: 'x' }], 10, 50)}</div>`;
  const dash = view.querySelector('.dash');
  w.initWidgetSystem();
  return dash;
};

console.log('วาดหน้าแรก');
w.localStorage.clear();
let dash = mount();
const DEF = 'hero,timetable,notes,weather,docs,rooms,compare,grades,charts,pick,timer'; // pick · timer ปิดไว้ก่อน (defaultOn: false) → เป็นที่ว่าง dw-off ท้ายหน้า
ok(ids(dash).join() === DEF, 'ลำดับเริ่มต้น + ทุก widget มี data-dw', ids(dash));
ok(solo(dash).length === 0, 'ตารางสอน+โน้ต · อากาศ+เอกสาร เป็นคู่กัน ไม่มี solo', solo(dash));
ok(!!dash.querySelector('#dash-widget-btn'), 'มีปุ่มแก้ไขหน้าจอหลัก');
ok(!dash.querySelector('.dw-chip'), 'ยังไม่เข้าโหมดแก้ไข = ไม่มีที่จับ');

console.log('เข้า/ออกโหมดแก้ไข');
dash.querySelector('#dash-widget-btn').click();
ok(dash.classList.contains('is-editing'), 'กดปุ่ม → เข้าโหมดแก้ไขบนหน้าจริง (ไม่มีแผงแยก)');
ok(dash.querySelectorAll(':scope > [data-dw] > .dw-chip').length === 9, 'ทุกการ์ดมีแถบที่จับ');
ok(!dash.querySelector('.hero [data-dw-grip]') && !!dash.querySelector('.hero .dw-grip.is-fixed'), 'แบนเนอร์ล็อกอยู่บนสุด ไม่มีที่จับให้ลาก');
ok(!!dash.querySelector('.dw-bar'), 'มีแถบ เสร็จสิ้น/รีเซ็ต');
ok(!w.document.getElementById('dash-widget-panel'), 'ไม่มีแผง panel แบบเดิม');

console.log('สลับลำดับด้วยปุ่ม ↑ ↓');
// ย้ายขึ้น/ลง = คีย์บอร์ด ↑ ↓ ที่ที่จับ (ปุ่มลูกศรบนการ์ดเลิกใช้แล้ว — ผู้ใช้ย้ายด้วยการลาก) · นอกนั้นกดปุ่มตามชื่อ
  const click = (el, act) => {
    if (act === 'up' || act === 'down') { el.querySelector('[data-dw-grip]').dispatchEvent(new w.KeyboardEvent('keydown', { key: act === 'up' ? 'ArrowUp' : 'ArrowDown', bubbles: true, cancelable: true })); return; }
    el.querySelector(`[data-dw-act="${act}"]`).click();
  };
const q = id => dash.querySelector(`:scope > [data-dw="${id}"]`);
click(q('notes'), 'up');
ok(ids(dash).join() === 'hero,notes,timetable,weather,docs,rooms,compare,grades,charts,pick,timer', 'โน้ตเลื่อนขึ้นก่อนตารางสอน', ids(dash));
ok(stored().order.join() === 'hero,notes,timetable,weather,docs,rooms,compare,grades,charts,pick,timer', 'บันทึกลำดับลง localStorage', stored());
click(q('notes'), 'up');
ok(ids(dash)[0] === 'hero', 'เลื่อนขึ้นสุดแล้วไม่แทรกเหนือแบนเนอร์');
click(q('charts'), 'down');
ok(ids(dash).join() === 'hero,notes,timetable,weather,docs,rooms,compare,grades,charts,pick,timer', 'ล่างสุดแล้วกดลง = ไม่เปลี่ยน', ids(dash));

console.log('จัดคู่การ์ดครึ่งแถว (กันช่องว่างค้าง)');
for (let i = 0; i < 4; i++) click(q('rooms'), 'up'); // hero,rooms,notes,timetable,weather,docs,...
ok(ids(dash).join() === 'hero,rooms,notes,timetable,weather,docs,compare,grades,charts,pick,timer', 'ย้ายห้องขึ้น', ids(dash));
ok(solo(dash).length === 0, 'การ์ดครึ่งแถว 4 ใบยังติดกัน = 2 คู่ ไม่ solo', solo(dash));
for (let i = 0; i < 3; i++) click(q('compare'), 'up'); // hero,rooms,notes,compare,timetable,weather,docs
ok(solo(dash).sort().join() === 'docs,notes', 'คั่นด้วยการ์ดเต็มแถว → โน้ตโดดเดี่ยว · เหลือ 3 ใบต่อกัน ใบสุดท้าย (เอกสาร) ไม่มีคู่ → ขยายเต็มแถว (solo)', solo(dash));

console.log('ซ่อน / แสดง');
click(q('notes'), 'hide');
ok(q('notes').classList.contains('dw-off') && !q('notes').querySelector('#notes'), 'ซ่อน → เหลือที่ว่างแทน ไม่มีเนื้อหา');
ok(stored().hidden.includes('notes'), 'บันทึกสถานะซ่อน');
ok(!q('notes').querySelector('.dw-chip, [data-dw-act]'), 'ที่ว่างแทนไม่มีที่จับ/ปุ่มใดๆ (ไม่แสดงในโหมดแก้ไข · เพิ่มกลับผ่านแผงเพิ่ม widget)');
w.__rerenders = 0;
dash.querySelector('[data-dw-bar="add"]').click();
w.document.querySelector('[data-dwa-row="notes"] [data-dwa="add"]').click();
ok(!stored().hidden.includes('notes') && w.__rerenders === 1 && w.AppState.dashEditRestore, 'เพิ่มกลับผ่านแผง → วาดหน้าแรกใหม่แล้วกลับเข้าโหมดแก้ไข', { rr: w.__rerenders });

console.log('ออก / รีเซ็ต');
w.AppState.dashEditRestore = null; // ขั้นแสดงกลับตั้งค่าไว้ให้การวาดรอบถัดไป — เคลียร์ก่อนทดสอบวาดใหม่ปกติ
dash = mount();
ok(!dash.classList.contains('is-editing') && !dash.querySelector('.dw-chip'), 'วาดใหม่ตอนไม่ได้ตั้งค่าคืนโหมด = ไม่อยู่โหมดแก้ไข');
dash.querySelector('#dash-widget-btn').click();
dash.querySelector('[data-dw-bar="done"]').click();
ok(!dash.classList.contains('is-editing') && !dash.querySelector('.dw-chip, .dw-bar, .dw-shield'), 'เสร็จสิ้น → เก็บที่จับ/แถบออกหมด');
ok(ids(dash).includes('hero'), 'เนื้อหาคงอยู่');
dash.querySelector('#dash-widget-btn').click();
dash.querySelector('[data-dw-bar="reset"]').click();
ok(!!stored() && !!w.__confirm, 'กดรีเซ็ต → ถามยืนยันก่อน ยังไม่ลบ');
w.__confirm.onConfirm();
ok(stored() === null, 'ยืนยันรีเซ็ต → ลบค่าที่บันทึกไว้');

console.log('กลับเข้าโหมดแก้ไขหลังวาดใหม่');
w.AppState.dashEditRestore = { y: 120 };
dash = mount();
ok(dash.classList.contains('is-editing'), 'มี dashEditRestore → เข้าโหมดแก้ไขอัตโนมัติ');
ok(w.AppState.dashEditRestore === null, 'ใช้แล้วเคลียร์ (ไม่ค้างข้ามหน้า)');

console.log('ตั้งค่า > Widget (เลือก widget แยกหมวด)');
w.localStorage.clear();
w.AppState.dashEditRestore = null;
w.__toasts = []; w.showToast = m => w.__toasts.push(m);
w.__nav = []; w.navigate = r => w.__nav.push(r);
const { DW_CATEGORIES, DASH_WIDGETS } = w.__dw;
const cats = DW_CATEGORIES.map(c => c.id + ':' + DASH_WIDGETS.filter(x => x.cat === c.id).map(x => x.id).join('+')).join('|');
ok(cats === 'teach:timetable+notes+weather+pick+timer|score:rooms+compare+grades+charts|docs:docs', 'จัดหมวดตามความคล้าย: การสอน/งาน · คะแนน/ความคืบหน้า', cats);
ok(DASH_WIDGETS.filter(x => x.movable).every(x => DW_CATEGORIES.some(c => c.id === x.cat) && x.desc), 'ทุก widget ที่เลือกได้มีหมวดและคำอธิบาย');
const sroot = w.document.createElement('div');
sroot.innerHTML = w.settingsWidgetHtml();
w.bindSettingsWidget(sroot);
const boxes = () => [...sroot.querySelectorAll('input[data-wg]')];
ok(sroot.querySelectorAll('[data-wg-cat]').length === 3 && boxes().length === 10, 'แสดง 3 หมวด 10 widget (ไม่มีแบนเนอร์ในรายการ)');
ok(!sroot.querySelector('#wg-hero') && /แบนเนอร์/.test(sroot.textContent), 'แบนเนอร์ไม่มีสวิตช์ แต่มีข้อความบอกว่าแสดงบนสุดเสมอ');
ok(boxes().every(b => b.getAttribute('role') === 'switch' && b.getAttribute('aria-label')) && boxes().filter(b => b.checked).length === 8 && !sroot.querySelector('#wg-pick').checked && !sroot.querySelector('#wg-timer').checked, 'เริ่มต้นเปิด 8 ตัวเดิม (สุ่มเรียกชื่อ · จับเวลาปิดไว้ให้เลือกเปิดเอง) · สวิตช์มี role/aria-label');
ok(sroot.querySelector('[data-wg-count="score"]').textContent === 'แสดง 4 จาก 4', 'ตัวนับต่อหมวด', sroot.querySelector('[data-wg-count="score"]').textContent);
const toggle = (id, on) => { const b = sroot.querySelector('#wg-' + id); b.checked = on; b.dispatchEvent(new w.Event('change', { bubbles: true })); };
ok(!sroot.querySelector('[data-wg-move], [data-wg-all], [data-wg-pos]'), 'หน้าตั้งค่าเลือกแสดง/ซ่อนอย่างเดียว — ไม่มีปุ่มเลื่อนลำดับ/เปิดปิดทั้งหมด/ป้ายลำดับ (จัดลำดับทำที่หน้าแรกจุดเดียว)');
toggle('charts', false);
ok(stored().hidden.join() === 'pick,timer,charts' && !sroot.querySelector('[data-wg-row="charts"]').classList.contains('is-on'), 'ปิดสวิตช์ → บันทึกซ่อน + ขอบเลือกหาย');
ok(sroot.querySelector('[data-wg-count="score"]').textContent === 'แสดง 3 จาก 4' && w.__toasts.length === 1, 'ตัวนับอัปเดต + แจ้งผล');
dash = mount();
ok(ids(dash).join() === DEF && dash.querySelector(':scope > [data-dw="charts"]').classList.contains('dw-off'), 'หน้าแรกไม่แสดง widget ที่ปิด (เหลือที่ว่างเฉพาะโหมดแก้ไข)');
toggle('charts', true);
dash = mount();
ok(stored().hidden.join() === 'pick,timer' && dash.querySelectorAll('.dw-off').length === 2 && !!dash.querySelector('#dash-widget-btn'), 'เปิดกลับ → หน้าแรกแสดงอีกครั้ง (เหลือที่ว่างเฉพาะสุ่มเรียกชื่อ · จับเวลาที่ยังปิดอยู่)');
ok(w.setWidgetVisible('hero', false) === false && w.setWidgetVisible('nope', false) === false, 'แบนเนอร์/id แปลก ๆ ปิดไม่ได้');
dash.querySelector('#dash-widget-btn').click(); // เข้าโหมดแก้ไขเพื่อย้ายตำแหน่งก่อน
click(q('rooms'), 'up'); click(q('rooms'), 'up');
toggle('notes', false);
ok(stored().order.join() === 'hero,timetable,notes,rooms,weather,docs,compare,grades,charts,pick,timer', 'สลับสวิตช์ไม่ทำให้ลำดับที่จัดไว้เปลี่ยน', stored());
sroot.querySelector('[data-wg-reset]').click();
ok(stored() === null && boxes().filter(b => b.checked).length === 8, 'รีเซ็ต → ล้างค่า กลับไปเปิดตามค่าเริ่มต้น (8 ตัว)');
sroot.querySelector('[data-wg-go]').click();
ok(w.__nav.join() === 'dashboard' && w.AppState.dashEditRestore, 'ปุ่ม "จัดเรียงบนหน้าแรก" → ไปหน้าแรกและเข้าโหมดแก้ไข');
w.AppState.dashEditRestore = null;
const appSrc = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
ok(/\['widget', 'Widget'\]/.test(appSrc) && /settingsWidgetHtml\(\)/.test(appSrc), 'app.js มีแท็บ Widget ในหน้าตั้งค่า');
ok(/\.wg-row\b/.test(css) && /\.wg-list\b/.test(css), 'สไตล์รายการ Widget อยู่ใน css/style.css');

// ---- widget ใหม่ (อากาศ · ภาพรวมเกรด · ความคืบหน้าเอกสาร) — มีขั้นรอข้อมูล จึงรันใน async
const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));
const mountWith = (courses, resetCache = true) => {
  if (resetCache) w.AppState.docProgress = null;
  w.AppState.courses = courses;
  const view = w.document.getElementById('view');
  view.innerHTML = `<div class="dash">${w.buildDashWithWidgets([], null, courses, 10, 50)}</div>`;
  const d = view.querySelector('.dash');
  w.initWidgetSystem();
  return d;
};
const text = (el, sel) => (el.querySelector(sel) || {}).textContent;

async function newWidgetTests() {
  w.localStorage.clear();
  w.AppState.dashEditRestore = null;
  w.__nav = []; w.navigate = r => w.__nav.push(r);

  console.log('widget สภาพอากาศ');
  w.loadWeather = () => Promise.resolve({ weather_code: 0, is_day: 1, temperature_2m: 31.4, apparent_temperature: 35.2, relative_humidity_2m: 70, place: 'นครราชสีมา' });
  let d = mountWith([]);
  const wx = d.querySelector(':scope > [data-dw="weather"]');
  ok(!!wx && wx.classList.contains('wxw'), 'มี widget อากาศบนหน้าแรก (data-dw=weather)');
  ok(!/id="cw-/.test(wx.outerHTML), 'ไม่ใช้ id cw-* ของไอคอนอากาศลอย (กัน getElementById ของ initWeather ไปจับผิดตัว)');
  await tick();
  ok(text(wx, '[data-wxw="temp"]') === '31°C' && text(wx, '[data-wxw="desc"]') === 'ท้องฟ้าแจ่มใส', 'แสดงอุณหภูมิ/สภาพอากาศ', [text(wx, '[data-wxw="temp"]'), text(wx, '[data-wxw="desc"]')]);
  ok(wx.dataset.sky === 'clear-day' && /นครราชสีมา/.test(text(wx, '[data-wxw="meta"]')) && /รู้สึกเหมือน 35°/.test(text(wx, '[data-wxw="meta"]')) && /ชื้น 70%/.test(text(wx, '[data-wxw="meta"]')), 'สีท้องฟ้า + สถานที่ · รู้สึกเหมือน · ความชื้น', [wx.dataset.sky, text(wx, '[data-wxw="meta"]')]);
  w.loadWeather = () => Promise.reject(new Error('offline'));
  d = mountWith([]);
  await tick();
  ok(text(d, '[data-wxw="desc"]') === 'โหลดสภาพอากาศไม่ได้' && d.querySelector('.wxw').dataset.sky === 'cloud-day', 'โหลดไม่ได้ → แจ้งข้อความ ไม่พัง');
  delete w.loadWeather;
  d = mountWith([]);
  ok(!!d.querySelector('.wxw'), 'ไม่มี loadWeather (ยังไม่โหลดหน้าแรก) → ไม่ error');
  w.setWidgetVisible('weather', false);
  d = mountWith([]);
  ok(d.querySelector(':scope > [data-dw="weather"]').classList.contains('dw-off') && !d.querySelector('.wxw'), 'ปิด widget อากาศ → ไม่แสดงบนหน้าแรก (ไอคอนลอยไม่เกี่ยว)');
  w.resetWidgetPrefs();

  console.log('widget ภาพรวมเกรด');
  const st = (grade, hasScore = true) => ({ grade, hasScore });
  const empty = { id: 'c0', name: 'วิชาที่ยังไม่มีคะแนน', roomsData: [{ room: '1', students: [st('0', false), st('0', false)] }] };
  const math = { id: 'c1', name: 'คณิตศาสตร์', roomsData: [
    { room: '1', students: [st('4'), st('4'), st('3.5'), st('0'), st('0', false)] },
    { room: '2', students: [st('3')] },
  ] };
  const sci = { id: 'c2', name: 'วิทยาศาสตร์', roomsData: [{ room: '1', students: [st('2')] }] };
  d = mountWith([empty, math, sci]);
  const gv = d.querySelector(':scope > [data-dw="grades"]');
  const pick = gv.querySelector('[data-gv-pick]');
  ok(!!pick && pick.options.length === 3 && pick.value === 'c1', 'มีตัวเลือกวิชา · เริ่มที่วิชาแรกที่มีคะแนน (ข้ามวิชาที่ยังว่าง)', pick && pick.value);
  const cols = [...gv.querySelectorAll('.gv-col')];
  ok(cols.length === 8 && cols.map(c => c.querySelector('.gv-g').textContent).join() === '4,3.5,3,2.5,2,1.5,1,0', 'แท่ง 8 เกรด 4 → 0 ตามตารางสรุปผลการเรียน');
  ok(cols.map(c => c.querySelector('.gv-n').textContent).join() === '2,1,1,0,0,0,0,1', 'รวมนักเรียนทุกห้องของวิชา · คนที่ยังไม่มีคะแนนไม่นับเป็นเกรด 0', cols.map(c => c.querySelector('.gv-n').textContent));
  ok(cols[0].querySelector('.gv-bar').getAttribute('style') === '--h:100' && cols[1].querySelector('.gv-bar').getAttribute('style') === '--h:50', 'ความสูงแท่ง = สัดส่วนเทียบเกรดที่มากสุด (ตัวแปร --h เท่านั้น)');
  ok(cols[3].classList.contains('is-zero') && cols[0].classList.contains('is-hi') && cols[4].classList.contains('is-mid') && cols[7].classList.contains('is-low'), 'สีตามช่วงเกรด · เกรดที่ไม่มีใคร = จาง');
  ok(/มีคะแนนแล้ว 5 จาก 6 คน/.test(gv.querySelector('.gv-stats').textContent) && /เกรดเฉลี่ย 2\.90/.test(gv.querySelector('.gv-stats').textContent), 'สรุป: จำนวนที่มีคะแนน + เกรดเฉลี่ย', gv.querySelector('.gv-stats').textContent);
  ok(/เกรด 4 2 คน/.test(gv.querySelector('.gv-plot').getAttribute('aria-label')), 'กราฟมี aria-label อ่านค่าได้');
  pick.value = 'c0'; pick.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(!!gv.querySelector('.gv-empty') && !gv.querySelector('.gv-col'), 'เลือกวิชาที่ยังไม่มีคะแนน → ข้อความว่าง ไม่แสดงแท่ง');
  pick.value = 'c2'; pick.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(gv.querySelectorAll('.gv-col')[4].querySelector('.gv-n').textContent === '1' && /เกรดเฉลี่ย 2\.00/.test(gv.textContent), 'เปลี่ยนวิชา → วาดกราฟใหม่ตามวิชานั้น');
  d = mountWith([math]);
  ok(!d.querySelector('[data-gv-pick]') && /คณิตศาสตร์/.test(d.querySelector('.gv-course').textContent), 'วิชาเดียว → แสดงชื่อ ไม่มีตัวเลือก');
  d = mountWith([]);
  ok(!d.querySelector('[data-dw="grades"]'), 'ยังไม่มีรายวิชา → ไม่มีการ์ดเกรด');

  console.log('widget ความคืบหน้าเอกสาร');
  await tick(5); // ให้การอ่านเอกสารที่ค้างจากการวาดหน้าก่อนหน้าจบก่อนเปลี่ยนตัวจำลอง (ไม่งั้นนับรวมในรอบนี้)
  const warn = w.console.warn; w.console.warn = () => {}; // ส่วนนี้จงใจให้อ่าน/โหลดพลาดบางระบบ — ไม่ต้องพ่น warning รก
  const ts = n => ({ toMillis: () => n });
  const DATA = {
    'pa.agreements': [{ id: 'a1', status: 'draft', fiscalYear: '2569', updatedAt: ts(2000) }, { id: 'a2', status: 'submitted', fiscalYear: '2567', updatedAt: ts(1000) }, { id: 'a3', status: 'draft', fiscalYear: '2568', updatedAt: ts(3000) }],
    'idp.plans': [],
    'idp.sar': [{ id: 's1', status: 'submitted', semester: '1', year: '2568', updatedAt: ts(500) }],
    'car.docs': new Error('permission-denied'),
  };
  const reads = [];
  w.loadModules = async () => {};
  w.LAZY_BUNDLES = { docConfigs: ['doc-system'] };
  w.docSystem = sys => ({ col: (kind, uid) => ({ get: async () => {
    reads.push(`${sys}.${kind}:${uid}`);
    const v = DATA[`${sys}.${kind}`];
    if (v instanceof Error) throw v;
    return { docs: v.map(x => ({ id: x.id, data: () => { const { id, ...rest } = x; return rest; } })) };
  } }) });
  d = mountWith([]);
  const dp = d.querySelector(':scope > [data-dw="docs"]');
  ok(dp.querySelectorAll('.dp-row').length === 4 && /กำลังโหลด/.test(dp.textContent), 'มี 4 ระบบ (PA · ID-Plan · SAR · วิจัยในชั้นเรียน) · ระหว่างโหลดมีข้อความรอ');
  await tick(5);
  const row = id => dp.querySelector(`[data-dp-row="${id}"]`);
  ok(reads.sort().join() === 'car.docs:u1,idp.plans:u1,idp.sar:u1,pa.agreements:u1', 'อ่านเอกสารของผู้ใช้ผ่าน docSystem().col() (ไม่เขียนชื่อ collection ตรงๆ)', reads);
  ok(/ร่าง 2/.test(row('pa').textContent) && /ส่งแล้ว 1/.test(row('pa').textContent), 'PA: นับร่าง 2 · ส่งแล้ว 1');
  ok(/ปีงบประมาณ พ\.ศ\. 2568/.test(row('pa').textContent) && !/2569/.test(row('pa').textContent), 'ค้างล่าสุด = ฉบับร่างที่แก้ไขล่าสุด (2568)');
  ok(row('pa').querySelector('.dp-bar').getAttribute('style') === '--done:33', 'แถบความคืบหน้า = ส่งแล้ว 1 ใน 3 ฉบับ');
  ok(row('pa').querySelector('[data-dp-go]').dataset.dpOpen === 'a3', 'ปุ่ม "ไปต่อ" ชี้ฉบับร่างล่าสุด');
  ok(/ยังไม่มีเอกสาร/.test(row('idp').textContent) && /เริ่มสร้าง/.test(row('idp').textContent), 'ระบบที่ยังไม่มีเอกสาร → "เริ่มสร้าง"');
  ok(/ส่งครบทุกฉบับแล้ว/.test(row('sar').textContent) && /ดูทั้งหมด/.test(row('sar').textContent) && !row('sar').querySelector('[data-dp-open]'), 'ส่งครบแล้ว → "ดูทั้งหมด" ไม่มีฉบับค้าง');
  ok(!!row('car').querySelector('[data-dp-retry]') && /โหลดข้อมูลไม่ได้/.test(row('car').textContent) && /ร่าง 2/.test(row('pa').textContent), 'ระบบหนึ่งอ่านไม่ได้ → แถวนั้นขึ้น "ลองใหม่" แถวอื่นยังแสดงปกติ');

  row('pa').querySelector('[data-dp-go]').click();
  const o1 = w.AppState.docOpenOnce;
  ok(o1 && o1.sys === 'pa' && o1.tab === 'agreement' && o1.id === 'a3' && w.__nav.slice(-1)[0] === 'pa-page', 'กด "ไปต่อ" PA → ขอเปิดฉบับ a3 แล้วไปหน้า PA', [o1, w.__nav]);
  row('sar').querySelector('[data-dp-go]').click();
  const o2 = w.AppState.docOpenOnce;
  ok(o2.sys === 'idp' && o2.tab === 'sar' && o2.id === null && w.__nav.slice(-1)[0] === 'idp-page', 'SAR อยู่ในระบบ idp แท็บ sar → ไปหน้า ID-Plan เปิดแท็บ SAR');
  row('idp').querySelector('[data-dp-go]').click();
  ok(w.AppState.docOpenOnce.tab === 'form' && w.AppState.docOpenOnce.sys === 'idp', 'ID-Plan → แท็บแบบฟอร์ม');

  DATA['car.docs'] = [{ id: 'k1', status: 'draft', title: 'ปรับการสอนอ่านจับใจความ', semester: '2', year: '2568', updatedAt: ts(9) }];
  row('car').querySelector('[data-dp-retry]').click();
  await tick(5);
  ok(/ปรับการสอนอ่านจับใจความ · ภาคเรียนที่ 2 ปีการศึกษา 2568/.test(row('car').textContent), 'กด "ลองใหม่" → โหลดสำเร็จ แสดงชื่อเรื่องวิจัย');

  const readsBefore = reads.length;
  d = mountWith([], false);
  const dp2 = d.querySelector(':scope > [data-dw="docs"]');
  ok(/ร่าง 2/.test(dp2.textContent) && !/กำลังโหลด/.test(dp2.textContent), 'กลับมาหน้าแรก → แสดงตัวเลขเดิมทันที (ไม่ขึ้นกำลังโหลด)');
  await tick(5);
  ok(reads.length === readsBefore + 4, 'แล้วอ่านใหม่ทับเสมอ (เพิ่งแก้เอกสารมาจะได้ตัวเลขล่าสุด)', reads.length - readsBefore);

  w.loadModules = async () => { throw new Error('โหลดไม่ได้'); };
  d = mountWith([]);
  await tick(5);
  ok(d.querySelectorAll('[data-dp-retry]').length === 4, 'โหลดโมดูลระบบเอกสารไม่ได้ → ทุกแถวขึ้น "ลองใหม่" ไม่พัง');
  w.AppState.docProgress = null; w.AppState.docOpenOnce = null;
  w.console.warn = warn;

  console.log('ปุ่ม "ไปต่อ" → doc-shell (เปิดแท็บ/เอกสารที่ค้างไว้)');
  const shellSrc = fs.readFileSync(path.join(root, 'js', 'doc-shell.js'), 'utf8');
  const bindSrc = shellSrc.slice(shellSrc.indexOf('function docBindList'), shellSrc.indexOf('const DOC_OPEN_ONCE_MS = 20000;') + 'const DOC_OPEN_ONCE_MS = 20000;'.length);
  const pageSrc = shellSrc.slice(shellSrc.indexOf('async function renderDocPage'));
  const sw = new JSDOM('<!doctype html><div id="root"></div>', { runScripts: 'outside-only' }).window;
  const sysObj = { id: 'idp', config: { tabs: [['form', 'แบบฟอร์ม'], ['preview', 'ตัวอย่าง'], ['sar', 'SAR']] }, state: { tab: 'sar', nextTab: null, view: 'list' } };
  sw.AppState = {};
  sw.docSystem = () => sysObj;
  sw.docActivate = () => sysObj;
  sw.docBuildShell = () => {};
  sw.docRenderTab = () => Promise.resolve();
  sw.eval(bindSrc + '\n' + pageSrc + '\nObject.assign(window, { docBindList, renderDocPage });');
  const bind = (rowIds) => {
    const root = sw.document.getElementById('root');
    root.innerHTML = rowIds.map(id => `<div class="doc-row" data-id="${id}"></div>`).join('');
    const opened = [];
    sw.docBindList(root, { create() {}, open: id => opened.push(id) });
    return opened;
  };
  sw.AppState.docOpenOnce = { sys: 'idp', tab: 'sar', id: 'x2', at: Date.now() };
  ok(bind(['x1', 'x2']).join() === 'x2' && sw.AppState.docOpenOnce === null, 'รายการแสดงแล้ว: เปิดฉบับที่ขอให้เลย + เคลียร์ (ใช้ครั้งเดียว)');
  ok(bind(['x1', 'x2']).length === 0, 'เข้ารายการรอบถัดไป → ไม่เปิดซ้ำ');
  sw.AppState.docOpenOnce = { sys: 'idp', tab: 'sar', id: 'gone', at: Date.now() };
  ok(bind(['x1']).length === 0 && sw.AppState.docOpenOnce === null, 'ฉบับนั้นถูกลบไปแล้ว → อยู่หน้ารายการเฉย ๆ ไม่ error');
  sw.AppState.docOpenOnce = { sys: 'idp', tab: 'sar', id: 'x1', at: Date.now() - 60000 };
  ok(bind(['x1']).length === 0 && sw.AppState.docOpenOnce === null, 'คำขอเก่าเกิน 20 วินาที → ไม่เปิด (กันค้างข้ามหน้า)');
  sw.AppState.docOpenOnce = { sys: 'idp', tab: 'form', id: 'x1', at: Date.now() };
  ok(bind(['x1']).length === 0 && !!sw.AppState.docOpenOnce, 'คนละแท็บ (รายการ SAR ไม่ใช่ของ ID-Plan) → ไม่เปิดและไม่ทิ้งคำขอ');
  sw.AppState.docOpenOnce = null;

  const enter = async (once, sysId = 'idp') => { sw.AppState.docOpenOnce = once; sysObj.state.tab = 'form'; await sw.renderDocPage(sysId); return sysObj.state.tab; };
  ok(await enter({ sys: 'idp', tab: 'sar', id: 'x1', at: Date.now() }) === 'sar' && !!sw.AppState.docOpenOnce, 'เข้าหน้า: เปิดแท็บ SAR ตามที่ขอ · เก็บคำขอไว้รอเปิดเอกสาร');
  ok(await enter({ sys: 'idp', tab: 'sar', id: null, at: Date.now() }) === 'sar' && sw.AppState.docOpenOnce === null, 'ขอแค่แท็บ → เปิดแท็บแล้วทิ้งคำขอ (ไม่ทำให้เมนูข้างครั้งหน้าไปแท็บผิด)');
  ok(await enter({ sys: 'pa', tab: 'agreement', id: 'z', at: Date.now() }) === 'form' && sw.AppState.docOpenOnce === null, 'คำขอของระบบอื่น → ทิ้ง · เริ่มที่แท็บแรกตามปกติ');
  ok(await enter({ sys: 'idp', tab: 'sar', id: 'x1', at: Date.now() - 60000 }) === 'form' && sw.AppState.docOpenOnce === null, 'คำขอหมดอายุ → เริ่มที่แท็บแรก');
  ok(await enter({ sys: 'idp', tab: 'ไม่มีแท็บนี้', id: 'x1', at: Date.now() }) === 'form', 'ชื่อแท็บที่ไม่มีอยู่ → ถอยไปแท็บแรก ไม่พัง');
  ok(await enter(null) === 'form', 'เปิดจากเมนูข้างตามปกติ → แท็บแรก');
}

// ==========================================================================
// ประสบการณ์แบบมือถือ: ปุ่มใต้แบนเนอร์ · มุมมองย่อ · นำออก+เลิกทำ · ยืนยันรีเซ็ต · แผงเพิ่ม widget · กดค้าง
// ==========================================================================
async function editUxTests() {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const { DW_LONGPRESS_MS } = w.__dw;
  const fresh = () => { w.loadModules = async () => {}; w.docSystem = () => ({ col: () => ({ get: async () => ({ docs: [] }) }) }); w.localStorage.clear(); w.setWidgetVisible('pick', true); w.setWidgetVisible('timer', true); w.AppState.dashEditRestore = null; w.AppState.dashCompact = undefined; w.__rerenders = 0; w.closeModal(); return mount(); }; // ฟิกซ์เจอร์ = เปิดครบทุก widget
  let dash;
  const q = id => dash.querySelector(`:scope > [data-dw="${id}"]`);
  const edit = () => dash.querySelector('#dash-widget-btn').click();
  const bar = k => dash.querySelector(`[data-dw-bar="${k}"]`);
  const ptr = (el, type, o = {}) => {
    const e = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: o.x || 0, clientY: o.y || 0 });
    Object.defineProperty(e, 'pointerType', { value: o.kind || 'touch' });
    Object.defineProperty(e, 'isPrimary', { value: o.primary !== false });
    el.dispatchEvent(e);
    return e;
  };

  console.log('ปุ่มแก้ไขอยู่ล่างสุด');
  dash = fresh();
  ok(dash.lastElementChild.classList.contains('dash-edit-row') && dash.querySelectorAll('#dash-widget-btn').length === 1, 'ปุ่มแก้ไขอยู่ล่างสุดของหน้า และมีปุ่มเดียว');
  ok(!dash.querySelector('[data-dw="hero"] #dash-widget-btn'), 'ปุ่มแก้ไขไม่อยู่ในแบนเนอร์ (ไม่ทับ Island/ปุ่มอากาศมุมขวาบน)');
  edit();
  dash.insertBefore(q('rooms'), dash.querySelector('.dash-edit-row')); // จำลองลากการ์ดไปวางท้ายสุด
  w.layoutDash(dash);
  ok(dash.querySelector('.dash-edit-row').previousElementSibling.dataset.dw === 'rooms', 'ลากการ์ดไปท้ายสุด → ยังอยู่เหนือปุ่มแก้ไข');
  ok(ids(dash).join() === 'hero,timetable,notes,weather,docs,compare,grades,charts,pick,timer,rooms', 'ปุ่มแก้ไขไม่ถูกนับเป็นการ์ด (ไม่มี data-dw)', ids(dash));

  console.log('มุมมองย่อ');
  dash = fresh(); edit();
  ok(dash.classList.contains('is-compact') && bar('compact').getAttribute('aria-pressed') === 'true', 'เข้าโหมดแก้ไข → เริ่มที่มุมมองย่อ');
  bar('compact').click();
  ok(!dash.classList.contains('is-compact') && bar('compact').getAttribute('aria-pressed') === 'false', 'กดสลับ → ขยายการ์ด');
  bar('done').click(); edit();
  ok(!dash.classList.contains('is-compact'), 'จำค่าที่เลือกไว้ในรอบใช้งานนี้ (เข้าใหม่ยังเป็นขยาย)');
  bar('done').click();
  ok(!dash.classList.contains('is-compact') && !dash.querySelector('.dw-bar'), 'ออกโหมดแก้ไข → ไม่มีคลาสย่อค้าง');

  console.log('นำออก + เลิกทำ');
  dash = fresh(); edit();
  w.__undo = null;
  q('weather').querySelector('[data-dw-act="hide"]').click();
  ok(!!w.__undo && w.__undo.text.includes('สภาพอากาศ'), 'นำออก → ขึ้นแถบเลิกทำที่ระบุชื่อ widget', w.__undo);
  ok(stored().hidden.includes('weather'), 'บันทึกสถานะนำออก');
  ok(bar('add').textContent.includes('(1)'), 'ปุ่ม "+ เพิ่ม widget" บอกจำนวนที่นำออก (1)', bar('add').textContent);
  const before = stored().order.join();
  w.__rerenders = 0;
  w.__undo.fn();
  ok(!stored().hidden.includes('weather') && stored().order.join() === before, 'เลิกทำ → กลับมาที่ตำแหน่งเดิม');
  ok(w.__rerenders === 1 && !!w.AppState.dashEditRestore, 'เลิกทำขณะอยู่โหมดแก้ไข → วาดใหม่ แล้วอยู่โหมดแก้ไขต่อ');
  dash = fresh(); edit();
  q('notes').querySelector('[data-dw-act="hide"]').click();
  const undoLater = w.__undo.fn;
  w.document.getElementById('view').innerHTML = ''; // ออกจากหน้าแรกไปแล้ว
  w.__rerenders = 0;
  undoLater();
  ok(!stored().hidden.includes('notes') && w.__rerenders === 0 && !w.AppState.dashEditRestore, 'เลิกทำหลังออกจากหน้า → คืนค่าอย่างเดียว ไม่เด้งเข้าโหมดแก้ไขตอนกลับมา');

  console.log('รีเซ็ตต้องยืนยัน');
  dash = fresh(); edit();
  q('notes').querySelector('[data-dw-act="hide"]').click();
  w.__confirm = null;
  bar('reset').click();
  ok(!!w.__confirm && w.__confirm.danger === true, 'กดรีเซ็ต → ถามยืนยันก่อน (ปุ่มสีอันตราย)');
  ok(stored() !== null && stored().hidden.includes('notes'), 'ยังไม่ยืนยัน = ค่าเดิมยังอยู่ (กดพลาดไม่เสียของ)');
  w.__rerenders = 0;
  w.__confirm.onConfirm();
  ok(stored() === null && w.__rerenders === 1 && !!w.AppState.dashEditRestore, 'ยืนยัน → รีเซ็ตแล้ววาดใหม่ และยังอยู่โหมดแก้ไข');

  console.log('เพิ่ม widget (แผงเลือก)');
  dash = fresh(); edit();
  bar('add').click();
  ok(!!w.document.querySelector('.dw-add') && !w.document.querySelector('[data-dwa-row]'), 'ไม่มีอะไรนำออก → แผงบอกว่าครบแล้ว ไม่มีรายการ');
  w.document.querySelector('[data-dwa-close]').click();
  ok(!w.document.querySelector('.dw-add'), 'ปุ่มปิด → ปิดแผง');
  q('weather').querySelector('[data-dw-act="hide"]').click();
  q('charts').querySelector('[data-dw-act="hide"]').click();
  bar('add').click();
  const rows = [...w.document.querySelectorAll('[data-dwa-row]')].map(r => r.dataset.dwaRow);
  ok(rows.join() === 'weather,charts', 'แผงแสดงเฉพาะ widget ที่นำออก เรียงตามลำดับหน้าแรก', rows);
  w.__rerenders = 0;
  w.document.querySelector('[data-dwa-row="charts"] [data-dwa="add"]').click();
  ok(stored().order.slice(0, 3).join() === 'hero,charts,timetable' && !stored().hidden.includes('charts') && stored().hidden.includes('weather'), 'วางบนสุด → ต่อจากแบนเนอร์ · ตัวอื่นที่ยังนำออกอยู่ก็ยังซ่อน', stored());
  ok(w.__rerenders === 1 && !!w.AppState.dashEditRestore && !w.document.querySelector('.dw-add'), 'เพิ่มแล้วปิดแผง · วาดใหม่ · อยู่โหมดแก้ไขต่อ');
  w.AppState.dashEditRestore = null;
  dash = mount(); edit();
  bar('add').click();
  w.document.querySelector('[data-dwa-row="weather"] [data-dwa="add"]').click();
  ok(stored().order[1] === 'weather' && stored().hidden.length === 0, 'แตะการ์ดตัวอย่าง → เพิ่มไว้ใต้แบนเนอร์ทันที', stored());
  w.AppState.dashEditRestore = null;

  console.log('ลากแบบมือถือ (การ์ดลอย · ลากทั้งตัวการ์ด)');
  dash = fresh(); edit();
  const fixtureSaved = JSON.stringify(stored());
  ok(!dash.querySelector('[data-dw-act="up"], [data-dw-act="down"]') && dash.querySelectorAll('.dw-chip [data-dw-act="hide"]').length === 10, 'ไม่มีปุ่ม ↑ ↓ บนการ์ดแล้ว เหลือปุ่ม − อย่างเดียว');
  const grip = id => q(id).querySelector('[data-dw-grip]');
  const shield = id => q(id).querySelector('[data-dw-shield]');
  ptr(grip('notes'), 'pointerdown', { x: 40, y: 200 });
  ok(!!w.document.querySelector('.dw-ghost') && q('notes').classList.contains('is-dragging'), 'กดที่จับ → มีการ์ดลอย + การ์ดจริงกลายเป็นช่องว่าง');
  ptr(w.document.body, 'pointerup');
  ok(!w.document.querySelector('.dw-ghost') && !q('notes').classList.contains('is-dragging') && JSON.stringify(stored()) === fixtureSaved, 'ปล่อยโดยไม่ขยับ → เก็บการ์ดลอย · ไม่เปลี่ยนลำดับ · ไม่บันทึกอะไร');
  ptr(shield('notes'), 'pointerdown', { x: 40, y: 200, kind: 'mouse' });
  ok(!!w.document.querySelector('.dw-ghost'), 'เมาส์กดที่ตัวการ์ด → ลากได้ทันที');
  ptr(w.document.body, 'pointerup');
  ptr(shield('notes'), 'pointerdown', { x: 40, y: 200 });
  await sleep(100);
  ok(!w.document.querySelector('.dw-ghost'), 'นิ้วแตะที่ตัวการ์ดแค่ครู่เดียว → ยังไม่ยกการ์ด (เผื่อกำลังจะเลื่อนหน้า)');
  await sleep(w.__dw.DW_LIFT_MS);
  ok(!!w.document.querySelector('.dw-ghost'), 'นิ้วแตะค้างที่ตัวการ์ด → ยกการ์ดขึ้นลากได้');
  ptr(w.document.body, 'pointerup');
  ptr(shield('notes'), 'pointerdown', { x: 40, y: 200 }); ptr(shield('notes'), 'pointermove', { x: 40, y: 260 });
  await sleep(w.__dw.DW_LIFT_MS + 60);
  ok(!w.document.querySelector('.dw-ghost'), 'นิ้วปัดเกิน 8px ก่อนครบเวลา (กำลังเลื่อนหน้า) → ไม่ยกการ์ด');
  ptr(w.document.body, 'pointerup');
  ptr(shield('hero'), 'pointerdown', { x: 40, y: 20, kind: 'mouse' });
  ok(!w.document.querySelector('.dw-ghost'), 'แบนเนอร์ลากไม่ได้');
  ptr(w.document.body, 'pointerup');
  const ghostSrc = w.document.querySelector('.dw-ghost');
  ok(!ghostSrc, 'จบการลากแล้วไม่เหลือการ์ดลอยค้าง');

  console.log('เพิ่ม widget: การ์ดตัวอย่าง');
  dash = fresh(); edit();
  q('weather').querySelector('[data-dw-act="hide"]').click();
  q('grades').querySelector('[data-dw-act="hide"]').click();
  bar('add').click();
  ok(w.document.querySelectorAll('.dwa-card').length === 2 && w.document.querySelectorAll('.dwa-card .dwa-prev .dwp').length === 2, 'แผงแสดงการ์ดตัวอย่างพร้อมภาพย่อของแต่ละ widget ที่นำออก');
  ok(!!w.document.querySelector('.dwa-grabber') && !w.document.querySelector('[data-dwa="top"], [data-dwa="end"]'), 'มีแถบจับของ bottom sheet · ไม่มีปุ่ม วางบนสุด/วางท้ายสุด แล้ว');
  w.closeModal();

  console.log('เลือกขนาดรายการ์ด (เต็มแถว / 2 คอลัมน์)');
  dash = fresh(); edit();
  const sizeBtn = id => q(id).querySelector('[data-dw-act="size"]');
  ok(!!sizeBtn('rooms') && !sizeBtn('hero'), 'ทุกการ์ดที่ย้ายได้มีปุ่มขนาด · แบนเนอร์ไม่มี');
  ok(!q('rooms').dataset.dwSize && !solo(dash).includes('rooms'), 'ยังไม่เลือก → ใช้ค่าเริ่มต้น (ความคืบหน้ารายห้องเต็มแถว)');
  sizeBtn('rooms').click();
  ok(q('rooms').dataset.dwSize === 'half' && stored().sizes.rooms === 'half', 'แตะ → ครึ่งแถว · บันทึกเก็บไว้');
  ok(solo(dash).join() === 'rooms', 'ครึ่งแถวใบที่ 5 ต่อท้ายคู่ที่ครบแล้ว → ไม่มีคู่ จึงขยายเต็มแถว (ไม่เหลือช่องว่างครึ่งแถว)', solo(dash));
  ok(/ครึ่งแถว/.test(sizeBtn('rooms').getAttribute('aria-label')) && /เต็มแถว/.test(sizeBtn('rooms').getAttribute('aria-label').split('—')[1]), 'ป้ายปุ่มบอกขนาดปัจจุบันและสิ่งที่จะเกิดเมื่อแตะ');
  sizeBtn('timetable').click();
  ok(q('timetable').dataset.dwSize === 'full' && stored().sizes.timetable === 'full', 'ตารางสอนปกติครึ่งแถว (จอกว้าง) → แตะ = เต็มแถว');
  ok(dash.classList.contains('dw-grid'), 'มีการ์ดที่ผู้ใช้เลือกครึ่งแถว → ใส่ .dw-grid (จอกลางสลับเป็น 2 คอลัมน์)');
  q('weather').querySelector('[data-dw-act="hide"]').click();
  ok(stored().sizes.rooms === 'half' && stored().sizes.timetable === 'full', 'ซ่อน/ย้าย/เพิ่ม ไม่ทำขนาดที่เลือกไว้หาย');
  bar('done').click();
  dash = mount();
  ok(dash.querySelector(':scope > [data-dw="rooms"]').dataset.dwSize === 'half' && dash.querySelector(':scope > [data-dw="timetable"]').dataset.dwSize === 'full', 'วาดหน้าแรกใหม่ → ขนาดที่เลือกยังอยู่');
  w.innerWidth = 800; w.layoutDash(dash);
  ok(!dash.querySelector(':scope > [data-dw="timetable"]').classList.contains('dw-solo') && dash.classList.contains('dw-grid'), 'จอกลาง 800px: เลือกครึ่งแถวใช้ได้ · ค่าเริ่มต้นครึ่งแถวไม่นับ');
  w.innerWidth = 500; w.layoutDash(dash);
  ok(dash.querySelectorAll('.dw-solo').length === 0, 'มือถือ <640px: ไม่จับคู่ (แถวเดียวเสมอ)');
  w.innerWidth = 1400;
  dash = fresh(); edit();
  q('notes').querySelector('[data-dw-act="hide"]').click();
  ok(!q('notes').querySelector('.dw-chip') && !q('notes').querySelector('[data-dw-grip]'), 'นำออก → ไม่แสดงในโหมดแก้ไข ไม่มีที่จับ/ปุ่มค้าง');
  bar('done').click();

  console.log('Esc กับป๊อปอัป');
  dash = fresh(); edit();
  bar('add').click();
  w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok(dash.classList.contains('is-editing'), 'มีแผงเปิดอยู่ → Esc ไม่ออกโหมดแก้ไข');
  w.closeModal();
  w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok(!dash.classList.contains('is-editing'), 'ไม่มีป๊อปอัป → Esc ออกโหมดแก้ไขตามเดิม');

  console.log('กดค้างเพื่อเข้าโหมดแก้ไข (จอสัมผัส)');
  const wait = () => sleep(DW_LONGPRESS_MS + 80);
  const notEditing = msg => ok(!dash.classList.contains('is-editing'), msg);
  dash = fresh();
  const card = () => q('timetable');
  ptr(card(), 'pointerdown', { x: 50, y: 50 });
  await sleep(DW_LONGPRESS_MS / 2);
  ok(!dash.classList.contains('is-editing'), 'ยังไม่ครบเวลา → ยังไม่เข้าโหมด');
  await sleep(DW_LONGPRESS_MS / 2 + 80);
  ok(dash.classList.contains('is-editing'), 'กดค้างที่การ์ด (นิ้ว) ครบเวลา → เข้าโหมดแก้ไข');
  ptr(card(), 'pointerup');
  const clk = new w.MouseEvent('click', { bubbles: true, cancelable: true });
  card().dispatchEvent(clk);
  ok(clk.defaultPrevented, 'ยกนิ้วหลังกดค้าง → กลืน click ไม่ให้กดโดนปุ่ม/ลิงก์ใต้นิ้ว');
  const clk2 = new w.MouseEvent('click', { bubbles: true, cancelable: true });
  card().dispatchEvent(clk2);
  ok(!clk2.defaultPrevented, 'กลืนเฉพาะ click แรก ไม่ค้างไปกลืนการกดครั้งต่อไป');
  bar('done').click();
  ptr(card(), 'pointerdown', { x: 50, y: 50 }); ptr(card(), 'pointermove', { x: 50, y: 72 }); await wait();
  notEditing('นิ้วขยับเกิน 8px (กำลังเลื่อนหน้า) → ไม่ถือเป็นกดค้าง');
  ptr(card(), 'pointerdown', { x: 50, y: 50 }); ptr(card(), 'pointermove', { x: 53, y: 52 }); await wait();
  ok(dash.classList.contains('is-editing'), 'นิ้วสั่นเล็กน้อย (ไม่เกิน 8px) → ยังนับเป็นกดค้าง');
  ptr(card(), 'pointerup'); await sleep(80);  // ยกนิ้วจริง → ธงกลืน click หมดอายุ
  bar('done').click();
  notEditing('หลังยกนิ้ว กดปุ่ม "เสร็จสิ้น" ได้ตามปกติ (ไม่ถูกกลืน)');
  ptr(card(), 'pointerdown', { x: 50, y: 50 }); ptr(card(), 'pointerup'); await wait();
  notEditing('ยกนิ้วก่อนครบเวลา = แตะธรรมดา ไม่เข้าโหมด');
  ptr(card(), 'pointerdown', { x: 50, y: 50 }); ptr(card(), 'pointercancel'); await wait();
  notEditing('เบราว์เซอร์เริ่มเลื่อนหน้า (pointercancel) → ยกเลิก');
  ptr(card(), 'pointerdown', { x: 50, y: 50, kind: 'mouse' }); await wait();
  notEditing('เมาส์ไม่ใช้ท่ากดค้าง (มีปุ่มอยู่แล้ว)');
  ptr(card(), 'pointerdown', { x: 50, y: 50, primary: false }); await wait();
  notEditing('นิ้วที่ 2 ไม่นับ');
  const area = w.document.createElement('textarea');
  card().appendChild(area);
  ptr(area, 'pointerdown', { x: 50, y: 50 }); await wait();
  notEditing('กดค้างในช่องกรอก (เลือกข้อความ) → ไม่เข้าโหมด');
  ptr(dash.querySelector('#dash-widget-btn'), 'pointerdown', { x: 5, y: 5 }); await wait();
  notEditing('กดค้างที่ปุ่มแก้ไข → ไม่ทำงานซ้ำซ้อน');
  ptr(w.document.body, 'pointerdown', { x: 5, y: 5 }); await wait();
  notEditing('กดค้างนอกการ์ด → ไม่เข้าโหมด');

  console.log('สไตล์ (css/style.css)');
  const ruleOf = sel => { const m = css.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}')); return m ? m[1] : ''; };
  ok(/width:\s*44px/.test(ruleOf('.dw-btn')) && /height:\s*44px/.test(ruleOf('.dw-btn')) && /min-height:\s*44px/.test(ruleOf('.dw-grip')), 'ปุ่มในโหมดแก้ไขกว้าง/สูง ≥ 44px (เหมาะกับนิ้ว)');
  ok(/\.dash\.is-editing\.is-compact\s*>\s*\[data-dw\]/.test(css) && /\.dw-add\b/.test(css) && /pointer:\s*coarse/.test(css), 'มีสไตล์มุมมองย่อ · แผงเพิ่ม widget · กันเลือกข้อความบนจอสัมผัส');
}

// ---------- widget สุ่มเรียกชื่อ · จับเวลา (ใช้ ToolsState/ตรรกะชุดเดียวกับ js/tools.js) ----------
async function pickTimerTests() {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const toolsSrc = fs.readFileSync(path.join(root, 'js', 'tools.js'), 'utf8');
  w.escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  w.showToast = m => w.__toasts.push(m); w.__toasts = [];
  w.islandTimer = () => {}; w.islandTimerDone = () => {};
  w.loadModule = async () => {};   // tools.js ถูกโหลดเข้า window ด้านล่างแล้ว
  w.loadCoursesWithGrades = async () => ({ courses: [{ id: 'c1', level: 'ม.1', name: 'คณิต' }], sectionCards: [{ courseId: 'c1', sectionId: 's1', room: '1' }] });
  const kids = ['กอ ก', 'ขอ ข', 'คอ ค'];
  w.sectionRef = () => ({ collection: () => ({ orderBy: () => ({ get: async () => ({ docs: kids.map(n => ({ data: () => ({ no: 1, firstName: n.split(' ')[0], lastName: n.split(' ')[1] }) })) }) }) }) });
  w.eval(toolsSrc + '\nwindow.ToolsState = ToolsState;');

  console.log('widget สุ่มเรียกชื่อ · จับเวลา');
  ok(w.__dw.DASH_WIDGETS.filter(x => ['pick', 'timer'].includes(x.id)).every(x => x.defaultOn === false && x.movable && x.cat === 'teach' && x.desc), 'สุ่มเรียกชื่อ + จับเวลา: ปิดไว้ก่อน · อยู่หมวกการสอน · มีคำอธิบาย');
  ok(w.__dw.DASH_WIDGETS.slice(0, 9).map(x => x.id).join() === 'hero,timetable,notes,weather,docs,rooms,compare,grades,charts', 'ลำดับ widget เดิมไม่ขยับ (ของใหม่ต่อท้าย)');

  // ปิดอยู่ (ค่าเริ่มต้น) → หน้าแรกมีแค่ที่ว่าง dw-off · ต้องไม่ error (เคยพัง: อ่าน null ของ widget ที่ไม่มีเนื้อหา)
  const rejected = []; const onRej = e => rejected.push(e); process.on('unhandledRejection', onRej);
  w.localStorage.clear();
  const cards = [
    { courseId: 'c1', sectionId: 's1', courseName: 'คณิต', level: 'ม.1', room: '1', studentCount: 3 },
    { courseId: 'c1', sectionId: 's2', courseName: 'คณิต', level: 'ม.1', room: '2', studentCount: 0 },
  ];
  const build = () => {
    const view = w.document.getElementById('view');
    view.innerHTML = `<div class="dash">${w.buildDashWithWidgets(cards, null, [{ id: 'c1', name: 'x' }], 10, 50)}</div>`;
    const dash = view.querySelector('.dash');
    w.initWidgetSystem();
    return dash;
  };
  const offDash = build();
  await sleep(60);
  ok(offDash.querySelectorAll(':scope > .dw-off[data-dw="pick"], :scope > .dw-off[data-dw="timer"]').length === 2 && !offDash.querySelector('.pkw, .tmw') && rejected.length === 0, 'สุ่มเรียกชื่อ · จับเวลาปิดอยู่ → เหลือแต่ที่ว่าง ไม่ error', rejected.map(String));
  process.off('unhandledRejection', onRej);

  w.localStorage.clear(); w.setWidgetVisible('pick', true); w.setWidgetVisible('timer', true);
  let dash = build();
  await sleep(40);
  const pk = dash.querySelector(':scope > [data-dw="pick"]'), tm = dash.querySelector(':scope > [data-dw="timer"]');
  ok(pk.matches('.card.pkw') && tm.matches('.card.tmw'), 'เปิดแล้วเห็นการ์ดสุ่มเรียกชื่อ + จับเวลาบนหน้าแรก');

  // --- สุ่มเรียกชื่อ
  const pq = k => pk.querySelector(`[data-pkw="${k}"]`);
  const sel = pq('room');
  ok(sel.options.length === 3 && !sel.disabled && sel.options[1].textContent.includes('ม.1 คณิต · ห้อง 1 (3 คน)') && sel.options[2].disabled, 'เลือกห้องได้ทันที: รายการห้องมาจากข้อมูลหน้าแรก (ไม่ต้องรอโหลดโมดูล) · ห้องที่ไม่มีนักเรียนเลือกไม่ได้');
  const emptyHtml = w.dwPickHtml([]);
  ok(/<select[^>]*disabled/.test(emptyHtml) && emptyHtml.includes('ยังไม่มีห้องเรียน'), 'ไม่มีห้องเลย → ช่องเลือกห้องปิด + บอกว่ายังไม่มีห้องเรียน');
  pq('go').click(); await sleep(30);
  ok(w.__toasts.includes('เลือกห้องเรียนก่อน') && pq('out').textContent === '—', 'ยังไม่เลือกห้อง → เตือน ไม่สุ่ม');
  sel.value = 'c1|s1'; sel.dispatchEvent(new w.Event('change')); await sleep(40);
  ok(w.ToolsState.names === 'กอ ก\nขอ ข\nคอ ค' && /0 จาก 3 คน/.test(pq('left').textContent) && w.localStorage.getItem('dashPickRoom:u1') === 'c1|s1', 'เลือกห้อง → โหลดรายชื่อเข้า ToolsState (ใช้ร่วมกับหน้าเครื่องมือ) + จำห้องไว้');
  const got = [];
  for (let i = 0; i < 3; i++) { pq('go').click(); await sleep(950); got.push(pq('out').textContent); }
  ok(new Set(got).size === 3 && got.every(n => kids.includes(n)) && /3 จาก 3 คน/.test(pq('left').textContent) && pk.querySelectorAll('.pkw-chip').length === 3, 'ไม่สุ่มซ้ำ: 3 ครั้ง ได้ครบ 3 คนไม่ซ้ำ + ขึ้นประวัติ', got);
  ok(!pq('stage').classList.contains('is-spin') && pq('out').classList.contains('is-new'), 'สุ่มเสร็จ → เลิกเอฟเฟกต์สลับชื่อ + เล่นแอนิเมชันโชว์ชื่อ');
  w.__toasts = [];
  pq('go').click(); await sleep(60);
  ok(w.__toasts.some(m => /สุ่มครบทุกคนแล้ว/.test(m)), 'สุ่มครบแล้ว → แจ้งให้ล้างประวัติ');
  pq('reset').click();
  ok(w.ToolsState.picked.length === 0 && pq('out').textContent === '—' && /0 จาก 3 คน/.test(pq('left').textContent) && !pk.querySelector('.pkw-chip'), 'ล้างประวัติ → เริ่มใหม่');
  pq('go').click(); pq('go').click(); await sleep(950);
  ok(w.ToolsState.picked.length === 1, 'กดซ้ำระหว่างกำลังสุ่ม → นับครั้งเดียว');
  pq('norepeat').checked = false; pq('norepeat').dispatchEvent(new w.Event('change'));
  ok(w.ToolsState.noRepeat === false, 'ติ๊ก "ไม่สุ่มซ้ำ" ออก → ใช้ค่าเดียวกับหน้าเครื่องมือ');
  w.ToolsState.noRepeat = true;

  // วาดหน้าแรกใหม่ (เช่น กลับมาจากหน้าอื่น) → ห้องที่เลือกไว้ยังอยู่ และไม่ต้องกดเลือกใหม่
  dash = build(); await sleep(60);
  const pk2 = dash.querySelector(':scope > [data-dw="pick"]');
  ok(pk2.querySelector('[data-pkw="room"]').value === 'c1|s1' && /จาก 3 คน/.test(pk2.querySelector('[data-pkw="left"]').textContent), 'วาดหน้าแรกใหม่ → ห้องที่เลือกไว้ถูกเลือกอยู่ + รายชื่อพร้อม');

  // --- จับเวลา
  const tm2 = dash.querySelector(':scope > [data-dw="timer"]');
  const tq = k => tm2.querySelector(`[data-tmw="${k}"]`);
  ok(tq('state').textContent === 'พร้อมเริ่ม' && tq('label').textContent === 'เริ่ม' && [...tm2.querySelectorAll('[data-tmw-min]')].map(b => b.dataset.tmwMin).join() === '1,3,5', 'จับเวลา: มีปุ่มลัด 1 · 3 · 5 นาที');
  tm2.querySelector('[data-tmw-min="3"]').click();
  ok(w.ToolsState.timerId && tq('out').textContent === '03:00' && tm2.dataset.state === 'run' && tm2.querySelector('[data-tmw-min="3"]').getAttribute('aria-pressed') === 'true', 'กดปุ่มลัด 3 นาที → ตั้งเวลา + เริ่มนับทันที');
  w.ToolsState.timerEndAt -= 5000; w.toolsTimerTick();   // เดินไป 5 วินาที
  ok(tq('arc').getAttribute('stroke-dashoffset') !== '0', 'วงแหวนหดตามเวลาที่เดินไป');
  tq('toggle').click();
  ok(!w.ToolsState.timerId && tm2.dataset.state === 'pause' && tq('out').textContent === '02:55' && tq('label').textContent === 'เริ่มต่อ', 'กดอีกครั้ง → หยุดชั่วคราว (ปุ่มกลายเป็น เริ่มต่อ)');
  tq('toggle').click();
  ok(!!w.ToolsState.timerId && tm2.dataset.state === 'run', 'เริ่มต่อได้');
  tq('reset').click();
  ok(!w.ToolsState.timerId && tm2.dataset.state === 'idle' && tq('out').textContent === '03:00' && tq('arc').getAttribute('stroke-dashoffset') === '0', 'รีเซ็ต → กลับเป็น 03:00 เต็มวง');
  w.ToolsState.timerLeft = 1; w.toolsTimerStart(); await sleep(1500);
  ok(tm2.dataset.state === 'done' && tq('out').textContent === '00:00' && tq('label').textContent === 'เริ่มใหม่', 'หมดเวลา → สถานะ หมดเวลา · ปุ่ม เริ่มใหม่');
  w.toolsTimerStop();

  // --- ปุ่มขยายเต็มจอ (jsdom ไม่มี Fullscreen API → ใช้แบบคลุมหน้า: ย้ายการ์ดไป body แล้วย้ายกลับ)
  console.log('ปุ่มขยายเต็มจอ');
  for (const [card, key, pre] of [[pk2, 'full', 'pkw'], [tm2, 'full', 'tmw']]) {
    const btn = card.querySelector(`[data-${pre}="full"]`);
    const parent = card.parentElement, next = card.nextElementSibling;
    ok(btn && btn.getAttribute('aria-pressed') === 'false' && btn.getAttribute('aria-label') === 'ขยายเต็มจอ', `${pre === 'pkw' ? 'สุ่มเรียกชื่อ' : 'จับเวลา'}: มีปุ่มขยายเต็มจอ`);
    btn.click(); await sleep(20);
    ok(card.classList.contains('is-full') && card.parentElement === w.document.body && btn.getAttribute('aria-pressed') === 'true' && btn.getAttribute('aria-label') === 'ออกจากเต็มจอ', 'กดแล้วขยายเต็มจอ (ปุ่มกลายเป็น ออกจากเต็มจอ)');
    ok(w.document.activeElement === card.querySelector(pre === 'pkw' ? '[data-pkw="go"]' : '[data-tmw="toggle"]'), 'โฟกัสไปที่ปุ่มหลัก → กดสเปซ/เอนเตอร์สั่งงานได้เลยตอนฉาย');
    card.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    ok(!card.classList.contains('is-full') && card.parentElement === parent && card.nextElementSibling === next && btn.getAttribute('aria-pressed') === 'false', 'กด Esc → ออกจากเต็มจอ กลับที่เดิมในหน้าแรก');
    btn.click(); await sleep(20); btn.click();
    ok(!card.classList.contains('is-full') && card.parentElement === parent, 'กดปุ่มซ้ำ → ออกจากเต็มจอ');
  }
  // เต็มจออยู่แล้วหน้าแรกถูกวาดใหม่ → ไม่ทิ้งการ์ดค้างบนจอ
  pk2.querySelector('[data-pkw="full"]').click(); await sleep(20);
  build(); await sleep(20);
  pk2.querySelector('[data-pkw="full"]').click();
  ok(!pk2.isConnected, 'หน้าแรกวาดใหม่ระหว่างเต็มจอ → ออกแล้วไม่เหลือการ์ดเก่าค้าง');

  console.log('สไตล์ widget (css/style.css)');
  ok(/\.pkw\b/.test(css) && /\.tmw\b/.test(css) && /\.pkw\.is-full/.test(css) && /\.tmw\.is-full/.test(css) && /\.dwp-pick\b/.test(css) && /\.dwp-tm\b/.test(css), 'มีสไตล์การ์ด + โหมดเต็มจอ + ภาพตัวอย่างย่อในแผงเพิ่ม widget');
  ok(w.__dw.DASH_WIDGETS.every(x => !x.movable || /dwp-/.test(css.slice(0, css.length)) ) && /pick:\s+'<span class="dwp dwp-pick"/.test(src) && /timer:\s+'<span class="dwp dwp-tm"/.test(src), 'ทุก widget ที่นำออกได้ มีภาพตัวอย่างย่อ');
}

newWidgetTests().then(editUxTests).then(pickTimerTests).then(() => {
console.log('กฎโปรเจกต์');
ok(!/createElement\(['"]style['"]\)|<style|\.style\./.test(src), 'ไม่มี CSS ใน JS (ไม่สร้าง <style> / ไม่ตั้ง el.style)');
ok(!/injectWidgetStyles/.test(src), 'ลบ injectWidgetStyles แล้ว');
ok(/\.dw-chip\b/.test(css) && /\.dw-bar\b/.test(css) && /\.dash-edit-btn\b/.test(css), 'สไตล์โหมดแก้ไขอยู่ใน css/style.css');
const wide = css.split('@media (min-width: 1360px) {')[1].split('v11')[0];
ok(!/grid-template-areas/.test(wide) && /\.dash > \* \{ grid-column: 1 \/ -1; \}/.test(wide), 'จอกว้างวางตามลำดับ DOM (ไม่ล็อกตำแหน่งด้วย grid-area)');

console.log(`\n${fail ? 'ไม่ผ่าน ' + fail : 'ผ่านทั้งหมด'} (${pass} ผ่าน · ${fail} ไม่ผ่าน)`);
process.exit(fail ? 1 : 0);
}).catch(e => { console.error(e); process.exit(1); });
