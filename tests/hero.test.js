// ทดสอบแบนเนอร์หน้าแรก: เลือกห้องตามตารางสอนของวัน + ป้ายห้องเต็ม (js/dashboard.js heroState / heroRoomsForDay)
// วิธีรัน: node tests/hero.test.js   (หรือ npm run test:hero)
const fs = require('fs');
const vm = require('vm');
const path = require('path');

let pass = 0, fail = 0;
const ok = (c, msg, extra) => { if (c) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra) : ''); } };

const dash = fs.readFileSync(path.join(__dirname, '..', 'js', 'dashboard.js'), 'utf8');
const tt = fs.readFileSync(path.join(__dirname, '..', 'js', 'timetable.js'), 'utf8');
const cut = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to));
const ctx = { escapeHtml: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) };
vm.createContext(ctx);
vm.runInContext(cut(dash, 'function roomTone', '// สีประจำวิชา') + `
function ttMin(t) { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; }
function ttLayoutDay(entries, day) {
  const starts = new Map(), covered = new Set();
  entries.filter(e => e.day === day).sort((a, b) => a.period - b.period).forEach(e => {
    for (let i = e.period; i < e.period + e.span; i++) if (covered.has(i)) return;
    for (let i = e.period; i < e.period + e.span; i++) covered.add(i);
    starts.set(e.period, e);
  });
  return starts;
}
this.__t = { roomFullLabel, heroRoomsForDay, heroState, heroBubblesHtml };`, ctx);
const T = ctx.__t;

const card = (courseId, sectionId, level, room, progress, state = 'partial') => ({ courseId, sectionId, courseName: 'วิทยาการคำนวณ', level, room, studentCount: 30, progress, state });
const cards = [card('c1', 's11', 'ม.2', '1', 40), card('c1', 's12', 'ม.2', '2', 90, 'complete'), card('c1', 's13', 'ม.2', '3', 10),
  card('c2', 's21', 'ม.4', '1', 55), card('c3', 's31', '', '5', 70), card('c1', 's14', 'ม.2', '4', 0, 'nostructure')];
const periods = Array.from({ length: 8 }, (_, i) => ({ start: `${String(8 + i).padStart(2, '0')}:00`, end: `${String(8 + i).padStart(2, '0')}:50` }));
const E = (day, period, courseId, cls, span = 1) => ({ day, period, span, kind: 'class', courseId, cls });
const sched = { periods, entries: [E(4, 0, 'c1', 'ม.2/1'), E(4, 1, 'c2', 'ม.4/1'), E(4, 3, 'c1', 'ม.2/3'), E(4, 4, 'c1', 'ม.2/1'), E(4, 5, 'c3', 'ม.1/5'), E(1, 0, 'c1', 'ม.2/2'), { day: 4, period: 6, span: 1, kind: 'break', cls: '' }] };

console.log('ป้ายห้อง');
ok(T.roomFullLabel(cards[0]) === 'ม.2/1', 'มีระดับ → ม.2/1');
ok(T.roomFullLabel(cards[4]) === '5', 'ไม่มีระดับ → เลขห้องอย่างเดียว');
ok(T.heroBubblesHtml([cards[0]]).includes('<small>ม.2/1</small>'), 'บอลลูนแสดงป้ายเต็ม');

console.log('ตามตารางสอนของวัน');
const thu = new Date(2026, 11, 3, 8, 0); // พฤหัส 08:00 · ใช้ getDay=4
const rows = T.heroRoomsForDay(cards, sched, 4, thu);
ok(rows.map(r => r.card.sectionId).join() === 's11,s21,s13,s31', 'ห้องวันพฤหัสเรียงตามคาบ ไม่ซ้ำ ไม่รวมคาบพัก', rows.map(r => r.card.sectionId));
const s = T.heroState(cards, sched, 4);
ok(s.picks.length >= 1 && s.picks.every(p => ['s11', 's21', 's13', 's31'].includes(p.sectionId)), 'บอลลูนมีแต่ห้องที่สอนวันนั้น');
ok(!s.picks.some(p => p.sectionId === 's12' || p.sectionId === 's14'), 'ไม่เอาห้องที่ไม่ได้สอนวันนั้น');
ok(T.heroRoomsForDay(cards, sched, 4, thu).length === 4, 'จับคู่ ม.1/5 (ไม่มีระดับในการ์ด) ด้วยเลขห้องท้าย');
const mon = T.heroState(cards, sched, 1);
ok(mon.picks.length === 1 && mon.picks[0].sectionId === 's12' && mon.say.includes('1 ห้อง') && mon.say.includes('บันทึกคะแนนครบ'), 'วันอื่น: ห้องของวันนั้น + ข้อความ', mon);
const wed = T.heroState(cards, sched, 3);
ok(wed.picks.length === 0 && wed.say.includes('ไม่มีคาบสอน'), 'วันที่ไม่มีคาบ → ไม่มีบอลลูน', wed);

console.log('ไม่มีตาราง = วิธีเดิม');
const old = T.heroState(cards, null, 4);
ok(old.picks.length === 5 && old.picks[0].sectionId === 's13', 'เรียงค้างมากสุดก่อน (ไม่รวมห้องที่ไม่มีโครงสร้าง)', old.picks.map(p => p.sectionId));
ok(T.heroState(cards, { periods, entries: [] }, 4).picks.length === 5, 'ตารางว่าง = วิธีเดิม');
ok(T.heroState([], null, 4).say.includes('ยังไม่มีห้อง'), 'ไม่มีห้องเลย');

console.log('เกิน 5 ห้อง');
const many = Array.from({ length: 7 }, (_, i) => card('cm', 'm' + i, 'ม.3', String(i + 1), 20));
const big = { periods, entries: many.map((m, i) => E(new Date().getDay(), i, 'cm', 'ม.3/' + (i + 1))) };
const bs = T.heroState(many, big, new Date().getDay());
ok(bs.picks.length === 5 && bs.say.startsWith('วันนี้สอน 7 ห้อง'), 'จำกัด 5 บอลลูน แต่ข้อความนับทั้งหมด', bs.say);
ok(bs.picks.map(p => +p.room).every((n, i, a) => !i || n > a[i - 1]), 'แสดงเรียงตามคาบ');

console.log(`\n${pass} ผ่าน · ${fail} ไม่ผ่าน`);
process.exit(fail ? 1 : 0);
