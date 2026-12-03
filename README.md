# Teacher Rhythm (badwork) — ระบบบันทึกคะแนนสำหรับครู

> **ชื่อระบบ:** ชื่อที่ผู้ใช้เห็นคือ "Teacher Rhythm" (`index.html` · `manifest.json` · แบนเนอร์) · `badwork` = ชื่อ repo/โฟลเดอร์/ไฟล์ AI · `myscore-*` ในคีย์ localStorage และชื่อแคชของ `sw.js` เป็นชื่อเดิมที่ **ห้ามเปลี่ยน** (เปลี่ยน = ผู้ใช้เดิมเสียธีม/การตั้งค่าและแคชออฟไลน์)

เว็บ HTML/CSS/JavaScript (vanilla) เชื่อม Firebase (Authentication + Firestore) · ใช้งานออฟไลน์ได้ (PWA)

> สร้างหน้าใหม่ / แก้ UI: อ่าน [STYLE-GUIDE.md](STYLE-GUIDE.md) ก่อน (คลาส สี การ์ด ตาราง แท็บ ตัวโหลด)

## กฎ CSS (สำคัญ)

**ห้ามเขียน CSS ใน JS** — สไตล์ทั้งหมดอยู่ที่ `css/style.css` ที่เดียว แล้วรัน `./build-css.sh`

- ห้ามใส่ `<style>…</style>` ในสตริง HTML/template ของไฟล์ `js/*.js`
- ห้ามสร้าง stylesheet ด้วย JS (`createElement('style')`, `insertRule`, `adoptedStyleSheets`)
- ห้ามฝัง `style="…"` ที่เป็นค่าคงที่ และห้ามตั้ง `el.style.*` — ใช้คลาส (`u-*`, `.hidden`, `is-ok` / `is-bad` / `is-clickable`)
- ค่าที่มาจากข้อมูล ส่งผ่านตัวแปร CSS เท่านั้น: `style="--c:…"` (สี) · `--p` (ความกว้าง %) · `--w` (สีวิดเจ็ต) แล้วให้ CSS เป็นคนนำไปใช้
- สีใช้ `var(--…)` เท่านั้น ห้ามเขียนรหัสสีตรงๆ (โหมดมืดจะไม่ทำงาน)
- `!important` ใช้ได้เฉพาะ `.hidden` และ `prefers-reduced-motion`
- แก้ `css/style.css` เท่านั้น ห้ามแก้ `style.min.css` / `docs.min.css` ด้วยมือ
- **CSS แยกเป็น 2 ก้อน (แหล่งเดียวคือ `style.css`)**: กฎที่อยู่ในบล็อก `/* @bundle docs … */ … /* @endbundle */` ท้ายไฟล์ → `css/docs.min.css` (โหลดตอนเปิดหน้าระบบเอกสาร PA · ID-Plan · วิจัยในชั้นเรียน · …) · ที่เหลือ → `css/style.min.css` (โหลดตอนเปิดแอป) · `./build-css.sh` สร้างทั้งสองไฟล์ · `tools/split-css.js` ตรวจให้ว่า (1) ทุก selector ในบล็อกมี class/id ที่หน้าหลักไม่ใช้ (2) ไม่มีกฎของหน้าหลักอยู่หลังบล็อก (ลำดับการทับกันต้องเท่าเดิม) — **กฎใหม่ของระบบเอกสารวางในบล็อกนี้ · กฎที่ใช้ร่วมกับหน้าหลัก (เช่น `.card` `.btn`) วางไว้ก่อนบล็อก**
- `docs.min.css` โหลดผ่าน `loadStyle('docs')` (`js/utils.js`) พร้อม `doc-shell` (`MODULE_STYLES`) และรอเสร็จก่อนวาดหน้า · เพิ่มก้อนใหม่ = ใส่ `@bundle <ชื่อ>` + เพิ่มใน `LAZY_STYLES`/`MODULE_STYLES` + `PRECACHE` ใน `sw.js` · เทสต์: `npm run test:cssb`

ตัวเช็ก `tools/check-inline.js` (รันใน `build-css.sh`) ตรวจเฉพาะ `style="…"` ที่เป็นค่าคงที่ใน `js/*.js` และ `!important` ใน CSS ส่วน `<style>` ในไฟล์ JS และ `el.style.*` ยังต้องดูเองตอนรีวิว

## ติดตั้ง

1. ใส่ Firebase config จริงใน `js/firebase-config.js` (Firebase Console → Project settings → Your apps)
2. เปิด Google Sign-In (Authentication → Sign-in method)
3. สร้าง Firestore แล้ววางกฎจาก `firestore.rules` ในแท็บ Rules (ครูแต่ละคนเข้าถึงได้เฉพาะข้อมูลของตัวเอง)
4. รันผ่าน http/https เท่านั้น ไม่ใช่ `file://` เช่น `npx serve .` หรือ `firebase deploy`

## Build และทดสอบ

```sh
npm install              # ครั้งแรก: ติดตั้งเครื่องมือเวอร์ชันที่ล็อกไว้ + เปิด git hook
./build-css.sh           # ตรวจกฎ (inline style, sw.js, CSS ซ้ำ) แล้วสร้าง css/style.min.css
./build-css.sh --check   # ตรวจว่า .min ตรงกับ style.css (ใช้ก่อน deploy / ใน CI)
npm test                 # รันทุกชุดใน tests/*.test.js (tools/run-tests.js) · ชุดใหม่ถูกรันเองอัตโนมัติ
npm run ci               # npm test + check:css — คำสั่งเดียวกับที่ GitHub Actions รัน (.github/workflows/ci.yml)
npm run test:score       # เฉพาะ tests/score-logic.test.js
npm run test:sw          # จำลอง Service Worker + เน็ตเปิด/ปิด
npm run test:tt          # ตารางสอนแยกภาคเรียน + วิดเจ็ตหน้าแรก
npm run test:rec         # แท็บอบรม/เกียรติบัตร/รางวัล
npm run test:pa          # กลุ่มหน้า Personal Agreement: โครง PA_CONFIG + เทียบผลเรนเดอร์/พร้อต์ AI/path Firestore กับ tests/pa-golden.json + ระบบเอกสารหลายระบบไม่ปนกัน (state/collection)
npm run test:worker      # พร็อกซี Gemini (worker/worker.js): ตรวจ token/email_verified · rate limit ต่อ uid · คีย์อยู่ใน header
npm run test:priv        # ส่งออก/ลบบัญชีครอบคลุมเอกสารทุกระบบ (pa_*) และหยุดก่อนลบถ้าโหลด config ไม่ได้
npm run test:docprint    # ตัวช่วยพิมพ์กลาง (docWaitFonts · docPrintWindow ใน doc-shell.js) + กันไม่ให้ window.open/โค้ดรอฟอนต์หลุดนอก doc-shell.js
npm run test:cssb        # แยก CSS: กฎครบทั้งสองก้อน · กฎหน้าหลักไม่หลุดเข้า docs · ตัวโหลดสไตล์ (รอสไตล์ · ไม่แทรกสคริปต์ซ้ำ)
npm run test:docprofile  # ตัวช่วยกลางข้อมูลส่วนตัว (docGetProfile · docProfileInfo ใน doc-shell.js) + กันไม่ให้แต่ละระบบ/เทมเพลตเขียนสำเนาเอง
npm run test:ttscope     # ตารางสอน: ขอบเขตรายวิชาตามปี/ภาคเรียน
npm run test:islandclass # Island: ชิปคาบสอน (กำลังสอน/ถัดไป) + "บันทึกแล้ว · เหลืออีก N คน" + มือถือโชว์ชื่อหน้าแค่ชั่วครู่แล้วย่อเหลือแต่ชิป (ชิปไม่หดกลับ) + ไม่แสดงวันที่/เวลา
npm run test:islandpage  # Island ประกาศชื่อหน้าตอนเปลี่ยนหน้า + ปุ่มอากาศอยู่ทุกหน้า + ระยะรอบปุ่มอากาศเท่ากัน (บน = ขวา = ล่าง)
npm run test:idp         # ID-Plan: รายการ/แผน และไม่ปนกับ PA
npm run test:idpai       # ตัวต่อ AI ของ ID-Plan (js/idp-ai.js)
npm run test:sarai       # ตัวต่อ AI ของ SAR ส่วนที่ 2 (js/sar-ai.js)
npm run test:nav         # ปุ่ม/ท่าย้อนกลับ (NavHistory)
npm run test:cache       # แคชวาดทันทีของหน้ารายวิชา
npm run check:sw         # PRECACHE ใน sw.js ตรงกับไฟล์จริง
npm run build:version    # เลขเวอร์ชัน v<ใหญ่>.<ฟีเจอร์>.<วันเวลา> → APP_INFO + sw.js VERSION (อยู่ใน npm run build แล้ว)
npm run check:version    # ตรวจว่าเลขเวอร์ชันตรงกับต้นทาง (อยู่ใน npm run ci แล้ว)
npm run test:cdesc       # ฟอร์มคำอธิบายรายวิชา (js/course-desc.js): ค่าเริ่มต้นจากวิชา · แยกตัวชี้วัดที่วางมา · เพิ่ม/ลบแถว · บันทึกที่ settings/description · ตัวอย่างก่อนพิมพ์ (แท็บ) /พิมพ์ · ร่างข้ามแท็บ · การ์ดคำอธิบายที่แท็บภาพรวมของหน้าวิชา · ลงทะเบียนครบ (utils · sw · แท็บหน้าโครงสร้างวิชา · CSS bundle docs)
npm run test:cdescai     # ผู้ช่วย AI ของฟอร์มคำอธิบายรายวิชา (js/course-desc-ai.js + แกน badwork-ai.js): การ์ด/ปุ่มเฉพาะช่องคำอธิบาย+จุดประสงค์ (ไม่แตะตัวชี้วัด) · พร้อต์ใช้ค่าที่ยังไม่บันทึก/จำกัดขนาดตัวชี้วัด/ไม่ส่งชื่อครู · ผ่านหน้าต่างตรวจทานแล้วตั้งธงยังไม่บันทึก · บริบท aiCtx บันทึกอัตโนมัติ (ไม่ทำให้ค่าเริ่มต้นจากวิชาหาย · ไม่ปนข้ามวิชา · บันทึกฟอร์มแล้วไม่หาย) · โหลด AI ล้มเหลวฟอร์มยังใช้ได้ · ลงทะเบียนไฟล์ครบ
npm run test:syll        # แท็บโครงสร้างรายวิชา (js/syllabus.js): normalize · หน่วย/น้ำหนักจากโครงสร้างคะแนน (ลำดับ · คะแนนนอกหน่วย) · ตารางตามตัวอย่างหลักสูตร (อัตราส่วน 70:30 · รวม 20 ชม./100) · เตือนชั่วโมง ≠ หน่วยกิต×40 · หน่วยที่ลบ/เพิ่ม/เปลี่ยนชื่อ · ฟอร์ม (ดึงตัวชี้วัด · เพิ่ม/ลบสาระย่อย · บันทึก settings/syllabus เก็บหน่วยที่ถูกข้าม · ร่างข้ามแท็บฟอร์ม↔ตัวอย่าง) · การ์ดที่แท็บภาพรวมของหน้าวิชา · ลงทะเบียนครบ
npm run test:docprev     # โครงหน้าตัวอย่างกลาง (docRenderPreview · docPaginate · docFitSheets · docWatchResize) + หน้าตัวอย่าง ID-Plan จริง + กันโค้ด resize/zoom/ตัดหน้า/CSS แถบตัวอย่างหลุดเข้าไฟล์ระบบ
npm run test:mascot        # ธีมมาสคอต (js/mascot-theme.js · css/style.css · assets/icons/logo-*.svg): 10 แบบใน 2 กลุ่ม (BuddhaRhythm พระ 8 สี · WorkRhythm ครูชาย/ครูหญิง) · เลือก/จำค่า/ปฏิเสธค่าเสีย · รูปพระทุกที่สลับตาม · ซิงค์บัญชี (theme + monk · บัญชีเก่า = โชคดี) · CSS ทุกสีมีสว่าง+มืด ตัวแปรครบเท่ากัน ค่าตรงรูปตัวอย่าง · sw/rules/auth/หน้าตั้งค่าลงทะเบียนครบ
npm run test:levels      # ระดับชั้น ป.1-ป.6 + ม.1-ม.6 (js/utils.js · js/sar.js): ตัวเลือก · สีไม่ซ้ำ + มีทั้งโหมดสว่าง/มืด · การจัดกลุ่มตามระดับ · ชื่อห้องเต็ม/คีย์ห้อง SAR
```

