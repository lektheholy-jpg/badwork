// ทดสอบโหมดแก้ไขหน้าแรก + หน้าตั้งค่า > Widget (js/dashboard-widgets.js): แท็ก data-dw · ซ่อน/แสดง · สลับลำดับ + บันทึก · จัดคู่การ์ดครึ่งแถว · ไม่มี CSS ใน JS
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
w.buildHeroHtml = () => '<section class="hero">hero</section>';
w.buildNotesHtml = () => '<section class="notes" id="notes">notes</section>';
w.buildRoomsHtml = () => '<section class="rooms">rooms</section>';
w.renderRoomCompare = () => '<section class="rc-card">rc</section>';
w.renderProgressChart = () => '';
w.renderStudentDonut = () => '';
w.__rerenders = 0;
w.renderDashboard = () => { w.__rerenders++; };
w.eval(src + '\nwindow.__dw = { DW_CATEGORIES, DASH_WIDGETS };'); // const ใน eval มองไม่เห็นจากข้างนอก → ส่งออกให้เทสต์ใช้

const ids = dash => [...dash.querySelectorAll(':scope > [data-dw]')].map(e => e.dataset.dw);
const solo = dash => [...dash.querySelectorAll(':scope > .dw-solo')].map(e => e.dataset.dw);
const stored = () => JSON.parse(w.localStorage.getItem('dashWidgets:u1') || 'null');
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
ok(ids(dash).join() === 'hero,timetable,notes,rooms,compare,charts', 'ลำดับเริ่มต้น + ทุก widget มี data-dw', ids(dash));
ok(solo(dash).length === 0, 'ตารางสอน+โน้ตเป็นคู่กัน ไม่มี solo');
ok(!!dash.querySelector('#dash-widget-btn'), 'มีปุ่มแก้ไขหน้าจอหลัก');
ok(!dash.querySelector('.dw-chip'), 'ยังไม่เข้าโหมดแก้ไข = ไม่มีที่จับ');

console.log('เข้า/ออกโหมดแก้ไข');
dash.querySelector('#dash-widget-btn').click();
ok(dash.classList.contains('is-editing'), 'กดปุ่ม → เข้าโหมดแก้ไขบนหน้าจริง (ไม่มีแผงแยก)');
ok(dash.querySelectorAll(':scope > [data-dw] > .dw-chip').length === 6, 'ทุกการ์ดมีแถบที่จับ');
ok(!dash.querySelector('.hero [data-dw-grip]') && !!dash.querySelector('.hero .dw-grip.is-fixed'), 'แบนเนอร์ล็อกอยู่บนสุด ไม่มีที่จับให้ลาก');
ok(!!dash.querySelector('.dw-bar'), 'มีแถบ เสร็จสิ้น/รีเซ็ต');
ok(!w.document.getElementById('dash-widget-panel'), 'ไม่มีแผง panel แบบเดิม');

console.log('สลับลำดับด้วยปุ่ม ↑ ↓');
const click = (el, act) => el.querySelector(`[data-dw-act="${act}"]`).click();
const q = id => dash.querySelector(`:scope > [data-dw="${id}"]`);
click(q('notes'), 'up');
ok(ids(dash).join() === 'hero,notes,timetable,rooms,compare,charts', 'โน้ตเลื่อนขึ้นก่อนตารางสอน', ids(dash));
ok(stored().order.join() === 'hero,notes,timetable,rooms,compare,charts', 'บันทึกลำดับลง localStorage', stored());
click(q('notes'), 'up');
ok(ids(dash)[0] === 'hero', 'เลื่อนขึ้นสุดแล้วไม่แทรกเหนือแบนเนอร์');
click(q('charts'), 'down');
ok(ids(dash).slice(-1)[0] === 'charts', 'ล่างสุดแล้วกดลง = ไม่เปลี่ยน');

console.log('จัดคู่การ์ดครึ่งแถว (กันช่องว่างค้าง)');
click(q('rooms'), 'up'); click(q('rooms'), 'up'); // hero,rooms,notes,timetable,...
ok(ids(dash).join() === 'hero,rooms,notes,timetable,compare,charts', 'ย้ายห้องขึ้น', ids(dash));
ok(solo(dash).length === 0, 'โน้ต+ตารางสอนยังติดกัน = คู่ ไม่ solo');
click(q('compare'), 'up'); // hero,rooms,notes,compare,timetable
ok(solo(dash).sort().join() === 'notes,timetable', 'คั่นด้วยการ์ดเต็มแถว → ทั้งคู่ขยายเต็มแถว (solo)', solo(dash));

