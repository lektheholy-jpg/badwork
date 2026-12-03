// ==========================================================================
// ธีมสีพระ — โหลดใน <head> ถัดจาก theme.js (ก่อนวาดหน้า กันสีวาบ)
//   เลือกมาสคอต 1 ใน 10 แบ่งเป็น 2 กลุ่ม → ทั้งหน้าเว็บเปลี่ยนตามโทนของตัวนั้น ทั้งโหมดสว่างและมืด (โหมดมืด = สีเดียวกันเวอร์ชันมืด)
//     BuddhaRhythm = พระยิ้ม 8 สี (โชคดี · ร่ำรวย · การงาน · ความรัก · อิสระ · ความสุข · สงบ · สุขภาพ)
//     WorkRhythm   = กลุ่มอาชีพ (ครูชาย · ครูหญิง) — เพิ่มอาชีพถัดไปเป็นแถวใหม่ในกลุ่มนี้
//   ไฟล์นี้ไม่มีสีและไม่เขียน CSS: แค่ตั้ง html[data-skin="<id>"] แล้วให้ css/style.css (:root[data-skin="…"]) กำหนดตัวแปรสีเอง
//   รูปพระ: assets/icons/logo-monk*.svg (สร้างด้วย tools/gen-monk-logos.js) · รูปกลุ่มอาชีพ: assets/icons/logo-<id>.svg (tools/gen-teacher-logos.js) · <img data-mascot-logo> ทุกตัวสลับตามสีที่เลือก · เทมเพลต JS ใช้ mascotLogoSrc()
//   เก็บใน localStorage 'myscore-monk-skin' แล้วซิงค์ขึ้นบัญชี Google พร้อมโหมดสี (getAppearance / setAppearance / resetAppearance ที่ theme.js ประกาศไว้)
//   ชื่อในโค้ดเป็นชื่อกลาง (mascot / skin) ไม่ผูกกับตัวละคร — เพิ่มตัวละครอื่น (คน · สัตว์) ได้โดยไม่ต้องเปลี่ยนชื่อ API/คลาส/ตัวแปร CSS
//   คำว่า monk เหลือ 3 ที่ที่ตั้งใจ: (1) ชื่อไฟล์รูป logo-monk*.svg (= ตัวละครพระ ตัวอื่นจะเป็น logo-<ตัวละคร>*.svg)
//     (2) localStorage 'myscore-monk-skin' (3) ฟิลด์ appearance.monk ใน Firestore + firestore.rules — 2 ข้อหลังคือข้อมูลที่ผู้ใช้เก็บไว้แล้ว ห้ามเปลี่ยนชื่อโดยไม่ทำ migration
//   ธีมใหม่: เพิ่มใน SKINS ที่นี่ (ใส่ group ให้ตรงกลุ่ม) + css/style.css + ตัวสร้างรูป (gen-monk-logos.js หรือ gen-teacher-logos.js) + firestore.rules (validAppearance) + sw.js (รูป)
//   กลุ่มใหม่ = เพิ่มใน GROUPS ที่นี่ (หน้าตั้งค่าวาดหัวข้อกลุ่มจาก MASCOT_GROUPS เอง ไม่ต้องแก้ app.js)
// ==========================================================================
(function () {
  var KEY = 'myscore-monk-skin';
  var DEFAULT = 'lucky'; // โชคดี = สีตั้งต้นของ :root (ค่า 'default' ที่เคยเก็บไว้ถือเป็นอันเดียวกัน)

  // group = กลุ่มในหน้าตั้งค่า (ดู GROUPS) · alt = คำอธิบายรูป (ไม่ใส่ = MASCOT_ALT)
  var G_BUDDHA = 'buddharhythm', G_WORK = 'workrhythm';
  var SKINS = {
    lucky: { label: 'โชคดี',   group: G_BUDDHA, logo: 'assets/icons/logo-monk.svg' },
    rich:  { label: 'ร่ำรวย',  group: G_BUDDHA, logo: 'assets/icons/logo-monk-rich.svg' },
    work:  { label: 'การงาน',  group: G_BUDDHA, logo: 'assets/icons/logo-monk-work.svg' },
    love:  { label: 'ความรัก', group: G_BUDDHA, logo: 'assets/icons/logo-monk-love.svg' },
    free:  { label: 'อิสระ',   group: G_BUDDHA, logo: 'assets/icons/logo-monk-free.svg' },
    joy:   { label: 'ความสุข', group: G_BUDDHA, logo: 'assets/icons/logo-monk-joy.svg' },
    peace: { label: 'สงบ',     group: G_BUDDHA, logo: 'assets/icons/logo-monk-peace.svg' },
    health:{ label: 'สุขภาพ',  group: G_BUDDHA, logo: 'assets/icons/logo-monk-health.svg' },
    'teacher-male':   { label: 'ครูชาย',  group: G_WORK, logo: 'assets/icons/logo-teacher-male.svg',   alt: 'ครูชาย มาสคอตของระบบ' },
    'teacher-female': { label: 'ครูหญิง', group: G_WORK, logo: 'assets/icons/logo-teacher-female.svg', alt: 'ครูหญิง มาสคอตของระบบ' }
  };
  // ลำดับกลุ่ม = ลำดับที่แสดงในหน้าตั้งค่า · ชื่อกลุ่มเป็นชื่อชุดที่ผู้ใช้เห็น
  var GROUPS = [
    { id: G_BUDDHA, label: 'BuddhaRhythm' },
    { id: G_WORK,   label: 'WorkRhythm' }
  ];
  var SKIN_IDS = Object.keys(SKINS);
  var MASCOT_ALT = 'พระยิ้ม มาสคอตของระบบ'; // คำอธิบายรูปมาสคอต (alt) ตั้งต้น — ตัวที่ไม่ใช่พระใส่ alt ของตัวเองใน SKINS
  // กลุ่ม → รายชื่อ id ตามลำดับใน SKINS (กลุ่มที่ไม่มีสมาชิกไม่แสดง)
  var GROUP_LIST = GROUPS.map(function (g) {
    return { id: g.id, label: g.label, ids: SKIN_IDS.filter(function (id) { return SKINS[id].group === g.id; }) };
  }).filter(function (g) { return g.ids.length; });

  function valid(id) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(SKINS, id); }
  function readSkin() {
    try {
      var v = localStorage.getItem(KEY);
      if (v === 'default') return DEFAULT;
      if (valid(v)) return v;
    } catch (e) {}
    return DEFAULT;
  }
  function writeSkin(id) {
    try { if (id === DEFAULT) localStorage.removeItem(KEY); else localStorage.setItem(KEY, id); } catch (e) {}
  }

  // รูปพระของสีที่เลือก (เทมเพลต JS ใช้ตอนวาด · รูปที่อยู่บนจออยู่แล้วสลับด้วย syncLogos)
  function logoSrc(id) { return SKINS[valid(id) ? id : readSkin()].logo; }
  function syncLogos(root) {
    var src = logoSrc();
    var imgs = (root || document).querySelectorAll('img[data-mascot-logo]');
    for (var i = 0; i < imgs.length; i++) if (imgs[i].getAttribute('src') !== src) imgs[i].setAttribute('src', src);
  }

  // แถบสถานะมือถือกลืนกับพื้นหลัง (--bg) ของสี+โหมดนั้น · อ่านจาก CSS จริง ไม่เก็บสีซ้ำในไฟล์นี้
  function syncMeta() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta || !document.body) return;
    var bg = '';
    try { bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); } catch (e) {}
    if (bg) meta.setAttribute('content', bg);
  }

  function apply(id) {
    document.documentElement.dataset.skin = id;
    syncLogos();
    syncMeta();
  }

  // theme.js ตั้ง theme-color ตายตัวทุกครั้งที่สลับสว่าง/มืด → ตั้งกลับให้ตรงสีพระ
  if (window.MutationObserver) {
    new MutationObserver(syncMeta).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  document.addEventListener('DOMContentLoaded', function () { syncLogos(); syncMeta(); });

  // ---------- ใช้งานจากหน้าอื่น ----------
  window.MASCOT_SKINS = SKINS;
  window.MASCOT_SKIN_IDS = SKIN_IDS;
  window.getMascotSkin = readSkin;
  window.mascotLogoSrc = logoSrc;
  window.MASCOT_GROUPS = GROUP_LIST;
  window.mascotAltText = function (id) { var k = valid(id) ? id : readSkin(); return SKINS[k].alt || MASCOT_ALT; }; // ของสีที่เลือก/ที่ระบุ
  window.setMascotSkin = function (id) { // ผู้ใช้เลือกเอง → บันทึก + แจ้ง js/auth.js ให้ซิงค์ขึ้นบัญชี
    if (!valid(id)) return false;
    writeSkin(id);
    apply(id);
    try { document.dispatchEvent(new CustomEvent('myscore:appearance')); } catch (e) {}
    return true;
  };

  // ---------- ซิงค์ตามบัญชี Google: ต่อเข้ากับ getAppearance / setAppearance / resetAppearance ของ theme.js ----------
  var getBase = window.getAppearance;
  window.getAppearance = function () {
    var a = getBase ? getBase() : {};
    a.monk = readSkin();
    return a;
  };
  var setBase = window.setAppearance;
  window.setAppearance = function (a) { // นำค่าจากคลาวด์มาใช้ในเครื่อง (ไม่แจ้ง notify) · บัญชีเก่าที่ยังไม่มี monk = โชคดี
    var ok = setBase ? setBase(a) : (!!a && typeof a === 'object');
    if (a && typeof a === 'object') {
      var id = valid(a.monk) ? a.monk : DEFAULT;
      writeSkin(id);
      apply(id);
    }
    return ok;
  };
  var resetBase = window.resetAppearance;
  window.resetAppearance = function () {
    if (resetBase) resetBase();
    writeSkin(DEFAULT);
    apply(DEFAULT);
  };

  apply(readSkin());
})();
