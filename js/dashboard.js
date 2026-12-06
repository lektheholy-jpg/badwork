// ==========================================================================
// Dashboard
// ==========================================================================

// โหลดรายวิชาที่เปิดใช้งานพร้อมข้อมูลห้อง/นักเรียน/เกรด — ใช้ร่วมกันระหว่างหน้าแรกและหน้ารายงาน
const ITEM_DONE_RATIO = 0.7; // สัดส่วนนักเรียนที่มีคะแนนแล้ว ที่ถือว่ารายการนั้น "บันทึกแล้ว"

// เรียงรายการคะแนนให้เหมือนตารางบันทึกคะแนน: คะแนนเก็บ (ตามหมวด) → กลางภาค → ปลายภาค
function orderAssessmentsLikeSheet(assessments, groups) {
  const byOrder = [...assessments].sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  const gi = (gid) => groups.findIndex(g => g.id === gid);
  const collect = byOrder.filter(a => a.category === 'collect').map((a, i) => ({ a, i }))
    .sort((x, y) => (gi(x.a.groupId) - gi(y.a.groupId)) || (x.i - y.i)).map(x => x.a);
  return [...collect, ...byOrder.filter(a => a.category === 'midterm'), ...byOrder.filter(a => a.category === 'final')];
}

// --------------------------------------------------------------------------
// แคชข้อมูลรายวิชา (อยู่ใน AppState) — หน้าแรกกับหน้ารายงานใช้ร่วมกัน ไม่อ่าน Firestore ซ้ำ
//   • แคชแยกรายวิชา: แก้คะแนน/นักเรียนวิชาไหน ล้างเฉพาะวิชานั้น (invalidateCourseData(courseId))
//   • เปลี่ยนรายการวิชา (สร้าง/เก็บเข้าคลัง/ลบ) ล้างทั้งหมด (invalidateCourseData())
//   • มีอายุ 5 นาที เผื่อมีการแก้จากอุปกรณ์อื่น; บังคับโหลดใหม่ได้ด้วย loadCoursesWithGrades({ force: true })
//   • cc.list ใช้ร่วมกับหน้า "รายวิชาของฉัน" และ cc.shell (เอกสารวิชา + ห้อง) ใช้กับหัวหน้าวิชา (courses.js) แบบ "วาดจากแคชทันที แล้วถามเซิร์ฟเวอร์เงียบๆ" —
//     ย้อนกลับมาหน้าที่เพิ่งดูแล้วเห็นทันที ถ้าข้อมูลบนเซิร์ฟเวอร์ต่างไปค่อยวาดทับ
// --------------------------------------------------------------------------
const COURSE_DATA_TTL_MS = 5 * 60 * 1000;
const COURSE_LOAD_CONCURRENCY = 6; // จำนวนวิชาที่โหลดพร้อมกัน (กันยิงคำขอเป็นร้อยพร้อมกัน)
const SECTION_LOAD_CONCURRENCY = 4; // จำนวนห้องต่อวิชาที่โหลดพร้อมกัน

function getCourseDataCache() {
  const uid = AppState.user?.uid || null;
  let cc = AppState.courseDataCache;
  if (!cc || cc.uid !== uid) { // เปลี่ยนบัญชี → เริ่มแคชใหม่
    cc = AppState.courseDataCache = { uid, version: 0, list: null, listAt: 0, byCourse: new Map(), shell: new Map(), inflight: null };
  }
  return cc;
}

// เรียกหลังเขียนข้อมูลลง Firestore ทุกครั้ง: ระบุ courseId = ล้างเฉพาะวิชานั้น, ไม่ระบุ = ล้างทั้งหมด
function invalidateCourseData(courseId) {
  const cc = getCourseDataCache();
  cc.version++;        // โหลดที่กำลังวิ่งอยู่ (เริ่มก่อนเขียน) จะไม่ถูกเก็บลงแคช
  cc.inflight = null;
  if (courseId) { cc.byCourse.delete(courseId); cc.shell.delete(courseId); }
  else { cc.list = null; cc.byCourse.clear(); cc.shell.clear(); }
}

// map แบบขนาน จำกัดจำนวนงานพร้อมกัน และคืนผลตามลำดับเดิม
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

async function loadSectionWithGrades(c, s, courseBase, ctx) {
  const { assessments, assessmentIds, orderedItems, gradeScale } = ctx;
  const secBase = courseBase.collection('sections').doc(s.id);
  const [studentsSnap, scoresSnap] = await Promise.all([
    secBase.collection('students').get(),
    secBase.collection('scores').get(),
  ]);
  const scoresByStudent = {};
  scoresSnap.docs.forEach(d => { scoresByStudent[d.id] = d.data(); });
  // รายการถัดไป = รายการแรก (ตามลำดับในตาราง) ที่ยังบันทึกไม่ครบทุกคน — ยังไม่เริ่มเลยจะเป็นรายการแรก
  const sIds = studentsSnap.docs.map(d => d.id);
  let nextItem = null, itemsDone = 0;
  for (const a of orderedItems) {
    const n = sIds.filter(id => { const v = (scoresByStudent[id] || {})[a.id]; return v !== undefined && v !== null && v !== ''; }).length;
    if (sIds.length > 0 && n / sIds.length > ITEM_DONE_RATIO) itemsDone++; // นับว่าบันทึกแล้วเมื่อมากกว่า 70% ของนักเรียนในห้อง
    else if (!nextItem) nextItem = { name: a.name, filled: n };
  }
  const secProgress = calcSectionProgress(studentsSnap, scoresSnap, assessmentIds);
  const card = {
    courseId: c.id,
    sectionId: s.id,
    courseName: c.name,
    level: c.level,
    color: courseColor(c),
    room: s.room,
    studentCount: studentsSnap.size,
    progress: secProgress,
    nextItem, itemsDone, itemsTotal: orderedItems.length,
    state: sIds.length === 0 ? 'nostudents' : orderedItems.length === 0 ? 'nostructure' : !nextItem ? 'complete' : secProgress === 0 ? 'notstarted' : 'partial',
  };
  const gradedStudents = studentsSnap.docs.map(sd => {
    const sc = scoresByStudent[sd.id] || {};
    const total = roundScore(assessments.filter(isCounted).reduce((sum, a) => sum + (Number(sc[a.id]) || 0), 0));
    const hasScore = assessmentIds.some(aid => sc[aid] !== undefined && sc[aid] !== null && sc[aid] !== '');
    return { id: sd.id, total, hasScore, grade: calcGrade(total, gradeScale) };
  });
  return {
    card,
    roomData: { sectionId: s.id, room: s.room, students: gradedStudents }, // สถิติเกรดรายห้อง สำหรับการ์ด "สถิติเกรดรายวิชา"
    studentCount: studentsSnap.size,
    progress: secProgress,
  };
}

async function loadOneCourseWithGrades(uid, courseDoc) {
  const c = { id: courseDoc.id, ...courseDoc.data };
  const courseBase = db.collection('users').doc(uid).collection('courses').doc(c.id);
  const [sections, assessSnap, gradingDoc, structDoc] = await Promise.all([
    loadSections(uid, c.id),
    courseBase.collection('assessments').get(),
    courseBase.collection('settings').doc('grading').get(),
    courseBase.collection('settings').doc('structure').get(),
  ]);
  const assessments = assessSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const ctx = {
    assessments,
    assessmentIds: assessments.map(a => a.id),
    orderedItems: orderAssessmentsLikeSheet(assessments, structDoc.exists ? (structDoc.data().groups || []) : []),
    gradeScale: gradingDoc.exists ? gradingDoc.data().scale : DEFAULT_GRADE_SCALE,
  };

  // ห้องในวิชาเดียวกันโหลดขนานกัน (ผลลัพธ์เรียงตามลำดับห้องเดิม)
  const secResults = await mapLimit(sections, SECTION_LOAD_CONCURRENCY, (s) => loadSectionWithGrades(c, s, courseBase, ctx));
  const studentCount = secResults.reduce((n, r) => n + r.studentCount, 0);
  const progressSum = secResults.reduce((n, r) => n + r.progress, 0);

  c.studentCount = studentCount;
  c.roomCount = sections.length;
  c.progress = sections.length > 0 ? Math.round(progressSum / sections.length) : 0;
  c.gradeScale = ctx.gradeScale;
  c.maxTotal = assessments.filter(isCounted).reduce((sum, a) => sum + (Number(a.max) || 0), 0) || 100;
  c.roomsData = secResults.map(r => r.roomData);
  return { course: c, cards: secResults.map(r => r.card) };
}

async function fetchCoursesWithGrades(cc) {
  const { uid } = cc;
  const startVersion = cc.version;
  const fresh = (at) => Date.now() - at < COURSE_DATA_TTL_MS;

  // 1) รายการวิชาที่เปิดใช้งาน (อ่านแค่เอกสารวิชา ไม่แตะห้อง/นักเรียน/คะแนน)
  let activeDocs = cc.list && fresh(cc.listAt) ? cc.list : null;
  if (!activeDocs) {
    const coursesSnap = await db.collection('users').doc(uid).collection('courses')
      .orderBy('createdAt', 'desc').get();
    activeDocs = coursesSnap.docs.filter(d => !d.data().archived).map(d => ({ id: d.id, data: d.data() }));
    if (cc.version === startVersion) { cc.list = activeDocs; cc.listAt = Date.now(); }
  }

  // 2) แต่ละวิชา: ใช้แคชถ้ายังสด ไม่งั้นโหลด — โหลดขนานกันแทนการ await ทีละวิชา
  const results = await mapLimit(activeDocs, COURSE_LOAD_CONCURRENCY, async (d) => {
    const hit = cc.byCourse.get(d.id);
    if (hit && fresh(hit.at)) return hit;
    const loaded = await loadOneCourseWithGrades(uid, d);
    // ถ้ามีการเขียนข้อมูลระหว่างโหลด (version เปลี่ยน) ผลนี้อาจเก่า → ใช้ครั้งนี้ แต่ไม่เก็บลงแคช
    if (cc.version === startVersion) cc.byCourse.set(d.id, { ...loaded, at: Date.now() });
    return loaded;
  });

  const courses = results.map(r => r.course);
  const sectionCards = results.flatMap(r => r.cards);
  const totalStudents = courses.reduce((n, c) => n + c.studentCount, 0);
  const totalProgressSum = courses.reduce((n, c) => n + c.progress, 0);
  return { courses, sectionCards, totalStudents, totalProgressSum };
}

// ใช้ร่วมกันระหว่างหน้าแรกและหน้ารายงาน (เรียกพร้อมกันจะแชร์คำขอเดียวกัน)
async function loadCoursesWithGrades({ force = false } = {}) {
  if (force) invalidateCourseData();
  const cc = getCourseDataCache();
  if (cc.inflight) return cc.inflight;
  const p = fetchCoursesWithGrades(cc).finally(() => { if (cc.inflight === p) cc.inflight = null; });
  cc.inflight = p;
  return p;
}

