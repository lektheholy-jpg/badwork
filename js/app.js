// ==========================================================================
// Router
// ==========================================================================

const navPills = []; // ฟังก์ชันวางแถบเลื่อนของเมนูข้าง/แถบล่าง (สร้างใน initNavPill)

// แถบสีเลื่อนไปหาปุ่มที่ active — ใช้กับเมนูข้าง แถบเมนูล่าง และแท็บ/ห้อง/ตัวเลือกสลับในหน้า
//   opt.activeSel  ตัวเลือกของปุ่ม active (ค่าเริ่มต้น '.active'; ตัวเลือกสลับใช้ '[aria-pressed="true"]')
//   opt.key        ระบุเมื่อหน้านั้นวาด container ใหม่ทุกครั้งที่กด (innerHTML) — เรียก pillSlideNext(key) ก่อนวาด
//                  แถบใหม่จะเริ่มจากตำแหน่งเดิมแล้วเลื่อนไปที่ใหม่ แทนการโผล่ทันที
//   opt.watch      true = เฝ้าดู aria-pressed ที่เปลี่ยนในที่เดิม (ไม่ต้องวาดใหม่) แล้วเลื่อนตาม
//   opt.colorVar   ชื่อตัวแปรสีบนปุ่ม active ที่แถบจะยืมไปใช้เป็น --w (ค่าเริ่มต้น '--w')
//   opt.global     true = ลงทะเบียนให้ setActiveNav สั่งเลื่อน (เมนูข้าง/ล่างเท่านั้น)
const pillGeom = {}, pillPending = {};
function pillSlideNext(key) { pillPending[key] = true; }

function initNavPill(container, itemSel, cls, opt = {}) {
  if (!container) return;
  const { activeSel = '.active', key = null, watch = false, global = false, colorVar = '--w' } = opt;
  const pill = document.createElement('span');
  pill.className = cls; pill.setAttribute('aria-hidden', 'true');
  container.prepend(pill);
  const apply = g => {
    pill.style.width = g.w + 'px';
    pill.style.height = g.h + 'px';
    pill.style.transform = `translate(${g.x}px, ${g.y}px)`;
  };
  const place = (animate) => {
    const t = container.querySelector(itemSel + activeSel);
    if (!t || !t.offsetWidth) { pill.style.opacity = '0'; return; } // ไม่มีปุ่ม active หรือเมนูถูกซ่อนอยู่
    const g = { x: t.offsetLeft, y: t.offsetTop, w: t.offsetWidth, h: t.offsetHeight };
    pill.style.setProperty('--w', getComputedStyle(t).getPropertyValue(colorVar));
    pill.style.opacity = '1';
    if (!pill.dataset.placed) {
      pill.dataset.placed = '1';
      pill.classList.add('no-anim'); // ครั้งแรก: วางทันที ไม่เลื่อนมาจากมุม
      const from = key && pillPending[key] && pillGeom[key];
      if (key) pillPending[key] = false;
      apply(from || g);
      if (from) { void pill.offsetWidth; pill.classList.remove('no-anim'); apply(g); } // หน้าวาดใหม่: เลื่อนจากตำแหน่งเดิม
    } else {
      pill.classList.toggle('no-anim', !animate); // ปรับขนาดจอ: วางทันที
      apply(g);
    }
    if (key) pillGeom[key] = g;
  };
  if (typeof ResizeObserver === 'function') {
    let lw = container.offsetWidth, lh = container.offsetHeight;
    new ResizeObserver(() => {
      if (container.offsetWidth === lw && container.offsetHeight === lh) return; // observer ยิงครั้งแรกตอนเริ่มโดยขนาดไม่เปลี่ยน — ห้ามวางทับจนการเลื่อนที่กำลังเล่นถูกยกเลิก
      lw = container.offsetWidth; lh = container.offsetHeight;
      place(false);
    }).observe(container);
  }
  container.__pillPlace = place; // ให้โค้ดหน้าสั่งเลื่อนทันทีตอนกด (ก่อนข้อมูลใหม่มา)
  if (watch && typeof MutationObserver === 'function') {
    new MutationObserver(() => place(true)).observe(container, { attributes: true, subtree: true, attributeFilter: ['aria-pressed', 'aria-selected'] });
  }
  if (global) navPills.push(place);
  place(false);
}

