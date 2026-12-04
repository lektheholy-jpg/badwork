// ==========================================================================
// Dashboard Widget System — ให้ผู้ใช้เลือก/เรียงลำดับ widget บนหน้าแรกเองได้
// กด "แก้ไขหน้าจอหลัก" = เข้าโหมดแก้ไขบนหน้าแรกจริง: ลากที่จับของแต่ละการ์ดเพื่อสลับตำแหน่ง · ปุ่ม ↑ ↓ · ปุ่มตา = ซ่อน/แสดง
// เก็บค่าลง localStorage (key: 'dashWidgets:<uid>') ต่อบัญชี
// สไตล์ทั้งหมดอยู่ที่ css/style.css (ส่วน "แก้ไขหน้าแรก") — ห้ามเขียน CSS ในไฟล์นี้
// ==========================================================================

// หมวดหมู่ widget (ใช้จัดกลุ่มในหน้า ตั้งค่า > Widget) — เรียงตามลำดับที่แสดง
const DW_CATEGORIES = [
  { id: 'teach', label: 'การสอนและงานประจำวัน', hint: 'ตารางสอนกับโน้ตที่ใช้ดูทุกวัน' },
  { id: 'score', label: 'คะแนนและความคืบหน้า',  hint: 'ภาพรวมการบันทึกคะแนนของแต่ละห้อง/วิชา' },
];

