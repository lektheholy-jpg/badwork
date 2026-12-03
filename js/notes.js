// ==========================================================================
// โน้ตและงาน (โพสต์อิต) — กล่องล่างสุดของหน้าแรก (js/dashboard.js buildNotesHtml วางโครง · initNotesBoard เติมข้อมูล)
// สร้างโน้ตใหม่: ปุ่ม "สร้างโน้ต" (ใส่ให้ใน .notes-tools) → เด้ง modal (openModal ใน utils.js) กรอกหัวข้อ/วันที่/สี
// เก็บที่ users/{uid}/notes/{id}
//   { title, link (URL https/http ของหัวข้อ · ไม่มี = ไม่เก็บฟิลด์นี้), color: 'y'|'p'|'m'|'b', date (YYYY-MM-DD วันที่ของโน้ต · '' = ไม่กำหนดวัน), items: [{ t: ข้อความ, d: 0|1 ทำแล้ว }], createdAt, updatedAt }
// แสดงเป็นรายการเดียว (ไม่แยกตามวัน/ทั่วไป): โน้ตที่มีวันที่ขึ้นก่อน เรียงจากใกล้วันนี้ที่สุด (เลยกำหนดแล้วก็นับว่าใกล้) · ที่เหลือ (ไม่กำหนดวัน) ตามลำดับที่สร้าง — noteSort
// โหลดครั้งเดียว: โน้ตที่มีวันที่ตั้งแต่ย้อนหลัง 60 วันไปจนถึงล่วงหน้าทั้งหมด + ไม่กำหนดวัน แล้วกรอง/เรียงในเครื่อง
// ฟิลด์ต้องตรงกับ validNote ใน firestore.rules · ไฟล์นี้ต้องใช้งานเดี่ยวได้ (privacy.js อ่าน/ลบทั้ง collection โดยไม่ผ่านไฟล์นี้)
// ==========================================================================

const NOTE_COLORS = ['y', 'p', 'm', 'b'];
const NOTE_COLOR_NAMES = { y: 'เหลือง', p: 'ชมพู', m: 'เขียว', b: 'ฟ้า' };
const NOTE_FILTERS = { all: 'ทั้งหมด', todo: 'ยังไม่ทำ', done: 'ทำแล้ว' };
const NOTE_MAX_TITLE = 100;
const NOTE_MAX_ITEM = 200;
const NOTE_MAX_ITEMS = 40;
const NOTE_MAX_LINK = 500;
const NOTE_MAX_PER_DAY = 30;
const NOTE_BACK_DAYS = 60; // โน้ตที่เลยกำหนดมาแล้วไม่เกินกี่วันที่ยังโหลดมาแสดง
const NOTE_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

// ---------- ข้อมูลทั่วไป ----------
function noteText(v, max) {
  return String(v == null ? '' : v).replace(/\u0E4D\u0E32/g, '\u0E33').replace(/\s+/g, ' ').trim().slice(0, max);
}
function noteDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// ลิงก์ของหัวข้อ: รับเฉพาะ http/https (ใช้ attSafeUrl ใน utils.js · เติม https:// ให้ถ้าพิมพ์ไม่ครบ) · ผิดรูปแบบ/ยาวเกิน = '' · คืน null เมื่อพิมพ์มาแต่ใช้ไม่ได้ (ให้ผู้เรียกแจ้งเตือน)
function noteLink(v) {
  const raw = String(v == null ? '' : v).trim();
  if (!raw) return '';
  const u = typeof attSafeUrl === 'function' ? attSafeUrl(raw) : (/^https?:\/\/\S+$/i.test(raw) ? raw : '');
  return u && u.length <= NOTE_MAX_LINK ? u : null;
}
// ผลต่างจำนวนวันของสองวันที่ (YYYY-MM-DD): บวก = a อยู่หลัง b · ลบ = a ผ่านมาแล้ว
function noteDayDiff(a, b) {
  const p = k => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
  return Math.round((p(a) - p(b)) / 86400000);
}