function setActiveNav(routeId) {
  if (typeof islandSetPage === 'function') islandSetPage(routeId || AppState.currentRoute); // ชื่อหน้าบน Dynamic Island (หน้าในวิชา routeId=null → ใช้ currentRoute)
  document.querySelectorAll('.nav-item[data-route], .user-chip[data-route]').forEach(el => {
    el.classList.toggle('active', el.dataset.route === routeId);
  });
  const MORE = ['structure-page', 'archive-page', 'tools', 'settings', 'profile'];
  document.querySelectorAll('.tab-item').forEach(el => {
    const on = el.dataset.route === routeId || (!!el.dataset.more && MORE.includes(routeId));
    el.classList.toggle('active', on); // ต้องส่ง boolean จริง ไม่งั้น toggle จะสลับค่าแทนการกำหนดค่า
    if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
  });
  navPills.forEach(place => place(true));
}

// iOS: Safari มีอนิเมชันเลื่อนหน้าของระบบตอนปัดย้อนจากขอบอยู่แล้ว → ใส่ class ให้ CSS ลดเหลือจางเข้าตอนย้อนกลับ (ไม่ให้เลื่อนซ้อนกัน)
if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) document.documentElement.classList.add('is-ios');
const VIEW_ENTER_CLASSES = ['view-enter', 'view-enter-fwd', 'view-enter-back'];

// เปลี่ยนหน้า: เล่นเฟดเข้าครั้งเดียวต่อการกดหนึ่งครั้ง (CSS ปิดเองเมื่อผู้ใช้ตั้ง reduced-motion)
function playViewEnter() {
  const v = document.getElementById('view');
  if (!v) return;
  clearLoading(v); // เนื้อหาจริงมาแล้ว — ยกเลิกตัวโหลดที่รออยู่
  v.classList.remove(...VIEW_ENTER_CLASSES, 'view-pending');
  void v.offsetWidth; // รีสตาร์ทแอนิเมชันถ้ากดซ้ำ
  v.classList.add(NavHistory.direction() === 'back' ? 'view-enter-back' : 'view-enter-fwd'); // เดินหน้า = เข้าจากขวา · ย้อนกลับ = เข้าจากซ้าย (บน iOS ย้อนกลับจางเข้าอย่างเดียว — ดู css)
}
// กดเปิดหน้าที่ต้องรอข้อมูลก่อนวาด (เช่น เปิดรายวิชา): หน้าเดิมจางลงทันที แล้ว playViewEnter จะถอดออกเมื่อหน้าใหม่มา
function markViewPending() {
  AppState.enterNext = true; // renderCourseShell เห็นแล้วจะเฟดเข้าตอนหน้าใหม่มาถึง
  showLoading('mascot');        // หน้าเดิมจางทันที ถ้ารอเกิน 180ms มาสคอตจะขึ้นแทน
}
document.getElementById('view')?.addEventListener('animationend', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.remove(...VIEW_ENTER_CLASSES);
});

// หน้าที่ต้องโหลดสคริปต์เพิ่มก่อนวาด (ดู LAZY_MODULES ใน utils.js)
const ROUTE_MODULES = { 'report-page': 'report', tools: 'tools', profile: 'profile', 'pa-page': LAZY_BUNDLES.pa, 'idp-page': LAZY_BUNDLES.idp, 'tra-page': LAZY_BUNDLES.tra, 'car-page': LAZY_BUNDLES.car };

function navigate(route) {
  // รายงาน PA ไม่มีปุ่มเมนูแยกแล้ว — เป็นแท็บในหน้า PA (ใช้ได้กับลิงก์/โค้ดเดิมที่ยังเรียก 'pa-report-page')
  let paTab = null; // state ของหน้า PA อยู่ในระบบเอกสาร 'pa' (js/doc-system.js · lazy) — ตั้งค่าหลังโหลดเสร็จ
  if (route === 'pa-report-page') { paTab = 'report'; route = 'pa-page'; }
  NavHistory.record({ kind: 'route', route }); // ให้ปุ่ม/ท่าย้อนกลับของระบบถอยกลับมาหน้านี้ได้ (js/nav-history.js)
  AppState.enterNext = false; // ยกเลิกเฟดที่ค้างจากการเปิดรายวิชา (เช่น วิชาถูกลบแล้วเด้งกลับ)
  AppState.flushScoreSaves?.(); // กันคะแนนหายถ้าเพิ่งพิมพ์คะแนนแล้วรีบกดออกจากหน้าวิชา
  AppState.currentRoute = route;
  AppState.currentCourseId = null;
  setActiveNav(route);
  closeMobileNav();
  document.getElementById('app')?.classList.remove('more-open');

  const mod = ROUTE_MODULES[route];
  if (!mod) { drawRoute(route); return; }

  // โหลดสคริปต์ของหน้านั้นครั้งแรก — ถ้าผู้ใช้เปลี่ยนหน้าไปก่อนโหลดเสร็จ ไม่ต้องวาดทับ
  const view = document.getElementById('view');
  if (view) showLoading('mascot');
  loadModules(mod).then(() => {
    if (AppState.currentRoute !== route) return;
    if (paTab) docSystem('pa').state.nextTab = paTab;
    drawRoute(route);
  }).catch(err => {
    console.error(err);
    if (AppState.currentRoute !== route) return;
    if (view) view.innerHTML = `<div class="card"><div class="empty-state">${escapeHtml(err.message)}<br><button type="button" class="btn btn-ghost btn-sm" id="retry-route-btn">ลองใหม่</button></div></div>`;
    document.getElementById('retry-route-btn')?.addEventListener('click', () => navigate(route));
  });
}