- หน้าเว็บโหลด `css/style.min.css` (หน้าเอกสารโหลด `css/docs.min.css` เพิ่ม) · commit ไฟล์ `.min` ทั้งสองและ `package-lock.json` ด้วย
- `csso-cli`, `postcss`, `jsdom` ล็อกเวอร์ชันเป๊ะใน `package.json` (ไม่ใช้ `^`/`~`)
- `npm install` รัน `prepare` ซึ่งตั้ง `core.hooksPath` เป็น `.githooks` — มี `.githooks/pre-commit` ที่รัน `./build-css.sh` แล้ว `git add css/style.min.css` ให้เองทุกครั้งที่ commit (ข้ามชั่วคราวด้วย `git commit --no-verify`) · ต้องให้ไฟล์ hook เป็น executable (`chmod +x .githooks/pre-commit`)
- CI: `.github/workflows/ci.yml` รัน `npm ci` + `npm run ci` ทุก push เข้า `main` และทุก pull request
- เพิ่ม/ลบ/เปลี่ยนชื่อไฟล์ใน `js/`, `css/`, `assets/icons/` → แก้ `PRECACHE` ใน `sw.js` แล้วรัน `npm run build` (เลข `VERSION` ขึ้นเองด้วย `tools/version.js`) และ `npm run check:sw`

## โครงสร้างไฟล์

```
index.html            SPA shell
sw.js                 Service Worker — รายการ PRECACHE ต้องตรงกับไฟล์จริง
css/style.css         สไตล์ทั้งหมด (style.min.css สร้างจากไฟล์นี้)
js/firebase-config.js ใส่ config + เปิดแคช/คิวออฟไลน์ของ Firestore
js/pwa.js             ลงทะเบียน sw.js + แจ้งเมื่อมีเวอร์ชันใหม่
js/island.js          Dynamic Island: showToast, islandSave/Undo/Progress/SetPage
js/theme.js           โหมดสี สว่าง/มืด/ตามระบบ (ผู้ใช้สร้างธีมเองไม่ได้)
js/mascot-theme.js      ธีมมาสคอต 2 กลุ่ม (BuddhaRhythm · WorkRhythm): ตั้ง html[data-skin] + สลับรูป <img data-mascot-logo> + ส่งรายชื่อกลุ่ม MASCOT_GROUPS ให้หน้าตั้งค่า + ซิงค์ตามบัญชี · ไม่มีสี/ไม่เขียน CSS (สีอยู่ที่ css/style.css)
js/utils.js           modal, loadModule (lazy), snapshot/restore เลิกทำ, CSV, คำนวณเกรด
js/auth.js            Google Sign-In / Sign-Out
js/app.js             router + เมนู
js/dashboard.js       หน้าหลัก + loadCoursesWithGrades (มีแคช)
js/courses.js         รายวิชา ห้องเรียน ภาพรวม
js/students.js        นักเรียนรายห้อง (เพิ่มทีละคน / นำเข้า CSV-Excel)
js/structure.js       โครงสร้างคะแนนระดับวิชา (ใช้ร่วมทุกห้อง ลากจัดลำดับได้)
js/course-desc.js     [lazy] ฟอร์มคำอธิบายรายวิชา (แท็บ "คำอธิบายรายวิชา" ในหน้า ตั้งค่าโครงสร้างวิชา) — หน้าตา/ตัวช่วยเดียวกับฟอร์ม PA (doc-form · doc-section · doc-lblock) · โหลดผ่าน LAZY_BUNDLES.cdesc · มีแท็บ "ตัวอย่างก่อนพิมพ์" ต่อจากแท็บฟอร์ม (แผ่น A4 ผ่านโครงกลาง doc-shell · ร่างที่ยังไม่บันทึกข้ามแท็บได้) และ cdPrint(d) สำหรับพิมพ์ (รูปแบบตามแบบ "คำอธิบายรายวิชา" ของหลักสูตร: หัวเรื่อง+ประเภทวิชา → รหัส/ชื่อ/กลุ่มสาระฯ → ชั้น/เวลา/หน่วยกิต → เส้นจุดไข่ปลา → ย่อหน้า → รหัสตัวชี้วัดรวมตามมาตรฐาน · ไม่พิมพ์ภาคเรียน/ชื่ออังกฤษ/มาตรฐานการเรียนรู้) — หน้าวิชาที่เปิดสอนในเทอม (แท็บภาพรวม ใน js/courses.js) แสดงคำอธิบายนี้อ่านอย่างเดียวจากแม่แบบวิชา
js/course-desc-ai.js  [lazy] ตัวต่อผู้ช่วย AI ของฟอร์มคำอธิบายรายวิชา (registerDocAi 'cdesc') — ช่องที่ให้ AI เขียน: คำอธิบายรายวิชา · จุดประสงค์/ผลที่คาดหวัง (ไม่สร้างตัวชี้วัด — เป็นข้อมูลทางการจากหลักสูตร) · อ่านตัวชี้วัดที่ครูวางไว้เป็นข้อมูลประกอบ · config/พร้อต์อยู่ในไฟล์นี้ (ฟอร์มนี้ไม่ใช่ระบบเอกสารที่ลงทะเบียนใน doc-system เหมือน SAR) · โหลดผ่าน LAZY_BUNDLES.cdescAi เฉพาะตอนเปิดแท็บฟอร์ม (หน้าภาพรวมวิชาที่โหลด cdesc เพื่อพิมพ์ไม่แบกโค้ด AI)
js/syllabus.js        [lazy] แท็บ "Course Syllabus" (อยู่หลังสุด ในหน้า ตั้งค่าโครงสร้างวิชา) — เอกสาร 2 ส่วน: (1) หน้าข้อมูลรายวิชาตามแบบ "หลักสูตรรายวิชา (Course Syllabus)" ข้อ 1–10 + 11 คำอธิบาย + ผลการเรียนรู้/ตัวชี้วัด รวม N ดึงอัตโนมัติจากโปรไฟล์ครู/แม่แบบวิชา/คำอธิบายรายวิชา/วิชาที่เปิดสอน (ภาคเรียน/ปีบนแม่แบบ = วิชาล่าสุดที่เปิดสอน หรือภาคเรียนปัจจุบัน แก้ในหน้าได้แต่ไม่บันทึก · ชั่วโมง/สัปดาห์ = ชม./ภาคเรียน ÷ 20 ครูแก้ทับได้ เก็บเป็น hoursWeek) (2) ตารางหน่วยการเรียนรู้ตามแบบหลักสูตร: หน่วยที่/ชื่อหน่วย/น้ำหนักคะแนน/กลางภาค/ปลายภาค ดึงจากโครงสร้างคะแนนอัตโนมัติ (อ้างหน่วยด้วย id) · ครูกรอกเฉพาะกลุ่มสาระฯ + ต่อหน่วย: มาตรฐาน/ตัวชี้วัด (มีปุ่มดึงจากคำอธิบายรายวิชา) และสาระย่อย (1.1, 1.2) พร้อมชั่วโมง (ใช้จัดเวลาอย่างเดียว ไม่ผูกชิ้นงานที่เก็บคะแนน) · แท็บฟอร์ม "Course Syllabus" + แท็บ "ตัวอย่าง Course Syllabus" แยกกัน อยู่หลังสุด (ร่างที่ยังไม่บันทึกข้ามแท็บได้ · A4 · 1 หน่วย = 1 แถว ไม่ใช้ rowspan เพื่อให้ docPaginate ตัดหน้าได้) · เตือนเมื่อชั่วโมงรวม ≠ หน่วยกิต × 40 หรือคะแนนรวม ≠ 100 · คะแนนเก็บนอกหน่วยแสดงเป็นแถวสรุป · โหลดผ่าน LAZY_BUNDLES.syll · syPrintCourse(course) ใช้ที่การ์ดโครงสร้างรายวิชาในแท็บภาพรวมของหน้าวิชา (js/courses.js · อ่านอย่างเดียวจากแม่แบบ)
js/scores.js          บันทึกคะแนนแบบสเปรดชีต + autosave
js/picker-pages.js    หน้าเลือกวิชา/ห้อง
js/report-page.js     หน้ารายงาน
js/nav-history.js     ปุ่ม/ท่าย้อนกลับของระบบ (History API): entry ต่อหน้า/รายวิชา + "ชั้น" ของป๊อปอัป · record · patch · layer · backTo · applyScroll
js/doc-system.js      ระบบเอกสาร (context ต่อระบบ): config + state (sys.state · sys.rptState) + sys.col(kind, uid) · แทน global PAState/PARptState — โหลดก่อน pa-config.js
js/doc-shell.js       โครงหน้ากลางของทุกระบบเอกสาร: หัวเรื่อง+แท็บ · สลับแท็บ/ตัวโหลด · ตัวช่วยร่วม (วันที่ไทย/ปีงบ/ไอคอน/ป้ายสถานะ/ฟอนต์พิมพ์) · ตัวช่วยพิมพ์ (docWaitFonts · docPrintWindow) · โครงหน้าตัวอย่าง (docRenderPreview · docPaginate · docFitSheets · docWatchResize) · registerDocUi · renderDocPage(id)
js/pa-config.js       PA_CONFIG: ค่าคงที่ของระบบ PA ที่เดียว (ชื่อ collection · แท็บ · โครงฟอร์ม PA 1/ส · ช่องบริบท AI · พร้อต์/รุ่น/คีย์ของผู้ช่วย AI) — โหลดหลัง doc-system.js ก่อน pa.js (ท้ายไฟล์ลงทะเบียนเป็นระบบ 'pa')
js/pa.js              ฟอร์มข้อตกลง PA 1/ส (lazy — โหลดตอนเข้าหน้า PA พร้อม pa-config/badwork-ai/pa-report/pa-rpt ผ่าน LAZY_BUNDLES.pa)
js/idp-config.js      IDP_CONFIG: ค่าคงที่ของระบบ ID-Plan ที่เดียว (collection · แท็บ · สมรรถนะ 11 ข้อ · บริบท/พร้อต์ AI) — ท้ายไฟล์ลงทะเบียนเป็นระบบ 'idp' (โหลดผ่าน LAZY_BUNDLES.idp / docConfigs)
js/idp.js             แผนพัฒนาตนเอง ID-Plan: รายการ · ฟอร์ม · ตัวอย่าง/พิมพ์ (iframe) — lazy ผ่าน LAZY_BUNDLES.idp · ท้ายไฟล์ registerDocUi('idp', …)
js/badwork-ai-config.js  BADWORK_AI_CONFIG: ตั้งค่า AI ที่ใช้ร่วมทุกระบบเอกสาร (คีย์/พร็อกซี · รายชื่อรุ่น · คีย์รุ่นที่เลือก · คีย์ความยินยอม) ที่เดียว
js/badwork-ai.js      แกนผู้ช่วย AI (ไม่รู้จักชื่อระบบ): เรียก Gemini · โครงพร้อต์ · ยินยอม · ตัวกันกดซ้ำ · หน้าต่างตรวจทาน · เก็บบริบท · ฝังปุ่ม — เรียกผ่าน sys + ตัวต่อ (registerDocAi)
js/pa-ai.js           ตัวต่อ AI ของ PA: ช่องที่ให้ AI เขียน · ข้อมูลประกอบพร้อต์ · ข้อความของ PA · ตำแหน่งปุ่ม · ที่เก็บบริบท
js/idp-ai.js          ตัวต่อ AI ของ ID-Plan: ช่องส่วนที่ 2 (วิธีการ · เป้าหมาย · ประโยชน์ ของ 11 สมรรถนะ) · พร้อต์/บริบทอยู่ที่ IDP_CONFIG.ai · ปุ่มใต้ชื่อสมรรถนะแต่ละแถว
js/sar-ai.js          ตัวต่อ AI ของแท็บ SAR: 8 ช่องของส่วนที่ 2 (1.1–1.5 · 2.1–2.2 · 6) · พร้อต์/บริบทอยู่ที่ IDP_CONFIG.sarAi · ลงทะเบียนเป็นระบบจำลอง 'sar' (SAR เป็นแท็บในระบบ idp แต่มีเอกสารของตัวเอง) · ปุ่มที่หัวช่อง + การ์ดบนสุดเหมือน PA/ID-Plan
js/pa-report.js       ตัวอย่าง/พิมพ์ PA
js/pa-rpt.js          แบบฟอร์มรายงานผล Personal Agreement (แท็บที่ 3) + แท็บ ตัวอย่าง/พิมพ์ รายงานผล (แท็บที่ 4)
js/report.js          [lazy] สรุปผลรายห้อง ส่งออก CSV/ปพ.5/SGS เกณฑ์เกรด แปลงคะแนน NextSchool
js/tools.js           [lazy] เครื่องมือในห้องเรียน
js/privacy.js         [lazy] ส่งออก/ลบข้อมูลของฉัน
js/profile.js         [lazy] ข้อมูลส่วนตัวของครู + แท็บ
js/timetable.js       [lazy] ตารางสอน (แยกภาคเรียน) + วิดเจ็ตหน้าแรก (อ่านอย่างเดียว)
js/records.js         [lazy] แท็บอบรม/เกียรติบัตร/รางวัล (รูปย่อใน Firestore + ต้นฉบับใน Storage)
js/vendor/            xlsx.mini.min.js (โหลดเมื่อนำเข้า/ส่งออกไฟล์)
tools/                check-inline.js · check-css.js · check-sw.js · gen-monk-logos.js (สร้างรูปพระแต่ละสี) · gen-teacher-logos.js (สร้างรูปครูชาย/ครูหญิงของ WorkRhythm)
tests/                *.test.js ตามสคริปต์ใน package.json (score-logic · sw · timetable-term/-scope · records · pa-config · worker · privacy · nav-history · course-cache · idp-list · idp-ai · doc-print · doc-preview) + pa-golden.json (ค่าอ้างอิงของ pa-config.test.js)
manifest.json         PWA manifest
assets/               fonts/ (Sarabun) · icons/ (favicon · PWA · logo-128.webp · logo-monk*.svg · logo-teacher-*.svg)
worker/worker.js      Cloudflare Worker: พร็อกซี Gemini (ตรวจ Firebase token · email_verified · rate limit ต่อ uid) — ไม่ใช่ส่วนของแอปหน้าเว็บ ไม่อยู่ใน PRECACHE
worker/wrangler.toml  ค่า deploy ของ Worker (ALLOWED_ORIGINS · RATE_LIMITER · ตัวเลือกคุมค่าใช้จ่าย: ALLOWED_EMAIL_DOMAINS · DAILY_LIMIT_* · QUOTA)
firestore.rules       กฎความปลอดภัย (Firestore)
storage.rules         กฎความปลอดภัย (Firebase Storage) — วางใน Console → Storage → Rules
```