// ==========================================================================
// หน้าแรก (ดีไซน์ใหม่): หัวทักทาย + ท้องฟ้าฟองห้อง + ความคืบหน้า + โน้ต
//   ฟองห้อง = ห้องที่ยังบันทึกคะแนนไม่ครบมากสุด (สูงสุด 5 ห้อง) · สีตามความคืบหน้า
// ==========================================================================
const HERO_ICON_CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>';
// เมฆก้อนฟูของท้องฟ้าหน้าแรก — SVG ฝังในหน้า (ไม่ใช้ CSS mask) · สีกำหนดที่ css/style.css (.hero-bank l1–l3) ตามธีม
// แนวเมฆล่าง 3 ชั้น: วงกลมขนาดไม่เท่ากันซ้อนกัน (ตำแหน่งสุ่มแบบคงที่ ทุกครั้งที่วาดได้ผลเดียวกัน) แล้วผ่านฟิลเตอร์เบลอ+ตัดคม (#hero-goo)
// ให้ขอบรวมกันเป็นเส้นโค้งนุ่ม ไม่เป็นลูกคลื่นเรียงเท่ากัน · แต่ละก้อนพอง-ยุบเอง (.hero-lobe — CSS เฉพาะเมื่อไม่ได้ลดการเคลื่อนไหว)
// วาดกว้าง 2400 หน่วย แล้ว slice ชิดกลาง/ชิดล่าง: สเกลตามความสูง (ไม่บิดรูป) จอกว้างเห็นก้อนเพิ่มขึ้น ขนาดก้อนไม่เล็กลง
const heroRnd = (() => { let s = 7; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })();   // ตัวสุ่มคงที่ (seed 7) — เรียกครั้งเดียวตอนสร้าง HERO_SKY_ART
function heroBankLobes(h, rad, base) {   // h: สูง viewBox · rad: รัศมีก้อนเฉลี่ย · base: ความหนาฐานที่เติมเต็มด้านล่าง
  let out = '';
  for (let x = -40; x < 2460;) {
    const r = rad * (0.65 + heroRnd() * 0.7), cy = h - base - r * (0.35 + heroRnd() * 0.5);
    out += `<circle class="hero-lobe" cx="${Math.round(x)}" cy="${Math.round(cy)}" r="${Math.round(r)}" style="--d:${(6 + heroRnd() * 5).toFixed(1)}s;--dl:-${(heroRnd() * 9).toFixed(1)}s"/>`;
    x += r * (0.9 + heroRnd() * 0.5);
  }
  return out + `<rect x="-60" y="${h - base - 10}" width="2520" height="${base + 60}"/>`;
}
const HERO_GOO = '<defs><filter id="hero-goo" x="-5%" y="-40%" width="110%" height="180%"><feGaussianBlur in="SourceGraphic" stdDeviation="16" result="b"/><feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 26 -10"/></filter></defs>';
const heroBank = (cls, h, rad, base, defs = '') =>
  `<svg class="hero-bank ${cls}" viewBox="0 0 2400 ${h}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${defs}<g filter="url(#hero-goo)">${heroBankLobes(h, rad, base)}</g></svg>`;
const HERO_SKY_ART = heroBank('l1', 260, 150, 60, HERO_GOO) + heroBank('l2', 220, 125, 50) + heroBank('l3', 180, 100, 40);

// ทักทายตามเวลา — แยกน้ำเสียงตาม group (BuddhaRhythm = สงบ · WorkRhythm = เพื่อนร่วมงาน)
function heroGreeting(group = 'buddharhythm') {
  const h = new Date().getHours();
  if (group === 'workrhythm') {
    if (h < 5)  return 'ดึกขนาดนี้ยังทำงานอยู่เลย 😅';
    if (h < 12) return 'อรุณสวัสดิ์! พร้อมลุยแล้วใช่ไหม ☀️';
    if (h < 17) return 'สวัสดีช่วงบ่าย ☕';
    if (h < 19) return 'เย็นแล้วนะ ใกล้เลิกงานแล้ว 🌤';
    return 'ตกดึกแล้ว พอได้แล้วสำหรับวันนี้ 🌙';
  }
  if (h < 5)  return 'ดึกแล้วนะครับ ระวังสุขภาพด้วย 🌙';
  if (h < 12) return 'สวัสดีตอนเช้าครับ ☀️';
  if (h < 17) return 'สวัสดีตอนบ่ายครับ';
  if (h < 19) return 'สวัสดีตอนเย็นครับ 🌤';
  return 'สวัสดีตอนค่ำครับ 🌙';
}
function roomTone(r) {
  if (r.state === 'complete') return { cls: '', label: 'ครบแล้ว' };
  return r.progress >= 50 ? { cls: 'is-warn', label: 'ใกล้ครบ' } : { cls: 'is-bad', label: 'ค้างอยู่' };
}
function roomLabel(r) {
  return r.room ? String(r.room) : (r.courseName || '');
}
// ป้ายห้องแบบ ระดับ/ห้อง เช่น ม.2 ห้อง 1 → "2/1" (ไม่มีระดับชั้นใช้เลขห้องอย่างเดียว)
function roomRingLabel(r) {
  const lv = (String(r.level || '').match(/\d+/) || [''])[0];
  return lv && r.room ? `${lv}/${r.room}` : roomLabel(r);
}
// ป้ายห้องเต็มแบบในตารางสอน เช่น "ม.2/1" (ไม่มีระดับชั้นใช้เลขห้องอย่างเดียว) — แบนเนอร์หน้าแรกใช้ป้ายนี้
function roomFullLabel(r) {
  const lv = String(r.level || '').trim();
  return lv && r.room ? `${lv}/${r.room}` : roomLabel(r);
}
const HERO_WEEKDAY = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
let heroMsgTimer = 0;       // ตัวหมุนข้อความมาสคอตหน้าแรก (ล้างทุกครั้งที่วาดหน้าแรกใหม่)
const HERO_ROTATE_MS = 9000;
const HERO_MAX_BUBBLES = 5; // ตรงกับตำแหน่ง .hero-bb.p1–p5 ใน CSS

// ห้อง (การ์ดห้อง) ที่สอนในวัน day ตามตารางสอน เรียงตามคาบ · คืน null = ยังไม่มีตาราง (ให้แบนเนอร์ใช้วิธีเดิม)
// จับคู่ห้องแบบเดียวกับ ttFindSection (timetable.js): ป้าย "ชั้น/ห้อง" ตรงกัน → ลงท้ายด้วย /ห้อง → วิชาที่มีห้องเดียว
function heroRoomsForDay(sectionCards, tt, day, now = new Date()) {
  if (!tt || !Array.isArray(tt.entries) || !tt.entries.length || typeof ttLayoutDay !== 'function') return null;
  const norm = t => String(t || '').replace(/\s+/g, '');
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const seen = new Set(), rows = [];
  [...ttLayoutDay(tt.entries, day).values()].filter(e => e.kind === 'class' && e.courseId).sort((a, b) => a.period - b.period).forEach(e => {
    const cards = sectionCards.filter(c => c.courseId === e.courseId), cls = norm(e.cls);
    const card = cards.find(c => cls && norm(roomFullLabel(c)) === cls)
      || cards.find(c => cls && cls.endsWith('/' + norm(c.room)))
      || (cards.length === 1 ? cards[0] : null);
    if (!card || seen.has(card.sectionId)) return;
    seen.add(card.sectionId);
    const end = tt.periods && tt.periods[e.period + e.span - 1] ? ttMin(tt.periods[e.period + e.span - 1].end) : null;
    const start = tt.periods && tt.periods[e.period] ? ttMin(tt.periods[e.period].start) : null;
    rows.push({ card, ended: now.getDay() === day && end !== null && nowMin >= end, started: now.getDay() === day && start !== null && nowMin >= start });
  });
  return rows;
}

// ข้อความ + ห้องที่จะขึ้นบอลลูนของวัน day: มีตาราง = ห้องที่สอนวันนั้น · ไม่มีตาราง = 5 ห้องที่ค้างมากสุด (แบบเดิม)
// stat = ตัวเลขให้ heroMood ใช้ตัดสินอารมณ์ (hasTable: มีตารางสอนไหม · classes: จำนวนห้องที่สอนวันนั้น · active: ห้องที่มีนักเรียน+โครงสร้างคะแนน · late: ห้องที่ยังบันทึกไม่ครบ · ended: คาบของวันนั้นจบหมดแล้ว · started: คาบแรกของวันนี้เริ่มแล้ว — ไม่มีตาราง = undefined ให้ heroMood ใช้นาฬิกาแทน)
function heroState(sectionCards, tt, day, now = new Date(), group = 'buddharhythm') {
  const isActive = r => r.studentCount > 0 && r.state !== 'nostructure';
  const s = heroSayFor(group);
  const rows = heroRoomsForDay(sectionCards, tt, day, now);
  if (!rows) {
    const active = sectionCards.filter(isActive), late = active.filter(r => r.state !== 'complete').length;
    return {
      picks: active.slice().sort((a, b) => a.progress - b.progress).slice(0, HERO_MAX_BUBBLES),
      say: !active.length ? s.noRoom : late ? s.late(late) : s.allDone,
      stat: { hasTable: false, classes: 0, active: active.length, late, ended: false },
    };
  }
  const today = now.getDay() === day, when = today ? 'วันนี้' : 'วัน' + HERO_WEEKDAY[day];
  if (!rows.length) return { picks: [], say: today ? s.noClass(when) : s.noClassOther(when), stat: { hasTable: true, classes: 0, active: 0, late: 0, ended: false } };
  const act = rows.filter(x => isActive(x.card)), late = act.filter(x => x.card.state !== 'complete').length;
  // เกิน 5 ห้อง: วันนี้เอาคาบที่ยังไม่จบก่อน แล้วเรียงกลับตามคาบ
  const picked = act.slice().sort((a, b) => Number(a.ended) - Number(b.ended)).slice(0, HERO_MAX_BUBBLES);
  return {
    picks: act.filter(x => picked.includes(x)).map(x => x.card),
    say: s.classes(when, rows.length) + (!act.length ? '' : late ? s.classLate(late) : s.classDone),
    stat: { hasTable: true, classes: rows.length, active: act.length, late, ended: today && rows.every(x => x.ended), started: today && rows.some(x => x.started) },
  };
}