// วาดหน้า แล้วเฟดเข้าเมื่อวาดเสร็จจริง (หน้าส่วนใหญ่วาด "กำลังโหลด..." ก่อน แล้วรอ Firestore ค่อยวาดเนื้อหา — ถ้าเฟดทันที จะเฟดทับข้อความโหลดแล้วเนื้อหาจริงโผล่แข็ง)
function drawRoute(route) {
  Promise.resolve(renderRoute(route)).then(() => {
    if (AppState.currentRoute !== route) return;
    playViewEnter();
    NavHistory.applyScroll(); // ย้อนกลับ = เลื่อนกลับตำแหน่งเดิม · หน้าใหม่ = ขึ้นบนสุด (js/nav-history.js)
  });
}

function renderRoute(route) {
  if (route === 'dashboard') return renderDashboard();
  else if (route === 'courses') return renderCoursesList();
  else if (route === 'archive-page') return renderArchivePage();
  else if (route === 'structure-page') {
    // เข้าหน้านี้ปกติเริ่มที่รายการวิชา · structureOpenOnce = ข้ามไปแก้แม่แบบวิชาที่ระบุเลย (ใช้ครั้งเดียว — เช่นปุ่มแก้คำอธิบายรายวิชาที่หน้าวิชา)
    AppState.structureEditingTemplateId = AppState.structureOpenOnce || null;
    AppState.structureOpenOnce = null;
    return renderStructurePage();
  }
  else if (route === 'scores-page') return renderScoresPage();
  else if (route === 'report-page') return renderReportPage();
  else if (route === 'tools') return renderToolsPage();
  else if (route === 'settings') return renderSettings();
  else if (route === 'profile') return renderProfilePage();
  else if (route === 'pa-page') return renderDocPage('pa');
  else if (route === 'idp-page') return renderDocPage('idp');
  else if (route === 'tra-page') return renderDocPage('tra');
  else if (route === 'car-page') return renderDocPage('car');
}

// ---------- เกี่ยวกับ (บนสุดของหน้าตั้งค่า): เวอร์ชันเว็บ · ผู้สร้าง ----------
// version รูปแบบ v<รุ่นใหญ่>.<ฟีเจอร์>.<วันเวลา> เช่น v1.15.26OC201912 — **ห้ามแก้มือ**
//   npm run build:version (รวมใน npm run build) เขียนให้ทั้งตรงนี้และ VERSION ใน sw.js · รายละเอียดดู tools/version.js
const APP_INFO = { version: 'v1.15.26DE060954', creator: 'lektheholy', email: 'lektheholy@gmail.com' };

function aboutHtml() {
  const a = APP_INFO;
  return `
    <div class="card card-pad set-about">
      <h2 class="card-title">เกี่ยวกับ</h2>
      <dl class="about-list">
        <div><dt class="u-note">เวอร์ชันของเว็บ</dt><dd class="u-semibold">${escapeHtml(a.version)}</dd></div>
        <div><dt class="u-note">ผู้สร้าง</dt><dd class="u-semibold">${escapeHtml(a.creator)}</dd></div>
        <div><dt class="u-note">อีเมล</dt><dd class="u-semibold"><a href="mailto:${escapeHtml(a.email)}">${escapeHtml(a.email)}</a></dd></div>
      </dl>
    </div>`;
}

// ---------- หน้าตั้งค่า: 3 แท็บ (รูปแบบหน้าเว็บ · Widget · เกี่ยวกับ) ----------
// แท็บ "เกี่ยวกับ" รวมเรื่องที่ไม่เกี่ยวกับหน้าตา: เวอร์ชัน/ผู้สร้าง · บัญชี · ความเป็นส่วนตัว
// แท็บ "Widget" เลือก widget ที่แสดงบนหน้าแรก แยกตามหมวด (js/dashboard-widgets.js: settingsWidgetHtml · bindSettingsWidget)
const SETTINGS_TABS = [['look', 'รูปแบบหน้าเว็บ'], ['widget', 'Widget'], ['about', 'เกี่ยวกับ']];

