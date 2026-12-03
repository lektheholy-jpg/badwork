// ทดสอบโน้ตและงานหน้าแรก (js/notes.js) โดยจำลอง Firestore + DOM ด้วย jsdom
// รายการเดียว: มีวันที่ = เรียงใกล้วันนี้ก่อน · ไม่กำหนดวัน = ตามลำดับที่สร้าง
// วิธีรัน: node tests/notes.test.js   (หรือ npm run test:notes)
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { JSDOM } = require('jsdom');

let pass = 0, fail = 0;
const ok = (c, msg, extra) => { if (c) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra) : ''); } };
const tick = () => new Promise(r => setTimeout(r, 0));

function makeEnv(docs = {}) {
  const dom = new JSDOM('<!doctype html><body><section class="notes" id="notes"><div id="notes-filter">'
    + '<button data-f="all" aria-pressed="true"></button><button data-f="todo" aria-pressed="false"></button><button data-f="done" aria-pressed="false"></button>'
    + '</div><div id="notes-board"></div></section><div id="modal-root"></div></body>');
  const store = new Map(Object.entries(docs));
  const log = { sets: [], deletes: [], undo: null, toasts: [] };
  let n = 0;
  const match = (d, f, op, v) => op === '==' ? d[f] === v : op === '>=' ? d[f] >= v : op === '<=' ? d[f] <= v : op === '<' ? d[f] < v : false;
  const q = conds => ({
    where: (f, op, v) => q(conds.concat([[f, op, v]])),
    get: async () => ({ docs: [...store].filter(([, d]) => conds.every(([f, op, v]) => match(d, f, op, v))).map(([id, d]) => ({ id, data: () => d })) }),
  });
  const col = {
    where: (f, op, v) => q([[f, op, v]]),
    doc: id => {
      id = id || 'new' + (++n);
      return { id, set: async d => { log.sets.push({ id, d }); store.set(id, d); }, delete: async () => { log.deletes.push(id); store.delete(id); } };
    },
  };
  const db = { collection: () => ({ doc: () => ({ collection: () => col }) }) };
  const ctx = {
    window: dom.window, document: dom.window.document, console: { ...console, error() {} }, db, log, store, setTimeout, clearTimeout,
    URL, CSS: { escape: s => s }, AppState: { user: { uid: 'u1' } },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'TS' } } },
    islandSave() {}, islandUndo: (t, fn) => { log.undo = fn; }, showToast: m => log.toasts.push(m), showLoading() {}, clearLoading() {},
    escapeHtml: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    icon: () => '<svg></svg>', initNavPill() {},
    // จำลอง openModal/closeModal ของ js/utils.js (วาดลง #modal-root)
    openModal: html => { dom.window.document.getElementById('modal-root').innerHTML = `<div class="modal-backdrop" id="modal-backdrop"><div class="modal">${html}</div></div>`; },
    closeModal: () => { dom.window.document.getElementById('modal-root').innerHTML = ''; },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'utils.js'), 'utf8').match(/function attSafeUrl[\s\S]*?\n}\n/)[0], ctx); // ตัวตรวจ URL จริงของระบบ
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'notes.js'), 'utf8') + '\nthis.__t = { noteLink, noteClean, noteDateTh, noteDateKey, noteDayDiff, noteSort, noteDueText, initNotesBoard };', ctx);
  return ctx;
}
const click = (el, win) => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
const submit = (el, win) => el.dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }));
const ids = board => [...board.querySelectorAll('[data-note]')].map(e => e.dataset.note);