// ---- อารมณ์ของมาสคอตหน้าแรก (heroMood) ----
// mood: 'worry' ห้องค้างคะแนนเยอะ (เหงื่อ) · 'joy' บันทึกครบทุกห้อง (คอนเฟตติ) · 'rest' วันไม่มีคาบ/พักเที่ยง (จิบชา) · '' ปกติ
// อารมณ์มีเฉพาะ "วันนี้" — เลือกดูวันอื่นในตารางสอนแล้วมาสคอตกลับเป็นปกติ (ภาพทั้งหมดวาดด้วย CSS ที่ [data-mood] ของ .hero-sky — ไม่แตะไฟล์รูป 10 แบบ)
// time = ช่วงเวลา (heroTimeSlot → data-time) · day = วันสำคัญ (heroSpecialDay → data-day) — ก็มีเฉพาะ "วันนี้" เหมือนอารมณ์
// lines = ข้อความที่มาสคอตหมุนพูด: [ข้อความตามเวลา (พักเที่ยง/เลิกคาบ)] + สถานะห้อง + ข้อความประจำวันตามกลุ่มมาสคอต (BuddhaRhythm = ธรรมะ/กำลังใจ · WorkRhythm = ไอเดียเปิดคาบ) เลือกตามวันที่ ไม่สุ่ม
// ห่วง = ค้างอย่างน้อย HERO_WORRY_MIN ห้อง และ (สัดส่วนค้าง ≥ HERO_WORRY_RATIO ของห้องที่ต้องบันทึก หรือค้างถึงเพดาน HERO_WORRY_LATE ห้อง)
// และต้องเลยเวลาที่คาบแรกเริ่มแล้วเท่านั้น (ก่อนหน้านั้นยังไม่ถึงเวลาต้องกังวล)
const HERO_WORRY_MIN = 2, HERO_WORRY_RATIO = 0.4, HERO_WORRY_LATE = 5;
const HERO_SAVED_KEY = 'hero-saved-day', HERO_CELEBRATED_KEY = 'hero-celebrated-day';   // localStorage: วันที่ (YYYY-MM-DD) ที่บันทึกคะแนนล่าสุด / ที่ฉลองคอนเฟตติไปแล้ว
const HERO_LUNCH = [11 * 60 + 30, 13 * 60];             // ช่วงพักเที่ยง [เริ่ม, สิ้นสุด) เป็นนาทีของวัน
// ประโยควันสำคัญ — ขึ้นแทนที่ tip ประจำวันในวันนั้น (ทั้ง BuddhaRhythm และ WorkRhythm ใช้ร่วมกัน เพราะเป็นบริบทวัน ไม่ใช่ตัวละคร)
const HERO_DAY_LINES = {
  newyear:       'สวัสดีปีใหม่! ขอให้ปีนี้ราบรื่นทุกอย่างเลยนะ 🎆',
  christmas:     'Merry Christmas! 🎄 ขอให้มีความสุขในช่วงวันหยุดนี้',
  halloween:     'Happy Halloween! 🎃 วันนี้ห้องเรียนจะน่ากลัวสักนิดได้นะ',
  valentine:     'Happy Valentine\'s Day 💕 ขอให้วันนี้เต็มไปด้วยความรัก',
  songkran:      'สุขสันต์วันสงกรานต์! 💦 ระวังเปียกด้วยนะ',
  loykrathong:   'สุขสันต์วันลอยกระทง 🪔 ขอให้ทุกสิ่งลอยตามน้ำไปหมด',
  fathers:       'วันพ่อแห่งชาติ 👨 ขอบคุณพ่อทุกคนที่ทุ่มเทเพื่อครอบครัว',
  mothers:       'วันแม่แห่งชาติ 👩 ระลึกถึงพระคุณแม่ด้วยนะครับ',
  teacher:       'วันครูสากล 🍎 ขอบคุณครูทุกคนที่สร้างอนาคตของชาติ',
  worldteacher:  'วันครูโลก 🌍 ครูทั่วโลกกำลังทำสิ่งที่ยิ่งใหญ่อยู่เหมือนกัน',
  waikru:        'วันไหว้ครู 🙏 วันที่ศิษย์แสดงความกตัญญูต่อผู้ประสาทวิชา',
  children:      'วันเด็กแห่งชาติ 🎈 วันนี้เป็นวันของเด็กๆ โดยเฉพาะ',
  makha:         'วันมาฆบูชา 🕯 ระลึกถึงพระคุณของพระธรรม',
  visakha:       'วันวิสาขบูชา 🌸 วันสำคัญที่สุดในพระพุทธศาสนา',
  khaophansa:    'วันเข้าพรรษา 🕯 ช่วงเวลาแห่งการฝึกจิตและสำรวมใจ',
  chulalongkorn: 'วันปิยมหาราช 🌺 น้อมรำลึกถึงพระมหากรุณาธิคุณของรัชกาลที่ 5',
  constitution:  'วันรัฐธรรมนูญ 📜 ระลึกถึงความสำคัญของกฎหมายสูงสุด',
  labour:        'วันแรงงาน 💪 ขอบคุณทุกคนที่ขับเคลื่อนประเทศ',
  thai:          'วันภาษาไทย 📖 ภาษาไทยเป็นมรดกล้ำค่า ช่วยกันรักษาไว้นะ',
  science:       'วันวิทยาศาสตร์ 🔬 วันแห่งการตั้งคำถามและค้นหาคำตอบ',
};

// ประโยค state.say แยกตาม group
const HERO_SAY = {
  buddharhythm: {
    noRoom:   'ยังไม่มีห้องเรียนครับ ลองสร้างรายวิชาแรกกันเลยไหม',
    allDone:  'บันทึกคะแนนครบทุกห้องแล้ว ทำได้ดีมากครับ 🎉',
    late:     n => `ยังบันทึกคะแนนไม่ครบ ${n} ห้องครับ`,
    noClass:  when => `${when}ไม่มีคาบสอนครับ พักผ่อนได้เต็มที่เลย`,
    noClassOther: when => `${when}ไม่มีคาบสอนครับ`,
    classes:  (when, n) => `${when}สอน ${n} ห้องครับ`,
    classDone: ' · บันทึกคะแนนครบแล้ว 👍',
    classLate: n => ` · ยังบันทึกคะแนนไม่ครบ ${n} ห้อง`,
  },
  workrhythm: {
    noRoom:   'ยังไม่มีห้องเรียนเลย เริ่มสร้างวิชาแรกกันเถอะ!',
    allDone:  'ครบหมดแล้ว! เก่งมากเลยวันนี้ 🎉',
    late:     n => `ยังค้างอยู่ ${n} ห้อง จัดการด้วยนะ`,
    noClass:  when => `${when}ไม่มีคาบ! พักเต็มที่เลย`,
    noClassOther: when => `${when}ไม่มีคาบ`,
    classes:  (when, n) => `${when}สอน ${n} ห้อง`,
    classDone: ' · ครบแล้ว! 👍',
    classLate: n => ` · ค้างอีก ${n} ห้องนะ`,
  },
};
function heroSayFor(group) { return HERO_SAY[group] || HERO_SAY.buddharhythm; }

