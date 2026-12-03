// ทดสอบโหมด compact ของ Dynamic Island (บนสุดหน้าแรก: เป็นวงกลมเฉยๆ ไม่ยืดไปชนแถบ "สวัสดี" · เลื่อนลง/หน้าอื่นค่อยขยายได้)
// ใช้ island.js จริง + มาร์กอัปจริงจาก index.html · วิธีรัน: node tests/island-compact.test.js
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
let pass = 0, fail = 0;
const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m + (!c && x !== undefined ? ' ' + JSON.stringify(x) : '')); };
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const html = R('index.html');
const islandHtml = html.slice(html.indexOf('<div id="island"'), html.indexOf('<!-- core bundle'));
const dom = new JSDOM(`<!doctype html><body>${islandHtml}</body>`, { url: 'https://example.test/', runScripts: 'outside-only' });
const w = dom.window;
w.eval(R('js/island.js') + '\nwindow.__ui = IslandUI;');
const el = w.document.getElementById('island');
const ui = w.__ui;

console.log('compact: วงกลมเฉยๆ');
ok(typeof ui.setCompact === 'function', 'มี setCompact');
ui.setClass('คาบ 2-3 · ม.4/1 · 54m', 'คาบ 2-3');
ok(el.classList.contains('has-class') && !el.classList.contains('is-dot'), 'ไม่ compact + มีชิปคาบ = แคปซูล');
ui.setCompact(true);
ok(el.classList.contains('is-dot'), 'compact + มีชิปคาบ → หดเป็นวงกลม (ไม่หาย)');
ok(!el.classList.contains('open'), 'ไม่ยืด');

console.log('compact: ไม่ประกาศชื่อหน้า');
ui.setClass(null);
ok(ui.announcePage({ label: 'หน้าหลัก', icon: '' }) === false && !el.classList.contains('open'), 'announcePage ถูกข้ามตอน compact');

console.log('เลื่อนลง/ออกจากหน้าแรก: ขยายได้');
ui.setClass('คาบ 2-3 · ม.4/1 · 54m', 'คาบ 2-3');
ui.setCompact(false);
ok(!el.classList.contains('is-dot') && el.classList.contains('has-class'), 'ปิด compact → กลับเป็นแคปซูลชิป');
ui.setClass(null);
ok(el.classList.contains('is-dot'), 'ไม่มีชิป → วงกลมพักเหมือนเดิม');
ok(ui.announcePage({ label: 'รายวิชาของฉัน', icon: '' }) !== false && el.classList.contains('open'), 'ปิด compact → ประกาศชื่อหน้าได้');

console.log('compact ตัดเฉพาะประกาศชื่อหน้า · แจ้งเตือนจริงไม่หาย');
ui.setCompact(true);
ok(!el.classList.contains('open'), 'เปิด compact ระหว่างประกาศชื่อหน้า → ปิดประกาศ');
w.showToast('บันทึกแล้ว', 'success');
ok(el.classList.contains('open'), 'แจ้งเตือนสำคัญยังขึ้นตามปกติ');

console.log(`\n${pass} ผ่าน · ${fail} ไม่ผ่าน`);
process.exit(fail ? 1 : 0);
