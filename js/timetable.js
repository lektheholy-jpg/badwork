// ==========================================================================
// ตารางสอน — แท็บ "ตารางสอน" ในหน้าข้อมูลส่วนตัว (js/profile.js เรียก renderTimetableTab)
// เก็บแยกตามปีการศึกษา/ภาคเรียน: users/{uid}/timetable/{ปี}-{ภาค}  เช่น "2569-1" = ปีการศึกษา 2569 ภาคเรียนที่ 1
//   เอกสาร = { periods: [{ start, end }], entries: [...], updatedAt }  (ปี/ภาคอยู่ที่รหัสเอกสาร ไม่มีฟิลด์เพิ่ม → ไม่ต้องแก้ firestore.rules)
//   entry = { id, kind: 'class'|'activity', day: 1-5, period: เริ่มที่คาบ (0 = คาบ 1), span: จำนวนคาบติดกัน,
//             code, title, cls (เช่น ม.2/4), room (ห้องเรียน/สถานที่), hue, courseId }
//   เอกสาร "main" = ตารางแบบเดิมที่ยังไม่แยกภาคเรียน — อ่านได้อย่างเดียว ใช้เป็นตารางตั้งต้นของภาคเรียนปัจจุบัน
//   (ถ้าภาคนั้นยังไม่มีเอกสารของตัวเอง) พอบันทึกครั้งแรกจะถูกเขียนเป็นเอกสารของภาคเรียนนั้น ไม่ลบ/ไม่แก้ main
// ฟิลด์ต้องตรงกับ validTimetable ใน firestore.rules · ไฟล์นี้ต้องใช้งานเดี่ยวได้ (หน้าแรกโหลดไปทำวิดเจ็ตโดยไม่โหลด profile.js)
// ชิปคาบสอนบน Dynamic Island (ท้ายไฟล์: ttChipInfo / ttChipSync) ใช้ตรรกะ กำลังสอน/ถัดไป ชุดเดียวกับวิดเจ็ตหน้าแรก (ttFindNowNext)
// ==========================================================================

const TT_DAYS = [[1, 'จันทร์'], [2, 'อังคาร'], [3, 'พุธ'], [4, 'พฤหัสบดี'], [5, 'ศุกร์']]; // เลขวันตรงกับ Date.getDay()
const TT_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const TT_HUES = [['blue', 'ฟ้า'], ['violet', 'ม่วง'], ['teal', 'เขียว'], ['orange', 'ส้ม'], ['pink', 'ชมพู'], ['amber', 'เหลือง'], ['red', 'แดง'], ['gray', 'เทา']];
const TT_KINDS = [['class', 'วิชาที่สอน'], ['activity', 'กิจกรรม / อื่นๆ']];
const TT_MAX_PERIODS = 14;
const TT_DEFAULT_PERIODS = [
  ['07:50', '08:30'], ['08:30', '09:20'], ['09:20', '10:10'], ['10:10', '11:00'], ['11:00', '11:50'],
  ['11:50', '12:40'], ['12:40', '13:30'], ['13:30', '14:20'], ['14:20', '15:10'], ['15:10', '16:00'],
].map(([start, end]) => ({ start, end }));

// ---------- ปีการศึกษา / ภาคเรียน ----------
const TT_SEMESTERS = [1, 2];

// ภาคเรียนตามปฏิทินโรงเรียนทั่วไป: พ.ค.–ต.ค. = ภาค 1 · พ.ย.–เม.ย. = ภาค 2 (ม.ค.–เม.ย. ยังเป็นปีการศึกษาของปีก่อนหน้า) — โรงเรียนที่เปิดเทอมต่างไปเลือกภาคเองในแท็บได้
function ttCurrentTerm(now = new Date()) {
  const m = now.getMonth() + 1, be = now.getFullYear() + 543;
  if (m >= 5 && m <= 10) return { year: be, sem: 1 };
  return { year: m >= 11 ? be : be - 1, sem: 2 };
}
function ttTermKey(t) { return t.year + '-' + t.sem; }
function ttParseTerm(key) {
  const m = /^(\d{4})-([12])$/.exec(String(key == null ? '' : key));
  return m && +m[1] >= 2500 && +m[1] <= 2700 ? { year: +m[1], sem: +m[2] } : null;
}
function ttTermLabel(t) { return `ภาคเรียนที่ ${t.sem}/${t.year}`; }
function ttTermNewestFirst(a, b) { return b.year - a.year || b.sem - a.sem; }
function ttPrevTerm(t) { return t.sem > 1 ? { year: t.year, sem: t.sem - 1 } : { year: t.year - 1, sem: TT_SEMESTERS[TT_SEMESTERS.length - 1] }; }

// ---------- ข้อมูล ----------
function ttCol() {
  return db.collection('users').doc(AppState.user.uid).collection('timetable');
}
function ttPad(n) { return String(n).padStart(2, '0'); }
function ttCleanTime(v) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v == null ? '' : v).trim());
  if (!m || +m[1] > 23 || +m[2] > 59) return '';
  return ttPad(+m[1]) + ':' + m[2];
}
function ttMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
// รวมสระอำที่พิมพ์แยกตัว (ํ+า) เป็นตัวเดียว + ตัดช่องว่างซ้ำ แล้วจำกัดความยาว
function ttText(v, max = 100) {
  return String(v == null ? '' : v).replace(/\u0E4D\u0E32/g, '\u0E33').replace(/\s+/g, ' ').trim().slice(0, max);
}
function ttDayName(n) { return (TT_DAYS.find(d => d[0] === n) || [0, ''])[1]; }

function ttCleanEntry(raw, periodCount) {
  if (!raw || typeof raw !== 'object') return null;
  const day = Number(raw.day), period = Number(raw.period);
  if (!TT_DAYS.some(d => d[0] === day) || !Number.isInteger(period) || period < 0 || period >= periodCount) return null;
  const span = Math.max(1, Math.min(Math.floor(Number(raw.span)) || 1, periodCount - period));
  const title = ttText(raw.title);
  if (!title) return null;
  return {
    id: ttText(raw.id, 40) || uid4(),
    kind: raw.kind === 'activity' ? 'activity' : 'class',
    day, period, span, title,
    code: ttText(raw.code, 30), cls: ttText(raw.cls, 30), room: ttText(raw.room, 30),
    hue: TT_HUES.some(h => h[0] === raw.hue) ? raw.hue : 'blue',
    courseId: ttText(raw.courseId, 60),
  };
}

// เอกสารดิบจาก Firestore → { periods, entries } ที่ผ่านการตรวจแล้ว
function ttCleanDoc(raw) {
  raw = raw && typeof raw === 'object' ? raw : {};
  let periods = (Array.isArray(raw.periods) ? raw.periods : [])
    .map(p => ({ start: ttCleanTime(p && p.start), end: ttCleanTime(p && p.end) }))
    .filter(p => p.start && p.end).slice(0, TT_MAX_PERIODS);
  if (!periods.length) periods = TT_DEFAULT_PERIODS.map(p => ({ ...p }));
  const entries = (Array.isArray(raw.entries) ? raw.entries : []).map(e => ttCleanEntry(e, periods.length)).filter(Boolean);
  return { periods, entries };
}

// อ่านตารางทุกภาคเรียนครั้งเดียว (มีไม่กี่เอกสาร) → { terms: Map<'2569-1', {periods, entries}>, legacy: ตารางแบบเดิม (main) หรือ null }
async function loadAllTimetables() {
  const snap = await ttCol().get();
  const terms = new Map();
  let legacy = null;
  snap.docs.forEach(d => {
    if (d.id === 'main') legacy = ttCleanDoc(d.data());
    else if (ttParseTerm(d.id)) terms.set(d.id, ttCleanDoc(d.data()));
  });
  return { terms, legacy };
}

// ตารางของภาคเรียน key · ภาคที่ยังไม่มีเอกสาร: ถ้าเป็นภาคเรียนปัจจุบันและมีตารางแบบเดิม (main) ให้ใช้ตารางเดิมเป็นตั้งต้น · ไม่มีเลย = null
function ttPick(all, key) {
  const hit = all.terms.get(key);
  if (hit) return hit;
  if (all.legacy && key === ttTermKey(ttCurrentTerm())) return { periods: all.legacy.periods.map(p => ({ ...p })), entries: all.legacy.entries.map(e => ({ ...e })) };
  return null;
}

// ตารางว่างของภาคเรียนใหม่: ใช้เวลาคาบของภาคล่าสุดที่มีอยู่ (เวลาคาบมักเหมือนเดิมทั้งปี) ไม่มีก็ใช้ค่าเริ่มต้น
function ttBlank(all) {
  const latest = [...all.terms.keys()].map(ttParseTerm).sort(ttTermNewestFirst)[0];
  const base = latest ? all.terms.get(ttTermKey(latest)) : all.legacy;
  return { periods: (base ? base.periods : TT_DEFAULT_PERIODS).map(p => ({ ...p })), entries: [] };
}

// ตารางที่หน้าแรก/PA ใช้: ภาคเรียนปัจจุบัน → ถ้ายังไม่ได้ตั้งและมีของภาคก่อนหน้า (ช่วงปิดเทอม/ต้นภาค) ใช้ของภาคก่อนหน้าไปก่อน → ไม่มีเลยคือว่าง
function ttResolveActive(all) {
  const term = ttCurrentTerm();
  const hit = ttPick(all, ttTermKey(term));
  if (hit) return { term, ...hit };
  const prev = ttPrevTerm(term), prevHit = all.terms.get(ttTermKey(prev));
  if (prevHit) return { term: prev, ...prevHit };
  return { term, ...ttBlank(all) };
}

// { term, periods, entries } ของภาคเรียนที่ใช้งานอยู่ตอนนี้ (หน้าแรกกับ PA เรียกตัวนี้)
async function loadTimetable() {
  return ttResolveActive(await loadAllTimetables());
}

