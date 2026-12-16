// ทดสอบการแบ่งคะแนนเก็บก่อน/หลังกลางภาคตามหมวดหมู่ในโครงสร้างคะแนน
//   - resolveGroupPhases / splitCollectByPhase (js/utils.js)
//   - loadRoomReportData ประกอบ _phase โดยไม่ทำให้รายงานล้มเมื่ออ่านหมวดหมู่ไม่ได้ (js/report.js)
//   - computeNextSchoolRows โหมด 'groups' ตรงกับ ปพ.5 ของ NextSchool NX (ว22103 ม.2/1 36 คน) และไม่เปลี่ยนโหมดเดิม
// วิธีรัน: node tests/ns-phase.test.js   (หรือ npm test) — ต้องมี node_modules (jsdom)
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

let pass = 0, fail = 0;
const ok = (c, msg, extra) => { if (c) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg, extra !== undefined ? JSON.stringify(extra) : ''); } };

const root = path.join(__dirname, '..');
// ค่าอ้างอิงจากโค้ดเดิม (ก่อนเพิ่มโหมด groups) โหมด equal ของนักเรียนคนที่ 6: ก่อนกลางภาค 29 / หลังกลางภาค 10 จริง
// แต่โหมด equal ถัวเฉลี่ยคะแนนเก็บ 39/60 = 65% เท่ากันทั้งสองช่วง จึงได้ 20 / 20 / 19 / 3 (ผลรวม 62 เกรดคงเดิม) — เป็นเหตุผลที่ควรใช้โหมด groups
const EQUAL_STUDENT6 = '20,20,19,3';
const dom = new JSDOM('<!DOCTYPE html><body><div id="island"></div></body>', { runScripts: 'outside-only', url: 'http://localhost/' });
const w = dom.window;
w.firebase = { firestore: { FieldValue: { delete: () => ({}) } } };
w.AppState = { user: { uid: 'u1' } };
w.invalidateCourseData = () => {};

// ---- จำลอง Firestore เฉพาะเส้นทางที่ loadRoomReportData อ่าน ----
let mock = {};
const snap = (arr) => ({ docs: arr.map(d => ({ id: d.id, data: () => { const { id, ...r } = d; return r; } })) });
w.sectionRef = () => ({
  collection: (name) => name === 'students'
    ? { orderBy: () => ({ get: async () => snap(mock.students) }) }
    : { get: async () => ({ docs: Object.entries(mock.scores).map(([id, d]) => ({ id, data: () => ({ ...d }) })) }) },
});
w.db = { collection: () => ({ doc: () => ({ collection: () => ({ doc: () => ({ collection: (name) => {
  if (name === 'assessments') return { orderBy: () => ({ get: async () => snap(mock.assessments) }) };
  return { doc: (docName) => ({ get: async () => {
    if (docName === 'structure') {
      if (mock.structureThrows) throw new Error('permission-denied');
      return mock.structure ? { exists: true, data: () => mock.structure } : { exists: false, data: () => ({}) };
    }
    return { exists: false, data: () => ({}) }; // grading → เกณฑ์เกรดเริ่มต้น
  } }) };
} }) }) }) }) };

