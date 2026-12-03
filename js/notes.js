// ==========================================================================
// โน้ตและงาน (โพสต์อิต) — กล่องล่างสุดของหน้าแรก (js/dashboard.js buildNotesHtml วางโครง · initNotesBoard เติมข้อมูล)
// เก็บที่ users/{uid}/notes/{id}
//   { title, color: 'y'|'p'|'m'|'b', date (YYYY-MM-DD วันที่ของโน้ต · '' = ปักหมุด/ไม่ผูกวัน), items: [{ t: ข้อความ, d: 0|1 ทำแล้ว }], createdAt, updatedAt }
// แสดงตามวันที่เลือกในแถบ 7 วันของวิดเจ็ตตารางสอน (#ttw-days) หรือแท็บ "ทั่วไป" (ปักหมุด) — โหลดครั้งเดียว: โน้ตของสัปดาห์นี้ + ปักหมุด + ย้อนหลัง 60 วัน (สำหรับ "ค้างจากวันก่อน") แล้วกรองในเครื่อง
// ฟิลด์ต้องตรงกับ validNote ใน firestore.rules · ไฟล์นี้ต้องใช้งานเดี่ยวได้ (privacy.js อ่าน/ลบทั้ง collection โดยไม่ผ่านไฟล์นี้)
// ==========================================================================

const NOTE_COLORS = ['y', 'p', 'm', 'b'];
const NOTE_COLOR_NAMES = { y: 'เหลือง', p: 'ชมพู', m: 'เขียว', b: 'ฟ้า' };
const NOTE_FILTERS = { all: 'ทั้งหมด', todo: 'ยังไม่ทำ', done: 'ทำแล้ว' };
const NOTE_MAX_TITLE = 100;
const NOTE_MAX_ITEM = 200;
const NOTE_MAX_ITEMS = 40;
const NOTE_MAX_PER_DAY = 30;
const NOTE_BACK_DAYS = 60; // ย้อนหลังสำหรับการ์ด "ค้างจากวันก่อน"
const NOTE_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const NOTE_WEEKDAY = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];

// ---------- ข้อมูลทั่วไป ----------
function noteText(v, max) {
  return String(v == null ? '' : v).replace(/\u0E4D\u0E32/g, '\u0E33').replace(/\s+/g, ' ').trim().slice(0, max);
}
function noteDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// วันอาทิตย์ของสัปดาห์ที่มี d (ตรงกับแถบวันของวิดเจ็ตตารางสอน: อา–ส)
function noteWeekStart(d) {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - s.getDay());
  return s;
}
function noteDayKey(weekStart, day) {
  const d = new Date(weekStart); d.setDate(d.getDate() + day);
  return noteDateKey(d);
}

function noteDateTh(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '');
  return m ? `${+m[3]} ${NOTE_MONTHS[+m[2] - 1]}` : '';
}

function noteCol() {
  return db.collection('users').doc(AppState.user.uid).collection('notes');
}

// เอกสารดิบจาก Firestore → โน้ตที่ผ่านการตรวจแล้ว (คืน null ถ้าไม่มีหัวข้อ/วันที่)
function noteClean(raw, id) {
  if (!raw || typeof raw !== 'object') return null;
  const title = noteText(raw.title, NOTE_MAX_TITLE);
  const pinned = raw.date === '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.date || '') ? raw.date : '';
  if (!title || (!date && !pinned)) return null; // date '' = ปักหมุด · ค่าอื่นที่อ่านไม่ได้ = ทิ้ง
  const items = (Array.isArray(raw.items) ? raw.items : []).map(x => ({ t: noteText(x && x.t, NOTE_MAX_ITEM), d: x && x.d ? 1 : 0 }))
    .filter(x => x.t).slice(0, NOTE_MAX_ITEMS);
  return { id, title, date, color: NOTE_COLORS.includes(raw.color) ? raw.color : 'y', items, createdAt: raw.createdAt || null };
}

