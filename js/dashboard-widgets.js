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
    };
  } catch { return null; }
}

function saveWidgetPrefs(prefs) {
  try {
    localStorage.setItem(getWidgetStorageKey(), JSON.stringify({
      order: prefs.order,
      hidden: [...prefs.hidden],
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

// เลื่อน widget ขึ้น/ลง 1 ช่อง "ภายในหมวดเดียวกัน" จากหน้าตั้งค่า — สลับที่กับตัวที่อยู่ติดกันในหมวด (ตัวอื่นไม่ขยับ)
// ลำดับนี้คือลำดับเดียวกับที่ลากในโหมดแก้ไขหน้าแรก (เก็บที่ order ชุดเดียวกัน)
function moveWidgetInCategory(id, dir) {
  const def = dwDef(id);
  if (!def || !def.movable) return false;
  const ordered = getOrderedWidgets();
  const order = ordered.map(w => w.id);
  const same = order.filter(x => dwDef(x)?.cat === def.cat);
  const k = same.indexOf(id) + dir;
  if (k < 0 || k >= same.length) return false;
  const a = order.indexOf(id), b = order.indexOf(same[k]);
  [order[a], order[b]] = [order[b], order[a]];
  saveWidgetPrefs({ order, hidden: new Set(ordered.filter(w => !w.visible).map(w => w.id)) });
  return true;
}

// เปิด/ปิด widget ทั้งหมวดพร้อมกัน — คงลำดับเดิมไว้
function setCategoryVisible(catId, on) {
  const ordered = getOrderedWidgets();
  const targets = ordered.filter(w => w.movable && w.cat === catId);
  if (!targets.length) return false;
  const hidden = new Set(ordered.filter(w => !w.visible).map(w => w.id));
  targets.forEach(w => { if (on) hidden.delete(w.id); else hidden.add(w.id); });
  saveWidgetPrefs({ order: ordered.map(w => w.id), hidden });
  return true;
}

function resetWidgetPrefs() {
  try { localStorage.removeItem(getWidgetStorageKey()); } catch { /* ไม่ crash */ }
}

// --------------------------------------------------------------------------
// การ์ดครึ่งความกว้าง (จอกว้าง ≥1360px วางคู่กัน 2 คอลัมน์) — ที่เหลือเต็มแถว
// --------------------------------------------------------------------------
const DW_HALF = new Set(['timetable', 'notes', 'weather', 'docs']);

// กดค้างที่การ์ดบนจอสัมผัสนานเท่านี้ (ms) = เข้าโหมดแก้ไข · นิ้วขยับเกิน SLOP (px) = กำลังเลื่อนหน้า ไม่ใช่กดค้าง
const DW_LONGPRESS_MS = 480;
const DW_LONGPRESS_SLOP = 8;

const DW_ICON = {
  grip: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="m6 15 6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="m6 9 6 6 6-6"/></svg>',
  minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
};

// ใส่ data-dw="<id>" ที่แท็กแรกของ widget (ไม่ห่อ div เพิ่ม — CSS กริดหน้าแรกอิง .dash > .tt-widget ฯลฯ โดยตรง)
function dwTag(html, id) {
  return html ? html.replace(/^(\s*)<(\w+)/, `$1<$2 data-dw="${id}"`) : html;
}

// ที่ว่างแทน widget ที่ซ่อนอยู่ — ซ่อนไว้ตามปกติ เห็นเฉพาะตอนแก้ไข (จะได้กดแสดงกลับได้)
function dwOffHtml(w) {
  return `<section class="dw-off" data-dw="${w.id}" aria-label="${w.label} (ซ่อนอยู่)"></section>`;
}

// ปุ่ม "แก้ไขหน้าจอหลัก" — อยู่ในแถบหัวของแบนเนอร์ (ข้างคำทักทาย) เห็นทันทีโดยไม่ต้องเลื่อน
// (แบนเนอร์สูง 400–600px ถ้าวางไว้ใต้แบนเนอร์ จอมือถือต้องเลื่อนลงไปหา) · จอแคบแสดงเป็นไอคอนอย่างเดียว (ซ่อนข้อความด้วย css)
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
        html = buildHeroHtml(sectionCards, tt).replace('</header>', () => dwEditBtnHtml() + '</header>');  // ปุ่มแก้ไขอยู่ท้ายแถบหัวแบนเนอร์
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

  return parts.join('\n');
}

// --------------------------------------------------------------------------
// จัดคู่การ์ดครึ่งความกว้าง: การ์ดครึ่งที่ไม่มีคู่ (ถูกขั้นด้วยการ์ดเต็มแถว/อยู่ท้าย) → .dw-solo = ขยายเต็มแถว
// ไม่มีช่องว่างครึ่งแถวค้างเมื่อผู้ใช้สลับลำดับ · ที่ซ่อนอยู่ไม่นับ (ยกเว้นตอนแก้ไขที่ช่องว่างแทนถูกแสดงเต็มแถว)
// --------------------------------------------------------------------------
function dwItems(dash) { return [...dash.querySelectorAll(':scope > [data-dw]')]; }

function layoutDash(dash) {
  const editing = dash.classList.contains('is-editing');
  let run = [];
  const flush = () => { if (run.length % 2 === 1) run[run.length - 1].classList.add('dw-solo'); run = []; };
  dwItems(dash).forEach(el => {
    el.classList.remove('dw-solo');
    const off = el.classList.contains('dw-off');
    if (off && !editing) return;
    if (DW_HALF.has(el.dataset.dw) && !off) run.push(el); else flush();
  });
  flush();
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

// สลับตำแหน่งขึ้น/ลง 1 ช่อง — ห้ามแทรกเหนือแบนเนอร์ (ล็อกอยู่บนสุด)
function dwMove(dash, el, dir) {
  const items = dwItems(dash);
  const j = items.indexOf(el) + dir;
  if (j < 0 || j >= items.length || !dwDef(items[j].dataset.dw)?.movable) return false;
  dash.insertBefore(el, dir < 0 ? items[j] : items[j].nextElementSibling);
  layoutDash(dash);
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
  dwAddChip(off);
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

// แสดงกลับ: ต้องวาดเนื้อหาจริงใหม่ → วาดหน้าแรกใหม่แล้วกลับเข้าโหมดแก้ไขที่ตำแหน่งเลื่อนเดิม
function dwShow(dash, el) {
  const hidden = new Set(getOrderedWidgets().filter(w => !w.visible).map(w => w.id));
  hidden.delete(el.dataset.dw);
  dwPersist(dash, hidden);
  AppState.dashEditRestore = { y: window.scrollY };
  rerenderDashboard();
}

// --------------------------------------------------------------------------
// โหมดแก้ไข
// --------------------------------------------------------------------------
function dwAddChip(el) {
  const def = dwDef(el.dataset.dw);
  if (!def) return;
  const off = el.classList.contains('dw-off');
  const label = `<span class="dw-grip-ico" aria-hidden="true">${def.icon}</span><span class="dw-grip-name">${def.label}${off ? ' · ซ่อนอยู่' : ''}</span>`;
  const grip = def.movable
    ? `<button type="button" class="dw-grip" data-dw-grip aria-label="ลากเพื่อย้าย ${def.label} (หรือกดลูกศรขึ้น/ลง)">${DW_ICON.grip}${label}</button>`
    : `<span class="dw-grip is-fixed">${label}<span class="dw-grip-note">อยู่บนสุดเสมอ</span></span>`;
  const btns = def.movable ? `
    <button type="button" class="dw-btn" data-dw-act="up" aria-label="เลื่อน ${def.label} ขึ้น">${DW_ICON.up}</button>
    <button type="button" class="dw-btn" data-dw-act="down" aria-label="เลื่อน ${def.label} ลง">${DW_ICON.down}</button>
    <button type="button" class="dw-btn" data-dw-act="${off ? 'show' : 'hide'}" aria-label="${off ? 'เพิ่ม ' + def.label + ' กลับมา' : 'นำ ' + def.label + ' ออกจากหน้าแรก'}">${off ? DW_ICON.plus : DW_ICON.minus}</button>` : '';
  el.insertAdjacentHTML('afterbegin', `<div class="dw-shield" data-dw-shield></div><div class="dw-chip">${grip}<span class="dw-chip-gap"></span>${btns}</div>`);
}

function enterDashEdit(dash) {
  if (dash.classList.contains('is-editing')) return;
  dash.classList.add('is-editing');
  dwItems(dash).forEach(dwAddChip);
  dash.insertAdjacentHTML('beforeend', `
    <div class="dw-bar" role="region" aria-label="โหมดแก้ไขหน้าจอหลัก">
      <span class="dw-bar-hint">ลากที่จับหรือกด ↑ ↓ เพื่อย้าย · ปุ่ม − = นำออก</span>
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

// แผง "เพิ่ม widget" — ใช้ openModal เดิมของแอป (ปุ่มย้อนกลับ/กดพื้นหลังปิดได้เอง) · มือถือ = ลอยจากด้านล่าง (css)
function dwOpenAddSheet(dash) {
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (x => String(x));
  const off = getOrderedWidgets().filter(w => w.movable && !w.visible);
  const row = w => `
      <li class="dwa-row" data-dwa-row="${w.id}">
        <span class="wg-ico" aria-hidden="true">${w.icon}</span>
        <span class="wg-text"><b>${esc(w.label)}</b><small>${esc(w.desc || '')}</small></span>
        <span class="dwa-acts">
          <button type="button" class="btn btn-ghost btn-sm" data-dwa="top" data-id="${w.id}">วางบนสุด</button>
          <button type="button" class="btn btn-primary btn-sm" data-dwa="end" data-id="${w.id}">วางท้ายสุด</button>
        </span>
      </li>`;
  openModal(`
    <div class="dw-add">
      <h2>เพิ่ม widget</h2>
      <div class="modal-sub">${off.length ? 'เลือก widget ที่นำออกไว้ แล้วเลือกว่าจะวางตรงไหน (ย้ายต่อได้ภายหลัง)' : 'แสดง widget ครบทุกตัวบนหน้าแรกแล้ว'}</div>
      ${off.length ? `<ul class="wg-list dwa-list">${off.map(row).join('')}</ul>` : ''}
      <div class="modal-actions"><button type="button" class="btn btn-ghost" data-dwa-close>ปิด</button></div>
    </div>`);
  document.querySelector('.dw-add')?.addEventListener('click', ev => {
    if (ev.target.closest('[data-dwa-close]')) { closeModal(); return; }
    const b = ev.target.closest('[data-dwa]');
    if (!b || !dwAddWidget(b.dataset.id, b.dataset.dwa)) return;
    const top = b.dataset.dwa === 'top';
    closeModal();
    if (typeof showToast === 'function') showToast(`เพิ่ม “${dwDef(b.dataset.id).label}” ไว้${top ? 'บนสุด' : 'ท้ายสุด'}แล้ว`, 'success');
    if (dash.isConnected) { AppState.dashEditRestore = { y: top ? 0 : document.documentElement.scrollHeight }; rerenderDashboard(); }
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
      body: 'ลำดับการ์ดและ widget ที่นำออกไว้จะกลับเป็นค่าเริ่มต้นทั้งหมด',
      confirmLabel: 'รีเซ็ต', danger: true,
      onConfirm: () => { resetWidgetPrefs(); AppState.dashEditRestore = { y: window.scrollY }; rerenderDashboard(); },
    });
  }
}

// กดค้างที่การ์ดบนจอสัมผัส (นิ้ว/ปากกา) = เข้าโหมดแก้ไข เหมือนกดค้างไอคอนบนมือถือ · เมาส์ไม่ใช้ (มีปุ่มอยู่แล้ว)
// นิ้วขยับ/ยกนิ้ว/เบราว์เซอร์เริ่มเลื่อนหน้า (pointercancel) ก่อนครบเวลา = ยกเลิก จึงไม่ชนกับการเลื่อนหน้าปกติ
function dwBindLongPress(dash) {
  let timer = 0, sx = 0, sy = 0, fired = false;
  const cancel = () => { clearTimeout(timer); timer = 0; };
  dash.addEventListener('pointerdown', ev => {
    cancel();
    fired = false;  // แตะใหม่ = ท่าก่อนหน้าจบแล้ว (กันธง "กลืน click" ค้าง หากไม่ได้รับ pointerup)
    if (dash.classList.contains('is-editing') || ev.pointerType === 'mouse' || ev.isPrimary === false) return;  // นิ้วที่ 2 (ซูม/หลายนิ้ว) ไม่นับ
    if (!ev.target.closest('[data-dw]') || ev.target.closest('input, textarea, select, [contenteditable="true"], #dash-widget-btn')) return;
    sx = ev.clientX; sy = ev.clientY;
    timer = setTimeout(() => {
      timer = 0; fired = true;
      try { navigator.vibrate && navigator.vibrate(12); } catch { /* ไม่รองรับ ก็ข้าม */ }
      enterDashEdit(dash);
    }, DW_LONGPRESS_MS);
  });
  dash.addEventListener('pointermove', ev => {
    if (timer && Math.hypot(ev.clientX - sx, ev.clientY - sy) > DW_LONGPRESS_SLOP) cancel();
  });
  dash.addEventListener('pointerup', () => { cancel(); if (fired) setTimeout(() => { fired = false; }, 60); });
  dash.addEventListener('pointercancel', () => { cancel(); fired = false; });
  // เมนู/กรอบเลือกข้อความที่เบราว์เซอร์เปิดตอนกดค้าง — กันไว้ระหว่างรอและหลังเข้าโหมดแล้ว
  dash.addEventListener('contextmenu', ev => { if (timer || fired) ev.preventDefault(); });
  // ยกนิ้วหลังกดค้าง จะเกิด click ที่การ์ด/ปุ่มใต้นิ้ว — กลืนไว้ ไม่ให้พาไปหน้าอื่น
  dash.addEventListener('click', ev => { if (fired) { fired = false; ev.preventDefault(); ev.stopPropagation(); } }, true);
}

// ลากด้วย pointer (เมาส์/นิ้ว/ปากกา) — ย้าย DOM จริงระหว่างลากให้เห็นผลทันที · เลื่อนหน้าอัตโนมัติเมื่อใกล้ขอบจอ
function dwStartDrag(dash, el, ev) {
  ev.preventDefault();
  let x = ev.clientX, y = ev.clientY, raf = 0;
  el.classList.add('is-dragging');
  dash.classList.add('is-dragging-any');

  const place = () => {
    let target = null;
    for (const n of document.elementsFromPoint(x, y)) {
      const t = n.closest && n.closest('[data-dw]');
      if (t && t.parentElement === dash && t !== el) { target = t; break; }
    }
    if (!target) return;
    const r = target.getBoundingClientRect();
    const tid = target.dataset.dw;
    const side = window.matchMedia('(min-width: 1360px)').matches && DW_HALF.has(tid) && !target.classList.contains('dw-solo');
    let before = side ? x < r.left + r.width / 2 : y < r.top + r.height / 2;
    if (!dwDef(tid)?.movable) before = false; // แบนเนอร์: วางได้เฉพาะ "ต่อท้าย"
    if (before ? el.nextElementSibling === target : el.previousElementSibling === target) return;
    dash.insertBefore(el, before ? target : target.nextElementSibling);
    layoutDash(dash);
  };
  const tick = () => {
    if (y < 90) window.scrollBy(0, -16); else if (y > window.innerHeight - 90) window.scrollBy(0, 16);
    place();
    raf = requestAnimationFrame(tick);
  };
  const move = e => { x = e.clientX; y = e.clientY; };
  const end = () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    el.classList.remove('is-dragging');
    dash.classList.remove('is-dragging-any');
    layoutDash(dash);
    dwPersist(dash);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  raf = requestAnimationFrame(tick);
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
    if (act === 'up' || act === 'down') { dwMove(dash, el, act === 'up' ? -1 : 1); btn.focus({ preventScroll: true }); }
    else if (act === 'hide') dwHide(dash, el);
    else if (act === 'show') dwShow(dash, el);
  });

  dash.addEventListener('pointerdown', ev => {
    if (!dash.classList.contains('is-editing') || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    const grip = ev.target.closest('[data-dw-grip]');
    const el = grip && grip.closest('[data-dw]');
    if (el) dwStartDrag(dash, el, ev);
  });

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

  // Esc = ออกจากโหมดแก้ไข (ผูกครั้งเดียวทั้งแอป) · ถ้ามีป๊อปอัปเปิดอยู่ Esc ปิดป๊อปอัปก่อน ไม่ออกโหมด
  if (!window.__dwEsc) {
    window.__dwEsc = true;
    document.addEventListener('keydown', ev => {
      const d = ev.key === 'Escape' && !document.getElementById('modal-backdrop') && document.querySelector('#view .dash.is-editing');
      if (d) exitDashEdit(d);
    });
  }

  initWeatherWidget(dash);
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
// หน้าตั้งค่า > แท็บ Widget — เลือก widget ที่จะแสดงบนหน้าแรก แยกตามหมวด
// สวิตช์ = บันทึกทันที (หน้าแรกอ่านค่าจาก localStorage ตอนวาด) · ปุ่ม ↑ ↓ = เลื่อนลำดับภายในหมวด (ลำดับชุดเดียวกับที่ลากบนหน้าแรก) · ป้าย "ลำดับที่ N" = ตำแหน่งบนหน้าแรก · "เปิด/ปิดทั้งหมด" ต่อหมวด
// สไตล์อยู่ที่ css/style.css (ส่วน "ตั้งค่า > Widget") — ห้ามเขียน CSS ในไฟล์นี้
// --------------------------------------------------------------------------
function settingsWidgetHtml() {
  const esc = typeof escapeHtml === 'function' ? escapeHtml : (x => String(x));
  const list = getOrderedWidgets().filter(w => w.movable);
  const posOf = new Map(list.filter(w => w.visible).map((w, i) => [w.id, i + 1])); // ลำดับบนหน้าแรก (ไม่นับแบนเนอร์ · นับเฉพาะที่แสดงอยู่)
  const row = (w, k, n) => `
        <li><label class="wg-row${w.visible ? ' is-on' : ''}" for="wg-${w.id}" data-wg-row="${w.id}">
          <span class="wg-ico" aria-hidden="true">${w.icon}</span>
          <span class="wg-text"><b>${esc(w.label)}<span class="wg-pos${w.visible ? '' : ' is-off'}" data-wg-pos>${w.visible ? 'ลำดับที่ ' + posOf.get(w.id) : 'ซ่อนอยู่'}</span></b><small>${esc(w.desc || '')}</small></span>
          <span class="wg-move">
            <button type="button" class="wg-mv" data-wg-move="${w.id}" data-dir="-1" aria-label="เลื่อน ${esc(w.label)} ขึ้น"${k === 0 ? ' disabled' : ''}>${DW_ICON.up}</button>
            <button type="button" class="wg-mv" data-wg-move="${w.id}" data-dir="1" aria-label="เลื่อน ${esc(w.label)} ลง"${k === n - 1 ? ' disabled' : ''}>${DW_ICON.down}</button>
          </span>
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
          <span class="wg-bulk">
            <button type="button" class="btn btn-ghost btn-sm" data-wg-all="${c.id}" data-on="1">เปิดทั้งหมด</button>
            <button type="button" class="btn btn-ghost btn-sm" data-wg-all="${c.id}" data-on="0">ปิดทั้งหมด</button>
          </span>
        </div>
        <ul class="wg-list">${items.map((w, k) => row(w, k, items.length)).join('')}</ul>
      </div>`;
  }).join('');
  return `
    <div class="settings-grid">
      <div class="card card-pad set-widget">
        <h2 class="card-title">Widget หน้าแรก</h2>
        <div class="u-note">เปิดสวิตช์ของ widget ที่ต้องการให้แสดงบนหน้าแรก ปิดเมื่อไม่อยากเห็น · ปุ่ม ↑ ↓ เลื่อนลำดับภายในหมวด (ป้าย “ลำดับที่” คือตำแหน่งบนหน้าแรก) · แบนเนอร์ทักทายแสดงบนสุดเสมอ</div>${groups}
        <div class="settings-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-wg-go>จัดเรียงตำแหน่งบนหน้าแรก</button>
          <button type="button" class="btn btn-ghost btn-sm" data-wg-reset>รีเซ็ตเป็นค่าเริ่มต้น</button>
        </div>
      </div>
    </div>`;
}

function bindSettingsWidget(root) {
  const toast = (m, t) => { if (typeof showToast === 'function') showToast(m, t); };
  // ป้าย "ลำดับที่ N" + จำนวนที่แสดง + สถานะปุ่มเปิด/ปิดทั้งหมด — อัปเดตในที่เดิม (ไม่วาดใหม่ เพื่อไม่ให้โฟกัสคีย์บอร์ดหลุด)
  const sync = () => {
    const vis = getOrderedWidgets().filter(w => w.movable && w.visible);
    root.querySelectorAll('[data-wg-row]').forEach(r => {
      const i = vis.findIndex(w => w.id === r.dataset.wgRow);
      const b = r.querySelector('[data-wg-pos]');
      if (!b) return;
      b.textContent = i < 0 ? 'ซ่อนอยู่' : 'ลำดับที่ ' + (i + 1);
      b.classList.toggle('is-off', i < 0);
    });
    DW_CATEGORIES.forEach(c => {
      const boxes = [...root.querySelectorAll(`[data-wg-cat="${c.id}"] input[data-wg]`)];
      const on = boxes.filter(b => b.checked).length;
      const el = root.querySelector(`[data-wg-count="${c.id}"]`);
      if (el) el.textContent = `แสดง ${on} จาก ${boxes.length}`;
      const allOn = root.querySelector(`[data-wg-all="${c.id}"][data-on="1"]`), allOff = root.querySelector(`[data-wg-all="${c.id}"][data-on="0"]`);
      if (allOn) allOn.disabled = on === boxes.length;
      if (allOff) allOff.disabled = on === 0;
    });
  };
  // วาดแผงใหม่ (ใช้หลังเลื่อนลำดับ/รีเซ็ต) แล้วคืนโฟกัสให้ปุ่มแรกที่ใช้ได้ในรายการ selector
  const redraw = (...focusSels) => {
    root.innerHTML = settingsWidgetHtml();
    bindSettingsWidget(root);
    for (const sel of focusSels) {
      const el = root.querySelector(sel);
      if (el && !el.disabled) { el.focus({ preventScroll: true }); break; }
    }
  };
  root.querySelectorAll('input[data-wg]').forEach(box => box.addEventListener('change', () => {
    const id = box.dataset.wg, def = dwDef(id);
    if (!setWidgetVisible(id, box.checked)) { box.checked = !box.checked; return; }
    box.closest('.wg-row')?.classList.toggle('is-on', box.checked);
    sync();
    toast(box.checked ? `เพิ่ม “${def.label}” ไปที่หน้าแรกแล้ว` : `ซ่อน “${def.label}” จากหน้าแรกแล้ว`, box.checked ? 'success' : undefined);
  }));
  // ปุ่ม ↑ ↓ อยู่ในป้าย <label> → ต้อง preventDefault ไม่ให้การกดไปสลับสวิตช์
  root.querySelectorAll('[data-wg-move]').forEach(btn => btn.addEventListener('click', ev => {
    ev.preventDefault();
    const id = btn.dataset.wgMove, dir = Number(btn.dataset.dir);
    if (!moveWidgetInCategory(id, dir)) return;
    redraw(`[data-wg-move="${id}"][data-dir="${dir}"]`, `[data-wg-move="${id}"][data-dir="${-dir}"]`);
  }));
  root.querySelectorAll('[data-wg-all]').forEach(btn => btn.addEventListener('click', () => {
    const cat = btn.dataset.wgAll, on = btn.dataset.on === '1';
    if (!setCategoryVisible(cat, on)) return;
    root.querySelectorAll(`[data-wg-cat="${cat}"] input[data-wg]`).forEach(box => {
      box.checked = on;
      box.closest('.wg-row')?.classList.toggle('is-on', on);
    });
    sync();
    const label = DW_CATEGORIES.find(c => c.id === cat)?.label || '';
    toast(on ? `เปิด widget หมวด “${label}” ทั้งหมดแล้ว` : `ปิด widget หมวด “${label}” ทั้งหมดแล้ว`, on ? 'success' : undefined);
  }));
  root.querySelector('[data-wg-reset]')?.addEventListener('click', () => {
    resetWidgetPrefs();
    redraw();
    toast('รีเซ็ต Widget เป็นค่าเริ่มต้นแล้ว', 'success');
  });
  // ไปหน้าแรกแล้วเข้าโหมดจัดเรียงทันที (initWidgetSystem อ่าน dashEditRestore)
  root.querySelector('[data-wg-go]')?.addEventListener('click', () => {
    AppState.dashEditRestore = { y: 0 };
    navigate('dashboard');
  });
  sync();
}