// หน้าตั้งค่า > รูปแบบหน้าเว็บ: โหมดสว่าง/มืด + สีพระ (เลือกจากชุดที่ทีมทำเท่านั้น · ผู้ใช้สร้างธีมเองไม่ได้ · ตรรกะ/รายชื่อสีอยู่ที่ js/mascot-theme.js)
function mascotSkinCardHtml() {
  if (typeof MASCOT_SKIN_IDS === 'undefined' || !MASCOT_SKIN_IDS.length) return '';
  const optHtml = id => `<button type="button" class="skin-opt" data-skin="${id}" aria-pressed="false"><span class="skin-sw"></span><img class="skin-img" src="${MASCOT_SKINS[id].logo}" alt="" width="104" height="104"><span class="skin-label">${MASCOT_SKINS[id].label}</span></button>`;
  const dice = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1" fill="currentColor"/></svg>';
  const rand = `<button type="button" class="skin-rand" data-skin-random>${dice}<span>สุ่ม</span></button>`;
  // กลุ่มมาจาก MASCOT_GROUPS (js/mascot-theme.js) · ปุ่มสุ่มอยู่ท้ายกลุ่มสุดท้าย · ช่องเท่ากันทุกกลุ่ม (--skin-cols ใน CSS = ขนาดกลุ่มที่ใหญ่สุด)
  const groups = (typeof MASCOT_GROUPS !== 'undefined' && MASCOT_GROUPS.length) ? MASCOT_GROUPS : [{ id: 'all', label: 'มาสคอต', ids: MASCOT_SKIN_IDS }];
  const cols = Math.max(...groups.map(g => g.ids.length));
  const groupsHtml = groups.map((g, i) => `
      <div class="skin-group">
        <h3 class="skin-group-title">${g.label}</h3>
        <div class="skin-grid" style="--skin-cols:${cols}" role="group" aria-label="${g.label}">${g.ids.map(optHtml).join('')}${i === groups.length - 1 ? rand : ''}</div>
      </div>`).join('');
  return `
    <div class="card card-pad set-skin">
      <h2 class="card-title">มาสคอต</h2>
      <div class="u-note">เลือกมาสคอต สีของทั้งแอปจะเปลี่ยนตามโทนนั้น ใช้ได้ทั้งโหมดสว่างและโหมดมืด</div>${groupsHtml}
    </div>`;
}

function settingsLookHtml() {
  return `
    <div class="settings-grid settings-grid-look">
    <div class="card card-pad set-theme">
      <h2 class="card-title">โหมดสี</h2>
      <div class="u-note">เลือกโหมดสว่าง โหมดมืด หรือให้ตามการตั้งค่าของอุปกรณ์</div>
      <div class="theme-seg" role="group" aria-label="ธีม">
        <button type="button" class="theme-opt" data-theme-pref="auto">${icon('contrast')}ตามระบบ</button>
        <button type="button" class="theme-opt" data-theme-pref="light">${icon('sun')}สว่าง</button>
        <button type="button" class="theme-opt" data-theme-pref="dark">${icon('moon')}มืด</button>
      </div>
    </div>
    ${mascotSkinCardHtml()}
    </div>`;
}


// ---------- ติดตั้งแอป (แท็บเกี่ยวกับ · เฉพาะมือถือ) ตรรกะอยู่ที่ js/pwa.js: PwaInstall ----------
function installCardHtml(mode) {
  const ios = mode === 'ios';
  const steps = ios ? `
      <ol class="install-steps hidden" id="pwa-ios-steps">
        <li>แตะปุ่มแชร์ (ไอคอนสี่เหลี่ยมมีลูกศรชี้ขึ้น) ที่แถบของ Safari</li>
        <li>เลื่อนลงแล้วเลือก “เพิ่มไปยังหน้าจอโฮม”</li>
        <li>แตะ “เพิ่ม” ที่มุมขวาบน</li>
      </ol>` : '';
  return `
    <div class="card card-pad set-install">
      <h2 class="card-title">ติดตั้งแอป</h2>
      <div class="u-note">เพิ่มไอคอนไว้ที่หน้าจอโฮม เปิดใช้ได้เหมือนแอปทั่วไป เต็มจอ ไม่มีแถบเบราว์เซอร์</div>
      <div class="settings-actions"><button type="button" class="btn btn-primary btn-sm" id="pwa-install-btn"${ios ? ' aria-expanded="false" aria-controls="pwa-ios-steps"' : ''}>${ios ? 'ดูวิธีติดตั้ง' : 'ติดตั้งแอป'}</button></div>${steps}
    </div>`;
}