// โหลดครั้งเดียว: สัปดาห์นี้ + ปักหมุด + ย้อนหลัง NOTE_BACK_DAYS วันก่อนวันนี้ (ใช้ range/== บนฟิลด์ date อย่างเดียว ไม่ต้องมี composite index)
async function noteLoadAll(weekStart, todayKey) {
  const back = new Date(); back.setDate(back.getDate() - NOTE_BACK_DAYS);
  const range = (from, to) => noteCol().where('date', '>=', from).where('date', '<=', to).get();
  const [wk, past, pin] = await Promise.all([
    range(noteDayKey(weekStart, 0), noteDayKey(weekStart, 6)),
    noteCol().where('date', '>=', noteDateKey(back)).where('date', '<', todayKey).get(),
    noteCol().where('date', '==', '').get(),
  ]);
  const seen = new Map();
  [wk, past, pin].forEach(snap => snap.docs.forEach(d => { const n = noteClean(d.data(), d.id); if (n) seen.set(n.id, n); }));
  return [...seen.values()].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

async function noteSave(n) {
  islandSave('saving');
  try {
    await noteCol().doc(n.id).set({
      title: n.title, color: n.color, date: n.date, items: n.items,
      createdAt: n.createdAt || firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    islandSave('saved');
    return true;
  } catch (err) {
    console.error(err);
    showToast(err.code === 'permission-denied'
      ? 'บันทึกโน้ตไม่สำเร็จ: ถูกปฏิเสธสิทธิ์ (ต้องอัปเดต firestore.rules ก่อน)'
      : 'บันทึกโน้ตไม่สำเร็จ: ' + (err.message || err), 'error');
    return false;
  }
}
async function noteRemove(id) {
  try { await noteCol().doc(id).delete(); return true; } catch (err) {
    console.error(err);
    showToast('ลบโน้ตไม่สำเร็จ: ' + (err.message || err), 'error');
    return false;
  }
}

// ---------- ส่วนแสดงผล ----------
function noteIconX() {
  return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
}

function noteCardHtml(n) {
  const done = n.items.filter(x => x.d).length;
  return `
    <article class="pi-note pi-c-${n.color}" data-note="${escapeHtml(n.id)}">
      <div class="pi-note-head">
        <h3>${escapeHtml(n.title)}</h3>
        <button type="button" class="pi-x" data-del-note aria-label="ลบโน้ต ${escapeHtml(n.title)}" title="ลบโน้ต">${noteIconX()}</button>
      </div>
      <ul class="pi-items">${n.items.map((x, i) => `
        <li class="pi-item"><button type="button" class="pi-ck" role="checkbox" aria-checked="${!!x.d}" data-i="${i}" aria-label="${escapeHtml(x.t)}">${x.d ? icon('check') : ''}</button>
          <span class="pi-t${x.d ? ' is-done' : ''}">${escapeHtml(x.t)}</span>
          <button type="button" class="pi-x pi-x-sm" data-del-item="${i}" aria-label="ลบรายการ ${escapeHtml(x.t)}" title="ลบรายการ">${noteIconX()}</button></li>`).join('')}
      </ul>
      <form class="pi-add" data-add>
        <input type="text" maxlength="${NOTE_MAX_ITEM}" placeholder="+ เพิ่มรายการ" aria-label="เพิ่มรายการใน ${escapeHtml(n.title)}">
      </form>
      <div class="pi-foot">
        <span class="pi-count">ทำแล้ว ${done}/${n.items.length}</span>
        <input type="date" class="pi-mv" data-mv value="${escapeHtml(n.date)}" aria-label="ย้ายโน้ต ${escapeHtml(n.title)} ไปวันที่" title="ย้ายวัน · ล้างวันที่ = ปักหมุด (ไม่ผูกวัน)">
      </div>
    </article>`;
}

// การ์ด "ค้างจากวันก่อน": รายการที่ยังไม่ติ๊กจากโน้ตของวันที่ผ่านมา (เฉพาะตอนดูวันนี้) — ติ๊กได้เลย จะไปแก้ที่โน้ตต้นทาง
function noteCarryHtml(rows) {
  return `
    <article class="pi-note pi-carry" aria-label="ค้างจากวันก่อน">
      <h3>ค้างจากวันก่อน</h3>
      <ul class="pi-items">${rows.map(r => `
        <li class="pi-item"><button type="button" class="pi-ck" role="checkbox" aria-checked="false" data-cn="${escapeHtml(r.n.id)}" data-ci="${r.i}" aria-label="${escapeHtml(r.x.t)}"></button>
          <span class="pi-t">${escapeHtml(r.x.t)}<small class="pi-from">${escapeHtml(r.n.title)} · ${noteDateTh(r.n.date)}</small></span></li>`).join('')}
      </ul>
    </article>`;
}

function noteFormHtml(pinned, dateKey) {
  return `
    <form class="pi-note pi-new" data-new>
      <h3>${pinned ? 'โน้ตทั่วไปใหม่' : 'โน้ตใหม่'}</h3>
      <input type="text" name="title" maxlength="${NOTE_MAX_TITLE}" placeholder="หัวข้อ เช่น เตรียมสอบกลางภาค" aria-label="หัวข้อโน้ตใหม่">
      ${pinned ? '' : `<label class="pi-dt">วันที่<input type="date" name="date" value="${escapeHtml(dateKey)}" required></label>`}
      <div class="pi-sw" role="radiogroup" aria-label="สีโพสต์อิต">${NOTE_COLORS.map((c, i) => `
        <label class="pi-c-${c}" title="${NOTE_COLOR_NAMES[c]}"><input type="radio" name="color" value="${c}"${i ? '' : ' checked'} aria-label="สี${NOTE_COLOR_NAMES[c]}"><span></span></label>`).join('')}
      </div>
      <button type="submit" class="btn btn-primary btn-sm">สร้างโน้ต</button>
    </form>`;
}

// root = <section class="notes"> จาก buildNotesHtml · เรียกหลังวาดหน้าแรกเสร็จ
async function initNotesBoard(root) {
  const boardEl = root.querySelector('#notes-board'), filterEl = root.querySelector('#notes-filter'), scopeEl = root.querySelector('#notes-scope'), titleEl = root.querySelector('#notes-day');
  if (!boardEl || !filterEl || !scopeEl) return;
  const daysEl = document.getElementById('ttw-days');
  const nowDate = new Date(), week = noteWeekStart(nowDate), todayKey = noteDateKey(nowDate);
  let day = nowDate.getDay(), scope = 'day', filter = 'all', notes = [];
  let draftTitle = ''; // กันข้อความที่พิมพ์ค้างหายตอนวาดใหม่

  const dayKey = () => noteDayKey(week, day);
  const find = id => notes.find(n => n.id === id);
  const visibleNotes = () => notes.filter(n => scope === 'pin' ? n.date === '' : n.date === dayKey());
  const carryRows = () => {
    if (scope !== 'day' || dayKey() !== todayKey) return [];
    const rows = [];
    notes.filter(n => n.date && n.date < todayKey).forEach(n => n.items.forEach((x, i) => { if (!x.d) rows.push({ n, x, i }); }));
    return rows;
  };

  const draw = () => {
    if (!root.isConnected) return;
    const pinned = scope === 'pin';
    titleEl.textContent = pinned ? 'ทั่วไป' : (dayKey() === todayKey ? 'วันนี้' : 'วัน' + NOTE_WEEKDAY[day]);
    filterEl.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === filter)));
    scopeEl.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === scope)));
    const list = visibleNotes();
    const shown = list.filter(n => filter === 'all' || (filter === 'done' ? n.items.length && n.items.every(x => x.d) : !n.items.length || n.items.some(x => !x.d)));
    const carry = filter === 'done' ? [] : carryRows();
    const empty = !shown.length && !carry.length;
    boardEl.innerHTML = (carry.length ? noteCarryHtml(carry) : '') + shown.map(noteCardHtml).join('')
      + (empty ? `<p class="pi-empty">${list.length ? 'ไม่มีโน้ตในตัวกรองนี้' : pinned ? 'ยังไม่มีโน้ตทั่วไป — เก็บงานที่ไม่ผูกวันไว้ที่นี่' : 'ยังไม่มีโน้ตในวันที่เลือก'}</p>` : '')
      + noteFormHtml(pinned, dayKey());
    const t = boardEl.querySelector('[data-new] [name="title"]');
    if (t && draftTitle) t.value = draftTitle;
  };

  const persist = async n => { if (!(await noteSave(n))) { try { notes = await noteLoadAll(week, todayKey); } catch (e) { /* คงค่าในหน้าไว้ */ } draw(); } };

  filterEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-f]'); if (!b) return;
    filter = b.dataset.f; draw();
  });
  scopeEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-s]'); if (!b) return;
    scope = b.dataset.s; draw();
  });
  if (daysEl) daysEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-day]'); if (!b) return;
    day = Number(b.dataset.day); scope = 'day'; draw(); // เลือกวันในตารางสอน = กลับมาดูโน้ตของวันนั้น
  });

  boardEl.addEventListener('input', ev => {
    if (ev.target.matches('[data-new] [name="title"]')) draftTitle = ev.target.value;
  });
  boardEl.addEventListener('change', ev => {
    const mv = ev.target.closest('[data-mv]'); if (!mv) return;
    const n = find(mv.closest('[data-note]').dataset.note); if (!n) return;
    n.date = /^\d{4}-\d{2}-\d{2}$/.test(mv.value) ? mv.value : ''; // ล้างวันที่ = ปักหมุด
    showToast(n.date ? `ย้ายโน้ตไปวันที่ ${noteDateTh(n.date)} แล้ว` : 'ปักหมุดโน้ตเป็นโน้ตทั่วไปแล้ว');
    draw(); persist(n);
  });
  boardEl.addEventListener('click', ev => {
    const cn = ev.target.closest('[data-cn]');
    if (cn) { // ติ๊กรายการในการ์ด "ค้างจากวันก่อน" → แก้ที่โน้ตต้นทาง
      const n = find(cn.dataset.cn), it = n && n.items[Number(cn.dataset.ci)];
      if (it) { it.d = 1; draw(); persist(n); }
      return;
    }
    const card = ev.target.closest('[data-note]'); if (!card) return;
    const n = find(card.dataset.note); if (!n) return;
    const ck = ev.target.closest('.pi-ck');
    if (ck) {
      const it = n.items[Number(ck.dataset.i)]; if (!it) return;
      it.d = it.d ? 0 : 1; draw(); persist(n);
      return;
    }
    const di = ev.target.closest('[data-del-item]');
    if (di) { n.items.splice(Number(di.dataset.delItem), 1); draw(); persist(n); return; }
    if (ev.target.closest('[data-del-note]')) {
      notes = notes.filter(x => x.id !== n.id); draw();
      noteRemove(n.id).then(okDel => {
        if (!okDel) { notes.push(n); draw(); return; }
        islandUndo('ลบโน้ตแล้ว', async () => {
          if (!(await noteSave(n))) throw new Error('กู้คืนไม่สำเร็จ');
          notes.push(n); draw();
        });
      });
    }
  });
  boardEl.addEventListener('submit', ev => {
    ev.preventDefault();
    const f = ev.target;
    if (f.matches('[data-add]')) {
      const card = f.closest('[data-note]'), n = card && find(card.dataset.note), input = f.querySelector('input');
      const v = noteText(input.value, NOTE_MAX_ITEM);
      if (!n || !v) return;
      if (n.items.length >= NOTE_MAX_ITEMS) { showToast(`โน้ตหนึ่งใบมีได้ไม่เกิน ${NOTE_MAX_ITEMS} รายการ`); return; }
      n.items.push({ t: v, d: 0 }); draw(); persist(n);
      const again = boardEl.querySelector(`[data-note="${CSS.escape(n.id)}"] [data-add] input`); if (again) again.focus();
    } else if (f.matches('[data-new]')) {
      const title = noteText(f.elements.title.value, NOTE_MAX_TITLE);
      if (!title) { f.elements.title.focus(); return; }
      const date = scope === 'pin' ? '' : (f.elements.date && /^\d{4}-\d{2}-\d{2}$/.test(f.elements.date.value) ? f.elements.date.value : dayKey());
      if (notes.filter(x => x.date === date).length >= NOTE_MAX_PER_DAY) { showToast(`วันเดียวมีโน้ตได้ไม่เกิน ${NOTE_MAX_PER_DAY} ใบ`); return; }
      const n = { id: noteCol().doc().id, title, color: NOTE_COLORS.includes(f.elements.color.value) ? f.elements.color.value : 'y', date, items: [], createdAt: null };
      notes.push(n); draftTitle = '';
      if (date && date !== dayKey()) showToast(`จดโน้ตวันที่ ${noteDateTh(date)} แล้ว`); // เลือกวันอื่นจากช่องวันที่ — ไม่แสดงในวันที่เลือกอยู่
      draw(); persist(n);
    }
  });

  initNavPill(scopeEl, '[data-s]', 'seg-pill', { activeSel: '[aria-pressed="true"]', watch: true });
  initNavPill(filterEl, '[data-f]', 'seg-pill', { activeSel: '[aria-pressed="true"]', watch: true });
  showLoading('mascot-sm', boardEl);
  try {
    notes = await noteLoadAll(week, todayKey);
  } catch (err) {
    console.error(err);
    clearLoading(boardEl);
    if (root.isConnected) boardEl.innerHTML = '<p class="pi-empty">โหลดโน้ตไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง</p>';
    return;
  }
  clearLoading(boardEl);
  draw();
}
