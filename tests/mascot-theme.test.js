// ธีมมาสคอต (js/mascot-theme.js + css/style.css :root[data-skin] + assets/icons/logo-*.svg)
//   เลือกมาสคอต 1 ใน 10 (BuddhaRhythm 8 สี + WorkRhythm ครูชาย/ครูหญิง) → ทั้งแอปเปลี่ยนโทน (สว่าง + มืดของสีเดียวกัน) + รูปเปลี่ยนตาม · ซิงค์ตามบัญชี Google พร้อมโหมดสี
// วิธีรัน: npm run test:mascot
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { JSDOM } = require('jsdom');
let pass = 0, fail = 0;
const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m + (!c && x !== undefined ? ' ' + JSON.stringify(x) : '')); };
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(root, f));

const MONK_IDS = ['lucky', 'rich', 'work', 'love', 'free', 'joy', 'peace', 'health'];  // BuddhaRhythm
const TEACHER_IDS = ['teacher-male', 'teacher-female'];                                    // WorkRhythm
const IDS = MONK_IDS.concat(TEACHER_IDS);
const logoOf = (id) => id === 'lucky' ? 'assets/icons/logo-monk.svg' : TEACHER_IDS.includes(id) ? `assets/icons/logo-${id}.svg` : `assets/icons/logo-monk-${id}.svg`;

function env(local = {}) {
  const dom = new JSDOM('<!doctype html><html><head><meta name="theme-color" content="#fff"></head><body>' +
    '<img id="a" data-mascot-logo src="assets/icons/logo-monk.svg"><img id="b" src="assets/icons/logo-monk.svg"></body></html>',
    { url: 'https://example.test/', runScripts: 'outside-only' });
  const w = dom.window;
  w.matchMedia = () => ({ matches: false, addEventListener() {} });
  Object.entries(local).forEach(([k, v]) => w.localStorage.setItem(k, v));
  w.eval(read('js/theme.js'));
  w.eval(read('js/mascot-theme.js'));
  return w;
}