function bindInstallCard(slot) {
  if (!slot || typeof PwaInstall === 'undefined') return;
  const draw = () => {
    if (!slot.isConnected) { off(); return; } // ออกจากแท็บ/หน้านี้แล้ว → เลิกฟัง
    const mode = PwaInstall.mode();
    slot.innerHTML = mode === 'prompt' || mode === 'ios' ? installCardHtml(mode) : ''; // ติดตั้งแล้ว/ไม่รองรับ → ไม่แสดงการ์ด
    const btn = slot.querySelector('#pwa-install-btn');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      if (mode === 'ios') {
        const open = slot.querySelector('#pwa-ios-steps').classList.toggle('hidden') === false;
        btn.setAttribute('aria-expanded', String(open));
        btn.textContent = open ? 'ซ่อนวิธีติดตั้ง' : 'ดูวิธีติดตั้ง';
        return;
      }
      btn.disabled = true;
      if (await PwaInstall.prompt()) showToast('ติดตั้งแอปแล้ว', 'success');
    });
  };
  const off = PwaInstall.onChange(draw);
  draw();
}

function settingsAboutHtml() {
  const u = AppState.user;
  return `
    <div id="install-slot"></div>
    <div class="settings-grid settings-grid-info">
    ${aboutHtml()}
    <div class="card card-pad set-acct">
      <h2 class="card-title">บัญชี</h2>
      <div class="settings-profile">
        <img src="${escapeHtml(safePhotoUrl(u.photoURL, u.displayName))}" alt="" referrerpolicy="no-referrer" class="u-avatar-48">
        <div>
          <div class="u-semibold">${escapeHtml(u.displayName || '')}</div>
          <div class="u-note-sm">${escapeHtml(u.email || '')}</div>
        </div>
      </div>
      <div class="u-note">
        ข้อมูลรายวิชา ห้องเรียน นักเรียน และคะแนนของคุณจะถูกเก็บแยกจากครูคนอื่นโดยอัตโนมัติ ผ่านบัญชี Google ของคุณ
      </div>
    </div>
    <div class="card card-pad set-priv">
      <h2 class="card-title">ความเป็นส่วนตัวและข้อมูลของฉัน</h2>
      <div class="u-note u-lh-165 u-mt-4">
        แอปเก็บชื่อ อีเมล รูปโปรไฟล์ของครู การตั้งค่าหน้าตา (ธีม พื้นหลัง สี) ข้อมูลส่วนตัวที่ครูกรอกเอง (ตำแหน่ง สังกัด เงินเดือน ผู้ลงนาม) และข้อมูลรายวิชา นักเรียน (ซึ่งเป็นข้อมูลส่วนบุคคลของผู้เยาว์) และคะแนน บน Google Firebase โดยผูกกับบัญชีของครูเท่านั้น
        หน้าหลักส่งพิกัดโดยประมาณ (ปัดเหลือราว 1 กม.) ไปยัง Open-Meteo เพื่อแสดงสภาพอากาศ โดยไม่ส่งข้อมูลนักเรียน
        ครูควรใช้ข้อมูลนักเรียนเท่าที่จำเป็นและตามนโยบายของโรงเรียน
      </div>
      <div class="u-note u-lh-165 u-mt-4" id="backup-note"></div>
      <div class="settings-actions">
        <button type="button" class="btn btn-ghost btn-sm" id="privacy-export-btn">ส่งออกข้อมูลของฉัน (JSON)</button>
        <button type="button" class="btn btn-ghost btn-sm" id="privacy-import-btn">กู้คืนจากไฟล์สำรอง</button>
        <button type="button" class="btn btn-danger-ghost btn-sm" id="privacy-delete-btn">ลบบัญชีและข้อมูลทั้งหมด</button>
      </div>
    </div>
    </div>`;
}

// บรรทัดบอกวันที่สำรองข้อมูลล่าสุดของเครื่องนี้ (เก็บใน localStorage) · privacy.js เรียกซ้ำหลังส่งออกสำเร็จ
function refreshBackupNote() {
  const el = document.getElementById('backup-note');
  if (!el) return;
  let iso = null;
  try { iso = localStorage.getItem('myscore_last_backup'); } catch (e) {}
  const d = iso ? new Date(iso) : null;
  el.textContent = d && !isNaN(d.getTime())
    ? 'สำรองข้อมูลล่าสุดจากเครื่องนี้: ' + d.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'ยังไม่เคยสำรองข้อมูลจากเครื่องนี้ แนะนำให้กด "ส่งออกข้อมูลของฉัน" เก็บไฟล์ไว้เป็นระยะ โดยเฉพาะก่อนปิดภาคเรียน';
}

function bindSettingsAbout(root) {
  // privacy.js โหลดเมื่อกดปุ่มครั้งแรกเท่านั้น
  const withPrivacy = (fnName) => async () => {
    try { await loadModule('privacy'); } catch (err) { showToast(err.message); return; }
    window[fnName]();
  };
  root.querySelector('#privacy-export-btn').addEventListener('click', withPrivacy('exportMyData'));
  root.querySelector('#privacy-import-btn').addEventListener('click', withPrivacy('importMyData'));
  root.querySelector('#privacy-delete-btn').addEventListener('click', withPrivacy('deleteMyAccount'));
  refreshBackupNote();
  bindInstallCard(root.querySelector('#install-slot'));
}