function noteDateTh(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '');
  return m ? `${+m[3]} ${NOTE_MONTHS[+m[2] - 1]}` : '';
}

// ข้อความบอกกำหนด: วันนี้ · พรุ่งนี้ · เมื่อวาน · อีก N วัน · เลยมา N วัน
function noteDueText(date, todayKey) {
  if (!date) return '';
  const d = noteDayDiff(date, todayKey);
  if (d === 0) return 'วันนี้';
  if (d === 1) return 'พรุ่งนี้';
  if (d === -1) return 'เมื่อวาน';
  return d > 0 ? `อีก ${d} วัน · ${noteDateTh(date)}` : `เลยมา ${-d} วัน · ${noteDateTh(date)}`;
}

// เวลาสร้างเป็นมิลลิวินาที (Timestamp ของ Firestore / Date / ตัวเลข) · โน้ตที่เพิ่งสร้างในหน้านี้ยังไม่มีค่า = ใหม่สุด
function noteCreatedMs(n) {
  const c = n && n.createdAt;
  if (c && typeof c.toMillis === 'function') return c.toMillis();
  if (c instanceof Date) return c.getTime();
  if (typeof c === 'number') return c;
  if (c && typeof c.seconds === 'number') return c.seconds * 1000;
  return Infinity;
}
const noteCmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);

// ลำดับแสดง: มีวันที่ก่อน (ใกล้วันนี้ที่สุดก่อน · ห่างเท่ากันให้ที่ยังไม่ถึงก่อน) แล้วตามด้วยไม่กำหนดวัน · ภายในกลุ่มเดียวกันตามลำดับที่สร้าง
function noteSort(list, todayKey) {
  const created = (a, b) => noteCmp(noteCreatedMs(a), noteCreatedMs(b)) || noteCmp(a.id, b.id);
  const dated = list.filter(n => n.date).sort((a, b) => {
    const da = noteDayDiff(a.date, todayKey), db = noteDayDiff(b.date, todayKey);
    return noteCmp(Math.abs(da), Math.abs(db)) || noteCmp(db, da) || created(a, b);
  });
  return dated.concat(list.filter(n => !n.date).sort(created));
}
const noteIsOpen = n => !n.items.length || n.items.some(x => !x.d); // ยังไม่ทำ = ไม่มีรายการ หรือมีรายการที่ยังไม่ติ๊ก

function noteCol() {
  return db.collection('users').doc(AppState.user.uid).collection('notes');
}

// เอกสารดิบจาก Firestore → โน้ตที่ผ่านการตรวจแล้ว (คืน null ถ้าไม่มีหัวข้อ/วันที่)
function noteClean(raw, id) {
  if (!raw || typeof raw !== 'object') return null;
  const title = noteText(raw.title, NOTE_MAX_TITLE);
  const undated = raw.date === '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.date || '') ? raw.date : '';
  if (!title || (!date && !undated)) return null; // date '' = ไม่กำหนดวัน · ค่าอื่นที่อ่านไม่ได้ = ทิ้ง
  const items = (Array.isArray(raw.items) ? raw.items : []).map(x => ({ t: noteText(x && x.t, NOTE_MAX_ITEM), d: x && x.d ? 1 : 0 }))
    .filter(x => x.t).slice(0, NOTE_MAX_ITEMS);
  return { id, title, link: noteLink(raw.link) || '', date, color: NOTE_COLORS.includes(raw.color) ? raw.color : 'y', items, createdAt: raw.createdAt || null };
}

