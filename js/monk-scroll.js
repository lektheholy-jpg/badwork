/**
 * monk-scroll.js
 * เมื่อ .hero-cat ใน hero หลุดออกจาก viewport:
 *   → body.monk-docked = true
 *   → พระใน hero fade ออก
 *   → ปุ่มพระใน tabbar (.monk-top-btn) โผล่ขึ้น + ทำหน้าที่ scroll to top
 *
 * เมื่อ navigate ออกจากหน้าแรก:
 *   → ซ่อนปุ่มพระใน tabbar (ไม่มี hero อีกแล้ว)
 *   → ถ้าอยู่หน้าอื่นแล้ว click = navigate('dashboard') ปกติ (ดูใน app.js)
 */

(function initMonkScroll() {
  const DOCKED_CLASS = 'monk-docked';

  function getMonkBtn() {
    return document.querySelector('.monk-top-btn');
  }

  function setDocked(on) {
    document.body.classList.toggle(DOCKED_CLASS, on);
  }

  function observe(herocat) {
    const observer = new IntersectionObserver(
      ([entry]) => setDocked(!entry.isIntersecting),
      {
        threshold: 0,
        rootMargin: '0px 0px -20px 0px',
      }
    );
    observer.observe(herocat);

    // cleanup เมื่อ navigate ออกจากหน้า dashboard (SPA) → hero-cat ถูกลบออก DOM
    const domWatcher = new MutationObserver(() => {
      if (!document.body.contains(herocat)) {
        setDocked(false);           // ซ่อนปุ่มพระ
        observer.disconnect();
        domWatcher.disconnect();
        waitForHero();              // รอ render ใหม่เมื่อกลับมา
      }
    });
    domWatcher.observe(document.body, { childList: true, subtree: true });
  }

  function waitForHero() {
    const existing = document.querySelector('.hero-cat');
    if (existing) { observe(existing); return; }

    const waiter = new MutationObserver(() => {
      const herocat = document.querySelector('.hero-cat');
      if (herocat) {
        waiter.disconnect();
        // reset ก่อนเสมอ (อาจยัง docked ค้างจากรอบก่อน)
        setDocked(false);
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
