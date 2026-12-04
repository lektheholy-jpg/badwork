// ==========================================================================
// DocShell — ส่วนกลางของหน้า "ระบบเอกสาร" (ใช้ร่วมกันทุกระบบ: PA · ต่อไปคือ ID-Plan)
//   • โครงหน้า: หัวเรื่อง + แท็บ (จาก config.tabs ของระบบ) + พื้นที่เนื้อหา #doc-tab-body
//   • สลับแท็บ / ตัวโหลด / ตรวจเรนเดอร์ล้าสมัย (docStale) / จางเข้า (docSwapIn)
//   • บล็อกรายการในฟอร์ม (docLBlockHtml · docLBind · docLRows) + รายการในหน้ารายการ (docListHtml)
//   • ตัวช่วยร่วม: ปีงบประมาณ · วันที่ไทย · ตัวเลข/ชั่วโมง · ไอคอน · ป้ายสถานะ · ฟอนต์พิมพ์
//
// สิ่งที่ระบบหนึ่งต้องทำเพื่อใช้โครงนี้ (ดู js/pa.js ท้ายไฟล์เป็นตัวอย่าง)
//   1) ลงทะเบียน config ที่ js/doc-system.js:  registerDocSystem(CONFIG)   (id · title · collections · tabs …)
//   2) ลงทะเบียนตัวเรนเดอร์ของแท็บ:
//        registerDocUi('id', { tabs: { รหัสแท็บ: sys => render…(), default: sys => render…() }, beforeLeave(sys) {…} })
//      tabs.default ใช้กับแท็บที่ไม่ได้ระบุ · beforeLeave (ไม่บังคับ) เรียกก่อนสลับแท็บ เพื่อเก็บค่าฟอร์มที่พิมพ์ค้าง
//   3) จุดเข้าของหน้า: renderDocPage('id')   (app.js เรียกตาม route)
//
// โหลดหลัง js/doc-system.js และก่อนไฟล์ของแต่ละระบบเสมอ (LAZY_BUNDLES ใน js/utils.js)
// ==========================================================================

const DOC_UI = {};
function registerDocUi(id, ui) {
  if (!ui || !ui.tabs || typeof ui.tabs.default !== 'function') throw new Error(`UI ของระบบเอกสาร "${id}" ไม่ครบ (ต้องมี tabs.default)`);
  if (DOC_UI[id]) throw new Error(`UI ของระบบเอกสาร "${id}" ลงทะเบียนซ้ำ`);
  DOC_UI[id] = ui;
  return ui;
}
function docUi(id) {
  const ui = DOC_UI[id];
  if (!ui) throw new Error(`ระบบเอกสาร "${id}" ยังไม่ได้ลงทะเบียน UI (registerDocUi)`);
  return ui;
}

// ------------------------------------------------------------------
// ปีงบประมาณเริ่ม 1 ต.ค. (ต.ค.–ธ.ค. นับเป็นปีงบประมาณถัดไป)
function docFiscalYear(d = new Date()) { return d.getFullYear() + 543 + (d.getMonth() >= 9 ? 1 : 0); }

const DOC_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
function docThaiDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  return m ? `${+m[3]} ${DOC_MONTHS[+m[2] - 1] || ''} ${+m[1] + 543}` : '';
}

