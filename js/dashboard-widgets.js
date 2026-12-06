// ==========================================================================
// Dashboard Widget System — ให้ผู้ใช้เลือก/เรียงลำดับ widget บนหน้าแรกเองได้
// เข้าโหมดแก้ไขบนหน้าแรกจริงได้ 2 ทาง: ปุ่ม "แก้ไขหน้าจอหลัก" (ใต้แบนเนอร์) หรือ กดค้างที่การ์ดบนจอสัมผัส
// ในโหมดแก้ไข: ลากที่จับ/ปุ่ม ↑ ↓ = ย้าย · ปุ่ม − = นำออก (มี "เลิกทำ") · ปุ่ม "+ เพิ่ม widget" = เลือกจากที่นำออกไว้ · "มุมมองย่อ" = ย่อการ์ดเป็นแถบสั้นให้ลากง่าย
// เก็บค่าลง localStorage (key: 'dashWidgets:<uid>') ต่อบัญชี
// สไตล์ทั้งหมดอยู่ที่ css/style.css (ส่วน "แก้ไขหน้าแรก") — ห้ามเขียน CSS ในไฟล์นี้
// ==========================================================================

// หมวดหมู่ widget (ใช้จัดกลุ่มในหน้า ตั้งค่า > Widget) — เรียงตามลำดับที่แสดง
const DW_CATEGORIES = [
  { id: 'teach', label: 'การสอนและงานประจำวัน', hint: 'ตารางสอน โน้ต และสภาพอากาศที่ใช้ดูทุกวัน' },
  { id: 'score', label: 'คะแนนและความคืบหน้า',  hint: 'ภาพรวมการบันทึกคะแนนและเกรดของแต่ละห้อง/วิชา' },
  { id: 'docs',  label: 'เอกสารงานครู',          hint: 'PA · ID-Plan · SAR · วิจัยในชั้นเรียน ที่ร่างค้างอยู่' },
];

// รายการ widget ทั้งหมด: id · label · icon · desc (คำอธิบายสั้นในหน้าตั้งค่า) · cat (หมวด) · defaultOn (เปิดเป็นค่าเริ่มต้นไหม — ใช้กับ widget ที่ผู้ใช้ยังไม่เคยเห็น/เพิ่งเพิ่มใหม่) · movable
// เพิ่ม widget ใหม่ = เพิ่มแถวตรงนี้ + case ใน buildDashWithWidgets (หน้าตั้งค่าจะแสดงให้เองตามหมวด)
const DASH_WIDGETS = [
  { id: 'hero',         label: 'แบนเนอร์ทักทาย',           icon: '🏠', defaultOn: true,  movable: false, desc: 'ทักทายและแสดงห้องของวัน' }, // hero อยู่ด้านบนเสมอ · ไม่อยู่ในรายการเลือก
  { id: 'timetable',   label: 'ตารางสอน',                  icon: '📅', defaultOn: true,  movable: true, cat: 'teach', desc: 'คาบสอนของแต่ละวัน เลือกดูรายวันได้' },
  { id: 'notes',       label: 'โน้ตและงาน',                icon: '📝', defaultOn: true,  movable: true, cat: 'teach', desc: 'โพสต์อิตจดงานที่ต้องทำ แยกทำแล้ว/ยังไม่ทำ' },
  { id: 'weather',     label: 'สภาพอากาศ',                 icon: '⛅', defaultOn: true,  movable: true, cat: 'teach', desc: 'อุณหภูมิและสภาพอากาศตอนนี้ตามตำแหน่งของคุณ (ไอคอนอากาศมุมขวาบนยังแสดงอยู่ทุกหน้า)' },
  { id: 'docs',        label: 'ความคืบหน้าเอกสาร',         icon: '🗂️', defaultOn: true,  movable: true, cat: 'docs',  desc: 'PA · ID-Plan · SAR · วิจัยในชั้นเรียน ร่างอยู่/ส่งแล้วกี่ฉบับ กดไปต่อจากฉบับที่ค้างไว้ได้' },
  { id: 'rooms',       label: 'ความคืบหน้ารายห้อง',        icon: '🔵', defaultOn: true,  movable: true, cat: 'score', desc: 'วงกลมแสดง % การบันทึกคะแนนของแต่ละห้อง' },
  { id: 'compare',     label: 'เปรียบเทียบคะแนนรายห้อง',   icon: '📊', defaultOn: true,  movable: true, cat: 'score', desc: 'กราฟเทียบคะแนนระหว่างห้องในวิชาเดียวกัน' },
  { id: 'grades',      label: 'ภาพรวมเกรด',                icon: '🎓', defaultOn: true,  movable: true, cat: 'score', desc: 'แท่งแสดงการกระจายเกรด 4 / 3.5 / 3 … ของวิชาที่เลือก' },
  { id: 'charts',      label: 'กราฟสรุปภาพรวม',            icon: '📈', defaultOn: true,  movable: true, cat: 'score', desc: 'ความคืบหน้าต่อวิชา และสัดส่วนนักเรียนต่อวิชา' },
  { id: 'pick',        label: 'สุ่มเรียกชื่อ',             icon: '🎲', defaultOn: false, movable: true, cat: 'teach', desc: 'เลือกห้อง แล้วสุ่มชื่อนักเรียนโชว์ตัวใหญ่ๆ กลางคาบ (ใช้รายชื่อและประวัติชุดเดียวกับหน้าเครื่องมือ)' },
  { id: 'timer',       label: 'จับเวลา',                   icon: '⏱️', defaultOn: false, movable: true, cat: 'teach', desc: 'ปุ่มลัด 1 · 3 · 5 นาที เริ่มนับถอยหลังทันที (ออกจากหน้านี้แล้วยังนับต่อ ตัวเดียวกับหน้าเครื่องมือ)' },
];

// --------------------------------------------------------------------------
// เก็บ/โหลดการตั้งค่า widget จาก localStorage
// format: { order: ['hero','timetable',...], hidden: Set<id> }
// --------------------------------------------------------------------------
function getWidgetStorageKey() {
  return 'dashWidgets:' + (AppState.user?.uid || 'guest');
}

function loadWidgetPrefs() {
  try {
    const raw = localStorage.getItem(getWidgetStorageKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      order: Array.isArray(parsed.order) ? parsed.order : null,
      hidden: new Set(Array.isArray(parsed.hidden) ? parsed.hidden : []),
      sizes: parsed.sizes && typeof parsed.sizes === 'object' ? parsed.sizes : {},  // { <id>: 'full' | 'half' } เฉพาะตัวที่ผู้ใช้เลือกเอง
    };
  } catch { return null; }
}

function saveWidgetPrefs(prefs) {
  try {
    const sizes = prefs.sizes || loadWidgetPrefs()?.sizes || {};  // ผู้เรียกที่ไม่เกี่ยวกับขนาด (ย้าย/ซ่อน/เพิ่ม) ไม่ทำขนาดที่เลือกไว้หาย
    localStorage.setItem(getWidgetStorageKey(), JSON.stringify({
      order: prefs.order,
      hidden: [...prefs.hidden],
      sizes,
    }));
  } catch { /* quota exceeded ไม่ crash */ }
}

// คืน ordered list ตามการตั้งค่า (ยังไม่ตัด hidden ออก — ให้ renderDashboard ตัดเอง)
function getOrderedWidgets() {
  const prefs = loadWidgetPrefs();
  const defaultOrder = DASH_WIDGETS.map(w => w.id);

  let order = defaultOrder;
  if (prefs?.order) {
    // เอาอันที่บันทึกไว้ก่อน แล้วต่อด้วยอันที่เพิ่มมาใหม่ (ถ้ามี)
    const saved = prefs.order.filter(id => DASH_WIDGETS.find(w => w.id === id));
    const newOnes = defaultOrder.filter(id => !saved.includes(id));
    order = [...saved, ...newOnes];
  }

  const hidden = prefs?.hidden || new Set();
  // widget ที่ผู้ใช้เคยบันทึกไว้แล้ว = ตามที่เลือก · widget ที่เพิ่งเพิ่มใหม่ (ยังไม่อยู่ในลำดับที่บันทึก) = ตาม defaultOn
  // (ทุกครั้งที่บันทึกจะเขียนลำดับครบทุกตัว → ค่าเริ่มต้นของ widget ใหม่ถูก "ล็อก" ตามนั้น ไม่เด้งกลับมาเอง)
  const known = prefs ? new Set(prefs.order || defaultOrder) : null;
  return order.map(id => {
    const def = DASH_WIDGETS.find(w => w.id === id);
    if (!def) return null;
    const visible = !def.movable ? true : (known && known.has(id)) ? !hidden.has(id) : def.defaultOn !== false;
    return { ...def, visible };
  }).filter(Boolean);
}

// เปิด/ปิด widget จากหน้าตั้งค่า — คงลำดับเดิมไว้ · แบนเนอร์ (movable: false) เปลี่ยนไม่ได้
function setWidgetVisible(id, on) {
  const def = DASH_WIDGETS.find(w => w.id === id);
  if (!def || !def.movable) return false;
  const ordered = getOrderedWidgets();
  const hidden = new Set(ordered.filter(w => !w.visible).map(w => w.id));
  if (on) hidden.delete(id); else hidden.add(id);
  saveWidgetPrefs({ order: ordered.map(w => w.id), hidden });
  return true;
}

function resetWidgetPrefs() {
  try { localStorage.removeItem(getWidgetStorageKey()); } catch { /* ไม่ crash */ }
}

// --------------------------------------------------------------------------
// การ์ดครึ่งความกว้าง (จอกว้าง ≥1360px วางคู่กัน 2 คอลัมน์) — ที่เหลือเต็มแถว
// --------------------------------------------------------------------------
const DW_HALF = new Set(['timetable', 'notes', 'pick', 'timer', 'weather', 'docs']);

