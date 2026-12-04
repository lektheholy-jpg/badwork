// ==========================================================================
// Dashboard Widget System — ให้ผู้ใช้เลือก/เรียงลำดับ widget บนหน้าแรกเองได้
// เก็บค่าลง localStorage (key: 'dashWidgets:<uid>') ต่อบัญชี
// ==========================================================================

// รายการ widget ทั้งหมด: id · label · icon · visible (default) · movable
const DASH_WIDGETS = [
  { id: 'hero',         label: 'แบนเนอร์ทักทาย',           icon: '🏠', defaultOn: true,  movable: false }, // hero อยู่ด้านบนเสมอ
  { id: 'timetable',   label: 'ตารางสอน',                  icon: '📅', defaultOn: true,  movable: true },
  { id: 'notes',       label: 'โน้ตและงาน',                icon: '📝', defaultOn: true,  movable: true },
  { id: 'rooms',       label: 'ความคืบหน้ารายห้อง',        icon: '🔵', defaultOn: true,  movable: true },
  { id: 'compare',     label: 'เปรียบเทียบคะแนนรายห้อง',   icon: '📊', defaultOn: true,  movable: true },
  { id: 'charts',      label: 'กราฟสรุปภาพรวม',            icon: '📈', defaultOn: true,  movable: true },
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

// --------------------------------------------------------------------------
// สร้าง HTML ของหน้าแรกตามลำดับและสถานะ widget
// เรียกแทน buildDashBodyHtml เดิมใน renderDashboard
// --------------------------------------------------------------------------
function buildDashWithWidgets(sectionCards, tt, courses, totalStudents, totalProgressSum) {
  const ordered = getOrderedWidgets();
  const parts = [];

  for (const w of ordered) {
    if (!w.visible) continue;

    switch (w.id) {
      case 'hero':
        parts.push(buildHeroHtml(sectionCards, tt));
        break;

      case 'timetable':
        parts.push(`
          <section class="card card-pad tt-widget" id="tt-widget" aria-label="ตารางสอน">
            <div class="ttw-head">
              <div><h2 class="card-title">ตารางสอน</h2></div>
              <button type="button" class="btn btn-ghost btn-sm" data-ttw-go>ดูทั้งสัปดาห์</button>
            </div>
            <div class="ttw-days" id="ttw-days" role="group" aria-label="เลือกวัน"></div>
            <div class="ttw-list" id="ttw-list" aria-live="polite"></div>
          </section>`);
        break;

      case 'notes':
        parts.push(buildNotesHtml());
        break;

      case 'rooms':
        parts.push(buildRoomsHtml(sectionCards));
        break;

      case 'compare':
        parts.push(renderRoomCompare(courses));
        break;

      case 'charts':
        if (courses.length > 0) {
          parts.push(`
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
            </section>`);
        }
        break;
    }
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
// ปุ่ม "จัดหน้าแรก" ที่ลอยอยู่มุมขวาล่างของหน้า dash
// --------------------------------------------------------------------------
function buildWidgetToggleBtnHtml() {
  return `
    <button type="button" class="dash-widget-btn" id="dash-widget-btn" aria-label="จัดหน้าแรก" title="จัดหน้าแรก">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="20" height="20">
        <rect x="3" y="3" width="7" height="7" rx="1.5"/>
        <rect x="14" y="3" width="7" height="7" rx="1.5"/>
        <rect x="3" y="14" width="7" height="7" rx="1.5"/>
        <rect x="14" y="14" width="7" height="7" rx="1.5"/>
      </svg>
      <span>จัดหน้าแรก</span>
    </button>`;
}

// --------------------------------------------------------------------------
// Widget Picker Panel — sheet ที่เลื่อนขึ้นมาจากด้านล่าง
// รองรับ: toggle เปิด/ปิด widget + drag-and-drop เรียงลำดับ
// --------------------------------------------------------------------------
function openWidgetPanel() {
  // ปิด panel เก่าก่อน (ถ้ามี)
  document.getElementById('dash-widget-panel')?.remove();
  document.getElementById('dash-widget-scrim')?.remove();

  const ordered = getOrderedWidgets();
  const movable = ordered.filter(w => w.movable);
  const fixed = ordered.filter(w => !w.movable);

  // scrim
  const scrim = document.createElement('div');
  scrim.id = 'dash-widget-scrim';
  scrim.className = 'dash-widget-scrim';
  scrim.addEventListener('click', closeWidgetPanel);

  // panel
  const panel = document.createElement('div');
  panel.id = 'dash-widget-panel';
  panel.className = 'dash-widget-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'จัดหน้าแรก');
  panel.innerHTML = `
    <div class="dwp-grip"></div>
    <div class="dwp-head">
      <h2 class="dwp-title">จัดหน้าแรก</h2>
      <button type="button" class="dwp-close" aria-label="ปิด">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="18" height="18"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>

    <div class="dwp-section-label">แสดงอยู่เสมอ</div>
    <ul class="dwp-list dwp-list-fixed">
      ${fixed.map(w => `
        <li class="dwp-item dwp-item-fixed" data-widget-id="${w.id}">
          <span class="dwp-drag-handle dwp-drag-disabled" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16"><circle cx="9" cy="7" r="1.3" fill="currentColor"/><circle cx="15" cy="7" r="1.3" fill="currentColor"/><circle cx="9" cy="12" r="1.3" fill="currentColor"/><circle cx="15" cy="12" r="1.3" fill="currentColor"/><circle cx="9" cy="17" r="1.3" fill="currentColor"/><circle cx="15" cy="17" r="1.3" fill="currentColor"/></svg>
          </span>
          <span class="dwp-icon">${w.icon}</span>
          <span class="dwp-label">${w.label}</span>
          <span class="dwp-always-badge">เสมอ</span>
        </li>`).join('')}
    </ul>

    <div class="dwp-section-label">เลือกและเรียงลำดับ</div>
    <ul class="dwp-list dwp-list-sortable" id="dwp-sortable">
      ${movable.map((w, i) => `
        <li class="dwp-item ${w.visible ? '' : 'dwp-item-hidden'}" data-widget-id="${w.id}" draggable="true">
          <span class="dwp-drag-handle" aria-label="ลากเพื่อเรียงลำดับ">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16"><circle cx="9" cy="7" r="1.3" fill="currentColor"/><circle cx="15" cy="7" r="1.3" fill="currentColor"/><circle cx="9" cy="12" r="1.3" fill="currentColor"/><circle cx="15" cy="12" r="1.3" fill="currentColor"/><circle cx="9" cy="17" r="1.3" fill="currentColor"/><circle cx="15" cy="17" r="1.3" fill="currentColor"/></svg>
          </span>
          <span class="dwp-icon">${w.icon}</span>
          <span class="dwp-label">${w.label}</span>
          <label class="dwp-toggle" title="${w.visible ? 'ซ่อน' : 'แสดง'}">
            <input type="checkbox" class="dwp-cb" data-widget-id="${w.id}" ${w.visible ? 'checked' : ''}>
            <span class="dwp-track"><span class="dwp-thumb"></span></span>
          </label>
        </li>`).join('')}
    </ul>

    <div class="dwp-footer">
      <button type="button" class="btn btn-ghost btn-sm" id="dwp-reset">รีเซ็ตเป็นค่าเริ่มต้น</button>
      <button type="button" class="btn btn-primary" id="dwp-apply">ใช้งาน</button>
    </div>`;

  document.body.appendChild(scrim);
  document.body.appendChild(panel);
  requestAnimationFrame(() => {
    scrim.classList.add('is-open');
    panel.classList.add('is-open');
  });

  panel.querySelector('.dwp-close').addEventListener('click', closeWidgetPanel);

  // --- toggle checkbox ---
  panel.querySelectorAll('.dwp-cb').forEach(cb => {
    cb.addEventListener('change', () => {
      cb.closest('.dwp-item').classList.toggle('dwp-item-hidden', !cb.checked);
    });
  });

  // --- drag-and-drop เรียงลำดับ ---
  initDragSort(panel.querySelector('#dwp-sortable'));

  // --- รีเซ็ต ---
  panel.querySelector('#dwp-reset').addEventListener('click', () => {
    try { localStorage.removeItem(getWidgetStorageKey()); } catch {}
    closeWidgetPanel();
    rerenderDashboard();
  });

  // --- ใช้งาน ---
  panel.querySelector('#dwp-apply').addEventListener('click', () => {
    const sortable = panel.querySelector('#dwp-sortable');
    const movableOrder = [...sortable.querySelectorAll('[data-widget-id]')].map(el => el.dataset.widgetId);
    const fixedOrder = fixed.map(w => w.id);
    // hero เสมออยู่ด้านบน ที่เหลือตามลำดับ movable
    const fullOrder = [...fixedOrder, ...movableOrder];

    const hidden = new Set();
    panel.querySelectorAll('.dwp-cb').forEach(cb => {
      if (!cb.checked) hidden.add(cb.dataset.widgetId);
    });

    saveWidgetPrefs({ order: fullOrder, hidden });
    closeWidgetPanel();
    rerenderDashboard();
  });
}

function closeWidgetPanel() {
  const panel = document.getElementById('dash-widget-panel');
  const scrim = document.getElementById('dash-widget-scrim');
  if (!panel) return;
  panel.classList.remove('is-open');
  scrim?.classList.remove('is-open');
  setTimeout(() => { panel.remove(); scrim?.remove(); }, 300);
}

// re-render หน้าแรกโดยไม่ต้องเรียก Firebase ใหม่ (ใช้ข้อมูลที่โหลดไว้แล้ว)
function rerenderDashboard() {
  if (AppState.currentRoute === 'dashboard') renderDashboard();
}

// --------------------------------------------------------------------------
// Drag-and-drop เรียงลำดับภายใน <ul>
// --------------------------------------------------------------------------
function initDragSort(list) {
  if (!list) return;
  let dragging = null, placeholder = null;

  function getPlaceholder() {
    if (!placeholder) {
      placeholder = document.createElement('li');
      placeholder.className = 'dwp-placeholder';
    }
    return placeholder;
  }

  list.addEventListener('dragstart', e => {
    const item = e.target.closest('[draggable="true"]');
    if (!item) return;
    dragging = item;
    item.classList.add('dwp-dragging');
    e.dataTransfer.effectAllowed = 'move';
    // จำเป็นต้องเซ็ตข้อมูล (บาง browser ไม่ยอม drag ถ้าไม่เซ็ต)
    e.dataTransfer.setData('text/plain', item.dataset.widgetId);
  });

  list.addEventListener('dragend', () => {
    dragging?.classList.remove('dwp-dragging');
    getPlaceholder().remove();
    dragging = null;
    placeholder = null;
  });

  list.addEventListener('dragover', e => {
    e.preventDefault();
    if (!dragging) return;
    const over = e.target.closest('[draggable="true"]');
    if (!over || over === dragging) return;
    const ph = getPlaceholder();
    const rect = over.getBoundingClientRect();
    const mid = rect.top + rect.height / 2;
    if (e.clientY < mid) {
      list.insertBefore(ph, over);
    } else {
      list.insertBefore(ph, over.nextSibling);
    }
  });

  list.addEventListener('drop', e => {
    e.preventDefault();
    if (!dragging || !placeholder?.parentNode) return;
    list.insertBefore(dragging, placeholder);
    getPlaceholder().remove();
  });
}

// --------------------------------------------------------------------------
// CSS สำหรับปุ่มและ panel — inject ครั้งเดียว
// --------------------------------------------------------------------------
function injectWidgetStyles() {
  if (document.getElementById('dash-widget-styles')) return;
  const style = document.createElement('style');
  style.id = 'dash-widget-styles';
  style.textContent = `
/* ปุ่มลอย "จัดหน้าแรก" */
.dash-widget-btn {
  display: flex; align-items: center; gap: 7px;
  position: fixed; bottom: calc(env(safe-area-inset-bottom, 0px) + 76px); right: 16px;
  z-index: 200;
  padding: 9px 16px; border-radius: 999px;
  background: var(--surface, #fff); color: var(--ink, #111);
  border: 1.5px solid var(--border, #e0e0e0);
  box-shadow: 0 2px 12px rgba(0,0,0,.12);
  font: 600 .8rem/1 var(--font-ui, system-ui, sans-serif);
  cursor: pointer; transition: box-shadow .15s, transform .1s;
}
.dash-widget-btn:hover { box-shadow: 0 4px 18px rgba(0,0,0,.18); }
.dash-widget-btn:active { transform: scale(.97); }

/* scrim */
.dash-widget-scrim {
  position: fixed; inset: 0; z-index: 400;
  background: rgba(0,0,0,0); backdrop-filter: blur(0);
  transition: background .25s, backdrop-filter .25s;
  pointer-events: none;
}
.dash-widget-scrim.is-open {
  background: rgba(0,0,0,.35); backdrop-filter: blur(2px);
  pointer-events: auto;
}

/* panel sheet */
.dash-widget-panel {
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 410;
  max-height: 85dvh; overflow-y: auto; overscroll-behavior: contain;
  background: var(--page-bg, var(--bg, #fff));
  border-radius: 20px 20px 0 0;
  box-shadow: 0 -4px 32px rgba(0,0,0,.18);
  transform: translateY(100%); transition: transform .3s cubic-bezier(.4,0,.2,1);
  padding: 0 0 calc(env(safe-area-inset-bottom, 0px) + 16px);
}
.dash-widget-panel.is-open { transform: translateY(0); }

.dwp-grip {
  width: 36px; height: 4px; border-radius: 2px;
  background: var(--border, #ccc); margin: 10px auto 6px;
}
.dwp-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 20px 10px;
}
.dwp-title { font: 700 1rem/1.2 var(--font-head, system-ui, sans-serif); margin: 0; }
.dwp-close {
  display: flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; border-radius: 50%;
  background: var(--muted-bg, #f0f0f0); color: var(--ink-sec, #555);
  border: none; cursor: pointer; transition: background .15s;
}
.dwp-close:hover { background: var(--border, #ddd); }

.dwp-section-label {
  font: 600 .72rem/1 var(--font-ui, system-ui, sans-serif);
  letter-spacing: .06em; text-transform: uppercase;
  color: var(--ink-sec, #888); padding: 14px 20px 6px;
}

.dwp-list { list-style: none; margin: 0; padding: 0 12px; }

/* แต่ละรายการ */
.dwp-item {
  display: flex; align-items: center; gap: 10px;
  padding: 11px 10px; border-radius: 10px;
  transition: background .1s;
  cursor: default;
}
.dwp-item:hover { background: var(--muted-bg, rgba(0,0,0,.04)); }
.dwp-item-fixed { opacity: .65; }
.dwp-item-hidden .dwp-label { color: var(--ink-sec, #aaa); }

.dwp-drag-handle {
  color: var(--ink-sec, #bbb); cursor: grab; flex-shrink: 0; line-height: 0;
  touch-action: none;
}
.dwp-drag-handle:active { cursor: grabbing; }
.dwp-drag-disabled { cursor: default; }

.dwp-icon { font-size: 1.1rem; flex-shrink: 0; }
.dwp-label { flex: 1; font: 500 .9rem/1.3 var(--font-ui, system-ui, sans-serif); }
.dwp-always-badge {
  font: 500 .68rem/1 var(--font-ui, system-ui, sans-serif);
  color: var(--ink-sec, #aaa); border: 1px solid currentColor;
  border-radius: 999px; padding: 2px 7px;
}

/* toggle switch */
.dwp-toggle { display: flex; align-items: center; cursor: pointer; }
.dwp-cb { position: absolute; opacity: 0; width: 0; height: 0; }
.dwp-track {
  width: 40px; height: 22px; border-radius: 999px;
  background: var(--border, #ccc); position: relative;
  transition: background .2s;
}
.dwp-cb:checked ~ .dwp-track { background: var(--primary, #D9602F); }
.dwp-thumb {
  position: absolute; top: 2px; left: 2px;
  width: 18px; height: 18px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 4px rgba(0,0,0,.2);
  transition: transform .2s;
}
.dwp-cb:checked ~ .dwp-track .dwp-thumb { transform: translateX(18px); }

/* drag state */
.dwp-dragging { opacity: .4; }
.dwp-placeholder {
  height: 46px; border-radius: 10px;
  border: 2px dashed var(--primary, #D9602F);
  background: color-mix(in srgb, var(--primary, #D9602F) 8%, transparent);
  margin: 2px 0;
}

/* footer */
.dwp-footer {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14px 20px 4px;
  border-top: 1px solid var(--border, #e8e8e8);
  margin-top: 10px;
}

/* ซ่อนปุ่มบน desktop ที่กว้างมาก (ให้มีแค่ในจอเล็ก/tablet) */
@media (min-width: 1200px) {
  .dash-widget-btn { bottom: 24px; }
}
`;
  document.head.appendChild(style);
}

// --------------------------------------------------------------------------
// initWidgetSystem — เรียกจาก renderDashboard หลัง innerHTML เซ็ตแล้ว
// --------------------------------------------------------------------------
function initWidgetSystem() {
  injectWidgetStyles();

  // ลบปุ่มเก่าก่อน (กรณี re-render)
  document.getElementById('dash-widget-btn-wrap')?.remove();

  const wrap = document.createElement('div');
  wrap.id = 'dash-widget-btn-wrap';
  wrap.innerHTML = buildWidgetToggleBtnHtml();
  document.body.appendChild(wrap);

  wrap.querySelector('#dash-widget-btn').addEventListener('click', openWidgetPanel);
}
