// ทดสอบอารมณ์มาสคอตหน้าแรก (js/dashboard.js heroState.stat / heroMood / HERO_TIPS + css/style.css [data-mood])
//   ห่วง (ค้างเยอะ) · ดีใจ (ครบทุกห้อง) · พัก (ไม่มีคาบ / พักเที่ยง) · ข้อความตามเวลา · ข้อความประจำวันตามกลุ่มมาสคอต · ภาพ CSS ครบและเคารพ reduced-motion
// วิธีรัน: node tests/hero-mood.test.js   (หรือ npm run test:mood)
const fs = require('fs'), vm = require('vm'), path = require('path');
let pass = 0, fail = 0;
const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m + (!c && x !== undefined ? ' ' + JSON.stringify(x) : '')); };
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const dash = R('js/dashboard.js'), css = R('css/style.css');
const cut = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to));

const ctx = { escapeHtml: s => String(s) };
vm.createContext(ctx);
vm.runInContext(cut(dash, 'function roomTone', '// สีประจำวิชา') + `
function ttMin(t) { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; }
function ttLayoutDay(entries, day) {
  const starts = new Map();
  entries.filter(e => e.day === day).sort((a, b) => a.period - b.period).forEach(e => starts.set(e.period, e));
  return starts;
}
this.__t = { heroState, heroMood, heroMascotGroup, HERO_TIPS, HERO_LUNCH };`, ctx);
const T = ctx.__t;

const card = (id, state, progress = 50) => ({ courseId: 'c' + id, sectionId: 's' + id, courseName: 'วิชา', level: 'ม.2', room: String(id), studentCount: 30, progress, state });
const periods = Array.from({ length: 8 }, (_, i) => ({ start: `${String(8 + i).padStart(2, '0')}:00`, end: `${String(8 + i).padStart(2, '0')}:50` }));
const E = (day, period, id) => ({ day, period, span: 1, kind: 'class', courseId: 'c' + id, cls: 'ม.2/' + id });
// วันพฤหัส (getDay=4): สอนห้อง 1-4 คาบ 0-3 (08:00-11:50)
const sched = { periods, entries: [1, 2, 3, 4].map((id, i) => E(4, i, id)) };
const at = (h, m = 0) => new Date(2026, 11, 3, h, m);   // พฤหัส 3 ธ.ค. 2026
const mood = (cards, tt, now, group) => { const s = T.heroState(cards, tt, now.getDay(), now); return T.heroMood(s, now.getDay(), now, group); };

console.log('ห่วง: ห้องค้างเยอะ');
const lateCards = [card(1, 'partial'), card(2, 'partial'), card(3, 'partial'), card(4, 'complete', 100)];
let m = mood(lateCards, sched, at(9));
ok(m.mood === 'worry', 'ค้าง 3 ห้อง → ห่วง', m);
m = mood([card(1, 'partial'), card(2, 'partial'), card(3, 'complete', 100), card(4, 'complete', 100)], sched, at(9));
ok(m.mood === 'worry', 'ค้าง 2 จาก 4 ห้อง (ครึ่งหนึ่ง) → ห่วง', m.mood);
m = mood([card(1, 'partial'), card(2, 'complete', 100), card(3, 'complete', 100), card(4, 'complete', 100)], sched, at(9));
ok(m.mood === '', 'ค้างแค่ 1 ห้อง → ปกติ (ไม่ตื่นตูม)', m.mood);

console.log('ดีใจ: ครบทุกห้อง');
const doneCards = [1, 2, 3, 4].map(i => card(i, 'complete', 100));
m = mood(doneCards, sched, at(9));
ok(m.mood === 'joy' && m.lines[0].includes('บันทึกคะแนนครบ'), 'ครบทุกห้อง → ดีใจ + ข้อความสถานะ', m);
m = mood(doneCards.map(c => ({ ...c, studentCount: 0 })), sched, at(9));
ok(m.mood === '', 'ไม่มีห้องที่ต้องบันทึก (ไม่มีนักเรียน) → ไม่ฉลองลอยๆ', m.mood);

console.log('พัก: วันไม่มีคาบ / พักเที่ยง');
m = mood(lateCards, sched, new Date(2026, 11, 2, 9));   // พุธ: ตารางมีแต่ไม่มีคาบ
ok(m.mood === 'rest' && m.lines[0].includes('ไม่มีคาบสอน'), 'วันไม่มีคาบ → พัก (ชนะแม้ห้องค้าง เพราะวันนี้ไม่ต้องทำอะไร)', m);
m = mood([card(1, 'partial'), card(2, 'complete', 100), card(3, 'complete', 100), card(4, 'complete', 100)], sched, at(12, 10));
ok(m.mood === 'rest' && m.lines[0] === 'พักทานข้าวก่อนนะ', 'พักเที่ยง 12:10 → พัก + "พักทานข้าวก่อนนะ" เป็นข้อความแรก', m);
m = mood(lateCards, sched, at(12, 10));
ok(m.mood === 'worry' && m.lines[0] === 'พักทานข้าวก่อนนะ', 'พักเที่ยงแต่ห้องค้างเยอะ → ยังห่วง แต่ข้อความแรกยังชวนไปกินข้าว', m);
ok(mood(doneCards, sched, at(11, 29)).lines[0] !== 'พักทานข้าวก่อนนะ' && mood(doneCards, sched, at(13, 0)).lines[0] !== 'พักทานข้าวก่อนนะ', 'ช่วงพักเที่ยง = 11:30 ถึงก่อน 13:00');