const HERO_TIPS = {
  buddharhythm: [
    'ธรรมะวันนี้ · ความไม่ประมาท เป็นทางไม่ตาย',
    'ธรรมะวันนี้ · ตนแลเป็นที่พึ่งแห่งตน',
    'ธรรมะวันนี้ · ใจเป็นหัวหน้า ใจเป็นใหญ่ ใจทำให้เกิดทุกสิ่ง',
    'ธรรมะวันนี้ · ความสันโดษ เป็นทรัพย์อย่างยิ่ง',
    'ธรรมะวันนี้ · ขันติ ความอดทน เป็นเครื่องเผาบาปอย่างยอด',
    'ธรรมะวันนี้ · ความไม่มีโรค เป็นลาภอย่างยิ่ง',
    'ธรรมะวันนี้ · ทำดีได้ดี ทำเดี๋ยวนี้ ทำตรงนี้',
    'กำลังใจวันนี้ · หายใจลึกๆ สามที ก่อนเข้าห้องเรียน',
    'กำลังใจวันนี้ · ทำวันนี้ให้เต็มที่ ก็ดีพอแล้ว',
    'กำลังใจวันนี้ · นักเรียนจำความใจดีของครูได้นานกว่าเนื้อหา',
    'กำลังใจวันนี้ · งานที่ยังไม่เสร็จ พรุ่งนี้ค่อยทำต่อได้',
    'กำลังใจวันนี้ · ละสายตาจากจอ มองไกลๆ สัก 20 วินาที',
    'กำลังใจวันนี้ · ชมนักเรียนหนึ่งคนด้วยเรื่องเล็กๆ ที่เขาตั้งใจ',
    'กำลังใจวันนี้ · ดื่มน้ำสักแก้ว แล้วค่อยไปต่อ',
  ],
  workrhythm: [
    'ไอเดียเปิดคาบ · ถามชวนคิด 1 ข้อ ให้คุยกับเพื่อนข้างๆ 30 วินาที',
    'ไอเดียเปิดคาบ · ให้นักเรียนชูนิ้ว 1-5 บอกว่าเข้าใจเรื่องที่แล้วแค่ไหน',
    'ไอเดียเปิดคาบ · สุ่มชื่อ 3 คน ให้สรุปคาบที่แล้วคนละประโยค',
    'ไอเดียเปิดคาบ · วอร์มอัพ 5 นาที ด้วยโจทย์ข้อเดียวบนกระดาน',
    'ไอเดียเปิดคาบ · ให้ทายหัวข้อวันนี้จากภาพหรือคำใบ้ 3 ข้อ',
    'ไอเดียเปิดคาบ · แบ่งกลุ่ม 4 คน ให้แต่ละคนมีบทบาทของตัวเอง',
    'ไอเดียเปิดคาบ · เล่าเหตุการณ์จริง 1 นาที ที่เกี่ยวกับเรื่องที่จะสอน',
    'กิจกรรมสั้นๆ · Think-Pair-Share: คิดคนเดียว คุยกับคู่ แล้วแชร์ให้ห้อง',
    'กิจกรรมสั้นๆ · ให้เพื่อนสอนเพื่อน 2 นาที แล้วสลับกัน',
    'กิจกรรมสั้นๆ · จับเวลา 3 นาที ให้เขียนทุกอย่างที่รู้เกี่ยวกับหัวข้อนี้',
    'กิจกรรมสั้นๆ · ให้ตั้งคำถามที่อยากรู้ 1 ข้อ ก่อนเริ่มเนื้อหา',
    'ปิดคาบ · Exit ticket: เขียนสิ่งที่ได้เรียนรู้ 1 ประโยคก่อนออกจากห้อง',
    'ปิดคาบ · ถามว่า "ถ้าจะเล่าให้เพื่อนฟัง 1 อย่าง จะเล่าอะไร"',
    'ปิดคาบ · ให้ยกตัวอย่างจากชีวิตจริงที่ใช้ความรู้ของวันนี้',
  ],
};
function heroMascotGroup() {
  const sk = typeof MASCOT_SKINS !== 'undefined' && typeof getMascotSkin === 'function' ? MASCOT_SKINS[getMascotSkin()] : null;
  return sk && sk.group === 'workrhythm' ? 'workrhythm' : 'buddharhythm';
}
// ---- ช่วงเวลาของวัน (data-time) ----
// morning 05:00–08:59 (แสงแดด) · evening หลังเลิกคาบสุดท้ายตั้งแต่ 15:00 ถึง 20:59 · night 21:00–04:59 (หมวกนอน + Zzz) · '' = ช่วงอื่น
// วันที่ไม่มีตารางสอน/ไม่มีคาบ ใช้นาฬิกาอย่างเดียว: ถือว่า "เลิกแล้ว" ตั้งแต่ 16:30
const HERO_MORNING = [5 * 60, 9 * 60], HERO_EVENING_FROM = 15 * 60, HERO_NIGHT_FROM = 21 * 60, HERO_DONE_NO_CLASS = 16 * 60 + 30;
function heroTimeSlot(st, min) {
  if (min >= HERO_NIGHT_FROM || min < HERO_MORNING[0]) return 'night';
  if (min < HERO_MORNING[1]) return 'morning';
  const done = st.ended || (!(st.hasTable && st.classes > 0) && min >= HERO_DONE_NO_CLASS);
  return done && min >= HERO_EVENING_FROM ? 'evening' : '';
}
// ---- วันสำคัญ (data-day) — ตารางวันที่ล้วนๆ ไม่ใช้ข้อมูลภายนอก ----
// แถว = [รหัส, จาก, ถึง?] · 'MM-DD' = ทุกปี (จาก > ถึง = ข้ามปีใหม่) · 'YYYY-MM-DD' = เฉพาะปีนั้น (วันที่ขยับตามจันทรคติ/โรงเรียน) · ลำดับก่อน = ชนะเมื่อซ้อนกัน
//   วันพ่อ 5 ธ.ค. · วันแม่ 12 ส.ค. · วันภาษาไทย 29 ก.ค. · วันวิทยาศาสตร์ 18 ส.ค. · คริสต์มาส 25 ธ.ค. (ตายตัว ไม่ต้องแก้)
//   วันครูโลก 5 ต.ค. · วันแรงงาน 1 พ.ค. · วันรัฐธรรมนูญ 10 ธ.ค. · วันปิยมหาราช 23 ต.ค. · วาเลนไทน์ 14 ก.พ. · ฮาโลวีน 31 ต.ค. (ตายตัว)
//   วันเด็ก (เสาร์ที่ 2 ของ ม.ค.) · วันไหว้ครู (พฤหัสที่ 2 ของ มิ.ย.) — คำนวณอัตโนมัติ ไม่ต้องใส่รายปี
//   วันไหว้ครู: โรงเรียนกำหนดเอง — ตั้งไว้เป็นวันพฤหัสที่ 2 ของมิถุนายน (แก้สูตรได้ใน heroCalcDays)
//   มาฆบูชา · วิสาขบูชา · เข้าพรรษา: จันทรคติ — ใส่รายปี ควรเทียบปฏิทินทุกปี
//   ลอยกระทง: คืนวันเพ็ญเดือน 12 — ใส่รายปีเพราะไม่มีสูตรตายตัว ควรเทียบปฏิทินทุกปี
// คำนวณวันเด็กและวันไหว้ครูสำหรับปีที่ต้องการ (ไม่ต้องแก้ไฟล์นี้เมื่อปีเปลี่ยน)
function heroCalcDays(year) {
  const p = n => String(n).padStart(2, '0');
  const fmt = d => year + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  // เสาร์ที่ 2 ของมกราคม
  const jan1 = new Date(year, 0, 1);
  const sat1 = new Date(year, 0, 1 + (6 - jan1.getDay() + 7) % 7);
  const children = new Date(sat1); children.setDate(sat1.getDate() + 7);
  // พฤหัสที่ 2 ของมิถุนายน
  const jun1 = new Date(year, 5, 1);
  const thu1 = new Date(year, 5, 1 + (4 - jun1.getDay() + 7) % 7);
  const waikru = new Date(thu1); waikru.setDate(thu1.getDate() + 7);
  return { children: fmt(children), waikru: fmt(waikru) };
}
const HERO_SPECIAL = [
  ['newyear',      '12-31', '01-02'],
  ['christmas',    '12-25'],
  ['halloween',    '10-31'],
  ['constitution', '12-10'],
  ['chulalongkorn','10-23'],
  ['fathers',      '12-05'],
  ['mothers',      '08-12'],
  ['worldteacher', '10-05'],
  ['labour',       '05-01'],
  ['valentine',    '02-14'],
  ['thai',         '07-29'],
  ['science',      '08-18'],
  ['teacher',      '01-16'],
  ['songkran',     '04-13', '04-15'],
  ['makha',      '2026-02-20'], ['makha',      '2027-03-11'], ['makha',      '2028-02-29'], ['makha',      '2029-02-17'], ['makha',      '2030-03-08'],
  ['visakha',    '2026-05-20'], ['visakha',    '2027-06-09'], ['visakha',    '2028-05-28'], ['visakha',    '2029-05-17'], ['visakha',    '2030-06-06'],
  ['khaophansa', '2026-07-20'], ['khaophansa', '2027-08-08'], ['khaophansa', '2028-07-28'], ['khaophansa', '2029-07-17'], ['khaophansa', '2030-08-05'],
  ['loykrathong', '2026-11-24'], ['loykrathong', '2027-11-13', '2027-11-14'], ['loykrathong', '2028-11-01', '2028-11-02'], ['loykrathong', '2029-11-21'], ['loykrathong', '2030-11-10'],
];
function heroSpecialDay(now = new Date()) {
  const p = n => String(n).padStart(2, '0'), md = p(now.getMonth() + 1) + '-' + p(now.getDate()), ymd = now.getFullYear() + '-' + md;
  // ตรวจวันเด็กและวันไหว้ครูจากสูตรคำนวณ (ไม่ต้องแก้รายปี)
  const calc = heroCalcDays(now.getFullYear());
  if (ymd === calc.children) return 'children';
  if (ymd === calc.waikru) return 'waikru';
  const hit = HERO_SPECIAL.find(([, a, b = a]) => { const k = a.length > 5 ? ymd : md; return a <= b ? k >= a && k <= b : k >= a || k <= b; });
  return hit ? hit[0] : '';
}
// วันที่ท้องถิ่น YYYY-MM-DD ใช้เทียบ "วันนี้" ของแฟลกใน localStorage
const heroDayKey = (now = new Date()) => now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
function heroStoreGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function heroStoreSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* โหมดส่วนตัว/เต็ม — ข้ามได้ */ } }
// scores.js เรียกทุกครั้งที่บันทึกคะแนน → joy ขึ้นได้เมื่อวันนี้ได้ลงมือบันทึกจริง (ไม่ใช่ครบมาตั้งแต่เมื่อวาน)
function heroMarkSaved(now = new Date()) { heroStoreSet(HERO_SAVED_KEY, heroDayKey(now)); }
function heroSavedToday(now = new Date()) { return heroStoreGet(HERO_SAVED_KEY) === heroDayKey(now); }
// ฉลองคอนเฟตติครั้งเดียวต่อวัน: true เฉพาะครั้งแรกที่ joy ขึ้นในวันนั้น (ครั้งต่อๆ ไปเหลือแค่ท่าดีใจนิ่งๆ)
function heroCelebrateOnce(now = new Date()) {
  const k = heroDayKey(now);
  if (heroStoreGet(HERO_CELEBRATED_KEY) === k) return false;
  heroStoreSet(HERO_CELEBRATED_KEY, k);
  return true;
}
// opts.savedToday: วันนี้มีการบันทึกคะแนนแล้ว (ส่งเข้ามาเพื่อให้ฟังก์ชันนี้ยังบริสุทธิ์/ทดสอบง่าย)
function heroMood(state, day, now = new Date(), group = 'buddharhythm', opts = {}) {
  if (now.getDay() !== day) return { mood: '', time: '', day: '', lines: [state.say] };
  const st = state.stat, min = now.getHours() * 60 + now.getMinutes();
  const lunch = min >= HERO_LUNCH[0] && min < HERO_LUNCH[1];
  // ไม่มีตาราง (started = undefined) → ถือว่าเริ่มงานเมื่อพ้นช่วงเช้า (09:00)
  const started = st.started === undefined ? min >= HERO_MORNING[1] : st.started || st.ended;
  const worry = st.active > 0 && started && st.late >= HERO_WORRY_MIN && (st.late / st.active >= HERO_WORRY_RATIO || st.late >= HERO_WORRY_LATE);
  // joy = รางวัลของการทำงาน: ครบทุกห้อง และ (คาบวันนี้จบหมดแล้ว หรือวันนี้เพิ่งบันทึกคะแนน)
  const joy = st.active > 0 && st.late === 0 && (st.ended || !!opts.savedToday);
  const mood = st.hasTable && st.classes === 0 ? 'rest' : worry ? 'worry' : joy ? 'joy' : lunch ? 'rest' : '';
  const tips = HERO_TIPS[group] || HERO_TIPS.buddharhythm;
  const dayNo = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);   // วันที่ท้องถิ่นเป็นเลขวัน → เปลี่ยนข้อความวันละครั้ง
  const isWork = group === 'workrhythm';
  const lines = [state.say];
  if (lunch)             lines.unshift(isWork ? 'พักกินข้าวก่อนเลย ☕ กลับมาลุยต่อได้' : 'พักทานข้าวก่อนนะครับ ☕');
  else if (mood === 'worry') lines.unshift(isWork ? 'ยังค้างอยู่หลายห้องเลย จัดการด่วน!' : 'ยังมีห้องที่รอบันทึกอยู่ครับ ค่อยๆ ทำไปนะ');
  else if (mood === 'joy')   lines.unshift(isWork ? 'เสร็จครบหมดแล้ว! เก่งมากจริงๆ 🎉'  : 'เยี่ยมมากครับ บันทึกครบหมดแล้ว! 🎉');
  else if (mood === 'rest' && !lunch) lines.unshift(isWork ? 'วันนี้ไม่มีคาบ! พักเต็มที่ได้เลย 😄' : 'วันนี้ไม่มีคาบสอนครับ พักผ่อนได้เลย');
  else if (st.ended)         lines.unshift(isWork ? 'จบแล้ว! กลับบ้านได้เลยวันนี้ 👏'    : 'วันนี้เก่งมากครับ เหนื่อยแล้ว พักผ่อนได้เลย');
  // วันสำคัญ: ใส่ประโยคพิเศษแทน tip ประจำวัน
  const specialDay = heroSpecialDay(now);
  const dayLine = specialDay && HERO_DAY_LINES[specialDay];
  lines.push(dayLine || tips[((dayNo % tips.length) + tips.length) % tips.length]);
  return { mood, time: heroTimeSlot(st, min), day: specialDay, lines };
}
function heroBubblesHtml(picks) {
  return picks.map((r, i) => {
    const t = roomTone(r);
    return `<button type="button" class="hero-bb p${i + 1} ${t.cls}" style="--p:${r.progress}" data-course-id="${r.courseId}" data-section-id="${r.sectionId}" title="${escapeHtml(r.courseName)} · ${escapeHtml(roomFullLabel(r))}"><em>${t.label}</em><b>${r.progress}%</b><small>${escapeHtml(roomFullLabel(r))}</small></button>`;
  }).join('');
}
// สีประจำวิชา: วิชาต่างกันได้สีต่างกัน (วนตามลำดับวิชา) ทุกห้องของวิชาเดียวกันใช้สีเดียวกัน
const SUBJECT_COLORS = ['var(--viz-blue)', 'var(--viz-orange)', 'var(--viz-green)', 'var(--viz-pink)', 'var(--viz-purple)', 'var(--viz-amber)', 'var(--viz-teal)', 'var(--viz-red)', 'var(--viz-sky)', 'var(--viz-indigo)'];
function subjectColorMap(sectionCards) {
  const m = new Map();
  sectionCards.forEach(r => { if (!m.has(r.courseId)) m.set(r.courseId, SUBJECT_COLORS[m.size % SUBJECT_COLORS.length]); });
  return m;
}
// แถบที่ค้างบนหน้าจอเวลาเลื่อน: รูปโปรไฟล์ (ซ้าย) — วางนอก .dash เพื่อให้ค้างตลอดหน้า · ไอคอนอากาศย้ายไปเป็นปุ่มลอยทั้งแอปใน index.html (.hero-wx) เพื่อให้เห็นทุกหน้า
// รูปดึงจากชิปผู้ใช้ในเมนูข้าง (auth.js ตั้งไว้แล้วผ่าน safePhotoUrl) · ไม่มีรูปใช้ตัวอักษรแรกของชื่อ
function buildHeroPinHtml() {
  const photoEl = document.getElementById('user-photo'), nameEl = document.getElementById('user-name');
  const photo = photoEl ? photoEl.getAttribute('src') : '', name = nameEl ? nameEl.textContent.trim() : '';
  const av = photo ? `<img src="${escapeHtml(photo)}" alt="" referrerpolicy="no-referrer">` : escapeHtml(Array.from(name)[0] || 'ค');
  return `
    <div class="hero-pin">
      <div class="hero-av" aria-hidden="true">${av}</div>
    </div>`;
}
// ตัวประกอบของมาสคอต (หยดเหงื่อ · กองใบงาน · ถ้วยชาร้อน+ไอ+ผ้าพันคอ · ชานมเย็น · ร่ม · คอนเฟตติ · แสงเช้า · หมวกนอน+Zzz · พัด · แว่นกันแดด · ของวันสำคัญ) — ซ่อน/โชว์ด้วย CSS ตาม .hero-sky[data-mood] (อารมณ์) · [data-time] (ช่วงเวลา) · [data-day] (วันสำคัญ) และ [data-wx]/[data-drink]/[data-heat] (อากาศ) ล้วนๆ
const HERO_FX_HTML = '<div class="hero-fx" aria-hidden="true">' + '<i></i>'.repeat(12) + '</div>';
const HERO_MASCOT_FX_HTML = '<span class="hm-drop d1"></span><span class="hm-drop d2"></span><span class="hm-papers"><b></b><b></b><b></b></span><span class="hm-cup"><i></i><i></i><i></i></span><span class="hm-glass"><i></i><i></i></span>' +
  '<span class="hm-umb"><svg viewBox="0 0 200 100" aria-hidden="true" focusable="false"><path class="hm-ol" d="M100 94V148"/><path class="hm-fp" d="M100 8C41.7 8 3.2 50 6 96Q24.8 76 43.6 96Q62.4 76 81.2 96Q100 76 118.8 96Q137.6 76 156.4 96Q175.2 76 194 96C196.8 50 158.3 8 100 8Z"/><path class="hm-fs" d="M100 8C41.7 8 3.2 50 6 96Q24.8 76 43.6 96C41.9 50 65 8 100 8Z"/><path class="hm-fs" d="M100 8C88.3 8 80.6 50 81.2 96Q100 76 118.8 96C119.4 50 111.7 8 100 8Z"/><path class="hm-fs" d="M100 8C135 8 158.1 50 156.4 96Q175.2 76 194 96C196.8 50 158.3 8 100 8Z"/><path class="hm-sm" d="M100 8C65 8 41.9 50 43.6 96"/><path class="hm-sm" d="M100 8C88.3 8 80.6 50 81.2 96"/><path class="hm-sm" d="M100 8C111.7 8 119.4 50 118.8 96"/><path class="hm-sm" d="M100 8C135 8 158.1 50 156.4 96"/><path class="hm-ol" d="M100 8C41.7 8 3.2 50 6 96Q24.8 76 43.6 96Q62.4 76 81.2 96Q100 76 118.8 96Q137.6 76 156.4 96Q175.2 76 194 96C196.8 50 158.3 8 100 8Z"/><path class="hm-ol" d="M100 8V0"/></svg></span>' +
  '<span class="hm-sun"></span><span class="hm-hat"><svg viewBox="0 0 100 66" aria-hidden="true" focusable="false"><path class="hm-fi hm-ol" d="M9 52C5 22 25 4 49 4C70 4 85 14 92 30C95 37 95 44 95 52Z"/><path class="hm-stripe" d="M22 42C22 28 29 16 40 11"/><path class="hm-stripe" d="M40 42C40 30 46 19 56 15"/><path class="hm-stripe" d="M58 42C58 33 64 25 73 22"/><path class="hm-fp hm-ol" d="M14 45H86C92 45 96 48.5 96 53.5C96 58.5 92 62 86 62H14C8 62 4 58.5 4 53.5C4 48.5 8 45 14 45Z"/><circle class="hm-fp hm-ol" cx="90" cy="20" r="9.5"/></svg></span><span class="hm-zz"><i><svg viewBox="0 0 20 22" aria-hidden="true" focusable="false"><path class="hm-zo" d="M5 5H15L5 17H15"/><path class="hm-zi" d="M5 5H15L5 17H15"/></svg></i><i><svg viewBox="0 0 20 22" aria-hidden="true" focusable="false"><path class="hm-zo" d="M5 5H15L5 17H15"/><path class="hm-zi" d="M5 5H15L5 17H15"/></svg></i><i><svg viewBox="0 0 20 22" aria-hidden="true" focusable="false"><path class="hm-zo" d="M5 5H15L5 17H15"/><path class="hm-zi" d="M5 5H15L5 17H15"/></svg></i></span>' +
  '<span class="hm-fan"><svg viewBox="0 0 100 86" aria-hidden="true" focusable="false"><path class="hm-fp" d="M50 78L3.2 51A18.4 18.4 0 0 1 18.3 34.3A18.4 18.4 0 0 1 38.8 25.2A18.4 18.4 0 0 1 61.2 25.2A18.4 18.4 0 0 1 81.7 34.3A18.4 18.4 0 0 1 96.8 51Z"/><path class="hm-fg" d="M50 78L3.2 51A18.4 18.4 0 0 1 18.3 34.3Z"/><path class="hm-fg" d="M50 78L38.8 25.2A18.4 18.4 0 0 1 61.2 25.2Z"/><path class="hm-fg" d="M50 78L81.7 34.3A18.4 18.4 0 0 1 96.8 51Z"/><path class="hm-sm" d="M50 78L18.3 34.3"/><path class="hm-sm" d="M50 78L38.8 25.2"/><path class="hm-sm" d="M50 78L61.2 25.2"/><path class="hm-sm" d="M50 78L81.7 34.3"/><path class="hm-ol" d="M50 78L3.2 51A18.4 18.4 0 0 1 18.3 34.3A18.4 18.4 0 0 1 38.8 25.2A18.4 18.4 0 0 1 61.2 25.2A18.4 18.4 0 0 1 81.7 34.3A18.4 18.4 0 0 1 96.8 51Z"/><path class="hm-fa hm-ol" d="M44.5 81Q44.5 76 49 76H51Q55.5 76 55.5 81V93Q55.5 99 50 99Q44.5 99 44.5 93Z"/><circle class="hm-fp hm-ol" cx="50" cy="77" r="3.6"/></svg></span><span class="hm-shades"><svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="hm-frame" d="M5 7Q1 6.5 -3 9.5"/><path class="hm-frame" d="M95 7Q99 6.5 103 9.5"/><path class="hm-frame" d="M47.5 8Q50 5.5 52.5 8"/><path class="hm-fk hm-frame" d="M10 3H41C46.5 3 49 6.5 48 12C46 23 38.5 29 27 29C15 29 6 23 4 13C3 7 5.5 3 10 3Z"/><path class="hm-fk hm-frame" d="M90 3H59C53.5 3 51 6.5 52 12C54 23 61.5 29 73 29C85 29 94 23 96 13C97 7 94.5 3 90 3Z"/><path class="hm-hl" d="M12 10Q17 10.5 20 15"/><path class="hm-hl" d="M60 10Q65 10.5 68 15"/></svg></span><span class="hm-scarf"><svg viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true" focusable="false"><g transform="rotate(-7 80 16)"><path class="hm-fr" d="M70 12H92V40C92 48 87 52 81 52C75 52 70 48 70 40Z"/><path class="hm-band" d="M70.9 21H91.1"/><path class="hm-band" d="M70.9 32H91.1"/><path class="hm-ol" d="M70 12H92V40C92 48 87 52 81 52C75 52 70 48 70 40Z"/></g><path class="hm-fr" d="M3 9C3 4 14 2.5 50 2.5C86 2.5 97 4 97 9C97 18 78 24.5 50 24.5C22 24.5 3 18 3 9Z"/><path class="hm-band" d="M8.2 5.7L11.1 17.4"/><path class="hm-band" d="M19.8 4.1L24.1 21.4"/><path class="hm-band" d="M31.6 3.6L36.5 23.1"/><path class="hm-band" d="M43.6 3.4L48.6 23.6"/><path class="hm-band" d="M55.6 3.4L60.6 23.3"/><path class="hm-band" d="M67.6 3.5L72.2 22.0"/><path class="hm-band" d="M79.8 4.0L83.6 19.3"/><path class="hm-band" d="M90.1 5.2L92.5 15.0"/><path class="hm-ol" d="M3 9C3 4 14 2.5 50 2.5C86 2.5 97 4 97 9C97 18 78 24.5 50 24.5C22 24.5 3 18 3 9Z"/></svg></span><span class="hm-day"></span>';
