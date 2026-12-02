// ทดสอบชิปคาบสอนบน Dynamic Island (\"คาบ 3 · ม.2/1 · อีก 12 นาที\" / \"ถัดไป 13:20 · ม.4/2\")
//   ส่วน A ตรรกะ กำลังสอน/ถัดไป/ใกล้คาบ (ttChipInfo ใน js/timetable.js จริง รันใน vm)
//   ส่วน B การส่งข้อความเข้า Island (ttChipSync / ttChipSet / ttChipReload / islandOnMinute)
//   ส่วน C ฝั่ง Island: islandClass · มือถือซ่อนชื่อหน้าตอนมีชิป · ชิปจับเวลามาก่อน · hook รายนาที · islandSave('saved', { missing })
//   ส่วน E มือถือ: มีชิป (คาบ/จับเวลา/ออฟไลน์) → ชื่อหน้าโชว์แค่ชั่วครู่หลังเปลี่ยนหน้า (3 วิ) แล้วย่อเหลือแต่ชิป · จอกว้างโชว์ตลอด · ข้อความชิปสั้นลงไม่หดกลับ (10m → 9m) · ไม่พอที่ = ตัดด้วย …
//   ส่วน F ไม่แสดงวันที่/เวลาใน Island (ไม่มีมาร์กอัป ไม่มีโค้ด ไม่มีกฎ CSS)
// ใช้ island.js + timetable.js จริง · มาร์กอัปจริงจาก index.html · ตรวจกฎ CSS จริงจาก css/style.css
// วิธีรัน: npm run test:islandclass   (หรือ node tests/island-class.test.js)
const fs = require('fs'), path = require('path'), vm = require('vm');
const { JSDOM } = require('jsdom');
let pass = 0, fail = 0;
const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m + (!c && x !== undefined ? ' ' + JSON.stringify(x) : '')); };
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// ---------- ตารางตัวอย่าง (คาบมาตรฐานของระบบ: คาบ 3 = 09:20-10:10 · คาบ 8 = 13:30-14:20) ----------
const entry = o => ({ id: 'e' + Math.random().toString(36).slice(2, 7), kind: 'class', day: 1, period: 0, span: 1, title: 'วิทย์', code: '', cls: '', room: '', hue: 'blue', courseId: '', ...o });
const entries = [
  entry({ period: 2, cls: 'ม.2/1' }),                                           // จ. 09:20-10:10
  entry({ period: 4, span: 2, title: 'คณิตศาสตร์เพิ่มเติมขั้นสูง' }),            // จ. 11:00-12:40 · ไม่ใส่ห้อง → ใช้ชื่อวิชาแบบสั้น
  entry({ period: 7, cls: 'ม.4/2' }),                                           // จ. 13:30-14:20
  entry({ day: 3, period: 3, span: 3, cls: 'ม.5/3' }),                          // พ. 10:10-12:40
];

function makeCtx({ docs = {}, failGet = false } = {}) {
  const hooks = [], classCalls = [], shortCalls = [];
  const col = { get: async () => { if (failGet) throw new Error('offline'); return { docs: Object.entries(docs).map(([id, d]) => ({ id, data: () => d })) }; } };
  const ctx = {
    console: { log() {}, error() {}, warn() {} }, hooks, classCalls, shortCalls,
    AppState: { user: { uid: 'u1' } },
    islandClass: (t, sh) => { classCalls.push(t); shortCalls.push(sh); }, islandOnMinute: fn => hooks.push(fn),
    db: { collection: () => ({ doc: () => ({ collection: () => col }) }) },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'TS' } } },
    islandSave() {}, showToast() {}, uid4: () => 'id', escapeHtml: s => String(s),
  };
  vm.createContext(ctx);
  vm.runInContext(R('js/timetable.js'), ctx);
  return ctx;
}
const run = (ctx, code) => vm.runInContext(code, ctx);

