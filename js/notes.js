// ==========================================================================
// โน้ตและงาน (โพสต์อิต) — กล่องล่างสุดของหน้าแรก (js/dashboard.js buildNotesHtml วางโครง · initNotesBoard เติมข้อมูล)
// เก็บที่ users/{uid}/notes/{id}
//   { title, color: 'y'|'p'|'m'|'b', date (YYYY-MM-DD วันที่ของโน้ต), items: [{ t: ข้อความ, d: 0|1 ทำแล้ว }], createdAt, updatedAt }
// แสดงตามวันที่เลือกในแถบ 7 วันของวิดเจ็ตตารางสอน (#ttw-days) — โหลดโน้ตของสัปดาห์นั้นครั้งเดียวแล้วกรองในเครื่อง
// ฟิลด์ต้องตรงกับ validNote ใน firestore.rules · ไฟล์นี้ต้องใช้งานเดี่ยวได้ (privacy.js อ่าน/ลบทั้ง collection โดยไม่ผ่านไฟล์นี้)
// ==========================================================================

const NOTE_COLORS = ['y', 'p', 'm', 'b'];
const NOTE_COLOR_NAMES = { y: 'เหลือง', p: 'ชมพู', m: 'เขียว', b: 'ฟ้า' };
const NOTE_FILTERS = { all: 'ทั้งหมด', todo: 'ยังไม่ทำ', done: 'ทำแล้ว' };
const NOTE_MAX_TITLE = 100;
const NOTE_MAX_ITEM = 200;
const NOTE_MAX_ITEMS = 40;
const NOTE_MAX_PER_DAY = 30;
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

function noteCol() {
  return db.collection('users').doc(AppState.user.uid).collection('notes');
}

// เอกสารดิบจาก Firestore → โน้ตที่ผ่านการตรวจแล้ว (คืน null ถ้าไม่มีหัวข้อ/วันที่)
function noteClean(raw, id) {
  if (!raw || typeof raw !== 'object') return null;
  const title = noteText(raw.title, NOTE_MAX_TITLE);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.date || '') ? raw.date : '';
  if (!title || !date) return null;
  const items = (Array.isArray(raw.items) ? raw.items : []).map(x => ({ t: noteText(x && x.t, NOTE_MAX_ITEM), d: x && x.d ? 1 : 0 }))
    .filter(x => x.t).slice(0, NOTE_MAX_ITEMS);
  return { id, title, date, color: NOTE_COLORS.includes(raw.color) ? raw.color : 'y', items, createdAt: raw.createdAt || null };
}

async function noteLoadWeek(weekStart) {
  const from = noteDayKey(weekStart, 0), to = noteDayKey(weekStart, 6);
  const snap = await noteCol().where('date', '>=', from).where('date', '<=', to).get();
  return snap.docs.map(d => noteClean(d.data(), d.id)).filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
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
      <div class="pi-count">ทำแล้ว ${done}/${n.items.length}</div>
      <form class="pi-add" data-add>
        <input type="text" maxlength="${NOTE_MAX_ITEM}" placeholder="+ เพิ่มรายการ" aria-label="เพิ่มรายการใน ${escapeHtml(n.title)}">
      </form>
    </article>`;
}
function noteIconX() {
  return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
}

function noteFormHtml() {
  return `
    <form class="pi-note pi-new" data-new>
      <h3>โน้ตใหม่</h3>
      <input type="text" name="title" maxlength="${NOTE_MAX_TITLE}" placeholder="หัวข้อ เช่น เตรียมสอบกลางภาค" aria-label="หัวข้อโน้ตใหม่">
      <div class="pi-sw" role="radiogroup" aria-label="สีโพสต์อิต">${NOTE_COLORS.map((c, i) => `
        <label class="pi-c-${c}" title="${NOTE_COLOR_NAMES[c]}"><input type="radio" name="color" value="${c}"${i ? '' : ' checked'} aria-label="สี${NOTE_COLOR_NAMES[c]}"><span></span></label>`).join('')}
      </div>
      <button type="submit" class="btn btn-primary btn-sm">สร้างโน้ต</button>
    </form>`;
}

// root = <section class="notes"> จาก buildNotesHtml · เรียกหลังวาดหน้าแรกเสร็จ
async function initNotesBoard(root) {
  const boardEl = root.querySelector('#notes-board'), filterEl = root.querySelector('#notes-filter'), titleEl = root.querySelector('#notes-day');
  if (!boardEl || !filterEl) return;
  const daysEl = document.getElementById('ttw-days');
  const week = noteWeekStart(new Date());
  let day = new Date().getDay(), filter = 'all', notes = [];
  let draftTitle = ''; // กันข้อความที่พิมพ์ค้างหายตอนวาดใหม่

  const dayNotes = () => notes.filter(n => n.date === noteDayKey(week, day));
  const find = id => notes.find(n => n.id === id);

  const draw = () => {
    if (!root.isConnected) return;
    const today = new Date().getDay() === day;
    titleEl.textContent = today ? 'วันนี้' : 'วัน' + NOTE_WEEKDAY[day];
    filterEl.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === filter)));
    const list = dayNotes();
    const shown = list.filter(n => filter === 'all' || (filter === 'done' ? n.items.length && n.items.every(x => x.d) : !n.items.length || n.items.some(x => !x.d)));
    boardEl.innerHTML = (shown.length ? shown.map(noteCardHtml).join('') : `<p class="pi-empty">${list.length ? 'ไม่มีโน้ตในตัวกรองนี้' : 'ยังไม่มีโน้ตในวันที่เลือก'}</p>`) + noteFormHtml();
    const t = boardEl.querySelector('[data-new] [name="title"]');
    if (t && draftTitle) t.value = draftTitle;
  };

  const persist = async n => { if (!(await noteSave(n))) { try { notes = await noteLoadWeek(week); } catch (e) { /* คงค่าในหน้าไว้ */ } draw(); } };

  filterEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-f]'); if (!b) return;
    filter = b.dataset.f; draw();
  });
  if (daysEl) daysEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-day]'); if (!b) return;
    day = Number(b.dataset.day); draw();
  });

  boardEl.addEventListener('input', ev => {
    if (ev.target.matches('[data-new] [name="title"]')) draftTitle = ev.target.value;
  });
  boardEl.addEventListener('click', ev => {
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
      if (dayNotes().length >= NOTE_MAX_PER_DAY) { showToast(`วันเดียวมีโน้ตได้ไม่เกิน ${NOTE_MAX_PER_DAY} ใบ`); return; }
      const n = { id: noteCol().doc().id, title, color: NOTE_COLORS.includes(f.elements.color.value) ? f.elements.color.value : 'y', date: noteDayKey(week, day), items: [], createdAt: null };
      notes.push(n); draftTitle = ''; draw(); persist(n);
    }
  });

  initNavPill(filterEl, '[data-f]', 'seg-pill', { activeSel: '[aria-pressed="true"]', watch: true });
  showLoading('cat-sm', boardEl);
  try {
    notes = await noteLoadWeek(week);
  } catch (err) {
    console.error(err);
    clearLoading(boardEl);
    if (root.isConnected) boardEl.innerHTML = '<p class="pi-empty">โหลดโน้ตไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง</p>';
    return;
  }
  clearLoading(boardEl);
  draw();
}
