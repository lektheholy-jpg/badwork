// ทดสอบ 3 เรื่องที่เกี่ยวกับ Island + ปุ่มอากาศ (ทุกหน้า)
//   A. ประกาศชื่อหน้าตอนเปลี่ยนหน้า: วงกลมพักยืดเป็นแคปซูล "ไอคอน ชื่อหน้า" ชั่วคราวแล้วหดกลับ (js/island.js announcePage · islandSetPage)
//   B. ปุ่มอากาศ (.hero-wx) อยู่ทุกหน้า: อยู่ใน index.html นอกหน้าหลัก · ไม่ถูกวาดซ้ำใน dashboard.js · โหลดข้อมูลตั้งแต่เข้าสู่ระบบ
//   C. ระยะรอบปุ่มอากาศเท่ากัน: บน = ขวา = ล่าง (กึ่งกลางแถบหัวหน้าแรก) · Island อยู่แนวเดียวกัน · หัวหน้าเว้นที่ให้ทั้งสองอัน
// ใช้ island.js จริง + มาร์กอัปจริงจาก index.html + กฎ CSS จริงจาก css/style.css
// วิธีรัน: npm run test:islandpage   (หรือ node tests/island-page.test.js)
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
let pass = 0, fail = 0;
const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m + (!c && x !== undefined ? ' ' + JSON.stringify(x) : '')); };
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const html = R('index.html'), css = R('css/style.css');
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');   // ตัดคอมเมนต์ก่อนตรวจกฎ

// ---------- ตัวจับเวลาปลอม (island.js ใช้ setTimeout ของ window) ----------
function makeIsland() {
  const dom = new JSDOM(html, { url: 'https://example.test/', runScripts: 'outside-only' });
  const w = dom.window;
  let now = 0, seq = 0; const q = new Map();
  w.setTimeout = (fn, ms = 0) => { const id = ++seq; q.set(id, { at: now + ms, fn }); return id; };
  w.clearTimeout = id => q.delete(id);
  w.requestAnimationFrame = fn => w.setTimeout(fn, 0);
  w.matchMedia = () => ({ matches: false });
  w.icon = n => `<svg data-icon="${n}"></svg>`;
  const errs = []; w.console.error = (...a) => errs.push(a);
  // ข้อมูลเวลาปลอมเดินเฉพาะที่เรียก advance (tick() ของนาฬิกาตั้งไว้ 60 วินาที จึงไม่ยิงระหว่างเทสต์)
  const advance = ms => {
    const end = now + ms;
    for (;;) {
      const next = [...q].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      q.delete(next[0]); now = Math.max(now, next[1].at); next[1].fn();
    }
    now = end;
  };
  w.eval(R('js/island.js'));
  const el = w.document.getElementById('island');
  return { w, el, advance, errs,
    open: () => el.classList.contains('open'), dot: () => el.classList.contains('is-dot'),
    kind: () => el.dataset.kind, text: () => el.querySelector('.island-text').textContent,
    icon: () => el.querySelector('.island-icon').innerHTML,
    idleName: () => { const n = el.querySelector('.pg.on .pg-name'); return n ? n.textContent : null; } };
}

console.log('A. ประกาศชื่อหน้าตอนเปลี่ยนหน้า');
let m = makeIsland();
ok(m.dot() && !m.open(), 'เริ่มต้นพักเป็นวงกลม (ไม่มีชื่อหน้า)');
m.w.islandSetPage('scores-page');
ok(m.open() && m.kind() === 'page' && m.text() === 'บันทึกคะแนน', 'เปลี่ยนหน้า → แคปซูลยืดแสดงชื่อหน้า', [m.open(), m.kind(), m.text()]);
const navIcon = m.w.document.querySelector('.nav-item[data-route="scores-page"] .nav-icon').innerHTML;
ok(m.icon() === navIcon && /<svg/.test(m.icon()), 'ไอคอนที่แสดงคือไอคอนเมนูของหน้านั้น');
ok(m.idleName() === 'บันทึกคะแนน', 'ชื่อหน้าตอนพักยังตั้งตามเดิม (ใช้ตอนมีชิป/ออฟไลน์)');
m.advance(2100);
ok(m.open(), 'ยังไม่ครบเวลา → ยังแสดงอยู่');
m.advance(200);
ok(!m.open() && m.dot(), 'ครบ ~2.2 วินาที → หดกลับเป็นวงกลม', [m.open(), m.dot()]);