## Deploy พร็อกซี AI (Cloudflare Worker)

```sh
cd worker
npx wrangler secret put GEMINI_API_KEY   # คีย์จาก aistudio.google.com/apikey — เก็บเป็น secret ไม่ใส่ในไฟล์
npx wrangler deploy                      # แล้วนำ URL ที่ได้ไปใส่ BADWORK_AI_CONFIG.proxyUrl (js/badwork-ai-config.js)
```

- แก้ `ALLOWED_ORIGINS` ใน `worker/wrangler.toml` เป็นโดเมนจริงของเว็บ (คั่นด้วย `,`)
- `RATE_LIMITER` = 20 คำขอ/60 วินาที ต่อผู้ใช้ — ไม่ผูก binding = ไม่จำกัด · หลัง deploy ควรยิงทดสอบจริงว่าเกินโควตาแล้วได้ 429
- **คุมค่าใช้จ่าย Gemini** (ไม่บังคับ · ตัวเลือกอยู่ใน `worker/wrangler.toml` แบบคอมเมนต์ เอา `#` ออกเพื่อเปิดใช้):
  - `ALLOWED_EMAIL_DOMAINS` = โดเมนอีเมลที่ใช้ AI ได้ (เช่น `school.ac.th`) — เจ้าของอีเมลอื่นได้ 403 · ควรตั้งให้ตรงกับเงื่อนไข `schoolUser()` ใน `firestore.rules` ถ้าเลือกจำกัดโดเมนด้วย
  - `DAILY_LIMIT_PER_USER` / `DAILY_LIMIT_GLOBAL` = โควตาต่อคน / รวมทุกคน ต่อวัน (ตัดวันเที่ยงคืนเวลาไทย) เกินแล้วได้ 429 · ต้องสร้าง KV ก่อน: `npx wrangler kv namespace create QUOTA` แล้วใส่ id ใน `[[kv_namespaces]]` (binding ชื่อ `QUOTA`) · ไม่มี KV = ข้ามข้อนี้
  - KV ไม่ atomic: ถ้ามีคำขอพร้อมกันอาจนับขาดเล็กน้อย — ใช้เป็นเพดานค่าใช้จ่าย ไม่ใช่ตัวนับเป๊ะ · แนะนำตั้ง budget alert ฝั่ง Google AI Studio / Cloud เป็นชั้นสำรองด้วย
- ถ้า GitHub Pages เผยแพร่ทั้ง repo โฟลเดอร์ `worker/` จะถูกเผยแพร่ไปด้วย (ไม่มีความลับในไฟล์ — คีย์เป็น secret ของ Cloudflare) หากไม่ต้องการ ให้เผยแพร่เฉพาะไฟล์แอปด้วย GitHub Actions

## ธีมและการตั้งค่าหน้าตา

ตัวแปรสีทั้งหมดอยู่ที่ `:root` และ `:root[data-theme="dark"]` ใน `style.css` · ตั้งค่าของผู้ใช้เก็บใน localStorage และตรวจค่าก่อนใช้ทุกครั้ง (logic ทั้งหมดอยู่ใน `js/theme.js`)

| เรื่อง | ที่เก็บ / จุดแก้ |
| --- | --- |
| โหมดสี ตามระบบ / สว่าง / มืด (ตั้งค่า → รูปแบบหน้าเว็บ) | `js/theme.js` · ค่าเก็บที่ `myscore-theme` |
| เอฟเฟกต์กระจกของการ์ด | `js/theme.js` ตั้ง `data-glass="on"` บน `:root` ตายตัว · สไตล์อยู่ที่ `:root[data-glass="on"]` ใน `css/style.css` (ไม่มีสวิตช์ให้ผู้ใช้แล้ว) |
| **ซิงค์โหมดสีตามบัญชี Google** | เก็บที่ `users/{uid}.appearance` = `{ theme, updatedAt }` · ตรรกะค่า: `getAppearance` / `setAppearance` / `resetAppearance` ใน `js/theme.js` · ตัวซิงค์: `appearanceSync` ใน `js/auth.js` (ล็อกอิน → ดึง · แก้ → ส่งหลังหยุด 0.8 วินาที · `myscore-appearance-owner` กันหน้าตาของบัญชีอื่นบนเครื่องเดียวกันปนกัน · `myscore-appearance-dirty` กันค่าที่แก้ค้างถูกทับ) · `firestore.rules` ยังรับฟิลด์เก่า `bg` / `look` / `presets` ไว้ เพราะเอกสารผู้ใช้เดิมยังมีฟิลด์เหล่านี้ (ตัวตรวจเห็นทั้ง map หลัง merge) |
| **ธีมมาสคอต** (ตั้งค่า → รูปแบบหน้าเว็บ → มาสคอต · แบ่ง 2 กลุ่ม: **BuddhaRhythm** = พระยิ้ม 8 สี · **WorkRhythm** = กลุ่มอาชีพ: `teacher-male` ครูชาย (กรมท่า/น้ำเงินอินดิโก) · `teacher-female` ครูหญิง (เขียวมิ้นต์/ชมพูอ่อน) — ทรงผมแบบคนทั่วไป ใช้โครงหัว/ตากากบาท/ยิ้มเดียวกับพระ · รูป `logo-teacher-<male|female>.svg` สร้างด้วย `node tools/gen-teacher-logos.js` · **เพิ่มอาชีพใหม่** = เพิ่มแถวใน `TEACHERS` ของตัวสร้างรูป (หรือฟังก์ชันโครงใหม่) + `SKINS` (ใส่ `group: G_WORK`) + บล็อกคู่ใน `style.css` + ช่อง `.skin-opt[data-skin]` + ชื่อใน `firestore.rules` + `PRECACHE` ใน `sw.js` + `IDS` ในเทสต์ · **กลุ่มใหม่** = เพิ่มใน `GROUPS` ที่ `js/mascot-theme.js` หน้าตั้งค่าวาดหัวข้อกลุ่มเอง) · ส่วนพระ 8 สี: `lucky` โชคดี (ส้ม/ชมพู = ค่าตั้งต้นของ `:root` เดิม) · `rich` ร่ำรวย (ดำ/แว่น/พื้นเหลือง) · `work` การงาน (เทา/เหลือง) · `love` ความรัก (ชมพู/เทา) · `free` อิสระ (ฟ้าอมเขียว/เทา) · `joy` ความสุข (ส้ม/ฟ้า) · `peace` สงบ (น้ำตาล/ครีม) · `health` สุขภาพ (เขียว/ส้มอ่อน) — ทุกสีมี **สว่าง + มืดของสีเดียวกัน** (โหมดมืดใช้ชุดสีมืดของสีนั้น) · สีอยู่ที่ `:root[data-skin="<id>"]` (สว่าง) และ `:root[data-skin="<id>"][data-theme="dark"]` (มืด) ใน `css/style.css` · **ต้องตั้งตัวแปรชุดเดียวกันทั้งสองบล็อก** ไม่งั้นค่าฝั่งสว่างรั่วเข้าโหมดมืด (เทสต์ `test:mascot` ตรวจ) · รูปพระ `assets/icons/logo-monk.svg` (โชคดี) + `logo-monk-<id>.svg` สร้างจากแม่แบบเดียวด้วย `node tools/gen-monk-logos.js` · รายชื่อ/ป้าย/ไฟล์รูป: `SKINS` ใน `js/mascot-theme.js` · เก็บที่ `myscore-monk-skin` (ไม่มีค่า = โชคดี) · ซิงค์ที่ `users/{uid}.appearance.monk` (ต่อกับ `getAppearance`/`setAppearance`/`resetAppearance` ของ `theme.js`) · **เพิ่มสีใหม่ (ล่าสุดเพิ่มแถวที่ 3–4 ของรูปตัวอย่างแล้ว: อิสระ · ความสุข · สงบ · สุขภาพ)** = เพิ่มบล็อกคู่ใน `style.css` + `SKINS` + แถวใน `tools/gen-monk-logos.js` (แล้วรันให้สร้างรูป) + ชื่อใน `firestore.rules` (`validAppearance` แล้ว deploy rules ก่อน) + รูปใน `PRECACHE` ของ `sw.js` + อัปเดต `IDS` ใน `tests/mascot-theme.test.js` |
| ธีมสำเร็จรูปอื่น | `--page-bg` เป็นจุดตั้งพื้นหลังหน้า · `--on-bg*` / `--on-brand*` / `--card-glass*` ยังมีค่าเริ่มต้นไว้ให้ธีมใหม่ทับ · ผู้ใช้สร้างธีมเองไม่ได้ ให้เลือกจากชุดที่ทีมทำเท่านั้น |
| ค่าเก่าของระบบธีมเดิมที่ค้างในเครื่อง | `theme.js` ล้าง `myscore-bg` / `myscore-look` / `myscore-presets` และตัวแปรสีบน `:root` ตอนเปิดแอป (`clearLegacy`) |
| สีวิดเจ็ต / ไอคอน | `--w` ต่อการ์ด + ชุด `--hue-*` |
| สีกราฟ / ตาราง | `--viz-*` · สีระดับชั้น `LEVEL_COLORS` ใน `js/utils.js` (ป.1-ป.6 ใช้ `--viz-red/orange/amber/pink/teal/indigo` · ม.1-ม.6 ใช้ชุดเดิม) |

**คอลัมน์ตรึงในตารางคะแนน**: ความกว้างอยู่ที่ `--c1-w` (เลขที่) `--c2-w` (รหัส) `--c3-w` (นักเรียน) `--r1-w` (รวม) `--r2-w` (เกรด) ของ `table.sheet` ตำแหน่ง `left`/`right` คำนวณที่กฎ `table.sheet :is(th, td).sticky-*` ที่เดียว ห้ามตั้งให้ทุกช่องเหมือนกัน (เคยทำให้ รวม/เกรด ซ้อนกัน) · มือถือ (≤860px) ตั้งค่าใหม่ในบล็อก `@media`

**Dynamic Island** (`js/island.js`, สไตล์ `.island`): ลิ้นกระจกต่อขึ้นจากขอบบนเมนูล่าง (แบบ F "Notch Tab" — มือถือแนบ `.tabbar` ผ่าน `--island-dock` · จอใหญ่ >860px แนบขอบล่างจอ · ไม่ลอยกลางบนจอเพื่อไม่ชนเกาะจริงของ iPhone · ตอนมีแจ้งเตือนย้อมสีตามชนิดด้วย token `--success/--warning/--danger-tint`) ตอนพักเป็นวงกลมไอคอนหน้า (ไม่แสดงวันที่/เวลา) มีชิป (จับเวลา/คาบสอน/ออฟไลน์) = แคปซูล "ชิป | ชื่อหน้า" (`islandSetPage()` ถูกเรียกจาก `setActiveNav()`) ตอนใช้งานความสูงคงที่ ข้อความยาวขยายออกด้านข้างเท่านั้น