// กดค้างที่การ์ดบนจอสัมผัสนานเท่านี้ (ms) = เข้าโหมดแก้ไข · นิ้วขยับเกิน SLOP (px) = กำลังเลื่อนหน้า ไม่ใช่กดค้าง
const DW_LONGPRESS_MS = 480;
const DW_LONGPRESS_SLOP = 8;
// ในโหมดแก้ไข: แตะค้างที่ตัวการ์ดนานเท่านี้ (ms) = "ยกการ์ดขึ้น" แล้วลากได้เลย (ปัดสั้นๆ ยังเลื่อนหน้าได้ตามปกติ) · เมาส์ลากได้ทันที
const DW_LIFT_MS = 220;

const DW_ICON = {
  grip: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="m6 15 6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="m6 9 6 6 6-6"/></svg>',
  minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
};

// ใส่ data-dw="<id>" ที่แท็กแรกของ widget (ไม่ห่อ div เพิ่ม — CSS กริดหน้าแรกอิง .dash > .tt-widget ฯลฯ โดยตรง)
function dwTag(html, id) {
  const size = loadWidgetPrefs()?.sizes?.[id];
  const attr = `data-dw="${id}"` + (size === 'full' || size === 'half' ? ` data-dw-size="${size}"` : '');
  return html ? html.replace(/^(\s*)<(\w+)/, `$1<$2 ${attr}`) : html;
}

// ที่ว่างแทน widget ที่ซ่อนอยู่ — ซ่อนไว้ตามปกติ เห็นเฉพาะตอนแก้ไข (จะได้กดแสดงกลับได้)
function dwOffHtml(w) {
  return `<section class="dw-off" data-dw="${w.id}" aria-label="${w.label} (ซ่อนอยู่)"></section>`;
}

// ปุ่ม "แก้ไขหน้าจอหลัก" — อยู่ล่างสุดของหน้าแรก (.dash-edit-row) ไม่อยู่มุมขวาบนอีก เพราะชนกับ Island/ปุ่มอากาศที่ลอยอยู่
function dwEditBtnHtml() {
  return `<button type="button" class="dash-edit-btn" id="dash-widget-btn" aria-label="แก้ไขหน้าจอหลัก" title="แก้ไขหน้าจอหลัก">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="16" height="16">
          <rect x="3" y="3" width="7" height="7" rx="1.5"/>
          <rect x="14" y="3" width="7" height="7" rx="1.5"/>
          <rect x="3" y="14" width="7" height="7" rx="1.5"/>
          <rect x="14" y="14" width="7" height="7" rx="1.5"/>
        </svg>
        <span>แก้ไขหน้าจอหลัก</span>
      </button>`;
}

// --------------------------------------------------------------------------
// สร้าง HTML ของหน้าแรกตามลำดับและสถานะ widget
// เรียกแทน buildDashBodyHtml เดิมใน renderDashboard
// --------------------------------------------------------------------------
function buildDashWithWidgets(sectionCards, tt, courses, totalStudents, totalProgressSum) {
  const ordered = getOrderedWidgets();
  const parts = [];

  for (const w of ordered) {
    if (!w.visible) { if (w.movable) parts.push(dwOffHtml(w)); continue; }
    let html = '';

    switch (w.id) {
      case 'hero':
        html = buildHeroHtml(sectionCards, tt);  // ปุ่มแก้ไขอยู่ล่างสุดของหน้า (ท้าย parts) ไม่ฝังในแบนเนอร์ เพื่อไม่ทับ Island/ปุ่มอากาศมุมขวาบน
        break;

      case 'timetable':
        html = `
          <section class="card card-pad tt-widget" id="tt-widget" aria-label="ตารางสอน">
            <div class="ttw-head">
              <div><h2 class="card-title">ตารางสอน</h2></div>
              <button type="button" class="btn btn-ghost btn-sm" data-ttw-go>ดูทั้งสัปดาห์</button>
            </div>
            <div class="ttw-days" id="ttw-days" role="group" aria-label="เลือกวัน"></div>
            <div class="ttw-list" id="ttw-list" aria-live="polite"></div>
          </section>`;
        break;

      case 'notes':
        html = buildNotesHtml();
        break;

      case 'pick':
        html = dwPickHtml(sectionCards);
        break;

      case 'timer':
        html = dwTimerHtml();
        break;

      case 'weather':
        html = dwWeatherHtml();
        break;

      case 'docs':
        html = dwDocsHtml();
        break;

      case 'rooms':
        html = buildRoomsHtml(sectionCards);
        break;

      case 'compare':
        html = renderRoomCompare(courses);
        break;

      case 'grades':
        html = dwGradesHtml(courses);
        break;

      case 'charts':
        if (courses.length > 0) {
          html = `
            <section class="book-inside">
              <div class="chart-row">
                <div class="card chart-card">
                  <div class="chart-title">ความคืบหน้าการบันทึกคะแนนต่อวิชา</div>
                  ${renderProgressChart(courses)}
                </div>
                <div class="card chart-card">
                  <div class="chart-title">สัดส่วนนักเรียนต่อวิชา</div>
                  ${renderStudentDonut(courses, totalStudents)}
                </div>
              </div>
            </section>`;
        }
        break;
    }
    if (html) parts.push(dwTag(html, w.id));
  }

  // กรณียังไม่มีรายวิชาเลย
  if (courses.length === 0) {
    parts.push(`
      <section class="book-inside">
        <div class="card"><div class="empty-state">
          <div class="icon">${icon('book')}</div>
          <div>ยังไม่มีรายวิชา เริ่มจากสร้างรายวิชาแรกของคุณ</div>
          <button class="btn btn-primary u-mt-16" data-go="courses">สร้างรายวิชา</button>
        </div></div>
      </section>`);
  }

  parts.push(`<div class="dash-edit-row">${dwEditBtnHtml()}</div>`);  // ปุ่ม "แก้ไขหน้าจอหลัก" ล่างสุดของหน้า (ไม่มี data-dw จึงไม่นับเป็นการ์ด)

  return parts.join('\n');
}

// --------------------------------------------------------------------------
// ขนาดการ์ด: ผู้ใช้เลือกรายตัวได้ "เต็มแถว" หรือ "ครึ่งแถว (2 คอลัมน์)" (data-dw-size) · ไม่ได้เลือก = ค่าเริ่มต้น DW_HALF เฉพาะจอกว้าง ≥1360px
// 2 คอลัมน์ที่ผู้ใช้เลือกเองใช้ได้ตั้งแต่ 640px ขึ้นไป · จอแคบกว่านั้น (มือถือ) เป็นแถวเดียวเสมอเพราะการ์ดข้อมูลแคบเกินไป
const DW_WIDE = 1360;
const DW_TWOCOL = 640;
function dwIsHalf(el) {
  const sz = el.dataset.dwSize, w = window.innerWidth || 0;
  if (sz === 'full') return false;
  if (sz === 'half') return w >= DW_TWOCOL;
  return DW_HALF.has(el.dataset.dw) && w >= DW_WIDE;
}

// --------------------------------------------------------------------------
// จัดคู่การ์ดครึ่งความกว้าง: การ์ดครึ่งที่ไม่มีคู่ (ถูกขั้นด้วยการ์ดเต็มแถว/อยู่ท้าย) → .dw-solo = ขยายเต็มแถว
// ไม่มีช่องว่างครึ่งแถวค้างเมื่อผู้ใช้สลับลำดับ · ที่ซ่อนอยู่ไม่นับ (ไม่แสดงเลย แม้ตอนแก้ไข — เพิ่มกลับผ่านแผง "เพิ่ม widget")
// .dw-grid = มีการ์ดที่ผู้ใช้เลือกครึ่งแถวอยู่ → จอ 640–1359px สลับเป็นกริด 2 คอลัมน์ (css)
// --------------------------------------------------------------------------
function dwItems(dash) { return [...dash.querySelectorAll(':scope > [data-dw]')]; }

function layoutDash(dash) {
  let run = [], anyHalf = false;
  const flush = () => { if (run.length % 2 === 1) run[run.length - 1].classList.add('dw-solo'); run = []; };
  dwItems(dash).forEach(el => {
    el.classList.remove('dw-solo');
    if (el.classList.contains('dw-off')) return;
    if (el.dataset.dwSize === 'half') anyHalf = true;
    if (dwIsHalf(el)) run.push(el); else flush();
  });
  flush();
  dash.classList.toggle('dw-grid', anyHalf);
}

// --------------------------------------------------------------------------
// บันทึกลำดับ/สถานะจาก DOM — widget ที่ไม่มีใน DOM (เช่น ไม่มีข้อมูล) คงตำแหน่งเดิมในลำดับที่บันทึก
// --------------------------------------------------------------------------
function dwPersist(dash, hiddenOverride) {
  const ordered = getOrderedWidgets();
  const full = ordered.map(w => w.id);
  const hidden = hiddenOverride || new Set(ordered.filter(w => !w.visible).map(w => w.id));
  const dom = dwItems(dash).map(e => e.dataset.dw);
  const slots = full.reduce((a, id, i) => (dom.includes(id) ? a.concat(i) : a), []);
  const order = full.slice();
  slots.forEach((slot, k) => { order[slot] = dom[k]; });
  saveWidgetPrefs({ order, hidden });
}

const dwDef = id => DASH_WIDGETS.find(w => w.id === id);

// เลื่อนการ์ดอื่นไปที่ใหม่แบบนุ่มๆ (FLIP ด้วย Web Animations — ไม่ตั้ง style ใน JS) · ผู้ใช้ตั้งลดแอนิเมชัน/เบราว์เซอร์ไม่รองรับ = สลับทันที
function dwFlip(dash, mutate) {
  const items = dwItems(dash);
  const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const can = !still && items.length && typeof items[0].animate === 'function';
  const first = can ? new Map(items.map(e => [e, e.getBoundingClientRect()])) : null;
  mutate();
  if (!first) return;
  items.forEach(e => {
    if (e.classList.contains('is-dragging')) return;
    const a = first.get(e), b = e.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' });
  });
}

