// ==========================================================================
// Dynamic Island (ขวาบน ตาม UI ใหม่) — แคปซูลมุมขวาบนของจอ ขยายไปทางซ้าย · อยู่ใต้ safe-area จึงไม่ชนเกาะจริงของ iPhone
//   เปลี่ยนหน้า : ทุกครั้งที่เปลี่ยนหน้า (รวมหน้าหลัก) วงกลมพักจะยืดเป็นแคปซูล "ไอคอน ชื่อหน้า" ~2.2 วิ แล้วหดกลับ (announcePage · ไม่ทับข้อความสำคัญกว่า)
//   ตอนพัก     : ไม่แสดงวันที่/เวลา · ไม่มีอะไรให้อ่าน = วงกลมไอคอนหน้า · มีชิป (จับเวลา/คาบสอน/ออฟไลน์) = แคปซูล "ชิป | ไอคอน ชื่อหน้า"
//                มือถือ (≤640px): ชื่อหน้าโชว์แค่ชั่วครู่ (PEEK_MS) หลังเปลี่ยนหน้า แล้วย่อเหลือแต่ชิป · จอกว้างโชว์ชื่อหน้าตลอด (หน้าหลักไม่แสดงไอคอน/ชื่อ)
//   ตอนใช้งาน : เปลี่ยนเป็นแจ้งเตือน / สถานะบันทึกอัตโนมัติ / เลิกทำ / แถบความคืบหน้า / ออนไลน์-ออฟไลน์
//                ความสูงคงที่เท่าตอนพัก บรรทัดเดียว — เปลี่ยนสถานะ = เปลี่ยนข้อความ ถ้ายาวขึ้นจะขยายออกด้านข้างเท่านั้น (สุดจอแล้วตัดด้วย …)
//
//   showToast('ข้อความ', 'success|warn|error|info|loading')   แจ้งเตือนทั่วไป (เดาชนิดจากข้อความได้ ข้อความลงท้าย ... = กำลังโหลด)
//   islandSetPage(route)   ตั้งชื่อ/ไอคอนหน้าที่เปิดอยู่ (setActiveNav ใน app.js เรียกให้เองทุกครั้งที่เปลี่ยนหน้า — ดึงจากปุ่มเมนูข้าง)
//   islandSave('saving' | 'saved' | 'error', { count, retry, missing })  สถานะบันทึกอัตโนมัติ (saved + missing = "บันทึกแล้ว · เหลืออีก N คนที่ยังไม่มีคะแนน")
//   islandUndo('ลบนักเรียนแล้ว', async () => { ...กู้คืน... }, 5000)  ปุ่มเลิกทำ พร้อมแถบนับถอยหลัง
//   const p = islandProgress({ label: 'นำเข้า', total: 45, unit: 'คน' });  p.update(32); p.finish('นำเข้าแล้ว'); p.fail('ไม่สำเร็จ')
//     (ไม่ใส่ total = แถบวิ่งไม่รู้ความยาว)
//
//   islandTimer('12:30', warn?) / islandTimer(null)   ชิปจับเวลาถาวรตอนพัก (⏱ 12:30) — เดินต่อแม้เปลี่ยนหน้า · islandTimerDone('หมดเวลาแล้ว') เด้งแจ้งเตือนตอนครบ
//   const b = islandBusy('AI กำลังคิด…', 'ai'); b.done('เสร็จแล้ว'); b.fail('ไม่สำเร็จ'); b.clear()   แถบวิ่งไม่รู้ความยาว (คนละ key กับ islandProgress จึงไม่ทับกัน)
//   islandClass('คาบ 3 · ม.2/1 · อีก 12 นาที', 'คาบ 3 · ม.2/1 · 12m') / islandClass(null)   ชิปคาบสอนตอนพัก (ข้อความมาจาก ttChipInfo ใน js/timetable.js · อันหลัง = รูปย่อสำหรับจอแคบ) — ซ่อนเองเมื่อชิปจับเวลาเดินอยู่
//                มือถือ (≤640px): ชิป (ย่อ) สลับกับชื่อหน้าอัตโนมัติ ~5 วิ / ~3 วิ ในช่องข้อความช่องเดียว — วันที่ + ไอคอนหน้าอยู่ที่เดิมตลอด สลับเฉพาะข้อความ · เปลี่ยนหน้า = โชว์ชื่อหน้าก่อน
//                แคปซูลไม่ขยับตอนสลับ: ช่องข้อความกว้างเท่าข้อความที่ยาวที่สุดที่เคยแสดง แล้วไม่หดกลับเมื่อข้อความสั้นลง (10m → 9m) · ไม่พอที่ = ตัดข้อความด้วย … (วันที่ไม่หาย)
//   วันที่แสดงตลอด: หน้าหลัก · ตอนมีชิปจับเวลา · ตอนมีชิปคาบ · ตอนออฟไลน์
//   islandOnPage(route => …)   เรียกทุกครั้งที่เปลี่ยนหน้า (ใช้เช่น เตือนอัปเดตซ้ำ)
//   islandOnMinute(now => …)   เรียกทุกครั้งที่ขึ้นนาทีใหม่ (และตอนกลับมาเปิดแท็บ) — ใช้ตัวนับเดียวกับนาฬิกาบนแคปซูล ไม่ต้องตั้ง setInterval เอง
//
//   ลำดับความสำคัญ: ข้อความที่สำคัญกว่าจะไม่ถูกข้อความที่เบากว่าทับ (key เดียวกันทับกันเองได้เสมอ)
//   ตำแหน่ง: ขวาบนของจอ (ซ้ายของปุ่มอากาศ .hero-wx ที่อยู่ทุกหน้า · dock() ตั้ง --ir)
//   สไตล์อยู่ที่บล็อก .island ใน css/style.css · มาร์กอัปอยู่ใน index.html
// ==========================================================================