- `showToast(msg)` · ข้อความลงท้าย `...` = สถานะโหลด · ระบุชนิดเองได้ `showToast(msg, 'error')`
- ใช้สำหรับ: บันทึกอัตโนมัติ · ปุ่ม "เลิกทำ" 5 วินาทีหลังลบนักเรียน/ห้อง/วิชา (`snapshot*` / `restore*` ใน `utils.js`) · แถบความคืบหน้านำเข้า/ส่งออก · ออนไลน์/ออฟไลน์
- **ชิปคาบสอน** (`islandClass()` · ตรรกะ `ttChipInfo()` ท้าย `js/timetable.js`): ตอนพักขึ้น "คาบ 3 · ม.2/1 · อีก 12 นาที" ขณะอยู่ในคาบ และ "ถัดไป 13:20 · ม.4/2" เมื่อคาบถัดไปเริ่มภายใน `TT_CHIP_LEAD_MIN` (15) นาที — นอกนั้นซ่อน · ใช้ `ttFindNowNext()` ชุดเดียวกับวิดเจ็ตหน้าแรก · ตารางมาจากวิดเจ็ตหน้าแรก (`ttChipSet`) และโหลดใหม่หลังบันทึกตาราง (`ttChipReload`) · อัปเดตผ่าน `islandOnMinute()` (ตัวนับเดียวกับนาฬิกา) · ชิปจับเวลาเดินอยู่ = ซ่อนชิปนี้ · มือถือ ≤640px = ชื่อหน้าโชว์ ~3 วิ หลังเปลี่ยนหน้า แล้วย่อเหลือแต่ชิป
- **"บันทึกแล้ว · เหลืออีก N คนที่ยังไม่มีคะแนน"**: `islandSave('saved', { missing })` — `scores.js` นับคนที่ช่องของรายการที่เพิ่งกรอกยังว่างอยู่ (พิมพ์ 0 นับว่ากรอกแล้ว) · ครบทุกคน = "บันทึกแล้ว" เฉยๆ

## ข้อมูล (Firestore)

```
users/{uid}                                  profile (map) ข้อมูลส่วนตัวครู
users/{uid}/courses/{courseId}               วิชา + โครงสร้างคะแนน
  /assessments/{id}                          รายการคะแนนเก็บ/กลางภาค/ปลายภาค (ใช้ร่วมทุกห้อง)
  /settings/description                      คำอธิบายรายวิชา { codeTh, nameTh, codeEn, nameEn, level, semester, credit, type, descMain, descPurpose, standards: [{ code, text }] (มาตรฐานการเรียนรู้ · แสดงก่อนตัวชี้วัดทั้งในฟอร์ม/เอกสารพิมพ์/การ์ดหน้าวิชา), indicators: [{ code, text }], aiCtx: { topics, skills, traits } } (ก็อยู่ใต้ courseTemplates/{tid} ด้วย — ฟอร์มอยู่ที่แม่แบบ) · `aiCtx` = บริบทงานของผู้ช่วย AI เก็บเฉพาะวิชานี้ บันทึกอัตโนมัติด้วย `set(merge)` จึงอาจมีเอกสารที่มีแต่ `aiCtx` (ยังนับว่าไม่เคยบันทึกฟอร์ม: `cdNormalize` ดึงค่าเริ่มต้นจากวิชา · หน้าภาพรวมวิชาถือว่าไม่มีคำอธิบาย) · บันทึกฟอร์มด้วย `set()` ทับทั้งเอกสาร จึงต้องส่ง `aiCtx` ไปด้วยทุกครั้ง (`cdCollect` ทำให้) · rules ไม่ต้องแก้ (`validDoc(100)`)
  /settings/syllabus                         โครงสร้างรายวิชา { area, hoursWeek? (เฉพาะที่ครูแก้ทับ), units: [{ id (= id หน่วยใน settings/structure.units), standard, topics: [{ title, hours }] }] } (อยู่ใต้ courseTemplates/{tid} — ใช้ร่วมทุกเทอม) · หน่วย/ชื่อ/น้ำหนักคะแนน/กลางภาค/ปลายภาคไม่เก็บซ้ำ อ่านจาก settings/structure + assessments ทุกครั้ง · หน่วยที่ถูกลบจากโครงสร้างคะแนนถูกข้ามตอนแสดงแต่ยังเก็บไว้ · area ยังไม่เคยบันทึก = ใช้ค่าจาก settings/description · rules ไม่ต้องแก้ (`validDoc(100)`)
  /settings/grading                          เกณฑ์เกรด (ใช้ร่วมทุกห้อง)
  /sections/{sectionId}                      ห้อง { room, order }
    /students/{id}                           นักเรียนของห้อง
    /scores/{studentId}                      คะแนนของนักเรียน
users/{uid}/timetable/{ปี}-{ภาค}              ตารางสอนแยกภาคเรียน เช่น 2569-1 (main = แบบเดิมก่อนแยกภาค)
users/{uid}/records/{id}                      อบรม/เกียรติบัตร/รางวัล (แยกปีการศึกษาด้วยฟิลด์ year)
Storage: users/{uid}/records/{id}/{เวลา}/{วันที่พ.ศ.}_{ชื่อเรื่อง}.{นามสกุล}  ไฟล์ต้นฉบับ (รูป/PDF ไม่เกิน 10 MB)
users/{uid}/pa_agreements/{docId}            Personal Agreement
users/{uid}/pa_reports/{docId}               แบบรายงานผล Personal Agreement
users/{uid}/idp_plans/{docId}                แผนพัฒนาตนเอง ID-Plan
```

**แก้ฟิลด์ใดๆ ต้อง deploy `firestore.rules` ล่าสุดก่อน** ไม่เช่นนั้นบันทึกแล้วจะขึ้นว่าถูกปฏิเสธสิทธิ์

- **profile**: ฟิลด์ตาม `PROFILE_FIELDS` ใน `js/profile.js` (เพิ่ม/ลบต้องแก้ rules `validTeacherProfile` ด้วย) · ตราโรงเรียนเก็บที่ `profile.logo` (data URL ไม่เกิน 400,000 ตัวอักษร · อ่านด้วย `loadTeacherProfile().logo`) · ดึงไปใช้ `await loadModule('profile')` แล้ว `loadTeacherProfile()` / `profileSummary(p)` · วุฒิการศึกษา `profileEducationLines(p)` · วันที่ `profileThaiDate(iso)` · `profileAgeText(p)` / `profileServiceText(p)` (อายุ / อายุราชการ)
- **timetable**: เอกสารละภาคเรียน รหัส `{ปีการศึกษา}-{1|2}` (ปี/ภาคอยู่ที่รหัส ไม่มีฟิลด์เพิ่ม จึงไม่ต้องแก้ rules) · เนื้อหา `{ periods: [{start, end}] (≤14 คาบ), entries: [{ id, kind: "class"|"activity", day: 1-5, period, span, code, title, cls, room, hue, courseId }], updatedAt }` · แก้ฟิลด์ใน entry ที่ `ttCleanEntry` + rules `validTimetable` · ดึงไปใช้ `await loadModule('timetable')` แล้ว `loadTimetable()` (ได้ `{ term, periods, entries }` ของภาคเรียนปัจจุบัน) · ตารางแบบเดิม `main` ใช้เป็นตั้งต้นของภาคเรียนปัจจุบันจนกว่าจะบันทึกครั้งแรก (ไม่ลบ/ไม่แก้ main)
- **PA / ID-Plan**: `pa_agreements` · `pa_reports` · `idp_plans` ใช้ `validDoc(30)` ใน rules = ฟิลด์ระดับบนต้องไม่เกิน 30 ต่อเอกสาร (ระบบใหม่ที่ฟิลด์เยอะกว่านี้ต้องปรับตัวเลขของ collection นั้น) · ข้อมูลผู้จัดทำดึงจากโปรไฟล์ ชั่วโมงสอนดึงจากตารางสอน
- ส่งออก/ลบข้อมูลของฉัน (`js/privacy.js`) ครอบคลุม profile ตารางสอน อบรม/เกียรติบัตร วิชา **และเอกสารของทุกระบบเอกสาร (PA ฯลฯ)** — ชื่อ collection อ่านจาก `config.collections` ผ่าน `docSystem()` (โหลดเฉพาะ `LAZY_BUNDLES.docConfigs`) ไม่เขียนชื่อตรงในไฟล์นี้ · **ระบบเอกสารใหม่ = เพิ่มไฟล์ config ของตัวเองใน `LAZY_BUNDLES.docConfigs`** ไม่งั้นข้อมูลของระบบนั้นจะไม่ถูกส่งออก/ลบ · โหลด config ไม่ได้ = หยุดก่อนลบ ไม่ลบบางส่วน · ถ้าเพิ่ม collection ใหม่ที่ไม่ใช่ระบบเอกสาร ต้องเพิ่มที่ไฟล์นี้ + `tests/privacy.test.js`

### ตารางสอนและวิดเจ็ตหน้าแรก

- **แยกปีการศึกษา/ภาคเรียน**: ตัวเลือก ปีการศึกษา + ภาคเรียนที่ 1/2 บนสุดของแท็บ · แต่ละภาคมีเวลาคาบและรายการคาบของตัวเอง · ภาคใหม่เริ่มว่าง (ใช้เวลาคาบของภาคล่าสุด) หรือกด "คัดลอกจากภาคเรียนอื่น" (ผูกวิชารหัสเดียวกันของภาคใหม่ให้เอง) · รายวิชาที่เลือกได้กรองตามปี/ภาคที่ตั้งในรายวิชา · ภาคเรียนปัจจุบันเดาจากเดือน (พ.ค.–ต.ค. = ภาค 1, พ.ย.–เม.ย. = ภาค 2) ที่ `ttCurrentTerm`
- แท็บ "ตารางสอน" ในหน้าข้อมูลส่วนตัว: แถว = วัน (จ.–ศ.) คอลัมน์ = คาบ · แตะช่องว่างเพื่อเพิ่ม แตะคาบเพื่อแก้/ลบ · คาบวิชาเลือกจากรายวิชาของฉันได้ · คาบติดกันรวมช่องได้ · กันคาบชนกัน · ตั้งเวลาคาบเองได้ (ค่าเริ่มต้น 10 คาบ 07:50–16:00) · ส่งออก CSV
- บันทึกแบบ optimistic (อัปเดตก่อน เขียน Firestore ทีหลัง พลาดจะคืนค่าเดิม) · ลบ/ล้างมีปุ่ม "เลิกทำ" · กรอกโปรไฟล์ค้างแล้วสลับแท็บจะมีหน้าต่างเตือน (`AppState.profileDirty`)
- วิดเจ็ตหน้าแรก (`#tt-widget`, `initTimetableWidget()`): **อ่านอย่างเดียว ไม่มีปุ่มแก้ไข** — กดคาบที่ผูกกับรายวิชา = ไปหน้าบันทึกคะแนน (กิจกรรม/คาบพิมพ์เอง แสดงอย่างเดียว) · แก้ตารางที่ปุ่ม "ดูทั้งสัปดาห์" · ใช้ตารางของภาคเรียนปัจจุบัน (ยังไม่ตั้ง → ใช้ของภาคก่อนหน้าไปก่อน) · แสดงคาบของวันที่เลือก พร้อมป้าย "กำลังสอน" / "ถัดไป" · โหลดแบบ lazy หลังหน้าแรกวาดเสร็จ ใช้แคช `AppState.timetable`
- `js/timetable.js` ต้องใช้งานเดี่ยวได้ (หน้าแรกไม่โหลด `profile.js`) — ห้ามเรียกฟังก์ชันของ `profile.js` จากไฟล์นี้