function bindSettingsLook(root) {
  const syncThemeButtons = () => {
    const cur = getThemePref();
    root.querySelectorAll('.theme-opt[data-theme-pref]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themePref === cur)));
  };
  root.querySelectorAll('.theme-opt[data-theme-pref]').forEach(b => b.addEventListener('click', () => {
    setThemePref(b.dataset.themePref);
    syncThemeButtons();
  }));
  syncThemeButtons();
  const syncSkinButtons = () => {
    const cur = typeof getMascotSkin === 'function' ? getMascotSkin() : null;
    root.querySelectorAll('.skin-opt[data-skin]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.skin === cur)));
  };
  // เลือกสี: บันทึก + ซิงค์ปุ่ม + พระเด้งยิ้ม (.is-picked เล่นอนิเมชัน 220ms · ปิดเองเมื่อ reduced-motion)
  const pickSkin = (id) => {
    setMascotSkin(id);
    syncSkinButtons();
    const b = root.querySelector(`.skin-opt[data-skin="${id}"]`);
    if (!b) return;
    b.classList.remove('is-picked');
    void b.offsetWidth; // รีสตาร์ทอนิเมชันเมื่อกดซ้ำ
    b.classList.add('is-picked');
    b.addEventListener('animationend', () => b.classList.remove('is-picked'), { once: true });
  };
  root.querySelectorAll('.skin-opt[data-skin]').forEach(b => b.addEventListener('click', () => pickSkin(b.dataset.skin)));
  const randBtn = root.querySelector('[data-skin-random]');
  if (randBtn) randBtn.addEventListener('click', () => { // สุ่มจากสีที่ยังไม่ได้ใช้อยู่
    const cur = getMascotSkin();
    const pool = MASCOT_SKIN_IDS.filter(id => id !== cur);
    if (!pool.length) return;
    const id = pool[Math.floor(Math.random() * pool.length)];
    pickSkin(id);
    showToast(`สุ่มได้ “${MASCOT_SKINS[id].label}”`);
  });
  syncSkinButtons();
  initNavPill(root.querySelector('.theme-seg[aria-label="ธีม"]'), '.theme-opt', 'seg-pill', { activeSel: '[aria-pressed="true"]', watch: true });
}

function renderSettings() {
  const view = document.getElementById('view');
  if (!SETTINGS_TABS.some(t => t[0] === AppState.settingsTab)) AppState.settingsTab = 'look';
  view.innerHTML = `
    ${pageHeaderHtml('ตั้งค่า')}
    <div class="tabs" id="settings-tabs">
      ${SETTINGS_TABS.map(([id, label]) => `<div class="tab ${AppState.settingsTab === id ? 'active' : ''}" data-tab="${id}">${label}</div>`).join('')}
    </div>
    <div id="settings-tab-body"></div>`;
  const tabs = view.querySelector('#settings-tabs');
  const body = view.querySelector('#settings-tab-body');
  initNavPill(tabs, '.tab', 'seg-pill');

  const draw = animate => {
    if (AppState.settingsTab === 'about') { body.innerHTML = settingsAboutHtml(); bindSettingsAbout(body); }
    else if (AppState.settingsTab === 'widget') { body.innerHTML = settingsWidgetHtml(); bindSettingsWidget(body); }
    else { body.innerHTML = settingsLookHtml(); bindSettingsLook(body); }
    if (animate) { body.classList.remove('tab-swap'); void body.offsetWidth; body.classList.add('tab-swap'); }
  };
  tabs.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    if (t.dataset.tab === AppState.settingsTab) return;
    AppState.settingsTab = t.dataset.tab;
    tabs.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
    tabs.__pillPlace?.(true);
    draw(true);
  }));
  draw(false);
}

initNavPill(document.querySelector('.nav-list'), '.nav-item', 'nav-pill', { global: true });

document.querySelectorAll('.nav-item[data-route], .user-chip[data-route]').forEach(el => {
  el.addEventListener('click', () => navigate(el.dataset.route));
});

// เมนูตั้งค่า + ออกจากระบบอยู่ท้ายเมนูข้าง (นอก .nav-list) — ให้มีแถบสีเลื่อนของตัวเองเหมือนเมนูอื่น
initNavPill(document.querySelector('.sidebar-footer'), '.nav-item', 'nav-pill', { global: true });