const ISLAND_SVG = inner => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ISLAND_ICONS = {
  success: ISLAND_SVG('<circle cx="12" cy="12" r="9"/><path class="island-check" d="m8 12.5 2.8 2.8L16 9.5"/>'),
  warn: ISLAND_SVG('<path d="M12 4 2.8 19.5h18.4Z"/><path d="M12 10v4.5"/><path d="M12 17.3v.01"/>'),
  error: ISLAND_SVG('<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6"/><path d="m15 9-6 6"/>'),
  info: ISLAND_SVG('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.8v.01"/>'),
  trash: ISLAND_SVG('<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 12.5h9l1-12.5"/>'),
  offline: ISLAND_SVG('<path d="M12 20h.01"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.7"/><path d="M19 12.9a10 10 0 0 0-2-1.5"/><path d="M2 8.8a15 15 0 0 1 4.2-2.6"/><path d="M22 8.8a15 15 0 0 0-11.3-3.8"/><path d="m2 2 20 20"/>'),
  timer: ISLAND_SVG('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 1.6"/><path d="M9.5 3h5"/>'),
  classroom: ISLAND_SVG('<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5Z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5Z"/>'),
  loading: '<span class="island-spin"></span>',
  progress: '<span class="island-spin"></span>',
};

function islandKind(msg) {
  if (/(\.{2,}|…)\s*$/.test(msg)) return 'loading';
  if (/ไม่สำเร็จ|ผิดพลาด|ล้มเหลว/.test(msg)) return 'error';
  if (/^กรุณา|^คำเตือน|ยังไม่|เกิน|อยู่แล้ว|ไม่พบ|ตกหล่น/.test(msg)) return 'warn';
  if (/สำเร็จ|แล้ว|เรียบร้อย/.test(msg)) return 'success';
  return 'info';
}

const islandMinuteHooks = [];
function islandOnMinute(fn) { islandMinuteHooks.push(fn); }