// ------------------------------------------------------------------
// วันที่ลงนามของทุกระบบเอกสาร: เก็บเป็น ISO (yyyy-mm-dd) แบบ PA · ช่องกรอกเป็น <input type="date">
// เอกสารเก่าที่เก็บเป็นข้อความ (เช่น "8 มิ.ย. 2569") → แปลงเป็นวันที่ให้ตอนเปิดแก้ไข · แปลงไม่ได้ → เก็บข้อความเดิมไว้ ไม่ทำหาย
// ------------------------------------------------------------------
const DOC_MONTH_ABBR = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
function docSignToIso(v) {
  v = String(v || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const s = v.replace(/[๐-๙]/g, c => String(c.charCodeAt(0) - 0x0E50));
  let d, mo, y, m = /^(\d{1,2})\s*[\/.-]\s*(\d{1,2})\s*[\/.-]\s*(\d{4})$/.exec(s);
  if (m) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  else {
    m = /^(?:วันที่\s*)?(\d{1,2})\s+(\S+?)\s+(?:พ\.ศ\.\s*)?(\d{4})$/.exec(s);
    if (!m) return '';
    d = +m[1]; y = +m[3];
    mo = DOC_MONTHS.indexOf(m[2]) + 1 || DOC_MONTH_ABBR.indexOf(m[2].endsWith('.') ? m[2] : m[2] + '.') + 1;
    if (!mo) return '';
  }
  if (y > 2400) y -= 543;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (y < 1900 || y > 2200 || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return '';
  return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
// แสดง/พิมพ์: ISO → "8 มิถุนายน 2569" · ข้อความเดิม (ยังไม่เคยบันทึกใหม่) แสดงตามที่พิมพ์ไว้ ไม่เปลี่ยนรูปแบบเอง
const docSignText = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? docThaiDate(v) : String(v || ''));
// กริดข้อมูลส่วนบุคคลแบบการ์ดเล็ก (dl.pa-pf) — ใช้ร่วม PA · ID-Plan · SAR · CAR ห้ามเขียน dl/dt/dd เอง
// items = [[ป้าย, ค่า], …] (ค่าว่าง = "—") · auto = จัดคอลัมน์ตามความกว้าง (ใช้เมื่อรายการเยอะ)
function docProfileGridHtml(items, o = {}) {
  return `<dl class="pa-pf${o.auto ? ' pa-pf-auto' : ''}">${items.map(([l, v]) => `<div class="pa-pf-item"><dt>${escapeHtml(l)}</dt><dd>${v ? escapeHtml(String(v)) : '—'}</dd></div>`).join('')}</dl>`;
}
// แถบหมายเหตุใต้กริด + ปุ่มไปหน้าข้อมูลส่วนตัว (ผูกคลิกเองด้วย btnId)
function docProfileNoteHtml(text, btnId, btnLabel = 'ไปแก้ในข้อมูลส่วนตัว') {
  return `<div class="pa-pf-note"><span>${escapeHtml(text)}</span><button type="button" class="btn btn-ghost btn-sm" id="${btnId}">${escapeHtml(btnLabel)}</button></div>`;
}
function docSignInputHtml(id, value) {
  const raw = String(value || '').trim(), iso = docSignToIso(raw), legacy = raw && !iso ? raw : '';
  return `<input id="${id}" type="date" value="${escapeHtml(iso)}"${legacy ? ` data-legacy="${escapeHtml(legacy)}"` : ''}>${legacy ? `<span class="field-hint">ค่าเดิม “${escapeHtml(legacy)}” แปลงเป็นวันที่ไม่ได้ — เลือกวันที่ใหม่เพื่อแทนที่ (ถ้าไม่เลือก จะเก็บข้อความเดิมไว้)</span>` : ''}`;
}
function docSignRead(id) {
  const el = document.getElementById(id);
  return el ? (el.value || el.dataset.legacy || '').trim() : '';
}
function docNum(v) {
  const n = parseFloat(String(v ?? '').replace(/[๐-๙]/g, c => String(c.charCodeAt(0) - 0x0E50)).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
}
const docFmtH = n => String(Math.round((Number(n) || 0) * 100) / 100);
const docSum = rows => (rows || []).reduce((s, r) => s + (Number(r.hours) || 0), 0);
const docNl = s => escapeHtml(s || '').replace(/\n/g, '<br>');

// ------------------------------------------------------------------
// ไอคอน SVG
// ------------------------------------------------------------------
const DOC_ICO_ADD   = `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>`;
const DOC_ICO_EDIT  = `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16.2 3.6a2.4 2.4 0 0 1 3.4 0l.8.8a2.4 2.4 0 0 1 0 3.4L9.5 18.7a2 2 0 0 1-.9.5l-4.3 1.1a.8.8 0 0 1-1-1l1.1-4.3c.1-.3.3-.6.5-.9Z"/></svg>`;
const DOC_ICO_DEL   = `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;
const DOC_ICO_PRINT = `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><path d="M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/></svg>`;
const DOC_ICO_COPY  = `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>`;

// ------------------------------------------------------------------
// ป้ายสถานะ
// ------------------------------------------------------------------
function docStatusBadge(status) {
  if (status === 'submitted') return `<span class="badge badge-success">ส่งแล้ว</span>`;
  return `<span class="badge badge-neutral">ร่าง</span>`;
}

// ------------------------------------------------------------------
// รายการเอกสารในหน้ารายการ (ส่วนกลาง — PA · รายงานผล · ID-Plan ใช้ร่วมกัน · สไตล์อยู่ที่ .doc-row* ใน css/style.css)
//   docListHtml({ list, icon, hue, title(d), sub(d), actions, newLabel, count })  → แถบเครื่องมือ + แถวรายการ
//   docEmptyHtml({ icon, title, sub, newLabel })                                 → สถานะว่าง (มีปุ่มสร้าง)
//   docBindList(root, { open, print, dup, del })                                 → ผูกการคลิก (ไม่ส่งตัวไหน = ไม่แสดง/ไม่ผูกปุ่มนั้น)
//   ปุ่มลบกดสองครั้งยืนยันที่แถว (3 วินาที) · ปุ่มสร้างใหม่ใช้คลาส .doc-new-btn
// ------------------------------------------------------------------
const DOC_ROW_ACTIONS = {
  print: { label: 'พิมพ์', title: 'ดูตัวอย่าง / พิมพ์', icon: DOC_ICO_PRINT },
  dup:   { label: 'คัดลอก', title: 'คัดลอกเป็นฉบับใหม่เพื่อนำไปปรับแก้', icon: DOC_ICO_COPY },
  edit:  { label: 'แก้ไข', title: 'แก้ไข', icon: DOC_ICO_EDIT },
  del:   { label: '', title: 'ลบ', icon: DOC_ICO_DEL, danger: true },
};
function docRowHtml(d, o) {
  const id = escapeHtml(d.id);
  const btns = o.actions.map(k => {
    const a = DOC_ROW_ACTIONS[k];
    return `<button type="button" class="btn ${a.danger ? 'btn-danger-ghost' : 'btn-ghost'} btn-sm doc-row-btn" data-act="${k}" data-id="${id}" title="${a.title}" aria-label="${a.title}">${a.icon}${a.label ? ' ' + a.label : ''}</button>`;
  }).join('');
  return `
    <div class="doc-row card" data-id="${id}">
      <span class="doc-row-icon"><span class="nav-icon" style="--w:var(--hue-${o.hue || 'blue'})">${o.icon}</span></span>
      <div class="doc-row-info">
        <div class="doc-row-title">${escapeHtml(o.title(d))}</div>
        <div class="doc-row-sub">${escapeHtml(o.sub ? o.sub(d) : '')}</div>
      </div>
      <div class="doc-row-meta">${docStatusBadge(d.status)}</div>
      <div class="doc-row-actions">${btns}</div>
    </div>`;
}
function docListHtml(o) {
  const n = o.list.length;
  return `
    <div class="doc-toolbar">
      <span class="u-note">${n ? `${n} รายการ` : ''}</span>
      ${n ? `<button type="button" class="btn btn-primary btn-sm doc-new-btn">${DOC_ICO_ADD} สร้างใหม่</button>` : ''}
    </div>
    ${n ? '' : docEmptyHtml(o)}
    <div class="doc-rows">${o.list.map(d => docRowHtml(d, o)).join('')}</div>`;
}
function docEmptyHtml(o) {
  return `
    <div class="card">
      <div class="empty-state">
        <div class="icon">${o.icon}</div>
        <div class="empty-title">${escapeHtml(o.emptyTitle)}</div>
        <div class="empty-sub">${escapeHtml(o.emptySub)}</div>
        <button type="button" class="btn btn-primary doc-new-btn">${DOC_ICO_ADD} ${escapeHtml(o.newLabel)}</button>
      </div>
    </div>`;
}
function docBindList(root, h) {
  root.querySelectorAll('.doc-new-btn').forEach(b => b.addEventListener('click', () => h.create()));
  root.querySelectorAll('.doc-row').forEach(r => r.addEventListener('click', () => h.open(r.dataset.id)));
  root.querySelectorAll('.doc-row-btn').forEach(b => b.addEventListener('click', async e => {
    e.stopPropagation();
    const id = b.dataset.id, act = b.dataset.act;
    if (act !== 'del') { if (h[act]) h[act](id); return; }
    const row = b.closest('.doc-row');
    if (!row.dataset.confirmDel) {
      row.dataset.confirmDel = '1';
      b.textContent = 'ยืนยันลบ?';
      b.classList.add('btn-danger');
      b.classList.remove('btn-danger-ghost');
      setTimeout(() => { delete row.dataset.confirmDel; b.innerHTML = DOC_ICO_DEL; b.classList.remove('btn-danger'); b.classList.add('btn-danger-ghost'); }, 3000);
      return;
    }
    b.disabled = true;
    try { await h.del(id); }
    catch (err) { b.disabled = false; alert('ลบไม่สำเร็จ: ' + err.message); }
  }));

  // มาจากปุ่ม "ไปต่อ" ของ widget ความคืบหน้าเอกสารบนหน้าแรก (js/dashboard-widgets.js): เปิดเอกสารที่ค้างอยู่ให้เลย
  //   ใช้ครั้งเดียว · ต้องตรงทั้งระบบและแท็บ · หมดอายุใน 20 วินาที (กันค้างข้ามหน้าถ้าโหลดรายการไม่สำเร็จ) · ไม่พบเอกสารแล้ว (ถูกลบ) = อยู่หน้ารายการเฉย ๆ
  const want = typeof AppState !== 'undefined' ? AppState.docOpenOnce : null;
  if (want && want.id) {
    const sys = docSystem();
    if (want.sys === sys.id && want.tab === sys.state.tab) {
      AppState.docOpenOnce = null;
      if (Date.now() - want.at < DOC_OPEN_ONCE_MS && [...root.querySelectorAll('.doc-row')].some(r => r.dataset.id === want.id)) h.open(want.id);
    }
  }
}
const DOC_OPEN_ONCE_MS = 20000;

// ------------------------------------------------------------------
// บล็อกรายการในฟอร์ม (หัวข้อ + หัวคอลัมน์ + แถว + ปุ่มเพิ่มแถว + ยอดรวม) — PA · ID-Plan ใช้ร่วมกัน · สไตล์อยู่ที่ .doc-lblock / .doc-lrow ใน css/style.css
//   docLBlockHtml({ key, title, rows, ph, hours = true, addLabel = 'เพิ่มแถว', head })  → หัวข้อ + หัวคอลัมน์ + แถว + ปุ่มเพิ่ม
//        hours:false = แถวมีแต่ชื่อ (ไม่มีช่องชั่วโมง/หัวคอลัมน์) · head = [ชื่อคอลัมน์1, ชื่อคอลัมน์2] (ค่าเริ่มต้น รายการ / ชม./สัปดาห์)
//   docLRowHtml(row, { ph, hours })                                                    → แถวเดียว (ใช้ตอนกดเพิ่มแถว)
//   docLTotalHtml({ label, id, value })                                                → กล่องยอดรวมชั่วโมง
//   docLBind(form, { totalKeys, totalEl })                                             → ผูกเพิ่ม/ลบแถว + คำนวณยอดรวมสด (ไม่ส่ง totalKeys = ไม่มียอดรวม)
//   docLRows(key, hours = true)                                                        → อ่านค่ากลับ: hours → [{name, hours}] · ไม่ใช่ → [ชื่อ…] · ไม่มีบล็อกนี้ในหน้า = null
//   ตัวอ่านค่า (docLRows) กับตัวสร้างแถวอยู่ที่นี่ที่เดียว — ทุกฟอร์มจึงอ่านจากโครงเดียวกัน (.doc-lrows[data-list] > .doc-lrow > .doc-l-name / .doc-l-hours)
// ------------------------------------------------------------------
function docLRowHtml(r = {}, o = {}) {
  const hours = o.hours !== false;
  const nm = typeof r === 'string' ? r : (r.name || '');
  return `<div class="doc-lrow">
    <input class="doc-l-name" type="text" maxlength="150" placeholder="${escapeHtml(o.ph || '')}" value="${escapeHtml(nm)}" aria-label="ชื่อรายการ">
    ${hours ? `<input class="doc-l-hours" type="text" inputmode="decimal" maxlength="5" placeholder="ชม." value="${r.hours ? escapeHtml(docFmtH(r.hours)) : ''}" aria-label="ชั่วโมงต่อสัปดาห์">` : ''}
    <button type="button" class="btn btn-danger-ghost btn-sm doc-l-del" title="ลบแถว" aria-label="ลบแถว">${DOC_ICO_DEL}</button>
  </div>`;
}
function docLBlockHtml(o) {
  const hours = o.hours !== false;
  const head = o.head || ['รายการ', 'ชม./สัปดาห์'];
  const rows = o.rows || [];
  return `<div class="doc-lblock${hours ? '' : ' no-hours'}">
    <div class="doc-subsec-hd">${o.title}</div>
    ${hours ? `<div class="doc-lhead" aria-hidden="true"><span>${head[0]}</span><span>${head[1]}</span></div>` : ''}
    <div class="doc-lrows" data-list="${o.key}">${rows.map(r => docLRowHtml(r, o)).join('')}</div>
    <button type="button" class="btn btn-ghost btn-sm doc-l-add" data-list="${o.key}" data-ph="${escapeHtml(o.ph || '')}"${hours ? '' : ' data-hours="0"'}>${DOC_ICO_ADD} ${escapeHtml(o.addLabel || 'เพิ่มแถว')}</button>
  </div>`;
}
function docLTotalHtml(o) {
  return `<div class="doc-total">${o.label} <b id="${o.id}">${docFmtH(o.value)}</b> ชั่วโมง/สัปดาห์</div>`;
}
function docLRows(key, hours = true) {
  const box = document.querySelector(`.doc-lrows[data-list="${key}"]`);
  if (!box) return null;
  const rows = [...box.querySelectorAll('.doc-lrow')].map(r => ({
    name: r.querySelector('.doc-l-name').value.trim(),
    hours: hours ? docNum(r.querySelector('.doc-l-hours')?.value) : 0,
  }));
  return hours ? rows.filter(r => r.name || r.hours) : rows.map(r => r.name).filter(Boolean);
}
function docLBind(form, o = {}) {
  const upd = () => {
    if (!o.totalKeys) return;
    let t = 0;
    o.totalKeys.forEach(k => form.querySelectorAll(`.doc-lrows[data-list="${k}"] .doc-l-hours`).forEach(i => { t += docNum(i.value); }));
    const el = form.querySelector(o.totalEl);
    if (el) el.textContent = docFmtH(t);
  };
  form.addEventListener('click', e => {
    const add = e.target.closest('.doc-l-add');
    if (add) {
      const box = form.querySelector(`.doc-lrows[data-list="${add.dataset.list}"]`);
      box.insertAdjacentHTML('beforeend', docLRowHtml({}, { ph: add.dataset.ph, hours: add.dataset.hours !== '0' }));
      box.lastElementChild.querySelector('input').focus();
      return;
    }
    const del = e.target.closest('.doc-l-del');
    if (del) { del.closest('.doc-lrow').remove(); upd(); }
  });
  form.addEventListener('input', e => { if (e.target.classList.contains('doc-l-hours')) upd(); });
}

// ------------------------------------------------------------------
// เลือกช่วงเวลาของตารางสอนที่จะดึงเข้าเอกสาร (PA · ID-Plan ใช้ร่วมกัน) — ภาคเรียน / ปีการศึกษา / ปีงบประมาณ
//   docPickTtScope({ scope, onPick(scope) })  scope เริ่มต้น = { type, year, sem } (ดู ttScopeTerms ใน js/timetable.js)
// ------------------------------------------------------------------
async function docPickTtScope({ scope, onPick }) {
  await loadModule('timetable');
  const types = [['term', 'ภาคเรียน'], ['year', 'ปีการศึกษา'], ['fiscal', 'ปีงบประมาณ']];
  const cur = { type: scope.type || 'term', year: String(scope.year || ''), sem: String(scope.sem || '1') };
  openModal(`
    <h2>ดึงจากตารางสอน</h2>
    <div class="modal-sub">เลือกช่วงเวลาของตารางสอนที่จะนำมาใส่ในเอกสารนี้</div>
    <div class="field"><label for="tts-type">ช่วงเวลา</label>
      <select id="tts-type">${types.map(([v, l]) => `<option value="${v}"${v === cur.type ? ' selected' : ''}>${l}</option>`).join('')}</select>
    </div>
    <div class="field"><label for="tts-year" id="tts-year-l"></label>
      <input id="tts-year" type="text" inputmode="numeric" maxlength="4" value="${escapeHtml(cur.year)}">
    </div>
    <div class="field" id="tts-sem-f"><label for="tts-sem">ภาคเรียน</label>
      <select id="tts-sem">${TT_SEMESTERS.map(n => `<option value="${n}"${String(n) === cur.sem ? ' selected' : ''}>ภาคเรียนที่ ${n}</option>`).join('')}</select>
    </div>
    <div class="field-hint" id="tts-hint"></div>
    <div class="modal-actions">
      <button type="button" class="btn btn-ghost" id="tts-cancel">ยกเลิก</button>
      <button type="button" class="btn btn-primary" id="tts-ok">ดึงข้อมูล</button>
    </div>`);
  const $ = id => document.getElementById(id);
  const read = () => ({ type: $('tts-type').value, year: $('tts-year').value.trim(), sem: $('tts-sem').value });
  const refresh = () => {
    const sc = read();
    $('tts-year-l').textContent = sc.type === 'fiscal' ? 'ปีงบประมาณ พ.ศ.' : 'ปีการศึกษา พ.ศ.';
    $('tts-sem-f').classList.toggle('hidden', sc.type !== 'term');
    $('tts-hint').textContent = /^\d{4}$/.test(sc.year)
      ? 'จะรวมตารางสอนของ ' + ttScopeTerms(sc).map(ttTermLabel).join(' และ ')
      : 'กรอกปีเป็นตัวเลข 4 หลัก เช่น ' + docFiscalYear();
  };
  ['tts-type', 'tts-year', 'tts-sem'].forEach(id => $(id).addEventListener('input', refresh));
  refresh();
  $('tts-cancel').addEventListener('click', closeModal);
  $('tts-ok').addEventListener('click', () => {
    const sc = read();
    if (!/^\d{4}$/.test(sc.year)) { $('tts-year').focus(); return; }
    closeModal();
    onPick(sc);
  });
}

// ฟอนต์สำรองเมื่อเครื่องไม่มี TH Sarabun PSK (ตัวที่แบบราชการใช้): Sarabun (OFL) เก็บไว้ใน assets/fonts
// size-adjust 65.4% = ความกว้างตัวอักษรเท่า TH Sarabun PSK ที่ขนาดเดียวกัน (วัดจากแบบ PA ตัวจริง) → ตัดบรรทัด/จำนวนหน้าใกล้เคียงฟอร์มราชการ
function docFontCss() {
  const base = (typeof document !== 'undefined' && document.baseURI) || '';
  const u = f => `url(${base ? new URL('assets/fonts/' + f, base).href : 'assets/fonts/' + f}) format('woff2')`;
  const th = 'U+0E01-0E5B,U+200C-200D,U+25CC';
  const la = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212,U+FEFF';
  const ff = (w, st, f, r) => `@font-face{font-family:'PA Sarabun';font-weight:${w};font-style:${st};size-adjust:65.4%;font-display:swap;src:${u(f)};unicode-range:${r}}`;
  return [
    ff(400, 'normal', 'sarabun-thai-400-normal.woff2', th), ff(700, 'normal', 'sarabun-thai-700-normal.woff2', th), ff(400, 'italic', 'sarabun-thai-400-italic.woff2', th),
    ff(400, 'normal', 'sarabun-latin-400-normal.woff2', la), ff(700, 'normal', 'sarabun-latin-700-normal.woff2', la),
  ].join('');
}

// ------------------------------------------------------------------
// ข้อมูลส่วนตัวของครู (หน้า "ข้อมูลส่วนตัว") — ตัวช่วยกลางของทุกระบบเอกสาร (เดิม idp · tra · car เขียนซ้ำคนละชุด)
//   docGetProfile()    อ่านโปรไฟล์ล่าสุดทุกครั้ง · อ่านไม่ได้ = โปรไฟล์ที่แคชไว้ใน AppState หรือ null (ตัวอย่างพิมพ์ใช้จุดไข่ปลาแทน)
//   docProfileInfo(p)  แปลงโปรไฟล์เป็นค่าที่เอกสารใช้ · รับ null ได้
//        name · position · school · affiliation · subjectGroup · agency · logo
//        district · province = ค่าดิบจากโปรไฟล์ · location = "อำเภอX จังหวัดY" (ตัดคำนำหน้าที่พิมพ์ซ้ำออกแล้ว)
//   เพิ่มช่องใหม่ในหน้าข้อมูลส่วนตัว = แก้ docProfileInfo ที่เดียว (ไม่ต้องไล่แก้แต่ละระบบ)
//   ส่วนของ PA (paOwnerFromProfile) รูปร่างข้อมูลต่างออกไป (เงินเดือน/วิทยฐานะ) จึงยังอยู่ใน pa.js
// ------------------------------------------------------------------
async function docGetProfile() {
  try {
    await loadModule('profile');
    return await loadTeacherProfile();
  } catch (e) {
    return AppState.teacherProfile || null;
  }
}
function docProfileInfo(p) {
  p = p || {};
  const name = [(p.prefix || '') + (p.firstName || ''), p.lastName || ''].filter(Boolean).join(' ');
  const position = [p.position, p.academicStanding].filter(Boolean).join(' ');
  const trim = v => String(v || '').trim(), strip = (v, re) => trim(v).replace(re, '').trim();
  const dist = strip(p.schoolDistrict, /^(อำเภอ|อ\.|เขต)\s*/), prov = strip(p.schoolProvince, /^(จังหวัด|จ\.)\s*/);
  const location = [dist && 'อำเภอ' + dist, prov && 'จังหวัด' + prov].filter(Boolean).join(' ');
  return {
    name, position, subjectGroup: p.subjectGroup || '', school: p.school || '', affiliation: p.affiliation || '',
    district: p.schoolDistrict || '', province: p.schoolProvince || '', agency: p.agency || '', logo: p.logo || '', location,
    // ผู้ลงนามในเอกสาร (ชื่อเต็มตามที่กรอก — ไม่มีชื่อ = '') · Course Syllabus ฯลฯ ใช้ร่วมกัน
    computerHead: trim(p.computerHead), subjectHead: trim(p.subjectHead), assessmentHead: trim(p.assessmentHead), academicAsst: trim(p.academicAsst), deputyAcademic: trim(p.deputyAcademic), director: trim(p.director),
  };
}

// ------------------------------------------------------------------
// พิมพ์ / ตัดหน้า — ตัวช่วยกลาง (เดิมแต่ละระบบเขียนซ้ำเอง: paPrint · parptPrint · idpRenderPreviewView)
//   docWaitFonts(doc, specs?, maxMs?)  รอฟอนต์ของเอกสาร doc พร้อม (ไม่เกิน maxMs · ไม่ reject)
//        → true = เบราว์เซอร์มี document.fonts และรอแล้ว · false = ไม่มี API (ผู้เรียกควรหน่วงเอง)
//        ต้องรอก่อนพิมพ์/วัดความสูง ไม่งั้นได้ฟอนต์สำรอง และจำนวนหน้าเพี้ยน (ความสูงแถวขึ้นกับฟอนต์)
//   docPrintWindow({ title, css, html, fonts?, page? })  เปิดหน้าต่างใหม่ → เขียนเอกสาร → รอฟอนต์ → สั่งพิมพ์
//        html = สตริง หรือฟังก์ชัน (sync/async) ที่คืนสตริง — ใช้กับเอกสารที่ต้องโหลดข้อมูลก่อน (เช่นภาคผนวกรายงานผล)
//        window.open เรียก "ก่อน await ใดๆ" เสมอ ไม่งั้นเบราว์เซอร์ถือว่าไม่ได้มาจากการคลิกแล้วบล็อก pop-up
//        css = สไตล์ของแบบ (เช่น PA1_CSS) · page = กฎ @page (ค่าเริ่มต้น A4 ขอบ 16/14 มม. แบบ PA)
//   ไม่ใช้กับ ID-Plan: ตัวนั้นพิมพ์ผ่าน iframe (named @page แนวตั้ง/แนวนอนในไฟล์เดียว) — ใช้แค่ docWaitFonts
// ------------------------------------------------------------------
const DOC_FONT_SPECS = ["16pt 'PA Sarabun'", "bold 16pt 'PA Sarabun'"];
const DOC_PAGE_A4 = '@page{size:A4;margin:16mm 14mm}html,body{margin:0;background:#fff}';

function docWaitFonts(doc, specs = DOC_FONT_SPECS, maxMs = 2500) {
  const fl = doc && doc.fonts;
  if (!fl || !fl.load) return Promise.resolve(false);
  const loads = Promise.allSettled(specs.map(f => fl.load(f, 'กa')));
  return Promise.race([loads, new Promise(r => setTimeout(r, maxMs))]).then(() => true);
}

async function docPrintWindow({ title, css = '', html, fonts, page = DOC_PAGE_A4 }) {
  const w = window.open('', '_blank'); // ต้องเป็นคำสั่งแรก (ก่อน await)
  if (!w) { showToast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ — อนุญาต pop-up แล้วลองใหม่'); return null; }
  let body;
  const busy = typeof islandBusy === 'function' ? islandBusy('กำลังเตรียมเอกสาร…', 'doc', 30000) : null; // Dynamic Island: แถบวิ่งระหว่างสร้างเนื้อหา/โหลดฟอนต์
  try { body = typeof html === 'function' ? await html() : html; }
  catch (err) { if (busy) busy.clear(); try { w.close(); } catch (e) { /* ปิดไม่ได้ก็ปล่อย */ } throw err; } // ไม่ทิ้งหน้าต่างว่างค้าง
  w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${escapeHtml(title || '')}</title>
    <style>${docFontCss()}${css}${page}</style></head>
    <body>${body}</body></html>`);
  w.document.close();
  w.focus();
  const go = () => { try { w.print(); } catch (err) { /* ผู้ใช้สั่งพิมพ์เองได้ */ } };
  const hasFonts = await docWaitFonts(w.document, fonts);
  if (busy) busy.done('เปิดหน้าพิมพ์แล้ว');
  setTimeout(go, hasFonts ? 150 : 600);
  return w;
}

// พิมพ์จากกรอบตัวอย่าง (iframe .doc-preview-frame) — ค่าเริ่มต้นของ onPrint ใน docRenderPreview
// (เดิม idp · sar · car · tra เขียนเหมือนกันทุกตัว) · ระบบที่พิมพ์ผ่านหน้าต่างใหม่ (PA · รายงานผล) ส่ง onPrint ของตัวเอง
function docPrintPreviewFrame(view) {
  const frame = view && view.querySelector('.doc-preview-frame');
  frame?.contentWindow?.focus();
  frame?.contentWindow?.print();
}

// ------------------------------------------------------------------
// หน้า "ตัวอย่าง / พิมพ์" — โครงกลาง (เดิม PA · รายงานผล · ID-Plan เขียนแถบเลือก/ปุ่ม/สถานะว่าง/ย่อกระดาษซ้ำกันคนละชุด)
//   docRenderPreview({ sys, tab, load, shown?, hint, selectLabel, empty, sheets, afterHtml?, mount?, onPick, onEdit, onPrint? })
//     sys         ถือจากบรรทัดแรกของฟังก์ชันผู้เรียก (docSystem()) — ห้ามเรียก docSystem() ใหม่หลัง await (ดู js/doc-system.js)
//     tab         รหัสแท็บของหน้านี้ — สลับแท็บ/ออกจากหน้าระหว่างรอข้อมูลแล้วจะไม่วาดทับ
//     load()      โหลดข้อมูล → คืน ctx = { items: [{ id, label }], pickId, ...อะไรก็ได้ที่ตัววาดต้องใช้ }
//                 items ว่าง = แสดงสถานะว่าง (empty) · โยน error = แสดงการ์ด "โหลดข้อมูลไม่สำเร็จ"
//                 ห้ามเขียน state ใน load (อาจล้าสมัยก่อนวาด) — ใช้ shown(ctx) ซึ่งเรียกหลังตรวจแล้วว่ายังอยู่หน้านี้
//     hint(ctx)   ข้อความแนะนำใต้แถบ (ข้อความล้วน — โครงกลางหนี HTML ให้)
//     empty       { icon, title, sub, gotoLabel, gotoTab } — ปุ่มพาไปแท็บฟอร์ม
//     sheets(ctx) กระดาษตัวอย่าง = แผ่น A4 แยกหน้าบนพื้นเทา (ทุกระบบหน้าตาเหมือนกัน) — คืนค่าตั้งของแผ่น ดูที่ docRenderSheets
//                 { html() → เอกสารเต็มสำหรับ srcdoc (ใช้ docSheetsHtml ห่อ), specs, bodyClass, keep, breakSel, kindOf?, fonts? }
//     afterHtml(ctx)  HTML ต่อท้ายกระดาษ (ไม่บังคับ) · mount(view, ctx) งานหลังวาด (async ได้)
//     onPick(id) · onEdit(ctx) · onPrint(ctx, view)?  ตัวจัดการแถบ (เลือก · แก้ไข · พิมพ์) · ไม่ส่ง onPrint = พิมพ์จาก iframe ตัวอย่าง (docPrintPreviewFrame)
//   พิมพ์: PA ใช้ docPrintWindow · ID-Plan พิมพ์ผ่าน iframe (view.querySelector('.doc-preview-frame')) — โครงกลางไม่ผูกวิธีพิมพ์
//   การตัดหน้าทำหลังวาดและไม่ถูกรอ (iframe โหลด/ฟอนต์/รูปใช้เวลา) — ผู้ใช้เห็นแถบทันที กระดาษตามมา
// ------------------------------------------------------------------
async function docRenderPreview(o) {
  const sys = o.sys;
  const view = docMount();
  const seq = sys.state.seq;
  const gone = () => docStale(view, seq, sys) || sys.state.tab !== o.tab; // ผู้ใช้สลับแท็บ/ออกจากหน้าไปแล้ว
  docShowLoading(view);

  let ctx;
  try { ctx = await o.load(); }
  catch (err) {
    if (gone()) return;
    clearLoading(view);
    view.classList.remove('is-switching');
    view.innerHTML = `<div class="card card-pad"><div class="empty-state">โหลดข้อมูลไม่สำเร็จ: ${escapeHtml(err.message)}</div></div>`;
    return;
  }
  if (gone()) return; // สลับไปแท็บอื่นระหว่างรอข้อมูล — ไม่วาดทับ
  if (o.shown) o.shown(ctx);

  const items = ctx.items || [];
  if (!items.length) {
    const e = o.empty;
    view.innerHTML = `
      <div class="card">
        <div class="empty-state">
          <div class="icon icon-violet">${e.icon}</div>
          <div class="empty-title">${escapeHtml(e.title)}</div>
          <div class="empty-sub">${escapeHtml(e.sub)}</div>
          <button type="button" class="btn btn-primary doc-preview-goto">${escapeHtml(e.gotoLabel)}</button>
        </div>
      </div>`;
    view.querySelector('.doc-preview-goto').addEventListener('click', () => docSwitchTab(e.gotoTab));
    docSwapIn(view);
    return;
  }

  view.innerHTML = `
    <div class="doc-preview-bar">
      <select class="doc-preview-select" aria-label="${escapeHtml(o.selectLabel)}">
        ${items.map(x => `<option value="${escapeHtml(x.id)}"${x.id === ctx.pickId ? ' selected' : ''}>${escapeHtml(x.label)}</option>`).join('')}
      </select>
      <div class="doc-preview-actions">
        <button type="button" class="btn btn-ghost btn-sm doc-preview-edit">${DOC_ICO_EDIT} แก้ไข</button>
        <button type="button" class="btn btn-primary btn-sm doc-preview-print">${DOC_ICO_PRINT} พิมพ์ / บันทึกเป็น PDF</button>
      </div>
    </div>
    <div class="u-note doc-preview-hint">${escapeHtml(o.hint(ctx))}</div>
    <div class="doc-preview-frame-wrap"><iframe class="doc-preview-frame is-fit" title="${escapeHtml(o.selectLabel)}"></iframe></div>
    ${o.afterHtml ? o.afterHtml(ctx) : ''}`;

  view.querySelector('.doc-preview-select').addEventListener('change', e => o.onPick(e.target.value));
  view.querySelector('.doc-preview-edit').addEventListener('click', () => o.onEdit(ctx));
  view.querySelector('.doc-preview-print').addEventListener('click', () => (o.onPrint || ((c, v) => docPrintPreviewFrame(v)))(ctx, view));

  docSwapIn(view);
  docRenderSheets(sys, o.tab, view, ctx, typeof o.sheets === 'function' ? o.sheets(ctx) : o.sheets).catch(err => console.error('docRenderSheets:', err)); // ไม่รอ — แถบแสดงไปก่อน
  if (o.mount) await o.mount(view, ctx);
}

// ------------------------------------------------------------------
// แผ่นกระดาษตัวอย่าง — ทุกระบบใช้ชุดเดียวกัน: iframe พื้นเทา + แผ่น A4 แยกหน้า (เงา · ป้าย "หน้า n / N · ขนาด") ย่อพอดีความกว้างจอ
//   ตัวอย่างบนจอเป็นแผ่นที่ docPaginate ตัดจากเอกสารต้นฉบับ (#doc-src) · ตอนพิมพ์ใช้ต้นฉบับ (@page ของแต่ละระบบ) — ตัวพิมพ์ยังเป็นตัวตัดสินสุดท้าย
//   sheets = {
//     html()       เอกสารเต็มสำหรับ srcdoc — docSheetsHtml(css, bodyHtml) ห่อต้นฉบับใน #doc-src ให้
//     specs        { ชนิดแผ่น: { w, h, pad:[บน,ขวา,ล่าง,ซ้าย], label } } หน่วยมม. — ต้องตรงกับ @page ตอนพิมพ์ของระบบนั้น
//     bodyClass    คลาสของเนื้อในแผ่น (เช่น 'pa1' · 'idp1') เพื่อให้สไตล์ของแบบใช้ได้ในทุกแผ่น
//     keep         selector ของบล็อกที่ห้ามถูกทิ้งไว้ท้ายแผ่นตามลำพัง (หัวข้อ — ตามไปกับเนื้อหาถัดไป)
//     breakSel     selector ของตัวบังคับขึ้นหน้าใหม่ (เช่น '.p1-break')
//     kindOf(section)  ชนิดแผ่นของแต่ละ <section> (ไม่ใส่ = ชนิดแรกของ specs) · ต้นฉบับไม่มี <section> = ลูกตัวแรกของ #doc-src เป็นหน้าเดียว
//     fonts        รายการฟอนต์ที่ต้องรอก่อนวัดความสูง (ไม่ใส่ = DOC_FONT_SPECS)
//   }
// ------------------------------------------------------------------
const DOC_SHEET_A4 = { w: 210, h: 297, pad: [16, 14, 16, 14], label: 'A4 แนวตั้ง' }; // ต้องตรงกับ DOC_PAGE_A4 (ขอบ 16/14 มม.)

const DOC_PAPER_CSS = `
@media screen{
  html{background:#dfe2e8;overflow-x:hidden;scrollbar-width:none}
  html::-webkit-scrollbar{display:none}
  html.paper-on #doc-src{display:none}
  #doc-paper{display:none;zoom:var(--doc-zoom,1);padding:14px 0 2px}
  html.paper-on #doc-paper{display:block}
  .doc-pgwrap{margin:0 0 16px}
  .doc-sheet{box-sizing:border-box;margin:0 auto;overflow:hidden;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.08),0 2px 6px rgba(0,0,0,.18),0 10px 24px rgba(0,0,0,.10)}
  .doc-sheet-body{height:100%}
  .doc-sheet-body>:first-child{margin-top:0}
  .doc-pgno{margin-top:7px;font:calc(12px / var(--doc-zoom,1))/1 Tahoma,sans-serif;color:#5b6270;text-align:center}
}
@media print{#doc-paper{display:none}}
`;

// เอกสารสำหรับ srcdoc ของ iframe ตัวอย่าง: ต้นฉบับ (#doc-src) + ที่ว่างให้แผ่นกระดาษ (#doc-paper)
function docSheetsHtml(css, bodyHtml) {
  return `<!doctype html><html lang="th"><head><meta charset="utf-8"><style>body{margin:0;padding:0}${docFontCss()}${css}${DOC_PAPER_CSS}</style></head><body><div id="doc-src">${bodyHtml}</div><div id="doc-paper"></div></body></html>`;
}

// รอรูปในเอกสาร doc โหลดเสร็จ (ไม่เกิน maxMs · ไม่ reject) — ความสูงแถวตารางขึ้นกับรูป ต้องรอก่อนตัดหน้า
function docWaitImages(doc, maxMs = 2500) {
  const imgs = [...((doc && doc.images) || [])].filter(i => !i.complete);
  if (!imgs.length) return Promise.resolve();
  const all = Promise.all(imgs.map(i => new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); })));
  return Promise.race([all, new Promise(r => setTimeout(r, maxMs))]);
}

async function docRenderSheets(sys, tab, view, ctx, s) { // ctx ไม่ใช้ในนี้ — ผู้เรียกผูกข้อมูลไว้ใน s.html แล้ว
  const frame = view.querySelector('.doc-preview-frame');
  const loaded = new Promise(res => frame.addEventListener('load', res, { once: true }));
  frame.srcdoc = s.html();
  await loaded;
  const fdoc = frame.contentDocument;
  // รอฟอนต์ (ความสูงแถวขึ้นกับฟอนต์) และรูป แล้วค่อยตัดหน้า — ไม่งั้นจำนวนหน้าเพี้ยน
  if (await docWaitFonts(fdoc, s.fonts || DOC_FONT_SPECS)) {
    try { await fdoc.fonts.ready; } catch (e) { /* ไปต่อด้วยฟอนต์ที่มี */ }
  }
  await docWaitImages(fdoc);
  if (!frame.isConnected) return;
  docPaginate(fdoc, s);
  docFitSheets(frame);
  docWatchResize(sys, tab, frame, () => docFitSheets(frame));
}

// ตัด #doc-src ในเอกสารตัวอย่าง (doc) เป็นแผ่นกระดาษทีละหน้า วางลง #doc-paper → คืนจำนวนแผ่น
//   บล็อกยาวเกินหน้า = ขึ้นแผ่นใหม่ · ตารางแบ่งทีละแถว (ซ้ำ colgroup/หัวตารางทุกแผ่น · แถวหัวกลุ่ม tr.grp ไม่ถูกทิ้งท้ายแผ่น)
//   หัวข้อ (o.keep) ไม่ถูกทิ้งไว้ท้ายแผ่นตามลำพัง · <style>/<script> ในต้นฉบับไม่ถูกคัดลอก (ยังใช้ได้เพราะต้นฉบับอยู่ในเอกสารเดียวกัน)
//   ต้องเรียกตอนฟอนต์/รูปโหลดแล้ว และตอน --doc-zoom ยังเป็น 1 (วัดความสูงจริง)
function docPaginate(doc, o) {
  const src = doc.getElementById('doc-src'), paper = doc.getElementById('doc-paper');
  if (!src || !paper) return 0;
  paper.style.removeProperty('--doc-zoom');
  paper.textContent = '';
  doc.documentElement.classList.add('paper-on');

  const firstKind = Object.keys(o.specs)[0];
  const kindOf = o.kindOf || (() => firstKind);
  const sheets = [];
  let cur = null;
  const newSheet = kind => {
    const spec = o.specs[kind];
    const wrap = doc.createElement('div');
    wrap.className = 'doc-pgwrap';
    const sheet = doc.createElement('section');
    sheet.className = 'doc-sheet is-' + kind;
    sheet.style.cssText = `width:${spec.w}mm;height:${spec.h}mm;padding:${spec.pad.map(n => n + 'mm').join(' ')}`;
    const body = doc.createElement('div');
    body.className = (o.bodyClass ? o.bodyClass + ' ' : '') + 'doc-sheet-body';
    sheet.appendChild(body);
    const no = doc.createElement('div');
    no.className = 'doc-pgno';
    wrap.append(sheet, no);
    paper.appendChild(wrap);
    cur = { kind, spec, body, no };
    sheets.push(cur);
  };
  const over = () => cur.body.scrollHeight > cur.body.clientHeight + 1;
  const isKeep = el => !!o.keep && el.matches(o.keep);
  // หัวข้อที่อยู่ท้ายแผ่นปัจจุบัน → เอาออกเพื่อพาไปแผ่นใหม่พร้อมเนื้อหาที่ตามมา
  const takeKeep = () => {
    const out = [];
    while (cur.body.childElementCount > 1 && isKeep(cur.body.lastElementChild)) out.unshift(cur.body.removeChild(cur.body.lastElementChild));
    return out;
  };
  const moveToNewSheet = (...els) => {
    const kind = cur.kind, carry = takeKeep();
    newSheet(kind);
    [...carry, ...els].forEach(e => cur.body.appendChild(e));
  };
  const placeBlock = node => {
    const el = node.cloneNode(true);
    cur.body.appendChild(el);
    if (over() && cur.body.childElementCount > 1) { cur.body.removeChild(el); moveToNewSheet(el); }
  };
  const placeTable = tbl => {
    const cg = [...tbl.children].find(c => c.tagName === 'COLGROUP');
    const mk = () => {
      const t = tbl.cloneNode(false);
      if (cg) t.appendChild(cg.cloneNode(true));
      if (tbl.tHead) t.appendChild(tbl.tHead.cloneNode(true));
      const tb = doc.createElement('tbody');
      t.appendChild(tb);
      return { t, tb };
    };
    let { t, tb } = mk();
    cur.body.appendChild(t);
    for (const r of [...tbl.tBodies[0].rows]) {
      const row = r.cloneNode(true);
      tb.appendChild(row);
      if (!over()) continue;
      if (tb.rows.length > 1) {                      // แถวนี้ไม่พอที่ → ตารางต่อบนแผ่นใหม่ (หัวตารางซ้ำ)
        tb.removeChild(row);
        const carryRows = [];                         // แถวหัวกลุ่มที่อยู่ท้ายแผ่น ไปต่อแผ่นใหม่พร้อมแถวถัดไป
        while (tb.rows.length > 1 && tb.rows[tb.rows.length - 1].classList.contains('grp')) carryRows.unshift(tb.removeChild(tb.rows[tb.rows.length - 1]));
        moveToNewSheet();
        ({ t, tb } = mk());
        cur.body.appendChild(t);
        carryRows.forEach(x => tb.appendChild(x));
        tb.appendChild(row);
      } else if (cur.body.childElementCount > 1) {   // แถวแรกยังไม่พอที่ → ย้ายทั้งตาราง (พร้อมหัวข้อ) ไปแผ่นใหม่
        cur.body.removeChild(t);
        moveToNewSheet();
        ({ t, tb } = mk());
        cur.body.appendChild(t);
        tb.appendChild(row);
      }
    }
  };

  const sections = [...src.querySelectorAll('section')];
  (sections.length ? sections : [src.firstElementChild].filter(Boolean)).forEach(section => {
    newSheet(kindOf(section));
    [...section.children].forEach(node => {
      if (node.tagName === 'STYLE' || node.tagName === 'SCRIPT') return;
      if (o.breakSel && node.matches(o.breakSel)) { if (cur.body.childElementCount) newSheet(cur.kind); return; }
      if (node.tagName === 'TABLE' && node.tBodies[0]) placeTable(node); else placeBlock(node);
    });
  });
  sheets.forEach((x, i) => { x.no.textContent = `หน้า ${i + 1} / ${sheets.length} · ${x.spec.label}`; });
  return sheets.length;
}

// ย่อแผ่นกระดาษให้พอดีความกว้างกรอบ (ไม่ขยายเกินขนาดจริง) แล้วปรับความสูง iframe ให้เท่าเนื้อหา — เลื่อนดูด้วยหน้าเพจ ไม่มีแถบเลื่อนซ้อน
function docFitSheets(frame) {
  const doc = frame.contentDocument;
  const paper = doc && doc.getElementById('doc-paper');
  if (!paper || !doc.documentElement.classList.contains('paper-on')) return;
  paper.style.removeProperty('--doc-zoom');
  const widest = Math.max(0, ...[...paper.querySelectorAll('.doc-sheet')].map(s => s.offsetWidth));
  const avail = doc.documentElement.clientWidth || frame.clientWidth; // ความกว้างจริงที่วางกระดาษได้ (หักแถบเลื่อนถ้ามี)
  const zoom = widest ? Math.floor(Math.min(1, (avail - 16) / widest) * 10000) / 10000 : 1; // ปัดลง — ไม่ให้ล้นเพราะเศษทศนิยม
  paper.style.setProperty('--doc-zoom', Number.isFinite(zoom) && zoom > 0 ? zoom.toFixed(4) : '1'); // ยังไม่มีขนาด (แท็บซ่อน) → คงขนาดจริง ไม่ใส่ NaN/0
  frame.style.setProperty('--fit-h', '100px');            // ลดก่อน เพื่อให้ scrollHeight = ความสูงเนื้อหาจริง
  frame.style.setProperty('--fit-h', Math.ceil(doc.documentElement.scrollHeight) + 1 + 'px'); // +1 กันเศษพิกเซลจนเกิดแถบเลื่อนในกรอบ
}

// เรียก fn ทุกครั้งที่ปรับขนาดหน้าต่าง — เลิกฟังเองเมื่อ el หลุดจากหน้า หรือสลับไปแท็บอื่น (ไม่ทิ้ง listener ค้าง)
function docWatchResize(sys, tab, el, fn) {
  const onResize = () => {
    if (!el.isConnected || sys.state.tab !== tab) window.removeEventListener('resize', onResize);
    else fn();
  };
  window.addEventListener('resize', onResize);
}

// ------------------------------------------------------------------
// โครงหน้า: หัวเรื่อง + แท็บ (แบบฟอร์มข้อตกลง | ตัวอย่าง/พิมพ์) + พื้นที่เนื้อหา
// ปุ่มเมนูข้างปุ่มเดียว (pa-page) เปิดหน้านี้ — สลับสองมุมมองด้วยแท็บโดยไม่วาดทั้งหน้าใหม่
// ------------------------------------------------------------------

function docBuildShell() {
  const sys = docSystem();
  const view = document.getElementById('view');
  view.innerHTML = `
    ${pageHeaderHtml(sys.config.title)}
    <div class="tabs" id="doc-tabs" role="tablist">
      ${sys.config.tabs.map(([id, label]) => `<div class="tab ${sys.state.tab === id ? 'active' : ''}" data-tab="${id}" role="tab" aria-selected="${sys.state.tab === id}" tabindex="0">${label}</div>`).join('')}
    </div>
    <div id="doc-tab-body"></div>`;
  const tabs = view.querySelector('#doc-tabs');
  initNavPill(tabs, '.tab', 'seg-pill');
  tabs.querySelectorAll('.tab').forEach(t => {
    t.addEventListener('mousedown', e => e.preventDefault()); // กดด้วยเมาส์/นิ้วไม่ต้องรับโฟกัสเลย — ไม่มีกรอบ .tab:focus-visible สีน้ำเงินวาบตอนกด (คีย์บอร์ดยัง Tab/Enter ได้ตามเดิม)
    t.addEventListener('click', () => {
      t.blur(); // คลิกด้วยเมาส์/นิ้วแล้วไม่ต้องค้างกรอบโฟกัสสีน้ำเงิน (.tab:focus-visible) — ผู้ใช้คีย์บอร์ดกด Enter/Space ทางด้านล่างยังโฟกัสอยู่ตามเดิม
      docSwitchTab(t.dataset.tab);
    });
    t.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); docSwitchTab(t.dataset.tab); }
    });
  });
}

// พื้นที่เนื้อหาของแท็บ — ถ้ายังไม่มีโครง (เช่นถูกเรียกก่อน renderDocPage) ให้สร้างให้
function docMount() {
  const view = document.getElementById('view');
  if (!view.querySelector('#doc-tab-body')) docBuildShell();
  return view.querySelector('#doc-tab-body');
}

// เนื้อหาใหม่มาแล้ว: ยกเลิกตัวโหลด + จางเข้าเฉพาะพื้นที่เนื้อหา (แท็บไม่กะพริบ)
// มาจากการกดสลับแท็บ (เนื้อหาเดิมถูกหรี่ .is-switching อยู่ที่ 0.5) → จางเข้าต่อจาก 0.5 ไม่ให้วูบไปโปร่งใสแล้วค่อยขึ้น
// ผู้เรียกห้ามถอด .is-switching เองก่อนเรียกฟังก์ชันนี้ ไม่งั้นแยกไม่ออกว่ามาจากการกดแท็บ
function docSwapIn(body) {
  clearLoading(body);
  const fromDim = body.classList.contains('is-switching');
  body.classList.remove('is-switching', 'tab-swap', 'tab-swap-dim');
  void body.offsetWidth; // รีสตาร์ทแอนิเมชันถ้าสลับซ้ำเร็วๆ
  body.classList.add(fromDim ? 'tab-swap-dim' : 'tab-swap');
}

// ตัวโหลดของหน้า PA — แก้อาการวาบตอนกดสลับแท็บ/เปิดหน้า
//   เดิมใช้ showLoading() ซึ่งหลัง 180ms จะเอาเนื้อหาเดิมไปเปลี่ยนเป็นโครง skeleton (มีก้อนทรงปุ่มสีฟ้า)
//   แล้วเนื้อหาจริงมาทับอีกที = วาบ 2 จังหวะ ทั้งที่รออยู่แค่แป๊บเดียว
//   • มีเนื้อหาเดิมอยู่ (กดสลับแท็บ): ไม่ต้องทำอะไร — docSwitchTab หรี่เนื้อหาเดิม (.is-switching) ค้างไว้อยู่แล้ว
//   • พื้นที่ว่าง (เปิดหน้า PA ครั้งแรก): รอ 450ms ก่อนค่อยโชว์ skeleton ถ้าข้อมูลมาเร็วกว่านั้นจะไม่เห็นเลย
const DOC_LOAD_DELAY_MS = 450;
function docShowLoading(view) {
  if (!view) return;
  clearLoading(view);
  if (view.firstChild) return;
  _loadTimers.set(view, setTimeout(() => {
    _loadTimers.delete(view);
    if (view.isConnected && !view.firstChild) view.innerHTML = loaderHtml('list');
  }, DOC_LOAD_DELAY_MS));
}

// เรนเดอร์นี้ล้าสมัยแล้วหรือยัง: ออกจากหน้าไปแล้ว หรือมีการกดสลับแท็บรอบใหม่ระหว่างรอข้อมูล
// sys = ระบบที่เรนเดอร์รอบนั้นถืออยู่ (ส่งต่อจากตัวแปร sys ของฟังก์ชันเรนเดอร์ ไม่ใช้ระบบที่กำลังแสดงตอนนี้ — กันผลค้างของอีกระบบมาเทียบเลขรอบผิดตัว)
function docStale(view, seq, sys = docSystem()) { return !view.isConnected || sys.state.seq !== seq; }

function docRenderTab() {
  const sys = docSystem();
  sys.state.seq++; // รอบใหม่ — เรนเดอร์ที่ยังค้างจากรอบก่อนจะถูกมองว่าล้าสมัย
  const ui = docUi(sys.id);
  const fn = ui.tabs[sys.state.tab] || ui.tabs.default; // ตัวเรนเดอร์ของแท็บ (ระบบลงทะเบียนเองด้วย registerDocUi)
  return fn(sys);
}

async function docSwitchTab(tab) {
  const sys = docSystem();
  if (tab === sys.state.tab || !sys.config.tabs.some(t => t[0] === tab)) return;
  // กำลังกรอกฟอร์มอยู่: ให้ระบบเก็บค่าที่พิมพ์ค้างไว้ก่อนสลับแท็บ (ui.beforeLeave ของแต่ละระบบ)
  docUi(sys.id).beforeLeave?.(sys);
  sys.state.tab = tab;
  const tabs = document.getElementById('doc-tabs');
  tabs?.querySelectorAll('.tab').forEach(x => {
    const on = x.dataset.tab === tab;
    x.classList.toggle('active', on);
    x.setAttribute('aria-selected', String(on));
  });
  tabs?.__pillPlace?.(true);
  const body = document.getElementById('doc-tab-body');
  body?.classList.add('is-switching'); // หรี่เนื้อหาเดิมทันที ระหว่างรอข้อมูล
  try {
    await docRenderTab();
  } catch (err) {
    // เรนเดอร์พัง: ถ้าไม่ถอดตรงนี้เนื้อหาจะค้างหรี่และกดอะไรไม่ได้ (pointer-events: none)
    console.error(`${sys.id} tab render failed`, err);
    if (body && body.isConnected) { clearLoading(body); body.classList.remove('is-switching'); }
    if (typeof showToast === 'function') showToast('เปิดแท็บไม่สำเร็จ ลองกดอีกครั้ง');
  }
}

// ------------------------------------------------------------------
// renderDocPage — จุดเข้าของหน้าระบบเอกสาร (เรียกจาก app.js ตาม route)
// ------------------------------------------------------------------
async function renderDocPage(id) {
  const sys = docActivate(id); // ตั้งให้ระบบนี้เป็นระบบที่กำลังแสดง
  // widget หน้าแรกขอเปิดแท็บ/เอกสาร (AppState.docOpenOnce): ใช้แท็บที่ขอ (docBindList เป็นคนเปิดเอกสาร)
  const once = typeof AppState !== 'undefined' ? AppState.docOpenOnce : null;
  const onceLive = !!once && once.sys === id && Date.now() - once.at < DOC_OPEN_ONCE_MS;
  if (once && !(onceLive && once.id)) AppState.docOpenOnce = null; // เก็บไว้เฉพาะที่ยังรอเปิดเอกสาร (docBindList เป็นคนเคลียร์) — ขอแค่แท็บ/หมดอายุ/ของระบบอื่น = ใช้รอบนี้แล้วทิ้ง
  const onceTab = onceLive && sys.config.tabs.some(t => t[0] === once.tab) ? once.tab : null;
  sys.state.tab = sys.state.nextTab || onceTab || sys.config.tabs[0][0]; // กดจากเมนูข้าง = เริ่มที่แท็บแรก (ยกเว้นมีคนขอแท็บอื่นผ่าน state.nextTab)
  sys.state.nextTab = null;
  sys.state.view = 'list';
  docBuildShell();
  // ห้าม await ข้อมูลตรงนี้: drawRoute (app.js) เล่นเฟดเข้าทั้งหน้าเมื่อฟังก์ชันนี้ resolve
  // ถ้ารอข้อมูลก่อน หัวเรื่อง+แท็บจะโผล่ แล้วดับเป็นโปร่งใส แล้วเฟดเข้าใหม่ (วาบ) และคนจะเห็นหน้าเปล่าค้าง
  // → ปล่อยให้โครงหน้าเฟดเข้าทันที ส่วนเนื้อหาในแท็บโหลดต่อและเฟดเข้าเองด้วย docSwapIn
  docRenderTab().catch(err => {
    console.error(`${sys.id} render failed`, err);
    const body = document.getElementById('doc-tab-body');
    if (body && body.isConnected) { clearLoading(body); body.classList.remove('is-switching'); }
    if (typeof showToast === 'function') showToast('เปิดหน้าไม่สำเร็จ ลองกดอีกครั้ง');
  });
}