(async () => {
  const c = makeCtx();
  const tt = { periods: run(c, 'TT_DEFAULT_PERIODS'), entries };
  const at = (day, h, m) => new Date(2026, 9, 18 + day, h, m); // 19 ต.ค. 2569 = จันทร์ (day 1) · 21 = พุธ
  ok(at(1, 0, 0).getDay() === 1 && at(3, 0, 0).getDay() === 3 && at(6, 0, 0).getDay() === 6, 'วันที่ในเทสต์ตรงกับวันที่ตั้งใจ (จ./พ./ส.)');
  const info = (d, h, m, lead) => c.ttChipInfo(tt, at(d, h, m), lead);

  console.log('A. ตรรกะ: กำลังสอน');
  let r = info(1, 9, 58);
  ok(r && r.state === 'now' && r.text === 'คาบ 3 · ม.2/1 · อีก 12 นาที', 'อยู่ในคาบ 3 → \"คาบ 3 · ม.2/1 · อีก 12 นาที\"', r);
  ok(info(1, 9, 20).text === 'คาบ 3 · ม.2/1 · อีก 50 นาที', 'นาทีแรกของคาบนับเป็นกำลังสอน');
  ok(info(1, 10, 9).text === 'คาบ 3 · ม.2/1 · อีก 1 นาที', 'นาทีสุดท้าย → อีก 1 นาที');
  ok(info(1, 10, 10) === null, 'ครบคาบแล้ว (10:10) ไม่ใช่คาบนั้นอีก · คาบถัดไปยังอีกไกล → ไม่ขึ้นชิป', info(1, 10, 10));
  r = info(1, 11, 0);
  ok(r && r.state === 'now' && r.text.startsWith('คาบ 5-6 · ') && r.text.endsWith(' · อีก 1 ชม. 40 นาที'), 'คาบคาบเกี่ยว 2 คาบ → \"คาบ 5-6\" และเวลาเหลือแปลงเป็นชั่วโมง', r && r.text);
  ok(r.text.includes('คณิตศาสตร์เพิ่…') && !r.text.includes('ขั้นสูง'), 'ไม่ได้ใส่ห้อง → ใช้ชื่อวิชาตัดสั้น 14 ตัวอักษรต่อท้าย …', r.text);
  ok(info(3, 10, 40).text === 'คาบ 4-6 · ม.5/3 · อีก 2 ชม.', 'เหลือชั่วโมงเต็ม → \"อีก 2 ชม.\" (ไม่มี 0 นาที)', info(3, 10, 40).text);
  ok(info(1, 13, 30).text === 'คาบ 8 · ม.4/2 · อีก 50 นาที', 'คาบเดี่ยวอีกคาบ');

  console.log('A. ข้อความย่อสำหรับมือถือ (short)');
  ok(info(1, 9, 58).short === 'คาบ 3 · ม.2/1 · 12m', 'กำลังสอน → \"คาบ 3 · ม.2/1 · 12m\"', info(1, 9, 58).short);
  ok(info(1, 10, 9).short === 'คาบ 3 · ม.2/1 · 1m', 'นาทีสุดท้าย → 1m');
  ok(info(1, 11, 0).short.startsWith('คาบ 5-6 · ') && info(1, 11, 0).short.endsWith(' · 1h 40m'), 'เกิน 1 ชม. → 1h 40m', info(1, 11, 0).short);
  ok(info(3, 10, 40).short === 'คาบ 4-6 · ม.5/3 · 2h', 'ชั่วโมงเต็ม → 2h (ไม่มี 0m)', info(3, 10, 40).short);
  ok(info(1, 11, 0).short.includes(' · คณิตศาสตร์… · ') && !info(1, 11, 0).text.includes(' · คณิตศาสตร์… · '), 'ชื่อ/ห้องตัดเหลือ 10 ตัวอักษรในรูปย่อ (รูปเต็มยังตัดที่ 14)', info(1, 11, 0).short);
  ok(info(1, 13, 15).short === 'ถัดไป 13:30 · ม.4/2', 'ใกล้คาบ → รูปย่อสั้นเท่าเดิม');
  ok(!/อีก|นาที|ชม\./.test(info(1, 9, 58).short), 'รูปย่อไม่มีคำไทยของเวลา (อีก/นาที/ชม.)');

  console.log('A. ตรรกะ: ใกล้คาบ (ถัดไป)');
  r = info(1, 13, 15);
  ok(r && r.state === 'next' && r.text === 'ถัดไป 13:30 · ม.4/2', 'อีก 15 นาทีพอดี → \"ถัดไป 13:30 · ม.4/2\"', r);
  ok(info(1, 13, 14) === null, 'อีก 16 นาที → ยังไม่ขึ้น (ตอนพักแถบไม่แน่น)');
  ok(info(1, 10, 45).state === 'next' && info(1, 10, 44) === null, 'ใช้เกณฑ์ 15 นาทีเหมือนกันกับคาบอื่น');
  ok(info(1, 12, 45) === null && info(1, 12, 45, 60).text === 'ถัดไป 13:30 · ม.4/2', 'ปรับเกณฑ์ lead ได้ (พักกลางวัน อีก 45 นาที: ค่าปกติไม่ขึ้น · lead 60 ขึ้น)');
  ok(info(1, 14, 20) === null && info(1, 18, 0) === null && info(1, 6, 0) === null, 'หลังคาบสุดท้าย / ก่อนคาบแรกยังไกล → ไม่ขึ้น');

  console.log('A. ตรรกะ: ไม่มีคาบ');
  ok(info(2, 9, 58) === null, 'วันอังคารไม่มีคาบ (ตารางมีแต่จันทร์/พุธ) → ไม่ขึ้น');
  ok(info(6, 9, 58) === null && info(7, 9, 58) === null, 'เสาร์-อาทิตย์ → ไม่ขึ้น');
  ok(c.ttChipInfo(null, at(1, 9, 58)) === null && c.ttChipInfo({ periods: tt.periods, entries: [] }, at(1, 9, 58)) === null && c.ttChipInfo({ entries }, at(1, 9, 58)) === null, 'ไม่มีตาราง / ตารางว่าง / ไม่มีเวลาคาบ → null ไม่พัง');
  const lead = c.ttChipInfo({ periods: tt.periods, entries: [entry({ period: 0, title: 'กกกกกกกกกกกกกเกก' })] }, at(1, 7, 55));
  ok(lead && lead.text.includes(' · กกกกกกกกกกกกก… · ') && !lead.text.includes('เ…'), 'ตัดชื่อแล้วไม่ทิ้งสระหน้า (เ) ห้อยท้ายคำ', lead && lead.text);
  const longCls = c.ttChipInfo({ periods: tt.periods, entries: [entry({ period: 2, cls: 'ม.4/2 (วิทย์-คณิต ห้องพิเศษ)' })] }, at(1, 9, 58));
  ok(longCls && longCls.text === 'คาบ 3 · ม.4/2 (วิทย์-ค… · อีก 12 นาที', 'ห้อง/ชั้นยาว (ช่องรับได้ 30 ตัว) ก็ตัดเหลือ 14 ตัว ชิปไม่ล้นจอเล็ก', longCls && longCls.text);
  const overlap = c.ttChipInfo({ periods: tt.periods, entries: [entry({ period: 2, cls: 'ม.1/1' }), entry({ period: 2, cls: 'ม.9/9' })] }, at(1, 9, 58));
  ok(overlap && /ม\.1\/1/.test(overlap.text), 'คาบซ้อนกัน: ใช้ตัวที่วางก่อน (ตรงกับวิดเจ็ตหน้าแรก ผ่าน ttLayoutDay)', overlap && overlap.text);
  const e0 = [entry({ period: 2, cls: 'ม.2/1' }), entry({ period: 7, cls: 'ม.4/2' })];
  ok(JSON.stringify(c.ttFindNowNext(e0, tt.periods, 9 * 60 + 58)) === '{"nowIdx":0,"nextIdx":1}', 'ttFindNowNext (ตรรกะกลางที่วิดเจ็ตหน้าแรกใช้ร่วม) คืน index กำลังสอน/ถัดไป');

  console.log('B. ส่งข้อความเข้า Island');
  const key = run(c, 'ttTermKey(ttCurrentTerm())');
  const c2 = makeCtx({ docs: { [key]: { periods: tt.periods, entries } } });
  ok(c2.hooks.length === 1 && c2.hooks[0] === c2.ttChipSync, 'timetable.js ลงทะเบียน ttChipSync กับ islandOnMinute ตอนโหลด (ครั้งเดียว)');
  const noIsland = vm.createContext({ console: { log() {}, error() {}, warn() {} }, AppState: { user: { uid: 'u1' } } });
  let loaded = true; try { vm.runInContext(R('js/timetable.js'), noIsland); noIsland.ttChipSet({ periods: tt.periods, entries }); noIsland.ttChipSync(); } catch (e) { loaded = false; }
  ok(loaded, 'ไม่มี Island (เช่นหน้าอื่น/เทสต์) → ไม่พัง ไม่ทำอะไร');
  c2.ttChipSet({ periods: tt.periods, entries });
  c2.hooks[0](at(1, 9, 58));
  ok(c2.classCalls.at(-1) === 'คาบ 3 · ม.2/1 · อีก 12 นาที', 'hook รายนาที → islandClass(ข้อความคาบ)', c2.classCalls.at(-1));
  ok(c2.shortCalls.at(-1) === 'คาบ 3 · ม.2/1 · 12m', 'hook รายนาที → ส่งข้อความย่อเป็นอาร์กิวเมนต์ที่ 2 ด้วย', c2.shortCalls.at(-1));
  c2.hooks[0](at(1, 12, 50));
  ok(c2.classCalls.at(-1) === null, 'พ้นคาบและยังไกลคาบถัดไป → islandClass(null) ซ่อนชิป', c2.classCalls.at(-1));
  ok(c2.shortCalls.at(-1) === undefined, 'ซ่อนชิป → ไม่ส่งข้อความย่อ');
  c2.AppState.user = { uid: 'u2' }; c2.hooks[0](at(1, 9, 58));
  ok(c2.classCalls.at(-1) === null, 'เปลี่ยนบัญชี → ไม่ใช้ตารางของบัญชีก่อนหน้า');
  c2.AppState.user = null; c2.hooks[0](at(1, 9, 58));
  ok(c2.classCalls.at(-1) === null, 'ยังไม่ล็อกอิน → ไม่ขึ้นชิป');
  c2.AppState.user = { uid: 'u1' };
  c2.ttChipSet({ periods: tt.periods, entries: [] });
  c2.ttChipSync(at(1, 9, 58));
  ok(c2.classCalls.at(-1) === null, 'ตารางถูกล้าง → ชิปหาย');
  await c2.ttChipReload();
  c2.ttChipSync(at(1, 9, 58));
  ok(c2.classCalls.at(-1) === 'คาบ 3 · ม.2/1 · อีก 12 นาที', 'ttChipReload (หลังบันทึกตาราง) อ่านตารางที่ใช้งานอยู่ใหม่ → ชิปเห็นของใหม่', c2.classCalls.at(-1));
  const c3 = makeCtx({ failGet: true });
  c3.ttChipSet({ periods: tt.periods, entries });
  let threw = false; try { await c3.ttChipReload(); } catch (e) { threw = true; }
  c3.ttChipSync(at(1, 9, 58));
  ok(!threw && c3.classCalls.at(-1) === 'คาบ 3 · ม.2/1 · อีก 12 นาที', 'โหลดใหม่ไม่สำเร็จ (ออฟไลน์) → ไม่โยน error และใช้ตารางเดิมต่อ');

  console.log('C. ฝั่ง Island');
  const html = R('index.html');
  const islandHtml = html.slice(html.indexOf('<div id="island"'), html.indexOf('<!-- core bundle'));

  // jsdom ไม่มี layout → จำลองความกว้างตามกติกา CSS ที่เกี่ยวข้อง (ตัวอักษรละ 8px)
  //   .pg-name = ข้อความ แต่ไม่เกิน --sm · .pg = (ขีด + ไอคอน + ระยะห่าง = 40) + .pg-name
  //   .island-idle-class-text = ข้อความ แต่ไม่ต่ำกว่า --cw · .island-idle-main (ป้ายออฟไลน์ · ชิปจับเวลา · ชิปคาบ) = st.mainW
  const GUTTER = 16 + 64;   // ระยะขอบขวา (--ir เริ่มต้น) + ที่เว้นปุ่มเมนูมุมซ้าย = ตรงกับ availW() ใน js/island.js
  const CH = 8, PREFIX = 40, tw = s => s.length * CH, px = n => n + 'px';
  function mockLayout(x, st) {
    const v = n => { const r = parseFloat(x.document.getElementById('island').style.getPropertyValue(n)); return Number.isFinite(r) ? r : null; };
    const nameW = n => { const nat = tw(n.textContent), sm = v('--sm'); return sm === null ? nat : Math.min(nat, sm); };
    Object.defineProperty(x.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() {
      const c = this.classList;
      if (c.contains('pg-name')) return nameW(this);
      if (c.contains('pg')) { const n = this.querySelector('.pg-name'); return n ? PREFIX + nameW(n) : 0; }
      if (c.contains('island-idle-class-text')) return Math.max(tw(this.textContent), v('--cw') || 0);
      if (c.contains('island-idle-main')) return st.mainW;
      if (c.contains('island-body')) return st.bodyW || 0;
      return 0;
    } });
  }
  const L = n => `คาบ 3 · ม.2/1 · อีก ${n} นาที`, S = n => `คาบ 3 · ม.2/1 · ${n}m`;   // รูปเต็ม / รูปย่อ (ตรงกับ ttChipInfo)
  const PA = 'บันทึกคะแนน', PB = 'ตารางสอน';
  const pageA = { label: PA, icon: '' }, pageB = { label: PB, icon: '' };

  const dom = new JSDOM(`<!doctype html><body>${islandHtml}</body>`, { url: 'https://example.test/', runScripts: 'outside-only' });
  const w = dom.window;
  let narrow = false; const errs = [];
  w.matchMedia = () => ({ get matches() { return narrow; } });
  w.requestAnimationFrame = fn => w.setTimeout(fn, 0); // jsdom ไม่มีให้ (island.js ใช้ตอนตั้งหน้าครั้งแรกและตอนย่อขยายจอ)
  w.console.error = (...a) => errs.push(a);
  mockLayout(w, { mainW: 100 });
  w.eval(R('js/island.js') + '\nwindow.__ui = IslandUI;');
  const el = w.document.getElementById('island');
  const css = n => el.style.getPropertyValue(n);
  const chipText = () => el.querySelector('.island-idle-class-text').textContent;
  const slot = () => el.querySelector('.pg.on .pg-name').textContent;
  const text = () => el.querySelector('.island-text').textContent;

  ok(el.querySelector('.island-idle-main .island-idle-class .island-idle-class-ico svg'), 'มาร์กอัปจริง: ชิปอยู่ใน .island-idle-main (ความกว้างถูกวัดรวม) และมีไอคอน');
  ok(!el.classList.contains('has-class'), 'เริ่มต้นไม่มีชิป');
  w.__ui.setPage(pageA);
  const PW_A = px(PREFIX + tw(PA)), IW_A = px(100 + PREFIX + tw(PA) + 30);
  ok(css('--pw') === PW_A && css('--iw') === IW_A, 'ตั้งหน้า → ช่องชื่อหน้า = ขีด+ไอคอน+ชื่อ · แคปซูล = กลุ่มชิป + ช่องชื่อหน้า + 30', [css('--pw'), css('--iw')]);

  w.islandClass(L(12));
  ok(el.classList.contains('has-class') && chipText() === L(12), 'islandClass(ข้อความ) → ชิปขึ้นพร้อมข้อความ');
  ok(css('--pw') === PW_A, 'จอกว้าง: ชิปอยู่ร่วมกับชื่อหน้า (ไม่ย่อ)', css('--pw'));
  ok(css('--cw') === px(tw(L(12))), 'จอกว้าง: ล็อกความกว้างข้อความชิป (--cw)', css('--cw'));
  el.querySelector('.island-idle-class-text').textContent = 'X'; // ถ้าไปเขียนทับอีกครั้ง แปลว่ามีการวาดซ้ำ
  w.islandClass(L(12));
  ok(chipText() === 'X', 'ข้อความเดิมซ้ำ = ไม่ทำอะไร (เรียกทุกนาทีได้ ไม่วัด/วาดซ้ำ)');
  w.islandClass(L(9));
  ok(chipText() === L(9) && css('--cw') === px(tw(L(12))), 'จอกว้าง: อีก 12 → อีก 9 นาที ข้อความสั้นลง แต่ความกว้างชิปไม่หดกลับ', [chipText(), css('--cw')]);
  w.islandClass(null);
  ok(css('--cw') === '0px', 'ชิปหาย → ล็อกความกว้างถูกล้าง (ชิปรอบหน้าเริ่มวัดใหม่)', css('--cw'));

  narrow = true;
  w.islandClass(L(11));
  ok(el.classList.contains('has-class') && chipText() === L(11) && css('--pw') === '0px' && css('--iw') === px(100 + 30), 'มือถือ: มีชิป + มีชื่อหน้า (ไม่ได้เพิ่งเปลี่ยนหน้า) → ซ่อนช่องชื่อหน้า เหลือแต่ชิป', [css('--pw'), css('--iw')]);
  w.islandTimer('12:30');
  ok(el.classList.contains('has-timer') && css('--pw') === '0px' && css('--iw') === px(100 + 30), 'มือถือ: ชิปจับเวลาเดิน → เหลือแต่ชิป ไม่มีชื่อหน้า', [css('--pw'), css('--iw')]);
  w.islandTimer(null);
  w.islandClass(null);
  ok(!el.classList.contains('has-class') && css('--pw') === PW_A && css('--iw') === IW_A && css('--cw') === '0px', 'ไม่มีชิปแล้ว → ชื่อหน้ากลับมา (ไม่มีอะไรให้ย่อ) ล็อกความกว้างถูกล้าง', [css('--pw'), css('--iw'), css('--cw')]);
  w.islandClass(''); w.islandClass(undefined);
  ok(!el.classList.contains('has-class'), 'ข้อความว่าง/undefined = ซ่อน');
  narrow = false;

  const calls = [];
  w.islandOnMinute(() => { throw new Error('boom'); });
  w.islandOnMinute(d => calls.push(d));
  Object.defineProperty(w.document, 'hidden', { configurable: true, get: () => false });
  w.document.dispatchEvent(new w.Event('visibilitychange'));
  ok(calls.length === 1 && calls[0] instanceof w.Date, 'islandOnMinute: กลับมาเปิดแท็บ/ขึ้นนาทีใหม่ → เรียก hook พร้อมเวลาปัจจุบัน', calls.length);
  ok(errs.length === 1, 'hook ที่พังไม่ทำให้ hook ตัวอื่น/นาฬิกาหยุด (แค่ log error)', errs.length);

  console.log('C. islandSave(\'saved\', { missing })');
  const done = () => w.__ui.clear('save');
  w.islandSave('saved', { missing: 7 });
  ok(text() === 'บันทึกแล้ว · เหลืออีก 7 คนที่ยังไม่มีคะแนน' && el.dataset.kind === 'success', 'missing = 7 → "บันทึกแล้ว · เหลืออีก 7 คนที่ยังไม่มีคะแนน"', [text(), el.dataset.kind]);
  done(); w.islandSave('saved', { missing: 0 });
  ok(text() === 'บันทึกแล้ว', 'missing = 0 → "บันทึกแล้ว" เฉยๆ');
  done(); w.islandSave('saved');
  ok(text() === 'บันทึกแล้ว', 'ไม่ส่ง info (ผู้เรียกเดิมทุกที่) → เหมือนเดิม');
  done(); w.islandSave('saved', { missing: NaN });
  ok(text() === 'บันทึกแล้ว', 'missing ไม่ใช่ตัวเลข → ไม่แสดง');
  done(); w.islandSave('saved', { missing: 2.9 });
  ok(text() === 'บันทึกแล้ว · เหลืออีก 2 คนที่ยังไม่มีคะแนน', 'เศษถูกตัดทิ้ง ไม่โชว์ทศนิยม');
  done();

  console.log('E. มือถือ: ชื่อหน้าโชว์แค่ชั่วครู่ แล้วย่อเหลือแต่ชิป');
  // อินสแตนซ์แยก + นาฬิกาปลอม (เดินเวลาเองได้) · mockLayout: กลุ่มชิป 100 (ปรับได้) · ขีด+ไอคอน 40 · ตัวอักษรละ 8
  function makeIsland(opts = {}) {
    const d = new JSDOM(`<!doctype html><body>${islandHtml}<div id="view"><div class="page-header"><h1>ชื่อหน้า</h1></div></div></body>`, { url: 'https://example.test/', runScripts: 'outside-only' });
    const x = d.window, st = { narrow: opts.narrow !== false, now: 0, q: [], id: 0, mainW: opts.mainW || 100 };
    x.matchMedia = () => ({ get matches() { return st.narrow; } });
    // jsdom ไม่มี layout: จำลองกล่อง Island (บน 141–187) กับข้อความหัวเรื่อง (ขวาสุด = st.titleRight)
    const titleBox = () => ({ top: 130, bottom: 176, left: 36, right: st.titleRight || 0, width: Math.max(0, (st.titleRight || 0) - 36), height: 46 });
    x.Element.prototype.getBoundingClientRect = function () { return this.id === 'island' ? { top: 141, bottom: 187, left: 0, right: 0, width: 0, height: 46 } : this.tagName === 'H1' ? titleBox() : { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }; };
    x.document.createRange = () => ({ selectNodeContents() {}, getBoundingClientRect: titleBox });
    x.requestAnimationFrame = fn => { fn(0); return 0; };
    x.setTimeout = (fn, ms) => { const id = ++st.id; st.q.push({ id, at: st.now + (ms || 0), fn }); return id; };
    x.clearTimeout = id => { st.q = st.q.filter(t => t.id !== id); };
    st.advance = ms => {
      const end = st.now + ms;
      for (;;) {
        const due = st.q.filter(t => t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
        if (!due) break;
        st.q = st.q.filter(t => t !== due); st.now = due.at; due.fn();
      }
      st.now = end;
    };
    Object.defineProperty(x, 'innerWidth', { configurable: true, writable: true, value: opts.innerWidth || 430 });
    mockLayout(x, st);
    x.console.error = () => {};
    x.eval(R('js/island.js') + '\nwindow.__ui = IslandUI;');
    const e = x.document.getElementById('island');
    return { x, st, e, css: n => e.style.getPropertyValue(n), chip: () => e.querySelector('.island-idle-class-text').textContent,
      slot: () => { const n = e.querySelector('.pg.on .pg-name'); return n ? n.textContent : null; } };
  }
  const resize = m => m.x.dispatchEvent(new m.x.Event('resize'));
  const PW = n => px(PREFIX + tw(n)), IWP = n => px(100 + PREFIX + tw(n) + 30), IW_CHIP = px(100 + 30);

  let m = makeIsland();
  m.x.__ui.setPage(pageA);
  ok(m.slot() === PA && m.css('--pw') === PW(PA), 'มือถือ ยังไม่มีชิป → ชื่อหน้าแสดงปกติ (ไม่ต้องย่อ)', [m.slot(), m.css('--pw')]);
  m.x.islandClass(L(12), S(12));
  ok(m.chip() === S(12) && m.css('--pw') === '0px' && m.css('--iw') === IW_CHIP, 'มีชิป → ใช้ข้อความย่อ + ซ่อนชื่อหน้า เหลือแต่ชิป', [m.chip(), m.css('--pw'), m.css('--iw')]);
  m.x.__ui.setPage(pageB);
  ok(m.slot() === PB && m.css('--pw') === PW(PB) && m.css('--iw') === IWP(PB), 'เปลี่ยนหน้า → โชว์ชื่อหน้าใหม่ชั่วครู่', [m.slot(), m.css('--pw'), m.css('--iw')]);
  m.st.advance(2999);
  ok(m.css('--pw') === PW(PB), 'ชื่อหน้าอยู่ครบ 3 วินาที (2.999 วินาทียังเห็น)', m.css('--pw'));
  m.st.advance(1);
  ok(m.css('--pw') === '0px' && m.css('--iw') === IW_CHIP && m.chip() === S(12), 'ครบ 3 วินาที → ย่อเหลือแต่ชิป', [m.css('--pw'), m.css('--iw')]);
  m.st.advance(60000);
  ok(m.css('--pw') === '0px' && m.css('--iw') === IW_CHIP, 'ย่อแล้วอยู่อย่างนั้น ไม่โผล่กลับเอง (ผ่านไปอีก 1 นาที)', [m.css('--pw'), m.css('--iw')]);

  console.log('E. เปลี่ยนหน้า / ชิปจับเวลา / ออฟไลน์ / จอกว้าง');
  m = makeIsland(); m.x.__ui.setPage(pageA); m.x.islandClass(L(12), S(12));
  m.x.__ui.setPage(pageB); m.st.advance(2000);
  m.x.__ui.setPage(pageA);
  m.st.advance(2999);
  ok(m.slot() === PA && m.css('--pw') === PW(PA), 'เปลี่ยนหน้าซ้ำระหว่างโชว์ → ชื่อใหม่ + นับ 3 วินาทีใหม่ (ไม่ใช่เวลาที่เหลือของรอบเก่า)', [m.slot(), m.css('--pw')]);
  m.st.advance(1);
  ok(m.css('--pw') === '0px', 'ครบ 3 วินาทีนับจากการเปลี่ยนหน้าครั้งล่าสุด → ย่อ');
  m.x.__ui.setPage(pageA);
  ok(m.css('--pw') === '0px', 'ตั้งหน้าเดิมซ้ำ (เช่น setActiveNav ถูกเรียกอีก) → ไม่โชว์ชื่อหน้าอีก', m.css('--pw'));

  m.x.__ui.setPage(pageB);
  m.x.__ui.setPage(null);
  ok(m.css('--pw') === '0px', 'กลับหน้าหลัก (ไม่มีชื่อหน้า) → ไม่มีช่องชื่อหน้า เหลือแต่ชิป', m.css('--pw'));
  m.st.advance(20000);
  ok(m.css('--pw') === '0px', 'กลับหน้าหลักระหว่างโชว์ → ไม่มีช่องชื่อหน้า และผ่านไปนานก็ไม่โผล่');

  m = makeIsland(); m.x.__ui.setPage(pageA); m.x.islandTimer('12:30');
  ok(m.css('--pw') === '0px' && m.css('--iw') === IW_CHIP, 'มีชิปจับเวลา (ไม่ได้เพิ่งเปลี่ยนหน้า) → เหลือแต่จับเวลา', [m.css('--pw'), m.css('--iw')]);
  m.x.__ui.setPage(pageB);
  ok(m.css('--pw') === PW(PB) && m.css('--iw') === IWP(PB), 'จับเวลาเดินแล้วเปลี่ยนหน้า → โชว์ชื่อหน้าชั่วครู่', [m.css('--pw'), m.css('--iw')]);
  m.st.advance(3000);
  ok(m.css('--pw') === '0px' && m.css('--iw') === IW_CHIP && m.e.classList.contains('has-timer'), 'แล้วย่อเหลือแค่จับเวลา', [m.css('--pw'), m.css('--iw')]);
  m.x.islandTimer(null);
  ok(m.css('--pw') === PW(PB), 'จับเวลาหาย (ไม่มีชิปแล้ว) → ชื่อหน้ากลับมาแสดงตามปกติ', m.css('--pw'));

  m = makeIsland(); m.x.__ui.setPage(pageA);
  m.x.dispatchEvent(new m.x.Event('offline'));
  ok(m.e.classList.contains('is-offline') && m.css('--pw') === '0px', 'ออฟไลน์ → เหลือแต่ป้ายออฟไลน์ ไม่มีชื่อหน้า', [m.e.className, m.css('--pw')]);
  m.x.__ui.setPage(pageB);
  ok(m.css('--pw') === PW(PB), 'ออฟไลน์แล้วเปลี่ยนหน้า → โชว์ชื่อหน้าชั่วครู่');
  m.st.advance(3000);
  ok(m.css('--pw') === '0px', 'แล้วย่อเหลือแต่ป้ายออฟไลน์');
  m.x.dispatchEvent(new m.x.Event('online'));
  ok(!m.e.classList.contains('is-offline') && m.css('--pw') === PW(PB), 'กลับมาออนไลน์ → ไม่มีชิป ชื่อหน้ากลับมา', [m.e.className, m.css('--pw')]);

  // เปิดแอปครั้งแรก (ตั้งหน้าครั้งแรก) ไม่โชว์ชั่วครู่
  m = makeIsland(); m.x.islandClass(L(12), S(12)); m.x.__ui.setPage(pageA);
  ok(m.css('--pw') === '0px', 'ตั้งหน้าครั้งแรกตอนเปิดแอป → ไม่โชว์ชื่อหน้า (ย่อไว้เลย)', m.css('--pw'));

  // จอกว้าง: ไม่ย่อ ไม่ใช้ข้อความย่อ · ย่อจอ → เปลี่ยนเอง
  m = makeIsland({ narrow: false }); m.x.__ui.setPage(pageA); m.x.islandClass(L(12), S(12));
  ok(m.chip() === L(12) && m.slot() === PA && m.css('--pw') === PW(PA), 'จอกว้าง (>640px): ข้อความเต็ม · ชื่อหน้าอยู่ร่วมกับชิปตลอด', [m.chip(), m.css('--pw')]);
  m.x.__ui.setPage(pageB); m.st.advance(10000);
  ok(m.css('--pw') === PW(PB), 'จอกว้าง: เปลี่ยนหน้าแล้วชื่อหน้าไม่ย่อหาย', m.css('--pw'));
  m.st.narrow = true; m.x.innerWidth = 430; resize(m);
  ok(m.chip() === S(12) && m.css('--pw') === '0px', 'ย่อหน้าต่างเป็นจอแคบ → ข้อความย่อ + ซ่อนชื่อหน้า', [m.chip(), m.css('--pw')]);
  m.st.narrow = false; resize(m);
  ok(m.chip() === L(12) && m.css('--pw') === PW(PB), 'ขยายกลับเป็นจอกว้าง → ข้อความเต็ม + ชื่อหน้ากลับมา', [m.chip(), m.css('--pw')]);

  console.log('E. ล็อกความกว้างชิป: ข้อความสั้นลงไม่หดกลับ (10m → 9m)');
  m = makeIsland(); m.x.__ui.setPage(pageA);
  m.x.islandClass(L(10), S(10));
  ok(m.css('--cw') === px(tw(S(10))), 'เริ่มที่ 10m → ล็อกความกว้างข้อความ', m.css('--cw'));
  m.x.islandClass(L(9), S(9));
  ok(m.chip() === S(9) && m.css('--cw') === px(tw(S(10))), '10m → 9m: ข้อความเปลี่ยนตามจริง แต่ความกว้างไม่หดกลับ', [m.chip(), m.css('--cw')]);
  m.x.islandClass(L(8), S(8));
  ok(m.css('--cw') === px(tw(S(10))), 'ลดต่อเนื่อง 9m → 8m ก็ยังไม่หด');
  const LONGER = 'คาบ 3 · ม.2/1 · 1h 10m';
  m.x.islandClass(L(70), LONGER);
  ok(tw(LONGER) > tw(S(10)) && m.css('--cw') === px(tw(LONGER)), 'ข้อความยาวขึ้น (1h 10m) → ขยายครั้งเดียวให้พอดี', m.css('--cw'));
  m.x.islandClass(L(69), S(69));
  ok(m.css('--cw') === px(tw(LONGER)), 'กลับเป็นข้อความสั้น → ค้างที่ความกว้างยาวสุดเดิม ไม่หด', m.css('--cw'));
  resize(m);
  ok(m.css('--cw') === px(tw(LONGER)), 'ย่อ/ขยายจอแต่ความกว้างเท่าเดิม (เช่น แถบเบราว์เซอร์) → ไม่ล็อกใหม่', m.css('--cw'));
  m.x.islandClass(L(5), S(5));
  m.x.innerWidth = 400; resize(m);
  ok(m.css('--cw') === px(tw(S(5))), 'ความกว้างจอเปลี่ยน (หมุนจอ) → ล็อกใหม่จากข้อความปัจจุบัน', m.css('--cw'));
  m.x.islandClass(null);
  ok(m.css('--cw') === '0px', 'ชิปหาย → ล็อกถูกล้าง');
  m.x.islandClass(L(5), S(5));
  ok(m.css('--cw') === px(tw(S(5))), 'ชิปกลับมา → เริ่มวัดใหม่ ไม่ใช้ความกว้างรอบก่อน', m.css('--cw'));
  m = makeIsland(); m.x.__ui.setPage(pageA); m.x.islandClass(L(12));
  ok(m.chip() === L(12), 'ไม่ส่ง short (ผู้เรียกเก่า) → ใช้ข้อความเต็ม', m.chip());

  console.log('E. ไม่พอที่ → ตัดชื่อหน้าด้วย … ตอนโชว์ชั่วครู่');
  m = makeIsland({ innerWidth: 380, mainW: 150 }); m.x.__ui.setPage(pageA); m.x.islandClass(L(12), S(12));
  const pageLong = { label: 'หน้าที่มีชื่อยาวมากๆๆๆ', icon: '' };   // 20 ตัว = 160px > ที่เหลือ
  m.x.__ui.setPage(pageLong);
  const ROOM = 380 - GUTTER - 150 - PREFIX - 30;
  ok(m.e.classList.contains('slot-cut') && m.css('--sm') === px(ROOM) && m.css('--pw') === px(PREFIX + ROOM) && m.css('--iw') === px(380 - GUTTER), 'กว้างเกินจอ → .slot-cut + เพดาน --sm = ที่เหลือหลังหักชิป/ขีด/ไอคอน · แคปซูลพอดีจอ', [m.e.className, m.css('--sm'), m.css('--pw'), m.css('--iw')]);
  m.st.advance(3000);
  ok(!m.e.classList.contains('slot-cut') && m.css('--sm') === '' && m.css('--pw') === '0px', 'ย่อแล้ว → เลิกตัด (ไม่มีช่องชื่อหน้า)', [m.e.className, m.css('--sm'), m.css('--pw')]);
  m = makeIsland({ innerWidth: 430, mainW: 60 }); m.x.__ui.setPage(pageA); m.x.islandClass(L(12), S(12)); m.x.__ui.setPage(pageB);
  ok(!m.e.classList.contains('slot-cut') && m.css('--sm') === '', 'พอที่ → ไม่ตัด', [m.e.className, m.css('--sm')]);
  m = makeIsland({ innerWidth: 380, mainW: 200 }); m.x.__ui.setPage(pageA); m.x.islandTimer('12:30'); m.x.__ui.setPage({ label: 'หน้าที่มีชื่อยาวมากๆๆๆ', icon: '' });
  ok(m.e.classList.contains('slot-cut') && m.css('--sm') === px(380 - GUTTER - 200 - PREFIX - 30), 'ชิปจับเวลา + ชื่อหน้ายาวบนจอเล็ก → ตัดชื่อหน้าด้วย … ตอนโชว์', [m.e.className, m.css('--sm')]);


  console.log('E. หัวเรื่องหน้าจางหายตอน Island ขยายไปทับ');
  const covered = m => m.x.document.documentElement.classList.contains('island-cover');
  m = makeIsland({ innerWidth: 430 }); m.st.titleRight = 250;   // หัวเรื่องกว้างถึง x=250 · Island ชิดขวา (--ir 16)
  m.x.__ui.setPage(pageA);
  ok(!covered(m), 'วงกลมพัก (46px) ไม่ทับหัวเรื่อง → ไม่จาง', m.x.document.documentElement.className);
  m.x.islandClass(L(12), S(12));
  ok(!covered(m), 'ชิปอย่างเดียว (กว้าง 130 → ซ้ายสุด x=284) ยังไม่ทับหัวเรื่อง (250 + 12) → ไม่จาง');
  m.x.__ui.setPage(pageB);
  ok(covered(m), 'เปลี่ยนหน้า → ชื่อหน้าขยายแคปซูล (ซ้ายสุด x=180) ทับหัวเรื่อง → หัวเรื่องจาง');
  m.st.advance(3000);
  ok(!covered(m), 'ชื่อหน้าย่อกลับ → หัวเรื่องกลับมา');
  m = makeIsland({ innerWidth: 430 }); m.st.titleRight = 250; m.st.bodyW = 250; m.x.__ui.setPage(pageA);
  m.x.__ui.present({ key: 'toast', kind: 'info', text: 'ทดสอบ', ms: 2400 });
  ok(covered(m), 'แจ้งเตือนขยายแคปซูลทับหัวเรื่อง → หัวเรื่องจาง');
  m.st.advance(2400);
  ok(!covered(m), 'แจ้งเตือนหาย → หัวเรื่องกลับมา');
  m = makeIsland({ innerWidth: 430 }); m.st.titleRight = 250; m.st.bodyW = 80; m.x.__ui.setPage(pageA);
  m.x.__ui.present({ key: 'toast', kind: 'info', text: 'สั้น', ms: 2400 });
  ok(!covered(m), 'แจ้งเตือนสั้น (ไม่ถึงหัวเรื่อง) → ไม่จาง');
  m = makeIsland({ innerWidth: 430 }); m.st.titleRight = 0; m.st.bodyW = 400; m.x.__ui.setPage(pageA);
  m.x.__ui.present({ key: 'toast', kind: 'info', text: 'ยาว', ms: 2400 });
  ok(!covered(m), 'ไม่มีหัวเรื่อง/วัดข้อความไม่ได้ → ไม่จางโดยไม่จำเป็น');

  console.log('F. ไม่แสดงวันที่/เวลาใน Island');
  ok(!/island-idle-(date|time|sep)\b/.test(islandHtml), 'มาร์กอัป Island ไม่มีช่องวันที่/เวลา');
  ok(!/toLocaleDateString|idleDate|idleTime|getHours\(\)/.test(R('js/island.js')), 'island.js ไม่เขียนวันที่/เวลาลงแคปซูล');
  ok(m.e.querySelector('.island-idle').textContent.replace(/\s+/g, '') === 'ออฟไลน์' + '' || !/\d{1,2}:\d{2}/.test(m.e.querySelector('.island-idle-main').textContent.replace(/12:30/g, '')), 'ตอนพักไม่มีตัวเลขเวลา (นอกจากชิปจับเวลา)');
  m = makeIsland({ narrow: false }); m.x.__ui.setPage(pageA);
  ok(m.e.classList.contains('is-dot') && m.e.title === PA, 'พักเฉยๆ → วงกลม · ชี้เมาส์เห็นแค่ชื่อหน้า (ไม่มีวันที่·เวลา)', [m.e.className, m.e.title]);
  m.x.islandClass(L(12));
  ok(!m.e.classList.contains('is-dot') && !m.e.hasAttribute('title'), 'มีชิป → เป็นแคปซูล ไม่มีทูลทิป');

  console.log('D. CSS / มาร์กอัป');
  const style = R('css/style.css').replace(/\r/g, '');
  const bare = style.replace(/\/\*[\s\S]*?\*\//g, '');   // ตัดคอมเมนต์ก่อนตรวจกฎ
  const iShow = style.indexOf('.island.has-class .island-idle-class { display: inline-flex; }');
  const iHide = style.indexOf('.island.has-timer .island-idle-class { display: none; }');
  ok(iShow > 0 && iHide > iShow, 'ชิปจับเวลามาก่อน: กฎซ่อนชิปคาบสอนตอนมี has-timer อยู่หลังกฎแสดง (ความจำเพาะเท่ากัน ตัวหลังชนะ)');
  ok(!/island-idle-(date|sep|time)\b/.test(bare), 'ไม่มีกฎ CSS ของวันที่/เวลาใน Island เหลือ');
  ok(/\.island-idle-main \{[^}]*display: flex[^}]*gap: 12px/.test(bare), 'ชิปที่แสดงอยู่เว้นกันด้วย gap 12px (ชิปที่ซ่อนไม่นับ)');
  ok(!/\.island-idle-(off|timer|class) \{[^}]*margin-left/.test(bare), 'ชิปไม่ใช้ margin-left แล้ว (ตัวแรกไม่เหลือระยะเกิน)');
  ok(!/\.island\.alt\b/.test(bare) && !/island-swap/.test(bare) && !/data-phase/.test(bare), 'ไม่เหลือโหมดสลับชิป ↔ ชื่อหน้า (.alt / swap / data-phase)');
  ok(/\.pg-name \{[^}]*max-width: var\(--sm, none\)/.test(bare) && !/--sw/.test(bare), 'ช่องข้อความ (.pg-name): เพดาน --sm จาก JS (ไม่มี --sw แล้ว)');
  ok(/\.island\.slot-cut \.pg-name \{[^}]*overflow: hidden[^}]*text-overflow: ellipsis[^}]*line-height: 18px/.test(bare), 'ไม่พอที่ (.slot-cut): ตัดด้วย … + บรรทัดสูงพอไม่ตัดสระ/วรรณยุกต์ไทย');
  ok(!/(^|\n)\.pg-name \{[^}]*overflow/.test(bare), 'ปกติ .pg-name ไม่ตั้ง overflow (กันตัดสระ/วรรณยุกต์ไทยบนบรรทัดสูง 1)');
  ok(/\.island-idle-class-text \{ min-width: var\(--cw, 0px\); \}/.test(bare), 'ข้อความชิปคาบล็อกความกว้างขั้นต่ำ --cw จาก JS');
  ok(/\.island-idle-page \{[^}]*width: var\(--pw, 0px\)[^}]*overflow: hidden[^}]*transition: width/.test(bare), 'ช่องชื่อหน้ากว้างตาม --pw + ซ่อนส่วนเกิน + ยืด/หดนุ่มนวลด้วย transition (ย่อเหลือ 0 ได้)');
  ok(!/\.tight\b/.test(bare) && !/\.island\.has-class:not/.test(bare), 'ไม่เหลือโหมดเก่า: .tight / ซ่อนชื่อหน้าด้วย CSS ตอนมีชิป');
  ok(!/\.island[^{]*\{[^}]*!important/.test(bare), 'ไม่ใช้ !important ในบล็อก .island (กฎของโปรเจกต์)');

  console.log(`\nผลรวม: ผ่าน ${pass}, ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