const IslandUI = (() => {
  const el = document.getElementById('island');
  if (!el) return null;
  const body = el.querySelector('.island-body');
  const iconEl = el.querySelector('.island-icon');
  const textEl = el.querySelector('.island-text');
  const actionEl = el.querySelector('.island-action');
  const idleMain = el.querySelector('.island-idle-main');   // ชิปตอนพัก: ออฟไลน์ · จับเวลา · คาบสอน
  const timerTxt = el.querySelector('.island-idle-timer-text'); // ชิปจับเวลา (อยู่ใน idleMain จึงถูกวัดความกว้างรวมให้เอง) · ไม่มีมาร์กอัป = ข้ามเงียบๆ (ไม่ให้ทั้งไฟล์พัง)
  const timerIco = el.querySelector('.island-idle-timer-ico');
  if (timerIco) timerIco.innerHTML = ISLAND_ICONS.timer;
  const classTxt = el.querySelector('.island-idle-class-text'); // ชิปคาบสอน (ตอนพักเหมือนชิปจับเวลา) · ไม่มีมาร์กอัป = ข้ามเงียบๆ
  const classIco = el.querySelector('.island-idle-class-ico');
  if (classIco) classIco.innerHTML = ISLAND_ICONS.classroom;
  const narrowMq = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 640px)') : null;
  const dotEl = el.querySelector('.island-dot');           // ตอนพักเฉยๆ (ไม่มีชิป/แจ้งเตือน/ออฟไลน์) = วงกลม 46px แสดงไอคอนหน้าที่เปิดอยู่
  let pageIcon = '';
  const pageSlot = el.querySelector('.island-idle-page');   // ช่องชื่อหน้า: กว้างตาม --pw
  const layers = pageSlot.querySelectorAll('.pg');          // 2 ชั้นสลับกัน (ชั้นเก่าออก ชั้นใหม่เข้า)

  // ลำดับความสำคัญ (เลขมาก = สำคัญกว่า) · page = ประกาศชื่อหน้าตอนเปลี่ยนหน้า เบาสุด ไม่ทับอย่างอื่น
  const PRIO = { page: 0.5, save: 1, info: 2, success: 2, warn: 3, loading: 3, undo: 4, timer: 4, progress: 5, error: 5, net: 6 };
  let cur = null;        // ข้อความที่แสดงอยู่ { key, kind, text, prio }
  let timer = 0;
  let actionFn = null;
  let compact = false;   // โหมดวงกลมล้วน (ดู setCompact ด้านล่าง) — ประกาศไว้ต้นฟังก์ชันกัน TDZ
  let offline = typeof navigator !== 'undefined' && navigator.onLine === false;

  // ---------- ตอนพัก: ชิป (จับเวลา/คาบสอน/ออฟไลน์) | ไอคอน ชื่อหน้า — ไม่แสดงวันที่/เวลา ----------
  let activeLayer = 0;   // ชั้นที่กำลังแสดงชื่อหน้าอยู่
  let pageKey = null;    // ชื่อหน้าที่แสดงอยู่ ('' = หน้าหลัก ไม่แสดง) · null = ยังไม่เคยตั้ง
  let pageW = 0;         // ความกว้างจริงของขีด + ไอคอน + ชื่อหน้าที่แสดงอยู่

  // ---------- มือถือ: ชื่อหน้าแค่ชั่วครู่ แล้วย่อเหลือแต่ชิป ----------
  //   จอแคบ (≤640px) พื้นที่น้อย: ตอนมีชิป (จับเวลา/คาบสอน/ออฟไลน์) ช่องชื่อหน้าซ่อนไว้ (กว้าง 0) แสดงเฉพาะชิป
  //   เปลี่ยนหน้า = เปิดช่องชื่อหน้าให้เห็น PEEK_MS แล้วหดกลับเหลือแค่ชิป (แคปซูลหดตามด้วย transition เดิม)
  //   จอกว้าง/ไม่มีชิป = แสดงชื่อหน้าตลอดเหมือนเดิม
  const PEEK_MS = 3000;
  let peeking = false, peekT = 0;
  const mobileNow = () => !!(narrowMq && narrowMq.matches);
  const chipsOn = () => { const c = el.classList; return c.contains('has-timer') || c.contains('has-class') || c.contains('is-offline'); };
  const pageVisible = () => !(mobileNow() && chipsOn() && !peeking);
  function peek() {
    clearTimeout(peekT);
    peeking = true;
    peekT = setTimeout(() => { peeking = false; sizeIdle(); }, PEEK_MS);
  }
  // ที่ว่างให้แคปซูลบนจอแคบ = กว้างจอ − ระยะขอบขวา (--ir) − 64px เว้นปุ่มเมนูมุมซ้าย (ตรงกับ max-width ของ .island ใน style.css)
  const irNow = () => parseFloat(el.style.getPropertyValue('--ir')) || 16;
  const availW = () => Math.max(0, (window.innerWidth || 0) - irNow() - 64);
  // ขวาบน: เว้นที่ปุ่มอากาศ (.hero-wx · อยู่ทุกหน้าเมื่อเข้าสู่ระบบแล้ว) — วัดแค่แนวนอน (--ir) · แนวตั้งตรงกับปุ่มด้วย CSS (--main-pt + --wx-gap) จึงไม่ขยับตอนเลื่อนหน้า
  // ไม่มีปุ่ม (หน้าเข้าสู่ระบบ) = ชิดขอบขวา 16px
  function dock() {
    const wx = document.querySelector('.hero-wx');
    const r = wx && wx.getBoundingClientRect();
    const ir = r && r.width ? Math.max(16, Math.round((window.innerWidth || 0) - r.left + 10)) : 16;
    if (ir === irNow()) return false;
    el.style.setProperty('--ir', ir + 'px');
    return true;
  }
  // ความกว้างจริงแบบทศนิยม: offsetWidth ปัดเป็นจำนวนเต็ม ค่าที่ล็อกไว้จึงอาจต่ำกว่าข้อความจริงไม่ถึง 1px → แคปซูลขยับ 1px ตอนข้อความสั้นลง · jsdom ไม่มี layout (rect = 0) จึงถอยไปใช้ offsetWidth
  const fw = n => Math.max(n.offsetWidth, n.getBoundingClientRect().width);
  const slotEl = () => (pageKey ? layers[activeLayer].querySelector('.pg-name') : null);   // ช่องข้อความของชั้นที่แสดงอยู่
  // ล็อกความกว้างข้อความชิปคาบ (--cw) ไม่ให้หดกลับ: แคปซูลขยายได้เมื่อข้อความยาวกว่าเดิม แต่ไม่หดเมื่อสั้นลง เช่น 10m → 9m
  //   ล็อกใหม่เมื่อ: ชิปหาย/ชิปจับเวลาเริ่ม · จอเปลี่ยนความกว้าง (หมุนจอ/ข้ามจุดตัดมือถือ)
  let chipW = 0, holdVw = 0, holdNarrow = false;
  // ---------- หัวเรื่องหน้าจางหายตอน Island ขยายไปทับ ----------
  //   วัดว่าแคปซูล (ความกว้างปลายทาง ไม่ใช่ตอนกำลังยืด) ซ้อนกับข้อความหัวเรื่องของหน้าหรือไม่ → ใส่ .island-cover ที่ <html> (CSS ทำให้ h1 จาง)
  //   หัวเรื่องยังกินที่อยู่ (แค่โปร่งใส) จึงวัดซ้ำได้เสมอ ไม่กะพริบ · เรียกตอนความกว้างเปลี่ยน / เลื่อนหน้า / เปลี่ยนเนื้อหาหน้า
  const rootEl = document.documentElement;
  let coverQueued = false;
  function targetW() {
    const c = el.classList, v = n => parseFloat(el.style.getPropertyValue(n)) || 0;
    const w = c.contains('open') ? v('--ow') : c.contains('is-dot') ? 46 : v('--iw');
    return Math.min(w, Math.max(0, (window.innerWidth || 0) - irNow() - 16));
  }
  function titleBox(h) {
    try { const r = document.createRange(); r.selectNodeContents(h); const b = r.getBoundingClientRect(); if (b && b.width) return b; } catch (e) { /* ใช้กล่องของ h1 แทน */ }
    return h.getBoundingClientRect();
  }
  function syncCover() {
    coverQueued = false;
    const h = document.querySelector('#view .page-header h1');
    let over = false;
    if (h) {
      const t = titleBox(h), i = el.getBoundingClientRect(), left = (window.innerWidth || 0) - irNow() - targetW();
      over = t.width > 0 && t.right + 12 > left && t.bottom > i.top && t.top < i.bottom;
    }
    if (over !== rootEl.classList.contains('island-cover')) rootEl.classList.toggle('island-cover', over);
  }
  function scheduleCover() {
    if (coverQueued) return;
    coverQueued = true;
    (window.requestAnimationFrame || window.setTimeout).call(window, syncCover, 0);
  }

  function sizeIdle() {
    dock();
    renderClass();
    const narrow = mobileNow(), vw = window.innerWidth || 0;
    if (vw !== holdVw || narrow !== holdNarrow) { holdVw = vw; holdNarrow = narrow; chipW = 0; }   // ข้อความคนละรูปแบบ (เต็ม/ย่อ) → วัดล็อกใหม่
    const n = slotEl();
    // วัดความกว้างจริงทุกครั้ง (ฟอนต์โหลดเสร็จ / ย่อขยายจอ / ออฟไลน์ ก็ถูกต้อง) · เอาเพดาน --sm ออกก่อน ไม่งั้นวัดได้แค่ค่าที่ถูกตัด
    el.style.removeProperty('--sm');

    // ชิปคาบสอน: ล็อกความกว้างข้อความที่ยาวสุด
    const chipOn = !!classTxt && el.classList.contains('has-class') && !el.classList.contains('has-timer');
    if (!chipOn) chipW = 0;
    el.style.setProperty('--cw', chipW + 'px');
    if (chipOn) { const w = Math.ceil(fw(classTxt)); if (w > chipW) { chipW = w; el.style.setProperty('--cw', chipW + 'px'); } }

    const lay = layers[activeLayer];
    const base = Math.ceil(fw(idleMain));
    const show = !!pageKey && pageVisible();
    // ไม่พอที่ (ชื่อห้อง/ชั้นยาวบนจอเล็ก): ตัดชื่อหน้าด้วย …
    let cut = false;
    if (n && narrow && show) {
      const prefix = Math.ceil(fw(lay) - fw(n));   // ขีด + ไอคอน + ระยะห่าง = ทุกอย่างในช่องยกเว้นข้อความ
      const room = Math.max(0, availW() - base - prefix - 30);
      cut = fw(n) > room;
      if (cut) el.style.setProperty('--sm', room + 'px');
    }
    el.classList.toggle('slot-cut', cut);
    pageW = show ? Math.ceil(fw(lay)) : 0;
    el.style.setProperty('--pw', pageW + 'px');
    el.style.setProperty('--iw', (base + pageW + 30) + 'px'); // 30 = ขอบซ้าย-ขวาด้านละ 15
    syncDot();
    scheduleCover();
  }
  // info = { icon: '<svg…>', label: 'บันทึกคะแนน' } หรือ null (หน้าหลัก)
  function setPage(info) {
    const key = info ? info.label : '';
    if (key === pageKey) return;
    const instant = pageKey === null;                 // ครั้งแรกตอนเปิดแอป: ตั้งเลย ไม่ต้องแอนิเมชัน
    const prev = layers[activeLayer], next = layers[1 - activeLayer];

    // เตรียมชั้นใหม่ที่ตำแหน่งเริ่มต้น (ปิด transition ชั่วคราวไม่ให้เห็นการรีเซ็ต)
    next.classList.add('no-t'); next.classList.remove('on', 'out');
    next.textContent = '';
    if (info) {
      const div = document.createElement('i'); div.className = 'pg-div';
      const ico = document.createElement('span'); ico.className = 'pg-ico'; ico.innerHTML = info.icon;
      const name = document.createElement('b'); name.className = 'pg-name'; name.textContent = info.label;
      next.append(div, ico, name);
    }
    void next.offsetWidth;
    next.classList.remove('no-t');

    if (instant) el.classList.add('island-instant');
    pageKey = key; pageIcon = info ? (info.icon || '') : ''; activeLayer = 1 - activeLayer;
    prev.classList.remove('on'); prev.classList.add('out');   // ของเก่าเลื่อนขึ้นแล้วจาง
    if (info) next.classList.add('on');                       // ของใหม่เลื่อนขึ้นมาแทน
    // มือถือ + มีชิป: เปลี่ยนหน้า = เปิดช่องชื่อหน้าให้เห็นชั่วครู่ แล้วหดเหลือแต่ชิป (ครั้งแรกตอนเปิดแอปไม่เปิด)
    if (info && !instant && mobileNow() && chipsOn()) peek();
    else if (!info) { clearTimeout(peekT); peeking = false; }
    sizeIdle();                                               // แคปซูล + ช่องชื่อหน้ายืด/หดพร้อมกัน
    setTimeout(dock, 350); setTimeout(dock, 1500);   // ปุ่มอากาศเพิ่งโผล่หลังเข้าสู่ระบบ / ขนาดเปลี่ยนตามข้อความอุณหภูมิ → วัดตำแหน่ง --ir ซ้ำ
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('island-instant')));
  }
  function tick() {
    const d = new Date();
    islandMinuteHooks.forEach(fn => { try { fn(d); } catch (e) { console.error(e); } });
    sizeIdle();
    clearTimeout(tick.t);
    tick.t = setTimeout(tick, 60000 - (Date.now() % 60000) + 80); // เปลี่ยนตอนขึ้นนาทีใหม่พอดี
  }
  function setOffline(v) {
    offline = v;
    el.classList.toggle('is-offline', v);
    sizeIdle();
  }

  // ---------- ชิปจับเวลาตอนพัก (⏱ 12:30) — ข้อความเดิมซ้ำ = ไม่ทำอะไร (เรียกถี่ได้) ----------
  let timerText = '';
  function setTimer(text, warn) {
    if (!timerTxt) return;
    text = text ? String(text) : '';
    el.classList.toggle('timer-warn', !!text && !!warn);
    if (text === timerText) return;
    timerText = text;
    el.classList.toggle('has-timer', !!text);
    if (text) timerTxt.textContent = text;
    sizeIdle();
  }

  // ---------- ชิปคาบสอนตอนพัก (คาบ 3 · ม.2/1 · อีก 12 นาที) — ข้อความเดิมซ้ำ = ไม่ทำอะไร (เรียกทุกนาทีได้) · ว่าง = ซ่อน ----------
  //   short = ข้อความย่อ (คาบ 3 · ม.2/1 · 12m) ใช้บนจอแคบ (≤640px) แทนข้อความเต็ม · ไม่ส่ง = ใช้ข้อความเต็มทุกจอ
  let classText = '', classShort = '', classShown = '';
  function renderClass() {
    if (!classTxt) return;
    const want = narrowMq && narrowMq.matches && classShort ? classShort : classText;
    if (want && want !== classShown) { classShown = want; classTxt.textContent = want; }
  }
  function setClass(text, short) {
    if (!classTxt) return;
    text = text ? String(text) : '';
    short = text && short ? String(short) : '';
    if (text === classText && short === classShort) return;
    classText = text; classShort = short;
    el.classList.toggle('has-class', !!text);
    sizeIdle();   // วาดข้อความ (เต็ม/ย่อ ตามจอ) + วัดความกว้างใหม่
  }

  // ---------- แสดงข้อความ ----------
  function setBar(o, quiet) {
    if (o.progress != null) {
      el.style.setProperty('--p', Math.max(0, Math.min(1, o.progress)));
      el.dataset.bar = 'progress';
    } else if (o.indeterminate) {
      el.dataset.bar = 'indeterminate';
    } else if (o.countdown) {
      el.style.setProperty('--cd', o.countdown + 'ms');
      el.dataset.bar = '';
      void el.offsetWidth; // เริ่มแอนิเมชันนับถอยหลังใหม่
      el.dataset.bar = 'countdown';
    } else if (!quiet || el.dataset.bar) {
      el.dataset.bar = '';
    }
  }

  // วงกลม (.is-dot): พักเฉยๆ ไม่มีอะไรต้องอ่าน · มีชิป/แจ้งเตือน/ออฟไลน์ → ยืดเป็นแคปซูลเหมือนเดิม · ชี้เมาส์ดูชื่อหน้าได้จากทูลทิป
  // compact = บังคับให้เป็นวงกลมเฉยๆ ไม่ยืดเป็นแคปซูล (ใช้ตอนอยู่บนสุดหน้าแรก ไม่ให้ชนแถบ "สวัสดี" · js/mascot-scroll.js สั่งผ่าน setCompact) — วงกลมยังแสดงอยู่ แค่ไม่ขยาย · เลื่อนลงแล้วค่อยขยายได้
  function syncDot() {
    if (!dotEl) return;
    const c = el.classList;
    const dot = !c.contains('open') && (compact || (!c.contains('has-timer') && !c.contains('has-class') && !c.contains('is-offline')));
    c.toggle('is-dot', dot);
    if (dot) {
      const ic = pageIcon || ISLAND_ICONS.classroom;
      if (dotEl.dataset.ic !== ic) { dotEl.dataset.ic = ic; dotEl.innerHTML = ic; }
      if (pageKey) el.title = pageKey; else el.removeAttribute('title');
    } else el.removeAttribute('title');
  }

  // ประกาศชื่อหน้าตอนเปลี่ยนหน้า: ตอนพักเป็นวงกลมไอคอนเฉยๆ → ยืดเป็นแคปซูล "ไอคอน ชื่อหน้า" ~2.2 วิ แล้วหดกลับ (เห็นชื่อหน้าทุกครั้งที่เปลี่ยน ทั้งหน้าหลัก)
  //   ไม่ทำเมื่อแคปซูลพักโชว์ชื่อหน้าอยู่แล้ว (มีชิปจับเวลา/ชิปคาบ/ออฟไลน์) หรือมีข้อความสำคัญกว่าแสดงอยู่ (PRIO) · เปลี่ยนหน้ารัวๆ = เปลี่ยนข้อความในแคปซูลเดิม
  function announcePage(info) {
    if (!info || !info.label || compact) return false;   // compact = อยู่บนสุดหน้าแรก ห้ามยืดไปชน "สวัสดี"
    if (!el.classList.contains('is-dot') && !(cur && cur.key === 'page')) return false;
    return present({ key: 'page', kind: 'page', text: info.label, icon: info.icon || '', prio: 'page', ms: 2200 });
  }

  function end() {
    clearTimeout(timer);
    cur = null; actionFn = null;
    actionEl.hidden = true;
    el.classList.remove('open');
    syncDot();
    scheduleCover();
    body.classList.remove('pop');
    el.dataset.bar = ''; el.dataset.mode = '';
  }

  // o = { key, kind, text, icon?, prio, ms, mode, action:{label,fn}, progress, indeterminate, countdown, quiet }
  function present(o) {
    const prio = PRIO[o.prio || o.kind] || 2;
    if (cur && cur.prio > prio && cur.key !== o.key) return false; // มีเรื่องสำคัญกว่าแสดงอยู่

    const quiet = !!(o.quiet && cur && cur.key === o.key && cur.kind === o.kind);
    cur = { key: o.key || o.kind, kind: o.kind, text: o.text, prio };
    el.dataset.kind = o.kind;
    el.dataset.mode = o.mode || '';
    if (!quiet) iconEl.innerHTML = o.icon || ISLAND_ICONS[o.kind] || ISLAND_ICONS.info;   // o.icon = ไอคอนเฉพาะ (ชื่อหน้า = ไอคอนเมนูของหน้านั้น)
    textEl.textContent = o.text;
    actionFn = o.action ? o.action.fn : null;
    actionEl.hidden = !o.action;
    if (o.action) actionEl.textContent = o.action.label;
    setBar(o, quiet);

    // วัดความกว้างเนื้อหาจริง แล้วส่งให้ CSS เป็นความกว้างปลายทาง (CSS transition ทำแอนิเมชันให้) — ความสูงคงที่ ไม่วัด/ไม่เปลี่ยน
    el.style.setProperty('--ow', Math.ceil(body.offsetWidth) + 'px');
    if (!quiet) { body.classList.remove('pop'); void body.offsetWidth; body.classList.add('pop'); }
    el.classList.add('open');
    syncDot();
    scheduleCover();

    clearTimeout(timer);
    timer = setTimeout(end, o.ms || 60000); // ไม่ระบุเวลา = กันค้างไว้ 60 วินาที
    return true;
  }

  actionEl.addEventListener('click', () => { const f = actionFn; if (f) f(); });

  // ---------- ออนไลน์ / ออฟไลน์ ----------
  window.addEventListener('offline', () => {
    setOffline(true);
    // เปิดแคชออฟไลน์อยู่ (FS_PERSISTENCE = 'on') → คะแนนที่พิมพ์จะเก็บในเครื่องและซิงค์ให้เองทีหลัง
    const local = typeof FS_PERSISTENCE !== 'undefined' && FS_PERSISTENCE === 'on';
    present({ key: 'net', kind: 'offline', text: local ? 'ออฟไลน์ · คะแนนจะบันทึกในเครื่อง แล้วซิงค์ให้เอง' : 'ออฟไลน์ · ข้อมูลยังไม่ซิงค์', prio: 'net', ms: 4500 });
  });
  window.addEventListener('online', async () => {
    setOffline(false);
    present({ key: 'net', kind: 'loading', text: 'กำลังซิงค์...', prio: 'net', ms: 25000 });
    let ok = true;
    try {
      // รอให้ Firestore ส่งคะแนนที่ค้างในคิวขึ้นเซิร์ฟเวอร์จริง ก่อนบอกว่า "ซิงค์แล้ว"
      if (typeof db !== 'undefined' && db.waitForPendingWrites) {
        await Promise.race([db.waitForPendingWrites(), new Promise((_, rej) => setTimeout(rej, 15000))]);
      }
    } catch (e) { ok = false; }
    if (cur && cur.key === 'net') {
      present(ok
        ? { key: 'net', kind: 'success', text: 'ซิงค์แล้ว', prio: 'net', ms: 2200 }
        : { key: 'net', kind: 'warn', text: 'กลับมาออนไลน์ · ยังซิงค์ต่อเบื้องหลัง', prio: 'net', ms: 3600 });
    }
  });

  // ---------- คะแนนที่ค้างคิวมาจากรอบก่อน (รีเฟรช/ปิดแท็บตอนออฟไลน์) ----------
  // ตอนเปิดแอป ถ้า Firestore ยังมีคิวเขียนค้างอยู่ ให้บอกผู้ใช้ แล้วแจ้ง "ซิงค์แล้ว" เมื่อคิวหมด
  async function checkCarriedOverWrites() {
    if (typeof db === 'undefined' || !db.waitForPendingWrites) return;
    try { if (typeof FS_PERSISTENCE_READY !== 'undefined') await FS_PERSISTENCE_READY; } catch (e) { return; }
    if (typeof FS_PERSISTENCE === 'undefined' || FS_PERSISTENCE !== 'on') return;
    const SLOW = Symbol('slow');
    const pending = db.waitForPendingWrites();
    const first = await Promise.race([pending.then(() => 'done', () => 'done'), new Promise(r => setTimeout(() => r(SLOW), 2500))]);
    if (first !== SLOW) return; // ไม่มีคิวค้าง (หรือส่งเสร็จเร็ว)
    present({ key: 'net', kind: 'warn', text: 'มีคะแนนที่บันทึกในเครื่องรอซิงค์ · จะส่งให้เองเมื่อมีอินเทอร์เน็ต', prio: 'net', ms: 5000 });
    try { await pending; } catch (e) { return; }
    present({ key: 'net', kind: 'success', text: 'ซิงค์คะแนนที่ค้างแล้ว', prio: 'net', ms: 2600 });
  }
  // เรียกหลังผู้ใช้ล็อกอินแล้ว (คิวเขียนผูกกับบัญชี) — auth.js เรียกผ่าน islandCheckPending()
  window.islandCheckPending = () => { checkCarriedOverWrites(); };

  // ---------- เริ่มทำงาน ----------
  if (offline) el.classList.add('is-offline');
  tick();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  window.addEventListener('scroll', scheduleCover, { passive: true });   // เลื่อนหัวเรื่องขึ้นพ้นแนว Island แล้วกลับมาโชว์
  const viewEl = document.getElementById('view');
  if (viewEl && window.MutationObserver) new MutationObserver(scheduleCover).observe(viewEl, { childList: true });   // เปลี่ยนหน้า = หัวเรื่องใหม่
  window.addEventListener('resize', () => requestAnimationFrame(sizeIdle)); // มือถือซ่อนเวลา → ความกว้างเปลี่ยน
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeIdle);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => sizeIdle()); // ฟอนต์น้ำหนักอื่น/ชุดอักษรอื่นที่เพิ่งใช้ครั้งแรกโหลดเสร็จทีหลัง (เช่น ชื่อหน้าตัวหนา) → วัดใหม่ ไม่งั้นแคปซูลขยับตอนฟอนต์มาถึง

  // ปิดข้อความของ key นั้นทันที (ใช้เมื่องานจบแล้วแต่ไม่อยากขึ้นข้อความซ้ำ)
  function clear(key) { if (cur && cur.key === key) end(); }

  // เปิด/ปิดโหมดวงกลมล้วน — เปิดแล้วชิป/ชื่อหน้าหดเป็นวงกลม · ปิดแล้วยืดเป็นแคปซูลตามสถานะจริง (แจ้งเตือนที่กำลังแสดงไม่ถูกตัด ยกเว้นประกาศชื่อหน้าที่เบาสุด)
  function setCompact(on) {
    on = !!on;
    if (on === compact) return;
    compact = on;
    if (on && cur && cur.key === 'page') end();
    sizeIdle();
  }

  return { present, clear, setPage, announcePage, setTimer, setClass, setCompact, idle: () => !cur };
})();