// ---------- 1) js/mascot-theme.js ----------
(function logic() {
  console.log('mascot-theme.js');
  const w = env();
  const root_ = w.document.documentElement;
  ok(JSON.stringify(w.MASCOT_SKIN_IDS) === JSON.stringify(IDS), 'มี 10 แบบ: พระ 8 สี (โชคดี · ร่ำรวย · การงาน · ความรัก · อิสระ · ความสุข · สงบ · สุขภาพ) + ครูชาย · ครูหญิง', w.MASCOT_SKIN_IDS);
  ok(w.getMascotSkin() === 'lucky' && root_.dataset.skin === 'lucky', 'เริ่มต้น = โชคดี (ค่าตั้งต้นเดิมของแอป)');
  ok(IDS.every(id => w.MASCOT_SKINS[id].logo === logoOf(id) && w.MASCOT_SKINS[id].label), 'ทุกสีมีชื่อและรูปของตัวเอง');
  const grp = w.MASCOT_GROUPS || [];
  ok(grp.length === 2 && grp[0].label === 'BuddhaRhythm' && grp[1].label === 'WorkRhythm', 'มี 2 กลุ่มตามลำดับ: BuddhaRhythm · WorkRhythm', grp.map(g => g.label));
  ok(JSON.stringify(grp[0].ids) === JSON.stringify(MONK_IDS) && JSON.stringify(grp[1].ids) === JSON.stringify(TEACHER_IDS), 'BuddhaRhythm = พระ 8 สี · WorkRhythm = ครูชาย · ครูหญิง');
  ok(JSON.stringify([].concat(...grp.map(g => g.ids))) === JSON.stringify(w.MASCOT_SKIN_IDS), 'ทุกมาสคอตอยู่ในกลุ่มใดกลุ่มหนึ่งพอดี ไม่ซ้ำ ไม่ตก');
  w.setMascotSkin('teacher-male');
  ok(w.getMascotSkin() === 'teacher-male' && w.document.documentElement.dataset.skin === 'teacher-male' && w.mascotLogoSrc() === logoOf('teacher-male'), 'เลือกครูชาย → data-skin + รูปเปลี่ยนตาม');
  ok(/ครูชาย/.test(w.mascotAltText()) && /พระยิ้ม/.test(w.mascotAltText('rich')), 'alt ของรูปตามตัวที่เลือก (ครู ≠ พระ)');
  w.setMascotSkin('lucky');

  let fired = 0;
  w.document.addEventListener('myscore:appearance', () => fired++);
  ok(w.setMascotSkin('rich') === true && root_.dataset.skin === 'rich' && w.getMascotSkin() === 'rich', 'เลือกร่ำรวย → data-skin เปลี่ยน + จำค่า');
  ok(fired === 1, 'เลือกสี → ส่งเหตุการณ์ myscore:appearance 1 ครั้ง (ให้ซิงค์ขึ้นบัญชี)');
  ok(w.document.getElementById('a').getAttribute('src') === logoOf('rich'), 'รูปพระที่ติด data-mascot-logo เปลี่ยนเป็นพระร่ำรวย');
  ok(w.document.getElementById('b').getAttribute('src') === logoOf('lucky'), 'รูปที่ไม่ติด data-mascot-logo (เช่น ไอคอน/ที่อื่น) ไม่ถูกแตะ');
  ok(w.mascotLogoSrc() === logoOf('rich') && w.mascotLogoSrc('love') === logoOf('love'), 'mascotLogoSrc() คืนรูปของสีที่เลือก/ที่ระบุ');
  ok(w.setMascotSkin('neon') === false && w.setMascotSkin('__proto__') === false && w.setMascotSkin(null) === false && w.getMascotSkin() === 'rich' && fired === 1, 'ค่าที่ไม่รู้จักถูกปฏิเสธ ไม่เปลี่ยนสี ไม่ส่งเหตุการณ์');

  // สลับสว่าง/มืด: ไม่ต้องเขียนสีใหม่ (CSS จัดการ) — data-skin ยังอยู่ และ theme ยังทำงานเหมือนเดิม
  w.setThemePref('dark');
  ok(root_.dataset.skin === 'rich' && root_.dataset.theme === 'dark', 'โหมดมืด: สีพระยังเป็นสีเดิม (ใช้ชุดสีมืดของสีนั้นผ่าน CSS)');

  // ซิงค์
  const a = w.getAppearance();
  ok(a.theme === 'dark' && a.monk === 'rich' && Object.keys(a).sort().join() === 'monk,theme', 'getAppearance คืน theme + monk', a);
  fired = 0;
  ok(w.setAppearance({ theme: 'light', monk: 'love' }) === true && w.getMascotSkin() === 'love' && root_.dataset.skin === 'love', 'setAppearance รับสีพระจากคลาวด์');
  ok(fired === 0, 'นำค่าจากคลาวด์มาใช้ ไม่ส่งเหตุการณ์ (กันวนส่งกลับ)');
  ok(w.document.getElementById('a').getAttribute('src') === logoOf('love'), 'รูปพระเปลี่ยนตามค่าจากคลาวด์');
  w.setAppearance({ theme: 'light', monk: 'neon' });
  ok(w.getMascotSkin() === 'lucky', 'monk ที่ไม่รู้จักจากคลาวด์ → โชคดี');
  w.setAppearance({ monk: 'work' });
  w.setAppearance({ theme: 'light' });
  ok(w.getMascotSkin() === 'lucky', 'บัญชีเก่าที่ยังไม่มีฟิลด์ monk → โชคดี (หน้าตาเดิม)');
  ok(w.setAppearance(null) === false && w.getMascotSkin() === 'lucky', 'ข้อมูลที่ไม่ใช่ object ถูกปฏิเสธ ไม่แตะสีพระ');
  w.setMascotSkin('work');
  fired = 0;
  w.resetAppearance();
  ok(w.getMascotSkin() === 'lucky' && root_.dataset.skin === 'lucky' && w.localStorage.getItem('myscore-monk-skin') === null, 'resetAppearance กลับเป็นโชคดีและล้างค่าในเครื่อง');
  ok(fired === 0, 'setAppearance / resetAppearance ไม่ส่งเหตุการณ์');

  // ค่าที่ค้างในเครื่อง
  ok(env({ 'myscore-monk-skin': 'default' }).getMascotSkin() === 'lucky', "ค่าเก่า 'default' = โชคดี");
  ok(env({ 'myscore-monk-skin': 'love' }).document.documentElement.dataset.skin === 'love', 'เปิดแอปครั้งใหม่ → ใช้สีที่เลือกไว้ทันที (ก่อนวาดหน้า)');
  ok(env({ 'myscore-monk-skin': 'xyz' }).getMascotSkin() === 'lucky', 'ค่าในเครื่องที่เสีย → โชคดี');

  // theme-color ของแถบสถานะมือถือตามสี --bg (jsdom ไม่ได้โหลด CSS จริง จึงเช็กแค่ว่าโค้ดไม่ทำให้พัง)
  ok(w.document.querySelector('meta[name="theme-color"]').getAttribute('content') !== '', 'แถบสถานะมือถือยังมีค่า');

  const src = read('js/mascot-theme.js');
  ok(!/createElement\(\s*['"]style|insertRule|<style|\.style\./.test(src), 'ไม่เขียน CSS ใน JS (สีอยู่ที่ css/style.css ที่เดียว)');
  ok(!/#[0-9a-fA-F]{6}\b/.test(src), 'ไม่มีรหัสสีในไฟล์ JS');
})();

// ---------- 2) css/style.css ----------
(function css() {
  console.log('css/style.css');
  const css = read('css/style.css');
  const blockOf = (sel) => {
    const i = css.indexOf(sel + ' {');
    if (i < 0) return null;
    const j = css.indexOf('}', i);
    const vars = {};
    css.slice(i, j).replace(/(--[a-z0-9-]+):\s*([^;]+);/g, (_, k, v) => { vars[k] = v.trim(); });
    return vars;
  };
  const skins = IDS.filter(id => id !== 'lucky');
  ok(!css.includes(':root[data-skin="lucky"]'), 'โชคดี = ค่าตั้งต้นของ :root ไม่มีบล็อกซ้ำ');
  skins.forEach(id => {
    const L = blockOf(`:root[data-skin="${id}"]`), D = blockOf(`:root[data-skin="${id}"][data-theme="dark"]`);
    ok(L && D, `${id}: มีบล็อกสีทั้งสว่างและมืด`);
    if (!L || !D) return;
    const missing = Object.keys(L).filter(k => !(k in D));
    ok(missing.length === 0, `${id}: โหมดมืดตั้งตัวแปรครบทุกตัวที่โหมดสว่างตั้ง (ไม่รั่วค่าฝั่งสว่างเข้าโหมดมืด)`, missing);
    const need = ['--bg', '--surface-sunken', '--primary', '--primary-solid', '--primary-dark', '--primary-tint', '--on-primary', '--ink', '--ink-soft', '--border', '--sky1', '--sky2', '--mascot-line'];
    ok(need.every(k => k in L && k in D), `${id}: มีสีหลัก/พื้น/ตัวหนังสือ/ท้องฟ้า/เส้นพระ ครบทั้ง 2 โหมด`, need.filter(k => !(k in L && k in D)));
    ok(['--card', '--surface', '--sidebar-bg'].every(k => k in D), `${id}: โหมดมืดตั้งสีการ์ดและเมนูข้างของตัวเอง`);
    ok(Object.values(L).concat(Object.values(D)).every(v => /^(#[0-9A-Fa-f]{6}|rgba?\([^)]*\))$/.test(v)), `${id}: ค่าสีเป็นรหัสสีล้วน`);
  });
  // ค่าตามรูปตัวอย่าง (ปุ่ม Save · ท้องฟ้า · พื้นหน้า)
  const spec = {
    rich: { L: { '--primary-solid': '#232326', '--sky1': '#FFE57A', '--bg': '#FBF7E4' }, D: { '--primary-solid': '#F5C414', '--bg': '#16150E', '--card': '#232015' } },
    work: { L: { '--primary-solid': '#D9B000', '--sky1': '#DADCDB', '--bg': '#F3F4F2' }, D: { '--primary-solid': '#F0CA1A', '--bg': '#121311', '--card': '#1C1E1A' } },
    love: { L: { '--primary-solid': '#CC4580', '--sky1': '#F8C3D9', '--bg': '#FFF4F8' }, D: { '--primary-solid': '#DF2A72', '--bg': '#160E11', '--card': '#23151A' } },
    free: { L: { '--primary-solid': '#1387B5', '--sky1': '#C8EDEF', '--bg': '#F1FAFA' }, D: { '--primary-solid': '#32A9D7', '--bg': '#0E1616', '--card': '#152323' } },
    joy: { L: { '--primary-solid': '#D4600A', '--sky1': '#BADDF1', '--bg': '#F2F9FD' }, D: { '--primary-solid': '#F27817', '--bg': '#0E1316', '--card': '#151E23' } },
    peace: { L: { '--primary-solid': '#6A3F1F', '--sky1': '#E6CDB3', '--bg': '#FBF6EE' }, D: { '--primary-solid': '#BC7B4E', '--bg': '#16130E', '--card': '#231E15' } },
    health: { L: { '--primary-solid': '#17795E', '--sky1': '#BDEAD7', '--bg': '#F2FAF6' }, D: { '--primary-solid': '#36D3A7', '--bg': '#0E1612', '--card': '#15231C' } },
    'teacher-male': { L: { '--primary-solid': '#2B4A96', '--sky1': '#CBD8F6', '--bg': '#F3F6FD' }, D: { '--primary-solid': '#7C9BEA', '--bg': '#0E111A', '--card': '#171B28' } },
    'teacher-female': { L: { '--primary-solid': '#1F8A82', '--sky1': '#C4EBE5', '--bg': '#F1FAF8' }, D: { '--primary-solid': '#4FC3B8', '--bg': '#0D1615', '--card': '#152221' } },
  };
  skins.forEach(id => {
    const L = blockOf(`:root[data-skin="${id}"]`), D = blockOf(`:root[data-skin="${id}"][data-theme="dark"]`);
    const bad = [];
    Object.entries(spec[id].L).forEach(([k, v]) => { if ((L[k] || '').toUpperCase() !== v) bad.push('L' + k); });
    Object.entries(spec[id].D).forEach(([k, v]) => { if ((D[k] || '').toUpperCase() !== v) bad.push('D' + k); });
    ok(bad.length === 0, `${id}: สีหลักตรงกับรูปตัวอย่าง`, bad);
  });
  // ช่องตัวอย่างสีที่หน้าตั้งค่า (ครึ่งสว่าง/ครึ่งมืด) ต้องตรงกับบล็อกสีของธีมนั้น
  IDS.forEach(id => {
    const L = id === 'lucky' ? blockOf(':root') : blockOf(`:root[data-skin="${id}"]`);
    const D = id === 'lucky' ? blockOf(':root[data-theme="dark"]') : blockOf(`:root[data-skin="${id}"][data-theme="dark"]`);
    const m = css.match(new RegExp(`\\.skin-opt\\[data-skin="${id}"\\] \\{([^}]*)\\}`));
    const pv = {}; if (m) m[1].replace(/(--pv-[a-z0-9]+):\s*([^;]+);/g, (_, k, v) => { pv[k] = v.trim(); });
    const want = { '--pv-l1': L['--sky1'], '--pv-l2': L['--sky2'], '--pv-lp': L['--primary-solid'], '--pv-d1': D['--sky1'], '--pv-d2': D['--sky2'], '--pv-dp': D['--primary-solid'] };
    ok(m && Object.keys(want).every(k => (pv[k] || '').toUpperCase() === want[k].toUpperCase()), `${id}: ช่องตัวอย่างสีในหน้าตั้งค่าตรงกับสีธีม (สว่าง/มืด)`, pv);
  });
  ok(/skin-sw/.test(read('js/app.js')), 'การ์ดสีพระใช้ช่องตัวอย่างครึ่งสว่าง/ครึ่งมืด (.skin-sw)');
  // พระเด้งตอนเลือก · ป้ายติ๊ก · ปุ่มสุ่มสี
  const hop = css.match(/\.skin-opt\.is-picked \.skin-img \{[^}]*animation:[^;}]*\.(\d+)s/);
  ok(hop && Number(hop[1]) <= 25 && /@keyframes skin-hop/.test(css), 'พระเด้งตอนเลือก ใช้เวลาไม่เกิน 250ms', hop && hop[0]);
  ok(/@media \(prefers-reduced-motion: reduce\) \{[^@]*\.skin-opt\.is-picked \.skin-img \{ animation: none; \}/.test(css), 'ปิดอนิเมชันพระเมื่อ prefers-reduced-motion');
  ok(/\.skin-opt\[aria-pressed="true"\]::after \{ content: "✓"/.test(css), 'ช่องที่เลือกมีป้ายติ๊กมุมช่อง');
  ok(/\.skin-grid \{[^}]*grid-auto-flow: column/.test(css) && !/\.skin-rand \{[^}]*grid-column/.test(css), 'แต่ละกลุ่มวางแถวเดียว · ปุ่มสุ่มเป็นช่องท้ายของกลุ่มสุดท้าย');
  const appSrc = read('js/app.js');
  ok(/data-skin-random/.test(appSrc) && /MASCOT_SKIN_IDS\.filter\(id => id !== cur\)/.test(appSrc) && /Math\.random\(\)/.test(appSrc), 'ปุ่มสุ่มสีสุ่มจากสีที่ไม่ใช่สีปัจจุบัน');
  ok(/classList\.add\('is-picked'\)/.test(appSrc) && read('js/core.bundle.js').includes('data-skin-random'), 'เลือกสีแล้วเล่นอนิเมชัน · core.bundle.js สร้างใหม่แล้ว');
  ok(/\.skin-opt\[aria-pressed="true"\]/.test(css) && /\.skin-grid/.test(css), 'มี CSS ของตัวเลือกสีพระที่หน้าตั้งค่า');
  ok(!/\.skin-/.test(read('css/mascot-scroll.css')), 'CSS ตัวเลือกสีพระอยู่ที่ style.css ที่เดียว (ไม่ซ้ำใน mascot-scroll.css)');
})();

// ---------- 3) รูปพระ · ลงทะเบียน · ซิงค์ ----------
(function registry() {
  console.log('assets · sw · rules · auth · หน้าตั้งค่า');
  IDS.forEach(id => ok(exists(logoOf(id)), `มีไฟล์รูป ${logoOf(id)}`));
  const gen = cp.spawnSync('node', ['tools/gen-monk-logos.js', '--check'], { cwd: root, encoding: 'utf8' });
  ok(gen.status === 0, 'รูปพระตรงกับตารางสีใน tools/gen-monk-logos.js', gen.stderr);
  const genT = cp.spawnSync('node', ['tools/gen-teacher-logos.js', '--check'], { cwd: root, encoding: 'utf8' });
  ok(genT.status === 0, 'รูปครูตรงกับตารางสีใน tools/gen-teacher-logos.js', genT.stderr);
  TEACHER_IDS.forEach(id => ok(!/<pattern|stroke="none"|<clipPath/.test(read(logoOf(id))) && /viewBox="0 0 200 200"/.test(read(logoOf(id))), `${id}: รูปเป็น SVG ล้วน กรอบ 200×200 ไม่มีลายจุดแบบพระ`));
  const sw = read('sw.js');
  ok(IDS.every(id => sw.includes(`'${logoOf(id)}'`)), 'sw.js แคชรูปพระครบทุกสี (ใช้ออฟไลน์ได้)');
  ok(sw.includes("'js/mascot-theme.js'"), 'sw.js แคช js/mascot-theme.js');
  const idx = read('index.html');
  ok(/<script src="js\/theme\.js"><\/script>\s*<script src="js\/mascot-theme\.js"><\/script>/.test(idx), 'index.html โหลด mascot-theme.js ต่อจาก theme.js ใน <head>');
  ok((idx.match(/<img[^>]*logo-monk\.svg[^>]*data-mascot-logo/g) || []).length === 3, 'โลโก้ในหน้าจอโหลดแรก หน้าเข้าสู่ระบบ และเมนูข้างสลับตามสีพระ');
  ok(/mascotLogo\(\)/.test(read('js/dashboard.js')) && /data-mascot-logo/.test(read('js/dashboard.js')), 'พระในหน้าแรก (hero) สลับตามสีพระ');
  ok(/mascotLogo\(\)/.test(read('js/app.js')) && /tab-mid-img[^`]*data-mascot-logo/.test(read('js/app.js')), 'ปุ่มพระกลางเมนูล่างสลับตามสีพระ');
  ok(!/src="assets\/icons\/logo-monk\.svg"/.test(read('js/dashboard.js') + read('js/app.js')), 'ไม่มีที่ใดฝังรูปพระสีเดียวในเทมเพลต JS');
  const rules = read('firestore.rules');
  ok(IDS.every(id => rules.includes(`'${id}'`)) && /'monk'/.test(rules), 'firestore.rules รับฟิลด์ monk และรายชื่อสีครบ');
  ok(/monk:\s*a\.monk|\.\.\.\(a\.monk/.test(read('js/auth.js')), 'js/auth.js ส่งสีพระขึ้นบัญชีพร้อมโหมดสี');
  const app = read('js/app.js');
  ok(/skin-opt/.test(app) && /setMascotSkin\(/.test(app) && /aria-pressed/.test(app), 'หน้าตั้งค่า → รูปแบบหน้าเว็บ มีการ์ดเลือกสีพระ');
  ok(read('js/core.bundle.js').includes('skin-opt'), 'core.bundle.js สร้างใหม่แล้ว (มีการ์ดสีพระ)');
  ok(/MASCOT_GROUPS/.test(app) && /skin-group-title/.test(app) && read('js/core.bundle.js').includes('skin-group-title'), 'หน้าตั้งค่าวาดหัวข้อกลุ่ม (BuddhaRhythm · WorkRhythm) จาก MASCOT_GROUPS · core.bundle.js สร้างใหม่แล้ว');
  ok(/skin-group-title/.test(read('css/style.css')) && /--skin-cols/.test(read('css/style.css')), 'มี CSS หัวข้อกลุ่ม + ความกว้างช่องเท่ากันทุกกลุ่ม');
})();

// ---------- 4) ชื่อกลาง: โค้ดไม่ผูกกับตัวละคร (เพิ่มคน/สัตว์ได้โดยไม่ต้องเปลี่ยนชื่ออีก) ----------
(function naming() {
  console.log('naming');
  const w = env();
  ok(typeof w.mascotAltText === 'function' && /\S/.test(w.mascotAltText()), 'มี mascotAltText() — คำอธิบายรูปมาสคอตอยู่ที่ไฟล์ธีมที่เดียว');
  ok(/alt="\$\{mascotAlt\(\)\}"/.test(read('js/dashboard.js')) && !/alt="พระยิ้ม/.test(read('js/dashboard.js')), 'hero ใช้ mascotAlt() ไม่ฝังคำอธิบายรูปในเทมเพลต');
  // ตัดของที่ "ตั้งใจเก็บชื่อ monk" ออกก่อน: คีย์ localStorage · ชื่อไฟล์รูปพระ · ฟิลด์ที่เก็บในบัญชี (a.monk / monk: / 'monk')
  const strip = (t) => t.replace(/myscore-monk-skin|logo-monk[\w.\-<>*]*|gen-monk-logos(\.js)?|\ba\.monk\b|\bmonk:|'monk'/g, '');
  const leak = /monk[-_A-Z]|[a-z]Monk|MONK_|--monk|data-monk|\.monk-|monk-(scroll|theme)/;
  const watch = fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js') && f !== 'core.bundle.js').map(f => 'js/' + f)
    .concat(['css/style.css', 'css/mascot-scroll.css', 'index.html', 'sw.js']);
  const bad = watch.filter(f => leak.test(strip(read(f))));
  ok(bad.length === 0, 'ไม่มีชื่อ/คลาส/ตัวแปรที่ผูกกับตัวละครหลงเหลือ (ยกเว้นคีย์ข้อมูลและชื่อไฟล์รูปพระ)', bad);
  ok(!leak.test(strip(read('js/core.bundle.js'))), 'core.bundle.js ไม่มีชื่อเดิมหลงเหลือ');
  ok(!/hero-cat|--cat\b/.test(read('css/style.css') + read('js/dashboard.js') + read('css/mascot-scroll.css')), 'hero ใช้ชื่อ hero-mascot / --mascot-size (ไม่ใช่ cat)');
})();

// ---------- 5) ตัวโหลด/หน้าจอโหลด: ใช้มาสคอตตามธีม (ไม่ใช่แมว) ----------
(function loaders() {
  console.log('loaders');
  const idx = read('index.html'), utils = read('js/utils.js'), css = read('css/style.css');
  ok(/<img[^>]*class="al-mascot"[^>]*data-mascot-logo/.test(idx), 'หน้าจอโหลดแรก: รูปพระติด data-mascot-logo (สลับตามสีธีม)');
  ok(!/filter:\s*invert/.test(idx), 'หน้าจอโหลดแรก: ไม่กลับสีรูป (พระมีสีของตัวเอง ทั้งโหมดสว่าง/มืด)');
  ok(/class="loader-mascot"[^`]*\$\{mascotLogo\(\)\}[^`]*data-mascot-logo/.test(utils), 'showLoading: วาดพระด้วย mascotLogo() + data-mascot-logo (ไม่ฝังรูปตายตัว)');
  ok(/kind === 'mascot-sm'/.test(utils) && /\.loader-sm \.loader-mascot/.test(css), 'ชนิด mascot-sm ใช้ขนาดเล็กตามเดิม');
  const callers = fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js') && f !== 'core.bundle.js').map(f => read('js/' + f)).join('\n');
  ok(!/showLoading\('cat/.test(callers), 'ไม่มีหน้าไหนเรียกตัวโหลดชนิด cat/cat-sm แล้ว');
  ok(!/head-cat|loader-cat|al-cat/.test(idx + utils + css + read('sw.js') + read('js/core.bundle.js')), 'ไม่มีรูป/คลาสแมวเหลือในโค้ดและแคช');
  ok(/\.loader-mascot[^}]*animation: loader-bob/.test(css) && /\.loader, \.loader-mascot, \.loader-dots i/.test(css), 'พระโยกหัวเหมือนเดิม และปิดอนิเมชันเมื่อผู้ใช้ตั้งลดการเคลื่อนไหว');
})();

console.log(`\n${pass} ผ่าน · ${fail} ไม่ผ่าน`);
process.exit(fail ? 1 : 0);
