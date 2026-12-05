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
this.__t = { heroState, heroMood, heroMascotGroup, heroTimeSlot, heroSpecialDay, heroCalcDays, HERO_SPECIAL, HERO_TIPS, HERO_LUNCH };`, ctx);
const T = ctx.__t;

const card = (id, state, progress = 50) => ({ courseId: 'c' + id, sectionId: 's' + id, courseName: 'วิชา', level: 'ม.2', room: String(id), studentCount: 30, progress, state });
const periods = Array.from({ length: 8 }, (_, i) => ({ start: `${String(8 + i).padStart(2, '0')}:00`, end: `${String(8 + i).padStart(2, '0')}:50` }));
const E = (day, period, id) => ({ day, period, span: 1, kind: 'class', courseId: 'c' + id, cls: 'ม.2/' + id });
// วันพฤหัส (getDay=4): สอนห้อง 1-4 คาบ 0-3 (08:00-11:50)
const sched = { periods, entries: [1, 2, 3, 4].map((id, i) => E(4, i, id)) };
const at = (h, m = 0) => new Date(2026, 11, 3, h, m);   // พฤหัส 3 ธ.ค. 2026
const mood = (cards, tt, now, group, opts) => { const s = T.heroState(cards, tt, now.getDay(), now); return T.heroMood(s, now.getDay(), now, group, opts); };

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
m = mood(doneCards, sched, at(9), undefined, { savedToday: true });
ok(m.mood === 'joy' && m.lines[0].includes('บันทึกคะแนนครบ'), 'ครบทุกห้อง + วันนี้เพิ่งบันทึก → ดีใจ + ข้อความสถานะ', m);
ok(mood(doneCards, sched, at(9)).mood === '', 'ครบมาตั้งแต่เมื่อวาน ยังไม่ได้ทำอะไรวันนี้ → ปกติ (ไม่ฉลองลอยๆ)');
ok(mood(doneCards, sched, at(15)).mood === 'joy', 'คาบวันนี้จบหมดแล้ว + ครบทุกห้อง → ดีใจ แม้ไม่มีการบันทึกวันนี้');
ok(mood(doneCards, sched, at(10), undefined, { savedToday: false }).mood === '', 'คาบยังไม่จบและไม่ได้บันทึกวันนี้ → ไม่ดีใจ');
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
ok(/<div class="hero-sky" data-mood="\$\{hm\.mood\}"\$\{heroWxAttrs\(\)\}>/.test(dash), 'พื้นท้องฟ้ามี data-mood + data-wx/data-drink ตามอากาศ');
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


console.log('ตัวประกอบตามอากาศ (ร่ม · ชานมเย็น/ถ้วยชาร้อน · กองใบงาน)');
const wctx = {};
vm.createContext(wctx);
vm.runInContext(cut(dash, 'function wxSky', 'function loadWeather') + '\n' + cut(dash, 'const HERO_COOL_C', 'function buildHeroHtml') + `
this.__w = { heroWxFrom, heroWxApply, heroWxAttrs, setWx: v => { heroWx = v; }, HERO_COOL_C, HERO_HOT_C };`, wctx);
const W = wctx.__w;
const sky = () => { const a = {}; return { a, setAttribute: (k, v) => { a[k] = v; }, removeAttribute: k => { delete a[k]; } }; };
ok(W.heroWxFrom({ weather_code: 61, is_day: 1, apparent_temperature: 30 }).rain === true, 'ฝนตก (รหัส 61) → data-wx=rain (ร่ม)');
ok(W.heroWxFrom({ weather_code: 95, is_day: 1, apparent_temperature: 30 }).rain === true, 'พายุฝน (รหัส 95) → ร่ม');
ok(W.heroWxFrom({ weather_code: 0, is_day: 1, apparent_temperature: 30 }).rain === false, 'ฟ้าใส → ไม่มีร่ม');
ok(W.heroWxFrom({ weather_code: 0, is_day: 1, apparent_temperature: W.HERO_COOL_C - 0.1 }).hotDrink === true, 'รู้สึกเย็นกว่าเกณฑ์ → ถ้วยชาร้อน');
ok(W.heroWxFrom({ weather_code: 0, is_day: 1, apparent_temperature: W.HERO_COOL_C }).hotDrink === false, 'เท่ากับเกณฑ์ → ยังเป็นชานมเย็น');
ok(W.heroWxFrom({ weather_code: 0, is_day: 1 }).hotDrink === false, 'ไม่มีค่าอุณหภูมิ (NaN) → ชานมเย็น ไม่ใช่ชาร้อน');
W.setWx({ rain: false, hotDrink: false });
ok(W.heroWxAttrs() === '', 'ไม่มีข้อมูลอากาศ/อากาศปกติ → ไม่มี attribute เพิ่ม (ชานมเย็นเป็นค่าตั้งต้น)');
W.setWx({ rain: true, hotDrink: true });
ok(W.heroWxAttrs() === ' data-wx="rain" data-drink="hot"', 'ฝน + หนาว → ใส่ทั้งสอง attribute');
const sk = sky(); W.heroWxApply(sk);
ok(sk.a['data-wx'] === 'rain' && sk.a['data-drink'] === 'hot', 'heroWxApply ใส่ attribute บน .hero-sky ที่วาดไว้แล้ว');
W.setWx({ rain: false, hotDrink: false }); W.heroWxApply(sk);
ok(!('data-wx' in sk.a) && !('data-drink' in sk.a), 'อากาศเปลี่ยน → เอา attribute ออก (ไม่ค้าง)');
ok(W.heroWxApply(null) === undefined, 'ไม่มี .hero-sky (ออกจากหน้าแรกแล้ว) → ไม่ error');
ok(/heroWeather\(\);/.test(dash) && /loadWeather\(\)\.then\(w => \{\s*heroWx = heroWxFrom\(w\)/.test(dash), 'initWeather แล้วเรียก heroWeather() · ใช้ loadWeather ตัวเดียวกัน (แคช ไม่ยิงซ้ำ)');
ok(/class="hm-papers"><b><\/b><b><\/b><b><\/b>/.test(dash) && /class="hm-glass"><i><\/i><i><\/i>/.test(dash) && /class="hm-umb"/.test(dash), 'มาร์กอัปตัวประกอบใหม่ครบ: กองใบงาน 3 · ชานมเย็น (ไข่มุก/น้ำแข็ง) · ร่ม');
ok(rules.includes('[data-wx="rain"] .hm-umb') && rules.includes('[data-mood="worry"] .hm-papers') && rules.includes(':not([data-drink="hot"]) .hm-glass') && rules.includes('[data-drink="hot"] .hm-cup'), 'CSS ครบ: ร่ม · กองใบงาน · ชานมเย็น (ค่าตั้งต้น) · ถ้วยชาร้อน');
ok(/\.hm-drop, \.hm-cup, \.hm-glass, \.hm-papers, \.hm-umb \{ display: none; \}/.test(rules), 'ตัวประกอบทั้งหมดซ่อนเป็นค่าตั้งต้น (โผล่เฉพาะตอน data-* ตรงเงื่อนไข)');
ok(/\.hm-cup i \{[^}]*display: none/.test(rules) && /\[data-drink="hot"\] \.hm-cup i \{ display: block; animation: hm-steam/.test(anim), 'ไอชาโชว์เฉพาะตอนถ้วยชาร้อน และเฉพาะโหมดไม่ลดการเคลื่อนไหว');
ok(/@keyframes hm-paper-float/.test(anim) && /@keyframes hm-umb-sway/.test(anim) && !/animation\s*:[^;]*hm-(paper|umb)/.test(rules.slice(0, rules.indexOf('@media (prefers-reduced-motion: no-preference)'))), 'แอนิเมชันกองใบงาน/ร่มอยู่ใน no-preference เท่านั้น');
ok(fs.readFileSync(path.join(__dirname, '..', 'css/style.min.css'), 'utf8').includes('hm-umb') && fs.readFileSync(path.join(__dirname, '..', 'js/core.bundle.js'), 'utf8').includes('heroWxFrom'), 'style.min.css + core.bundle.js สร้างใหม่แล้วและมีตัวประกอบตามอากาศ');

console.log('ช่วงเวลา (data-time): เช้า · เย็นหลังเลิกคาบสุดท้าย · ดึก');
const slot = (cards, tt, now) => mood(cards, tt, now).time;
ok(slot(doneCards, sched, at(4, 59)) === 'night' && slot(doneCards, sched, at(5)) === 'morning', 'ก่อน 05:00 = ดึก · 05:00 = เช้า');
ok(slot(doneCards, sched, at(8, 59)) === 'morning' && slot(doneCards, sched, at(9)) === '', 'เช้า = 05:00–08:59 · 09:00 เป็นต้นไปไม่มีของประกอบ');
ok(slot(doneCards, sched, at(13)) === '' && slot(doneCards, sched, at(14, 59)) === '', 'หลังเที่ยง ก่อน 15:00 → ไม่มี (แม้คาบสุดท้ายจบตั้งแต่ 11:50)');
ok(slot(doneCards, sched, at(15)) === 'evening' && slot(doneCards, sched, at(20, 59)) === 'evening', 'หลังเลิกคาบสุดท้าย + ตั้งแต่ 15:00 ถึง 20:59 → เย็น (กระเป๋า)');
ok(slot(doneCards, sched, at(21)) === 'night' && slot(doneCards, sched, at(23, 30)) === 'night' && slot(doneCards, sched, at(0, 10)) === 'night', '21:00–04:59 → ดึก (หมวกนอน + Zzz)');
const sched2 = { periods, entries: [E(4, 7, 1)] };                                    // วันนี้สอนถึง 15:50
ok(slot(doneCards, sched2, at(15, 30)) === '' && slot(doneCards, sched2, at(15, 50)) === 'evening', 'ยังมีคาบเหลือ (จบ 15:50) → ยังไม่ใช่เย็น · จบแล้วค่อยเป็นเย็น');
ok(slot(doneCards, { periods, entries: [] }, at(15, 30)) === '' && slot(doneCards, { periods, entries: [] }, at(16, 30)) === 'evening', 'ไม่มีคาบวันนี้ → ใช้นาฬิกา: เย็นตั้งแต่ 16:30');
ok(slot(doneCards, null, at(15, 30)) === '' && slot(doneCards, null, at(17)) === 'evening', 'ไม่มีตารางสอน → ใช้นาฬิกา: เย็นตั้งแต่ 16:30');
ok(T.heroMood(T.heroState(doneCards, sched, 1, at(5)), 1, at(5), 'buddharhythm').time === '', 'ดูวันอื่นในตารางสอน → ไม่มีของประกอบตามเวลา');

console.log('วันสำคัญ (data-day): ตารางวันที่ล้วนๆ');
const dayOf = (y, m, d) => T.heroSpecialDay(new Date(y, m - 1, d, 9));
ok(dayOf(2027, 1, 16) === 'teacher' && dayOf(2027, 1, 15) === '' && dayOf(2027, 1, 17) === '', 'วันครู 16 ม.ค. (ทุกปี) วันเดียว');
ok(dayOf(2026, 4, 13) === 'songkran' && dayOf(2026, 4, 15) === 'songkran' && dayOf(2026, 4, 12) === '' && dayOf(2026, 4, 16) === '', 'สงกรานต์ 13–15 เม.ย.');
ok(dayOf(2026, 12, 31) === 'newyear' && dayOf(2027, 1, 1) === 'newyear' && dayOf(2027, 1, 2) === 'newyear' && dayOf(2027, 1, 3) === '' && dayOf(2026, 12, 30) === '', 'ปีใหม่ 31 ธ.ค.–2 ม.ค. (ข้ามปี)');
ok(dayOf(2026, 11, 24) === 'loykrathong' && dayOf(2026, 11, 23) === '' && dayOf(2027, 11, 24) === '', 'ลอยกระทง: ผูกกับปี (วันที่ขยับ) — ปีอื่นไม่ติดมาด้วย');
ok(dayOf(2027, 11, 13) === 'loykrathong' && dayOf(2027, 11, 14) === 'loykrathong', 'ลอยกระทง: ใส่ช่วงหลายวันได้');
ok(dayOf(2026, 6, 11) === 'waikru' && dayOf(2027, 6, 10) === 'waikru' && dayOf(2026, 6, 12) === '', 'วันไหว้ครู: วันพฤหัสที่ 2 ของมิถุนายน (ตามตาราง)');
ok(dayOf(2026, 12, 6) === '' && dayOf(2026, 3, 3) === '' && dayOf(2026, 12, 24) === '', 'วันธรรมดา → ไม่มี');
ok(T.HERO_SPECIAL.every(r => /^(\d{4}-)?\d\d-\d\d$/.test(r[1]) && (!r[2] || /^(\d{4}-)?\d\d-\d\d$/.test(r[2])) && (r[1].length === (r[2] || r[1]).length)), 'ทุกแถวในตารางรูปแบบถูก (MM-DD หรือ YYYY-MM-DD ไม่ปนกันในแถวเดียว)');
ok(T.HERO_SPECIAL.filter(r => r[0] === 'waikru').every(r => new Date(r[1]).getDay() === 4), 'ทุกวันไหว้ครูในตารางตรงกับวันพฤหัส');
const sDay = T.heroState(doneCards, sched, 5, new Date(2027, 0, 1, 9));
ok(T.heroMood(sDay, 5, new Date(2027, 0, 1, 9), 'buddharhythm').day === 'newyear' && T.heroMood(T.heroState(doneCards, sched, 1, new Date(2027, 0, 1, 9)), 1, new Date(2027, 0, 1, 9), 'buddharhythm').day === '', 'ปีใหม่ (ศุกร์ 1 ม.ค.) ติดเมื่อดู "วันนี้" · ดูวันอื่นในตาราง → ไม่ติด');
ok(!/new Date\(\)\.getFullYear|fetch\(/.test(cut(dash, 'const HERO_SPECIAL', 'function heroMood')), 'วันสำคัญไม่ใช้ข้อมูลภายนอก (ไม่มี fetch)');

console.log('อากาศร้อน (data-heat) + ผ้าพันคอ (data-drink)');
ok(W.HERO_HOT_C === 35, 'เกณฑ์ร้อน = รู้สึกเหมือน 35°C');
ok(W.heroWxFrom({ weather_code: 0, is_day: 1, apparent_temperature: 35 }).hot === true && W.heroWxFrom({ weather_code: 0, is_day: 1, apparent_temperature: 34.9 }).hot === false, '≥ 35 → ร้อน · 34.9 → ไม่ร้อน (ใช้ apparent_temperature ตัวเดิม)');
ok(W.heroWxFrom({ weather_code: 0, is_day: 1 }).hot === false && W.heroWxFrom({ weather_code: 0, is_day: 1, apparent_temperature: 36 }).hotDrink === false, 'ไม่มีค่าอุณหภูมิ → ไม่ร้อน · ร้อนแล้วไม่ใช่ถ้วยชาร้อน (ไม่ขัดกัน)');
W.setWx({ rain: false, hotDrink: false, hot: true });
ok(W.heroWxAttrs() === ' data-heat="hot"', 'ร้อน → data-heat="hot"');
const sk2 = sky(); W.heroWxApply(sk2);
ok(sk2.a['data-heat'] === 'hot', 'heroWxApply ใส่ data-heat');
W.setWx({ rain: false, hotDrink: false, hot: false }); W.heroWxApply(sk2);
ok(!('data-heat' in sk2.a), 'อากาศคลาย → เอา data-heat ออก');
ok(/loadWeather\(\)\.then\(w => \{\s*heroWx = heroWxFrom\(w\)/.test(dash) && !/open-meteo/.test(cut(dash, 'const HERO_COOL_C', 'function buildHeroHtml')), 'ใช้ loadWeather ตัวเดิม ไม่ยิง API เพิ่ม');

console.log('มาร์กอัป + CSS ของตัวประกอบใหม่');
['hm-sun', 'hm-hat', 'hm-zz', 'hm-fan', 'hm-shades', 'hm-scarf', 'hm-day'].forEach(k => ok(dash.includes(`class="${k}"`), `มาร์กอัปมี ${k}`));
ok(/\.hm-sun, \.hm-hat, \.hm-zz, \.hm-fan, \.hm-shades, \.hm-scarf, \.hm-day \{ display: none; \}/.test(rules), 'ตัวประกอบใหม่ซ่อนเป็นค่าตั้งต้น');
['[data-time="morning"] .hm-sun', '[data-time="night"] .hm-hat', '[data-time="night"] .hm-zz', '[data-heat="hot"]:not([data-time="night"]) .hm-shades', '[data-heat="hot"][data-time="night"] .hm-fan', '[data-drink="hot"] .hm-scarf'].forEach(k => ok(rules.includes(k), `CSS: ${k}`));
['teacher', 'waikru', 'songkran', 'loykrathong', 'newyear'].forEach(k => ok(rules.includes(`[data-day="${k}"] .hm-day`), `CSS วันสำคัญ: ${k}`));
ok(rules.includes('[data-day="newyear"] .hm-hat, .hero-sky[data-day="christmas"] .hm-hat { display: none; }'), 'ปีใหม่: หมวกปาร์ตี้แทนหมวกนอน');
ok(/@keyframes hm-sun-spin/.test(anim) && /@keyframes hm-zz/.test(anim) && /@keyframes hm-fan/.test(anim), 'แอนิเมชันใหม่อยู่ใน no-preference (ลดการเคลื่อนไหว = ภาพนิ่ง Zzz ยังอยู่)');
ok(!/\.hm-zz[^{]*\{[^}]*display: none/.test(anim), 'ลดการเคลื่อนไหว: Zzz ไม่หายไป');
ok(/heroDraw[\s\S]*?setAttribute\('data-mood', m\.mood\)[\s\S]*?data-time[\s\S]*?data-day/.test(dash) || /\['data-time', m\.time\], \['data-day', m\.day\]/.test(dash), 'heroDraw อัปเดต data-time / data-day ทุกครั้งที่วาดใหม่');
const minCss = fs.readFileSync(path.join(__dirname, '..', 'css/style.min.css'), 'utf8'), bundle = fs.readFileSync(path.join(__dirname, '..', 'js/core.bundle.js'), 'utf8');
ok(minCss.includes('hm-scarf') && minCss.includes('hm-sun-spin') && bundle.includes('heroSpecialDay') && bundle.includes('data-heat'), 'style.min.css + core.bundle.js สร้างใหม่แล้ว');

console.log('วันสำคัญชุดที่ 2: พ่อ · แม่ · ภาษาไทย · วิทยาศาสตร์ · เด็ก · คริสต์มาส');
ok(dayOf(2026, 12, 5) === 'fathers' && dayOf(2027, 12, 5) === 'fathers' && dayOf(2026, 12, 4) === '', 'วันพ่อ 5 ธ.ค. ทุกปี');
ok(dayOf(2027, 8, 12) === 'mothers' && dayOf(2027, 8, 13) === '', 'วันแม่ 12 ส.ค. ทุกปี');
ok(dayOf(2027, 7, 29) === 'thai' && dayOf(2027, 8, 18) === 'science', 'วันภาษาไทย 29 ก.ค. · วันวิทยาศาสตร์ 18 ส.ค.');
ok(dayOf(2026, 12, 25) === 'christmas' && dayOf(2026, 12, 26) === '', 'คริสต์มาส 25 ธ.ค.');
ok(dayOf(2027, 1, 9) === 'children' && dayOf(2027, 1, 16) === 'teacher' && dayOf(2027, 1, 10) === '', 'วันเด็ก = เสาร์ที่ 2 ของ ม.ค. (ไม่ปนกับวันครู 16 ม.ค.)');
// วันเด็กและวันไหว้ครูย้ายไปคำนวณใน heroCalcDays แล้ว — ตรวจสูตรแทนตาราง
ok(Array.from({ length: 5 }, (_, i) => T.heroCalcDays(2026 + i).children).every(s => { const d = new Date(s); return d.getDay() === 6 && d.getDate() >= 8 && d.getDate() <= 14; }), 'heroCalcDays คำนวณวันเด็ก (เสาร์ที่ 2 ม.ค.) ถูกต้อง ≥ 5 ปี');
['fathers', 'mothers', 'thai', 'science', 'children', 'christmas'].forEach(k => ok(rules.includes(`[data-day="${k}"] .hm-day`), `CSS วันสำคัญ: ${k}`));
ok(rules.includes('.hero-sky[data-day="christmas"] .hm-hat { display: none; }'), 'คริสต์มาส: หมวกซานต้าแทนหมวกนอน');
ok(/@keyframes hm-balloon/.test(anim) && /@keyframes hm-bubble/.test(anim), 'ลูกโป่ง/ฟองขวดทดลองเคลื่อนไหวเฉพาะโหมดไม่ลดการเคลื่อนไหว');
ok(/content: "\\0E01"/.test(rules), 'ตัวอักษร "ก" ใช้ escape (ไม่พึ่ง charset ของไฟล์ CSS)');

console.log('ห่วง: สัดส่วน + เวลา (ข้อ 1-2)');
const mk = (n, late) => Array.from({ length: n }, (_, i) => card(i + 1, i < late ? 'partial' : 'complete', i < late ? 40 : 100));
const sched8 = { periods, entries: Array.from({ length: 8 }, (_, i) => E(4, i, i + 1)) };
ok(mood(mk(8, 3), sched8, at(9)).mood === '', 'สอน 8 ห้อง ค้าง 3 (37%) → ยังไม่ห่วง (เดิมห่วงตั้งแต่ 3 ห้อง)');
ok(mood(mk(8, 4), sched8, at(9)).mood === 'worry', 'สอน 8 ห้อง ค้าง 4 (50%) → ห่วง');
ok(mood(mk(3, 2), { periods, entries: [1, 2, 3].map((id, i) => E(4, i, id)) }, at(9)).mood === 'worry', 'สอน 3 ห้อง ค้าง 2 (67%) → ห่วง');
ok(mood(mk(3, 1), { periods, entries: [1, 2, 3].map((id, i) => E(4, i, id)) }, at(9)).mood === '', 'ค้างแค่ 1 ห้อง → ไม่ห่วง (ขั้นต่ำ 2 ห้อง)');
ok(mood(lateCards, sched, at(7, 0)).mood === '', 'ตี 7 คาบแรกยังไม่เริ่ม → ไม่ห่วง แม้ค้างเยอะ');
ok(mood(lateCards, sched, at(7, 59)).mood === '' && mood(lateCards, sched, at(8, 0)).mood === 'worry', 'ห่วงเริ่มที่ 08:00 (คาบแรกเริ่ม) ไม่ใช่ก่อนหน้านั้น');
ok(mood(lateCards, sched, at(16)).mood === 'worry', 'หลังเลิกคาบ ยังค้างเยอะ → ห่วง');
ok(T.heroState(lateCards, null, 4, at(9)).stat.started === undefined && mood(lateCards, null, at(8, 30)).mood === '' && mood(lateCards, null, at(9, 0)).mood === 'worry', 'ไม่มีตารางสอน: ใช้นาฬิกา (ห่วงตั้งแต่ 09:00)');

console.log('ฉลองครั้งเดียว (ข้อ 4)');
ok(/\.hero-sky\[data-mood="joy"\]\[data-celebrate\] \.hero-fx i\s*\{[^}]*\b1 both\b/.test(css) && !/\[data-mood="joy"\] \.hero-fx i\s*\{[^}]*infinite/.test(css), 'คอนเฟตติเล่นรอบเดียวเฉพาะเมื่อมี data-celebrate (ไม่วนไม่รู้จบ)');
ok(/heroCelebrateOnce\(now\)/.test(dash) && /data-celebrate/.test(dash), 'heroDraw ตั้ง data-celebrate ผ่าน heroCelebrateOnce');
{
  const store = {};
  const cx = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } } };
  vm.createContext(cx);
  vm.runInContext("const HERO_SAVED_KEY = 'hero-saved-day', HERO_CELEBRATED_KEY = 'hero-celebrated-day';" + cut(dash, 'const heroDayKey', 'function heroMood') + 'this.__h = { heroCelebrateOnce, heroMarkSaved, heroSavedToday };', cx);
  const H = cx.__h;
  ok(H.heroCelebrateOnce(at(10)) === true && H.heroCelebrateOnce(at(11)) === false, 'ฉลองครั้งแรกของวัน = true · ครั้งต่อไปวันเดียวกัน = false');
  ok(H.heroCelebrateOnce(new Date(2026, 11, 4, 9)) === true, 'ขึ้นวันใหม่ → ฉลองได้อีกครั้ง');
  ok(H.heroSavedToday(at(9)) === false, 'ยังไม่เคยบันทึก → savedToday = false');
  H.heroMarkSaved(at(9));
  ok(H.heroSavedToday(at(20)) === true && H.heroSavedToday(new Date(2026, 11, 4, 9)) === false, 'บันทึกแล้ววันนี้ = true · วันถัดไป = false');
}
ok(/heroMarkSaved\(\)/.test(R('js/scores.js')), 'scores.js แจ้ง heroMarkSaved ทุกครั้งที่บันทึกคะแนน');

console.log('ตัวประกอบไม่ขัดกัน (หลับ/ไม่มีเรียน/ฝน)');
{
  const pos = s => rules.indexOf(s);
  const after = (over, base) => pos(over) > -1 && pos(base) > -1 && pos(over) > pos(base);
  ok(after('.hero-sky[data-mood="rest"][data-time="night"] .hm-glass', '.hero-sky[data-mood="rest"]:not([data-drink="hot"]) .hm-glass') && after('.hero-sky[data-mood="rest"][data-time="night"] .hm-cup', '[data-drink="hot"] .hm-cup { display: block'), 'ดึก: หมวกนอน/Zzz อยู่ → ไม่มีแก้วชานมเย็น/ถ้วยชาร้อนพร้อมกัน (กฎซ่อนอยู่หลังกฎโชว์)');
  ok(!dash.includes('hm-bag') && !rules.includes('hm-bag'), 'ไม่มีกระเป๋าตอนเลิกเรียนแล้ว (ทั้งมาร์กอัปและ CSS)');
  const propLines = rules.split('\n').filter(l => /\.hm-(hat|umb|shades|fan|scarf)\b|\.hm-day/.test(l));
  ok(propLines.length > 8 && !propLines.some(l => /clip-path:\s*polygon/.test(l)), 'ของประกอบ (หมวก ร่ม แว่น พัด ผ้าพันคอ หมวกวันสำคัญ) ไม่ตัดมุมด้วย clip-path: polygon');
  ok(['hm-umb', 'hm-hat', 'hm-shades', 'hm-fan', 'hm-scarf'].every(k => dash.includes(`<span class="${k}"><svg`)), 'ร่ม · หมวกนอน · แว่น · พัด · ผ้าพันคอ วาดเป็น SVG เส้นมน');
  ok(/stroke-linejoin: round/.test(rules) && /stroke-linecap: round/.test(rules) && /vector-effect: non-scaling-stroke/.test(rules), 'SVG ของประกอบ: ข้อต่อ+ปลายเส้นมน · ความหนาเส้นเท่าเส้นรอบตัวพระ (--hm-line)');
  ok(after('.hero-sky[data-wx="rain"][data-time="morning"] .hm-sun', '.hero-sky[data-time="morning"] .hm-sun {') && after('.hero-sky[data-wx="rain"][data-heat="hot"] .hm-shades', '.hero-sky[data-heat="hot"]:not([data-time="night"]) .hm-shades {'), 'ฝนตก: ไม่มีแสงแดดเช้า · ไม่ใส่แว่นกันแดดคู่ร่ม');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