### แจ้งเตือนก่อนเริ่มคาบ (Web Push)
เตือนบนมือถือ/คอมก่อนคาบเริ่ม **5 นาที** แม้ปิดหน้าเว็บอยู่ · เปิด/ปิดได้ที่การ์ด "แจ้งเตือนก่อนเริ่มคาบ" ในแท็บตารางสอน (เปิดแยกรายเครื่อง) · ปิดฟีเจอร์ทั้งชุด = ปล่อย `TT_PUSH.vapidKey` ว่าง
- **ทางไหลของข้อมูล**: หน้าเว็บสมัครรับ (`js/timetable.js` · `ttPushEnable`) → `POST /push/sync` ส่ง subscription + รายการเริ่มคาบ (วัน/เวลาเริ่ม/ชื่อ/ห้อง) ไปเก็บใน Cloudflare KV (`PUSH`) → cron ของ Worker ทุกนาที (`runReminders` ใน `worker/worker.js`) ส่ง push ให้คนที่มีคาบเริ่มในอีก 5 นาทีพอดี → `sw.js` รับ `push` แล้วแสดงการแจ้งเตือน · กดแล้วเปิดแอป
- **ซิงก์ตาราง**: ทุกครั้งที่บันทึกตารางสอน + ครั้งแรกที่เปิดหน้าแรกของแต่ละรอบ (ให้ตามทันเมื่อเปลี่ยนภาคเรียน และต่ออายุ — subscription ที่ไม่ซิงก์เกิน 60 วันถูกลบเอง) · push service ตอบ 404/410 = Worker ลบเครื่องนั้นทิ้งเอง
- **ตั้งค่าครั้งแรก** (ทำครั้งเดียว): `node tools/gen-vapid.js` → `npx wrangler kv namespace create PUSH` → ใส่ `[[kv_namespaces]]` + `VAPID_PUBLIC_KEY`/`VAPID_SUBJECT` (vars) + `[triggers] crons` ใน `worker/wrangler.toml` (มีตัวอย่างคอมเมนต์ไว้แล้ว) → `npx wrangler secret put VAPID_PRIVATE_KEY` → ใส่ public key เดียวกันที่ `TT_PUSH.vapidKey` ใน `js/timetable.js` → `npx wrangler deploy` แล้ว deploy เว็บ (**private key ห้ามอยู่ในไฟล์/คอมมิต**)
- **เวลา cron เป็น UTC**: `* 0-10 * * 1-5` = ทุกนาที 07:00–17:59 น. เวลาไทย จ.–ศ. · แผนฟรีของ KV ให้ **write + delete + list รวมกัน 1,000 ครั้ง/วัน** และ read 100,000 ครั้ง/วัน · cron ทุกนาทีแค่ `get` คีย์ดัชนี `idx` (read) แล้ว `list` เฉพาะนาทีที่มีคนต้องแจ้งจริง (~10–15 ครั้ง/วัน) · ดัชนีสแกนสร้างใหม่วันละครั้งจากทุกเครื่อง (list 1 + write 1) และเติมทันทีเมื่อมีเวลาใหม่ถูกซิงก์เข้ามา · `/push/sync` ที่ข้อมูลเดิมไม่เขียน KV (เทียบฝั่ง worker + แอปจำ hash ไว้ ส่งใหม่เมื่อตารางเปลี่ยนหรือครบ 7 วันเพื่อต่ออายุ TTL 60 วัน) → โควตา write/list ทั้งวันใช้หลักสิบครั้ง ขยายช่วงเวลา cron ได้ (ผลคือ read เพิ่มนาทีละ 1 ครั้งเท่านั้น) · เทสต์ `npm run test:push` จำลอง cron 660 นาที + 5 เครื่อง แล้วนับโควตาจริงให้
- **ข้อจำกัด**: ส่งตรงนาทีเท่านั้น (ไม่เก็บประวัติส่งซ้ำ) ถ้า cron พลาดนาทีนั้นจะไม่เตือนคาบนั้น · TTL 4 นาที (เครื่องออฟไลน์เกินนั้นไม่ได้รับ เพราะคาบเริ่มไปแล้ว) · **iPhone/iPad** รับได้เฉพาะแอปที่ "เพิ่มลงหน้าจอโฮม" (iOS 16.4+) — การ์ดจะบอกวิธีให้ · Worker ยอมส่งเฉพาะ endpoint ของ push service จริง (FCM/Mozilla/Apple/Windows) กันถูกใช้ยิงที่อื่น
- **ความเป็นส่วนตัว**: ที่เก็บในเซิร์ฟเวอร์คือ subscription + ชื่อวิชา/ห้อง/เวลาเริ่มคาบของเครื่องนั้น ไม่มีคะแนน/ข้อมูลนักเรียน · ปุ่ม "ปิดแจ้งเตือน" ลบทั้งฝั่งเครื่องและเซิร์ฟเวอร์ · (ยังไม่ได้ผูกกับปุ่ม "ลบข้อมูลของฉัน" ใน `js/privacy.js` — ข้อมูลฝั่ง KV จะหมดอายุเองใน 60 วัน)
- เทสต์: `npm run test:push` (ถอดรหัส RFC 8291 แยกจากฝั่งเข้ารหัส · ตรวจลายเซ็น VAPID · sync/unsubscribe · cron ตามนาที/วัน)
### อบรม / เกียรติบัตร / รางวัล

- แท็บที่ 3 ในหน้าข้อมูลส่วนตัว · เลือกปีการศึกษา + กรองประเภท · สรุปชั่วโมงอบรมรวม/จำนวนต่อประเภทของปีนั้น · ปีการศึกษาของแต่ละรายการคำนวณจากวันที่ (`recAcadYear`: พ.ค.–ธ.ค. = ปีนั้น, ม.ค.–เม.ย. = ปีก่อนหน้า)
- รูป: **รูปย่อ ~320px (WebP/JPEG ≤ ~45 KB) เก็บในเอกสาร** `thumb` → รายการดูได้ออฟไลน์ · **ต้นฉบับอยู่ใน Storage** (`file.path`) เปิดดูเมื่อกดรายการ (รูปสลับจากรูปย่อเป็นภาพเต็ม · PDF เปิดแท็บใหม่) · รูปใหญ่เกิน 8 MB ย่อด้านยาวเหลือ 2600px ก่อนอัปโหลด · HEIC ทำรูปย่อไม่ได้ (แนบเฉพาะต้นฉบับ)
- Storage SDK โหลดแบบ lazy ตอนอัปโหลด/ดูต้นฉบับครั้งแรก (`recStorage()`) · ออฟไลน์อัปโหลดไม่ได้: รายการ + รูปย่อยังบันทึกเข้าคิว Firestore แต่ไฟล์ต้นฉบับต้องแนบใหม่ตอนออนไลน์ (แก้ไขรายการ → เลือกไฟล์)
- ลบรายการมี "เลิกทำ" · ไฟล์ใน Storage ลบหลังพ้น 7 วินาที (ถ้าปิดแท็บก่อนครบ จะมีไฟล์ค้างโดยไม่มีรายการ) · เปลี่ยนไฟล์ = ลบไฟล์เก่าหลังบันทึกสำเร็จ
- ส่งออกข้อมูลของฉันรวม `records` (รูปย่อ + ชื่อ/path ไฟล์ — ไม่รวมไฟล์ต้นฉบับ) · ลบบัญชีลบไฟล์ใน Storage ก่อน (พลาด = หยุด ไม่ลบบัญชี)
- **ต้อง deploy ทั้ง `firestore.rules` และ `storage.rules` ก่อนใช้งาน**

### ฟอร์ม PA และผู้ช่วย AI

- **ระบบเอกสาร (`js/doc-system.js`)**: state ของหน้า (`tab/view/docId/doc/list/seq…`) และชื่อ collection ไม่ได้เป็น global เดี่ยวอีกต่อไป — แต่ละระบบ (ตอนนี้มี `pa` และ `idp`) ลงทะเบียน config ของตัวเองด้วย `registerDocSystem(config)` แล้วได้ `sys = { config, state, rptState, col(kind, uid) }` ของตัวเอง
  - โค้ดในไฟล์ PA เขียน `const sys = docSystem();` **ครั้งเดียวที่บรรทัดแรกของฟังก์ชัน** แล้วใช้ `sys.state.xxx` · `sys.config.xxx` · `sys.col('agreements', uid)` — ห้ามเรียก `docSystem()` ซ้ำหลัง `await` (ให้ถือ `sys` ตัวเดิม ไม่งั้นงานที่ค้างอยู่จะไปเขียน state ของอีกระบบถ้าผู้ใช้สลับหน้ากลางคัน) · ส่ง `sys` ต่อให้ `docStale(view, seq, sys)`
  - จุดเข้าของหน้าเรียก `docActivate('pa')` · โค้ดนอกกลุ่มไฟล์ (เช่น `app.js`) อ้างด้วย id: `docSystem('pa')`
  - ชื่อ collection อยู่ที่ `PA_CONFIG.collections` ที่เดียว (ต้องตรง `firestore.rules`) · `tests/pa-config.test.js` ตรวจว่าไม่มี `PAState`/`PARptState`/`PA_CONFIG`/ชื่อ `pa_*` ตรงๆ หลุดออกนอก `pa-config.js`
  - **ตัวเรนเดอร์ของแท็บไม่ได้ผูกกับ PA แล้ว**: `docRenderTab()` ใน `doc-shell.js` เลือกจาก `ui.tabs[รหัสแท็บ]` (หรือ `ui.tabs.default`) ที่แต่ละระบบลงทะเบียนเองด้วย `registerDocUi` — PA ลงทะเบียน `report` · `rpt` · `rptprev` + default, ID-Plan ลงทะเบียน `preview` + default
  - ที่ยังเป็นของ PA เฉพาะ (ระบบใหม่ไม่ต้องแตะ): id ช่องฟอร์มและ HTML ของฟอร์ม PA · การอ่าน `records` ใน `parptLoadRecordsForYear` (`js/pa-rpt.js`)
  - ความคิดเห็นหัวไฟล์ `js/doc-system.js` ยังอ้างชื่อ `PAState` / `PA_CONFIG` เป็นตัวอย่างประวัติ — ไม่กระทบการทำงาน
- `js/pa.js` ฟอร์มตามแบบ PA 1/ส ของ สพฐ. (ส่วนที่ 1: ภาระงาน + งานตามมาตรฐานตำแหน่ง 15 ข้อ · ส่วนที่ 2: ประเด็นท้าทาย) · `js/pa-report.js` ตัวอย่างและพิมพ์/บันทึก PDF
- **ผู้ช่วย AI แยกเป็น 3 ชั้น**: `js/badwork-ai-config.js` (ค่าร่วมทุกระบบ) · `js/badwork-ai.js` (แกน — ไม่รู้จัก PA ใช้ได้กับทุกระบบเอกสาร อ่านผ่าน `sys` ที่ถือไว้ + ตัวต่อที่ลงทะเบียนด้วย `registerDocAi('<id>', adapter)`) · `js/pa-ai.js` (ตัวต่อของ PA) · สัญญาของตัวต่อ (เมธอด/ข้อความที่ต้องมี) เขียนไว้ที่หัว `js/badwork-ai.js` และ `registerDocAi` ตรวจความครบให้ · `tests/pa-config.test.js` มีระบบจำลองที่สองยืนยันว่าใช้แกนเดียวกันโดยไม่ปนกับ PA และตรวจว่าแกนไม่มีชื่อ/ข้อความของ PA
  - **ชื่อของผู้ช่วย AI เป็นชื่อกลาง**: class/id/data-attribute ขึ้นต้น `doc-ai-` (เช่น `.doc-ai-top` · `.doc-ai-row` · `#doc-ai-model` · `data-doc-ai="<act>"`) สไตล์อยู่ที่หมวด "ผู้ช่วย AI" ใน `css/style.css` · ช่องติ๊กใช้ `.doc-check` / `.doc-checks` ร่วมกับฟอร์ม PA — ระบบใหม่ใช้ชุดเดียวกัน ไม่ต้องเขียน CSS เพิ่ม · คีย์ localStorage ร่วมทุกระบบคือ `doc-ai-model-v1` · `doc-ai-consent-v2` (ตั้งที่ `js/badwork-ai-config.js`) — ชื่อเดิม `pa-ai-model-v1` · `pa-ai-consent-v2` อยู่ใน `legacyStorageKeys` แกนย้ายค่าให้ผู้ใช้เดิมเองครั้งแรกที่อ่าน (ไม่ลบคีย์เดิม) · ห้ามเปลี่ยนชื่อคีย์โดยไม่ใส่คู่ชื่อเดิมใน `legacyStorageKeys` เพราะผู้ใช้เดิมจะเสียรุ่นที่เลือก/ความยินยอม · คีย์สำรองบริบทเป็นของแต่ละระบบ (PA ใช้ `pa-ai-ctx-v1` ที่ `PA_CONFIG.ai.storageKeys.ctx`) · `tests/pa-config.test.js` ตรวจว่าไม่มี `pa-ai-*` เหลือในแกน/ตัวต่อ/CSS, class ในโค้ดตรงกับ selector ใน CSS ทั้งสองทิศ และตัวย้ายคีย์ทำงาน