m = makeIsland();
m.w.islandSetPage('dashboard');
ok(m.open() && m.text() === 'หน้าหลัก', 'หน้าหลักก็ประกาศชื่อ "หน้าหลัก"', m.text());
ok(m.idleName() === null, 'แต่ตอนพักหน้าหลักยังไม่โชว์ชื่อ/ไอคอน (วันที่·เวลาล้วน เหมือนเดิม)');

m = makeIsland();
m.w.islandSetPage('profile');
ok(m.open() && m.text() === 'ข้อมูลส่วนตัว', 'หน้าข้อมูลส่วนตัว (ไม่อยู่ในรายการเมนู) ก็ประกาศ');
m = makeIsland();
m.w.islandSetPage('course');
ok(m.text() === 'รายวิชาของฉัน', 'หน้าภายในวิชา นับเป็น "รายวิชาของฉัน"', m.text());

m = makeIsland();
m.w.islandSetPage('scores-page'); m.advance(500); m.w.islandSetPage('report-page');
ok(m.open() && m.text() === 'รายงาน', 'เปลี่ยนหน้ารัวๆ → เปลี่ยนข้อความในแคปซูลเดิม (ไม่ค้างชื่อหน้าก่อน)', m.text());
m.advance(2100);
ok(m.open(), 'นับเวลาใหม่จากหน้าล่าสุด');
m.advance(200);
ok(!m.open(), 'แล้วหดกลับ');

m = makeIsland();
m.w.islandSetPage('unknown-route');
ok(!m.open(), 'หน้าที่ไม่มีในเมนู (ไม่มีชื่อ) → ไม่ประกาศอะไร');

console.log('A. ไม่ทับข้อความที่สำคัญกว่า');
m = makeIsland();
m.w.islandSave('saving');
m.w.islandSetPage('courses');
ok(m.text() === 'กำลังบันทึก...' && m.kind() === 'loading', 'กำลังบันทึกอยู่ → เปลี่ยนหน้าไม่ทับสถานะบันทึก', [m.text(), m.kind()]);
m = makeIsland();
m.w.showToast('บันทึกแล้ว', 'success');
m.w.islandSetPage('courses');
ok(m.text() === 'บันทึกแล้ว', 'แจ้งเตือนอื่นแสดงอยู่ → ไม่ทับ', m.text());
m = makeIsland();
m.w.islandSetPage('courses');
m.w.showToast('ลบนักเรียนแล้ว', 'success');
ok(m.text() === 'ลบนักเรียนแล้ว' && m.kind() === 'success', 'แจ้งเตือนมาทีหลังชื่อหน้า → แทนที่ได้ทันที', [m.text(), m.kind()]);
m = makeIsland();
m.w.islandTimer('12:30');
m.w.islandSetPage('courses');
ok(!m.open(), 'แคปซูลพักโชว์ชื่อหน้าอยู่แล้ว (มีชิปจับเวลา) → ไม่ยืดซ้ำ');
ok(m.idleName() === 'รายวิชาของฉัน', 'และชื่อหน้าตอนพักถูกตั้งให้', m.idleName());
m = makeIsland();
m.w.dispatchEvent(new m.w.Event('offline')); m.advance(5000);
m.w.islandSetPage('courses');
ok(!m.open(), 'ออฟไลน์ (แคปซูลพักโชว์ชื่อหน้า) → ไม่ยืดซ้ำ');
ok(m.errs.length === 0, 'ไม่มี error ระหว่างทดสอบ', m.errs);