console.log('ซ่อน / แสดง');
click(q('notes'), 'hide');
ok(q('notes').classList.contains('dw-off') && !q('notes').querySelector('#notes'), 'ซ่อน → เหลือที่ว่างแทน ไม่มีเนื้อหา');
ok(stored().hidden.includes('notes'), 'บันทึกสถานะซ่อน');
ok(!!q('notes').querySelector('[data-dw-act="show"]'), 'ที่ว่างแทนมีปุ่มแสดงกลับ');
w.__rerenders = 0;
click(q('notes'), 'show');
ok(!stored().hidden.includes('notes') && w.__rerenders === 1 && w.AppState.dashEditRestore, 'แสดงกลับ → วาดหน้าแรกใหม่แล้วกลับเข้าโหมดแก้ไข', { rr: w.__rerenders });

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
ok(stored() === null, 'รีเซ็ต → ลบค่าที่บันทึกไว้');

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
ok(cats === 'teach:timetable+notes|score:rooms+compare+charts', 'จัดหมวดตามความคล้าย: การสอน/งาน · คะแนน/ความคืบหน้า', cats);
ok(DASH_WIDGETS.filter(x => x.movable).every(x => DW_CATEGORIES.some(c => c.id === x.cat) && x.desc), 'ทุก widget ที่เลือกได้มีหมวดและคำอธิบาย');
const sroot = w.document.createElement('div');
sroot.innerHTML = w.settingsWidgetHtml();
w.bindSettingsWidget(sroot);
const boxes = () => [...sroot.querySelectorAll('input[data-wg]')];
ok(sroot.querySelectorAll('[data-wg-cat]').length === 2 && boxes().length === 5, 'แสดง 2 หมวด 5 widget (ไม่มีแบนเนอร์ในรายการ)');
ok(!sroot.querySelector('#wg-hero') && /แบนเนอร์/.test(sroot.textContent), 'แบนเนอร์ไม่มีสวิตช์ แต่มีข้อความบอกว่าแสดงบนสุดเสมอ');
ok(boxes().every(b => b.checked && b.getAttribute('role') === 'switch' && b.getAttribute('aria-label')), 'เริ่มต้นเปิดทั้งหมด · สวิตช์มี role/aria-label');
ok(sroot.querySelector('[data-wg-count="score"]').textContent === 'แสดง 3 จาก 3', 'ตัวนับต่อหมวด', sroot.querySelector('[data-wg-count="score"]').textContent);
const toggle = (id, on) => { const b = sroot.querySelector('#wg-' + id); b.checked = on; b.dispatchEvent(new w.Event('change', { bubbles: true })); };
toggle('charts', false);
ok(stored().hidden.join() === 'charts' && !sroot.querySelector('[data-wg-row="charts"]').classList.contains('is-on'), 'ปิดสวิตช์ → บันทึกซ่อน + ขอบเลือกหาย');
ok(sroot.querySelector('[data-wg-count="score"]').textContent === 'แสดง 2 จาก 3' && w.__toasts.length === 1, 'ตัวนับอัปเดต + แจ้งผล');
dash = mount();
ok(ids(dash).join() === 'hero,timetable,notes,rooms,compare,charts' && dash.querySelector(':scope > [data-dw="charts"]').classList.contains('dw-off'), 'หน้าแรกไม่แสดง widget ที่ปิด (เหลือที่ว่างเฉพาะโหมดแก้ไข)');
toggle('charts', true);
dash = mount();
ok(stored().hidden.length === 0 && !dash.querySelector('.dw-off') && !!dash.querySelector('#dash-widget-btn'), 'เปิดกลับ → หน้าแรกแสดงอีกครั้ง');
ok(w.setWidgetVisible('hero', false) === false && w.setWidgetVisible('nope', false) === false, 'แบนเนอร์/id แปลก ๆ ปิดไม่ได้');
dash.querySelector('#dash-widget-btn').click(); // เข้าโหมดแก้ไขเพื่อย้ายตำแหน่งก่อน
click(q('rooms'), 'up'); click(q('rooms'), 'up');
toggle('notes', false);
ok(stored().order.join() === 'hero,rooms,timetable,notes,compare,charts', 'สลับสวิตช์ไม่ทำให้ลำดับที่จัดไว้เปลี่ยน', stored());
sroot.querySelector('[data-wg-reset]').click();
ok(stored() === null && boxes().every(b => b.checked), 'รีเซ็ต → ล้างค่า เปิดทั้งหมด');
sroot.querySelector('[data-wg-go]').click();
ok(w.__nav.join() === 'dashboard' && w.AppState.dashEditRestore, 'ปุ่ม "จัดเรียงตำแหน่งบนหน้าแรก" → ไปหน้าแรกและเข้าโหมดแก้ไข');
w.AppState.dashEditRestore = null;
const appSrc = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
ok(/\['widget', 'Widget'\]/.test(appSrc) && /settingsWidgetHtml\(\)/.test(appSrc), 'app.js มีแท็บ Widget ในหน้าตั้งค่า');
ok(/\.wg-row\b/.test(css) && /\.wg-list\b/.test(css), 'สไตล์รายการ Widget อยู่ใน css/style.css');

console.log('กฎโปรเจกต์');
ok(!/createElement\(['"]style['"]\)|<style|\.style\./.test(src), 'ไม่มี CSS ใน JS (ไม่สร้าง <style> / ไม่ตั้ง el.style)');
ok(!/injectWidgetStyles/.test(src), 'ลบ injectWidgetStyles แล้ว');
ok(/\.dw-chip\b/.test(css) && /\.dw-bar\b/.test(css) && /\.dash-edit-btn\b/.test(css), 'สไตล์โหมดแก้ไขอยู่ใน css/style.css');
const wide = css.split('@media (min-width: 1360px) {')[1].split('v11')[0];
ok(!/grid-template-areas/.test(wide) && /\.dash > \* \{ grid-column: 1 \/ -1; \}/.test(wide), 'จอกว้างวางตามลำดับ DOM (ไม่ล็อกตำแหน่งด้วย grid-area)');

console.log(`\n${fail ? 'ไม่ผ่าน ' + fail : 'ผ่านทั้งหมด'} (${pass} ผ่าน · ${fail} ไม่ผ่าน)`);
process.exit(fail ? 1 : 0);
