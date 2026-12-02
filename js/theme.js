// ==========================================================================
// โหมดสี สว่าง / มืด / ตามระบบ — โหลดใน <head> ก่อนวาดหน้า เพื่อไม่ให้จอวาบขาวตอนเปิดโหมดมืด
// ระบบธีมแบบผู้ใช้สร้างเอง (พื้นหลังกำหนดเอง / สีหลัก / ความโปร่งใส / ชุดตั้งค่าของฉัน) ถูกถอดออกแล้ว
//   ธีมสำเร็จรูปที่ให้ผู้ใช้เลือกจะเพิ่มภายหลัง · ผู้ใช้สร้างธีมเองไม่ได้
// ค่าเก็บใน localStorage ก่อนเสมอ (เปิดแอปได้ทันที/ออฟไลน์) แล้ว js/auth.js ซิงค์ขึ้นบัญชี Google (getAppearance / setAppearance / เหตุการณ์ 'myscore:appearance')
// ==========================================================================
(function () {
  var KEY = 'myscore-theme'; // 'auto' | 'light' | 'dark'
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  // แจ้งว่า "หน้าตา" เปลี่ยน → js/auth.js ฟังเหตุการณ์นี้แล้วซิงค์ขึ้นบัญชี Google
  // muted = ตอนนำค่าจากคลาวด์มาใช้ ไม่แจ้ง (กันวนส่งค่ากลับขึ้นคลาวด์)
  var muted = false;
  function notify() {
    if (muted) return;
    try { document.dispatchEvent(new CustomEvent('myscore:appearance')); } catch (e) {}
  }

  function readPref() {
    try { var v = localStorage.getItem(KEY); if (v === 'light' || v === 'dark' || v === 'auto') return v; } catch (e) {}
    return 'auto';
  }
  function resolve(pref) {
    return pref === 'auto' ? (mq && mq.matches ? 'dark' : 'light') : pref;
  }
  function apply(pref) {
    var theme = resolve(pref);
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.glass = 'on'; // เอฟเฟกต์กระจกของการ์ด: เดิมเป็นค่าเริ่มต้น (สวิตช์ในตั้งค่าถูกถอดแล้ว) · css: :root[data-glass="on"]
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#1A1210' : '#FFF8F0'); // ให้แถบสถานะมือถือกลืนกับสีพื้นหลัง (--bg) ของแต่ละโหมด
  }

  // ---------- ล้างค่าของระบบธีมเดิมที่อาจค้างอยู่ในเครื่อง (พื้นหลัง/สีหลัก/ความโปร่งใส/ชุดตั้งค่า) ----------
  var LEGACY_KEYS = ['myscore-bg', 'myscore-look', 'myscore-presets'];
  var LEGACY_VARS = ['--page-bg', '--on-bg', '--on-bg-soft', '--on-bg-hover', '--on-bg-halo', '--on-bg-accent', '--on-brand', '--on-brand-halo',
    '--card-glass', '--card-glass-hover', '--primary', '--primary-solid', '--primary-dark', '--primary-tint', '--on-primary', '--glass', '--glass-blur'];
  function clearLegacy() {
    try { LEGACY_KEYS.forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
    var root = document.documentElement;
    LEGACY_VARS.forEach(function (v) { root.style.removeProperty(v); });
    root.removeAttribute('data-bg');
  }

  // ---------- ซิงค์ตามบัญชี Google (js/auth.js เรียกใช้) ----------
  // รูปแบบที่เก็บบนคลาวด์ (users/{uid}.appearance): { theme: 'auto'|'light'|'dark' } · ฟิลด์เก่า (bg / look / presets) บนคลาวด์ถูกเมินทิ้ง
  window.getAppearance = function () { return { theme: readPref() }; };
  window.setAppearance = function (a) { // นำค่าจากคลาวด์มาใช้ในเครื่อง (ไม่แจ้ง notify) · คืน false ถ้าข้อมูลไม่ใช่ object
    if (!a || typeof a !== 'object') return false;
    var th = a.theme === 'light' || a.theme === 'dark' || a.theme === 'auto' ? a.theme : 'auto';
    muted = true;
    try {
      try { localStorage.setItem(KEY, th); } catch (e) {}
      apply(th);
    } finally { muted = false; }
    return true;
  };
  window.resetAppearance = function () { // กลับค่าเริ่มต้น (ใช้เมื่อเครื่องนี้เคยเก็บหน้าตาของบัญชีอื่นไว้)
    muted = true;
    try {
      try { localStorage.removeItem(KEY); } catch (e) {}
      apply('auto');
    } finally { muted = false; }
  };

  window.getThemePref = readPref;
  window.setThemePref = function (pref) {
    try { localStorage.setItem(KEY, pref); } catch (e) {}
    apply(pref);
    notify();
  };

  clearLegacy();
  apply(readPref());
  if (mq) {
    var onChange = function () { if (readPref() === 'auto') apply('auto'); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }
})();
