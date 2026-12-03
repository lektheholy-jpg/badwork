/**
 * monk-scroll.js
 * เมื่อ .hero-cat หลุดออกจาก viewport → เพิ่ม body.monk-docked
 * พระใน hero fade ออก · พระใน tabbar fade เข้า
 *
 * วิธีใช้: โหลดไฟล์นี้ใน index.html หลัง DOM ready
 *   <script type="module" src="js/monk-scroll.js"></script>
 * หรือ import ใน dashboard.js ต่อท้าย initDashboard()
 */

(function initMonkScroll() {
  // รอให้ .hero-cat พร้อม (dashboard render async)
  function observe() {
    const herocat = document.querySelector('.hero-cat');
    if (!herocat) return; // ยังไม่มี — dashboard ยังไม่วาด

    const observer = new IntersectionObserver(
      ([entry]) => {
        // entry.isIntersecting = พระยังอยู่ใน viewport
        document.body.classList.toggle('monk-docked', !entry.isIntersecting);
      },
      {
        // threshold 0 = พอพระหายออกไป 1px ก็ trigger
        threshold: 0,
        // rootMargin ล่าง: ให้ trigger ก่อนถึงขอบจริงนิดหน่อย (smooth กว่า)
        rootMargin: '0px 0px -20px 0px',
      }
    );
    observer.observe(herocat);

    // cleanup เมื่อ navigate ออกจากหน้า dashboard (SPA)
    // ใช้ MutationObserver ดู DOM ถ้า herocat ถูกลบ → ถอด class + disconnect
    const domWatcher = new MutationObserver(() => {
      if (!document.body.contains(herocat)) {
        document.body.classList.remove('monk-docked');
        observer.disconnect();
        domWatcher.disconnect();
        // เมื่อกลับมาหน้าแรก dashboard จะ render ใหม่ → observe ใหม่
        waitForHero();
      }
    });
    domWatcher.observe(document.body, { childList: true, subtree: true });
  }

  function waitForHero() {
    // ถ้ายังไม่มี .hero-cat รอด้วย MutationObserver
    if (document.querySelector('.hero-cat')) { observe(); return; }
    const waiter = new MutationObserver(() => {
      if (document.querySelector('.hero-cat')) {
        waiter.disconnect();
        observe();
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