console.log('เลิกคาบสุดท้าย');
m = mood([card(1, 'partial'), card(2, 'complete', 100), card(3, 'complete', 100), card(4, 'complete', 100)], sched, at(15));
ok(m.lines[0].startsWith('วันนี้เก่งมาก'), 'หลังคาบสุดท้ายจบ (15:00) → "วันนี้เก่งมาก…"', m.lines);
m = mood([card(1, 'partial'), card(2, 'complete', 100), card(3, 'complete', 100), card(4, 'complete', 100)], sched, at(10));
ok(!m.lines[0].startsWith('วันนี้เก่งมาก'), 'ระหว่างวันที่ยังมีคาบเหลือ ไม่พูดว่าเก่งมาก', m.lines[0]);

console.log('วันอื่นที่ไม่ใช่วันนี้ / ไม่มีตารางสอน');
const s2 = T.heroState(doneCards, sched, 1, at(9));
const o = T.heroMood(s2, 1, at(9), 'buddharhythm');
ok(o.mood === '' && o.lines.length === 1, 'ดูวันอื่นในตารางสอน → ปกติ ไม่มีอารมณ์/ข้อความตามเวลา', o);
m = mood(lateCards, null, at(9));
ok(m.mood === 'worry', 'ไม่มีตารางสอน ใช้จำนวนห้องค้างทั้งหมดตัดสินได้', m.mood);
ok(mood([], null, at(9)).mood === '', 'ไม่มีห้องเลย → ปกติ');

console.log('ข้อความประจำวันตามกลุ่มมาสคอต');
const b = mood(doneCards, sched, at(9), 'buddharhythm'), w = mood(doneCards, sched, at(9), 'workrhythm');
const last = x => x.lines[x.lines.length - 1];
ok(T.HERO_TIPS.buddharhythm.includes(last(b)) && /^(ธรรมะวันนี้|กำลังใจวันนี้)/.test(last(b)), 'BuddhaRhythm → ธรรมะ/กำลังใจ', last(b));
ok(T.HERO_TIPS.workrhythm.includes(last(w)) && /^(ไอเดียเปิดคาบ|กิจกรรมสั้นๆ|ปิดคาบ)/.test(last(w)), 'WorkRhythm → ไอเดียเปิดคาบ/กิจกรรมสั้นๆ', last(w));
ok(last(mood(doneCards, sched, at(9), 'ไม่รู้จัก')) === last(b), 'กลุ่มที่ไม่รู้จัก → ใช้ชุดของ BuddhaRhythm');
ok(last(mood(doneCards, sched, at(9, 5), 'workrhythm')) === last(w) && last(mood(doneCards, sched, at(14, 30), 'workrhythm')) === last(w), 'วันเดียวกัน ข้อความประจำวันเหมือนเดิมทั้งวัน (ไม่สุ่ม)');
const days = Array.from({ length: T.HERO_TIPS.workrhythm.length }, (_, i) => last(mood(doneCards, sched, new Date(2026, 11, 3 + i, 9), 'workrhythm')));
ok(new Set(days).size === T.HERO_TIPS.workrhythm.length, 'วันถัดๆ ไปเปลี่ยนข้อความ วนครบทุกข้อก่อนซ้ำ');
ok(Object.values(T.HERO_TIPS).every(a => a.length >= 7 && new Set(a).size === a.length && a.every(t => t.length <= 70)), 'แต่ละกลุ่มมี ≥7 ข้อ ไม่ซ้ำ และสั้นพอใส่กรอบคำพูด (≤70 ตัวอักษร)');
const skinCtx = (skin, group) => { const c = { MASCOT_SKINS: { [skin]: { group } }, getMascotSkin: () => skin }; vm.createContext(c); return vm.runInContext('(' + T.heroMascotGroup.toString() + ')()', c); };
ok(skinCtx('teacher-male', 'workrhythm') === 'workrhythm' && skinCtx('rich', 'buddharhythm') === 'buddharhythm', 'อ่านกลุ่มจากมาสคอตที่เลือก (ครู → WorkRhythm · พระ → BuddhaRhythm)');
ok(T.heroMascotGroup() === 'buddharhythm', 'ยังไม่มีธีมโหลด → BuddhaRhythm (ค่าตั้งต้น)');

