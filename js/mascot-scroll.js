/**
 * mascot-scroll.js  v3
 *
 * 1. พระใน hero fade ออกเมื่อเลื่อนผ่าน (body.mascot-docked)
 * 2. ปุ่มพระกลางแถบเมนูล่าง (.mascot-top-btn) — แถบมี 4 ปุ่มจริง ช่องพระกว้าง 0 จนกว่าจะจำเป็น
 *      · หน้าแรก เลื่อนลงจนพระใน hero หาย → พระโผล่กลางแถบ = ปุ่มเลื่อนขึ้นบน
 *      · หน้าอื่นทุกหน้า → พระโผล่กลางแถบทันที = ปุ่มกลับหน้าแรก
 *    (body.mascot-show · ปุ่มอื่นเลื่อนแยกออกให้ — CSS อยู่ mascot-scroll.css)
 * 3. Island: ไม่ซ่อนแล้ว — ตอนอยู่บนสุดหน้าแรกแค่ "ไม่ขยาย" (เป็นวงกลมเฉยๆ ไม่ชนแถบ "สวัสดี")
 *    เลื่อนลงพอแล้วถึงขยายได้ · ปุ่มอากาศ (.hero-wx) โชว์ตลอด ไม่เกี่ยวกับการเลื่อน
 */

(function initMascotScroll() {
  const DOCKED_CLASS  = 'mascot-docked';   // พระ hero หายออก viewport
  const SHOW_CLASS    = 'mascot-show';     // พระกลางแถบเมนูโผล่
  const ISLAND_SHOW_Y = 80;              // px ที่ต้องเลื่อนลงก่อน island ขยายได้บนหน้าแรก

  let curRoute = null;                   // route ล่าสุดจาก hook (null = ยังไม่รู้ → ถามจาก AppState)
  let docked = false;

  const route = () => curRoute || (typeof AppState !== 'undefined' ? AppState.currentRoute : null) || 'dashboard';
  const onDashboard = () => route() === 'dashboard';

  /* ── island: ขยายได้เมื่อเลื่อนลงแล้ว / อยู่หน้าอื่น ── */
  function updateIsland() {
    const compact = onDashboard() && window.scrollY < ISLAND_SHOW_Y;
    if (typeof IslandUI !== 'undefined' && IslandUI && IslandUI.setCompact) IslandUI.setCompact(compact);
  }

  /* ── พระกลางแถบเมนู ── */
  const bar = () => document.getElementById('tabbar');
  let followRaf = 0;
  // ช่องพระกว้างขึ้น/แคบลงด้วย transition → ปุ่มอื่นขยับ · พื้นปุ่มที่เปิดอยู่ (.tab-pill) ต้องตามทุกเฟรม
  function followPill(ms) {
    cancelAnimationFrame(followRaf);
    const end = performance.now() + ms;
    const step = () => {
      const b = bar();
      if (b && b.__pillPlace) b.__pillPlace(false);
      if (performance.now() < end) followRaf = requestAnimationFrame(step);
    };
    followRaf = requestAnimationFrame(step);
  }

  function updateMascot() {
    const show = !onDashboard() || docked;
    const had = document.body.classList.contains(SHOW_CLASS);
    document.body.classList.toggle(SHOW_CLASS, show);
    const btn = document.querySelector('.mascot-top-btn');
    if (btn) {
      const label = onDashboard() ? 'กลับขึ้นด้านบน' : 'กลับหน้าหลัก';
      btn.setAttribute('aria-label', label);
      btn.title = label;
    }
    if (show !== had) followPill(600);
  }

  function setDocked(on) {
    docked = on;
    document.body.classList.toggle(DOCKED_CLASS, on);
    updateMascot();
  }

  function refresh() { updateIsland(); updateMascot(); }

  window.addEventListener('scroll', updateIsland, { passive: true });
  window.addEventListener('resize', () => followPill(200), { passive: true });

  // เปลี่ยนหน้า (SPA): ใช้ hook ของ island.js — ได้ route ใหม่ทันที ไม่ต้องรอเรนเดอร์
  if (typeof islandOnPage === 'function') {
    islandOnPage(r => {
      curRoute = (r === 'course') ? 'courses' : r;
      refresh();
      // เลื่อนหน้ากลับ/เนื้อหาเปลี่ยนทีหลัง → เช็คซ้ำให้ตรงกับตำแหน่งเลื่อนจริง
      setTimeout(updateIsland, 350);
    });
  }
  // กันกรณี hook ไม่ทำงาน (เช่น เปลี่ยนสถานะเข้า/ออกระบบ) — #app เปลี่ยน class = รีเฟรชสถานะ
  const appEl = document.getElementById('app');
  if (appEl) new MutationObserver(refresh).observe(appEl, { attributes: true, attributeFilter: ['class'] });

  /* ── ตรวจว่าพระใน hero (.hero-mascot) หลุดจอหรือยัง ── */
  function observe(heroMascot) {
    const observer = new IntersectionObserver(
      ([entry]) => setDocked(!entry.isIntersecting),
      { threshold: 0, rootMargin: '0px 0px -20px 0px' }
    );
    observer.observe(heroMascot);

    // เมื่อออกจากหน้าแรก hero ถูกลบ → รีเซ็ตแล้วรอ hero ใหม่
    const domWatcher = new MutationObserver(() => {
      if (!document.body.contains(heroMascot)) {
        observer.disconnect();
        domWatcher.disconnect();
        setDocked(false);
        refresh();
        waitForHero();
      }
    });
    domWatcher.observe(document.body, { childList: true, subtree: true });
  }

  function waitForHero() {
    refresh();
    const existing = document.querySelector('.hero-mascot');
    if (existing) { observe(existing); return; }

    const waiter = new MutationObserver(() => {
      const heroMascot = document.querySelector('.hero-mascot');
      if (heroMascot) {
        waiter.disconnect();
        setDocked(false);
        refresh();
        observe(heroMascot);
      }
    });
    waiter.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', waitForHero);
  } else {
    waitForHero();
  }
})();
