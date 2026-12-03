#!/usr/bin/env node
// ==========================================================================
// tools/gen-teacher-logos.js — สร้างรูปมาสคอตกลุ่ม WorkRhythm (ครูชาย · ครูหญิง) → assets/icons/logo-<id>.svg
//   เหมือน tools/gen-monk-logos.js: โครงรูปอยู่ในฟังก์ชัน สีอยู่ในตาราง TEACHERS → เพิ่มอาชีพ/ตัวใหม่ = เพิ่มแถว (หรือเพิ่มฟังก์ชันโครงใหม่) แล้วรัน  node tools/gen-teacher-logos.js
//   id ต้องตรงกับ js/mascot-theme.js (SKINS) · สีของหน้าเว็บอยู่ที่ css/style.css (:root[data-skin="<id>"])
//   --check = ตรวจว่าไฟล์ในโปรเจกต์ตรงกับที่สร้างจากตารางนี้ (ไม่เขียนไฟล์)
//   สไตล์ต่อจากพระยิ้ม: หัว/หูทรงเดียวกัน · ตากากบาท · ยิ้มโค้ง · เส้นขอบหนา · สีเรียบ — แต่ทรงผมแบบคนทั่วไป (ไม่มีลายจุด/จุดกลางหน้าผาก)
// ==========================================================================
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'assets', 'icons');

// kind = โครงรูป (male | female) · hair = ผม · hairHi = เส้นเงาผม · skin = ผิว · line = เส้นขอบ/ตา · mouth = ปาก · hl = เงาหู (male)
// male: bow = โบว์ไท · female: accent = กิ๊บ/ผ้าพันคอ · blush = แก้ม
const TEACHERS = {
  'teacher-male':   { kind: 'male',   label: 'ครูชาย',  hair: '#2E2A35', hairHi: '#6A6478', skin: '#F2C7A0', line: '#2A1F1A', mouth: '#C2452E', hl: '#FFE6CF', bow: '#D6453D' },
  'teacher-female': { kind: 'female', label: 'ครูหญิง', hair: '#6B3A28', hairHi: '#A0634A', skin: '#F7CDB0', line: '#3D2016', mouth: '#D9486A', blush: '#F58FA8', accent: '#2FA39A' },
};