// ---------- ชื่อ/ไอคอนหน้าที่เปิดอยู่ (แสดงตลอด) — ดึงจากปุ่มเมนูข้างตาม data-route จึงตรงกับเมนูเสมอ ----------
const ISLAND_PAGE_ALIAS = { course: 'courses' }; // หน้าภายในวิชา นับเป็น "รายวิชาของฉัน"
const islandPageHooks = [];
function islandOnPage(fn) { islandPageHooks.push(fn); }
function islandSetPage(route) {
  islandPageHooks.forEach(fn => { try { fn(route); } catch (e) { console.error(e); } });
  if (!IslandUI) return;
  const key = ISLAND_PAGE_ALIAS[route] || route;
  let info = null;
  if (key === 'profile') info = { label: 'ข้อมูลส่วนตัว', icon: window.icon('user') };   // เปิดจากไอคอนบัญชี ไม่ได้อยู่ในรายการเมนู
  else {
    const nav = key ? document.querySelector(`.nav-item[data-route="${key}"]`) : null;
    const label = nav && (nav.querySelector('.nav-label')?.textContent || '').trim();
    if (label) info = { label, icon: nav.querySelector('.nav-icon')?.innerHTML || '' };
  }
  IslandUI.setPage(key === 'dashboard' ? null : info);   // หน้าหลักไม่โชว์ชื่อ/ไอคอนตอนพัก (วันที่·เวลาล้วน)
  IslandUI.announcePage(info);                           // แต่ทุกหน้า (รวมหน้าหลัก) ประกาศชื่อสั้นๆ ตอนเปลี่ยนหน้า
}