(async () => {
  console.log('noteClean / วันที่');
  let c = makeEnv(), T = c.__t;
  const dk = off => { const d = new Date(); d.setDate(d.getDate() + off); return T.noteDateKey(d); }; // วันที่ที่ห่างจากวันนี้ off วัน
  const today = dk(0);
  ok(T.noteClean({ title: '  ประชุม ', date: '2026-12-03', color: 'm', items: [{ t: 'a', d: 1 }, { t: '  ', d: 0 }] }, 'x').items.length === 1, 'ตัดรายการว่างทิ้ง');
  ok(T.noteClean({ title: '', date: '2026-12-03' }, 'x') === null, 'ไม่มีหัวข้อ = ทิ้ง');
  ok(T.noteClean({ title: 'a', date: '3/12/2026' }, 'x') === null, 'วันที่ผิดรูปแบบ = ทิ้ง');
  ok(T.noteClean({ title: 'a', date: '2026-12-03', color: 'zz' }, 'x').color === 'y', 'สีแปลก → เหลือง');
  ok(T.noteClean({ title: 'a', date: '2026-12-03', items: Array.from({ length: 60 }, () => ({ t: 'x' })) }, 'x').items.length === 40, 'จำกัด 40 รายการ');
  ok(T.noteClean({ title: 'ทั่วไป', date: '' }, 'p').date === '', 'date ว่าง = ไม่กำหนดวัน (ไม่ทิ้ง)');
  ok(T.noteClean({ title: 'a', date: 'x' }, 'p') === null, 'date แปลก = ทิ้ง');
  ok(T.noteDateTh('2026-12-03') === '3 ธ.ค.', 'วันที่ไทยแบบย่อ');
  ok(T.noteDayDiff('2026-12-05', '2026-12-03') === 2 && T.noteDayDiff('2026-11-30', '2026-12-01') === -1 && T.noteDayDiff('2027-01-01', '2026-12-31') === 1, 'ผลต่างวัน (ข้ามเดือน/ปีได้)');
  ok(T.noteDueText(today, today) === 'วันนี้' && T.noteDueText(dk(1), today) === 'พรุ่งนี้' && T.noteDueText(dk(-1), today) === 'เมื่อวาน', 'ป้ายกำหนด: วันนี้ · พรุ่งนี้ · เมื่อวาน');
  ok(T.noteDueText(dk(5), today).startsWith('อีก 5 วัน') && T.noteDueText(dk(-3), today).startsWith('เลยมา 3 วัน') && T.noteDueText('', today) === '', 'ป้ายกำหนด: อีก N วัน · เลยมา N วัน · ไม่มีวันที่ = ว่าง');

  console.log('ลำดับ (noteSort)');
  const mk = (id, date, createdAt) => ({ id, date, createdAt, items: [], title: id });
  const sorted = T.noteSort([
    mk('u2', '', 20), mk('far', dk(30), 1), mk('u1', '', 10), mk('past3', dk(-3), 2), mk('tom', dk(1), 3), mk('yes', dk(-1), 4), mk('now', today, 5), mk('now2', today, 4),
  ], today).map(n => n.id);
  ok(sorted.join() === 'now2,now,tom,yes,past3,far,u1,u2', 'มีวันที่ก่อน ใกล้วันนี้ก่อน (ห่างเท่ากัน ที่ยังไม่ถึงก่อน · วันเดียวกันตามลำดับสร้าง) แล้วไม่กำหนดวันตามลำดับสร้าง', sorted);
  ok(T.noteSort([mk('b', '', null), mk('a', '', 5)], today).map(n => n.id).join() === 'a,b', 'โน้ตที่เพิ่งสร้าง (ยังไม่มีเวลา) อยู่ท้ายสุด');
  ok(T.noteSort([mk('x', '', { toMillis: () => 5000 }), mk('y', '', { seconds: 1 })], today).map(n => n.id).join() === 'y,x', 'อ่านเวลาสร้างจาก Timestamp ของ Firestore ได้');

  console.log('บอร์ดโน้ต');
  c = makeEnv({
    n1: { title: 'ปิดคะแนน', color: 'y', date: today, createdAt: 3, items: [{ t: 'ม.2/1', d: 0 }, { t: 'ม.2/2', d: 1 }] },
    n2: { title: 'พรุ่งนี้', color: 'p', date: dk(1), createdAt: 2, items: [] },
    old: { title: 'งานเก่า', color: 'b', date: dk(-3), createdAt: 1, items: [{ t: 'ค้างข้อ 1', d: 0 }] },
    oldDone: { title: 'เก่าเสร็จแล้ว', color: 'b', date: dk(-2), createdAt: 1, items: [{ t: 'ครบ', d: 1 }] },
    ancient: { title: 'เก่ามาก', color: 'b', date: dk(-90), createdAt: 1, items: [] },
    later: { title: 'อีกเดือน', color: 'm', date: dk(40), createdAt: 4, items: [] },
    free2: { title: 'ทั่วไป 2', color: 'm', date: '', createdAt: 9, items: [] },
    free1: { title: 'ทั่วไป 1', color: 'm', date: '', createdAt: 8, items: [{ t: 'ร่างแผน', d: 0 }] },
  });
  T = c.__t;
  const root = c.document.getElementById('notes'), board = c.document.getElementById('notes-board'), win = c.window;
  await T.initNotesBoard(root);
  ok(ids(board).join() === 'n1,n2,oldDone,old,later,free1,free2', 'หน้าเดียวเรียงครบ: ใกล้วันนี้ก่อน → ไม่กำหนดวันตามลำดับสร้าง', ids(board));
  ok(!board.textContent.includes('เก่ามาก'), 'โน้ตที่เลยมาเกิน 60 วันไม่โหลดมาแสดง');
  ok(!!board.querySelector('[data-note="later"]'), 'โน้ตที่ตั้งวันล่วงหน้าไกลๆ ก็แสดง (ไม่จำกัดแค่สัปดาห์นี้)');
  ok(board.querySelector('[data-note="n1"] .pi-due').textContent === 'วันนี้' && board.querySelector('[data-note="n2"] .pi-due').textContent === 'พรุ่งนี้', 'การ์ดมีป้ายกำหนด วันนี้/พรุ่งนี้');
  ok(!board.querySelector('[data-note="free1"] .pi-due'), 'โน้ตไม่กำหนดวันไม่มีป้ายกำหนด');
  ok(board.querySelector('[data-note="old"] .pi-due').classList.contains('is-late') && !board.querySelector('[data-note="oldDone"] .pi-due').classList.contains('is-late'), 'เลยกำหนดและยังไม่เสร็จ = ป้ายเตือน · ทำครบแล้ว ไม่เตือน');
  ok(board.textContent.includes('ทำแล้ว 1/2'), 'นับความคืบหน้า');
  ok(!c.document.getElementById('notes-scope') && !board.textContent.includes('ค้างจากวันก่อน'), 'ไม่มีตัวสลับตามวัน/ทั่วไป และไม่มีการ์ดค้างจากวันก่อน');

  const ck = board.querySelector('[data-note="n1"] .pi-ck[data-i="0"]'); click(ck, win); await tick();
  ok(c.log.sets.length === 1 && c.log.sets[0].d.items[0].d === 1, 'ติ๊กรายการ → บันทึก', c.log.sets);
  ok(Object.keys(c.log.sets[0].d).sort().join() === 'color,createdAt,date,items,title,updatedAt', 'ฟิลด์ตรง validNote');

  const add = board.querySelector('[data-note="n1"] [data-add]'); add.querySelector('input').value = ' เพิ่มข้อ ';
  submit(add, win); await tick();
  ok(c.store.get('n1').items.length === 3 && c.store.get('n1').items[2].t === 'เพิ่มข้อ', 'เพิ่มรายการ');

  console.log('สร้างโน้ตใหม่ (ปุ่ม → modal)');
  const mroot = c.document.getElementById('modal-root');
  const newBtn = c.document.querySelector('[data-new-note]');
  ok(!!newBtn && !newBtn.disabled && newBtn.textContent.includes('สร้างโน้ต'), 'มีปุ่ม "สร้างโน้ต" (เปิดใช้งานหลังโหลดเสร็จ)');
  ok(!board.querySelector('form[data-new]') && !board.querySelector('.pi-new'), 'ไม่มีฟอร์มสร้างโน้ตฝังในบอร์ดแล้ว');
  ok(mroot.innerHTML === '', 'ยังไม่เปิด modal ก่อนกดปุ่ม');
  click(newBtn, win);
  let f = mroot.querySelector('#note-new-form');
  ok(!!f && f.elements.date.value === '' && !f.elements.date.required, 'กดปุ่มแล้วเด้ง modal · ช่องวันที่ว่างและไม่บังคับ');
  ok([...f.querySelectorAll('input[name="color"]')].map(i => i.value).join() === 'y,p,m,b' && f.querySelector('input[value="y"]').checked, 'เลือกสีได้ 4 สี · ตั้งต้นเหลือง');
  submit(f, win); await tick();
  ok(!!mroot.querySelector('#note-new-form') && !c.log.sets.some(x => x.d.title === ''), 'ไม่ใส่หัวข้อ → modal ค้างไว้ ไม่บันทึก');
  f.elements.title.value = 'ไม่ใส่วัน'; f.querySelector('input[value="b"]').checked = true;
  submit(f, win); await tick();
  ok(mroot.innerHTML === '', 'สร้างสำเร็จ → ปิด modal');
  const made = [...c.store.values()].find(d => d.title === 'ไม่ใส่วัน');
  ok(made && made.date === '' && made.color === 'b' && made.items.length === 0, 'ไม่ใส่วันที่ → ไม่กำหนดวัน', made);
  ok(ids(board).join() === 'n1,n2,oldDone,old,later,free1,free2,new1', 'โน้ตไม่กำหนดวันที่สร้างใหม่ ต่อท้ายสุดตามลำดับสร้าง', ids(board));
  ok(board.querySelector('[data-note="new1"]').classList.contains('pi-c-b'), 'การ์ดใหม่ได้ class สีที่เลือก (pi-c-b)');
  click(newBtn, win); f = mroot.querySelector('#note-new-form');
  f.elements.title.value = 'ส่งแผน'; f.elements.date.value = dk(2); f.querySelector('input[value="m"]').checked = true;
  submit(f, win); await tick();
  ok(ids(board).join() === 'n1,n2,new2,oldDone,old,later,free1,free2,new1', 'ใส่วันที่ → แทรกตามความใกล้วัน (ห่าง 2 วัน)', ids(board));
  ok([...c.store.values()].some(d => d.title === 'ส่งแผน' && d.date === dk(2) && d.color === 'm'), 'บันทึกวันที่และสีที่เลือก');
  click(newBtn, win); click(mroot.querySelector('[data-note-cancel]'), win);
  ok(mroot.innerHTML === '' && c.log.sets.length === 4, 'กดยกเลิก → ปิด modal ไม่สร้างโน้ต', c.log.sets.length);

  console.log('ลิงก์ของหัวข้อ');
  ok(T.noteLink('') === '' && T.noteLink('  ') === '', 'ไม่ใส่ลิงก์ = ว่าง (ใช้ได้)');
  ok(T.noteLink('https://forms.gle/abc') === 'https://forms.gle/abc' && T.noteLink('forms.gle/abc') === 'https://forms.gle/abc', 'รับ https · พิมพ์ไม่ครบเติม https:// ให้');
  ok(T.noteLink('javascript:alert(1)') === null && T.noteLink('data:text/html,hi') === null && T.noteLink('ftp://a.com/x') === null && T.noteLink('ไม่ใช่ลิงก์') === null, 'ปฏิเสธ javascript: data: ftp: และข้อความที่ไม่ใช่ URL');
  ok(T.noteLink('https://a.com/' + 'x'.repeat(600)) === null, 'ยาวเกิน 500 = ปฏิเสธ');
  ok(T.noteClean({ title: 'a', date: '', link: 'javascript:alert(1)' }, 'x').link === '' && T.noteClean({ title: 'a', date: '', link: 'https://a.com/x' }, 'x').link === 'https://a.com/x', 'noteClean ทิ้งลิงก์อันตรายจากข้อมูลเก่า/ถูกแก้ · เก็บลิงก์ปกติ');

  click(newBtn, win); f = mroot.querySelector('#note-new-form');
  ok(!!f.elements.link && !f.elements.link.required, 'modal สร้างโน้ตมีช่องลิงก์ (ไม่บังคับ)');
  f.elements.title.value = 'ส่งแบบฟอร์ม'; f.elements.link.value = 'javascript:alert(1)';
  submit(f, win); await tick();
  ok(!!mroot.querySelector('#note-new-form') && !c.log.sets.some(x => x.d.title === 'ส่งแบบฟอร์ม') && c.log.toasts.some(m => m.includes('ลิงก์ไม่ถูกต้อง')), 'ลิงก์ผิด → modal ค้างไว้ แจ้งเตือน ไม่บันทึก');
  f.elements.link.value = 'forms.gle/xyz';
  submit(f, win); await tick();
  const linked = [...c.store.entries()].find(([, d]) => d.title === 'ส่งแบบฟอร์ม');
  ok(linked && linked[1].link === 'https://forms.gle/xyz' && mroot.innerHTML === '', 'ลิงก์ถูก → บันทึก (เติม https://) และปิด modal', linked);
  const lid = linked[0];
  const a = board.querySelector(`[data-note="${lid}"] h3 a.pi-link`);
  ok(a && a.getAttribute('href') === 'https://forms.gle/xyz' && a.target === '_blank' && /noopener/.test(a.rel) && a.textContent === 'ส่งแบบฟอร์ม', 'หัวข้อเป็นลิงก์ เปิดแท็บใหม่ แบบ noopener');
  ok(!board.querySelector('[data-note="new1"] h3 a'), 'โน้ตที่ไม่มีลิงก์ หัวข้อเป็นข้อความธรรมดา');
  ok(c.store.get('new1') && !('link' in c.store.get('new1')), 'โน้ตไม่มีลิงก์ไม่เขียนฟิลด์ link (ยังบันทึกได้แม้ rules ยังไม่อัปเดต)');

  // แก้ลิงก์ของโน้ตที่มีอยู่
  click(board.querySelector('[data-note="new1"] [data-edit-link]'), win);
  let lf = mroot.querySelector('#note-link-form');
  ok(!!lf && lf.elements.link.value === '', 'ปุ่มแนบลิงก์ → modal แนบลิงก์ (ช่องว่าง)');
  lf.elements.link.value = 'https://example.com/doc'; submit(lf, win); await tick();
  ok(c.store.get('new1').link === 'https://example.com/doc' && !!board.querySelector('[data-note="new1"] h3 a.pi-link') && mroot.innerHTML === '', 'แนบลิงก์ให้โน้ตเดิม → หัวข้อกลายเป็นลิงก์');
  click(board.querySelector('[data-note="new1"] [data-edit-link]'), win);
  lf = mroot.querySelector('#note-link-form');
  ok(lf.elements.link.value === 'https://example.com/doc', 'แก้ลิงก์: แสดงค่าเดิม');
  lf.elements.link.value = ''; submit(lf, win); await tick();
  ok(!('link' in c.store.get('new1')) && !board.querySelector('[data-note="new1"] h3 a'), 'เว้นว่าง = ล้างลิงก์ (ลบฟิลด์ออก)');
  click(board.querySelector('[data-note="new1"] [data-edit-link]'), win);
  lf = mroot.querySelector('#note-link-form'); lf.elements.link.value = 'javascript:x'; submit(lf, win); await tick();
  ok(!!mroot.querySelector('#note-link-form') && !c.store.get('new1').link, 'แก้เป็นลิงก์ผิด → ไม่บันทึก modal ค้าง');
  click(mroot.querySelector('[data-note-cancel]'), win);

  console.log('firestore.rules');
  const rules = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  const vn = rules.slice(rules.indexOf('function validNote()'), rules.indexOf('function validDoc'));
  ok(/hasOnly\(\[[^\]]*'link'/.test(vn) && /d\.get\('link', ''\) is string/.test(vn) && /size\(\) <= 500/.test(vn), 'validNote รับฟิลด์ link (string ≤ 500)');

  console.log('สีการ์ด (CSS)');
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8');
  const noteRule = css.split('\n').find(l => l.startsWith('.pi-note {')) || '';
  ok(!/--pc\s*:/.test(noteRule), '.pi-note ไม่ตั้ง --pc เอง (ไม่เช่นนั้นทับ .pi-c-* ทำให้ทุกการ์ดเป็นสีเหลือง)');
  ok(/background:\s*var\(--pc,\s*var\(--pi-y\)\)/.test(noteRule), '.pi-note ใช้ --pc พร้อมค่าสำรองสีเหลือง');
  ok(['y', 'p', 'm', 'b'].every(k => new RegExp(`\\.pi-c-${k}\\s*\\{\\s*--pc:\\s*var\\(--pi-${k}\\)`).test(css)), 'ทั้ง 4 สีมีกฎ .pi-c-* ครบ');

  console.log('กรอง');
  click(c.document.querySelector('#notes-filter [data-f="done"]'), win); await tick();
  ok(ids(board).join() === 'oldDone', 'กรอง "ทำแล้ว" เหลือเฉพาะโน้ตที่ทำครบ', ids(board));
  click(c.document.querySelector('#notes-filter [data-f="todo"]'), win); await tick();
  ok(!ids(board).includes('oldDone') && ids(board).includes('old') && ids(board).includes('n2'), 'กรอง "ยังไม่ทำ" ซ่อนโน้ตที่ทำครบ (โน้ตไม่มีรายการนับว่ายังไม่ทำ)', ids(board));
  click(c.document.querySelector('#notes-filter [data-f="all"]'), win); await tick();

  console.log('เปลี่ยนวัน');
  let mv = board.querySelector('[data-note="free1"] [data-mv]'); mv.value = dk(1);
  mv.dispatchEvent(new win.Event('change', { bubbles: true })); await tick();
  ok(c.store.get('free1').date === dk(1) && ids(board).indexOf('free1') < ids(board).indexOf('later'), 'ตั้งวันที่ให้โน้ตไม่กำหนดวัน → ขึ้นไปอยู่ตามวันที่');
  mv = board.querySelector('[data-note="free1"] [data-mv]'); mv.value = '';
  mv.dispatchEvent(new win.Event('change', { bubbles: true })); await tick();
  ok(c.store.get('free1').date === '' && ids(board).indexOf('free1') > ids(board).indexOf('later'), 'ล้างวันที่ → กลับไปอยู่กลุ่มไม่กำหนดวัน');
  ok(c.log.toasts.some(m => m.includes('ไม่กำหนดวัน')), 'แจ้งเมื่อล้างวันที่', c.log.toasts);

  console.log('ลบ + เลิกทำ');
  const before = ids(board).join();
  click(board.querySelector('[data-note="n2"] [data-del-note]'), win); await tick(); await tick();
  ok(c.log.deletes.includes('n2') && !board.querySelector('[data-note="n2"]'), 'ลบโน้ต');
  ok(typeof c.log.undo === 'function', 'มีปุ่มเลิกทำ');
  await c.log.undo(); await tick();
  ok(c.store.has('n2') && ids(board).join() === before, 'เลิกทำ → โน้ตกลับมาที่เดิมตามลำดับ', ids(board));

  console.log('โครงหน้า');
  const dash = fs.readFileSync(path.join(__dirname, '..', 'js', 'dashboard.js'), 'utf8'), src = fs.readFileSync(path.join(__dirname, '..', 'js', 'notes.js'), 'utf8');
  ok(!/notes-scope|notes-day|data-s="/.test(dash + src), 'ไม่มีตัวสลับตามวัน/ทั่วไปเหลือในโค้ด');
  ok(/id="notes-filter"/.test(dash) && /id="notes-board"/.test(dash), 'หน้าแรกยังมีตัวกรองและบอร์ดโน้ต');

  console.log(`\n${pass} ผ่าน · ${fail} ไม่ผ่าน`);
  process.exit(fail ? 1 : 0);
})();