const src = ['utils.js', 'report.js'].map(f => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n;\n');
w.eval(src + '\n;this.T = { resolveGroupPhases, splitCollectByPhase, computeNextSchoolRows, loadRoomReportData, nsSplitHintText, calcGrade, DEFAULT_GRADE_SCALE };');
const T = w.T;
const phaseOf = (groups) => Object.fromEntries(T.resolveGroupPhases(groups));
const g = (id, name, extra) => ({ id, name, ...(extra || {}) });

(async () => {
  console.log('resolveGroupPhases — ระบุหมวดก่อน/หลังกลางภาค');
  let r = phaseOf([g('a', 'ก่อนกลางภาค'), g('b', 'หลังกลางภาค')]);
  ok(r.a === 'before' && r.b === 'after', 'ชื่อมาตรฐานของระบบ (ก่อนกลางภาค / หลังกลางภาค)', r);
  r = phaseOf([g('a', ' ก่อน กลางภาค '), g('b', 'หลังสอบกลางภาค')]);
  ok(r.a === 'before' && r.b === 'after', 'มีช่องว่าง / "หลังสอบกลางภาค" ก็ระบุได้', r);
  r = phaseOf([g('a', 'ก่อนกลางภาค', { phase: 'after' }), g('b', 'หลังกลางภาค', { phase: 'before' })]);
  ok(r.a === 'after' && r.b === 'before', 'ฟิลด์ phase ที่กำหนดเองชนะชื่อหมวด', r);
  r = phaseOf([g('a', 'ก่อนกลางภาค'), g('b', 'โครงงาน')]);
  ok(r.a === 'before' && r.b === 'after', 'มี 2 หมวด ระบุได้หมวดเดียว → อีกหมวดเป็นด้านตรงข้าม', r);
  r = phaseOf([g('a', 'งานเดี่ยว'), g('b', 'งานกลุ่ม')]);
  ok(Object.keys(r).length === 0, 'ชื่อที่ไม่บอกก่อน/หลัง → ไม่เดาจากลำดับ', r);
  r = phaseOf([g('a', 'ก่อนกลางภาค'), g('b', 'โครงงาน'), g('c', 'หลังกลางภาค')]);
  ok(r.a === 'before' && r.c === 'after' && r.b === undefined, 'มี 3 หมวด → ระบุเฉพาะที่ชื่อบอก ไม่เดาหมวดกลาง', r);
  r = phaseOf([g('a', 'ก่อนเรียน'), g('b', 'หลังเรียน')]);
  ok(Object.keys(r).length === 0, '"ก่อนเรียน/หลังเรียน" (แบบทดสอบ) ไม่ใช่ก่อน/หลังกลางภาค', r);
  r = phaseOf([g('a', 'ก่อนและหลังกลางภาค'), g('b', 'อื่นๆ')]);
  ok(Object.keys(r).length === 0, 'ชื่อกำกวม (มีทั้งก่อนและหลัง) → ไม่ระบุ และไม่ใช้กฎ "ด้านตรงข้าม"', r);
  ok(T.resolveGroupPhases(null).size === 0 && T.resolveGroupPhases(undefined).size === 0 && T.resolveGroupPhases([null, {}, { name: 'ก่อนกลางภาค' }]).size === 0, 'ข้อมูลเพี้ยน (null / ไม่มี id) ไม่ทำให้พัง');

  console.log('\nsplitCollectByPhase — แบ่งรายการคะแนนเก็บ');
  const it = (id, phase, extra) => ({ id, name: id, max: 10, category: 'collect', _phase: phase, ...(extra || {}) });
  let sp = T.splitCollectByPhase([it('1', 'before'), it('2', 'before'), it('3', 'after')]);
  ok(sp && sp.before.length === 2 && sp.after.length === 1, 'ระบุได้ครบทั้งสองฝั่ง → แบ่งได้');
  ok(T.splitCollectByPhase([it('1', 'before'), it('2', null), it('3', 'after')]) === null, 'มีรายการนับคะแนนที่ระบุไม่ได้ → null (ใช้วิธีเดิม)');
  ok(T.splitCollectByPhase([it('1', 'before'), it('2', 'before')]) === null, 'มีแต่ก่อนกลางภาคฝั่งเดียว → null');
  sp = T.splitCollectByPhase([it('1', 'before'), it('2', 'after'), it('pre', null, { noCount: true })]);
  ok(sp && sp.before.length === 1 && sp.after.length === 1, 'รายการ "ไม่นับรวมคะแนน" ที่ไม่มีหมวด ไม่ขวางการแบ่ง');
  ok(T.splitCollectByPhase([]) === null && T.splitCollectByPhase(null) === null, 'ว่าง/null → null');

  console.log('\nข้อมูลตัวอย่าง: ว22103 ม.2/1 จาก ปพ.5 ของ NextSchool NX (36 คน)');
  // [รายการ 1, 2, 3 | กลางภาค | รายการ 4, 5 | ปลายภาค | รวมตาม PDF]
  const ROWS = [
    [10, 10, 10, 20, 7, 6, 17, 80], [9, 9, 9, 20, 13, 12, 16, 88], [10, 10, 9, 20, 11, 11, 16, 87], [9, 9, 8, 18, 12, 11, 3, 70],
    [10, 10, 9, 20, 13, 12, 16, 90], [10, 10, 9, 20, 5, 5, 3, 62], [8, 7, 7, 20, 12, 12, 14, 80], [10, 10, 9, 20, 13, 12, 15, 89],
    [10, 9, 9, 20, 12, 12, 14, 86], [10, 10, 10, 20, 12, 11, 16, 89], [10, 10, 9, 20, 11, 10, 15, 85], [10, 10, 9, 20, 13, 12, 15, 89],
    [10, 9, 9, 20, 13, 12, 15, 88], [10, 10, 10, 20, 12, 12, 14, 88], [10, 9, 9, 20, 11, 11, 16, 86], [9, 8, 8, 20, 1, 1, 3, 50],
    [10, 10, 10, 20, 11, 11, 16, 88], [9, 9, 9, 20, 12, 12, 15, 86], [7, 7, 6, 20, 13, 12, 15, 80], [10, 10, 9, 20, 13, 12, 16, 90],
    [10, 9, 9, 20, 12, 12, 15, 87], [10, 9, 9, 20, 12, 11, 15, 86], [10, 9, 9, 20, 12, 12, 17, 89], [8, 7, 7, 20, 12, 12, 17, 83],
    [9, 9, 8, 20, 12, 12, 17, 87], [10, 10, 9, 20, 12, 11, 15, 87], [10, 9, 9, 20, 12, 12, 15, 87], [10, 9, 9, 20, 13, 12, 16, 89],
    [10, 10, 9, 20, 12, 12, 17, 90], [10, 9, 9, 20, 13, 12, 16, 89], [10, 9, 9, 20, 13, 12, 16, 89], [10, 10, 10, 20, 13, 12, 16, 91],
    [9, 9, 9, 20, 12, 12, 15, 86], [10, 10, 9, 20, 13, 12, 16, 90], [10, 9, 9, 20, 13, 12, 15, 88], [10, 10, 9, 20, 12, 11, 16, 88],
  ];
  ok(ROWS.length === 36 && ROWS.every(x => x.slice(0, 7).reduce((s, v) => s + v, 0) === x[7]), 'ข้อมูลทดสอบ: ผลรวมทุกแถวตรงกับคอลัมน์ "รวม" ใน PDF');

  const GB = 'g-before', GA = 'g-after';
  const assessments = [
    { id: 'a1', name: 'งาน 1', max: 10, category: 'collect', groupId: GB, order: 0 },
    { id: 'a2', name: 'งาน 2', max: 10, category: 'collect', groupId: GB, order: 1 },
    { id: 'a3', name: 'งาน 3', max: 10, category: 'collect', groupId: GB, order: 2 },
    { id: 'a4', name: 'งาน 4', max: 15, category: 'collect', groupId: GA, order: 3 },
    { id: 'a5', name: 'งาน 5', max: 15, category: 'collect', groupId: GA, order: 4 },
    { id: 'mid', name: 'สอบกลางภาค', max: 20, category: 'midterm', order: 5 },
    { id: 'fin', name: 'สอบปลายภาค', max: 20, category: 'final', order: 6 },
  ];
  const students = ROWS.map((_, i) => ({ id: 's' + (i + 1), no: i + 1, code: String(32000 + i), firstName: 'ด.ช.' + (i + 1), lastName: 'ทดสอบ' }));
  const scores = {};
  ROWS.forEach((x, i) => { scores['s' + (i + 1)] = { a1: x[0], a2: x[1], a3: x[2], mid: x[3], a4: x[4], a5: x[5], fin: x[6] }; });
  const structure = { groups: [{ id: GB, name: 'ก่อนกลางภาค' }, { id: GA, name: 'หลังกลางภาค' }], units: [] };

  console.log('\nloadRoomReportData — ประกอบ _phase');
  mock = { students, assessments: assessments.map(a => ({ ...a })), scores, structure };
  let data = await T.loadRoomReportData({ id: 'c1' }, { id: 'sec1' });
  const byId = Object.fromEntries(data.assessments.map(a => [a.id, a]));
  ok(byId.a1._phase === 'before' && byId.a3._phase === 'before' && byId.a4._phase === 'after' && byId.a5._phase === 'after', 'คะแนนเก็บได้ _phase ตามหมวดหมู่');
  ok(byId.mid._phase === undefined && byId.fin._phase === undefined, 'กลางภาค/ปลายภาคไม่มี _phase');
  ok(data.students.length === 36 && Object.keys(data.scores).length === 36 && data.gradeScale === T.DEFAULT_GRADE_SCALE, 'ข้อมูลเดิม (นักเรียน/คะแนน/เกณฑ์เกรด) ยังครบเหมือนเดิม');

  mock = { students, assessments: assessments.map(a => ({ ...a })), scores, structure: null };
  data = await T.loadRoomReportData({ id: 'c1' }, { id: 'sec1' });
  ok(data.assessments.filter(a => a.category === 'collect').every(a => a._phase === null), 'วิชาที่ไม่มีโครงสร้างหมวดหมู่ → _phase เป็น null ทั้งหมด');

  mock = { students, assessments: assessments.map(a => ({ ...a })), scores, structure, structureThrows: true };
  let threw = false;
  try { data = await T.loadRoomReportData({ id: 'c1' }, { id: 'sec1' }); } catch (e) { threw = true; }
  ok(!threw && data.students.length === 36 && data.assessments.length === 7, 'อ่านหมวดหมู่ไม่ได้ (error) → รายงานยังโหลดได้ตามปกติ');
  ok(data.assessments.filter(a => a.category === 'collect').every(a => a._phase === null), '…และตกกลับเป็นไม่ระบุก่อน/หลัง (ใช้วิธีแบ่งเดิม)');

  console.log('\ncomputeNextSchoolRows — โหมด groups ตรงกับ NextSchool');
  mock = { students, assessments: assessments.map(a => ({ ...a })), scores, structure };
  data = await T.loadRoomReportData({ id: 'c1' }, { id: 'sec1' });
  const rows = T.computeNextSchoolRows(data.students, data.scores, data.assessments, data.gradeScale, { mode: 'groups', splitN: 3, decimals: false });
  const sumParts = (v) => v.reduce((s, x) => s + x, 0);
  const wantParts = ROWS.map(x => [x[0] + x[1] + x[2], x[3], x[4] + x[5], x[6]]);
  const mismatches = rows.map((r, i) => ({ i: i + 1, got: r.parts, want: wantParts[i] })).filter(m => m.got.join() !== m.want.join());
  ok(mismatches.length === 0, 'ทั้ง 36 คน: ก่อนกลางภาค/กลางภาค/หลังกลางภาค/ปลายภาค ตรงกับ ปพ.5 ของ NextSchool', mismatches.slice(0, 3));
  ok(rows.every((r, i) => r.total === ROWS[i][7] && sumParts(r.parts) === r.total), 'คะแนนรวมตรง PDF และผลรวมของ 4 ช่วง = คะแนนรวม');
  ok(rows.every(r => r.ok), 'เกรดหลังแปลงตรงกับเกรดจริงทุกคน');
  const gc = {};
  rows.forEach(r => { gc[r.grade] = (gc[r.grade] || 0) + 1; });
  ok(gc['4.0'] === 33 && gc['3.0'] === 1 && gc['2.0'] === 1 && gc['1.0'] === 1, 'การกระจายเกรด 33 / 1 / 1 / 1 ตรง ปพ.5', gc);

  console.log('\nโหมดอื่น — พฤติกรรมเดิมไม่เปลี่ยน');
  // ค่าอ้างอิงด้านล่างคำนวณจากโค้ดเดิม (ก่อนเพิ่มโหมด groups) ด้วยข้อมูลชุดเดียวกัน
  const eq = T.computeNextSchoolRows(data.students, data.scores, data.assessments, data.gradeScale, { mode: 'equal', splitN: 3, decimals: false });
  ok(eq.every(r => r.ok), 'equal: เกรดตรงทุกคน');
  const ord = T.computeNextSchoolRows(data.students, data.scores, data.assessments, data.gradeScale, { mode: 'order', splitN: 3, decimals: false });
  ok(ord.every((r, i) => r.parts.join() === wantParts[i].join()), 'order (splitN=3): ได้ค่าเดียวกับ groups เมื่อลำดับรายการตรงกับหมวด');
  ok(eq[5].parts.join() === EQUAL_STUDENT6, `equal: คนที่ 6 (ก่อน 29 / หลัง 10) ถูกถัวเฉลี่ยตามเดิม = ${EQUAL_STUDENT6}`, eq[5].parts);
  const noPhase = data.assessments.map(a => ({ ...a, _phase: null }));
  const fb = T.computeNextSchoolRows(data.students, data.scores, noPhase, data.gradeScale, { mode: 'groups', splitN: 3, decimals: false });
  ok(fb.every((r, i) => r.parts.join() === eq[i].parts.join()), 'groups แต่ระบุหมวดไม่ได้ → ทำงานเหมือน equal (ไม่เดา ไม่พัง)');
  const dec = T.computeNextSchoolRows(data.students, data.scores, data.assessments, data.gradeScale, { mode: 'groups', splitN: 3, decimals: true });
  ok(dec.every((r, i) => r.parts.join() === wantParts[i].join() && r.ok), 'groups + ทศนิยม 1 ตำแหน่ง: ค่าและเกรดเหมือนกัน');

  console.log('\nnsSplitHintText — ข้อความอธิบาย');
  const collect = data.assessments.filter(a => a.category === 'collect');
  const hint = T.nsSplitHintText({ mode: 'groups', splitN: 3 }, collect);
  ok(hint.includes('ก่อนกลางภาค: งาน 1, งาน 2, งาน 3') && hint.includes('หลังกลางภาค: งาน 4, งาน 5'), 'groups: แสดงรายการของแต่ละฝั่ง', hint);
  ok(T.nsSplitHintText({ mode: 'groups', splitN: 3 }, collect.map(a => ({ ...a, _phase: null }))).includes('ไม่ครบ'), 'groups ระบุไม่ได้: แจ้งให้เลือกวิธีอื่น');
  ok(T.nsSplitHintText({ mode: 'order', splitN: 2 }, collect).includes('ก่อนกลางภาค: งาน 1, งาน 2  |  หลังกลางภาค: งาน 3'), 'order: ข้อความเหมือนเดิม');

  console.log(`\n${pass} ผ่าน · ${fail} ไม่ผ่าน`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