// โหลดครั้งเดียว: ทุกโน้ตที่มีวันที่ตั้งแต่ NOTE_BACK_DAYS วันก่อนไปข้างหน้า + ที่ไม่กำหนดวัน (ใช้ range/== บนฟิลด์ date อย่างเดียว ไม่ต้องมี composite index)
async function noteLoadAll(todayKey) {
  const back = new Date(); back.setDate(back.getDate() - NOTE_BACK_DAYS);
  const [dated, undated] = await Promise.all([
    noteCol().where('date', '>=', noteDateKey(back)).get(),
    noteCol().where('date', '==', '').get(),
  ]);
  const seen = new Map();
  [dated, undated].forEach(snap => snap.docs.forEach(d => { const n = noteClean(d.data(), d.id); if (n) seen.set(n.id, n); }));
  return noteSort([...seen.values()], todayKey);
}

async function noteSave(n) {
  islandSave('saving');
  try {
    await noteCol().doc(n.id).set({
      title: n.title, color: n.color, date: n.date, items: n.items,
      ...(n.link ? { link: n.link } : {}), // ไม่มีลิงก์ = ไม่เขียนฟิลด์ (โน้ตทั่วไปยังบันทึกได้แม้ยังไม่ได้อัปเดต firestore.rules)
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

function noteIconLink() {
  return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/></svg>';
}

function noteCardHtml(n, todayKey) {
  const done = n.items.filter(x => x.d).length;
  const late = n.date && n.date < todayKey && noteIsOpen(n); // เลยกำหนดและยังไม่เสร็จ
  const due = n.date ? `<p class="pi-due${late ? ' is-late' : ''}">${escapeHtml(noteDueText(n.date, todayKey))}</p>` : '';
  return `
    <article class="pi-note pi-c-${n.color}" data-note="${escapeHtml(n.id)}">
      <div class="pi-note-head">
        <h3>${n.link ? `<a class="pi-link" href="${escapeHtml(n.link)}" target="_blank" rel="noopener noreferrer" title="เปิดลิงก์ในแท็บใหม่">${escapeHtml(n.title)}</a>` : escapeHtml(n.title)}</h3>
        <span class="pi-head-btns">
          <button type="button" class="pi-x${n.link ? ' is-on' : ''}" data-edit-link aria-label="${n.link ? 'แก้ลิงก์' : 'แนบลิงก์'}โน้ต ${escapeHtml(n.title)}" title="${n.link ? 'แก้/ล้างลิงก์' : 'แนบลิงก์'}">${noteIconLink()}</button>
          <button type="button" class="pi-x" data-del-note aria-label="ลบโน้ต ${escapeHtml(n.title)}" title="ลบโน้ต">${noteIconX()}</button>
        </span>
      </div>
      ${due}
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
        <input type="date" class="pi-mv" data-mv value="${escapeHtml(n.date)}" aria-label="ย้ายโน้ต ${escapeHtml(n.title)} ไปวันที่" title="เปลี่ยนวัน · ล้างวันที่ = ไม่กำหนดวัน">
      </div>
    </article>`;
}

// เนื้อหา modal สร้างโน้ตใหม่ (ฟอร์มเดียว: หัวข้อ · วันที่ไม่บังคับ · สี)
function noteModalHtml() {
  return `
    <h2>สร้างโน้ตใหม่</h2>
    <div class="modal-sub">จดงานที่ต้องทำ จะใส่วันที่หรือไม่ก็ได้</div>
    <form id="note-new-form" novalidate>
      <div class="field"><label for="note-new-title">หัวข้อ</label>
        <input type="text" id="note-new-title" name="title" maxlength="${NOTE_MAX_TITLE}" placeholder="เช่น เตรียมสอบกลางภาค" autocomplete="off"></div>
      <div class="field"><label for="note-new-link">ลิงก์ของหัวข้อ (ไม่ใส่ก็ได้)</label>
        <input type="text" id="note-new-link" name="link" maxlength="${NOTE_MAX_LINK}" inputmode="url" placeholder="วาง URL เช่น https://forms.gle/..." autocomplete="off"></div>
      <div class="field"><label for="note-new-date">วันที่ (ไม่ใส่ก็ได้)</label>
        <input type="date" id="note-new-date" name="date"></div>
      <div class="pi-pick">
        <span class="pi-pick-lbl" id="note-new-color-lbl">สี</span>
        <div class="pi-sw" role="radiogroup" aria-labelledby="note-new-color-lbl">${NOTE_COLORS.map((c, i) => `
          <label class="pi-c-${c}" title="${NOTE_COLOR_NAMES[c]}"><input type="radio" name="color" value="${c}"${i ? '' : ' checked'} aria-label="สี${NOTE_COLOR_NAMES[c]}"><span></span></label>`).join('')}
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-note-cancel>ยกเลิก</button>
        <button type="submit" class="btn btn-primary">สร้างโน้ต</button>
      </div>
    </form>`;
}

// modal แนบ/แก้ลิงก์ของโน้ตที่มีอยู่ (เว้นว่าง = ล้างลิงก์)
function noteLinkModalHtml(n) {
  return `
    <h2>${n.link ? 'แก้ลิงก์' : 'แนบลิงก์'}</h2>
    <div class="modal-sub">หัวข้อ "${escapeHtml(n.title)}" จะกดเปิดลิงก์ได้</div>
    <form id="note-link-form" novalidate>
      <div class="field"><label for="note-link-input">ลิงก์ (เว้นว่าง = ล้างลิงก์)</label>
        <input type="text" id="note-link-input" name="link" maxlength="${NOTE_MAX_LINK}" inputmode="url" placeholder="https://..." autocomplete="off" value="${escapeHtml(n.link)}"></div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-note-cancel>ยกเลิก</button>
        <button type="submit" class="btn btn-primary">บันทึก</button>
      </div>
    </form>`;
}

// root = <section class="notes"> จาก buildNotesHtml · เรียกหลังวาดหน้าแรกเสร็จ
async function initNotesBoard(root) {
  const boardEl = root.querySelector('#notes-board'), filterEl = root.querySelector('#notes-filter');
  if (!boardEl || !filterEl) return;
  const todayKey = noteDateKey(new Date());
  let filter = 'all', notes = [];

  const find = id => notes.find(n => n.id === id);

  const draw = () => {
    if (!root.isConnected) return;
    filterEl.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === filter)));
    const list = noteSort(notes, todayKey);
    const shown = list.filter(n => filter === 'all' || (filter === 'done' ? n.items.length && n.items.every(x => x.d) : noteIsOpen(n)));
    boardEl.innerHTML = shown.map(n => noteCardHtml(n, todayKey)).join('')
      + (!shown.length ? `<p class="pi-empty">${list.length ? 'ไม่มีโน้ตในตัวกรองนี้' : 'ยังไม่มีโน้ต — กด "สร้างโน้ต" เพื่อจดงานที่ต้องทำ จะใส่วันที่หรือไม่ก็ได้'}</p>` : '');
  };

  const persist = async n => { if (!(await noteSave(n))) { try { notes = await noteLoadAll(todayKey); } catch (e) { /* คงค่าในหน้าไว้ */ } draw(); } };

  filterEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-f]'); if (!b) return;
    filter = b.dataset.f; draw();
  });

  boardEl.addEventListener('change', ev => {
    const mv = ev.target.closest('[data-mv]'); if (!mv) return;
    const n = find(mv.closest('[data-note]').dataset.note); if (!n) return;
    n.date = /^\d{4}-\d{2}-\d{2}$/.test(mv.value) ? mv.value : ''; // ล้างวันที่ = ไม่กำหนดวัน
    showToast(n.date ? `เปลี่ยนโน้ตเป็นวันที่ ${noteDateTh(n.date)} แล้ว` : 'ล้างวันที่แล้ว โน้ตนี้ไม่กำหนดวัน');
    draw(); persist(n);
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
    if (ev.target.closest('[data-edit-link]')) { openEditLink(n); return; }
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
    }
  });

  // สร้างโน้ตจากค่าใน modal · คืน true เมื่อสร้างแล้ว (ปิด modal ได้) · false = ยังกรอกไม่ครบ/เกินจำนวน (modal เปิดค้างไว้)
  const createNote = f => {
    const title = noteText(f.elements.title.value, NOTE_MAX_TITLE);
    if (!title) { showToast('ใส่หัวข้อโน้ตก่อน'); f.elements.title.focus(); return false; }
    const link = noteLink(f.elements.link.value);
    if (link === null) { showToast('ลิงก์ไม่ถูกต้อง ต้องขึ้นต้นด้วย http หรือ https'); f.elements.link.focus(); return false; }
    const date = /^\d{4}-\d{2}-\d{2}$/.test(f.elements.date.value) ? f.elements.date.value : ''; // ไม่ใส่วันที่ = ไม่กำหนดวัน
    if (notes.filter(x => x.date === date).length >= NOTE_MAX_PER_DAY) { showToast(date ? `วันเดียวมีโน้ตได้ไม่เกิน ${NOTE_MAX_PER_DAY} ใบ` : `โน้ตที่ไม่กำหนดวันมีได้ไม่เกิน ${NOTE_MAX_PER_DAY} ใบ`); return false; }
    const n = { id: noteCol().doc().id, title, link, color: NOTE_COLORS.includes(f.elements.color.value) ? f.elements.color.value : 'y', date, items: [], createdAt: null };
    notes.push(n);
    draw(); persist(n);
    return true;
  };
  const openEditLink = n => {
    openModal(noteLinkModalHtml(n));
    const form = document.getElementById('note-link-form'); if (!form) return;
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const link = noteLink(form.elements.link.value);
      if (link === null) { showToast('ลิงก์ไม่ถูกต้อง ต้องขึ้นต้นด้วย http หรือ https'); form.elements.link.focus(); return; }
      n.link = link; closeModal(); draw(); persist(n);
      showToast(link ? 'บันทึกลิงก์แล้ว' : 'ล้างลิงก์แล้ว');
    });
    form.querySelector('[data-note-cancel]').addEventListener('click', closeModal);
    form.elements.link.focus();
  };
  const openNewNote = () => {
    openModal(noteModalHtml());
    const form = document.getElementById('note-new-form'); if (!form) return;
    form.addEventListener('submit', ev => { ev.preventDefault(); if (createNote(form)) closeModal(); });
    form.querySelector('[data-note-cancel]').addEventListener('click', closeModal);
    form.elements.title.focus();
  };

  // ปุ่มสร้างโน้ต: อยู่ข้างตัวกรอง (ไม่ต้องแก้ dashboard.js/bundle — ใส่ให้ตอนเริ่มบอร์ด)
  let newBtn = root.querySelector('[data-new-note]');
  if (!newBtn) {
    newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'btn btn-primary btn-sm pi-add-btn';
    newBtn.setAttribute('data-new-note', '');
    newBtn.innerHTML = `${icon('plus')}<span>สร้างโน้ต</span>`;
    (root.querySelector('.notes-tools') || filterEl.parentNode).appendChild(newBtn);
  }
  newBtn.addEventListener('click', openNewNote);
  newBtn.disabled = true; // เปิดใช้เมื่อโหลดโน้ตเสร็จ (กันสร้างก่อนโหลดแล้วโดนทับ)

  initNavPill(filterEl, '[data-f]', 'seg-pill', { activeSel: '[aria-pressed="true"]', watch: true });
  showLoading('mascot-sm', boardEl);
  try {
    notes = await noteLoadAll(todayKey);
  } catch (err) {
    console.error(err);
    clearLoading(boardEl);
    if (root.isConnected) boardEl.innerHTML = '<p class="pi-empty">โหลดโน้ตไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง</p>';
    return;
  }
  clearLoading(boardEl);
  newBtn.disabled = false;
  draw();
}
