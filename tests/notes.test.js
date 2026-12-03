// ทดสอบโน้ตและงานหน้าแรก (js/notes.js) โดยจำลอง Firestore + DOM ด้วย jsdom
// วิธีรัน: node tests/notes.test.js   (หรือ npm run test:notes)
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { JSDOM } = require('jsdom');

let pass = 0, fail = 0;
const ok = (c, msg, extra) => { if (c) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra) : ''); } };
const tick = () => new Promise(r => setTimeout(r, 0));

function makeEnv(docs = {}) {
  const dom = new JSDOM('<!doctype html><body><div id="ttw-days"><button data-day="0"></button><button data-day="3"></button></div><section class="notes" id="notes"><span id="notes-day"></span><div id="notes-filter"><button data-f="all" aria-pressed="true"></button><button data-f="todo" aria-pressed="false"></button><button data-f="done" aria-pressed="false"></button></div><div id="notes-board"></div></section></body>');
  const store = new Map(Object.entries(docs));
  const log = { sets: [], deletes: [], undo: null, toasts: [] };
  let n = 0;
  const col = {
    where: (f, op, v) => ({ where: (f2, op2, v2) => ({ get: async () => ({ docs: [...store].filter(([, d]) => d[f] >= v && d[f2] <= v2).map(([id, d]) => ({ id, data: () => d })) }) }) }),
    doc: id => {
      id = id || 'new' + (++n);
      return { id, set: async d => { log.sets.push({ id, d }); store.set(id, d); }, delete: async () => { log.deletes.push(id); store.delete(id); } };
    },
  };
  const db = { collection: () => ({ doc: () => ({ collection: () => col }) }) };
  const ctx = {
    window: dom.window, document: dom.window.document, console: { ...console, error() {} }, db, log, store, setTimeout, clearTimeout,
    CSS: { escape: s => s }, AppState: { user: { uid: 'u1' } },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'TS' } } },
    islandSave() {}, islandUndo: (t, fn) => { log.undo = fn; }, showToast: m => log.toasts.push(m), showLoading() {}, clearLoading() {},
    escapeHtml: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    icon: () => '<svg></svg>', initNavPill() {},
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'notes.js'), 'utf8') + '\nthis.__t = { noteClean, noteWeekStart, noteDayKey, noteDateKey, initNotesBoard };', ctx);
  return ctx;
}
const click = (el, win) => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));

(async () => {
  console.log('noteClean / วันที่');
  let c = makeEnv(), T = c.__t;
  ok(T.noteClean({ title: '  ประชุม ', date: '2026-12-03', color: 'm', items: [{ t: 'a', d: 1 }, { t: '  ', d: 0 }] }, 'x').items.length === 1, 'ตัดรายการว่างทิ้ง');
  ok(T.noteClean({ title: '', date: '2026-12-03' }, 'x') === null, 'ไม่มีหัวข้อ = ทิ้ง');
  ok(T.noteClean({ title: 'a', date: '3/12/2026' }, 'x') === null, 'วันที่ผิดรูปแบบ = ทิ้ง');
  ok(T.noteClean({ title: 'a', date: '2026-12-03', color: 'zz' }, 'x').color === 'y', 'สีแปลก → เหลือง');
  ok(T.noteClean({ title: 'a', date: '2026-12-03', items: Array.from({ length: 60 }, () => ({ t: 'x' })) }, 'x').items.length === 40, 'จำกัด 40 รายการ');
  const ws = T.noteWeekStart(new Date(2026, 11, 3)); // พฤ. 3 ธ.ค. 2026
  ok(T.noteDateKey(ws) === '2026-11-29' && T.noteDayKey(ws, 6) === '2026-12-05', 'สัปดาห์ อา.29 พ.ย. – ส.5 ธ.ค.');

  console.log('บอร์ดโน้ต');
  const wk = T.noteWeekStart(new Date());
  const today = new Date().getDay();
  c = makeEnv({ n1: { title: 'ปิดคะแนน', color: 'y', date: T.noteDayKey(wk, today), items: [{ t: 'ม.2/1', d: 0 }, { t: 'ม.2/2', d: 1 }] }, n2: { title: 'วันอื่น', color: 'p', date: T.noteDayKey(wk, (today + 1) % 7), items: [] } });
  T = c.__t;
  const root = c.document.getElementById('notes'), board = c.document.getElementById('notes-board'), win = c.window;
  await T.initNotesBoard(root);
  ok(board.querySelectorAll('[data-note]').length === 1 && board.textContent.includes('ปิดคะแนน'), 'แสดงเฉพาะโน้ตของวันที่เลือก (วันนี้)', board.textContent);
  ok(board.textContent.includes('ทำแล้ว 1/2'), 'นับความคืบหน้า');

  const ck = board.querySelector('.pi-ck[data-i="0"]'); click(ck, win); await tick();
  ok(c.log.sets.length === 1 && c.log.sets[0].d.items[0].d === 1, 'ติ๊กรายการ → บันทึก', c.log.sets);
  ok(Object.keys(c.log.sets[0].d).sort().join() === 'color,createdAt,date,items,title,updatedAt', 'ฟิลด์ตรง validNote');

  const add = board.querySelector('[data-add]'); add.querySelector('input').value = ' เพิ่มข้อ ';
  add.dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true })); await tick();
  ok(c.store.get('n1').items.length === 3 && c.store.get('n1').items[2].t === 'เพิ่มข้อ', 'เพิ่มรายการ');

  const f = board.querySelector('[data-new]'); f.elements.title.value = 'โน้ตใหม่ทดสอบ'; f.querySelector('input[value="b"]').checked = true;
  f.dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true })); await tick();
  const made = [...c.store.values()].find(d => d.title === 'โน้ตใหม่ทดสอบ');
  ok(made && made.color === 'b' && made.date === T.noteDayKey(wk, today) && made.items.length === 0, 'สร้างโน้ตใหม่ของวันที่เลือก', made);

  c.document.querySelector('#notes-filter [data-f="done"]').dispatchEvent(new win.MouseEvent('click', { bubbles: true })); await tick();
  ok(!board.textContent.includes('ปิดคะแนน') && !board.textContent.includes('โน้ตใหม่ทดสอบ') || board.querySelectorAll('[data-note]').length === 0, 'กรอง "ทำแล้ว" ซ่อนโน้ตที่ยังไม่ครบ');
  c.document.querySelector('#notes-filter [data-f="all"]').dispatchEvent(new win.MouseEvent('click', { bubbles: true }));

  click(c.document.querySelector('#ttw-days [data-day="' + ((today + 1) % 7) + '"]') || c.document.querySelector('#ttw-days [data-day="3"]'), win); await tick();

  console.log('ลบ + เลิกทำ');
  c.document.querySelector('#ttw-days [data-day="' + today + '"]') || c.document.getElementById('ttw-days').insertAdjacentHTML('beforeend', `<button data-day="${today}"></button>`);
  click(c.document.querySelector('#ttw-days [data-day="' + today + '"]'), win); await tick();
  const del = board.querySelector('[data-note="n1"] [data-del-note]'); click(del, win); await tick(); await tick();
  ok(c.log.deletes.includes('n1') && !board.querySelector('[data-note="n1"]'), 'ลบโน้ต');
  ok(typeof c.log.undo === 'function', 'มีปุ่มเลิกทำ');
  await c.log.undo(); await tick();
  ok(c.store.has('n1') && !!board.querySelector('[data-note="n1"]'), 'เลิกทำ → โน้ตกลับมา');

  console.log(`\n${pass} ผ่าน · ${fail} ไม่ผ่าน`);
  process.exit(fail ? 1 : 0);
})();