// รายวิชาของครู (ไม่รวมที่เก็บเข้าคลัง) ไว้ให้เลือกตอนเพิ่มคาบ — โหลดไม่ได้ก็ยังพิมพ์เองได้
async function loadTtCourses() {
  try {
    const snap = await db.collection('users').doc(AppState.user.uid).collection('courses').orderBy('createdAt', 'desc').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => !c.archived)
      .map(c => ({ id: c.id, code: c.code || '', name: c.name || '', level: c.level || '', year: c.year || '', semester: c.semester || '' }));
  } catch (err) {
    console.error(err);
    return [];
  }
}

// วิชาอยู่ในภาคเรียนนี้ไหม: ดูจากปีการศึกษา/ภาคเรียนที่ตั้งไว้ในรายวิชา · วิชาที่ไม่ได้ระบุเลยใช้ได้ทุกภาค
function ttCourseInTerm(c, term) {
  const y = String(c.year || '').trim(), s = String(c.semester || '').trim();
  return (!y || y === String(term.year)) && (!s || s === String(term.sem));
}
function ttCoursesForTerm(courses, term, keepId = '') {
  return courses.filter(c => ttCourseInTerm(c, term) || c.id === keepId);
}

async function saveTimetable(tt, term) {
  islandSave('saving');
  try {
    await ttCol().doc(ttTermKey(term)).set({ periods: tt.periods, entries: tt.entries, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    AppState.timetable = null; // แคชของวิดเจ็ตหน้าแรกเก่าแล้ว — ให้โหลดใหม่ตอนกลับหน้าแรก
    ttPushSync();              // แจ้งเตือนคาบสอน: ส่งตารางล่าสุดให้เซิร์ฟเวอร์ (เฉพาะเครื่องที่เปิดแจ้งเตือนไว้ · ไม่รอผล)
    ttChipReload();            // ชิปคาบสอนบน Island เก็บสำเนาของตัวเอง (ต้องใช้ได้ทุกหน้า) → โหลดตารางใหม่เบื้องหลัง
    islandSave('saved');
    return true;
  } catch (err) {
    console.error(err);
    showToast(err.code === 'permission-denied'
      ? 'บันทึกไม่สำเร็จ: ถูกปฏิเสธสิทธิ์ (ต้องอัปเดต firestore.rules ก่อน)'
      : 'บันทึกไม่สำเร็จ: ' + (err.message || err), 'error');
    return false;
  }
}

// ---------- แจ้งเตือนก่อนเริ่มคาบ (Web Push) ----------
// ตัวส่งอยู่ที่ Cloudflare Worker (worker/worker.js · cron ทุกนาที) — ที่นี่ทำแค่ ขออนุญาต + สมัครรับ + ส่งตารางปัจจุบันไปเก็บ
//   vapidKey ว่าง = ปิดฟีเจอร์ (ไม่แสดงการ์ด) · สร้างคีย์ด้วย node tools/gen-vapid.js แล้วใส่ public key ที่นี่และใน wrangler.toml
//   url ต้องเป็นตัวเดียวกับ proxyUrl ใน js/badwork-ai-config.js (ไฟล์นี้ต้องใช้งานเดี่ยวได้ จึงไม่อ้างถึงค่านั้นตรงๆ)
const TT_PUSH = { vapidKey: 'BMcslZVJ7pSQJlxfMvw5-QK7AIjXP14fv7ebtcnmcgC22dwsVO31p0wau026_rVcOq7dJE2eNfEkM89s-9fF-QU', url: 'https://badwork-gemini-proxy.badwork.workers.dev', lead: 5 };

const ttPushIsIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ttPushStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
function ttPushSupported() {
  return !!TT_PUSH.vapidKey && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}
// iPhone/iPad: เว็บรับ push ได้เฉพาะแอปที่ "เพิ่มลงหน้าจอโฮม" แล้ว (iOS 16.4+) — ถ้ายังไม่ได้เพิ่มจะไม่มี PushManager เลย
const ttPushNeedsInstall = () => !!TT_PUSH.vapidKey && ttPushIsIos() && !ttPushStandalone() && !('PushManager' in window);

function ttPushKeyBytes(b64) {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - b64.length % 4) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
async function ttPushSub() {
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}
async function ttPushPost(path, body) {
  const user = firebase.auth().currentUser;
  if (!user) throw new Error('ยังไม่ได้ล็อกอิน');
  const res = await fetch(TT_PUSH.url + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await user.getIdToken() },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error(res.status === 503 ? 'เซิร์ฟเวอร์ยังไม่ได้ตั้งค่าแจ้งเตือน' : (j.error && j.error.message) || ('HTTP ' + res.status));
  }
}
// ตารางที่ใช้งานอยู่ → รายการเริ่มคาบที่ Worker ใช้เทียบเวลา (ส่งเฉพาะที่จำเป็น: วัน/เวลาเริ่ม/ชื่อ/ห้อง)
function ttPushItems(tt) {
  return tt.entries.map(e => {
    const p = tt.periods[e.period];
    return p ? { day: e.day, start: p.start, title: e.title, cls: e.cls, room: e.room } : null;
  }).filter(Boolean);
}
// ซิงก์ซ้ำข้อมูลเดิมไม่มีประโยชน์ แต่เสียโควตาเขียน KV ของ Worker (แผนฟรี 1,000 ครั้ง/วัน ใช้ร่วมกับ cron) → จำ hash ของสิ่งที่ส่งล่าสุดไว้ในเครื่อง
// ส่งใหม่เมื่อ: ตาราง/เครื่อง/บัญชีเปลี่ยน หรือครบ 1 วัน (กู้คืนเมื่อเซิร์ฟเวอร์ทำข้อมูลหาย · ต่ออายุ subscription ฝั่งเซิร์ฟเวอร์ที่หมดอายุเองใน 60 วัน)
const TT_PUSH_SYNC_KEY = 'tt-push-sync-v1', TT_PUSH_RESYNC_MS = 86400e3; // 1 วัน: ถ้าฝั่งเซิร์ฟเวอร์ลบ/หายไป (410, KV ถูกสร้างใหม่, หมดอายุ) จะซิงก์กลับเองภายใน 1 วัน · ซิงก์ซ้ำข้อมูลเดิม Worker ไม่เขียน KV (เสียแค่ read)
async function ttPushDigest(body) {
  try {
    const user = firebase.auth().currentUser;
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode((user ? user.uid : '') + '|' + JSON.stringify(body)));
    return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
  } catch (e) { return ''; } // ไม่มี crypto.subtle (ไม่ใช่ https) → ไม่มี hash = ส่งทุกครั้งเหมือนเดิม
}
function ttPushLast(digest) {
  try {
    if (digest === undefined) return JSON.parse(localStorage.getItem(TT_PUSH_SYNC_KEY) || 'null') || {};
    if (digest === null) localStorage.removeItem(TT_PUSH_SYNC_KEY);
    else localStorage.setItem(TT_PUSH_SYNC_KEY, JSON.stringify({ h: digest, at: Date.now() }));
  } catch (e) { /* โหมดส่วนตัว/เต็ม: ข้าม = ส่งทุกครั้งเหมือนเดิม */ }
  return {};
}
// ส่งตารางล่าสุดให้ Worker (เฉพาะเครื่องที่สมัครรับไว้แล้ว) · เงียบเมื่อพลาด — แค่การแจ้งเตือนจะเป็นตารางเก่าจนกว่าจะซิงก์ครั้งหน้า
// จำว่าผู้ใช้ "ตั้งใจเปิด" แจ้งเตือนบนเครื่องนี้ — ใช้ตัดสินว่าจะสมัครใหม่ให้เองได้ไหมเมื่อเบราว์เซอร์ทิ้ง subscription (ปิดเองแล้วต้องไม่สมัครคืน)
const TT_PUSH_WANT_KEY = 'tt-push-want-v1';
function ttPushWant(v) {
  try {
    if (v === undefined) return localStorage.getItem(TT_PUSH_WANT_KEY) === '1';
    if (v) localStorage.setItem(TT_PUSH_WANT_KEY, '1'); else localStorage.removeItem(TT_PUSH_WANT_KEY);
  } catch (e) { /* โหมดส่วนตัว/เต็ม: ข้าม = ไม่มีการสมัครคืนอัตโนมัติ */ }
  return v === undefined ? false : !!v;
}
async function ttPushSync(tt) {
  try {
    if (!ttPushSupported() || Notification.permission !== 'granted') return;
    let sub = await ttPushSub();
    if (sub) ttPushWant(true);                 // เครื่องที่เปิดไว้ก่อนมีตัวจำนี้ → จำให้
    else if (ttPushWant()) {                   // เคยเปิดไว้ แต่เบราว์เซอร์ทิ้ง subscription (หมดอายุ/ล้างข้อมูลเว็บ/Push service หมุนคีย์) → สมัครใหม่เงียบๆ (สิทธิ์ได้ไว้แล้ว ไม่ถามซ้ำ)
      const reg = await navigator.serviceWorker.ready;
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ttPushKeyBytes(TT_PUSH.vapidKey) });
      ttPushLast(null);
    }
    if (!sub) return;
    const body = { subscription: sub.toJSON(), lead: TT_PUSH.lead, items: ttPushItems(tt || await loadTimetable()) };
    const digest = await ttPushDigest(body), last = ttPushLast();
    if (digest && last.h === digest && Date.now() - last.at < TT_PUSH_RESYNC_MS) return; // เหมือนที่ส่งไปแล้วและยังไม่ถึงเวลาต่ออายุ
    await ttPushPost('/push/sync', body);
    ttPushLast(digest);
  } catch (err) { console.warn('push sync:', err.message || err); }
}
async function ttPushEnable() {
  if (await Notification.requestPermission() !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ttPushKeyBytes(TT_PUSH.vapidKey) });
  try {
    const body = { subscription: sub.toJSON(), lead: TT_PUSH.lead, items: ttPushItems(await loadTimetable()) };
    await ttPushPost('/push/sync', body);
    ttPushLast(await ttPushDigest(body));
    ttPushWant(true);
  } catch (err) { await sub.unsubscribe().catch(() => {}); throw err; } // เซิร์ฟเวอร์ไม่รับ → ไม่ทิ้งการสมัครค้างไว้ที่เครื่อง
  return true;
}
async function ttPushDisable() {
  const sub = await ttPushSub();
  if (!sub) return;
  const endpoint = sub.endpoint;
  ttPushWant(false);
  await sub.unsubscribe();
  ttPushLast(null); // เปิดใหม่ภายหลังต้องส่งครั้งแรกเสมอ
  await ttPushPost('/push/unsubscribe', { endpoint }).catch(() => {}); // ลบฝั่งเซิร์ฟเวอร์ไม่ได้ (ออฟไลน์) → ถึงเวลาส่งจะได้ 410 แล้วถูกลบเอง
}