- `js/badwork-ai.js` เรียก Gemini REST ผ่านพร็อกซีของเรา (`BADWORK_AI_CONFIG.proxyUrl` → `worker/worker.js` บน Cloudflare) · แนบ Firebase ID token ให้พร็อกซีตรวจ · **คีย์ Gemini อยู่เป็น secret ที่เซิร์ฟเวอร์ ไม่อยู่ในโค้ดหน้าเว็บ** (`BADWORK_AI_CONFIG.apiKey` ต้องว่างเสมอ — `tests/pa-config.test.js` ตรวจ) · ไม่โหลด SDK เพิ่ม ใช้ `fetch` · ชื่อรุ่นแก้ที่ `BADWORK_AI_CONFIG.model` (รายชื่อที่เลือกได้อยู่ที่ `BADWORK_AI_CONFIG.models`) ใน `js/badwork-ai-config.js` · รุ่นที่ผู้ใช้เลือกใช้ร่วมทุกระบบ · โหมดตรง (ใส่ `apiKey` ในหน้าเว็บ) ยังมีในโค้ดแต่ไม่แนะนำ
- ปุ่มบนสุดร่างเฉพาะส่วนที่ 2 ที่ว่าง (1 คำขอ) · งานข้อ 1.1–3.3 ใช้ปุ่มใต้แต่ละข้อ (ข้อละ 4 ช่อง) · ไม่เขียนทับช่องที่กรอกแล้ว · ข้อความที่ AI เสนอแสดงในหน้าต่างให้ตรวจก่อนใช้ ไม่บันทึกอัตโนมัติ
- ประหยัดโควต้า: คำแนะนำช่องงานอยู่ที่ `PA_CONFIG.ai.prompts.workHints` (ส่งครั้งเดียวต่อคำขอ) · จำกัดความยาวเป็นตัวอักษรใน `workHints` / `PA_CONFIG.ai.prompts.part2` · อย่าเพิ่มปุ่มที่ยิงหลายสิบช่องในคำขอเดียว
- ข้อความผู้ใช้ส่งไปประมวลผลที่ Google · ต้องมีหน้าต่างขอความยินยอมก่อนใช้ครั้งแรก (คีย์ `BADWORK_AI_CONFIG.storageKeys.consent` — **ยินยอมครั้งเดียวมีผลทุกระบบ** จึงถ้าระบบใหม่ส่งข้อมูลประเภทใหม่ให้ AI ต้องเพิ่มเลขเวอร์ชันท้ายคีย์ (v2 → v3) ให้ทุกคนยินยอมใหม่) · ห้ามกรอกชื่อ/ข้อมูลที่ระบุตัวนักเรียนลงในช่อง

### พิมพ์ / บันทึกเป็น PDF (ตัวช่วยกลางใน `js/doc-shell.js`)

- **ห้ามเขียน `window.open` + รอฟอนต์ + `print()` เองในไฟล์ของระบบ** — ใช้ตัวช่วยกลาง (เดิมคัดลอกกัน 3 ที่ แก้ที่หนึ่งแล้วอีกที่ไม่ตาม) · `tests/doc-print.test.js` ตรวจว่าไม่มี `window.open(` / `fonts.load(` นอก `doc-shell.js` และมี `.print()` เฉพาะ `idp.js`
- `docPrintWindow({ title, css, html, fonts?, page? })` — เปิดหน้าต่างใหม่ → เขียนเอกสาร → รอฟอนต์ → สั่งพิมพ์ (ผู้ใช้เลือก "บันทึกเป็น PDF" ในหน้าต่างพิมพ์)
  - `html` เป็นสตริง **หรือฟังก์ชัน (async ได้)** ที่คืนสตริง — ถ้าต้องโหลดข้อมูลก่อนพิมพ์ (เช่นภาคผนวกของรายงานผล) ให้ใส่เป็นฟังก์ชัน: `window.open` ถูกเรียกก่อน `await` เสมอ ไม่งั้นเบราว์เซอร์มองว่าไม่ได้มาจากการคลิกแล้วบล็อก pop-up · ฟังก์ชันพัง = ปิดหน้าต่างว่างแล้วโยน error ต่อ
  - `css` = สไตล์ของแบบ (เช่น `PA1_CSS`) · `page` = กฎ `@page` (ค่าเริ่มต้น `DOC_PAGE_A4` = A4 ขอบ 16/14 มม. แบบ PA) · `fonts` = รายการฟอนต์ที่ต้องรอ (ค่าเริ่มต้น `DOC_FONT_SPECS` = ปกติ+หนา · PA ข้อตกลงเพิ่มตัวเอียง)
  - ไม่มี `document.fonts` → หน่วง 600 มิลลิวินาทีแทน · pop-up ถูกบล็อก → แจ้งผู้ใช้และคืน `null`
- `docWaitFonts(doc, specs?, maxMs?)` — รอฟอนต์ของเอกสาร `doc` (ไม่เกิน `maxMs` ค่าเริ่มต้น 2.5 วินาที · ไม่ reject) คืน `true` = มี font API และรอแล้ว · ใช้ก่อนวัดความสูง/ตัดหน้า เพราะความสูงแถวขึ้นกับฟอนต์
- **ID-Plan ไม่ใช้ `docPrintWindow`** — พิมพ์ผ่าน iframe (`frame.contentWindow.print()`) เพราะใช้ named `@page` แนวตั้ง/แนวนอนในไฟล์เดียว · ใช้ร่วมกับระบบอื่นแค่ `docWaitFonts` และตัวตัดหน้า/ย่อกระดาษกลาง (`docPaginate` · `docFitSheets` ด้านล่าง) · ระบบใหม่ที่เป็นหน้ากระดาษเดียวแนวเดียวใช้ `docPrintWindow` ได้เลย
- วิธีตัดหน้า/ย่อกระดาษรวมเป็นแบบเดียวแล้ว (ดู "แผ่นกระดาษตัวอย่าง" ด้านล่าง) — `idpPaginate` · `idpFitPaper` · `docFitPaper` (`--fit-zoom`) ถูกยกเลิกหมด

### หน้า "ตัวอย่าง / พิมพ์" (โครงกลางใน `js/doc-shell.js`)

- **ทุกระบบวาดหน้าตัวอย่างด้วย `docRenderPreview({...})`** — แถบเลือกเอกสาร · ปุ่มแก้ไข/พิมพ์ · ข้อความแนะนำ · สถานะว่าง · การ์ดโหลดไม่สำเร็จ · ตรวจ "สลับแท็บแล้วไม่วาดทับ" อยู่ที่เดียว (เดิม PA · รายงานผล · ID-Plan เขียนซ้ำคนละชุด) · ผู้เรียกบอกแค่ข้อมูลและตัวจัดการ — ดูรายการตัวเลือกที่หัวฟังก์ชัน · ตัวอย่างการใช้: ท้าย `renderPAReportView` (`js/pa-report.js`) และ `idpRenderPreviewView` (`js/idp.js`)
  - `load()` คืน `{ items: [{id, label}], pickId, …}` (ต้องไม่เขียน state — ใช้ `shown(ctx)` ที่โครงกลางเรียกหลังตรวจแล้วว่ายังอยู่หน้านี้) · `items` ว่าง = สถานะว่าง · `load` โยน error = การ์ดแจ้ง
  - **`sheets(ctx)` = กระดาษตัวอย่าง ทุกระบบหน้าตาเหมือนกัน**: iframe พื้นเทา + แผ่น A4 แยกหน้า (เงา · ป้าย "หน้า n / N · ขนาด") ย่อพอดีความกว้างจอ · คืน `{ html(), specs, bodyClass, keep, breakSel, kindOf?, fonts? }` — `html()` คืนเอกสารเต็มสำหรับ `srcdoc` (ห่อด้วย `docSheetsHtml(css, bodyHtml)` ที่ใส่ `#doc-src` ต้นฉบับ + `#doc-paper` แผ่นกระดาษ + CSS แผ่นกลาง `DOC_PAPER_CSS`) · `specs` = `{ ชนิดแผ่น: { w, h, pad:[บน,ขวา,ล่าง,ซ้าย], label } }` หน่วยมม. **ต้องตรงกับ `@page` ตอนพิมพ์ของระบบนั้น** (PA ใช้ `DOC_SHEET_A4` = `DOC_PAGE_A4` · ID-Plan ใช้ `IDP_SHEET`; เทสต์ตรวจ) · `keep` = selector หัวข้อที่ห้ามถูกทิ้งท้ายแผ่น · `breakSel` = ตัวบังคับขึ้นหน้าใหม่ (`.p1-break`) · `kindOf(section)` เลือกแนวตั้ง/แนวนอนต่อ `<section>`
  - `docPaginate` ตัดต้นฉบับทีละบล็อก · ตารางแบ่งทีละแถว ซ้ำ `colgroup` + หัวตาราง ทุกแผ่น · แถวหัวกลุ่ม `tr.grp` ไม่ถูกทิ้งท้ายแผ่น · `<style>` ในต้นฉบับไม่ถูกคัดลอก · ต้องเรียกหลังฟอนต์/รูปโหลด (โครงกลางรอให้เอง: `docWaitFonts` + `docWaitImages`) · `docFitSheets` ย่อด้วย `--doc-zoom` และปรับความสูง iframe — ตัดหน้า/ย่อซ้ำตอนปรับขนาดหน้าต่าง (`docWatchResize` ถอด listener เองเมื่อสลับแท็บ/ออกจากหน้า) · **ตัวพิมพ์จริงยังเป็นตัวตัดสิน** ตัวอย่างบนจอคือการประมาณจากเลย์เอาต์ของเบราว์เซอร์ที่เปิดอยู่
  - `docRenderPreview` ไม่รอการตัดหน้า (iframe/ฟอนต์/รูปใช้เวลา) — แถบแสดงทันที กระดาษตามมา · `mount(view, ctx)` เรียกหลังวาดแถบ (async ได้ และโครงกลางรอจนจบ) · ปุ่มพิมพ์ของ ID-Plan ใช้ `view.querySelector('.doc-preview-frame')`
  - **สไตล์แถบตัวอย่างอยู่ที่ `css/style.css` (`.doc-preview-*`) · สไตล์แผ่นกระดาษอยู่ใน iframe (`DOC_PAPER_CSS` ใน `js/doc-shell.js`) — ห้ามฝัง `<style>` สไตล์แถบ/กระดาษในไฟล์ระบบ** · `tests/doc-preview.test.js` ตรวจ · ห้ามตั้ง `el.style.zoom` / ฟัง `resize` / เขียนตัวตัดหน้าเองในไฟล์ระบบ (ใช้ `docPaginate` · `docFitSheets` · `docWatchResize`)
- id ของปุ่ม/ช่องเลือกเปลี่ยนเป็นคลาสกลาง: `.doc-preview-select` · `.doc-preview-edit` · `.doc-preview-print` · `.doc-preview-goto` (เดิม `#parp-select` · `.parp-print` · `#idp-prev-select` · `#idp-print-btn` …) — โค้ด/เทสต์ที่อ้างชื่อเดิมต้องแก้
- **golden ของ PA เปลี่ยนโดยตั้งใจ 3 จุด** (`ui.reportTab` · `ui.rptPreview` · `ui.tabs` ใน `tests/pa-golden.json`) เพราะกระดาษของแท็บตัวอย่างเปลี่ยนจาก HTML แทรกในหน้า (`.doc-paper`) เป็น iframe `srcdoc` — ตรวจด้วย `PA_DUMP` เทียบก่อน/หลังแล้ว: เอกสารใน `#doc-src` เหมือนเดิมทุกตัวอักษร (ต่างแค่การ serialize `<rect/>` ของกล่องติ๊กใน `srcdoc`) · แถบ/ข้อความแนะนำ/กล่อง "ข้อมูลแบบเดิม" เหมือนเดิม