// สลับตำแหน่งขึ้น/ลง 1 ช่อง (ใช้กับคีย์บอร์ด) — ห้ามแทรกเหนือแบนเนอร์ (ล็อกอยู่บนสุด)
function dwMove(dash, el, dir) {
  const items = dwItems(dash).filter(e => !e.classList.contains('dw-off'));
  const j = items.indexOf(el) + dir;
  if (j < 0 || j >= items.length || !dwDef(items[j].dataset.dw)?.movable) return false;
  dwFlip(dash, () => { dash.insertBefore(el, dir < 0 ? items[j] : items[j].nextElementSibling); layoutDash(dash); });
  dwPersist(dash);
  return true;
}

function dwHide(dash, el) {
  const id = el.dataset.dw;
  const hidden = new Set(getOrderedWidgets().filter(w => !w.visible).map(w => w.id));
  hidden.add(id);
  const tmp = document.createElement('div');
  tmp.innerHTML = dwOffHtml(dwDef(id)).trim();
  const off = tmp.firstElementChild;
  el.replaceWith(off);
  layoutDash(dash);
  dwPersist(dash, hidden);
  dwSyncBar(dash);
  // เลิกทำได้ ~6 วินาที (เกาะเดียวกับตัวเลิกทำของที่อื่นในแอป) — เก็บตำแหน่งเดิมไว้แล้วจึงกลับที่เดิม
  if (typeof islandUndo === 'function') islandUndo(`นำ “${dwDef(id).label}” ออกจากหน้าแรกแล้ว`, () => dwUnhide(dash, id), 6000);
}

// เลิกทำการนำออก — อ่านสถานะจากที่บันทึกไว้ (ไม่พึ่ง DOM เก่า เพราะอาจออกจากหน้านี้ไปแล้ว)
function dwUnhide(dash, id) {
  setWidgetVisible(id, true);
  if (!dash.isConnected) return;
  if (dash.classList.contains('is-editing')) AppState.dashEditRestore = { y: window.scrollY };
  rerenderDashboard();
}

// สลับ เต็มแถว ⇄ ครึ่งแถว ของการ์ดใบเดียว — เก็บเป็น 'full'/'half' ต่อ widget (ไม่ได้เลือก = ค่าเริ่มต้น)
function dwSetSize(id, size) {
  const ordered = getOrderedWidgets();
  const hidden = new Set(ordered.filter(w => !w.visible).map(w => w.id));
  const sizes = { ...(loadWidgetPrefs()?.sizes || {}), [id]: size };
  saveWidgetPrefs({ order: ordered.map(w => w.id), hidden, sizes });
}

function dwToggleSize(dash, el, btn) {
  const def = dwDef(el.dataset.dw);
  const size = dwIsHalf(el) ? 'full' : 'half';
  dwSetSize(def.id, size);
  dwFlip(dash, () => { el.dataset.dwSize = size; layoutDash(dash); });
  btn.insertAdjacentHTML('afterend', dwSizeBtnHtml(def, size === 'half'));
  btn.remove();
  el.querySelector('[data-dw-act="size"]')?.focus({ preventScroll: true });
}

// เพิ่ม widget ที่นำออกไว้กลับมา — where: 'top' = ใต้แบนเนอร์ · 'end' = ท้ายสุด
function dwAddWidget(id, where) {
  const def = dwDef(id);
  if (!def || !def.movable) return false;
  const ordered = getOrderedWidgets();
  const order = ordered.map(w => w.id).filter(x => x !== id);
  const hidden = new Set(ordered.filter(w => !w.visible && w.id !== id).map(w => w.id));
  if (where === 'top') order.splice(order.indexOf('hero') + 1, 0, id); else order.push(id);
  saveWidgetPrefs({ order, hidden });
  return true;
}

// --------------------------------------------------------------------------
// โหมดแก้ไข
// --------------------------------------------------------------------------
const DW_SIZE_ICON = {
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20"><rect x="3" y="7" width="18" height="10" rx="2.5"/></svg>',
  half: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20"><rect x="3" y="6" width="7.5" height="12" rx="2"/><rect x="13.5" y="6" width="7.5" height="12" rx="2"/></svg>',
};

// ปุ่มสลับขนาด: ไอคอนบอกขนาดปัจจุบัน (แถบเดียว = เต็มแถว · สองแท่ง = 2 คอลัมน์) · ซ่อนบนจอ <640px (css) เพราะที่นั่นเป็นแถวเดียวเสมอ
function dwSizeBtnHtml(def, half) {
  const now = half ? 'ครึ่งแถว (2 คอลัมน์)' : 'เต็มแถว';
  return `<button type="button" class="dw-btn dw-size" data-dw-act="size" aria-label="${def.label}: ${now} — แตะเพื่อเปลี่ยนเป็น${half ? 'เต็มแถว' : 'ครึ่งแถว (2 คอลัมน์)'}" title="${now}">${half ? DW_SIZE_ICON.half : DW_SIZE_ICON.full}</button>`;
}

// widget ที่นำออกไว้ไม่แสดงในโหมดแก้ไข (ไม่มีที่จับ/ปุ่มให้) — เพิ่มกลับผ่านปุ่ม "+ เพิ่ม widget" เท่านั้น
function dwAddChip(el) {
  const def = dwDef(el.dataset.dw);
  if (!def || el.classList.contains('dw-off')) return;
  const label = `<span class="dw-grip-ico" aria-hidden="true">${def.icon}</span><span class="dw-grip-name">${def.label}</span>`;
  const grip = def.movable
    ? `<button type="button" class="dw-grip" data-dw-grip aria-label="ลากเพื่อย้าย ${def.label} (หรือโฟกัสแล้วกดลูกศรขึ้น/ลง)">${DW_ICON.grip}${label}</button>`
    : `<span class="dw-grip is-fixed">${label}<span class="dw-grip-note">อยู่บนสุดเสมอ</span></span>`;
  // ย้ายด้วยการลาก (ทั้งตัวการ์ดหรือที่จับ) · คีย์บอร์ด: โฟกัสที่จับแล้วกด ↑ ↓ · ปุ่ม: ขนาด · นำออก (−)
  const btns = def.movable ? `
    ${dwSizeBtnHtml(def, dwIsHalf(el))}
    <button type="button" class="dw-btn" data-dw-act="hide" aria-label="นำ ${def.label} ออกจากหน้าแรก">${DW_ICON.minus}</button>` : '';
  el.insertAdjacentHTML('afterbegin', `<div class="dw-shield" data-dw-shield></div><div class="dw-chip">${grip}<span class="dw-chip-gap"></span>${btns}</div>`);
}

function enterDashEdit(dash) {
  if (dash.classList.contains('is-editing')) return;
  dash.classList.add('is-editing');
  dwItems(dash).forEach(dwAddChip);
  dash.insertAdjacentHTML('beforeend', `
    <div class="dw-bar" role="region" aria-label="โหมดแก้ไขหน้าจอหลัก">
      <span class="dw-bar-hint">ลากการ์ดเพื่อย้าย (จอสัมผัส: แตะค้างก่อนแล้วลาก) · ปุ่ม − = นำออก</span>
      <button type="button" class="btn btn-ghost btn-sm" data-dw-bar="add">+ เพิ่ม widget</button>
      <button type="button" class="btn btn-ghost btn-sm" data-dw-bar="compact" aria-pressed="true">มุมมองย่อ</button>
      <button type="button" class="btn btn-ghost btn-sm" data-dw-bar="reset">รีเซ็ต</button>
      <button type="button" class="btn btn-primary btn-sm" data-dw-bar="done">เสร็จสิ้น</button>
    </div>`);
  dwSyncBar(dash);
  dwSetCompact(dash, AppState.dashCompact !== false);
  layoutDash(dash);
  dash.querySelector('.dw-bar [data-dw-bar="done"]')?.focus({ preventScroll: true });
}

function exitDashEdit(dash) {
  dash.classList.remove('is-editing', 'is-compact', 'is-dragging-any');
  dash.querySelectorAll('.dw-chip, .dw-shield, .dw-bar').forEach(n => n.remove());
  dash.querySelectorAll('.is-dragging').forEach(n => n.classList.remove('is-dragging'));
  layoutDash(dash);
}

// มุมมองย่อ: การ์ดทุกใบย่อเป็นแถบสั้น → ทุก widget อยู่ในจอเดียว ลากสลับตำแหน่งได้ง่ายโดยไม่ต้องเลื่อนไกล (เนื้อหายังอยู่ครบ แค่ซ่อนด้วย CSS)
function dwSetCompact(dash, on) {
  AppState.dashCompact = on;
  dash.classList.toggle('is-compact', on);
  dash.querySelector('[data-dw-bar="compact"]')?.setAttribute('aria-pressed', String(on));
}

// ปุ่ม "+ เพิ่ม widget" บอกจำนวนที่นำออกไว้ — จะได้รู้ว่ามีอะไรให้เพิ่มโดยไม่ต้องเปิดดู
function dwSyncBar(dash) {
  const n = dash.querySelectorAll(':scope > .dw-off').length;
  const add = dash.querySelector('[data-dw-bar="add"]');
  if (add) add.textContent = n ? `+ เพิ่ม widget (${n})` : '+ เพิ่ม widget';
}