// การ์ดเปิด/ปิดแจ้งเตือนในแท็บตารางสอน
function ttPushCardHtml() {
  if (!ttPushSupported() && !ttPushNeedsInstall()) return '';
  return `
    <div class="card card-pad" id="tt-push-card">
      <div class="tt-toolbar">
        <h2 class="card-title">แจ้งเตือนก่อนเริ่มคาบ</h2>
        <div class="tt-toolbar-actions"><button type="button" class="btn btn-primary btn-sm" id="tt-push-btn" disabled>เปิดแจ้งเตือน</button></div>
      </div>
      <div class="u-note" id="tt-push-note"></div>
    </div>`;
}
async function ttPushCardInit(body) {
  const card = body.querySelector('#tt-push-card');
  if (!card) return;
  const btn = card.querySelector('#tt-push-btn'), note = card.querySelector('#tt-push-note');
  if (!ttPushSupported()) { // iPhone ที่ยังไม่ได้เพิ่มลงหน้าจอโฮม
    btn.hidden = true;
    note.textContent = `บน iPhone/iPad ต้องเพิ่มแอปลงหน้าจอโฮมก่อน (ปุ่มแชร์ → เพิ่มลงหน้าจอโฮม) แล้วเปิดจากไอคอนบนหน้าจอโฮม จึงจะเปิดแจ้งเตือนก่อนเริ่มคาบ ${TT_PUSH.lead} นาทีได้`;
    return;
  }
  const draw = async () => {
    let on = false;
    try { on = Notification.permission === 'granted' && !!(await ttPushSub()); } catch (e) { /* ยังไม่มี service worker */ }
    const denied = Notification.permission === 'denied';
    btn.disabled = denied;
    btn.textContent = on ? 'ปิดแจ้งเตือน' : 'เปิดแจ้งเตือน';
    btn.className = 'btn btn-sm ' + (on ? 'btn-ghost' : 'btn-primary');
    note.textContent = denied
      ? 'เบราว์เซอร์บล็อกการแจ้งเตือนของเว็บนี้ไว้ — ไปที่การตั้งค่าเว็บไซต์ของเบราว์เซอร์ แล้วอนุญาตการแจ้งเตือนก่อน'
      : on ? `เครื่องนี้จะได้รับแจ้งเตือนก่อนเริ่มคาบ ${TT_PUSH.lead} นาที (จ.–ศ. ตามตารางภาคเรียนปัจจุบัน) · แก้ตารางแล้วระบบอัปเดตให้เอง`
        : `รับแจ้งเตือนบนเครื่องนี้ก่อนเริ่มคาบ ${TT_PUSH.lead} นาที แม้ปิดหน้าเว็บอยู่ · เปิดแยกเป็นรายเครื่อง`;
  };
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      if (await ttPushSub() && Notification.permission === 'granted') { await ttPushDisable(); showToast('ปิดแจ้งเตือนคาบสอนแล้ว'); }
      else if (await ttPushEnable()) showToast(`เปิดแจ้งเตือนแล้ว — จะเตือนก่อนเริ่มคาบ ${TT_PUSH.lead} นาที`);
    } catch (err) {
      console.error(err);
      showToast('เปิดแจ้งเตือนไม่สำเร็จ: ' + (err.message || err), 'error');
    }
    draw();
  });
  draw();
}

// ---------- ไปหน้าบันทึกคะแนนจากชื่อวิชาในตาราง ----------
// คาบที่ผูกกับรายวิชา (courseId) และยังมีวิชานั้นอยู่ → ชื่อวิชากดได้ · courseIds = ชุด id วิชาที่รู้ว่ายังมี (null = ยังไม่รู้ ให้ตรวจตอนกด)
function ttLinkable(e, courseIds) {
  return e.kind === 'class' && !!e.courseId && (!courseIds || courseIds.has(e.courseId));
}
// หาห้อง (section) ของคาบ: ป้ายห้องในตารางเขียนเป็น "ชั้น/ห้อง" (เช่น ม.2/7) ตรงกับที่ปุ่มเลือกห้องในหน้าต่างคาบสร้างไว้
function ttFindSection(e, course, sections) {
  const norm = t => String(t || '').replace(/\s+/g, '');
  const label = s => norm((course.level ? course.level + '/' : '') + s.room);
  const cls = norm(e.cls);
  return sections.find(s => cls && label(s) === cls)
    || sections.find(s => cls && cls.endsWith('/' + norm(s.room)))
    || (sections.length === 1 ? sections[0] : null);
}
let ttGoBusy = false;
async function ttOpenScores(e) {
  if (ttGoBusy) return;
  ttGoBusy = true;
  try {
    const uid = AppState.user.uid;
    const courseDoc = await db.collection('users').doc(uid).collection('courses').doc(e.courseId).get();
    if (!courseDoc.exists) { showToast('ไม่พบรายวิชานี้แล้ว — แก้คาบให้เลือกรายวิชาใหม่', 'warn'); return; }
    const course = { id: courseDoc.id, ...courseDoc.data() };
    const section = ttFindSection(e, course, await loadSections(uid, course.id));
    if (!section) { showToast('ไม่พบห้องของคาบนี้ — แก้คาบแล้วเลือกห้องจากรายการ', 'warn'); return; }
    AppState.scoresPageCourseId = course.id;
    AppState.scoresPageSectionId = section.id;
    navigate('scores-page');
  } catch (err) {
    console.error(err);
    showToast('เปิดหน้าบันทึกคะแนนไม่สำเร็จ: ' + (err.message || err), 'error');
  } finally { ttGoBusy = false; }
}

// ---------- วาดตาราง ----------
function ttMonday(now) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

// จัดวางคาบของแต่ละวัน: ข้ามคาบที่ทับกับคาบที่วางไปแล้ว (กันตารางพังถ้าข้อมูลเก่าซ้อนกัน)
function ttLayoutDay(entries, day) {
  const starts = new Map(), covered = new Set();
  entries.filter(e => e.day === day).sort((a, b) => a.period - b.period).forEach(e => {
    for (let i = e.period; i < e.period + e.span; i++) if (covered.has(i)) return;
    for (let i = e.period; i < e.period + e.span; i++) covered.add(i);
    starts.set(e.period, e);
  });
  return starts;
}

function ttItemHtml(e, courseIds) {
  const meta = [e.cls, e.room].filter(Boolean).map(t => `<span>${escapeHtml(t)}</span>`).join('');
  const inner = `
      ${e.code ? `<span class="tt-code">${escapeHtml(e.code)}</span>` : ''}
      <span class="tt-title">${escapeHtml(e.title)}</span>
      ${meta ? `<span class="tt-meta">${meta}</span>` : ''}`;
  const id = escapeHtml(e.id), hue = `style="--w:var(--hue-${e.hue})"`;
  // คาบที่ผูกกับรายวิชา: กดทั้งกรอบ = ไปหน้าบันทึกคะแนน · แก้ไขคาบใช้ปุ่มดินสอมุมกรอบ
  if (ttLinkable(e, courseIds)) {
    return `
    <div class="tt-item is-link" role="link" tabindex="0" ${hue} data-id="${id}" data-score-go="${id}" aria-label="ไปหน้าบันทึกคะแนน ${escapeHtml(e.title)}" title="ไปหน้าบันทึกคะแนน">
      <button type="button" class="tt-edit" data-edit="${id}" aria-label="แก้ไข ${escapeHtml(e.title)}" title="แก้ไขคาบ">${icon('edit')}</button>${inner}
    </div>`;
  }
  return `
    <button type="button" class="tt-item" ${hue} data-id="${id}" aria-label="แก้ไข ${escapeHtml(e.title)}">${inner}
    </button>`;
}