// รายการ widget ทั้งหมด: id · label · icon · desc (คำอธิบายสั้นในหน้าตั้งค่า) · cat (หมวด) · visible (default) · movable
// เพิ่ม widget ใหม่ = เพิ่มแถวตรงนี้ + case ใน buildDashWithWidgets (หน้าตั้งค่าจะแสดงให้เองตามหมวด)
const DASH_WIDGETS = [
  { id: 'hero',         label: 'แบนเนอร์ทักทาย',           icon: '🏠', defaultOn: true,  movable: false, desc: 'ทักทายและแสดงห้องของวัน' }, // hero อยู่ด้านบนเสมอ · ไม่อยู่ในรายการเลือก
  { id: 'timetable',   label: 'ตารางสอน',                  icon: '📅', defaultOn: true,  movable: true, cat: 'teach', desc: 'คาบสอนของแต่ละวัน เลือกดูรายวันได้' },
  { id: 'notes',       label: 'โน้ตและงาน',                icon: '📝', defaultOn: true,  movable: true, cat: 'teach', desc: 'โพสต์อิตจดงานที่ต้องทำ แยกทำแล้ว/ยังไม่ทำ' },
  { id: 'rooms',       label: 'ความคืบหน้ารายห้อง',        icon: '🔵', defaultOn: true,  movable: true, cat: 'score', desc: 'วงกลมแสดง % การบันทึกคะแนนของแต่ละห้อง' },
  { id: 'compare',     label: 'เปรียบเทียบคะแนนรายห้อง',   icon: '📊', defaultOn: true,  movable: true, cat: 'score', desc: 'กราฟเทียบคะแนนระหว่างห้องในวิชาเดียวกัน' },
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
  return order.map(id => {
    const def = DASH_WIDGETS.find(w => w.id === id);
    return def ? { ...def, visible: !hidden.has(id) } : null;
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
const DW_HALF = new Set(['timetable', 'notes']);

const DW_ICON = {
  grip: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="m6 15 6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="m6 9 6 6 6-6"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="18" height="18"><path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 4.4-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
};

// ใส่ data-dw="<id>" ที่แท็กแรกของ widget (ไม่ห่อ div เพิ่ม — CSS กริดหน้าแรกอิง .dash > .tt-widget ฯลฯ โดยตรง)
function dwTag(html, id) {
  return html ? html.replace(/^(\s*)<(\w+)/, `$1<$2 data-dw="${id}"`) : html;
}

// ที่ว่างแทน widget ที่ซ่อนอยู่ — ซ่อนไว้ตามปกติ เห็นเฉพาะตอนแก้ไข (จะได้กดแสดงกลับได้)
function dwOffHtml(w) {
  return `<section class="dw-off" data-dw="${w.id}" aria-label="${w.label} (ซ่อนอยู่)"></section>`;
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
        html = buildHeroHtml(sectionCards, tt);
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

      case 'rooms':
        html = buildRoomsHtml(sectionCards);
        break;

      case 'compare':
        html = renderRoomCompare(courses);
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

  // ปุ่ม "แก้ไขหน้าจอหลัก" ล่างสุดของ content เสมอ
  parts.push(`
    <div class="dash-edit-row">
      <button type="button" class="dash-edit-btn" id="dash-widget-btn" aria-label="แก้ไขหน้าจอหลัก">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="16" height="16">
          <rect x="3" y="3" width="7" height="7" rx="1.5"/>
          <rect x="14" y="3" width="7" height="7" rx="1.5"/>
          <rect x="3" y="14" width="7" height="7" rx="1.5"/>
          <rect x="14" y="14" width="7" height="7" rx="1.5"/>
        </svg>
        แก้ไขหน้าจอหลัก
      </button>
    </div>`);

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
    <button type="button" class="dw-btn" data-dw-act="${off ? 'show' : 'hide'}" aria-label="${off ? 'แสดง' : 'ซ่อน'} ${def.label}">${off ? DW_ICON.eyeOff : DW_ICON.eye}</button>` : '';
  el.insertAdjacentHTML('afterbegin', `<div class="dw-shield" data-dw-shield></div><div class="dw-chip">${grip}<span class="dw-chip-gap"></span>${btns}</div>`);
}

function enterDashEdit(dash) {
  if (dash.classList.contains('is-editing')) return;
  dash.classList.add('is-editing');
  dwItems(dash).forEach(dwAddChip);
  dash.insertAdjacentHTML('beforeend', `
    <div class="dw-bar" role="region" aria-label="โหมดแก้ไขหน้าจอหลัก">
      <span class="dw-bar-hint">ลากที่จับ เพื่อสลับตำแหน่งการ์ด · ปุ่มตา = ซ่อน/แสดง</span>
      <button type="button" class="btn btn-ghost btn-sm" data-dw-bar="reset">รีเซ็ตเป็นค่าเริ่มต้น</button>
      <button type="button" class="btn btn-primary btn-sm" data-dw-bar="done">เสร็จสิ้น</button>
    </div>`);
  layoutDash(dash);
  dash.querySelector('.dw-bar [data-dw-bar="done"]')?.focus({ preventScroll: true });
}

function exitDashEdit(dash) {
  dash.classList.remove('is-editing', 'is-dragging-any');
  dash.querySelectorAll('.dw-chip, .dw-shield, .dw-bar').forEach(n => n.remove());
  dash.querySelectorAll('.is-dragging').forEach(n => n.classList.remove('is-dragging'));
  layoutDash(dash);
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

// --------------------------------------------------------------------------
// initWidgetSystem — เรียกจาก renderDashboard หลัง innerHTML เซ็ตแล้ว
// --------------------------------------------------------------------------
function initWidgetSystem() {
  const dash = document.querySelector('#view .dash');
  if (!dash) return;
  layoutDash(dash);

  dash.addEventListener('click', ev => {
    if (ev.target.closest('#dash-widget-btn')) { enterDashEdit(dash); return; }
    if (!dash.classList.contains('is-editing')) return;
    const bar = ev.target.closest('[data-dw-bar]');
    if (bar) {
      if (bar.dataset.dwBar === 'done') exitDashEdit(dash);
      else { try { localStorage.removeItem(getWidgetStorageKey()); } catch { /* ไม่ crash */ } rerenderDashboard(); }
      return;
    }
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

  // Esc = ออกจากโหมดแก้ไข (ผูกครั้งเดียวทั้งแอป)
  if (!window.__dwEsc) {
    window.__dwEsc = true;
    document.addEventListener('keydown', ev => {
      const d = ev.key === 'Escape' && document.querySelector('#view .dash.is-editing');
      if (d) exitDashEdit(d);
    });
  }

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
// สวิตช์ = บันทึกทันที (หน้าแรกอ่านค่าจาก localStorage ตอนวาด) · ลำดับ/ตำแหน่งจัดต่อได้ที่ปุ่ม "จัดเรียงบนหน้าแรก"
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
        <div class="u-note">เปิดสวิตช์ของ widget ที่ต้องการให้แสดงบนหน้าแรก ปิดเมื่อไม่อยากเห็น (แบนเนอร์ทักทายแสดงบนสุดเสมอ)</div>${groups}
        <div class="settings-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-wg-go>จัดเรียงตำแหน่งบนหน้าแรก</button>
          <button type="button" class="btn btn-ghost btn-sm" data-wg-reset>รีเซ็ตเป็นค่าเริ่มต้น</button>
        </div>
      </div>
    </div>`;
}

function bindSettingsWidget(root) {
  const toast = (m, t) => { if (typeof showToast === 'function') showToast(m, t); };
  const count = () => {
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
    count();
    toast(box.checked ? `เพิ่ม “${def.label}” ไปที่หน้าแรกแล้ว` : `ซ่อน “${def.label}” จากหน้าแรกแล้ว`, box.checked ? 'success' : undefined);
  }));
  root.querySelector('[data-wg-reset]')?.addEventListener('click', () => {
    resetWidgetPrefs();
    root.innerHTML = settingsWidgetHtml();
    bindSettingsWidget(root);
    toast('รีเซ็ต Widget เป็นค่าเริ่มต้นแล้ว', 'success');
  });
  // ไปหน้าแรกแล้วเข้าโหมดจัดเรียงทันที (initWidgetSystem อ่าน dashEditRestore)
  root.querySelector('[data-wg-go]')?.addEventListener('click', () => {
    AppState.dashEditRestore = { y: 0 };
    navigate('dashboard');
  });
  count();
}