### เพิ่มระบบเอกสารใหม่ (ตัวอย่างจริง: ID-Plan = ระบบที่สอง · ระบบแรกคือ PA)
**วิธีเร็ว: ใช้คำสั่งสร้างให้ (แนะนำ)**
```
node tools/new-doc-system.js <id> "<ชื่อระบบ>"        # เช่น node tools/new-doc-system.js tra "แผนการอบรม"
node tools/new-doc-system.js <id> "<ชื่อระบบ>" --dry-run   # ดูว่าจะสร้าง/แก้อะไรบ้าง โดยยังไม่เขียนไฟล์
```
- `id` = a–z/0–9 ยาว 2–12 ตัว ขึ้นต้นด้วยตัวอักษร (เป็นทั้งชื่อไฟล์ · ขึ้นต้นชื่อฟังก์ชัน `<id>RenderFormView` · route `<id>-page` · collection `<id>_docs`) — ชนกับของเดิมหรือขึ้นต้นเหมือน `doc`/`pa` สคริปต์จะหยุดก่อนแตะไฟล์ใด ๆ
- สร้างจาก `tools/templates/` (ลอกรูปแบบจาก `idp-*.js`): `js/<id>-config.js` · `js/<id>.js` · `js/<id>-ai.js` · `tests/<id>.test.js` แล้วแก้ไฟล์เดิมตามข้อ 3–5 ด้านล่างให้ครบ (`utils.js` · `app.js` รวมไทล์เมนูมือถือ · `index.html` · `sw.js` พร้อมเพิ่มเลข `VERSION` · `firestore.rules`) และเพิ่มสคริปต์ `test:<id>` ใน `package.json`
- ตรวจต่อให้เอง: `node --check` ไฟล์ที่สร้าง · `check-sw` · `check-inline` — ไม่ผ่านจะแจ้งและ exit 1
- ได้ระบบโครงเปล่าที่ใช้งานได้ (รายการ · ฟอร์ม · ตัวอย่าง/พิมพ์ · ปุ่ม AI) — **งานที่เหลือต้องทำเอง**: แก้ `js/<id>.js` (`Normalize` · `Collect` · `RenderFormView` · `BuildPreviewHtml`) ให้เป็นฟอร์ม/หน้าพิมพ์จริงของเอกสาร · แก้ `prompts` ใน `js/<id>-config.js` และ `<id>AiSpecs` ใน `js/<id>-ai.js` · เปลี่ยนไอคอนเมนูถ้าต้องการ · เพิ่มเทสต์ของช่องจริงใน `tests/<id>.test.js`
- เทสต์ jsdom ต้องมี `node_modules`: `npm install && npm run test:<id>` แล้วรัน `npm run test:pa` ยืนยันว่าระบบเดิมไม่กระทบ
- ไม่ต้องการผู้ช่วย AI: ลบ `js/<id>-ai.js` แล้วเอา `'<id>-ai'` ออกจาก `LAZY_MODULES`/`LAZY_BUNDLES` (`utils.js`) และ `PRECACHE` (`sw.js`) (และตัดส่วน AI ออกจาก `tests/<id>.test.js`)

**ขั้นตอนที่คำสั่งทำให้ (อ้างอิง — ทำมือเมื่อสคริปต์หาจุดแก้ไม่เจอ):**
ไฟล์ที่ต้องสร้าง/แก้ (ลอกรูปแบบจาก `idp-*.js`): `js/<id>-config.js` · `js/<id>.js` · `js/<id>-ai.js` (ไม่บังคับ) · `utils.js` · `app.js` · `index.html` · `sw.js` · `firestore.rules` · `tests/`
ส่วนกลาง (ไม่ต้องแก้): `js/doc-system.js` (ทะเบียนระบบ · state · collection) และ `js/doc-shell.js` (โครงหน้า · แท็บ · ตัวช่วยร่วม)
1. สร้าง `js/<id>-config.js` — config (`id` · `title` · `collections` · `tabs` · …) แล้วท้ายไฟล์เรียก `registerDocSystem(CONFIG)`
2. สร้างไฟล์ UI ของระบบ (ฟอร์ม/รายการ/พิมพ์) แล้วท้ายไฟล์เรียก `registerDocUi('<id>', { tabs: { <แท็บ>: sys => …, default: sys => … }, beforeLeave(sys) {…} })` (ดูตัวอย่างท้าย `js/pa.js`) · ปุ่มพิมพ์เรียก `docPrintWindow(...)` (ดูหัวข้อ "พิมพ์ / บันทึกเป็น PDF" ด้านบน) — ไม่เขียน `window.open`/รอฟอนต์เอง · แท็บตัวอย่างเรียก `docRenderPreview(...)` (ดูหัวข้อ "หน้า ตัวอย่าง / พิมพ์") — ไม่เขียนแถบเลือก/ปุ่ม/สถานะว่างเอง
3. `js/utils.js`: เพิ่มไฟล์ใน `LAZY_MODULES` + กลุ่มใหม่ใน `LAZY_BUNDLES` (ลำดับ `doc-system` → `doc-shell` → config → UI) และใส่ config ใน `docConfigs` (ให้ privacy.js ส่งออก/ลบข้อมูลของระบบนี้)
4. `app.js`: เพิ่ม `ROUTE_MODULES['<id>-page'] = LAZY_BUNDLES.<id>` และ `renderRoute` → `return renderDocPage('<id>')` (ต้อง `return`) และเพิ่ม `'<id>-page'` ในอาร์เรย์ `[...].forEach(addTile)` (ไทล์เมนู "เพิ่มเติม" บนมือถือ — ไม่ใส่ = ระบบใหม่ไม่ขึ้นบนมือถือ) · `index.html`: ปุ่มเมนู `<button class="nav-item" data-route="<id>-page" data-tip="…">` (ดู `idp-page`) — ต้องวางไว้ในกลุ่มเมนูเดียวกับ `pa-page` / `idp-page`
5. `sw.js`: เพิ่มไฟล์ใน PRECACHE (เลข VERSION ขึ้นเองตอน `npm run build` · รัน `npm run check:sw`) · `firestore.rules`: เพิ่ม collection ใหม่ใต้ `users/{uid}/`
6. ผู้ช่วย AI (ไม่บังคับ): ไม่ต้องแก้ `js/badwork-ai.js` / `js/badwork-ai-config.js` — สร้าง `js/<id>-ai.js` ท้ายไฟล์เรียก `registerDocAi('<id>', { systemPrompt, task, context, scope, guide, itemHeading, copy, ctxBody, ctxStorageKey, docRef, slots, resolve })` (ดูตัวอย่าง `js/pa-ai.js`) · ธรรมเนียมเฉพาะระบบในหน้าต่างตรวจทานใส่ที่ `copy.reviewNote` (หมายเหตุสั้นๆ) และ `copy.placeholder = { mark, toast }` (ถ้าพร้อต์ให้ AI ใส่เครื่องหมายแทนค่าที่ผู้ใช้ต้องกรอกเอง) — ไม่บังคับ ไม่ใส่ = แกนไม่แสดง/ไม่ตรวจ · ใน config ของระบบต้องมี `aiCtx = { fields, maxLen, idPrefix }` (idPrefix ไม่ซ้ำระบบอื่น) และ `ai.storageKeys.ctx` ไม่ซ้ำระบบอื่น · ฟังก์ชันบันทึกเอกสารต้องตัดคีย์ที่ขึ้นต้น `_` · ใส่ไฟล์ใน `LAZY_MODULES`/`LAZY_BUNDLES` หลัง `badwork-ai` และ `sw.js` PRECACHE · ฟอร์มเรียก `badworkAiMount(view, form, sys)` ท้ายการวาด
7. เทสต์: ดูตัวอย่างระบบจำลอง `idp` และ `mock` ใน `tests/pa-config.test.js` (ทะเบียน/state แยกกัน · แกน AI ร่วม)

### ปุ่ม/ท่าย้อนกลับของระบบ (`js/nav-history.js`)
- `navigate()` และ `openCourse()` เรียก `NavHistory.record(...)` → ปุ่ม Back / ปัดย้อนกลับของ Android และ Safari ถอยไปหน้าก่อนหน้าในแอป (ไม่ออกจากแอป) · หน้าแรกของเซสชันใช้ `replaceState` จึงกด Back ที่หน้าแรกแล้วออกจากแอปตามปกติ
- `openModal()` เปิด "ชั้น" ใหม่ในประวัติ: กดย้อนกลับขณะมีป๊อปอัป = ปิดป๊อปอัป · ปิดด้วย `closeModal()` จะถอด entry ของชั้นให้ · สร้างชั้นใหม่ที่อื่นด้วย `NavHistory.layer(onBack)` แล้วเรียก `.release()` เมื่อปิดเอง
- `history.back()` เป็นอะซิงก์ → ถ้า `closeModal()` ตามด้วย `navigate()` ทันที การ push หน้าใหม่ต้องรอ จึงมีคิวใน `nav-history.js` อย่าเรียก `history.pushState` ตรงๆ จากที่อื่น
- ยังไม่ผูก: มุมมองฟอร์ม↔รายการใน PA, เมนูข้าง/แผ่น "เพิ่มเติม" บนมือถือ, หน้าแก้โครงสร้างคะแนน (`structureEditingCourseId`) — ย้อนกลับจากที่เหล่านี้จะถอยทั้งหน้า
- ตำแหน่งเลื่อน: เก็บตอนออกจากแต่ละ entry (`scrolls[idx]` ในหน่วยความจำของเซสชัน) แล้ว `NavHistory.applyScroll()` เลื่อนกลับเมื่อหน้าวาดเสร็จ (`drawRoute` ใน app.js และ `renderCourseShell` ใน courses.js) · ย้อนกลับ/เดินหน้า = ตำแหน่งเดิม, เปลี่ยนหน้าใหม่ = บนสุด · ตั้ง `history.scrollRestoration = 'manual'` เพื่อไม่ให้เบราว์เซอร์เลื่อนเองชนกัน · หน้าใหม่ที่ทำหน้าวาดเองต้องเรียก `applyScroll()` ตอนวาดเสร็จ
- เปลี่ยนหน้าตามทิศทาง: `NavHistory.direction()` ('fwd'/'back') → `playViewEnter()` ใส่ `.view-enter-fwd` (เข้าจากขวา) หรือ `.view-enter-back` (เข้าจากซ้าย) 24px/0.18 วินาที · iOS (`html.is-ios`) ย้อนกลับจางเข้าอย่างเดียว เพราะ Safari มีอนิเมชันปัดย้อนของระบบอยู่แล้ว · reduced-motion ปิดทั้งหมด
- ป๊อปอัปปิดแบบย่อ+จางออก ~0.15 วินาที (`.modal-backdrop.closing` ใน style.css · `MODAL_CLOSE_MS` ใน utils.js ต้องตรงกัน) แล้วค่อยลบ DOM — ปล่อยชั้นในประวัติทันทีตอนสั่งปิด · ผู้ใช้ตั้ง reduced-motion = ลบทันที · `openModal()` ซ้อนระหว่างปิดจะวาดทับทันที (ตัวจับเวลาของอันเก่าไม่ลบของใหม่)
- เทสต์: `npm run test:nav` (jsdom + history จริง) · เทสต์ในเบราว์เซอร์จริงต้องลองบน Android/iPhone เอง

### แคชวาดทันที (stale-while-revalidate) ของหน้ารายวิชา
- `cc.list` (แคชกลางใน dashboard.js) ใช้กับหน้า "รายวิชาของฉัน" · `cc.shell` (เอกสารวิชา + ห้อง) ใช้กับหัวหน้าวิชา — มีแคช = วาดทันทีโดยไม่รอ Firestore แล้วถามเซิร์ฟเวอร์เงียบๆ ตามหลัง; ถ้าข้อมูลต่างจริงค่อยวาดทับ (คงตำแหน่งเลื่อน · ไม่วาดทับขณะผู้ใช้กำลังพิมพ์หรือมีป๊อปอัปเปิดอยู่)
- `cc.shell` ถามซ้ำเมื่อแคชเก่ากว่า 15 วินาที (`COURSE_SHELL_RECHECK_MS`) กันสลับแท็บรัวๆ แล้วยิงซ้ำ · `invalidateCourseData()` ล้างทั้งสองแคชตามเดิม — เขียนข้อมูลวิชา/ห้องลง Firestore ที่ไหนต้องเรียกทุกครั้ง
- เทสต์: `npm run test:cache`

## ออฟไลน์ (Service Worker + แคช Firestore)

| ชั้น | ไฟล์ | หน้าที่ |
| --- | --- | --- |
| ตัวแอป (HTML/CSS/JS/ฟอนต์/Firebase SDK) | `sw.js`, `js/pwa.js` | เปิดแอปได้ตอนไม่มีเน็ต |
| ข้อมูล (คะแนน นักเรียน วิชา) | `js/firebase-config.js` | Firestore เก็บแคช + คิวเขียนใน IndexedDB |