// ภาพตัวอย่างย่อของแต่ละ widget ในแผง "เพิ่ม widget" — วาดด้วย span + คลาส (css/style.css ส่วน .dwp-*) ไม่ใช่ข้อมูลจริง
const DW_PREVIEW = {
  timetable: '<span class="dwp dwp-rows"><i></i><i></i><i></i></span>',
  notes:     '<span class="dwp dwp-notes"><i></i><i></i><i></i><i></i></span>',
  pick:      '<span class="dwp dwp-pick"><b></b><i></i></span>',
  timer:     '<span class="dwp dwp-tm"><i></i></span>',
  weather:   '<span class="dwp dwp-wx"><i></i><b></b></span>',
  docs:      '<span class="dwp dwp-prog"><i></i><i></i><i></i></span>',
  rooms:     '<span class="dwp dwp-rings"><i></i><i></i><i></i></span>',
  compare:   '<span class="dwp dwp-cmp"><i></i><i></i><i></i><i></i><i></i><i></i></span>',
  grades:    '<span class="dwp dwp-bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>',
  charts:    '<span class="dwp dwp-mix"><b></b><i></i><i></i><i></i></span>',
};

// แผง "เพิ่ม widget" — bottom sheet บนมือถือ (css) · แตะการ์ดตัวอย่างใบไหน = เพิ่มไว้ใต้แบนเนอร์ทันที (เลิกทำได้ · ย้ายต่อด้วยการลาก)
function dwOpenAddSheet(dash) {
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (x => String(x));
  const off = getOrderedWidgets().filter(w => w.movable && !w.visible);
  const card = w => `
      <li class="dwa-item" data-dwa-row="${w.id}">
        <button type="button" class="dwa-card" data-dwa="add" data-id="${w.id}" aria-label="เพิ่ม ${esc(w.label)}">
          <span class="dwa-prev" aria-hidden="true">${DW_PREVIEW[w.id] || ''}</span>
          <span class="dwa-name"><i aria-hidden="true">${w.icon}</i><b>${esc(w.label)}</b></span>
          <small>${esc(w.desc || '')}</small>
          <span class="dwa-plus" aria-hidden="true">${DW_ICON.plus}</span>
        </button>
      </li>`;
  openModal(`
    <div class="dw-add">
      <span class="dwa-grabber" aria-hidden="true"></span>
      <h2>เพิ่ม widget</h2>
      <div class="modal-sub">${off.length ? 'แตะที่การ์ดเพื่อเพิ่มไว้ใต้แบนเนอร์ แล้วลากไปวางตำแหน่งที่ต้องการได้' : 'แสดง widget ครบทุกตัวบนหน้าแรกแล้ว'}</div>
      ${off.length ? `<ul class="dwa-grid">${off.map(card).join('')}</ul>` : ''}
      <div class="modal-actions"><button type="button" class="btn btn-ghost" data-dwa-close>ปิด</button></div>
    </div>`);
  document.querySelector('.dw-add')?.addEventListener('click', ev => {
    if (ev.target.closest('[data-dwa-close]')) { closeModal(); return; }
    const b = ev.target.closest('[data-dwa]');
    if (!b || !dwAddWidget(b.dataset.id, 'top')) return;
    const id = b.dataset.id;
    closeModal();
    const msg = `เพิ่ม “${dwDef(id).label}” ไว้ใต้แบนเนอร์แล้ว`;
    if (typeof islandUndo === 'function') {
      islandUndo(msg, () => {
        setWidgetVisible(id, false);
        if (!dash.isConnected) return;
        AppState.dashEditRestore = { y: window.scrollY };
        rerenderDashboard();
      }, 6000);
    } else if (typeof showToast === 'function') showToast(msg, 'success');
    if (dash.isConnected) { AppState.dashEditRestore = { y: 0 }; rerenderDashboard(); }
  });
}

// ปุ่มบนแถบล่างของโหมดแก้ไข
function dwBarAction(dash, act) {
  if (act === 'done') exitDashEdit(dash);
  else if (act === 'compact') dwSetCompact(dash, !dash.classList.contains('is-compact'));
  else if (act === 'add') dwOpenAddSheet(dash);
  else if (act === 'reset') {
    openConfirmModal({
      title: 'รีเซ็ตหน้าแรก?',
      body: 'ลำดับ ขนาด และ widget ที่นำออกไว้จะกลับเป็นค่าเริ่มต้นทั้งหมด',
      confirmLabel: 'รีเซ็ต', danger: true,
      onConfirm: () => { resetWidgetPrefs(); AppState.dashEditRestore = { y: window.scrollY }; rerenderDashboard(); },
    });
  }
}

// กดค้างที่การ์ดบนจอสัมผัส (นิ้ว/ปากกา) = เข้าโหมดแก้ไข เหมือนกดค้างไอคอนบนมือถือ · เมาส์ไม่ใช้ (มีปุ่มอยู่แล้ว)
// นิ้วขยับ/ยกนิ้ว/เบราว์เซอร์เริ่มเลื่อนหน้า (pointercancel) ก่อนครบเวลา = ยกเลิก จึงไม่ชนกับการเลื่อนหน้าปกติ
function dwBindLongPress(dash) {
  let timer = 0, sx = 0, sy = 0, px = 0, py = 0, fired = false, tgt = null;
  const cancel = () => { clearTimeout(timer); timer = 0; };
  dash.addEventListener('pointerdown', ev => {
    cancel();
    fired = false;  // แตะใหม่ = ท่าก่อนหน้าจบแล้ว (กันธง "กลืน click" ค้าง หากไม่ได้รับ pointerup)
    if (dash.classList.contains('is-editing') || ev.pointerType === 'mouse' || ev.isPrimary === false) return;  // นิ้วที่ 2 (ซูม/หลายนิ้ว) ไม่นับ
    if (!ev.target.closest('[data-dw]') || ev.target.closest('input, textarea, select, [contenteditable="true"], #dash-widget-btn')) return;
    sx = px = ev.clientX; sy = py = ev.clientY; tgt = ev.target;
    timer = setTimeout(() => {
      timer = 0; fired = true;
      try { navigator.vibrate && navigator.vibrate(12); } catch { /* ไม่รองรับ ก็ข้าม */ }
      enterDashEdit(dash);
      // นิ้วยังกดอยู่ → ลากต่อได้เลยเหมือนยกไอคอนบนหน้าจอโฮม (ไม่ต้องยกนิ้วแล้วกดใหม่)
      const el = tgt && tgt.closest && tgt.closest('[data-dw]');
      if (el && el.parentElement === dash) dwStartDrag(dash, el, { clientX: px, clientY: py });
    }, DW_LONGPRESS_MS);
  });
  dash.addEventListener('pointermove', ev => {
    px = ev.clientX; py = ev.clientY;
    if (timer && Math.hypot(ev.clientX - sx, ev.clientY - sy) > DW_LONGPRESS_SLOP) cancel();
  });
  dash.addEventListener('pointerup', () => { cancel(); if (fired) setTimeout(() => { fired = false; }, 60); });
  dash.addEventListener('pointercancel', () => { cancel(); fired = false; });
  // เมนู/กรอบเลือกข้อความที่เบราว์เซอร์เปิดตอนกดค้าง — กันไว้ระหว่างรอและหลังเข้าโหมดแล้ว
  dash.addEventListener('contextmenu', ev => { if (timer || fired) ev.preventDefault(); });
  // ยกนิ้วหลังกดค้าง จะเกิด click ที่การ์ด/ปุ่มใต้นิ้ว — กลืนไว้ ไม่ให้พาไปหน้าอื่น
  dash.addEventListener('click', ev => { if (fired) { fired = false; ev.preventDefault(); ev.stopPropagation(); } }, true);
}