console.log('มาร์กอัป + การต่อสาย');
ok(/<div class="hero-sky" data-mood="\$\{hm\.mood\}">/.test(dash), 'พื้นท้องฟ้ามี data-mood');
ok(dash.includes('id="hero-mascot"') && dash.includes('HERO_MASCOT_FX_HTML') && dash.includes('HERO_FX_HTML'), 'มาสคอตมี id + ตัวประกอบ (เหงื่อ · ถ้วยชา · คอนเฟตติ)');
ok(/hm-drop d1/.test(dash) && /hm-cup/.test(dash) && /'<i><\/i>'\.repeat\(12\)/.test(dash), 'ตัวประกอบครบ: หยดเหงื่อ 2 · ถ้วยชา · คอนเฟตติ 12 ชิ้น');
ok(/getElementById\('hero-mascot'\)\?\.addEventListener\('click'/.test(dash), 'แตะมาสคอต = ข้อความถัดไป');
ok(/clearInterval\(heroMsgTimer\)/.test(dash) && /document\.hidden/.test(dash) && /!document\.getElementById\('hero-say'\)/.test(dash), 'ตัวหมุนข้อความ: ล้างก่อนตั้งใหม่ · หยุดตอนแท็บซ่อน · เลิกเองเมื่อออกจากหน้าแรก');
ok(!/<style|createElement\('style'\)|\.style\./.test(cut(dash, 'const HERO_FX_HTML', 'function buildRoomsHtml')), 'ไม่มี CSS ใน JS (ตามกฎโปรเจกต์)');

console.log('CSS');
const rules = css.slice(css.indexOf('/* อารมณ์มาสคอตหน้าแรก'), css.indexOf('@media (max-width: 640px) {\n  .hero-top'));
ok(rules.length > 500, 'มีบล็อกอารมณ์มาสคอตใน css/style.css');
['worry', 'joy', 'rest'].forEach(k => ok(rules.includes(`[data-mood="${k}"]`), `มีสไตล์อารมณ์ ${k}`));
ok(!/#[0-9a-fA-F]{3,8}\b/.test(rules) && !/rgba?\(/.test(rules), 'ใช้ var(--…) ล้วน ไม่มีรหัสสีตรงๆ (โหมดมืดทำงาน)');
ok(!/!important/.test(rules), 'ไม่ใช้ !important');
const anim = rules.slice(rules.indexOf('@media (prefers-reduced-motion: no-preference)'));
ok(/@keyframes hm-droop/.test(anim) && /@keyframes hm-fall/.test(anim) && /@keyframes hm-steam/.test(anim) && /@keyframes hm-breathe/.test(anim) && /@keyframes hm-drip/.test(anim), 'แอนิเมชันทั้งหมดอยู่ใน prefers-reduced-motion: no-preference');
ok(!/animation\s*:/.test(rules.slice(0, rules.indexOf('@media (prefers-reduced-motion: no-preference)'))), 'นอกบล็อกนั้นไม่มี animation เลย → ลดการเคลื่อนไหวแล้วเป็นภาพนิ่ง');
ok(/\.hero-fx i \{[^}]*display: none/.test(rules) && /\.hm-cup i \{[^}]*display: none/.test(rules), 'ลดการเคลื่อนไหว: คอนเฟตติกับไอชาซ่อน (ไม่ค้างเป็นจุดนิ่ง)');
ok(/\.hero-mascot\.is-clickable \{[^}]*-webkit-tap-highlight-color: transparent/.test(rules), 'แตะมาสคอตบนมือถือ: ไม่มีกรอบฟ้า');
ok(/\.hero-mascot\.is-picked \{[^}]*animation: hero-hop/.test(anim) && /@keyframes hero-hop[\s\S]*?translateX\(-50%\) scale\(1\.12, \.86\)/.test(anim), 'แตะมาสคอต: เด้งยืด-บีบแบบเดียวกับหน้าเลือกธีม (อยู่ใน no-preference → ลดการเคลื่อนไหวแล้วไม่เด้ง) และคงตำแหน่งกึ่งกลาง');
ok(/classList\.remove\('is-picked'\)[^;]*;\s*void m\.offsetWidth;\s*m\.classList\.add\('is-picked'\)/.test(dash) && /e\.target === m/.test(dash), 'JS เล่นเด้งใหม่ได้ทุกครั้งที่กดรัว และปิดเมื่อจบ (ไม่สนแอนิเมชันของตัวประกอบข้างใน)');
ok(/\.hero-fx \{[^}]*pointer-events: none/.test(rules), 'ชั้นคอนเฟตติไม่บังการกด');
ok(fs.readFileSync(path.join(__dirname, '..', 'css/style.min.css'), 'utf8').includes('hm-fall'), 'style.min.css สร้างใหม่แล้ว');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