- **คะแนนที่พิมพ์ตอนออฟไลน์** เข้าคิวในเครื่อง รอดแม้รีเฟรช/ปิดแท็บ แล้วส่งเองเมื่อกลับมาออนไลน์ (`enablePersistence({ synchronizeTabs: true })`) · สถานะอยู่ที่ global `FS_PERSISTENCE` (`'on'` / `'off'` / `'single-tab'`) ถ้าไม่ใช่ `'on'` (เช่น โหมดส่วนตัว) แอปจะเตือนว่า "ยังไม่ได้บันทึก"
- **สถานะในหน้าคะแนน** (`js/scores.js`): `กำลังบันทึก...` → `บันทึกในเครื่องแล้ว · รอซิงค์ N ช่อง` (ออฟไลน์หรือเซิร์ฟเวอร์เงียบเกิน 4 วินาที) → `บันทึกแล้ว` · ปิดหน้าตอนรอซิงค์ได้โดยไม่ถูกเตือน
- **เปิดแอปแล้วยังมีคิวค้าง**: Island แจ้ง "มีคะแนนที่บันทึกในเครื่องรอซิงค์" (`checkCarriedOverWrites`) แล้วแจ้ง "ซิงค์แล้ว" เมื่อหมดคิว
- **ออกจากระบบ** (`js/auth.js`): ถ้ามีคะแนนค้างคิวจะถามยืนยัน แล้วล้างแคชในเครื่อง (กันข้อมูลนักเรียนค้างบนเครื่องที่ใช้ร่วมกัน)
- ล็อกอินครั้งแรกหรือหลังออกจากระบบต้องมีเน็ต · อ่านออฟไลน์ได้เฉพาะวิชา/ห้องที่เคยเปิดไว้ตอนมีเน็ต

**แคชของ `sw.js`**: ไฟล์แอป = เน็ตก่อนแล้วถอยไปแคช (ไฟล์ไม่มี hash) · รูปใน `assets/` = แคชก่อนแล้วอัปเดตเบื้องหลัง · Firebase SDK/ฟอนต์ = แคชก่อน · **Firestore, Auth, สภาพอากาศ, Google Sign-In ไม่ผ่าน SW** · มีเวอร์ชันใหม่ = Island ขึ้น "มีเวอร์ชันใหม่ของแอป [อัปเดต]" ไม่รีโหลดเองกลางคัน

**กติกาโค้ด**
- ลืมแก้ `PRECACHE` หรือลืมรัน `npm run build` = หน้านั้นเปิดตอนออฟไลน์ไม่ได้
- **อย่า `await` การเขียน Firestore (`set/update/add/delete`) ในจุดที่บล็อกการแสดงหน้า** — ออฟไลน์ promise จะค้างจนเซิร์ฟเวอร์ตอบ ให้เรียกแล้วไม่ต้องรอ หรือใส่ `.catch()` (การอ่านไม่เป็นปัญหา)
- เรียก `invalidateCourseData()` **ทันทีที่สั่งเขียน** ไม่ใช่หลัง `await`
- ทดสอบจริง: DevTools → Application → Service Workers → ติ๊ก Offline แล้วรีเฟรช (ต้องรันผ่าน https หรือ localhost)

## โหลดสคริปต์แบบ lazy

ไฟล์ lazy ทั้งหมดอยู่ใน `LAZY_MODULES` (`js/utils.js`) — **ไม่อยู่ใน `index.html`** (ใน `index.html` โหลดแค่: firebase-config · island · nav-history · utils · auth · dashboard · courses · students · structure · scores · picker-pages · report-page · app · pwa) ได้แก่ `report.js`, `privacy.js`, `tools.js`, `profile.js`, `timetable.js`, `records.js` และกลุ่มระบบเอกสาร (`LAZY_BUNDLES.pa` · `LAZY_BUNDLES.idp` · `LAZY_BUNDLES.docConfigs`) — โหลดครั้งแรกที่ใช้ผ่าน `loadModule(name)` (`LAZY_MODULES` ใน `js/utils.js`) เป็น `<script>` ธรรมดา จึงใช้ฟังก์ชัน global ร่วมกับไฟล์อื่นได้

| ไฟล์ | โหลดเมื่อ |
| --- | --- |
| `report.js` | เข้าหน้ารายงาน หรือเปิดแท็บรายงานในวิชา (`ROUTE_MODULES` ใน `app.js`, `renderCourseShell()`) |
| `tools.js` | เข้าหน้าเครื่องมือ |
| `privacy.js` | กดส่งออก/ลบข้อมูลในหน้าตั้งค่า |
| `profile.js` | กดไอคอนบัญชีมุมซ้ายล่าง |
| `timetable.js` | เปิดแท็บตารางสอน หรือเปิดหน้าแรก (วิดเจ็ต) |
| `records.js` | เปิดแท็บอบรม/เกียรติบัตร/รางวัล |
| กลุ่ม `pa` | เข้าหน้า Personal Agreement (`ROUTE_MODULES['pa-page']` = `LAZY_BUNDLES.pa`) |
| กลุ่ม `idp` | เข้าหน้า ID-Plan (`ROUTE_MODULES['idp-page']` = `LAZY_BUNDLES.idp`) |
| กลุ่ม `docConfigs` | ส่งออก/ลบข้อมูลของฉัน (`privacy.js` อ่านชื่อ collection ของทุกระบบเอกสาร) |

- ไฟล์อื่นเรียกฟังก์ชันในนี้ต้อง `await loadModule('ชื่อ')` ก่อนเสมอ (เรียกซ้ำปลอดภัย)
- เพิ่มไฟล์ lazy ใหม่ = ใส่ใน `LAZY_MODULES` ห้ามใส่ `<script>` ใน `index.html` · ไฟล์ที่ต้องโหลดเป็นชุด (ระบบเอกสาร) ใส่ลำดับใน `LAZY_BUNDLES` แล้วโหลดด้วย `loadModules()`
- `navigate()` เช็ก `AppState.currentRoute` หลังโหลด ผู้ใช้ไปหน้าอื่นระหว่างรอจะไม่ถูกวาดทับ

## แคชข้อมูลรายวิชา

`loadCoursesWithGrades()` (`js/dashboard.js`) เก็บผลใน `AppState.courseDataCache` อายุ 5 นาที และโหลดวิชา/ห้องแบบขนาน · ใช้ร่วมกับหน้ารายงาน

ทุกครั้งที่เขียนข้อมูลวิชา/ห้อง/นักเรียน/คะแนน/โครงสร้าง/เกณฑ์เกรด ให้เรียก `invalidateCourseData(courseId)` (ล้างเฉพาะวิชา) หรือ `invalidateCourseData()` (ล้างทั้งหมด เมื่อรายการวิชาเปลี่ยน เช่น สร้าง/เก็บเข้าคลัง/ลบ) · บังคับโหลดใหม่ `loadCoursesWithGrades({ force: true })`

## กติกาคะแนน/เกรด

- ผลรวมคะแนนต้องผ่าน `roundScore()` (`js/utils.js`) เสมอ · `calcGrade()` ปัดให้แล้ว — กันทศนิยมลอยตัวทำให้เกรดผิดที่ขอบเกณฑ์ (เช่น 50 เป็น 49.99999999999999)
- ช่องคะแนนว่าง = ไม่มีฟิลด์ในฐานข้อมูล (ไม่ใช่ 0) แยก "ยังไม่กรอก" จาก "ได้ 0" · ล้างช่องลบฟิลด์ด้วย `FieldValue.delete()`
- คะแนนเกินคะแนนเต็มถูกปรับเป็นคะแนนเต็มทั้งตอนพิมพ์และวาง (ให้โบนัสโดยเพิ่มคะแนนเต็มที่หน้าโครงสร้างวิชา)
- วางจาก Excel: `parseDelimitedText(text, { keepBlank: true })` คงตำแหน่งแถว/ช่อง · ช่องว่าง = ล้างช่อง · ข้อความที่ไม่ใช่ตัวเลขถูกข้าม · รองรับ CSV ที่ครอบช่องด้วย `"..."`
- บันทึกพลาดลองซ้ำอัตโนมัติ 4 ครั้ง แล้วแสดง "บันทึกไม่สำเร็จ N ช่อง — แตะเพื่อลองใหม่" และเตือนก่อนปิดหน้า

## บันทึกการลดขนาด (2026-10-08)

- ลบรูป `assets/banner*.webp` (ซ้ำกับ `head-cat*.webp` ทุกไฟล์ และโค้ดไม่ได้เรียกใช้) และ `js/score-logic.test.js` (ฉบับเก่า — ใช้ `tests/score-logic.test.js`)
- กลุ่มหน้า PA (`doc-system.js`, `pa-config.js`, `pa.js`, `badwork-ai-config.js`, `badwork-ai.js`, `pa-ai.js`, `pa-report.js`, `pa-rpt.js`) ย้ายเป็น lazy: `LAZY_MODULES` + `LAZY_BUNDLES.pa` ใน `js/utils.js` โหลดตามลำดับด้วย `loadModules()` — ลด JS ตอนเปิดแอป ~174 KB (ยังอยู่ใน `PRECACHE` ออฟไลน์ได้เหมือนเดิม)
- ลบ CSS variable ที่ไม่มีใครใช้ 32 ตัว, คลาสที่ไม่มีใครใช้ 9 คลาส, ยุบ `--font-modern` เป็น `--font-head`
  (`--bgp-*` ถูกลบแล้วตอนถอดระบบธีมที่ผู้ใช้สร้างเอง 2026-12-02 — ดูบันทึกท้ายไฟล์)
- โลโก้ในหน้าแอปใช้ `assets/icons/logo-128.webp` (PNG 192/512 ยังอยู่สำหรับ manifest / iOS)
- `css/style.min.css` ถูกสร้างใหม่ด้วยสคริปต์ชั่วคราว (ผลเทียบกับ `style.css` ทีละ declaration ตรงกันทุกค่า) แต่ไม่ได้ผ่าน csso — **รัน `./build-css.sh` หนึ่งครั้งเพื่อให้ `--check` ผ่านและ commit ไฟล์ .min ที่ได้**
- (เดิม `badwork-ai.js` โหลด Firebase AI Logic SDK ด้วย `import()` — เลิกใช้แล้ว ตอนนี้เรียกผ่านพร็อกซีด้วย `fetch`)

## บันทึกการตรวจโครงสร้าง (2026-10-10)

- ตรวจแล้ว: `node tools/check-sw.js` ผ่าน (PRECACHE ครอบคลุม 51 ไฟล์ + 3 ไฟล์ข้ามโดเมน · `VERSION` = `2026-10-10.24`) · `node tools/check-inline.js` ผ่าน
- **ยังไม่ได้ตรวจ** (ต้องมี `node_modules` — รัน `npm install` ก่อน): `check-css.js` · `./build-css.sh --check` (ยืนยันว่า `style.min.css` ตรงกับ `style.css` และผ่าน csso จริง ตามที่ค้างไว้ในบันทึก 2026-10-08) · ชุดเทสต์ที่ใช้ jsdom ทั้งหมด
- แก้ README ให้ตรงกับของจริง: เพิ่ม `js/idp.js` · `js/idp-config.js` · `users/{uid}/idp_plans` · คำสั่งเทสต์ที่ขาด · ตาราง lazy (records + กลุ่ม pa/idp/docConfigs) · ข้อความ `docRenderTab` ที่ล้าสมัย · เรื่อง `.githooks/` ที่ไม่มีใน repo
- ข้อสังเกต: `.DS_Store` อยู่ใน `.gitignore` แล้ว (ไม่ถูก track) · `apiKey` ของ AI ว่างตามกติกา


## บันทึกการถอดระบบธีมที่ผู้ใช้สร้างเอง (2026-12-02)

- ถอด: พื้นหลังสำเร็จรูป/กำหนดเอง (สีเดียว·ไล่สี·ลาย) · สีหลัก · ความโปร่งใส/เบลอ · สวิตช์กระจก · "ชุดตั้งค่าของฉัน" · การคำนวณสีตัวหนังสือตามพื้นหลัง (`applyTone`) · ตัวแปร `--bgp-*` และสไตล์ของหน้าตั้งค่าส่วนนั้น
- เหลือ: โหมดสี สว่าง/มืด/ตามระบบ + ซิงค์ขึ้นบัญชี Google · `data-glass="on"` ตายตัว
- ต่อไป: ทำธีมสำเร็จรูปให้ผู้ใช้เลือก (ไม่ให้ผู้ใช้สร้างเอง) — เพิ่มการ์ดเลือกธีมในหน้าตั้งค่า → รูปแบบหน้าเว็บ และเก็บ id ธีมใน `appearance` (ต้องเพิ่มฟิลด์ใน `validAppearance` ของ `firestore.rules` ด้วย)
- หลังแก้ซอร์สต้องรัน `npm run build` (version + CSS + `js/core.bundle.js`) แล้ว commit ไฟล์ที่สร้างขึ้น