// ---- ตัวประกอบตามอากาศ (heroWeather) ----
// ใช้ข้อมูลชุดเดียวกับปุ่มอากาศ (loadWeather · แคช 10 นาที ไม่ยิงเพิ่ม)
//   data-wx="rain"     = ฝนปรอย/ฝนตก/พายุฝน (ตรงกับ wxSky ที่ขึ้น rain-* / storm) → ร่ม
//   data-drink="hot"   = อากาศเย็น (รู้สึกเหมือน < HERO_COOL_C) → ตอนพักเป็นถ้วยชาร้อนแทนชานมเย็น · ไม่มีข้อมูลอากาศ = ชานมเย็น
const HERO_COOL_C = 24;
const HERO_HOT_C = 35;   // รู้สึกเหมือน ≥ ค่านี้ → data-heat="hot" (กลางวัน = แว่นกันแดด · กลางคืน = พัดมือ) · ใช้ apparent_temperature ตัวเดิม ไม่ยิง API เพิ่ม
//   data-drink="hot" ยังมีผ้าพันคอด้วย (อากาศเย็นทั้งวัน ไม่ใช่แค่ตอนพัก)
let heroWx = { rain: false, hotDrink: false, hot: false };
function heroWxFrom(w) {
  const sky = wxSky(w.weather_code, w.is_day), feel = Number(w.apparent_temperature);
  return { rain: sky === 'storm' || sky.startsWith('rain-'), hotDrink: feel < HERO_COOL_C, hot: feel >= HERO_HOT_C };
}
function heroWxApply(sky) {
  if (!sky) return;
  if (heroWx.rain) sky.setAttribute('data-wx', 'rain'); else sky.removeAttribute('data-wx');
  if (heroWx.hotDrink) sky.setAttribute('data-drink', 'hot'); else sky.removeAttribute('data-drink');
  if (heroWx.hot) sky.setAttribute('data-heat', 'hot'); else sky.removeAttribute('data-heat');
}
function heroWxAttrs() { return (heroWx.rain ? ' data-wx="rain"' : '') + (heroWx.hotDrink ? ' data-drink="hot"' : '') + (heroWx.hot ? ' data-heat="hot"' : ''); }
function heroWeather() {
  loadWeather().then(w => {
    heroWx = heroWxFrom(w);
    heroWxApply(document.querySelector('.hero-sky'));
  }).catch(() => {});
}
function buildHeroHtml(sectionCards, tt) {
  const today = new Date().getDay();
  const _heroGroup = heroMascotGroup();
  const hs = heroState(sectionCards, tt, today, new Date(), _heroGroup), hm = heroMood(hs, today, new Date(), _heroGroup, { savedToday: heroSavedToday() });
  const { picks } = hs, say = hm.lines[0];
  const date = new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' });
  return `
    <section class="hero" aria-label="ภาพรวมรายวิชา">
      <header class="hero-top">
        <div class="hero-hi">
          <h1>${heroGreeting(_heroGroup)}</h1>
          <span class="hero-chip">${HERO_ICON_CAL}<span>${escapeHtml(date)}</span></span>
        </div>
      </header>
      <div class="hero-sky" data-mood="${hm.mood}"${heroWxAttrs()}>
        ${HERO_SKY_ART}<i class="hero-spark s1"></i><i class="hero-spark s2"></i><i class="hero-spark s3"></i><i class="hero-spark s4"></i>
        <div class="hero-say" id="hero-say">${escapeHtml(say)}</div>
        ${HERO_FX_HTML}
        <div class="hero-bbs" id="hero-bbs">${heroBubblesHtml(picks)}</div>
        <div class="hero-mascot is-clickable" id="hero-mascot"><img src="${mascotLogo()}" alt="${mascotAlt()}" width="97" height="97" data-mascot-logo>${HERO_MASCOT_FX_HTML}</div>
      </div>
    </section>`;
}