// ลากด้วย pointer (เมาส์/นิ้ว/ปากกา) — แบบหน้าจอโฮมมือถือ:
//   • มี "การ์ดลอย" ตามนิ้ว (ghost) ส่วนการ์ดจริงเป็นช่องว่างเส้นประบอกว่าจะลงตรงไหน · การ์ดอื่นเลื่อนหลบแบบนุ่มๆ (dwFlip)
//   • เริ่มสลับตำแหน่งเมื่อนิ้วขยับเกิน 6px (แค่กดค้างเฉยๆ ไม่ทำให้ลำดับเปลี่ยน) · ไม่ขยับเลย = ไม่บันทึกอะไร
//   • กันหน้าเลื่อนตามนิ้วระหว่างลาก (touchmove แบบ non-passive) · เลื่อนหน้าอัตโนมัติเมื่อใกล้ขอบจอ
// ev = pointer event จริง หรือ { clientX, clientY } (ต่อจากการกดค้างเข้าโหมด/ยกการ์ดขึ้น)
function dwStartDrag(dash, el, ev) {
  const def = dwDef(el.dataset.dw);
  if (!def || !def.movable || dash.querySelector('.dw-ghost')) return;
  if (typeof ev.preventDefault === 'function') ev.preventDefault();
  const sx = ev.clientX, sy = ev.clientY;
  let x = sx, y = sy, loop = 0, armed = false, moved = false;
  const raf = typeof window.requestAnimationFrame === 'function' ? window.requestAnimationFrame.bind(window) : f => setTimeout(f, 16);
  const caf = typeof window.cancelAnimationFrame === 'function' ? window.cancelAnimationFrame.bind(window) : clearTimeout;

  const gw = Math.max(160, Math.min(el.getBoundingClientRect().width || 260, (window.innerWidth || 360) - 24)), gh = 60;
  const ghost = document.createElement('div');
  ghost.className = 'dw-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.innerHTML = `<span class="dw-grip-ico">${def.icon}</span><span class="dw-grip-name">${def.label}</span>`;
  // ตำแหน่งส่งเป็นตัวแปร CSS อย่างเดียว (กฎโปรเจกต์: style ใน JS ได้เฉพาะ --var) · รูปทรง/เงาอยู่ที่ css/style.css (.dw-ghost)
  const paint = () => ghost.setAttribute('style', `--gx:${Math.round(x - gw / 2)}px;--gy:${Math.round(y - gh / 2)}px;--gw:${Math.round(gw)}px;--gh:${gh}px`);
  paint();
  document.body.appendChild(ghost);
  el.classList.add('is-dragging');
  dash.classList.add('is-dragging-any');
  try { navigator.vibrate && navigator.vibrate(10); } catch { /* ไม่รองรับ ก็ข้าม */ }

  const place = () => {
    let target = null;
    const stack = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(x, y) : [];
    for (const n of stack) {
      const t = n.closest && n.closest('[data-dw]');
      if (t && t.parentElement === dash && t !== el) { target = t; break; }
    }
    if (!target) return;
    const r = target.getBoundingClientRect();
    const tid = target.dataset.dw;
    const side = dwIsHalf(target) && !target.classList.contains('dw-solo');
    let before = side ? x < r.left + r.width / 2 : y < r.top + r.height / 2;
    if (!dwDef(tid)?.movable) before = false; // แบนเนอร์: วางได้เฉพาะ "ต่อท้าย"
    if (before ? el.nextElementSibling === target : el.previousElementSibling === target) return;
    dwFlip(dash, () => { dash.insertBefore(el, before ? target : target.nextElementSibling); layoutDash(dash); });
    moved = true;
  };
  const tick = () => {
    if (armed) {  // นิ้วยังไม่ขยับ = ยังไม่เลื่อนหน้า/ไม่สลับ (กดค้างใกล้ขอบจอแล้วหน้าไม่ไหลเอง)
      if (y < 90) window.scrollBy(0, -16); else if (y > window.innerHeight - 90) window.scrollBy(0, 16);
      place();
    }
    loop = raf(tick);
  };
  const move = e => {
    x = e.clientX; y = e.clientY;
    if (!armed && Math.hypot(x - sx, y - sy) > 6) armed = true;
    paint();
  };
  const block = e => { if (e.cancelable) e.preventDefault(); };
  const end = () => {
    caf(loop);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    window.removeEventListener('touchmove', block);
    ghost.remove();
    el.classList.remove('is-dragging');
    dash.classList.remove('is-dragging-any');
    layoutDash(dash);
    if (moved) dwPersist(dash);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  window.addEventListener('touchmove', block, { passive: false });
  loop = raf(tick);
}

// re-render หน้าแรก (ข้อมูลรายวิชามีแคชในเครื่อง ไม่โหลดใหม่ทั้งหมด)
function rerenderDashboard() {
  if (AppState.currentRoute === 'dashboard') renderDashboard();
}

// ==========================================================================
// Widget เพิ่มเติม: สภาพอากาศ · ภาพรวมเกรด · ความคืบหน้าเอกสาร
// โครง HTML สร้างตอน buildDashWithWidgets · เติมข้อมูล/ผูกการกดใน initWidgetSystem (ท้ายไฟล์) · สไตล์อยู่ที่ css/style.css (ส่วน "วิดเจ็ตหน้าแรก")
// ==========================================================================

// ---------- สภาพอากาศ ----------
// ใช้ loadWeather() ตัวเดียวกับไอคอนอากาศลอยมุมขวาบน (js/dashboard.js) → ยิง Open-Meteo ครั้งเดียว ใช้แคช 10 นาทีร่วมกัน
// ห้ามใช้ id cw-* ของไอคอนลอย (initWeather อ้างด้วย getElementById) → ที่นี่ใช้ data-wxw แทน
function dwWeatherHtml() {
  return `
    <section class="wxw" data-sky="clear-day" aria-label="สภาพอากาศ">
      <span class="wxw-ico" data-wxw="ico" aria-hidden="true">…</span>
      <div class="wxw-main" aria-live="polite">
        <b class="wxw-temp" data-wxw="temp">--°</b>
        <span class="wxw-desc" data-wxw="desc">กำลังโหลด</span>
        <span class="wxw-meta" data-wxw="meta"></span>
      </div>
    </section>`;
}

function initWeatherWidget(dash) {
  const el = dash.querySelector(':scope > [data-dw="weather"].wxw');
  if (!el || typeof loadWeather !== 'function') return;
  const q = k => el.querySelector(`[data-wxw="${k}"]`);
  loadWeather().then(w => {
    if (!el.isConnected) return;
    const info = wxDescribe(w.weather_code, w.is_day);
    el.dataset.sky = wxSky(w.weather_code, w.is_day);
    q('ico').textContent = info.emoji;
    q('temp').textContent = `${Math.round(w.temperature_2m)}°C`;
    q('desc').textContent = info.text;
    q('meta').textContent = `${w.place} · รู้สึกเหมือน ${Math.round(w.apparent_temperature)}° · ชื้น ${w.relative_humidity_2m}%`;
  }).catch(() => {
    if (!el.isConnected) return;
    el.dataset.sky = 'cloud-day';
    q('ico').textContent = '🌡️';
    q('desc').textContent = 'โหลดสภาพอากาศไม่ได้';
  });
}

// ---------- สุ่มเรียกชื่อ · จับเวลา ----------
// ตรรกะและสถานะอยู่ที่ js/tools.js (ToolsState · toolsPickRun · toolsTimer*) — widget เป็นหน้าต่างเล็กๆ ของชุดเดียวกัน
// โหลด tools.js ตอนใช้งานจริงครั้งแรก (ผู้ใช้ที่ไม่ได้เปิด widget นี้ไม่เสียค่าโหลด) · รายการห้องมาจากข้อมูลหน้าแรก (sectionCards) จึงเลือกห้องได้ทันที ไม่ต้องรอโหลดอะไร
const DW_SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const DW_TOOL_ICON = {
  dice: DW_SVG('<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="15" cy="9" r="1.1" fill="currentColor"/><circle cx="9" cy="15" r="1.1" fill="currentColor"/><circle cx="15" cy="15" r="1.1" fill="currentColor"/>'),
  timer: DW_SVG('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 1.6"/><path d="M9.5 3h5"/>'),
  play: DW_SVG('<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>'),
  pause: DW_SVG('<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"/>'),
  reset: DW_SVG('<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5v4.6h4.6"/>'),
  expand: DW_SVG('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  shrink: DW_SVG('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'),
};
const dwEsc = x => (typeof escapeHtml === 'function' ? escapeHtml(x) : String(x));

// ปุ่ม "ขยายเต็มจอ" — ใช้ Fullscreen API ถ้ามี (เหมาะกับฉายหน้าชั้น) · ไม่มี (เช่น iPhone) = ย้ายการ์ดไปคลุมทั้งหน้า (.is-full) แล้วย้ายกลับตอนออก · Esc ออกได้ทั้งสองแบบ
function dwBindFullscreen(el, btn, main) {
  const nativeEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  let ph = null;   // ที่เว้นไว้ตอนการ์ดถูกย้ายไป body (แบบไม่ใช้ API)
  const paint = on => {
    el.classList.toggle('is-full', on);
    const label = on ? 'ออกจากเต็มจอ' : 'ขยายเต็มจอ';
    btn.setAttribute('aria-pressed', String(on)); btn.setAttribute('aria-label', label); btn.title = label;
    btn.innerHTML = on ? DW_TOOL_ICON.shrink : DW_TOOL_ICON.expand;
  };
  const focusMain = () => { if (main) main.focus({ preventScroll: true }); };
  const exit = () => {
    if (nativeEl() === el) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    if (ph) { if (ph.isConnected) ph.replaceWith(el); else el.remove(); ph = null; }
    paint(false);
  };
  const enter = async () => {
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) {
      try { await req.call(el); paint(true); focusMain(); return; } catch (err) { /* เบราว์เซอร์ไม่ให้ → ใช้แบบคลุมหน้า */ }
    }
    ph = document.createComment('dw-full'); el.replaceWith(ph); document.body.appendChild(el);
    paint(true); focusMain();
  };
  btn.addEventListener('click', () => { if (el.classList.contains('is-full')) exit(); else enter(); });
  const sync = () => paint(nativeEl() === el);   // ผู้ใช้กด Esc ออกเอง (เบราว์เซอร์จัดการ) → ปรับปุ่ม/คลาสให้ตรง
  el.addEventListener('fullscreenchange', sync);
  el.addEventListener('webkitfullscreenchange', sync);
  el.addEventListener('keydown', ev => { if (ev.key === 'Escape' && ph) exit(); });
}

// ---- สุ่มเรียกชื่อ ----
const dwPickKey = () => 'dashPickRoom:' + (AppState.user?.uid || 'guest');
const dwPickGet = () => { try { return localStorage.getItem(dwPickKey()) || ''; } catch { return ''; } };
const dwPickSet = v => { try { localStorage.setItem(dwPickKey(), v); } catch { /* ไม่ crash */ } };

function dwPickHtml(sectionCards) {
  const cards = sectionCards || [];
  const saved = dwPickGet();
  const label = r => `${String(r.level || '').trim() ? String(r.level).trim() + ' ' : ''}${r.courseName || 'วิชา'} · ห้อง ${r.room}`;
  const opts = cards.map(r => {
    const key = `${r.courseId}|${r.sectionId}`;
    const n = Number(r.studentCount) || 0;
    return `<option value="${dwEsc(key)}"${key === saved && n ? ' selected' : ''}${n ? '' : ' disabled'}>${dwEsc(label(r))} ${n ? `(${n} คน)` : '(ยังไม่มีนักเรียน)'}</option>`;
  }).join('');
  return `
    <section class="card pkw" aria-label="สุ่มเรียกชื่อ">
      <div class="pkw-top">
        <div class="pkw-ttl"><span class="pkw-ico">${DW_TOOL_ICON.dice}</span><h2 class="card-title">สุ่มเรียกชื่อ</h2></div>
        <button type="button" class="dw-fsbtn" data-pkw="full" aria-pressed="false" aria-label="ขยายเต็มจอ" title="ขยายเต็มจอ">${DW_TOOL_ICON.expand}</button>
      </div>
      <select class="pkw-room" data-pkw="room" aria-label="เลือกห้องเรียน"${cards.length ? '' : ' disabled'}>
        <option value="">${cards.length ? '— เลือกห้องเรียน —' : '— ยังไม่มีห้องเรียน —'}</option>${opts}
      </select>
      <div class="pkw-stage" data-pkw="stage"><span class="pkw-cap">คนที่ได้</span><span class="pkw-left" data-pkw="left"></span><div class="pkw-name" data-pkw="out" aria-live="polite">—</div></div>
      <div class="pkw-row">
        <button type="button" class="btn tools-btn pkw-go" data-pkw="go">สุ่มเลย</button>
        <label class="pkw-check"><input type="checkbox" data-pkw="norepeat" checked> ไม่สุ่มซ้ำ</label>
        <button type="button" class="btn btn-ghost btn-sm pkw-reset" data-pkw="reset">ล้างประวัติ</button>
      </div>
      <div class="pkw-hist" data-pkw="hist" aria-label="ที่สุ่มได้แล้ว"></div>
    </section>`;
}

function initPickWidget(dash) {
  const el = dash.querySelector(':scope > [data-dw="pick"].pkw');   // widget ที่ปิดอยู่เป็นที่ว่าง .dw-off (data-dw เดียวกันแต่ไม่มีเนื้อหา) → ข้าม
  if (!el) return;
  const q = k => el.querySelector(`[data-pkw="${k}"]`);
  const sel = q('room'), out = q('out'), go = q('go');
  dwBindFullscreen(el, q('full'), go);
  let ready = null;   // โหลด tools.js ครั้งแรกที่ใช้ (พังแล้วลองใหม่ได้)
  const ensure = () => {
    if (!ready) ready = (typeof loadModule === 'function' ? loadModule('tools') : Promise.reject(new Error('no loader'))).catch(err => { ready = null; throw err; });
    return ready;
  };
  const tools = () => typeof ToolsState !== 'undefined';
  const left = q('left'), hist = q('hist');
  const paint = () => {
    const names = tools() ? toolsNameList().length : 0;
    left.textContent = sel.value ? (names ? `สุ่มแล้ว ${ToolsState.picked.length} จาก ${names} คน` : 'กำลังโหลดรายชื่อ…') : 'เลือกห้องก่อน';
    hist.innerHTML = tools() ? ToolsState.picked.slice(-8).reverse().map(n => `<span class="pkw-chip">${dwEsc(n)}</span>`).join('') : '';
  };
  const loadNames = async () => {
    await ensure();
    if (ToolsState.roomKey !== sel.value) { ToolsState.picked = []; ToolsState.names = ''; }
    ToolsState.roomKey = sel.value;
    if (sel.value && !ToolsState.names) ToolsState.names = (await toolsLoadStudents(sel.value)).join('\n');
  };
  const fail = err => { console.error(err); showToast('โหลดรายชื่อไม่สำเร็จ ลองใหม่อีกครั้ง'); };
  paint();
  if (sel.value) loadNames().then(() => { if (el.isConnected) paint(); }).catch(fail);   // กลับมาหน้าแรกพร้อมห้องที่เลือกไว้

  sel.addEventListener('change', async () => {
    dwPickSet(sel.value);
    out.textContent = '—';
    paint();
    if (!sel.value) { if (tools()) { ToolsState.roomKey = ''; ToolsState.picked = []; } paint(); return; }
    try { await loadNames(); } catch (err) { fail(err); }
    if (el.isConnected) paint();
  });
  q('norepeat').addEventListener('change', e => { if (tools()) ToolsState.noRepeat = e.target.checked; });
  go.addEventListener('click', async () => {
    if (!sel.value) { showToast('เลือกห้องเรียนก่อน'); sel.focus(); return; }
    try { await loadNames(); } catch (err) { fail(err); return; }
    ToolsState.noRepeat = q('norepeat').checked;
    const stage = q('stage');
    const started = toolsPickRun(out, () => {
      stage.classList.remove('is-spin');
      out.classList.remove('is-new'); void out.offsetWidth; out.classList.add('is-new');   // เล่นแอนิเมชันเด้งทุกครั้งที่ได้ชื่อใหม่
      paint();
    });
    if (started) stage.classList.add('is-spin');
  });
  q('reset').addEventListener('click', () => { if (tools()) ToolsState.picked = []; out.textContent = '—'; out.classList.remove('is-new'); paint(); });
}

// ---- จับเวลา ----
function dwTimerHtml() {
  return `
    <section class="card tmw" aria-label="จับเวลา" data-state="idle" data-warn="0">
      <div class="tmw-top">
        <div class="tmw-ttl"><span class="tmw-ico">${DW_TOOL_ICON.timer}</span><h2 class="card-title">จับเวลา</h2><span class="tmw-state" data-tmw="state" role="status"></span></div>
        <button type="button" class="dw-fsbtn" data-tmw="full" aria-pressed="false" aria-label="ขยายเต็มจอ" title="ขยายเต็มจอ">${DW_TOOL_ICON.expand}</button>
      </div>
      <div class="tmw-body">
        <div class="tmw-ring">
          <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="tmw-track" cx="60" cy="60" r="52"/><circle class="tmw-arc" data-tmw="arc" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="100 100" stroke-dashoffset="0"/></svg>
          <div class="tmw-face"><div class="tmw-time" data-tmw="out" aria-live="off">05:00</div><span class="tmw-sub" data-tmw="sub"></span></div>
        </div>
        <div class="tmw-side">
          <div class="tmw-presets" role="group" aria-label="ตั้งเวลาด่วน">
            ${[1, 3, 5].map(m => `<button type="button" class="tmw-preset" data-tmw-min="${m}" aria-pressed="false">${m} นาที</button>`).join('')}
          </div>
          <div class="tmw-ctl">
            <button type="button" class="btn tools-btn tmw-play" data-tmw="toggle" disabled><span data-tmw="icon">${DW_TOOL_ICON.play}</span><span data-tmw="label">เริ่ม</span></button>
            <button type="button" class="tmw-reset" data-tmw="reset" aria-label="รีเซ็ต" title="รีเซ็ต">${DW_TOOL_ICON.reset}</button>
          </div>
        </div>
      </div>
    </section>`;
}

async function initTimerWidget(dash) {
  const el = dash.querySelector(':scope > [data-dw="timer"].tmw');
  if (!el || typeof loadModule !== 'function') return;
  const q = k => el.querySelector(`[data-tmw="${k}"]`);
  dwBindFullscreen(el, q('full'), q('toggle'));
  try { await loadModule('tools'); } catch (err) { q('state').textContent = 'โหลดเครื่องมือไม่ได้'; return; }
  if (!el.isConnected) return;
  const STATE_TEXT = { idle: 'พร้อมเริ่ม', run: 'กำลังนับถอยหลัง', pause: 'หยุดชั่วคราว', done: 'หมดเวลา' };
  const LABEL = { idle: 'เริ่ม', run: 'หยุดชั่วคราว', pause: 'เริ่มต่อ', done: 'เริ่มใหม่' };
  const paint = () => {
    const st = toolsTimerState();
    el.dataset.state = st;
    el.dataset.warn = (st === 'run' && ToolsState.timerLeft <= 10) ? '1' : '0';
    q('out').textContent = toolsFmtTime(ToolsState.timerLeft);
    q('sub').textContent = 'ตั้งไว้ ' + toolsFmtTime(ToolsState.timerTotal);
    q('state').textContent = STATE_TEXT[st];
    q('label').textContent = LABEL[st];
    q('icon').innerHTML = st === 'run' ? DW_TOOL_ICON.pause : DW_TOOL_ICON.play;
    q('arc').setAttribute('stroke-dashoffset', String(100 * (1 - ToolsState.timerLeft / ToolsState.timerTotal)));
    el.querySelectorAll('[data-tmw-min]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.tmwMin) * 60 === ToolsState.timerTotal)));
  };
  ToolsState.timerPaint = () => { if (el.isConnected) paint(); };   // เครื่องยนต์อยู่ใน tools.js — วาดเฉพาะเมื่อ widget ยังอยู่ (ทั้งบนหน้าและตอนเต็มจอ)
  q('toggle').disabled = false;
  paint();
  el.querySelectorAll('[data-tmw-min]').forEach(b => b.addEventListener('click', () => { toolsTimerSet(Number(b.dataset.tmwMin)); toolsTimerStart(); paint(); }));
  q('toggle').addEventListener('click', () => {
    if (ToolsState.timerId) toolsTimerStop(); else toolsTimerStart();
    paint();
  });
  q('reset').addEventListener('click', () => { toolsTimerSet(Math.round(ToolsState.timerTotal / 60)); paint(); });
}

// ---------- ภาพรวมเกรด ----------
// นับเกรดของทุกห้องในวิชาเดียวกันรวมกัน — ใช้ gradeSummaryCounts / GS_GRADE_COLS ตัวเดียวกับตาราง "สรุปผลการเรียน" (js/dashboard.js)
// n นับเฉพาะนักเรียนที่มีคะแนนบันทึกแล้ว (คนที่ยังไม่มีคะแนนไม่นับเป็นเกรด 0)
function dwGradeCounts(course) {
  return gradeSummaryCounts((course.roomsData || []).flatMap(r => r.students || []));
}

function dwGradeBodyHtml(course) {
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (x => String(x));
  const { N, counts, n } = dwGradeCounts(course);
  if (!n) return `<div class="gv-empty">ยังไม่มีคะแนนที่บันทึกในวิชานี้ — เมื่อบันทึกคะแนนแล้ว การกระจายเกรดจะแสดงที่นี่</div>`;
  const top = Math.max(...counts);
  const avg = counts.reduce((sum, c, i) => sum + c * GS_GRADE_COLS[i], 0) / n;
  const tone = g => (g >= 3 ? 'is-hi' : g >= 1.5 ? 'is-mid' : 'is-low');
  const cols = GS_GRADE_COLS.map((g, i) => `
        <li class="gv-col ${tone(g)}${counts[i] ? '' : ' is-zero'}" title="เกรด ${g}: ${counts[i]} คน (${Math.round(counts[i] / n * 100)}%)">
          <span class="gv-n">${counts[i]}</span>
          <span class="gv-track"><i class="gv-bar" style="--h:${Math.round(counts[i] / top * 100)}"></i></span>
          <span class="gv-g">${g}</span>
        </li>`).join('');
  const label = `การกระจายเกรดวิชา ${course.name}: ` + GS_GRADE_COLS.map((g, i) => `เกรด ${g} ${counts[i]} คน`).join(' · ');
  return `
    <div class="gv-stats">
      <span>มีคะแนนแล้ว <b>${n}</b> จาก ${N} คน</span>
      <span>เกรดเฉลี่ย <b>${(Math.round(avg * 100) / 100).toFixed(2)}</b></span>
    </div>
    <ol class="gv-plot" role="img" aria-label="${esc(label)}">${cols}
    </ol>`;
}

function dwGradesHtml(courses) {
  if (!courses || !courses.length) return '';
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (x => String(x));
  const first = courses.find(c => dwGradeCounts(c).n > 0) || courses[0]; // เริ่มที่วิชาแรกที่มีคะแนน
  const pick = courses.length > 1
    ? `<select class="gv-select" data-gv-pick aria-label="เลือกวิชา">${courses.map(c => `<option value="${esc(c.id)}"${c === first ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`
    : `<span class="gv-course">${esc(first.name)}</span>`;
  return `
    <section class="card gv-card" aria-label="ภาพรวมเกรด">
      <div class="gv-head">
        <div class="chart-title">ภาพรวมเกรด</div>
        ${pick}
      </div>
      <div class="gv-body" data-gv-body>${dwGradeBodyHtml(first)}</div>
    </section>`;
}

function initGradesWidget(dash) {
  const el = dash.querySelector(':scope > [data-dw="grades"]');
  const pick = el && el.querySelector('[data-gv-pick]');
  if (!pick) return;
  pick.addEventListener('change', () => {
    const c = (AppState.courses || []).find(x => x.id === pick.value);
    const body = el.querySelector('[data-gv-body]');
    if (c && body) body.innerHTML = dwGradeBodyHtml(c);
  });
}

// ---------- ความคืบหน้าเอกสาร ----------
// ระบบเอกสารที่แสดง: sys/kind = ระบบและชนิด collection ใน config (อ่านผ่าน docSystem(sys).col(kind, uid) — ไม่เขียนชื่อ collection ตรงๆ)
//   route/tab = หน้าและแท็บที่ปุ่ม "ไปต่อ" พาไป · หมายเหตุ: SAR อยู่ในระบบ 'idp' (แท็บ sar) แต่เป็นเอกสารของตัวเอง
const DW_DOCS = [
  { id: 'pa',  label: 'PA',               name: 'Personal Agreement',  sys: 'pa',  kind: 'agreements', route: 'pa-page',  tab: 'agreement', hue: 'blue' },
  { id: 'idp', label: 'ID-Plan',          name: 'แผนพัฒนาตนเอง',       sys: 'idp', kind: 'plans',      route: 'idp-page', tab: 'form',      hue: 'violet' },
  { id: 'sar', label: 'SAR',              name: 'รายงานประเมินตนเอง',  sys: 'idp', kind: 'sar',        route: 'idp-page', tab: 'sar',       hue: 'teal' },
  { id: 'car', label: 'วิจัยในชั้นเรียน', name: '',                     sys: 'car', kind: 'docs',       route: 'car-page', tab: 'form',      hue: 'pink' },
];

// ชื่อเอกสารที่ค้างอยู่ — ตรงกับชื่อในหน้ารายการของแต่ละระบบ (paDocTitle · idpDocTitle · sarTitle · carDocTitle) · ไม่โหลดโมดูลหน้าเอกสารมาแค่เพื่อชื่อ
function dwDocTitle(def, d) {
  const term = `ภาคเรียนที่ ${d.semester || '—'} ปีการศึกษา ${d.year || '—'}`;
  if (def.id === 'pa') return d.fiscalYear ? `ปีงบประมาณ พ.ศ. ${d.fiscalYear}` : `ปีการศึกษา ${d.year || '—'} ภาคเรียนที่ ${d.semester || '—'}`;
  if (def.id === 'car') return d.title ? `${d.title} · ${term}` : term;
  return term;
}

const dwDocMs = d => { const t = d.updatedAt || d.createdAt; return t && typeof t.toMillis === 'function' ? t.toMillis() : 0; };

// อ่านเอกสารของทุกระบบ → { <id>: { draft, done, latest:{id,title,at}|null } | null (อ่านไม่ได้) } · อ่านเฉพาะ config ของระบบเอกสาร (เบา) ไม่โหลดหน้าเอกสาร
async function dwLoadDocProgress() {
  const uid = AppState.user?.uid;
  if (!uid) throw new Error('ยังไม่ได้เข้าสู่ระบบ');
  await loadModules(LAZY_BUNDLES.docConfigs);
  const out = {};
  await Promise.all(DW_DOCS.map(async def => {
    try {
      const snap = await docSystem(def.sys).col(def.kind, uid).get();
      const docs = snap.docs.map(x => ({ id: x.id, ...x.data() }));
      const drafts = docs.filter(x => x.status !== 'submitted').sort((a, b) => dwDocMs(b) - dwDocMs(a));
      const top = drafts[0];
      out[def.id] = { draft: drafts.length, done: docs.length - drafts.length, latest: top ? { id: top.id, title: dwDocTitle(def, top), at: dwDocMs(top) } : null };
    } catch (err) {
      console.warn('อ่านความคืบหน้าเอกสารไม่ได้:', def.id, err);
      out[def.id] = null;
    }
  }));
  return out;
}

function dwDocsHtml() {
  return `
    <section class="card dp-widget" aria-label="ความคืบหน้าเอกสาร">
      <div class="dp-head">
        <div class="chart-title">ความคืบหน้าเอกสาร</div>
      </div>
      <ul class="dp-list" data-dp-list aria-live="polite">${DW_DOCS.map(def => dwDocRowHtml(def, undefined)).join('')}</ul>
    </section>`;
}

// stat: undefined = กำลังโหลด · null = อ่านไม่ได้ · ออบเจ็กต์ = ข้อมูลจริง
function dwDocRowHtml(def, stat) {
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (x => String(x));
  const head = `<div class="dp-title"><b>${esc(def.label)}</b>${def.name ? `<small>${esc(def.name)}</small>` : ''}</div>`;
  const li = inner => `<li class="dp-row" style="--dc:var(--hue-${def.hue})" data-dp-row="${def.id}">${head}${inner}</li>`;
  if (stat === undefined) return li(`<div class="dp-sub u-note-sm">กำลังโหลด…</div>`);
  if (stat === null) return li(`<button type="button" class="btn btn-ghost btn-sm" data-dp-retry>ลองใหม่</button><div class="dp-sub u-note-sm">โหลดข้อมูลไม่ได้</div>`);
  const total = stat.draft + stat.done;
  if (!total) return li(`<button type="button" class="btn btn-ghost btn-sm" data-dp-go="${def.id}">เริ่มสร้าง</button><div class="dp-sub u-note-sm">ยังไม่มีเอกสาร</div>`);
  const pct = Math.round(stat.done / total * 100);
  const btn = stat.latest
    ? `<button type="button" class="btn btn-primary btn-sm" data-dp-go="${def.id}" data-dp-open="${esc(stat.latest.id)}" aria-label="ไปต่อ ${esc(def.label)} · ${esc(stat.latest.title)}">ไปต่อ</button>`
    : `<button type="button" class="btn btn-ghost btn-sm" data-dp-go="${def.id}">ดูทั้งหมด</button>`;
  const late = stat.latest ? `<span class="dp-late">ค้างล่าสุด: ${esc(stat.latest.title)}</span>` : `<span class="dp-late">ส่งครบทุกฉบับแล้ว</span>`;
  return li(`${btn}
      <div class="dp-sub">
        <span class="badge badge-neutral">ร่าง ${stat.draft}</span><span class="badge badge-success">ส่งแล้ว ${stat.done}</span>${late}
      </div>
      <div class="dp-bar" style="--done:${pct}" role="img" aria-label="ส่งแล้ว ${stat.done} จาก ${total} ฉบับ"></div>`);
}

function initDocsWidget(dash) {
  const el = dash.querySelector(':scope > [data-dw="docs"]');
  const list = el && el.querySelector('[data-dp-list]');
  if (!list) return;
  const paint = data => { if (list.isConnected) list.innerHTML = DW_DOCS.map(def => dwDocRowHtml(def, data[def.id])).join(''); };
  const uid = AppState.user?.uid;
  const cached = AppState.docProgress;
  if (cached && cached.uid === uid) paint(cached.data); // แสดงของเดิมทันที แล้วอ่านใหม่ทับ (เพิ่งกลับจากแก้เอกสารจะได้ตัวเลขล่าสุด)
  const refresh = () => dwLoadDocProgress().then(data => {
    AppState.docProgress = { uid, data };
    paint(data);
  }).catch(err => {
    console.warn('โหลดความคืบหน้าเอกสารไม่สำเร็จ:', err);
    paint(Object.fromEntries(DW_DOCS.map(d => [d.id, null])));
  });
  refresh();
  list.addEventListener('click', ev => {
    if (ev.target.closest('[data-dp-retry]')) {
      list.innerHTML = DW_DOCS.map(def => dwDocRowHtml(def, undefined)).join('');
      refresh();
      return;
    }
    const btn = ev.target.closest('[data-dp-go]');
    const def = btn && DW_DOCS.find(d => d.id === btn.dataset.dpGo);
    if (!def) return;
    // หน้าเอกสาร (doc-shell.js) อ่านค่านี้ครั้งเดียว: เปิดแท็บ def.tab แล้วเปิดเอกสาร id ให้เลย (ไม่มี id = แค่เปิดแท็บ)
    AppState.docOpenOnce = { sys: def.sys, tab: def.tab, id: btn.dataset.dpOpen || null, at: Date.now() };
    navigate(def.route);
  });
}

// --------------------------------------------------------------------------
// initWidgetSystem — เรียกจาก renderDashboard หลัง innerHTML เซ็ตแล้ว
// --------------------------------------------------------------------------
function initWidgetSystem() {
  const dash = document.querySelector('#view .dash');
  if (!dash) return;
  layoutDash(dash);
  dwBindLongPress(dash);

  dash.addEventListener('click', ev => {
    if (ev.target.closest('#dash-widget-btn')) { enterDashEdit(dash); return; }
    if (!dash.classList.contains('is-editing')) return;
    const bar = ev.target.closest('[data-dw-bar]');
    if (bar) { dwBarAction(dash, bar.dataset.dwBar); return; }
    const btn = ev.target.closest('[data-dw-act]');
    const el = btn && btn.closest('[data-dw]');
    if (!el) return;
    const act = btn.dataset.dwAct;
    if (act === 'size') dwToggleSize(dash, el, btn);
    else if (act === 'hide') dwHide(dash, el);
  });

  // ลากได้ทั้งตัวการ์ด: ที่จับ = ลากทันที · ตัวการ์ด = เมาส์ลากทันที / นิ้วแตะค้าง DW_LIFT_MS แล้วลาก (ปัดสั้นๆ ยังเลื่อนหน้าได้)
  let lift = 0, lx = 0, ly = 0;
  const cancelLift = () => { clearTimeout(lift); lift = 0; };
  dash.addEventListener('pointerdown', ev => {
    cancelLift();
    if (!dash.classList.contains('is-editing') || (ev.pointerType === 'mouse' && ev.button !== 0) || ev.isPrimary === false) return;
    if (ev.target.closest('.dw-btn, .dw-bar')) return;
    const el = ev.target.closest('[data-dw]');
    if (!el || el.parentElement !== dash || !dwDef(el.dataset.dw)?.movable) return;
    if (ev.target.closest('[data-dw-grip]')) { dwStartDrag(dash, el, ev); return; }
    if (!ev.target.closest('[data-dw-shield]')) return;
    if (ev.pointerType === 'mouse') { dwStartDrag(dash, el, ev); return; }
    lx = ev.clientX; ly = ev.clientY;
    lift = setTimeout(() => { lift = 0; dwStartDrag(dash, el, { clientX: lx, clientY: ly }); }, DW_LIFT_MS);
  });
  dash.addEventListener('pointermove', ev => {
    if (!lift) return;
    if (Math.hypot(ev.clientX - lx, ev.clientY - ly) > DW_LONGPRESS_SLOP) cancelLift();
  });
  dash.addEventListener('pointerup', cancelLift);
  dash.addEventListener('pointercancel', cancelLift);
  dash.addEventListener('contextmenu', ev => { if (dash.classList.contains('is-editing') && ev.target.closest('[data-dw-shield]')) ev.preventDefault(); });

  // คีย์บอร์ด: โฟกัสที่จับแล้วกด ↑ ↓ เพื่อย้าย
  dash.addEventListener('keydown', ev => {
    if (!dash.classList.contains('is-editing') || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) return;
    const grip = ev.target.closest('[data-dw-grip]');
    const el = grip && grip.closest('[data-dw]');
    if (!el) return;
    ev.preventDefault();
    dwMove(dash, el, ev.key === 'ArrowUp' ? -1 : 1);
    grip.focus({ preventScroll: true });
  });

  // ย่อ/ขยายหน้าต่างข้ามจุด 640 / 1360px → จัดคู่ใหม่ (ไม่ทิ้งช่องว่างครึ่งแถว) · ผูกครั้งเดียวทั้งแอป
  if (!window.__dwResize) {
    window.__dwResize = true;
    window.addEventListener('resize', () => { const d = document.querySelector('#view .dash'); if (d) layoutDash(d); });
  }

  // Esc = ออกจากโหมดแก้ไข (ผูกครั้งเดียวทั้งแอป) · ถ้ามีป๊อปอัปเปิดอยู่ Esc ปิดป๊อปอัปก่อน ไม่ออกโหมด
  if (!window.__dwEsc) {
    window.__dwEsc = true;
    document.addEventListener('keydown', ev => {
      const d = ev.key === 'Escape' && !document.getElementById('modal-backdrop') && document.querySelector('#view .dash.is-editing');
      if (d) exitDashEdit(d);
    });
  }

  initWeatherWidget(dash);
  initPickWidget(dash);
  initTimerWidget(dash);
  initGradesWidget(dash);
  initDocsWidget(dash);

  // กลับเข้าโหมดแก้ไขหลังวาดใหม่ (เช่น หลังกดแสดง widget ที่ซ่อนไว้)
  const back = AppState.dashEditRestore;
  if (back) {
    AppState.dashEditRestore = null;
    enterDashEdit(dash);
    window.scrollTo(0, back.y);
  }
}

// --------------------------------------------------------------------------
// หน้าตั้งค่า > แท็บ Widget — "เลือกว่าจะแสดงอะไร" อย่างเดียว (สวิตช์ต่อ widget แยกตามหมวด)
// การจัดลำดับ/ลากย้ายทำที่หน้าแรกจุดเดียว (โหมดแก้ไขหน้าจอหลัก) — ที่นี่ไม่มีปุ่มเลื่อนลำดับ เพื่อไม่ให้มี 2 ที่ทำงานเดียวกัน
// สวิตช์ = บันทึกทันที (หน้าแรกอ่านค่าจาก localStorage ตอนวาด) · ปุ่ม "จัดเรียงบนหน้าแรก" พาไปโหมดแก้ไขทันที
// สไตล์อยู่ที่ css/style.css (ส่วน "ตั้งค่า > Widget") — ห้ามเขียน CSS ในไฟล์นี้
// --------------------------------------------------------------------------
function settingsWidgetHtml() {
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (x => String(x));
  const list = getOrderedWidgets().filter(w => w.movable);
  const row = w => `
        <li><label class="wg-row${w.visible ? ' is-on' : ''}" for="wg-${w.id}" data-wg-row="${w.id}">
          <span class="wg-ico" aria-hidden="true">${w.icon}</span>
          <span class="wg-text"><b>${esc(w.label)}</b><small>${esc(w.desc || '')}</small></span>
          <span class="switch"><input type="checkbox" id="wg-${w.id}" data-wg="${w.id}" role="switch" aria-label="แสดง ${esc(w.label)} บนหน้าแรก"${w.visible ? ' checked' : ''}><span class="switch-slider"></span></span>
        </label></li>`;
  const groups = DW_CATEGORIES.map(c => {
    const items = list.filter(w => w.cat === c.id);
    if (!items.length) return '';
    return `
      <div class="wg-group" data-wg-cat="${c.id}">
        <div class="wg-group-head">
          <h3 class="skin-group-title">${esc(c.label)}</h3>
          <span class="wg-count u-note-sm" data-wg-count="${c.id}"></span>
        </div>
        <ul class="wg-list">${items.map(row).join('')}</ul>
      </div>`;
  }).join('');
  return `
    <div class="settings-grid">
      <div class="card card-pad set-widget">
        <h2 class="card-title">Widget หน้าแรก</h2>
        <div class="u-note">เปิดสวิตช์ของ widget ที่ต้องการให้แสดงบนหน้าแรก ปิดเมื่อไม่อยากเห็น · อยากเปลี่ยนตำแหน่ง ให้จัดเรียงบนหน้าแรกโดยตรง · แบนเนอร์ทักทายแสดงบนสุดเสมอ</div>${groups}
        <div class="settings-actions">
          <button type="button" class="btn btn-primary btn-sm" data-wg-go>จัดเรียงบนหน้าแรก</button>
          <button type="button" class="btn btn-ghost btn-sm" data-wg-reset>รีเซ็ตเป็นค่าเริ่มต้น</button>
        </div>
      </div>
    </div>`;
}

function bindSettingsWidget(root) {
  const toast = (m, t) => { if (typeof showToast === 'function') showToast(m, t); };
  // ตัวนับ "แสดง N จาก M" ต่อหมวด — อัปเดตในที่เดิม (ไม่วาดใหม่ เพื่อไม่ให้โฟกัสคีย์บอร์ดหลุด)
  const sync = () => {
    DW_CATEGORIES.forEach(c => {
      const boxes = [...root.querySelectorAll(`[data-wg-cat="${c.id}"] input[data-wg]`)];
      const el = root.querySelector(`[data-wg-count="${c.id}"]`);
      if (el) el.textContent = `แสดง ${boxes.filter(b => b.checked).length} จาก ${boxes.length}`;
    });
  };
  root.querySelectorAll('input[data-wg]').forEach(box => box.addEventListener('change', () => {
    const id = box.dataset.wg, def = dwDef(id);
    if (!setWidgetVisible(id, box.checked)) { box.checked = !box.checked; return; }
    box.closest('.wg-row')?.classList.toggle('is-on', box.checked);
    sync();
    toast(box.checked ? `เพิ่ม “${def.label}” ไปที่หน้าแรกแล้ว` : `ซ่อน “${def.label}” จากหน้าแรกแล้ว`, box.checked ? 'success' : undefined);
  }));
  root.querySelector('[data-wg-reset]')?.addEventListener('click', () => {
    resetWidgetPrefs();
    root.innerHTML = settingsWidgetHtml();
    bindSettingsWidget(root);
    root.querySelector('[data-wg-reset]')?.focus({ preventScroll: true });
    toast('รีเซ็ต Widget เป็นค่าเริ่มต้นแล้ว', 'success');
  });
  // ไปหน้าแรกแล้วเข้าโหมดจัดเรียงทันที (initWidgetSystem อ่าน dashEditRestore)
  root.querySelector('[data-wg-go]')?.addEventListener('click', () => {
    AppState.dashEditRestore = { y: 0 };
    navigate('dashboard');
  });
  sync();
}