// ปุ่มย้อนขึ้นบน: โผล่เมื่อเลื่อนลงเกินราว 1 หน้าจอ · คลิกแล้วเลื่อนขึ้นนุ่ม ๆ (ผู้ใช้ปิดอนิเมชันในระบบ = เด้งขึ้นทันที)
(function initToTop() {
  const btn = document.getElementById('to-top');
  if (!btn) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let shown = false;
  const update = () => {
    const on = window.scrollY > Math.max(400, window.innerHeight * 0.6);
    if (on !== shown) { shown = on; btn.classList.toggle('is-show', on); }
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
    btn.blur();
  });
  update();
})();

document.getElementById('hamburger-btn')?.addEventListener('click', toggleMobileNav);
document.getElementById('nav-overlay')?.addEventListener('click', closeMobileNav);
document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
  // เดสก์ท็อป: ย่อ/ขยายเมนู · มือถือ: แตะโลโก้เพื่อปิดลิ้นชักเมนู
  if (window.innerWidth <= SIDEBAR_BREAKPOINT) closeMobileNav(); else toggleSidebarCollapse();
});

// ==========================================================================
// แถบเมนูล่างบนมือถือ + แผง "เพิ่มเติม" (สร้างจากปุ่มเมนูข้างเพื่อไม่ให้ไอคอนซ้ำซ้อน)
// ==========================================================================
(function initTabbar() {
  const app = document.getElementById('app'), bar = document.getElementById('tabbar'), grid = document.getElementById('more-grid');
  if (!app || !bar || !grid) return;
  const src = k => k === 'logout' ? document.getElementById('logout-btn') : document.querySelector(`.nav-item[data-route="${k}"], .user-chip[data-route="${k}"]`);
  const iconOf = el => el.querySelector('.nav-icon')?.innerHTML || '';
  const USER_ICO = '<svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><g transform="translate(-0.65 -0.2)"><g class="bl" transform="translate(1.3 1.3)"><circle class="m" cx="12" cy="8.4" r="3.6"/><path class="m" d="M5 20.4Q5 14.6 12 14.6Q19 14.6 19 20.4Z"/></g><circle class="m" cx="12" cy="8.4" r="3.6"/><path class="m" d="M5 20.4Q5 14.6 12 14.6Q19 14.6 19 20.4Z"/><path class="d" d="M10.2 17.6Q12 19.2 13.8 17.6"/><circle class="t" cx="12" cy="7.6" r="1"/></g></svg>';  // ไอคอน "ข้อมูลส่วนตัว" สไตล์เดียวกับปุ่มอื่น (เส้น + เงาเหลื่อม + จุด)
  const setMore = open => app.classList.toggle('more-open', open);

  // ลำดับตามดีไซน์ใหม่: คะแนน · รายวิชา · [พระ = scroll-top เฉพาะหน้าแรก · ซ่อนไว้ก่อน] · รายงาน · เพิ่มเติม
  [['scores-page', 'คะแนน'], ['courses', 'รายวิชา'], ['dashboard', 'หน้าหลัก'], ['report-page', 'รายงาน']].forEach(([route, label]) => {
    const s = src(route); if (!s) return;
    const b = document.createElement('button');
    const mid = route === 'dashboard';
    b.type = 'button'; b.dataset.route = route;
    if (mid) {
      // ปุ่มพระ: ซ่อนไว้ก่อน (mascot-scroll.js จะโชว์เมื่อ scroll ผ่าน hero)
      // click = scroll to top (เฉพาะหน้าแรก) · navigate ปกติถ้าอยู่หน้าอื่น
      b.className = 'tab-item is-mid mascot-top-btn';
      b.setAttribute('aria-label', 'กลับขึ้นด้านบน');
      b.innerHTML = `<span class="tab-ico"><img class="tab-mid-img" src="${mascotLogo()}" alt="" width="64" height="64" data-mascot-logo></span><span class="tab-label">${label}</span>`;
      b.addEventListener('click', () => {
        if (AppState.currentRoute === 'dashboard') {
          // อยู่หน้าแรก → scroll to top
          const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
          window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
        } else {
          navigate(route);
        }
      });
    } else {
      b.className = 'tab-item';
      b.innerHTML = `<span class="tab-ico">${iconOf(s)}</span><span class="tab-label">${label}</span>`;
      b.addEventListener('click', () => navigate(route));
    }
    bar.appendChild(b);
  });

  const more = document.createElement('button');
  more.type = 'button'; more.className = 'tab-item'; more.dataset.route = 'more'; more.dataset.more = '1';
  more.innerHTML = '<span class="tab-ico"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true"><g transform="translate(0 0)"><g class="bl" transform="translate(1.3 1.3)"><rect class="m" x="3" y="6.5" width="18" height="11" rx="5.5"/></g><rect class="m" x="3" y="6.5" width="18" height="11" rx="5.5"/><path class="d" d="M8.2 12h.01M15.8 12h.01"/><circle class="t" cx="12" cy="12" r="1.2"/></g></svg></span><span class="tab-label">เพิ่มเติม</span>';
  more.addEventListener('click', () => setMore(!app.classList.contains('more-open')));
  bar.appendChild(more);

  // จัดกลุ่มปุ่มใน more-sheet: กลุ่ม 1 = เนื้อหา, กลุ่ม 2 = บัญชี/ตั้งค่า, กลุ่ม 3 = ออกจากระบบ
  const addDivider = () => { const d = document.createElement('div'); d.className = 'more-divider'; grid.appendChild(d); };
  const addTile = (k) => {
    const s = src(k); if (!s) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'more-tile'; b.dataset.route = k === 'logout' ? 'logout-btn' : k;
    const ico = k === 'profile' ? USER_ICO : iconOf(s);
    const label = k === 'profile' ? 'ข้อมูลส่วนตัว' : (s.querySelector('.nav-label')?.textContent || '');
    b.innerHTML = `<span class="more-ico">${ico}</span><span>${label}</span>`;
    b.addEventListener('click', () => { setMore(false); if (k === 'logout') s.click(); else navigate(k); });
    grid.appendChild(b);
  };

  // กลุ่ม 1: เมนูเนื้อหา
  ['pa-page', 'idp-page', 'car-page', 'structure-page', 'archive-page', 'tools'].forEach(addTile);
  addDivider();
  // กลุ่ม 2: บัญชีและตั้งค่า
  ['profile', 'settings'].forEach(addTile);
  addDivider();
  // กลุ่ม 3: ออกจากระบบ
  addTile('logout');

  // กดปุ่มเมนูล่าง: ไอคอนเด้งยืด-บีบ (.is-picked เล่น 260ms · CSS ปิดเองเมื่อ reduced-motion) — เหมือนการ์ดเลือกสีพระ
  bar.addEventListener('click', e => {
    const b = e.target.closest('.tab-item'); if (!b) return;
    b.classList.remove('is-picked'); void b.offsetWidth; // เริ่มอนิเมชันใหม่ถ้ากดรัว
    b.classList.add('is-picked');
    b.addEventListener('animationend', () => b.classList.remove('is-picked'), { once: true });
  });
  initNavPill(bar, '.tab-item', 'tab-pill', { global: true });
  document.getElementById('more-scrim')?.addEventListener('click', () => setMore(false));
  setActiveNav((typeof AppState !== 'undefined' && AppState.currentRoute) || 'dashboard');
})();