// รูปทรงร่วมกับพระยิ้ม (พิกัดเดียวกับ tools/gen-monk-logos.js)
const HD = 'M537 870V775C537 730 555 705 580 690C588 686 592 682 596 676C604 667 620 667 632 667C644 667 660 667 668 676C672 682 676 686 684 690C709 705 727 730 727 775V870C727 920 699 940 661 940H603C565 940 537 920 537 870Z';
const EAR = 'M537 812C520 806 503 806 495 824C485 850 490 885 510 892C522 896 531 892 537 888';
const EYES = 'M575 837l28 28M603 837l-28 28M658 837l28 28M686 837l-28 28';
const MIR = 'transform="translate(1264 0) scale(-1 1)"';
const OPEN = (label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="${label}">\n<g transform="translate(-254 -352) scale(.56)" stroke-linecap="round" stroke-linejoin="round">\n`;
const CLOSE = '</g>\n</svg>\n';

// ครูชาย: ผมสั้นแสกข้าง · แว่นกลม · โบว์ไท
function male(s) {
  const hair = 'M534 822C524 750 546 690 600 668C625 656 650 656 672 664C720 682 740 750 730 822C724 792 716 776 702 768C676 780 626 776 596 752C586 768 568 790 534 822Z';
  return OPEN(s.label) +
`<path d="${EAR}Z" fill="${s.skin}"/><path ${MIR} d="${EAR}Z" fill="${s.skin}"/>
<path d="${HD}" fill="${s.skin}"/>
<g fill="none" stroke="${s.line}" stroke-width="7.4"><path d="${EAR}"/><path ${MIR} d="${EAR}"/><path d="${HD}"/></g>
<g fill="none" stroke="${s.hl}" stroke-width="5"><path d="M505 852Q520 861 531 862"/><path d="M759 852Q744 861 733 862"/></g>
<path d="${hair}" fill="${s.hair}" stroke="${s.line}" stroke-width="7.4"/>
<path d="M600 746C612 718 640 696 680 686M640 672C660 670 690 676 706 694" fill="none" stroke="${s.hairHi}" stroke-width="5"/>
<g stroke="${s.line}" stroke-width="7.4" fill="#FFFFFF" fill-opacity=".9"><path d="M556 835H622V852Q622 874 600 874H578Q556 874 556 852Z"/><path d="M642 835H708V852Q708 874 686 874H664Q642 874 642 852Z"/><path fill="none" d="M622 843Q632 836 642 843M556 838L538 833M708 838L726 833"/></g>
<path d="${EYES}" stroke="${s.line}" stroke-width="7" fill="none"/>
<path d="M592 898Q632 925 672 898" fill="none" stroke="${s.mouth}" stroke-width="6.5"/>
<g fill="${s.bow}" stroke="${s.line}" stroke-width="6"><path d="M632 952L590 936V970Z"/><path d="M632 952L674 936V970Z"/><circle cx="632" cy="952" r="8"/></g>
` + CLOSE;
}

// ครูหญิง: ผมบ็อบประบ่า + หน้าม้า · กิ๊บโบว์ · ผ้าพันคอ · แก้มชมพู
function female(s) {
  const back = 'M508 800C500 710 560 656 632 656C704 656 764 710 756 800L762 905C764 938 735 948 706 938L702 880H562L558 938C529 948 500 938 502 905Z';
  const bangs = 'M533 815C522 740 548 680 600 664C625 656 650 656 670 664C722 680 742 740 731 815C728 790 722 778 712 770C690 790 660 782 632 768C604 782 570 790 552 770C543 780 537 796 533 815Z';
  return OPEN(s.label) +
`<path d="${back}" fill="${s.hair}" stroke="${s.line}" stroke-width="7.4"/>
<path d="${HD}" fill="${s.skin}" stroke="${s.line}" stroke-width="7.4"/>
<path d="${bangs}" fill="${s.hair}" stroke="${s.line}" stroke-width="7.4"/>
<path d="M596 676C580 700 560 740 556 772M668 676C684 700 704 740 708 772M520 760C516 810 520 870 524 905M744 760C748 810 744 870 740 905" fill="none" stroke="${s.hairHi}" stroke-width="5"/>
<path d="${EYES}" stroke="${s.line}" stroke-width="7" fill="none"/>
<circle cx="566" cy="893" r="10" fill="${s.blush}" fill-opacity=".55"/><circle cx="698" cy="893" r="10" fill="${s.blush}" fill-opacity=".55"/>
<path d="M592 898Q632 925 672 898" fill="none" stroke="${s.mouth}" stroke-width="6.5"/>
<g fill="${s.accent}" stroke="${s.line}" stroke-width="6"><path d="M694 722L668 706V738Z"/><path d="M694 722L720 706V738Z"/><circle cx="694" cy="722" r="7"/></g>
<path d="M588 944Q632 966 676 944L668 960Q632 978 596 960Z" fill="${s.accent}" stroke="${s.line}" stroke-width="6"/>
` + CLOSE;
}

const KINDS = { male, female };
const fileOf = (id) => path.join(OUT, `logo-${id}.svg`);
const check = process.argv.includes('--check');
let bad = 0;
for (const [id, s] of Object.entries(TEACHERS)) {
  const f = fileOf(id), want = KINDS[s.kind](s);
  if (check) {
    const have = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
    if (have !== want) { console.error(`✗ ${path.relative(process.cwd(), f)} ไม่ตรงกับตารางสี — รัน node tools/gen-teacher-logos.js`); bad++; }
    else console.log(`✓ ${path.relative(process.cwd(), f)}`);
  } else { fs.writeFileSync(f, want); console.log(`✓ สร้าง ${path.relative(process.cwd(), f)}`); }
}
process.exit(bad ? 1 : 0);
