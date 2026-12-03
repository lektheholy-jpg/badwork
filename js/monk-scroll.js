/**
 * monk-scroll.js  v2
 *
 * 1. พระใน hero fade ออก · ปุ่มพระใน tabbar (.monk-top-btn) โผล่เมื่อ scroll ผ่าน
 * 2. Island (.island) + ปุ่มอากาศ (.hero-wx) ซ่อนตอนอยู่บนสุดหน้าแรก
 *    → เลื่อนลงพอแล้วถึงจะแสดง ป้องกันชนแถบ "สวัสดี"
 */

(function initMonkScroll() {
  const DOCKED_CLASS   = 'monk-docked';   // พระ hero หายออก viewport
  const ISLAND_SHOW_Y  = 80;             // px ที่ต้อง scroll ลงก่อน island จะโชว์

  /* ── island: ซ่อน/แสดงตาม scrollY บนหน้าแรกเท่านั้น ── */
  function updateIslandVisibility() {
    const onDashboard = typeof AppState !== 'undefined' && AppState.currentRoute === 'dashboard';
    const hidden = onDashboard && window.scrollY < ISLAND_SHOW_Y;
    // island + hero-wx ซ่อนด้วย class บน body แทนที่จะแก้ element โดยตรง
    document.body.classList.toggle('island-top-hidden', hidden);
  }

  window.addEventListener('scroll', updateIslandVisibility, { passive: true });
  // เรียกซ้ำเมื่อ navigate (SPA) — hook ผ่าน navigate ไม่ได้ จึงใช้ MutationObserver บน #app
  const appEl = document.getElementById('app');
  if (appEl) {
    new MutationObserver(updateIslandVisibility)
      .observe(appEl, { attributes: true, attributeFilter: ['class'] });
  }

  /* ── monk tabbar: IntersectionObserver บน .hero-cat ── */
  function setDocked(on) {
    document.body.classList.toggle(DOCKED_CLASS, on);
  }

  function observe(herocat) {
    const observer = new IntersectionObserver(
      ([entry]) => setDocked(!entry.isIntersecting),
      { threshold: 0, rootMargin: '0px 0px -20px 0px' }
    );
    observer.observe(herocat);

    // cleanup เมื่อ navigate ออกจาก dashboard
    const domWatcher = new MutationObserver(() => {
      if (!document.body.contains(herocat)) {
        setDocked(false);
        observer.disconnect();
        domWatcher.disconnect();
        updateIslandVisibility(); // อาจย้ายหน้า → reset island
        waitForHero();
      }
    });
    domWatcher.observe(document.body, { childList: true, subtree: true });
  }

  function waitForHero() {
    updateIslandVisibility(); // reset ทันทีเมื่อเริ่มรอ
    const existing = document.querySelector('.hero-cat');
    if (existing) { observe(existing); return; }

    const waiter = new MutationObserver(() => {
      const herocat = document.querySelector('.hero-cat');
      if (herocat) {
        waiter.disconnect();
        setDocked(false);
        updateIslandVisibility();
        observe(herocat);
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