function buildRoomsHtml(sectionCards) {
  if (!sectionCards.length) return '';
  const colors = subjectColorMap(sectionCards);
  return `
    <section class="rooms" aria-label="ความคืบหน้า">
      <div class="rooms-head">
        <h2 class="section-title">ความคืบหน้า</h2>
        <button type="button" class="btn btn-ghost btn-sm" data-go="courses">ดูทั้งหมด</button>
      </div>
      <div class="rooms-grid">
        ${sectionCards.map(r => `<button type="button" class="room-ring" style="--p:${r.progress}; --c:${colors.get(r.courseId)}" data-course-id="${r.courseId}" data-section-id="${r.sectionId}" title="${escapeHtml(r.courseName)} · ห้อง ${escapeHtml(r.room)}"><span class="rr-dial"><span class="rr-in">${escapeHtml(roomRingLabel(r))}</span></span><small>${r.progress}%</small></button>`).join('')}
      </div>
    </section>`;
}
// โน้ตและงาน (โพสต์อิต): โครงอยู่ตรงนี้ · รายการเดียว เรียงโน้ตที่มีวันที่ใกล้วันนี้ก่อน ที่เหลือตามลำดับที่สร้าง · ข้อมูลกับการทำงานอยู่ใน js/notes.js (lazy · initNotesBoard)
function buildNotesHtml() {
  return `
    <section class="notes" id="notes" aria-label="โน้ตและงาน">
      <div class="notes-head">
        <h2 class="section-title">โน้ตและงาน</h2>
        <div class="notes-tools">
          <div class="pi-filter" id="notes-filter" role="group" aria-label="กรองรายการ">
            ${[['all', 'ทั้งหมด'], ['todo', 'ยังไม่ทำ'], ['done', 'ทำแล้ว']].map(([k, t]) => `<button type="button" class="pi-fb" data-f="${k}" aria-pressed="${k === 'all'}">${t}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="pi-board" id="notes-board"></div>
    </section>`;
}

async function renderDashboard() {
  const view = document.getElementById('view');
  showLoading('dash');

  // ตารางสอนโหลดคู่กับรายวิชา (แบนเนอร์ใช้เลือกห้องของวัน) — มีสำเนาในเครื่องแล้วใช้เลย แล้วรีเฟรชเบื้องหลัง · โหลดไม่ได้ = แบนเนอร์ใช้วิธีเดิม
  const ttLoad = () => loadModule('timetable').then(() => loadTimetable()).catch(err => { console.warn('โหลดตารางสอนสำหรับแบนเนอร์ไม่สำเร็จ:', err); return null; });
  const [{ courses, sectionCards, totalStudents, totalProgressSum }, ttNow] = await Promise.all([loadCoursesWithGrades(), AppState.timetable ? Promise.resolve(AppState.timetable) : ttLoad()]);
  const usedCache = !!AppState.timetable, tt = ttNow;
  if (tt) AppState.timetable = tt;
  AppState.courses = courses;

  const avgProgress = courses.length ? Math.round(totalProgressSum / courses.length) : 0;

  view.innerHTML = `
    ${buildHeroPinHtml()}
    <div class="dash">
    ${buildDashWithWidgets(sectionCards, tt, courses, totalStudents, totalProgressSum)}
    </div>
  `;

  view.querySelectorAll('.room-ring').forEach(el => el.addEventListener('click', () => openCourseSection(el.dataset.courseId, el.dataset.sectionId)));
  // แบนเนอร์: บอลลูนห้อง (วาดใหม่ได้เมื่อเปลี่ยนวัน จึงดักที่พื้นท้องฟ้า) · เลือกวันในตารางสอน = แบนเนอร์แสดงห้องของวันนั้น
  let heroDay = new Date().getDay(), heroTt = tt, heroLines = [], heroLine = 0;
  // วาดแบนเนอร์ใหม่: บอลลูนห้อง + อารมณ์ + ข้อความ (next = ข้ามไปข้อความถัดไปของรอบหมุน · ไม่ใช่ = เริ่มที่ข้อความแรก)
  const heroDraw = (next) => {
    const bbs = document.getElementById('hero-bbs'), say = document.getElementById('hero-say');
    if (!bbs || !say) return;
    const now = new Date(), _grp = heroMascotGroup(), s = heroState(sectionCards, heroTt, heroDay, now, _grp), m = heroMood(s, heroDay, now, _grp, { savedToday: heroSavedToday(now) });
    heroLines = m.lines; heroLine = next ? (heroLine + 1) % heroLines.length : 0;
    say.textContent = heroLines[heroLine]; bbs.innerHTML = heroBubblesHtml(s.picks);
    const sky = view.querySelector('.hero-sky');
    if (sky) {
      sky.setAttribute('data-mood', m.mood);
      // คอนเฟตติเล่นรอบเดียวต่อวัน (ครั้งแรกที่ joy ขึ้น) · ออกจาก joy เมื่อไรค่อยเคลียร์ · ค้างอยู่ใน joy = ไม่เริ่มเล่นซ้ำ
      if (m.mood !== 'joy') sky.removeAttribute('data-celebrate');
      else if (!sky.hasAttribute('data-celebrate') && heroCelebrateOnce(now)) sky.setAttribute('data-celebrate', '');
      [['data-time', m.time], ['data-day', m.day]].forEach(([k, v]) => { if (v) sky.setAttribute(k, v); else sky.removeAttribute(k); });
    }
  };
  // มาสคอตหมุนพูดทุก 9 วินาที (หยุดตอนแท็บถูกซ่อน · เลิกเองเมื่อออกจากหน้าแรก) · แตะมาสคอต = ข้อความถัดไปทันที
  const heroRotate = () => {
    clearInterval(heroMsgTimer);
    heroMsgTimer = setInterval(() => {
      if (!document.getElementById('hero-say')) clearInterval(heroMsgTimer);
      else if (!document.hidden) heroDraw(true);
    }, HERO_ROTATE_MS);
  };
  heroRotate();
  document.getElementById('hero-mascot')?.addEventListener('click', ev => {
    heroDraw(true); heroRotate();
    const m = ev.currentTarget;
    // เด้งยืด-บีบ (hop) แล้วตามด้วยกระพริบตา (wink) — กดรัวเริ่มใหม่ทุกครั้ง
    m.classList.remove('is-picked', 'is-wink'); void m.offsetWidth;
    m.classList.add('is-picked');
    m.addEventListener('animationend', e => {
      if (e.target !== m) return;
      m.classList.remove('is-picked');
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        m.classList.add('is-wink');
        m.addEventListener('animationend', e2 => { if (e2.target === m.querySelector('img')) m.classList.remove('is-wink'); }, { once: true });
      }
    }, { once: true });
  });
  heroDraw();
  view.querySelector('.hero-sky')?.addEventListener('click', ev => {
    const b = ev.target.closest('.hero-bb');
    if (b) openCourseSection(b.dataset.courseId, b.dataset.sectionId);
  });
  document.getElementById('ttw-days')?.addEventListener('click', ev => {
    const b = ev.target.closest('[data-day]'); if (!b) return;
    heroDay = Number(b.dataset.day); heroDraw();
  });
  if (tt && usedCache) { // ใช้สำเนาในเครื่อง → รีเฟรชเบื้องหลังแล้ววาดแบนเนอร์ใหม่ถ้าตารางเปลี่ยน
    ttLoad().then(fresh => {
      if (!fresh || !view.isConnected || JSON.stringify(fresh.entries) === JSON.stringify(tt.entries)) return;
      AppState.timetable = fresh; heroTt = fresh; heroDraw();
    });
  }
  view.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));
  wireRoomCompare(courses);
  initWidgetSystem();
  initWeather();
  heroWeather();
  // โน้ตและงาน: โหลด js/notes.js แบบ lazy แล้วค่อยวาด — ไม่หน่วงการแสดงหน้าแรก
  loadModule('notes').then(() => {
    const n = document.getElementById('notes');
    if (n && n.isConnected) return initNotesBoard(n);
  }).catch(err => console.error(err));
  // วิดเจ็ตตารางสอน: โหลด js/timetable.js แบบ lazy แล้วค่อยวาด — ไม่หน่วงการแสดงหน้าแรก
  loadModule('timetable').then(() => {
    const w = document.getElementById('tt-widget');
    if (w && w.isConnected) return initTimetableWidget(w);
  }).catch(err => console.error(err));
}

// ==========================================================================
// สรุปผลการเรียน — ตารางตามแบบฟอร์ม (ระดับชั้น / ห้อง / N / เกรด 4–0 / n / ร / มส.)
// ==========================================================================

const GS_GRADE_COLS = [4, 3.5, 3, 2.5, 2, 1.5, 1, 0];

function gradeSummaryCounts(students) {
  // n นับเฉพาะนักเรียนที่มีคะแนนบันทึกแล้ว — คนที่ยังไม่มีคะแนนเลยรวมอยู่ใน N แต่ยังไม่นับเป็นเกรด 0
  const counts = GS_GRADE_COLS.map(() => 0);
  students.forEach(s => {
    if (!s.hasScore) return;
    const i = GS_GRADE_COLS.indexOf(parseFloat(s.grade));
    if (i >= 0) counts[i]++;
  });
  return { N: students.length, counts, n: counts.reduce((a, b) => a + b, 0) };
}

function gradeSummaryCells(row) {
  return `
    <td class="num">${row.N}</td>
    ${row.counts.map(c => `<td class="num">${c || ''}</td>`).join('')}
    <td class="num gs-n">${row.n}</td>
    <td class="num"></td>
    <td class="num"></td>`;
}

function buildGradeSummaryHtml(courses, year) {
  const filtered = year === '__all__' ? courses : courses.filter(c => (c.year || '').toString().trim() === year);
  if (filtered.length === 0) {
    return `<div class="empty-state u-py-16">ไม่มีวิชาที่เปิดสอนในปีการศึกษานี้</div>`;
  }
  let no = 0;
  const body = filtered.map(c => {
    const rooms = c.roomsData || [];
    const head = `
      <tr class="gs-course" style="--cc:${courseColor(c)}">
        <td colspan="15"><span class="course-dot" style="--c:${courseColor(c) || 'var(--primary)'}"></span>${escapeHtml(c.name)}${c.code ? ` <span class="gs-code">(${escapeHtml(c.code)})</span>` : ''}</td>
      </tr>`;
    const rows = rooms.map(r => {
      no++;
      return `
      <tr class="gs-row" style="--cc:${courseColor(c)}" data-course-id="${c.id}" data-section-id="${r.sectionId}" title="เปิดหน้าบันทึกคะแนน">
        <td class="num gs-no">${no}</td>
        <td>${escapeHtml(c.level || '')}</td>
        <td>${escapeHtml(r.room)}</td>
        ${gradeSummaryCells(gradeSummaryCounts(r.students))}
      </tr>`;
    }).join('');
    let total = '';
    if (rooms.length > 1) {
      total = `
      <tr class="gs-total" style="--cc:${courseColor(c)}">
        <td colspan="3">รวมทุกห้อง</td>
        ${gradeSummaryCells(gradeSummaryCounts(rooms.flatMap(r => r.students)))}
      </tr>`;
    }
    return head + rows + total;
  }).join('');

  return `
    <div class="gs-wrap">
      <table class="gs-table">
        <thead>
          <tr>
            <th rowspan="3" class="gs-no">ที่</th>
            <th rowspan="3">ระดับชั้น</th>
            <th rowspan="3">ห้อง</th>
            <th rowspan="3">จำนวนนักเรียน<br>ทั้งหมด (N)</th>
            <th colspan="11">จำนวนนักเรียน (คน)</th>
          </tr>
          <tr>
            <th colspan="9">ผ่านการประเมิน (X)</th>
            <th colspan="2">ไม่ผ่านการประเมิน</th>
          </tr>
          <tr>
            ${GS_GRADE_COLS.map(g => `<th>${g}</th>`).join('')}
            <th>รวม (n)</th>
            <th>ร</th>
            <th>มส.</th>
          </tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
}