// ==========================================================================
// ตัวจับ error ทั่วแอป — บนมือถือไม่มี console ให้ดู ถ้าพังแล้วเงียบครูจะไม่รู้ว่าข้อมูลยังไม่ถูกบันทึก
//   แสดงข้อความสั้นๆ ผ่านเกาะแจ้งเตือน (ไม่เกิน 1 ครั้ง/15 วินาที กันรัวเมื่อ error ซ้ำ) และยังเก็บลง console ตามเดิม
// ==========================================================================
(function installGlobalErrorCatcher() {
  const COOLDOWN_MS = 15000;
  let lastShown = 0;
  const IGNORE = /ResizeObserver loop|Script error\.?$|AbortError|The user aborted a request/i;

  function report(kind, err) {
    const msg = String((err && (err.message || err.code)) || err || '');
    if (/ResizeObserver loop/i.test(msg)) return; // คำเตือนไม่เป็นอันตรายของเบราว์เซอร์ (ขนาดเปลี่ยนซ้ำในเฟรมเดียว เช่น แถบเมนู/การ์ดปรับขนาด) — ไม่ต้องรก console
    console.error('[' + kind + ']', err);
    if (IGNORE.test(msg)) return;
    const now = Date.now();
    if (now - lastShown < COOLDOWN_MS) return;
    lastShown = now;
    try {
      showToast('เกิดข้อผิดพลาดบางอย่าง ข้อมูลล่าสุดอาจยังไม่ถูกบันทึก ลองโหลดหน้าใหม่แล้วตรวจคะแนนอีกครั้ง', 'error', 7000);
    } catch (_) { /* ถ้าแม้แต่ toast พัง ก็ไม่ทำอะไรต่อ */ }
  }

  window.addEventListener('error', ev => {
    // ข้าม error โหลดไฟล์/รูปที่ไม่ใช่ข้อผิดพลาดของสคริปต์ (resource error ไม่มี ev.error และมี target เป็น element)
    if (ev.target && ev.target !== window) return;
    report('onerror', ev.error || ev.message);
  });
  window.addEventListener('unhandledrejection', ev => report('unhandledrejection', ev.reason));
})();
