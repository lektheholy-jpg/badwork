#!/usr/bin/env node
// ==========================================================================
// tools/gen-monk-logos.js — สร้างรูปพระแต่ละสี (assets/icons/logo-monk*.svg) จากแม่แบบเดียว
//   โครงรูปพระเหมือนกันทุกสี เปลี่ยนเฉพาะสี → เพิ่มธีมใหม่ = เพิ่มแถวใน SKINS แล้วรัน  node tools/gen-monk-logos.js
//   ธีมโชคดี (lucky) = assets/icons/logo-monk.svg (รูปตั้งต้น) · สีอื่น = logo-monk-<id>.svg
//   ชื่อ id ต้องตรงกับ js/mascot-theme.js (SKINS) · สีของหน้าเว็บอยู่ที่ css/style.css (:root[data-skin="<id>"])
//   --check = ตรวจว่าไฟล์ในโปรเจกต์ตรงกับที่สร้างจากตารางนี้ (ไม่เขียนไฟล์)
// ==========================================================================
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'assets', 'icons');

// head = หมวก · dots = ลายจุดบนหมวก · face = หน้า/หู · line = เส้นขอบ · eye = ตา (กากบาท) · mouth = ปาก · dot = จุดกลางหน้าผาก · glasses = แว่น (เฉพาะร่ำรวย)
const SKINS = {
  lucky: { head: '#F08A3C', dots: '#FFC27A', dotsOp: .75, face: '#F4A3B8', line: '#9C3B20', eye: '#2FA84F', mouth: '#D93A32', dot: '#D93A32', hl: '#FFE2EA' },
  rich:  { head: '#3B3B3F', dots: '#8A8A92', dotsOp: .35, face: '#6F7680', line: '#1B1B1E', eye: null, mouth: '#1B1B1E', dot: '#F5C400', hl: '#B4B9C2', glasses: '#F5C400', lens: '#1B1B1E' },
  work:  { head: '#B6B9BA', dots: '#FFFFFF', dotsOp: .35, face: '#F4D31A', line: '#5C5A32', eye: '#D79A00', mouth: '#B5472A', dot: '#D79A00', hl: '#FFF6B5' },
  love:  { head: '#F6AAC6', dots: '#FFFFFF', dotsOp: .4, face: '#C5CAD0', line: '#A64A72', eye: '#E8749E', mouth: '#2B2B30', dot: '#E8749E', hl: '#F4F6F9' },
  free:   { head: '#CFEDEC', dots: '#FFFFFF', dotsOp: .4, face: '#BFC4CA', line: '#4F8A93', eye: '#25A5D8', mouth: '#1E1E22', dot: '#1E1E22', hl: '#F4F6F9' },
  joy:    { head: '#A9D6EF', dots: '#FFFFFF', dotsOp: .4, face: '#F47A1E', line: '#A5470A', eye: '#2E8FD2', mouth: '#FFFFFF', dot: '#FFF4E6', hl: '#FFD3A8' },
  peace:  { head: '#F5F0E6', dots: '#FFFFFF', dotsOp: .4, face: '#6B4128', line: '#3C2210', eye: '#E8D687', mouth: '#E8892B', dot: '#E8892B', hl: '#C9A27E' },
  health: { head: '#2E9F7D', dots: '#FFFFFF', dotsOp: .3, face: '#F6A08C', line: '#14624D', eye: '#38B2D7', mouth: '#F0861F', dot: '#F0861F', hl: '#FFE3DA' },
};

function svg(s) {
  const eyes = s.eye ? `<path d="M575 837l28 28M603 837l-28 28M658 837l28 28M686 837l-28 28" stroke="${s.eye}" stroke-width="7"/>\n` : '';
  const glasses = s.glasses ? `<g stroke="${s.glasses}" stroke-width="7.4" stroke-linejoin="round">
<path d="M556 835H622V852Q622 874 600 874H578Q556 874 556 852Z" fill="${s.lens}"/>
<path d="M642 835H708V852Q708 874 686 874H664Q642 874 642 852Z" fill="${s.lens}"/>
<path d="M622 843Q632 836 642 843" fill="none"/>
<path d="M556 838L538 833M708 838L726 833" fill="none"/>
</g>\n` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="พระยิ้ม">
<defs>
<path id="hd" d="M537 870V775C537 730 555 705 580 690C588 686 592 682 596 676C604 667 620 667 632 667C644 667 660 667 668 676C672 682 676 686 684 690C709 705 727 730 727 775V870C727 920 699 940 661 940H603C565 940 537 920 537 870Z"/>
<path id="ear" d="M537 812C520 806 503 806 495 824C485 850 490 885 510 892C522 896 531 892 537 888"/>
<clipPath id="ch"><use href="#hd"/></clipPath>
<clipPath id="cf"><use href="#hd"/><path d="M537 812C520 806 503 806 495 824C485 850 490 885 510 892C522 896 531 892 537 888Z"/><path transform="translate(1264 0) scale(-1 1)" d="M537 812C520 806 503 806 495 824C485 850 490 885 510 892C522 896 531 892 537 888Z"/></clipPath>
<pattern id="dt" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="8" cy="8" r="3.2" fill="${s.dots}" fill-opacity="${s.dotsOp}"/></pattern>
</defs>
<g transform="translate(-296.9 -405.6) scale(.63)" stroke-linecap="round" stroke-linejoin="round">
<use href="#hd" fill="${s.head}"/>
<use href="#hd" fill="url(#dt)"/>
<path d="M440 806H537Q632 750 727 806H824V980H440Z" fill="${s.face}" clip-path="url(#cf)"/>
<g fill="none" stroke="${s.line}" stroke-width="7.4">
<use href="#ear"/><use href="#ear" transform="translate(1264 0) scale(-1 1)"/>
<use href="#hd"/>
<path d="M537 806Q632 750 727 806"/>
</g>
${eyes}${glasses}<path d="M592 898Q632 925 672 898" fill="none" stroke="${s.mouth}" stroke-width="6.5"/>
<g fill="none" stroke="${s.hl}" stroke-width="5"><path d="M505 852Q520 861 531 862"/><path d="M759 852Q744 861 733 862"/></g>
<circle cx="632" cy="810" r="7.5" fill="${s.dot}"/>
</g>
</svg>
`;
}

const fileOf = (id) => path.join(OUT, id === 'lucky' ? 'logo-monk.svg' : `logo-monk-${id}.svg`);
const check = process.argv.includes('--check');
let bad = 0;
for (const [id, s] of Object.entries(SKINS)) {
  const f = fileOf(id), want = svg(s);
  if (check) {
    const have = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
    if (have !== want) { console.error(`✗ ${path.relative(process.cwd(), f)} ไม่ตรงกับตารางสี — รัน node tools/gen-monk-logos.js`); bad++; }
    else console.log(`✓ ${path.relative(process.cwd(), f)}`);
  } else { fs.writeFileSync(f, want); console.log(`✓ สร้าง ${path.relative(process.cwd(), f)}`); }
}
process.exit(bad ? 1 : 0);