// ---------- API ที่ส่วนอื่นของแอปเรียกใช้ ----------
function showToast(msg, kind, customMs) {
  if (!IslandUI) return;
  msg = String(msg == null ? '' : msg);
  if (!ISLAND_ICONS[kind]) kind = islandKind(msg);
  const ms = customMs || (kind === 'loading' ? 12000 : (kind === 'warn' || kind === 'error' ? 3600 : 2400) + Math.min(msg.length * 25, 1500));
  IslandUI.present({ key: 'toast', kind, text: msg, ms });
}

function islandSave(state, info) {
  if (!IslandUI) return;
  if (state === 'saving') IslandUI.present({ key: 'save', kind: 'loading', text: 'กำลังบันทึก...', prio: 'save', ms: 20000 });
  else if (state === 'saved') {
    // missing = จำนวนคนที่ยังไม่มีคะแนนในช่องที่เพิ่งกรอก (ผู้เรียกนับมาให้) · ข้อความยาวขึ้นจึงค้างนานขึ้นให้อ่านทัน
    const missing = info && info.missing > 0 ? Math.floor(info.missing) : 0;
    IslandUI.present({ key: 'save', kind: 'success', text: missing ? `บันทึกแล้ว · เหลืออีก ${missing} คนที่ยังไม่มีคะแนน` : 'บันทึกแล้ว', prio: 'save', ms: missing ? 3000 : 1600 });
  }
  else if (state === 'queued') IslandUI.present({ key: 'save', kind: 'warn', text: `บันทึกในเครื่องแล้ว · รอซิงค์ ${(info && info.count) || ''} ช่อง`.replace('  ', ' '), prio: 'save', ms: 4000 });
  else if (state === 'error') {
    IslandUI.present({
      key: 'save', kind: 'error', text: `บันทึกไม่สำเร็จ ${(info && info.count) || ''} ช่อง`.replace('  ', ' '), prio: 'error', ms: 8000,
      action: info && info.retry ? { label: 'ลองใหม่', fn: info.retry } : null,
    });
  }
}

