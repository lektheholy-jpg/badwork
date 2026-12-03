/**
 * monk-theme.js
 * ธีมสีพระ 8 แบบ ตาม Goodluck Amitofo
 * เก็บใน localStorage: 'myscore-monk-skin'
 * sync ผ่าน getAppearance / setAppearance (monk: id)
 * apply โดย inject CSS vars บน :root ผ่าน <style id="monk-theme-vars">
 */

(function () {
  var KEY = 'myscore-monk-skin';

  // ── ชุดธีม 8 ตัว (light / dark แยก) ──
  // สีอ้างอิงจากตัวพระ: robe = สีจีวร, face = สีหน้า
  // primary = accent หลัก, sky1/sky2 = ท้องฟ้า hero banner, monk-line = เส้นขอบพระ
  var SKINS = {
    // ค่าเริ่มต้น (ส้มน้ำตาล — ตรงกับธีมเดิม)
    default: {
      label: 'ตั้งต้น', emoji: '🟤',
      light: {
        '--primary':       '#D9602F', '--primary-solid': '#B8481F',
        '--primary-dark':  '#B8481F', '--primary-tint':  '#FFE8D0',
        '--on-primary':    '#FFFFFF',
        '--sky1':          '#F9C4D2', '--sky2':           '#FFE8D0',
        '--monk-line':     '#9C3B20',
      },
      dark: {
        '--primary':       '#F0803F', '--primary-solid': '#E0703F',
        '--primary-dark':  '#FFB38A', '--primary-tint':  '#4A2415',
        '--on-primary':    '#2A1006',
        '--sky1':          '#4A2A33', '--sky2':           '#3A2619',
        '--monk-line':     '#C06040',
      },
    },
    // โชคดี — จีวรส้ม หน้าขาว-ชมพู
    lucky: {
      label: 'โชคดี', emoji: '🟠',
      light: {
        '--primary':       '#E8701A', '--primary-solid': '#C85C0E',
        '--primary-dark':  '#C85C0E', '--primary-tint':  '#FFE5C8',
        '--on-primary':    '#FFFFFF',
        '--sky1':          '#FFD9B0', '--sky2':           '#FFF0DC',
        '--monk-line':     '#A84A00',
      },
      dark: {
        '--primary':       '#FF9545', '--primary-solid': '#E07820',
        '--primary-dark':  '#FFBE8A', '--primary-tint':  '#502200',
        '--on-primary':    '#2A1000',
        '--sky1':          '#4A2800', '--sky2':           '#3A1E00',
        '--monk-line':     '#D07040',
      },
    },
    // ร่ำรวย — จีวรดำ แว่นเหลือง
    rich: {
      label: 'ร่ำรวย', emoji: '⚫',
      light: {
        '--primary':       '#4A4A4A', '--primary-solid': '#2A2A2A',
        '--primary-dark':  '#2A2A2A', '--primary-tint':  '#E8E4DF',
        '--on-primary':    '#FFFFFF',
        '--sky1':          '#F5D98C', '--sky2':           '#FFF8DC',
        '--monk-line':     '#1A1A1A',
      },
      dark: {
        '--primary':       '#BBBBBB', '--primary-solid': '#999999',
        '--primary-dark':  '#DDDDDD', '--primary-tint':  '#1A1A1A',
        '--on-primary':    '#000000',
        '--sky1':          '#2A2200', '--sky2':           '#1A1800',
        '--monk-line':     '#888888',
      },
    },
    // การงาน — จีวรเทา หน้าเหลือง
    work: {
      label: 'การงาน', emoji: '🩶',
      light: {
        '--primary':       '#7A8A95', '--primary-solid': '#5A6E7A',
        '--primary-dark':  '#5A6E7A', '--primary-tint':  '#E0E8EC',
        '--on-primary':    '#FFFFFF',
        '--sky1':          '#D8E8F0', '--sky2':           '#F0F6FA',
        '--monk-line':     '#455A65',
      },
      dark: {
        '--primary':       '#90A8B5', '--primary-solid': '#708898',
        '--primary-dark':  '#B8D0DC', '--primary-tint':  '#1A2830',
        '--on-primary':    '#001018',
        '--sky1':          '#1A2830', '--sky2':           '#121E25',
        '--monk-line':     '#607888',
      },
    },
    // ความรัก — จีวรชมพู หน้าเทา
    love: {
      label: 'ความรัก', emoji: '🩷',
      light: {
        '--primary':       '#E8558A', '--primary-solid': '#C83870',
        '--primary-dark':  '#C83870', '--primary-tint':  '#FFE0EE',
        '--on-primary':    '#FFFFFF',
        '--sky1':          '#FFD0E8', '--sky2':           '#FFEEF5',
        '--monk-line':     '#A02860',
      },
      dark: {
        '--primary':       '#FF80B0', '--primary-solid': '#E0608A',
        '--primary-dark':  '#FFB0CC', '--primary-tint':  '#3A0020',
        '--on-primary':    '#1A0010',
        '--sky1':          '#3A1028', '--sky2':           '#280818',
        '--monk-line':     '#CC5080',
      },
    },
    // ความสุข — จีวรฟ้าอ่อน หน้าส้ม
    happy: {
      label: 'ความสุข', emoji: '🧡',
      light: {
        '--primary':       '#F07820', '--primary-solid': '#D06010',
        '--primary-dark':  '#D06010', '--primary-tint':  '#FFE8CC',
        '--on-primary':    '#FFFFFF',
        '--sky1':          '#B8DFF0', '--sky2':           '#DCF0FA',
        '--monk-line':     '#A05000',
      },
      dark: {
        '--primary':       '#FF9A50', '--primary-solid': '#E07830',
        '--primary-dark':  '#FFBE88', '--primary-tint':  '#3A1A00',
        '--on-primary':    '#1A0800',
        '--sky1':          '#0A2030', '--sky2':           '#061520',
        '--monk-line':     '#CC6820',
      },
    },
    // อิสระ — จีวรน้ำตาล หน้าน้ำตาล
    free: {
      label: 'อิสระ', emoji: '🤎',
      light: {
        '--primary':       '#8B5E3C', '--primary-solid': '#6E4425',
        '--primary-dark':  '#6E4425', '--primary-tint':  '#F0E0D0',
        '--on-primary':    '#FFFFFF',
        '--sky1':          '#E8D0B8', '--sky2':           '#F8EDE0',
        '--monk-line':     '#5A3015',
      },
      dark: {
        '--primary':       '#C08060', '--primary-solid': '#A06040',
        '--primary-dark':  '#E0A880', '--primary-tint':  '#301800',
        '--on-primary':    '#180800',
        '--sky1':          '#301808', '--sky2':           '#201008',
        '--monk-line':     '#906040',
      },
    },
    // สุขภาพ — จีวรเขียวมรกต หน้าชมพู
    health: {
      label: 'สุขภาพ', emoji: '💚',
      light: {
        '--primary':       '#1A9980', '--primary-solid': '#0E7A65',
        '--primary-dark':  '#0E7A65', '--primary-tint':  '#C8F0E8',
        '--on-primary':    '#FFFFFF',
        '--sky1':          '#B8EDD8', '--sky2':           '#DCFAEE',
        '--monk-line':     '#0A6050',
      },
      dark: {
        '--primary':       '#3DC8A5', '--primary-solid': '#28A888',
        '--primary-dark':  '#6EEACC', '--primary-tint':  '#002818',
        '--on-primary':    '#001508',
        '--sky1':          '#002818', '--sky2':           '#001810',
        '--monk-line':     '#20A880',
      },
    },
  };

  var SKIN_IDS = Object.keys(SKINS); // ['default','lucky','rich','work','love','happy','free','health']

  // ── อ่าน/เขียน preference ──
  function readSkin() {
    try { var v = localStorage.getItem(KEY); if (SKINS[v]) return v; } catch (e) {}
    return 'default';
  }
  function writeSkin(id) {
    try { localStorage.setItem(KEY, id); } catch (e) {}
  }

  // ── apply: inject vars บน :root ──
  function getStyleEl() {
    var el = document.getElementById('monk-theme-vars');
    if (!el) {
      el = document.createElement('style');
      el.id = 'monk-theme-vars';
      document.head.appendChild(el);
    }
    return el;
  }
  function apply(skinId) {
    var skin = SKINS[skinId] || SKINS['default'];
    var isDark = document.documentElement.dataset.theme === 'dark';
    var vars = isDark ? skin.dark : skin.light;
    var rules = Object.entries(vars).map(function(kv) { return kv[0]+':'+kv[1]; }).join(';');
    getStyleEl().textContent = ':root{'+rules+'}';
    document.documentElement.dataset.monkSkin = skinId;
  }

  // ── re-apply เมื่อ light/dark เปลี่ยน ──
  var mo = new MutationObserver(function() { apply(readSkin()); });
  if (document.documentElement) {
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  // ── public API ──
  window.getMonkSkin  = readSkin;
  window.setMonkSkin  = function(id) {
    if (!SKINS[id]) return;
    writeSkin(id);
    apply(id);
    try { document.dispatchEvent(new CustomEvent('myscore:appearance')); } catch(e) {}
  };
  window.MONK_SKINS   = SKINS;
  window.MONK_SKIN_IDS = SKIN_IDS;

  // ── hook เข้า getAppearance / setAppearance (sync cloud) ──
  var _getApp = window.getAppearance;
  window.getAppearance = function() {
    var base = _getApp ? _getApp() : {};
    base.monk = readSkin();
    return base;
  };
  var _setApp = window.setAppearance;
  window.setAppearance = function(a) {
    var ok = _setApp ? _setApp(a) : false;
    if (a && a.monk && SKINS[a.monk]) { writeSkin(a.monk); apply(a.monk); }
    return ok;
  };

  // ── apply ทันทีตอน load ──
  apply(readSkin());
})();