console.log('B. ปุ่มอากาศอยู่ทุกหน้า');
const wxAt = html.indexOf('class="hero-wx'), appAt = html.indexOf('<div id="app"'), appEnd = html.indexOf('<div id="modal-root">');
ok(wxAt > appEnd && appAt >= 0, 'ปุ่มอากาศอยู่ใน index.html นอก #app (พี่น้องถัดจาก #app → CSS #app:not(.hidden) ~ .hero-wx ใช้ได้)', [wxAt, appEnd]);
for (const id of ['cw-wx-ico', 'cw-temp', 'cw-wx-desc', 'cw-wx-meta']) ok(html.includes(`id="${id}"`), `มี #${id} (initWeather เติมข้อมูล)`);
ok(html.includes('role="img"') && /class="hero-wx cw-weather"[^>]*aria-label="สภาพอากาศ"/.test(html), 'มี role="img" + aria-label (โปรแกรมอ่านจอ)');
const dash = R('js/dashboard.js'), auth = R('js/auth.js');
const pinFn = dash.slice(dash.indexOf('function buildHeroPinHtml'), dash.indexOf('function buildHeroHtml'));
ok(!/hero-wx|cw-temp|cw-wx-/.test(pinFn) && /hero-av/.test(pinFn), 'หน้าหลักไม่วาดปุ่มอากาศซ้ำ (เหลือแต่รูปโปรไฟล์) — ไม่มี id ซ้ำใน DOM');
ok(/initWeather\(\);\s*\/\/[^\n]*\n\s*navigate\('dashboard'\)/.test(auth) || /initWeather\(\)[\s\S]{0,200}navigate\('dashboard'\)/.test(auth), 'เข้าสู่ระบบ → initWeather() ก่อนเปิดหน้าแรก (ไม่รอเปิดหน้าหลัก)');
ok(/let wxPending = null;[\s\S]*function loadWeather\(\) \{\s*if \(!wxPending\)/.test(dash), 'ขอข้อมูลอากาศพร้อมกันหลายที่ = ยิงครั้งเดียว (wxPending)');
ok(/setInterval\(\(\) => \{ if \(AppState\.user\) initWeather\(\); \}, 11 \* 60 \* 1000\)/.test(dash), 'รีเฟรชทุก 11 นาทีเฉพาะตอนยังล็อกอิน');
ok(/\.hero-wx \{[^}]*position: fixed[^}]*display: none/.test(bare), 'ปุ่มอากาศ: ลอยคงที่ · ซ่อนไว้ก่อนเข้าสู่ระบบ');
ok(/#app:not\(\.hidden\) ~ \.hero-wx \{ display: grid; \}/.test(bare), 'เข้าสู่ระบบแล้ว (#app ไม่ .hidden) → แสดง');
ok(/@media print \{ \.island, #app:not\(\.hidden\) ~ \.hero-wx \{ display: none; \} \}/.test(bare), 'พิมพ์: ซ่อนทั้ง Island และปุ่มอากาศ');
ok(/body:has\(#app\.more-open\) \.hero-wx/.test(bare), 'เปิดแผง "เพิ่มเติม" บนมือถือ: ปุ่มอากาศจางหายพร้อม Island');

console.log('C. ระยะรอบปุ่มอากาศเท่ากัน');
const px = (re, s = bare) => { const r = s.match(re); return r ? parseFloat(r[1]) : NaN; };
const gapD = px(/--wx-gap: (\d+)px;/), gapM = px(/@media \(max-width: 640px\) \{ :root \{ --wx-gap: (\d+)px; \} \}/);
const wxBox = px(/\.hero-wx \{[^}]*?width: (\d+)px/), wxH = px(/\.hero-wx \{[^}]*?height: (\d+)px/);
const bandD = px(/\.hero-top \{[^}]*?min-height: (\d+)px/);
const mob = bare.slice(bare.indexOf('@media (max-width: 640px) {\n  .hero-top'));
const bandM = px(/\.hero-top \{[^}]*?min-height: (\d+)px/, mob);
ok(wxBox === 46 && wxH === 46, 'ปุ่มอากาศ 46×46 (สูงเท่า Island)', [wxBox, wxH]);
ok((bandD - wxBox) / 2 === gapD, `จอปกติ: (แถบ ${bandD} − ปุ่ม ${wxBox}) / 2 = ${(bandD - wxBox) / 2} = --wx-gap ${gapD} → บน = ขวา = ล่าง`, [bandD, gapD]);
ok((bandM - wxBox) / 2 === gapM, `มือถือ: (แถบ ${bandM} − ปุ่ม ${wxBox}) / 2 = ${(bandM - wxBox) / 2} = --wx-gap ${gapM}`, [bandM, gapM]);
ok(/\.hero-wx \{[^}]*top: calc\(var\(--main-pt\) \+ var\(--wx-gap\)\)/.test(bare), 'ปุ่มอากาศ: ห่างขอบบนแถบ = --wx-gap');
ok(/\.hero-wx \{[^}]*right: calc\(16px \+ var\(--wx-gap\)\)/.test(bare), 'มือถือ/แท็บเล็ต: ห่างขอบขวาแถบ (ขอบเนื้อหา 16px) = --wx-gap');
ok(/@media \(min-width: 861px\) \{[^}]*\.main \{[^}]*padding: var\(--main-pt\) clamp\(16px, 2vw, 40px\)[^}]*\}\s*\.hero-wx \{ right: calc\(clamp\(16px, 2vw, 40px\) \+ var\(--wx-gap\)\); \}/.test(bare), 'จอกว้าง: ขอบเนื้อหา clamp(16px,2vw,40px) + --wx-gap (ตรงกับ padding ของ .main)');
ok(!/\.hero-wx \{ right: 14px/.test(bare), 'ไม่เหลือค่า right: 14px / 18px เดิมที่ไม่เท่ากัน');
ok(/\.island \{[^}]*top: calc\(var\(--main-pt\) \+ var\(--wx-gap\)\)/.test(bare), 'Island อยู่แนวเดียวกับปุ่มอากาศ (top เท่ากัน สูง 46px เท่ากัน)');
ok(/\.hero-wx \{[^}]*grid-template-rows: (\d+)px (\d+)px[^}]*place-content: center/.test(bare), 'ข้างในปุ่ม: grid กึ่งกลาง กล่องไอคอน/อุณหภูมิสูงคงที่');
const rows = bare.match(/\.hero-wx \{[^}]*grid-template-rows: (\d+)px (\d+)px/);
ok(rows && (wxH - (+rows[1] + +rows[2])) % 2 === 0, `ระยะบน-ล่างในปุ่มเท่ากัน (${(wxH - (+rows[1] + +rows[2])) / 2}px)`, rows && rows.slice(1));
const ph = bare.match(/\.page-header \{[^}]*padding: var\(--wx-gap\) calc\(var\(--wx-gap\) \+ (\d+)px\) 0 0/);
ok(ph && +ph[1] >= wxBox + 10 + 46 + 10, 'หัวหน้าทุกหน้าเว้นขวาให้ทั้งปุ่มอากาศ + วงกลม Island ไม่ทับปุ่มมุมขวา', ph && ph[1]);
ok(/\.page-header h1 \{[^}]*display: flex[^}]*align-items: center[^}]*min-height: 46px/.test(bare) && wxH === 46, 'หัวเรื่องหน้า: กล่องสูง 46px (เท่าปุ่มอากาศ/Island) จัดข้อความกึ่งกลางแนวตั้ง · หัวหน้าเริ่มที่ --wx-gap จึงอยู่แถวเดียวกับ Island/ปุ่มอากาศพอดี');
ok(/\.island-cover \.page-header h1 \{ opacity: 0; \}/.test(bare) && /\.page-header h1 \{[^}]*transition: opacity/.test(bare), 'Island ขยายไปทับหัวเรื่อง (.island-cover) → หัวเรื่องจางหาย (transition opacity)');
ok(!/@media \(max-width: 860px\) \{[^}]*\.page-header \{ padding-top: 4px; \}/.test(bare), 'มือถือไม่ดันหัวเรื่องขึ้นสูงกว่าแถว Island แล้ว');
ok(!/\.hero-wx \{[^}]*position: absolute/.test(bare), 'ไม่เหลือ position: absolute เดิม (เคยอยู่ในหน้าหลักเท่านั้น)');

console.log(`\n${pass} ผ่าน · ${fail} ไม่ผ่าน`);
process.exit(fail ? 1 : 0);