// ลบแล้วให้กดย้อนได้ภายใน ms (ค่าเริ่มต้น 5 วินาที) · onUndo ต้องคืนข้อมูลจริง (ถ้าโยน error จะขึ้น "กู้คืนไม่สำเร็จ")
function islandUndo(text, onUndo, ms = 5000) {
  if (!IslandUI) return;
  IslandUI.present({
    key: 'undo', kind: 'trash', mode: 'undo', text, prio: 'undo', ms, countdown: ms,
    action: {
      label: 'เลิกทำ',
      fn: async () => {
        IslandUI.present({ key: 'undo', kind: 'loading', text: 'กำลังกู้คืน...', prio: 'undo', ms: 30000 });
        try {
          await onUndo();
          IslandUI.present({ key: 'undo', kind: 'success', text: 'กู้คืนแล้ว', prio: 'undo', ms: 2200 });
        } catch (err) {
          console.error(err);
          IslandUI.present({ key: 'undo', kind: 'error', text: 'กู้คืนไม่สำเร็จ', prio: 'undo', ms: 3600 });
        }
      },
    },
  });
}

function islandProgress({ label, total = 0, unit = '' }) {
  const text = n => (total ? `${label} ${n}/${total}${unit ? ' ' + unit : ''}` : label);
  const show = n => IslandUI && IslandUI.present({
    key: 'progress', kind: 'progress', mode: 'progress', text: text(n), prio: 'progress', ms: 90000, quiet: true,
    ...(total ? { progress: n / total } : { indeterminate: true }),
  });
  show(0);
  return {
    update: n => show(total ? Math.min(n, total) : n),
    finish: msg => IslandUI && IslandUI.present({ key: 'progress', kind: 'success', text: msg, prio: 'progress', ms: 2800 }),
    fail: msg => IslandUI && IslandUI.present({ key: 'progress', kind: 'error', text: msg, prio: 'error', ms: 4200 }),
    clear: () => IslandUI && IslandUI.clear('progress'),
  };
}