function wireGradeSummaryRows() {
  document.querySelectorAll('.gs-row').forEach(tr => {
    tr.addEventListener('click', () => openCourseSection(tr.dataset.courseId, tr.dataset.sectionId));
  });
}

// ==========================================================================
// สถิติเกรดรายวิชา — กรองตามปีการศึกษา, เลือกดูรายห้องหรือทุกห้องรวมกันได้
// ==========================================================================

function buildGradeStatsBodyHtml(courses, year) {
  const filtered = year === '__all__' ? courses : courses.filter(c => (c.year || '').toString().trim() === year);
  if (filtered.length === 0) {
    return `<div class="empty-state u-py-12">ไม่มีวิชาที่เปิดสอนในปีการศึกษานี้</div>`;
  }
  return `<div class="grade-stat-grid">` + filtered.map(c => {
    const totalInCourse = c.roomsData.reduce((sum, r) => sum + r.students.length, 0);
    return `
      <div class="grade-stat-card">
        <div class="gsc-head">
          <div class="gsc-title">
            <span class="course-dot" style="--c:${courseColor(c) || 'var(--primary)'}"></span>
            <span class="gsc-name">${escapeHtml(c.name)}</span>
          </div>
          <select class="grade-room-filter" data-course-id="${c.id}">
            <option value="__all__">ทุกห้อง (${totalInCourse})</option>
            ${c.roomsData.map(r => `<option value="${r.sectionId}">ห้อง ${escapeHtml(r.room)} (${r.students.length})</option>`).join('')}
          </select>
        </div>
        <div class="grade-stat-body" data-course-id="${c.id}">${renderGradeDistribution(c, '__all__')}</div>
      </div>
    `;
  }).join('') + `</div>`;
}

function wireGradeRoomFilters(courses) {
  document.querySelectorAll('.grade-room-filter').forEach(sel => {
    sel.addEventListener('change', () => {
      const course = courses.find(c => c.id === sel.dataset.courseId);
      const bodyEl = document.querySelector(`.grade-stat-body[data-course-id="${sel.dataset.courseId}"]`);
      if (course && bodyEl) bodyEl.innerHTML = renderGradeDistribution(course, sel.value);
    });
  });
}

function renderGradeDistribution(course, roomFilter) {
  const students = roomFilter === '__all__'
    ? course.roomsData.flatMap(r => r.students)
    : (course.roomsData.find(r => r.sectionId === roomFilter)?.students || []);

  if (students.length === 0) {
    return `<div class="empty-state u-py-12">ยังไม่มีนักเรียน/คะแนนในห้องนี้</div>`;
  }

  const gradeScale = course.gradeScale;
  const gradeCounts = {};
  gradeScale.forEach(g => { gradeCounts[g.grade] = 0; });
  let sumTotal = 0;
  students.forEach(s => {
    gradeCounts[s.grade] = (gradeCounts[s.grade] || 0) + 1;
    sumTotal += s.total;
  });
  const avg = (sumTotal / students.length).toFixed(1);
  const maxCount = Math.max(1, ...Object.values(gradeCounts));

  return `
    <div class="gsc-meta">นักเรียน ${students.length} คน • คะแนนเฉลี่ย ${avg}</div>
    ${gradeScale.map(g => `
      <div class="dist-row">
        <span class="g-label">${escapeHtml(g.grade)}</span>
        <div class="g-bar-track"><div class="g-bar-fill" style="--p:${((gradeCounts[g.grade] || 0) / maxCount) * 100}%"></div></div>
        <span class="g-count">${gradeCounts[g.grade] || 0}</span>
      </div>
    `).join('')}
  `;
}

function openCourseSection(courseId, sectionId) {
  AppState.currentRoute = 'course';
  AppState.currentCourseId = courseId;
  AppState.currentSectionId = sectionId;
  AppState.currentTab = 'scores';
  NavHistory.record({ kind: 'course', courseId });
  setActiveNav(null);
  markViewPending();
  renderCourseShell();
}

// ==========================================================================
// กราฟเส้นเทียบรายห้อง (ในวิชาเดียวกัน): คะแนนสูงสุด / เฉลี่ย / ต่ำสุด ของคะแนนรวม
// แสดงเฉพาะวิชาที่มี 2 ห้องขึ้นไป · คิดจากนักเรียนที่มีคะแนนบันทึกแล้วเท่านั้น
// ==========================================================================
const RC_SERIES = [
  { key: 'max', label: 'สูงสุด', cls: 'rc-s-max' },
  { key: 'avg', label: 'เฉลี่ย', cls: 'rc-s-avg' },
  { key: 'min', label: 'ต่ำสุด', cls: 'rc-s-min' },
];
const RC_GEO = { l: 34, r: 14, t: 16, b: 30 };
// ความกว้างวาดตามความกว้างจริงของการ์ด เพื่อให้ตัวอักษรขนาดคงที่ทั้งบนมือถือและเดสก์ท็อป
function rcSize() {
  const body = document.getElementById('rc-body');
  const plot = body?.querySelector('.rc-plot');
  const w = Math.round(body?.clientWidth || 520);
  const W = Math.max(280, Math.min(1600, w));
  // จอกว้าง: การ์ดยืดตามความสูงแถว → วาดกราฟให้เต็มพื้นที่จริง (ไม่เหลือที่ว่างใต้กราฟ)
  const stretched = plot && window.matchMedia('(min-width: 1360px)').matches;
  if (stretched && plot.clientHeight > 0) return { W, H: Math.max(240, Math.min(640, Math.round(plot.clientHeight))) };
  return { W, H: W < 480 ? 214 : Math.round(Math.max(240, Math.min(480, W * 0.36))) };
}

function roomCompareCourses(courses) {
  return courses.filter(c => (c.roomsData || []).length >= 2);
}

function roomCompareStats(course) {
  return course.roomsData.map(r => {
    const t = r.students.filter(s => s.hasScore).map(s => s.total);
    return {
      room: r.room, n: t.length,
      max: t.length ? Math.max(...t) : null,
      min: t.length ? Math.min(...t) : null,
      avg: t.length ? t.reduce((a, b) => a + b, 0) / t.length : null,
    };
  });
}

const rcFmt = v => v === null ? '–' : (Math.round(v * 10) / 10).toString();