function ttGridHtml(tt, now, courseIds) {
  const { periods, entries } = tt;
  const monday = ttMonday(now);
  const today = now.getDay();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const cur = today >= 1 && today <= 5 ? periods.findIndex(p => nowMin >= ttMin(p.start) && nowMin < ttMin(p.end)) : -1;

  const head = periods.map((p, i) =>
    `<th class="${i === cur ? 'is-now' : ''}" data-p="${i}">คาบ ${i + 1}<small>${p.start} - ${p.end}</small></th>`).join('');

  const rows = TT_DAYS.map(([n, name]) => {
    const date = new Date(monday); date.setDate(monday.getDate() + n - 1);
    const starts = ttLayoutDay(entries, n);
    const cells = [];
    for (let i = 0; i < periods.length; i++) {
      const e = starts.get(i);
      if (e) {
        cells.push(`<td class="tt-cell" colspan="${e.span}">${ttItemHtml(e, courseIds)}</td>`);
        i += e.span - 1;
      } else {
        cells.push(`<td class="tt-cell"><button type="button" class="tt-add" data-day="${n}" data-period="${i}" aria-label="เพิ่มคาบ วัน${name} คาบ ${i + 1}">${icon('plus')}</button></td>`);
      }
    }
    return `<tr class="${n === today ? 'is-today' : ''}"><td class="tt-day"><b>${name}</b><span>${date.getDate()} ${TT_MONTHS[date.getMonth()]}</span></td>${cells.join('')}</tr>`;
  }).join('');

  return `
    <div class="sheet-scroll-hint">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="M16 21l4-4-4-4"/><path d="M20 17H4"/></svg>
      เลื่อนซ้าย-ขวาเพื่อดูคาบทั้งหมด — คอลัมน์วันจะติดหน้าจอไว้เสมอ
    </div>
    <div class="tt-wrap">
      <table class="tt">
        <thead><tr><th class="tt-corner">วัน/คาบ</th>${head}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function ttStats(tt) {
  const placed = TT_DAYS.flatMap(([n]) => [...ttLayoutDay(tt.entries, n).values()]);
  const teach = placed.filter(e => e.kind === 'class');
  const sum = list => list.reduce((s, e) => s + e.span, 0);
  const groups = new Set(teach.map(e => e.cls).filter(Boolean));
  return { teachPeriods: sum(teach), groups: groups.size, activityPeriods: sum(placed.filter(e => e.kind === 'activity')), placed };
}

function ttStatsHtml(s) {
  const card = (label, value) => `<div class="stat-card"><div class="label">${label}</div><div class="value">${value}</div></div>`;
  return card('คาบสอนต่อสัปดาห์', s.teachPeriods) + card('ห้อง/กลุ่มที่สอน', s.groups) + card('คาบกิจกรรมอื่นๆ', s.activityPeriods);
}

// ---------- ดึงตารางสอนไปใส่เอกสาร (PA · ID-Plan) ----------
// ช่วงเวลา scope = { type: 'term', year, sem } ภาคเรียนเดียว · { type: 'year', year } ปีการศึกษา (ภาค 1+2) · { type: 'fiscal', year } ปีงบประมาณ
//   ปีงบ F = 1 ต.ค. (F-1) – 30 ก.ย. F = ภาค 2/(F-1) + ภาค 1/F (ตรงกับ paTermLabels ใน js/pa.js)
function ttScopeTerms(scope) {
  const y = Number(scope.year), s = Number(scope.sem);
  if (scope.type === 'year') return TT_SEMESTERS.map(sem => ({ year: y, sem }));
  if (scope.type === 'fiscal') return [{ year: y - 1, sem: 2 }, { year: y, sem: 1 }];
  return [{ year: y, sem: s }];
}
function ttScopeLabel(scope) {
  if (scope.type === 'year') return `ปีการศึกษา ${scope.year}`;
  if (scope.type === 'fiscal') return `ปีงบประมาณ ${scope.year}`;
  return ttTermLabel({ year: Number(scope.year), sem: Number(scope.sem) });
}
// ตารางของทุกภาคเรียนในช่วงที่เลือก → { items: [{ term, tt }] เฉพาะภาคที่มีตาราง, missing: [term ที่ไม่มี] }
function ttCollectScope(all, scope) {
  const items = [], missing = [];
  ttScopeTerms(scope).forEach(term => {
    const hit = ttPick(all, ttTermKey(term));
    if (hit) items.push({ term, tt: hit }); else missing.push(term);
  });
  return { items, missing };
}
// ตารางสอนของหนึ่งภาค → รายวิชา (1.1) กับกิจกรรมพัฒนาผู้เรียน แถว { name, hours }
//   • มีรหัสวิชา = รายวิชา · ไม่มีรหัส (หรือเป็นคาบกิจกรรม) = หมวด "กิจกรรมพัฒนาผู้เรียน" (ชื่อแถวใช้ชื่อตามที่ลงในตาราง)
//   • เรียงตามรหัส (กิจกรรมที่ไม่มีรหัสต่อท้าย เรียงตามชื่อ) · 1 คาบ = 1 ชม./สัปดาห์
//   • withLevels = ต่อท้ายชื่อด้วยระดับชั้น เช่น "ค21101 คณิตศาสตร์พื้นฐาน ม.1" (ใช้กับ ID-Plan)
function ttAggregateOne(tt, withLevels) {
  const groups = { subjects: new Map(), activities: new Map() };
  ttStats(tt).placed.forEach(e => {
    const g = e.kind === 'activity' || !e.code ? 'activities' : 'subjects';
    const key = (e.code || '') + '|' + e.title;
    const cur = groups[g].get(key) || { code: e.code || '', title: e.title, levels: new Set(), hours: 0 };
    if (e.cls) cur.levels.add(String(e.cls).split('/')[0].trim());
    cur.hours += e.span;
    groups[g].set(key, cur);
  });
  const byCode = (a, b) => (!a.code - !b.code) || a.code.localeCompare(b.code, 'th', { numeric: true }) || a.title.localeCompare(b.title, 'th', { numeric: true });
  const rows = g => [...groups[g].values()].sort(byCode).map(c => ({
    name: [c.code, c.title, withLevels ? [...c.levels].filter(Boolean).join(', ') : ''].filter(Boolean).join(' '),
    hours: c.hours,
  }));
  return { subjects: rows('subjects'), activities: rows('activities') };
}
// หลายภาคเรียน (ปีการศึกษา/ปีงบประมาณ) → เขียนรวมเป็นเทอม: แต่ละภาคมีแถวของตัวเอง ต่อท้ายชื่อด้วย "(ภาค n/ปี)" ไม่รวมข้ามภาค
// ภาคเดียว → ไม่ต่อท้าย · items = [{ term, tt }] เรียงตามลำดับที่ส่งมา (ttScopeTerms เรียงเวลาให้แล้ว)
function ttAggregateTerms(items, withLevels) {
  const multi = items.length > 1;
  const out = { subjects: [], activities: [] };
  items.forEach(({ term, tt }) => {
    const r = ttAggregateOne(tt, withLevels);
    const tag = multi && term ? ` (ภาค ${term.sem}/${term.year})` : '';
    ['subjects', 'activities'].forEach(g => r[g].forEach(row => out[g].push({ name: row.name + tag, hours: row.hours })));
  });
  return out;
}

function ttLegendHtml(placed) {
  if (!placed.length) return '<div class="u-note">ยังไม่ได้เพิ่มคาบเรียน — แตะช่องว่างในตารางเพื่อเริ่มต้น</div>';
  const map = new Map();
  placed.forEach(e => {
    const key = e.kind + '|' + e.code + '|' + e.title;
    const g = map.get(key) || { e, periods: 0, cls: new Set() };
    g.periods += e.span;
    if (e.cls) g.cls.add(e.cls);
    map.set(key, g);
  });
  return [...map.values()].map(g => `
    <span class="tt-legend-item" style="--w:var(--hue-${g.e.hue})">
      ${escapeHtml([g.e.code, g.e.title].filter(Boolean).join(' '))}
      <small>${g.periods} คาบ${g.cls.size ? ' · ' + g.cls.size + ' ห้อง' : ''}</small>
    </span>`).join('');
}

function ttExportCsv(tt, term) {
  const head = ['วัน/คาบ', ...tt.periods.map((p, i) => `คาบ ${i + 1} (${p.start}-${p.end})`)];
  const rows = TT_DAYS.map(([n, name]) => {
    const row = new Array(tt.periods.length).fill('');
    ttLayoutDay(tt.entries, n).forEach(e => {
      const text = [e.code, e.title, e.cls, e.room].filter(Boolean).join(' ');
      for (let i = e.period; i < e.period + e.span; i++) row[i] = text;
    });
    return [name, ...row];
  });
  downloadCsv(`ตารางสอน ${ttTermKey(term)}.csv`, [head, ...rows]);
}

// ---------- หน้าต่างเพิ่ม/แก้ไขคาบ ----------
function ttEntryModal(ctx, { entry = null, day = 1, period = 0 }) {
  const { state, commit, removeEntries } = ctx;
  const periods = state.tt.periods;
  const isEdit = !!entry;
  const e = entry || { kind: 'class', day, period, span: 1, code: '', title: '', cls: '', room: '', hue: 'blue', courseId: '' };
  let kind = e.kind, hue = e.hue, hueTouched = isEdit;
  // เลือกได้เฉพาะวิชาของภาคเรียนที่กำลังแก้ (วิชาที่ผูกไว้เดิมยังแสดงอยู่เสมอ)
  const courses = ttCoursesForTerm(state.courses, state.term, e.courseId);
  const courseExists = courses.some(c => c.id === e.courseId);

  const opt = (v, label, sel) => `<option value="${v}"${sel ? ' selected' : ''}>${escapeHtml(label)}</option>`;
  const courseOpts = opt('', '— พิมพ์เอง —', !courseExists) + courses.map(c =>
    opt(c.id, [c.code, c.name].filter(Boolean).join(' ') + (c.level ? ` (${c.level})` : ''), c.id === e.courseId)).join('');
  const dayOpts = TT_DAYS.map(([n, name]) => opt(n, name, n === e.day)).join('');
  const startOpts = periods.map((p, i) => opt(i, `คาบ ${i + 1} (${p.start})`, i === e.period)).join('');
  const spanOptsHtml = (start, cur) => Array.from({ length: periods.length - start }, (_, i) => opt(i + 1, i + 1 + ' คาบ', i + 1 === cur)).join('');
  const kindBtns = TT_KINDS.map(([k, label]) => `<button type="button" class="theme-opt" data-kind="${k}" aria-pressed="${k === kind}">${label}</button>`).join('');
  const hueBtns = TT_HUES.map(([h, label]) => `<button type="button" class="tt-hue" style="--w:var(--hue-${h})" data-hue="${h}" aria-pressed="${h === hue}" aria-label="${label}" title="${label}">${icon('check')}</button>`).join('');

  openModal(`
    <h2>${isEdit ? 'แก้ไขคาบเรียน' : 'เพิ่มคาบเรียน'}</h2>
    <div class="modal-sub">${ttTermLabel(state.term)} · เลือกวันและคาบ แล้วกรอกรายละเอียด — ถ้าสอนหลายคาบติดกันให้เลือกจำนวนคาบ</div>
    <div class="theme-seg" id="tt-kind" role="group" aria-label="ประเภท">${kindBtns}</div>
    <div class="field" id="tt-course-field">
      <label for="tt-course">เลือกจากรายวิชาของฉัน</label>
      <select id="tt-course">${courseOpts}</select>
      <div class="u-note-sm u-mt-4">แสดงเฉพาะรายวิชาของ${ttTermLabel(state.term)} (ดูจากปีการศึกษา/ภาคเรียนที่ตั้งในรายวิชา)</div>
    </div>
    <div class="field-row">
      <div class="field" id="tt-code-field"><label for="tt-code">รหัสวิชา</label><input id="tt-code" maxlength="30" autocomplete="off" placeholder="เช่น ว22103" value="${escapeHtml(e.code)}"></div>
      <div class="field"><label for="tt-title" id="tt-title-label">ชื่อวิชา</label><input id="tt-title" maxlength="100" autocomplete="off" placeholder="เช่น วิทยาการคำนวณ 2" value="${escapeHtml(e.title)}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label for="tt-cls">ชั้น/ห้อง</label><input id="tt-cls" maxlength="30" autocomplete="off" list="tt-dl-cls" placeholder="เช่น ม.2/4" value="${escapeHtml(e.cls)}"><datalist id="tt-dl-cls"></datalist></div>
      <div class="field"><label for="tt-room">ห้องเรียน/สถานที่</label><input id="tt-room" maxlength="30" autocomplete="off" placeholder="เช่น 4315" value="${escapeHtml(e.room)}"></div>
    </div>
    <div class="tt-modal-row3">
      <div class="field"><label for="tt-day">วัน</label><select id="tt-day">${dayOpts}</select></div>
      <div class="field"><label for="tt-start">เริ่มคาบ</label><select id="tt-start">${startOpts}</select></div>
      <div class="field"><label for="tt-span">จำนวนคาบ</label><select id="tt-span">${spanOptsHtml(e.period, e.span)}</select></div>
    </div>
    <div class="field"><label>สี</label><div class="tt-hues" id="tt-hues" role="group" aria-label="สี">${hueBtns}</div></div>
    <div class="modal-actions">
      ${isEdit ? '<button type="button" class="btn btn-danger-ghost tt-del" id="tt-del-btn">ลบคาบนี้</button>' : ''}
      <button type="button" class="btn btn-ghost" id="tt-cancel-btn">ยกเลิก</button>
      <button type="button" class="btn btn-primary" id="tt-save-btn">บันทึก</button>
    </div>
  `);

  const $ = id => document.getElementById(id);
  const kindSeg = $('tt-kind');
  initNavPill(kindSeg, '.theme-opt', 'seg-pill', { activeSel: '[aria-pressed="true"]', watch: true });

  const syncKind = () => {
    kindSeg.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)));
    const isClass = kind === 'class';
    $('tt-course-field').classList.toggle('hidden', !isClass || !courses.length);
    $('tt-code-field').classList.toggle('hidden', !isClass);
    $('tt-title-label').textContent = isClass ? 'ชื่อวิชา' : 'ชื่อกิจกรรม';
    $('tt-title').placeholder = isClass ? 'เช่น วิทยาการคำนวณ 2' : 'เช่น กิจกรรมหน้าเสาธง, โฮมรูม';
    if (!hueTouched) setHue(isClass ? inheritedHue() : 'orange');
  };
  const setHue = h => {
    hue = h;
    $('tt-hues').querySelectorAll('[data-hue]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hue === h)));
  };
  // วิชาเดียวกันที่มีในตารางแล้วใช้สีเดิม ให้มองเห็นกลุ่มเดียวกันได้ทันที
  const inheritedHue = () => {
    const code = ttText($('tt-code').value, 30), title = ttText($('tt-title').value);
    const hit = state.tt.entries.find(o => o.kind === 'class' && ((code && o.code === code) || (title && o.title === title)));
    return hit ? hit.hue : 'blue';
  };
  const onNameInput = () => { if (!hueTouched && kind === 'class') setHue(inheritedHue()); };

  kindSeg.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => { kind = b.dataset.kind; syncKind(); }));
  $('tt-hues').addEventListener('click', ev => {
    const b = ev.target.closest('[data-hue]'); if (!b) return;
    hueTouched = true; setHue(b.dataset.hue);
  });
  $('tt-code').addEventListener('input', onNameInput);
  $('tt-title').addEventListener('input', onNameInput);

  $('tt-start').addEventListener('change', () => {
    const start = Number($('tt-start').value), keep = Number($('tt-span').value) || 1;
    $('tt-span').innerHTML = spanOptsHtml(start, Math.min(keep, periods.length - start));
  });

  // เลือกวิชาแล้วเติมรหัส/ชื่อให้ และเสนอรายชื่อห้องของวิชานั้น (ม.2/1, ม.2/2 ...)
  const fillRooms = async c => {
    try {
      if (!state.sections[c.id]) state.sections[c.id] = await loadSections(AppState.user.uid, c.id);
    } catch (err) { console.error(err); return; }
    if ($('tt-course').value !== c.id) return;
    const labels = state.sections[c.id].map(s => (c.level ? c.level + '/' : '') + s.room);
    $('tt-dl-cls').innerHTML = labels.map(l => `<option value="${escapeHtml(l)}"></option>`).join('');
    if (!$('tt-cls').value && labels.length === 1) $('tt-cls').value = labels[0];
  };
  $('tt-course').addEventListener('change', () => {
    const c = courses.find(x => x.id === $('tt-course').value);
    if (!c) { $('tt-dl-cls').innerHTML = ''; return; }
    $('tt-code').value = c.code; $('tt-title').value = c.name;
    onNameInput();
    fillRooms(c);
  });
  const preset = courses.find(c => c.id === e.courseId);
  if (preset) fillRooms(preset);
  syncKind();

  $('tt-cancel-btn').addEventListener('click', closeModal);
  $('tt-del-btn')?.addEventListener('click', () => { closeModal(); removeEntries([e.id], 'ลบคาบแล้ว'); });
  $('tt-save-btn').addEventListener('click', () => {
    const title = ttText($('tt-title').value);
    if (!title) { showToast(kind === 'class' ? 'กรอกชื่อวิชาก่อน' : 'กรอกชื่อกิจกรรมก่อน'); $('tt-title').focus(); return; }
    const d = Number($('tt-day').value), p = Number($('tt-start').value), span = Number($('tt-span').value) || 1;
    const clash = state.tt.entries.find(o => o.id !== e.id && o.day === d && o.period < p + span && p < o.period + o.span);
    if (clash) { showToast(`ชนกับ "${clash.title}" (วัน${ttDayName(d)} คาบ ${clash.period + 1})`, 'warn'); return; }
    const next = {
      id: e.id || uid4(), kind, day: d, period: p, span, title,
      code: kind === 'class' ? ttText($('tt-code').value, 30) : '',
      cls: ttText($('tt-cls').value, 30), room: ttText($('tt-room').value, 30), hue,
      courseId: kind === 'class' ? $('tt-course').value : '',
    };
    const entries = isEdit ? state.tt.entries.map(o => (o.id === e.id ? next : o)) : [...state.tt.entries, next];
    closeModal();
    commit({ ...state.tt, entries });
  });
}

// ---------- หน้าต่างตั้งเวลาคาบเรียน ----------
function ttPeriodsModal(ctx) {
  const { state, commit } = ctx;
  const periods = state.tt.periods.map(p => ({ ...p }));
  const lastUsed = state.tt.entries.reduce((m, e) => Math.max(m, e.period + e.span - 1), -1);

  openModal(`
    <h2>ตั้งเวลาคาบเรียน</h2>
    <div class="modal-sub">เวลาคาบของ${ttTermLabel(state.term)} · กำหนดเวลาเริ่ม-เลิกของแต่ละคาบตามโรงเรียน (สูงสุด ${TT_MAX_PERIODS} คาบ) คาบที่มีวิชาอยู่แล้วลบไม่ได้</div>
    <div id="tt-period-rows"></div>
    <div class="u-flex u-gap-8 u-wrap u-mt-12">
      <button type="button" class="btn btn-ghost btn-sm" id="tt-period-add">+ เพิ่มคาบ</button>
      <button type="button" class="btn btn-ghost btn-sm" id="tt-period-reset">ใช้เวลาเริ่มต้น</button>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" id="tt-period-cancel">ยกเลิก</button>
      <button type="button" class="btn btn-primary" id="tt-period-save">บันทึก</button>
    </div>
  `);
  const rowsEl = document.getElementById('tt-period-rows');
  const draw = () => {
    rowsEl.innerHTML = periods.map((p, i) => `
      <div class="tt-period-row">
        <span class="u-semibold">คาบ ${i + 1}</span>
        <input type="time" data-i="${i}" data-k="start" value="${p.start}" aria-label="เวลาเริ่ม คาบ ${i + 1}">
        <input type="time" data-i="${i}" data-k="end" value="${p.end}" aria-label="เวลาเลิก คาบ ${i + 1}">
        <button type="button" class="btn btn-ghost btn-sm" data-del="${i}" aria-label="ลบคาบ ${i + 1}"${i === periods.length - 1 && i > lastUsed && periods.length > 1 ? '' : ' disabled'}>✕</button>
      </div>`).join('');
  };
  rowsEl.addEventListener('input', ev => {
    const el = ev.target;
    if (el.dataset.k) periods[Number(el.dataset.i)][el.dataset.k] = ttCleanTime(el.value);
  });
  rowsEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-del]');
    if (b && !b.disabled) { periods.pop(); draw(); }
  });
  document.getElementById('tt-period-add').addEventListener('click', () => {
    if (periods.length >= TT_MAX_PERIODS) { showToast(`เพิ่มได้สูงสุด ${TT_MAX_PERIODS} คาบ`); return; }
    const prevEnd = periods.length ? ttMin(periods[periods.length - 1].end || '00:00') : 7 * 60 + 50;
    const s = Math.min(prevEnd, 23 * 60 + 9), e = Math.min(s + 50, 23 * 60 + 59);
    periods.push({ start: ttPad(Math.floor(s / 60)) + ':' + ttPad(s % 60), end: ttPad(Math.floor(e / 60)) + ':' + ttPad(e % 60) });
    draw();
  });
  document.getElementById('tt-period-reset').addEventListener('click', () => {
    if (lastUsed >= TT_DEFAULT_PERIODS.length) { showToast('มีวิชาอยู่เกินคาบที่ 10 จึงใช้เวลาเริ่มต้นไม่ได้'); return; }
    periods.splice(0, periods.length, ...TT_DEFAULT_PERIODS.map(p => ({ ...p })));
    draw();
  });
  document.getElementById('tt-period-cancel').addEventListener('click', closeModal);
  document.getElementById('tt-period-save').addEventListener('click', () => {
    for (let i = 0; i < periods.length; i++) {
      const p = periods[i];
      if (!p.start || !p.end) { showToast(`กรอกเวลาของคาบ ${i + 1} ให้ครบ`); return; }
      if (ttMin(p.start) >= ttMin(p.end)) { showToast(`คาบ ${i + 1}: เวลาเลิกต้องหลังเวลาเริ่ม`); return; }
      if (i > 0 && ttMin(p.start) < ttMin(periods[i - 1].end)) { showToast(`คาบ ${i + 1} เริ่มก่อนคาบ ${i} จบ`); return; }
    }
    closeModal();
    if (JSON.stringify(periods) !== JSON.stringify(state.tt.periods)) commit({ ...state.tt, periods });
  });
  draw();
}

// ---------- คัดลอกตารางจากภาคเรียนอื่น ----------
// วิชาที่ผูกกับรายวิชา: ถ้าวิชานั้นใช้ได้ในภาคเรียนปลายทางก็คงไว้ · ไม่งั้นหาวิชารหัสเดียวกันของภาคปลายทาง · ไม่พบ = ยกเลิกการผูก (ยังเป็นคาบปกติ)
function ttRemapCourseId(e, courses, term) {
  if (e.kind !== 'class' || !e.courseId) return '';
  const mine = ttCoursesForTerm(courses, term);
  if (mine.some(c => c.id === e.courseId)) return e.courseId;
  const old = courses.find(c => c.id === e.courseId);
  const code = e.code || (old && old.code) || '';
  const hit = code && mine.find(c => c.code === code);
  return hit ? hit.id : '';
}
function ttCopyFrom(src, courses, term) {
  let unlinked = 0;
  const entries = src.entries.map(e => {
    const courseId = ttRemapCourseId(e, courses, term);
    if (e.courseId && !courseId) unlinked++;
    return { ...e, courseId };
  });
  return { tt: { periods: src.periods.map(p => ({ ...p })), entries }, unlinked };
}

function ttCopyModal(ctx) {
  const { state, commit } = ctx;
  const key = ttTermKey(state.term);
  const sources = [...state.all.terms.keys()].filter(k => k !== key).map(ttParseTerm).filter(Boolean).sort(ttTermNewestFirst);
  if (!sources.length) { showToast('ยังไม่มีตารางของภาคเรียนอื่นให้คัดลอก'); return; }
  const opts = sources.map((t, i) => `<option value="${ttTermKey(t)}"${i === 0 ? ' selected' : ''}>${escapeHtml(ttTermLabel(t))}</option>`).join('');
  const hasOwn = state.tt.entries.length > 0;
  openModal(`
    <h2>คัดลอกตารางสอน</h2>
    <div class="modal-sub">คัดลอกเวลาคาบและคาบเรียนทั้งหมดมาไว้ใน${ttTermLabel(state.term)}${hasOwn ? ' — คาบที่มีอยู่ในภาคเรียนนี้จะถูกแทนที่ (กด "เลิกทำ" ได้ภายใน 5 วินาที)' : ''}</div>
    <div class="field"><label for="tt-copy-src">คัดลอกจาก</label><select id="tt-copy-src">${opts}</select></div>
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" id="tt-copy-cancel">ยกเลิก</button>
      <button type="button" class="btn btn-primary" id="tt-copy-ok">คัดลอก</button>
    </div>
  `);
  document.getElementById('tt-copy-cancel').addEventListener('click', closeModal);
  document.getElementById('tt-copy-ok').addEventListener('click', async () => {
    const src = state.all.terms.get(document.getElementById('tt-copy-src').value);
    if (!src) return;
    closeModal();
    const prev = state.tt, term = state.term;
    const { tt, unlinked } = ttCopyFrom(src, state.courses, term);
    if (!(await commit(tt))) return;
    if (unlinked) showToast(`คัดลอกแล้ว · ${unlinked} คาบยังไม่ผูกกับรายวิชาของภาคเรียนนี้ (แตะคาบแล้วเลือกวิชา)`, 'warn');
    islandUndo('คัดลอกตารางแล้ว', async () => {
      if (!(await ctx.commitTerm(term, prev))) throw new Error('กู้คืนไม่สำเร็จ');
    });
  });
}

// ---------- แท็บตารางสอน ----------
async function renderTimetableTab(body, isActive = () => true) {
  const [all, courses] = await Promise.all([loadAllTimetables(), loadTtCourses()]);
  if (!isActive()) return;
  const cur = ttCurrentTerm();
  const state = { all, courses, sections: {}, term: ttParseTerm(AppState.ttTerm) || cur, tt: null };
  state.tt = ttPick(all, ttTermKey(state.term)) || ttBlank(all);

  body.innerHTML = `
    <div class="toolbar tt-term-bar">
      <div class="toolbar-left">
        <label for="tt-year" class="u-fs-13 u-semibold">ปีการศึกษา</label>
        <select id="tt-year" class="gs-select"></select>
        <div class="theme-seg" id="tt-sem" role="group" aria-label="ภาคเรียน">
          ${TT_SEMESTERS.map(n => `<button type="button" class="theme-opt" data-sem="${n}" aria-pressed="false">ภาคเรียนที่ ${n}</button>`).join('')}
        </div>
      </div>
    </div>
    <div class="tt-stats" id="tt-stats"></div>
    ${ttPushCardHtml()}
    <div class="card card-pad">
      <div class="tt-toolbar">
        <h2 class="card-title" id="tt-card-title">ตารางสอนประจำสัปดาห์</h2>
        <div class="tt-toolbar-actions">
          <button type="button" class="btn btn-ghost btn-sm" id="tt-copy-btn">คัดลอกจากภาคเรียนอื่น</button>
          <button type="button" class="btn btn-ghost btn-sm" id="tt-periods-btn">ตั้งเวลาคาบเรียน</button>
          <button type="button" class="btn btn-ghost btn-sm" id="tt-export-btn">ส่งออก CSV</button>
          <button type="button" class="btn btn-danger-ghost btn-sm" id="tt-clear-btn">ล้างตาราง</button>
          <button type="button" class="btn btn-primary btn-sm" id="tt-add-btn">+ เพิ่มคาบ</button>
        </div>
      </div>
      <div class="u-note u-mb-12">แตะช่องว่างเพื่อเพิ่มคาบ · แตะคาบที่มีอยู่เพื่อแก้ไขหรือลบ · วันและคาบปัจจุบันจะมีสีเน้น · ตารางแยกเก็บตามปีการศึกษาและภาคเรียน</div>
      <div id="tt-grid"></div>
      <div class="tt-legend" id="tt-legend"></div>
    </div>`;

  ttPushCardInit(body);
  const gridEl = body.querySelector('#tt-grid');
  const yearEl = body.querySelector('#tt-year'), semEl = body.querySelector('#tt-sem');
  initNavPill(semEl, '.theme-opt', 'seg-pill', { activeSel: '[aria-pressed="true"]', watch: true });

  // ปีที่เลือกได้ = ปีที่มีตารางแล้ว + ปีปัจจุบัน ±1 (เตรียมตารางปีหน้าล่วงหน้าได้)
  const drawTermControls = () => {
    const years = new Set([cur.year - 1, cur.year, cur.year + 1, state.term.year]);
    state.all.terms.forEach((_, k) => years.add(ttParseTerm(k).year));
    yearEl.innerHTML = [...years].sort((a, b) => b - a)
      .map(y => `<option value="${y}"${y === state.term.year ? ' selected' : ''}>${y}</option>`).join('');
    semEl.querySelectorAll('[data-sem]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.sem) === state.term.sem)));
    body.querySelector('#tt-card-title').textContent = `ตารางสอน ${ttTermLabel(state.term)}`;
    body.querySelector('#tt-copy-btn').disabled = ![...state.all.terms.keys()].some(k => k !== ttTermKey(state.term));
  };

  const redraw = () => {
    const prev = gridEl.querySelector('.tt-wrap');
    const keep = prev ? { l: prev.scrollLeft, t: prev.scrollTop } : null;
    const s = ttStats(state.tt);
    body.querySelector('#tt-stats').innerHTML = ttStatsHtml(s);
    gridEl.innerHTML = ttGridHtml(state.tt, new Date(), new Set(state.courses.map(c => c.id)));
    body.querySelector('#tt-legend').innerHTML = ttLegendHtml(s.placed);
    const wrap = gridEl.querySelector('.tt-wrap');
    if (keep) { wrap.scrollLeft = keep.l; wrap.scrollTop = keep.t; }
    else { // ครั้งแรก: เลื่อนให้เห็นคาบปัจจุบัน (มือถือ)
      const now = wrap.querySelector('th.is-now');
      if (now) wrap.scrollLeft = Math.max(0, now.offsetLeft - 120);
    }
  };

  const setTerm = term => {
    state.term = term;
    AppState.ttTerm = ttTermKey(term); // จำภาคที่เปิดไว้ (สลับหน้าไปมาแล้วกลับมาเห็นภาคเดิม · หน้าแรกกดมาก็เปิดภาคเดียวกับวิดเจ็ต)
    state.tt = ttPick(state.all, ttTermKey(term)) || ttBlank(state.all);
    drawTermControls();
    redraw();
  };
  yearEl.addEventListener('change', () => setTerm({ year: Number(yearEl.value), sem: state.term.sem }));
  semEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-sem]');
    if (b && Number(b.dataset.sem) !== state.term.sem) setTerm({ year: state.term.year, sem: Number(b.dataset.sem) });
  });

  // บันทึกแบบ optimistic: วาดใหม่ทันที แล้วค่อยเขียน Firestore — พลาดก็คืนค่าเดิม
  // รับ term ตรงๆ เพราะ "เลิกทำ" อาจกดหลังสลับไปดูอีกภาคเรียนแล้ว ต้องเขียนกลับที่ภาคเดิม ไม่ใช่ภาคที่เปิดอยู่
  const commitTerm = async (term, next) => {
    const key = ttTermKey(term), had = state.all.terms.get(key), prev = state.tt;
    const showing = () => ttTermKey(state.term) === key;
    state.all.terms.set(key, next);
    if (showing()) { state.tt = next; redraw(); }
    drawTermControls();
    const ok = await saveTimetable(next, term);
    if (!ok) {
      if (had) state.all.terms.set(key, had); else state.all.terms.delete(key);
      if (showing() && state.tt === next) { state.tt = had || prev; redraw(); }
      drawTermControls();
    }
    return ok;
  };
  const commit = next => commitTerm(state.term, next);
  const removeEntries = async (ids, label) => {
    const term = state.term, key = ttTermKey(term), cur0 = state.tt;
    const removed = cur0.entries.filter(e => ids.includes(e.id));
    if (!removed.length) return;
    const ok = await commit({ ...cur0, entries: cur0.entries.filter(e => !ids.includes(e.id)) });
    if (!ok) return;
    islandUndo(label, async () => {
      const base = state.all.terms.get(key) || cur0;
      if (!(await commitTerm(term, { ...base, entries: [...base.entries, ...removed] }))) throw new Error('กู้คืนไม่สำเร็จ');
    });
  };
  const ctx = { state, commit, commitTerm, removeEntries };

  gridEl.addEventListener('keydown', ev => {
    const go = ev.target.closest('[data-score-go]');
    if (!go || ev.target !== go || (ev.key !== 'Enter' && ev.key !== ' ')) return;
    ev.preventDefault();
    const entry = state.tt.entries.find(e => e.id === go.dataset.scoreGo);
    if (entry) ttOpenScores(entry);
  });
  gridEl.addEventListener('click', ev => {
    const item = ev.target.closest('.tt-item'), add = ev.target.closest('.tt-add');
    const edit = ev.target.closest('[data-edit]'), go = ev.target.closest('[data-score-go]');
    if (edit) {
      const entry = state.tt.entries.find(e => e.id === edit.dataset.edit);
      if (entry) ttEntryModal(ctx, { entry });
    } else if (go) {
      const entry = state.tt.entries.find(e => e.id === go.dataset.scoreGo);
      if (entry) ttOpenScores(entry);
    } else if (item) {
      const entry = state.tt.entries.find(e => e.id === item.dataset.id);
      if (entry) ttEntryModal(ctx, { entry });
    } else if (add) {
      ttEntryModal(ctx, { day: Number(add.dataset.day), period: Number(add.dataset.period) });
    }
  });
  body.querySelector('#tt-add-btn').addEventListener('click', () => {
    const d = new Date().getDay();
    ttEntryModal(ctx, { day: d >= 1 && d <= 5 ? d : 1, period: 0 });
  });
  body.querySelector('#tt-copy-btn').addEventListener('click', () => ttCopyModal(ctx));
  body.querySelector('#tt-periods-btn').addEventListener('click', () => ttPeriodsModal(ctx));
  body.querySelector('#tt-export-btn').addEventListener('click', () => ttExportCsv(state.tt, state.term));
  body.querySelector('#tt-clear-btn').addEventListener('click', () => {
    if (!state.tt.entries.length) { showToast('ตารางยังว่างอยู่'); return; }
    openConfirmModal({
      title: `ล้างตารางสอน ${ttTermLabel(state.term)}?`,
      body: 'คาบเรียนทุกคาบในตารางของภาคเรียนนี้จะถูกลบ (เวลาคาบเรียนและตารางภาคเรียนอื่นยังอยู่) — กด \"เลิกทำ\" ได้ภายใน 5 วินาทีหลังลบ',
      confirmLabel: 'ล้างตาราง', danger: true,
      onConfirm: async () => { await removeEntries(state.tt.entries.map(e => e.id), 'ล้างตารางแล้ว'); },
    });
  });

  drawTermControls();
  redraw();
}

// ==========================================================================
// วิดเจ็ตตารางสอนหน้าแรก (วางใต้การ์ดสภาพอากาศ) — js/dashboard.js ใส่โครง #tt-widget แล้วเรียก initTimetableWidget
// แสดงคาบของวันที่เลือก (ค่าเริ่มต้น = วันนี้ · เสาร์-อาทิตย์ = วันจันทร์หน้า) พร้อมป้าย "กำลังสอน/ถัดไป" และอัปเดตทุกนาที
// ใช้ตารางของภาคเรียนปัจจุบัน (ยังไม่ตั้ง → ใช้ของภาคก่อนหน้าไปก่อน) · อ่านอย่างเดียว: กดคาบที่ผูกกับรายวิชา = ไปหน้าบันทึกคะแนน ไม่มีปุ่มแก้ไข
// ==========================================================================
const TT_SHORT_DAY = { 0: 'อา', 1: 'จ', 2: 'อ', 3: 'พ', 4: 'พฤ', 5: 'ศ', 6: 'ส' }; // แถบเลือกวันแสดงครบ 7 วัน (อา–ส) · วันที่ไม่มีคาบแสดงว่าง
const TTW_WEEKDAY = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];

function ttwWeekStart(now) { // วันอาทิตย์ของสัปดาห์นี้ (แถบ 7 วัน เริ่มที่ อา)
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
}

function ttwItemHtml(e, periods, tag, courseIds) {
  const start = periods[e.period].start, end = periods[e.period + e.span - 1].end;
  const label = e.span > 1 ? `คาบ ${e.period + 1}-${e.period + e.span}` : `คาบ ${e.period + 1}`;
  const meta = [e.cls, e.room && 'ห้อง ' + e.room].filter(Boolean).map(escapeHtml).join(' · ');
  const badge = tag === 'now' ? '<span class="badge badge-success">กำลังสอน</span>'
    : tag === 'next' ? '<span class="badge badge-neutral">ถัดไป</span>'
    : tag === 'past' ? '<span class="badge badge-neutral">เสร็จแล้ว</span>' : '';
  // วิดเจ็ตหน้าแรกไม่มีการแก้ไข: คาบที่ผูกกับรายวิชากดทั้งกรอบ = ไปหน้าบันทึกคะแนน · คาบอื่น (กิจกรรม/พิมพ์เอง) แสดงอย่างเดียว
  // แก้ตารางได้ที่ ข้อมูลส่วนตัว → ตารางสอน (ปุ่ม "ดูทั้งสัปดาห์")
  const id = escapeHtml(e.id), link = ttLinkable(e, courseIds);
  const act = link ? ` role="link" tabindex="0" data-ttw-score="${id}" aria-label="ไปหน้าบันทึกคะแนน ${escapeHtml(e.title)}" title="ไปหน้าบันทึกคะแนน"` : '';
  const go = link ? '<svg class="ttw-go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>' : '';
  return `
    <div class="ttw-item${link ? ' is-act' : ''}${tag === 'now' ? ' is-now' : tag === 'next' ? ' is-next' : tag === 'past' ? ' is-past' : ''}" style="--w:var(--hue-${e.hue})"${act}>
      <div class="ttw-time"><b>${label}</b><span>${start} - ${end}</span></div>
      <div class="ttw-info">
        <span class="ttw-title">${escapeHtml([e.code, e.title].filter(Boolean).join(' '))}</span>
        ${meta ? `<span class="ttw-meta">${meta}</span>` : ''}
      </div>
      ${badge}${go}
    </div>`;
}

// หาคาบที่กำลังสอน/คาบถัดไป (ยังไม่เริ่ม) ของวันนั้น — วิดเจ็ตหน้าแรกกับชิปบน Island ใช้ร่วมกัน (ที่เดียว)
// entries = คาบของวันนั้นเรียงตามคาบแล้ว · nowMin = นาทีนับจากเที่ยงคืน · คืน { nowIdx, nextIdx } (-1 = ไม่มี)
function ttFindNowNext(entries, periods, nowMin) {
  let nowIdx = -1, nextIdx = -1;
  entries.forEach((e, i) => {
    const s = ttMin(periods[e.period].start), en = ttMin(periods[e.period + e.span - 1].end);
    if (nowMin >= s && nowMin < en) nowIdx = i;
    else if (s > nowMin && nextIdx < 0) nextIdx = i;
  });
  return { nowIdx, nextIdx };
}

async function initTimetableWidget(root) {
  const daysEl = root.querySelector('#ttw-days'), listEl = root.querySelector('#ttw-list');
  const first = new Date();
  let day = first.getDay(); // เริ่มที่วันนี้ (เสาร์-อาทิตย์ก็เลือกได้ — แสดงว่าไม่มีคาบ)
  let tt = AppState.timetable || null; // { term, periods, entries } ของภาคเรียนที่ใช้งานอยู่ (ttResolveActive)

  // แถบเลือกวัน 7 วัน (อา–ส): วันนี้ตัวสี · วันที่มีคาบมีจุดใต้ตัวเลข · วาดใหม่ทุกครั้งที่ตารางเปลี่ยน
  const drawDays = now => {
    const sun = ttwWeekStart(now), has = new Set(tt ? tt.entries.map(e => e.day) : []);
    daysEl.innerHTML = TTW_WEEKDAY.map((name, n) => {
      const d = new Date(sun); d.setDate(sun.getDate() + n);
      return `<button type="button" class="ttw-dy${n === now.getDay() ? ' is-today' : ''}${has.has(n) ? ' has' : ''}" data-day="${n}" aria-pressed="${n === day}" aria-label="วัน${name}ที่ ${d.getDate()}"><small>${TT_SHORT_DAY[n]}</small><b>${d.getDate()}</b><i></i></button>`;
    }).join('');
  };
  drawDays(first);

  const draw = () => {
    const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
    drawDays(now);
    if (!tt) return;
    const date = ttwWeekStart(now); date.setDate(date.getDate() + day);
    const entries = [...ttLayoutDay(tt.entries, day).values()].sort((a, b) => a.period - b.period);
    const teach = entries.filter(e => e.kind === 'class').reduce((s, e) => s + e.span, 0);

    if (!tt.entries.length) {
      listEl.innerHTML = `<div class="ttw-empty">ยังไม่ได้ตั้งตารางสอนของ${ttTermLabel(tt.term)}<br><button type="button" class="btn btn-primary btn-sm u-mt-12" data-ttw-go>ตั้งตารางสอน</button></div>`;
      return;
    }
    if (!entries.length) { listEl.innerHTML = `<div class="ttw-empty">ไม่มีคาบในวัน${TTW_WEEKDAY[day]}</div>`; return; }

    const today = now.getDay() === day;
    const { nowIdx, nextIdx } = today ? ttFindNowNext(entries, tt.periods, nowMin) : { nowIdx: -1, nextIdx: -1 };
    const courseIds = Array.isArray(AppState.courses) ? new Set(AppState.courses.map(c => c.id)) : null; // หน้าแรกโหลดรายวิชาไว้แล้ว · ถ้ายังไม่มีให้ตรวจตอนกด
    const tagOf = (e, i) => i === nowIdx ? 'now' : i === nextIdx ? 'next'
      : today && nowMin >= ttMin(tt.periods[e.period + e.span - 1].end) ? 'past' : ''; // คาบที่จบแล้ว (เฉพาะวันนี้) = เสร็จแล้ว หรี่ลง
    listEl.innerHTML = entries.map((e, i) => ttwItemHtml(e, tt.periods, tagOf(e, i), courseIds)).join('');
  };

  const openScores = id => { const entry = tt && tt.entries.find(x => x.id === id); if (entry) ttOpenScores(entry); };

  const load = async () => {
    if (tt) draw(); else showLoading('list', listEl);
    try {
      const fresh = await loadTimetable();
      AppState.timetable = fresh; tt = fresh;
      ttChipSet(fresh); // ชิปคาบสอนบน Island (ทำงานทุกหน้า แม้วิดเจ็ตหน้าแรกถูกถอดออกไปแล้ว)
      if (!AppState.ttPushSynced) { AppState.ttPushSynced = true; ttPushSync(fresh); } // เปิดแอปครั้งแรกของรอบ: ซิงก์ตารางให้ตัวส่งแจ้งเตือน (เปลี่ยนภาคเรียนเองก็ตามทัน · ต่ออายุ subscription)
      if (!root.isConnected) return;
      clearLoading(listEl);
      draw();
    } catch (err) {
      console.error(err);
      if (tt || !root.isConnected) return;
      clearLoading(listEl);
      listEl.innerHTML = `<div class="ttw-empty">โหลดตารางสอนไม่สำเร็จ<br><button type="button" class="btn btn-ghost btn-sm u-mt-12" data-ttw-retry>ลองใหม่</button></div>`;
    }
  };

  daysEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-day]'); if (!b) return;
    day = Number(b.dataset.day);
    draw();
  });
  root.addEventListener('click', ev => {
    const sc = ev.target.closest('[data-ttw-score]');
    if (sc) openScores(sc.dataset.ttwScore);
    else if (ev.target.closest('[data-ttw-go]')) {
      AppState.profileTab = 'timetable';
      if (tt) AppState.ttTerm = ttTermKey(tt.term); // เปิดแท็บตารางสอนที่ภาคเรียนเดียวกับที่วิดเจ็ตแสดง
      navigate('profile');
    } else if (ev.target.closest('[data-ttw-retry]')) load();
  });
  root.addEventListener('keydown', ev => {
    const el = ev.target.closest('[data-ttw-score]');
    if (!el || ev.target !== el || (ev.key !== 'Enter' && ev.key !== ' ')) return;
    ev.preventDefault();
    openScores(el.dataset.ttwScore);
  });
  const timer = setInterval(() => { if (!root.isConnected) clearInterval(timer); else draw(); }, 60000);
  await load();
}

// ==========================================================================
// ชิปคาบสอนบน Dynamic Island — "คาบ 3 · ม.2/1 · อีก 12 นาที" (กำลังสอน) / "ถัดไป 13:20 · ม.4/2" (ใกล้คาบ)
// ขึ้นเฉพาะตอนอยู่ในคาบ หรือคาบถัดไปเริ่มภายใน TT_CHIP_LEAD_MIN นาที — ตอนพักยาวไม่ขึ้น ไม่ให้แถบแน่น
// ข้อมูลมาจากวิดเจ็ตหน้าแรก (ttChipSet) · เก็บสำเนาเองแยกจาก AppState.timetable เพราะต้องอยู่ได้ทุกหน้า และ saveTimetable ล้าง AppState.timetable ทิ้ง
// อัปเดตทุกนาทีผ่าน islandOnMinute (ตัวนับเดียวกับนาฬิกาบนแคปซูล) · ไม่มี Island (เช่นในเทสต์) = ไม่ทำอะไร
// ==========================================================================
const TT_CHIP_LEAD_MIN = 15; // "ใกล้คาบ" = คาบถัดไปเริ่มภายในกี่นาที

function ttChipClip(s, max) {
  const t = Array.from(String(s == null ? '' : s));
  return t.length > max ? t.slice(0, max).join('').replace(/[เแโใไ]$/, '') + '…' : t.join(''); // ไม่ทิ้งสระหน้าห้อยท้ายคำ
}
function ttChipWho(e, max = 14) { return ttChipClip(e.cls || e.title, max); } // ห้อง/ชั้น (ม.2/1) · ไม่ได้ใส่ → ชื่อวิชา/กิจกรรม · ตัด 14 ตัวอักษร (ช่องห้องรับได้ 30 → ชิปจะล้นจอ 320px)
function ttChipDur(min) { return min >= 60 ? `${Math.floor(min / 60)} ชม.${min % 60 ? ' ' + (min % 60) + ' นาที' : ''}` : `${min} นาที`; }
// รูปย่อสำหรับมือถือ (ชิปต้องอยู่ร่วมกับวันที่ + ไอคอนหน้า): 12m · 1h 5m · 2h
function ttChipDurShort(min) { return min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ' ' + (min % 60) + 'm' : ''}` : `${min}m`; }