// ---------- ชิปจับเวลา: อยู่ถาวรตอนพัก ไม่ขึ้นกับหน้าที่เปิดอยู่ ----------
function islandTimer(text, warn) { if (IslandUI) IslandUI.setTimer(text, warn); }
// ชิปคาบสอน: ตอนพักเหมือนชิปจับเวลา แต่ผู้เรียกต้องเรียกซ้ำเมื่อข้อความเปลี่ยน (ผ่าน islandOnMinute) · null = ซ่อน
function islandClass(text, short) { if (IslandUI) IslandUI.setClass(text, short); }
// ครบเวลา: เด้งแจ้งเตือนสีเตือนค้างไว้ 8 วินาที (สำคัญกว่าข้อความทั่วไป)
function islandTimerDone(text) {
  if (!IslandUI) return;
  IslandUI.setTimer(null);
  IslandUI.present({ key: 'timer', kind: 'warn', text: text || 'หมดเวลาแล้ว', prio: 'timer', ms: 8000 });
}

// งานเบื้องหลังที่ไม่รู้ความยาว (เช่น AI กำลังคิด): แถบวิ่ง → done/fail เมื่อจบ · key แยกกันได้ ไม่ทับ islandProgress
//   ms = เวลากันค้างสูงสุด (ปิดเองถ้างานไม่เคยเรียก done/fail/clear)
function islandBusy(label, key = 'busy', ms = 120000) {
  const show = text => IslandUI && IslandUI.present({ key, kind: 'loading', text, prio: 'loading', ms, indeterminate: true, quiet: true });
  show(label);
  return {
    update: show,
    done: msg => IslandUI && IslandUI.present({ key, kind: 'success', text: msg, prio: 'success', ms: 2400 }),
    fail: msg => IslandUI && IslandUI.present({ key, kind: 'error', text: msg, prio: 'error', ms: 4200 }),
    clear: () => IslandUI && IslandUI.clear(key),
  };
}