function renderRoomCompareChart(course) {
  const { l, r, t, b } = RC_GEO;
  const { W, H } = rcSize();
  const max = course.maxTotal || 100;
  const stats = roomCompareStats(course);
  const n = stats.length;
  const iw = W - l - r, ih = H - t - b, band = iw / n;
  const x = i => l + band * (i + 0.5);
  const y = v => t + ih * (1 - Math.min(v, max) / max);

  const grid = [0, .25, .5, .75, 1].map(f => {
    const yy = t + ih * (1 - f);
    return `<line class="rc-grid${f === 0 ? ' base' : ''}" x1="${l}" x2="${W - r}" y1="${yy}" y2="${yy}"/>
            <text class="rc-tick" x="${l - 8}" y="${yy + 4}" text-anchor="end">${Math.round(max * f)}</text>`;
  }).join('');

  const xlabels = stats.map((s, i) => `<text class="rc-xlab" x="${x(i)}" y="${H - 9}" text-anchor="middle">${escapeHtml(truncateLabel(String(s.room), 6))}</text>`).join('');

  const lines = RC_SERIES.map(sr => {
    let d = '', pen = false;
    stats.forEach((s, i) => {
      if (s[sr.key] === null) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(s[sr.key]).toFixed(1)} `;
      pen = true;
    });
    const dots = stats.map((s, i) => s[sr.key] === null ? '' :
      `<circle class="rc-dot ${sr.cls}" cx="${x(i).toFixed(1)}" cy="${y(s[sr.key]).toFixed(1)}" r="4.5"/>`).join('');
    return `<g class="rc-series ${sr.cls}"><path class="rc-line" d="${d.trim()}"/>${dots}</g>`;
  }).join('');

  // ป้ายค่าเฉพาะเส้นเฉลี่ย (ไม่ใส่ตัวเลขทุกจุด)
  const avgLabels = stats.map((s, i) => {
    if (s.avg === null) return '';
    const crowdedAbove = y(s.avg) - y(s.max) < 24;      // เส้นสูงสุดอยู่ใกล้เหนือจุดเฉลี่ย → วางป้ายไว้ใต้จุด
    const crowdedBelow = y(s.min) - y(s.avg) < 24;
    if (crowdedAbove && crowdedBelow) // ทั้งบนและล่างแน่น → วางป้ายไว้ข้างจุด
      return `<text class="rc-val" x="${(x(i) + 11).toFixed(1)}" y="${(y(s.avg) + 4).toFixed(1)}" text-anchor="start">${rcFmt(s.avg)}</text>`;
    const below = crowdedAbove;
    return `<text class="rc-val" x="${x(i).toFixed(1)}" y="${(y(s.avg) + (below ? 19 : -10)).toFixed(1)}" text-anchor="middle">${rcFmt(s.avg)}</text>`;
  }).join('');

  const legend = RC_SERIES.map(sr => `<span class="rc-leg ${sr.cls}"><i></i>${sr.label}</span>`).join('');

  const table = `
    <details class="rc-table">
      <summary>ดูเป็นตาราง</summary>
      <table><thead><tr><th>ห้อง</th><th>จำนวน</th>${RC_SERIES.map(sr => `<th>${sr.label}</th>`).join('')}</tr></thead>
      <tbody>${stats.map(s => `<tr><td>${escapeHtml(s.room)}</td><td>${s.n}</td>${RC_SERIES.map(sr => `<td>${rcFmt(s[sr.key])}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </details>`;

  return `
    <div class="rc-legend">${legend}<span class="rc-note">คะแนนเต็ม ${max}</span></div>
    <div class="rc-plot" data-course-id="${course.id}">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟเส้นคะแนนสูงสุด เฉลี่ย ต่ำสุด รายห้อง วิชา ${escapeHtml(course.name)}">
        ${grid}${xlabels}
        <line class="rc-cross hidden" x1="0" x2="0" y1="${t}" y2="${t + ih}"/>
        ${lines}${avgLabels}
      </svg>
      <div class="rc-tip" hidden></div>
    </div>
    ${table}`;
}

function renderRoomCompare(courses) {
  const list = roomCompareCourses(courses);
  if (!list.length) return '';
  return `
    <section class="rc-card">
      <div class="rc-head">
        <div class="chart-title">คะแนนรายห้อง · สูงสุด เฉลี่ย ต่ำสุด</div>
      </div>
      ${list.length > 1
        ? `<div class="rc-tabs" role="tablist" aria-label="เลือกวิชา">${list.map((c, i) => `
            <button type="button" role="tab" class="rc-tab${i === 0 ? ' is-on' : ''}" aria-selected="${i === 0}" data-course-id="${c.id}" style="--tc:${courseColor(c) || 'var(--primary)'}">${escapeHtml(c.name)}</button>`).join('')}
          </div>`
        : `<div class="rc-course">${escapeHtml(list[0].name)}</div>`}
      <div id="rc-body">${renderRoomCompareChart(list[0])}</div>
    </section>`;
}

function wireRoomCompare(courses) {
  const body = document.getElementById('rc-body');
  if (!body) return;
  const tabs = document.querySelectorAll('.rc-tab');
  const current = () => courses.find(c => c.id === body.querySelector('.rc-plot')?.dataset.courseId);
  initNavPill(document.querySelector('.rc-tabs'), '.rc-tab', 'seg-pill rc-pill', { activeSel: '[aria-selected="true"]', watch: true, colorVar: '--tc' });
  tabs.forEach(tab => tab.addEventListener('click', () => {
    const c = courses.find(x => x.id === tab.dataset.courseId);
    if (!c) return;
    tabs.forEach(t => { const on = t === tab; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', String(on)); });
    body.innerHTML = renderRoomCompareChart(c);
    body.classList.remove('rc-swap'); void body.offsetWidth; body.classList.add('rc-swap'); // กราฟใหม่จางเข้า (เฉพาะตอนกดแท็บ ไม่เล่นตอนปรับขนาดจอ)
  }));

  // เลื่อนเมาส์/แตะบนกราฟ → เส้นนำสายตา + ป้ายค่าของห้องนั้น
  const show = (ev) => {
    const plot = ev.target.closest('.rc-plot');
    const c = current();
    if (!plot || !c) return;
    const svg = plot.querySelector('svg'), tip = plot.querySelector('.rc-tip'), cross = plot.querySelector('.rc-cross');
    const box = svg.getBoundingClientRect();
    const { l, r } = RC_GEO;
    const W = svg.viewBox.baseVal.width;
    const stats = roomCompareStats(c);
    const vx = (ev.clientX - box.left) / box.width * W;
    const i = Math.max(0, Math.min(stats.length - 1, Math.floor((vx - l) / ((W - l - r) / stats.length))));
    const cx = l + ((W - l - r) / stats.length) * (i + 0.5);
    cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.classList.remove('hidden');
    const s = stats[i];
    tip.innerHTML = `<b>ห้อง ${escapeHtml(s.room)}</b><small>${s.n} คน</small>` +
      RC_SERIES.map(sr => `<div class="rc-tip-row ${sr.cls}"><i></i><span>${sr.label}</span><b>${rcFmt(s[sr.key])}</b></div>`).join('');
    tip.hidden = false;
    const pct = cx / W * 100;
    tip.style.left = pct + '%';
    tip.classList.toggle('flip', pct > 58);
  };
  const hide = () => {
    const plot = body.querySelector('.rc-plot'); if (!plot) return;
    plot.querySelector('.rc-tip').hidden = true;
    plot.querySelector('.rc-cross').classList.add('hidden');
  };
  let lastW = body.querySelector('svg')?.viewBox.baseVal.width || 0;
  let lastH = body.querySelector('svg')?.viewBox.baseVal.height || 0;
  if (window.ResizeObserver) new ResizeObserver(() => {
    if (!document.body.contains(body)) return;
    const sz = rcSize();
    if (Math.abs(sz.W - lastW) < 8 && Math.abs(sz.H - lastH) < 8) return;
    lastW = sz.W; lastH = sz.H;
    const c = current(); if (c) body.innerHTML = renderRoomCompareChart(c);
  }).observe(body);
  body.addEventListener('pointermove', show);
  body.addEventListener('pointerdown', show);
  body.addEventListener('pointerleave', hide);
}

// ---------- Lightweight inline SVG charts (no external chart library) ----------

function renderProgressChart(courses) {
  if (!courses.length) return `<div class="empty-state u-py-20">ยังไม่มีข้อมูล</div>`;
  return `
    <div class="progress-chart-list">
      ${courses.map(c => `
        <div class="progress-chart-row">
          <div class="progress-chart-label" title="${escapeHtml(c.name)}">
            <span class="progress-chart-dot" style="--c:${courseColor(c) || 'var(--primary)'}"></span>
            <span class="progress-chart-label-text">${escapeHtml(c.name)}</span>
          </div>
          <div class="progress-bar"><div class="fill" style="--p:${c.progress || 0}%; --c:${courseColor(c) || 'var(--primary)'}"></div></div>
          <div class="progress-pct" style="--c:${courseColor(c) || 'var(--primary)'}">${c.progress || 0}%</div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderStudentDonut(courses, totalStudents) {
  if (!totalStudents) return `<div class="empty-state u-py-20">ยังไม่มีนักเรียน</div>`;
  const palette = ['var(--viz-blue)', 'var(--viz-green)', 'var(--viz-purple)', 'var(--viz-sky)', 'var(--viz-mint)', 'var(--viz-orchid)'];  // ฟ้า เขียว ม่วง ฟ้าอมเขียว เขียวสด ม่วงกล้วยไม้
  const r = 46, cx = 60, cy = 60, circumference = 2 * Math.PI * r;
  let offset = 0;
  const segs = courses.filter(c => c.studentCount > 0).map((c, i) => {
    const frac = c.studentCount / totalStudents;
    const len = frac * circumference;
    const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${courseColor(c) || palette[i % palette.length]}"
      stroke-width="16" stroke-dasharray="${len} ${circumference - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})"></circle>`;
    offset += len;
    return seg;
  }).join('');
  const legend = courses.filter(c => c.studentCount > 0).map((c, i) => `
    <div class="donut-legend-item">
      <span class="dot" style="--c:${courseColor(c) || palette[i % palette.length]}"></span>
      ${escapeHtml(truncateLabel(c.name, 16))} <b>${c.studentCount}</b>
    </div>`).join('');
  return `
    <div class="donut-wrap">
      <svg viewBox="0 0 120 120" width="120" height="120">
        ${segs}
        <text x="60" y="56" text-anchor="middle" font-size="20" font-weight="700" fill="var(--ink)">${totalStudents}</text>
        <text x="60" y="72" text-anchor="middle" font-size="10" fill="var(--ink-soft)">คน</text>
      </svg>
      <div class="donut-legend">${legend}</div>
    </div>`;
}

// ==========================================================================
// วิดเจ็ตวัน/วันที่/เวลา + สภาพอากาศ (Open-Meteo ไม่ต้องใช้คีย์)
// ตำแหน่ง: ใช้ตำแหน่งของเบราว์เซอร์ ถ้าไม่อนุญาตจะใช้ค่าเริ่มต้น (นครราชสีมา)
// ==========================================================================
const WX_DEFAULT = { lat: 14.9799, lon: 102.0978, name: 'นครราชสีมา' };
const WX_CODES = [
  [[0], 'ท้องฟ้าแจ่มใส', '☀️', '🌙'], [[1, 2], 'มีเมฆบางส่วน', '⛅', '☁️'], [[3], 'เมฆมาก', '☁️', '☁️'],
  [[45, 48], 'มีหมอก', '🌫️', '🌫️'], [[51, 53, 55, 56, 57], 'ฝนปรอย', '🌦️', '🌧️'],
  [[61, 63, 65, 66, 67, 80, 81, 82], 'ฝนตก', '🌧️', '🌧️'], [[71, 73, 75, 77, 85, 86], 'หิมะ', '🌨️', '🌨️'],
  [[95, 96, 99], 'พายุฝนฟ้าคะนอง', '⛈️', '⛈️'],
];
function wxSky(code, isDay) {
  const t = isDay ? 'day' : 'night';
  if ([95, 96, 99].includes(code)) return 'storm';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rain-' + t;
  if ([45, 48].includes(code)) return 'fog-' + t;
  if (code === 3) return 'cloud-' + t;
  if ([1, 2].includes(code)) return 'part-' + t;
  return 'clear-' + t;
}
function wxDescribe(code, isDay) {
  const hit = WX_CODES.find(r => r[0].includes(code));
  return hit ? { text: hit[1], emoji: isDay ? hit[2] : hit[3] } : { text: 'ไม่ทราบสภาพอากาศ', emoji: '🌡️' };
}

function getWxPosition() {
  return new Promise(resolve => {
    if (!navigator.geolocation) return resolve(WX_DEFAULT);
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2), name: 'ตำแหน่งของคุณ' }),
      () => resolve(WX_DEFAULT),
      { timeout: 4000, maximumAge: 3600000 });
  });
}

// ปุ่มอากาศอยู่ทุกหน้า → หลายที่เรียกพร้อมกันได้ (เปิดแอป + วาดหน้าแรก) แต่ยิงขอข้อมูลครั้งเดียว
let wxPending = null;
function loadWeather() {
  if (!wxPending) wxPending = loadWeatherNow().finally(() => { wxPending = null; });
  return wxPending;
}
async function loadWeatherNow() {
  const KEY = 'myscore-wx';
  try {
    const c = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (c && Date.now() - c.t < 10 * 60 * 1000) return c.d;
  } catch (e) {}
  const pos = await getWxPosition();
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${pos.lat}&longitude=${pos.lon}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('weather ' + res.status);
  const cur = (await res.json()).current;
  const d = { ...cur, place: pos.name };
  try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
  return d;
}

// ปุ่มอากาศลอยมุมขวาบนทุกหน้า (index.html .hero-wx) — auth.js เรียกตอนเข้าสู่ระบบ · หน้าแรกเรียกซ้ำได้ (ใช้แคช 10 นาที) · รีเฟรชเองทุก 11 นาทีตอนยังล็อกอินอยู่
let wxTimer = 0;
function initWeather() {
  const $ = id => document.getElementById(id);
  if (!wxTimer) wxTimer = setInterval(() => { if (AppState.user) initWeather(); }, 11 * 60 * 1000);
  loadWeather().then(w => {
    if (!$('cw-temp')) return;
    const info = wxDescribe(w.weather_code, w.is_day);
    $('cw-wx-ico').textContent = info.emoji;
    const card = $('cw-wx-ico').closest('.cw-weather');
    if (card) card.dataset.sky = wxSky(w.weather_code, w.is_day);
    $('cw-temp').textContent = `${Math.round(w.temperature_2m)}°C`;
    $('cw-wx-desc').textContent = info.text;
    if (card) card.title = info.text;
    $('cw-wx-meta').textContent = `${w.place} · รู้สึกเหมือน ${Math.round(w.apparent_temperature)}° · ชื้น ${w.relative_humidity_2m}%`;
  }).catch(() => {
    const card = document.querySelector('.cw-weather'); if (card) card.dataset.sky = 'cloud-day';
    if ($('cw-wx-desc')) { $('cw-wx-ico').textContent = '🌡️'; $('cw-wx-desc').textContent = 'โหลดสภาพอากาศไม่ได้'; }
  });
}