// tt = { periods, entries } (ตารางของภาคเรียนที่ใช้งานอยู่) → { state: 'now' | 'next', entry, text, short } หรือ null (short = รูปย่อสำหรับมือถือ) (ไม่ต้องขึ้นชิป)
function ttChipInfo(tt, now = new Date(), lead = TT_CHIP_LEAD_MIN) {
  if (!tt || !Array.isArray(tt.entries) || !tt.entries.length || !Array.isArray(tt.periods)) return null;
  const entries = [...ttLayoutDay(tt.entries, now.getDay()).values()].sort((a, b) => a.period - b.period); // เสาร์-อาทิตย์ = ว่าง
  if (!entries.length) return null;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const { nowIdx, nextIdx } = ttFindNowNext(entries, tt.periods, nowMin);
  if (nowIdx >= 0) {
    const e = entries[nowIdx], left = ttMin(tt.periods[e.period + e.span - 1].end) - nowMin;
    const label = e.span > 1 ? `คาบ ${e.period + 1}-${e.period + e.span}` : `คาบ ${e.period + 1}`;
    return { state: 'now', entry: e, text: `${label} · ${ttChipWho(e)} · อีก ${ttChipDur(left)}`, short: `${label} · ${ttChipWho(e, 10)} · ${ttChipDurShort(left)}` };
  }
  if (nextIdx >= 0) {
    const e = entries[nextIdx], start = tt.periods[e.period].start;
    if (ttMin(start) - nowMin <= lead) return { state: 'next', entry: e, text: `ถัดไป ${start} · ${ttChipWho(e)}`, short: `ถัดไป ${start} · ${ttChipWho(e, 10)}` };
  }
  return null;
}

let _ttChip = null; // { tt, uid } สำเนาตารางของชิป (uid กันข้อมูลของบัญชีก่อนหน้า)
function ttChipSync(now = new Date()) {
  if (typeof islandClass !== 'function') return;
  const ok = _ttChip && AppState.user && AppState.user.uid === _ttChip.uid;
  const hit = ok ? ttChipInfo(_ttChip.tt, now) : null;
  islandClass(hit ? hit.text : null, hit ? hit.short : undefined); // short = ข้อความย่อสำหรับมือถือ (island.js เลือกเองตามความกว้างจอ)
}
function ttChipSet(tt) {
  _ttChip = { tt, uid: AppState.user && AppState.user.uid };
  ttChipSync();
}
// หลังบันทึกตาราง: อ่านตารางที่ใช้งานอยู่ใหม่แล้วให้ชิปใช้ · พลาด = ใช้ของเดิมต่อ (ไม่โยน error ให้ผู้เรียก)
async function ttChipReload() {
  try { ttChipSet(await loadTimetable()); } catch (err) { console.warn('โหลดตารางสำหรับชิปคาบสอนไม่สำเร็จ:', err); }
}
if (typeof islandOnMinute === 'function') islandOnMinute(ttChipSync);
