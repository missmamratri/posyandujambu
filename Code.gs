const SHEETS = {
  Families: ['familyId','noKK','headName','address','rtRw','createdAt'],
  Members: ['memberId','familyId','name','nik','birthDate','sex','relation','createdAt'],
  Visits: ['visitId','familyId','memberId','visitDate','bb','tb','measurementType','lp','systolic','diastolic','gda','gdaCondition','cholesterol','uricAcid','waz','haz','whz','baz','nutritionStatus','bpStatus','glucoseStatus','cholStatus','uricStatus','notes','createdAt'],
  WHO_LMS: ['indicator','sex','x','L','M','S']
};

function doGet() {
  setupSheets_();
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Posyandu Keluarga')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function setupSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.appendRow(SHEETS[name]);
  });
}

function getInitialData() {
  setupSheets_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return {
    families: readObjects_(ss.getSheetByName('Families')),
    members: readObjects_(ss.getSheetByName('Members')),
    visits: readObjects_(ss.getSheetByName('Visits')),
    whoReady: ss.getSheetByName('WHO_LMS').getLastRow() > 1
  };
}

function saveFamily(data) {
  setupSheets_();
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Families');
  const rows = readObjects_(sh);
  const id = String(data.familyId || '').trim();
  if (!id) throw new Error('ID keluarga wajib diisi.');
  const existing = rows.find(r => String(r.familyId) === id);
  const values = [id, data.noKK || '', data.headName || '', data.address || '', data.rtRw || '', existing ? existing.createdAt : new Date()];
  if (existing) sh.getRange(existing._row, 1, 1, values.length).setValues([values]);
  else sh.appendRow(values);
  return {ok:true, familyId:id};
}

function saveMember(data) {
  setupSheets_();
  if (!data.familyId || !data.name || !data.birthDate || !data.sex) throw new Error('Lengkapi keluarga, nama, tanggal lahir, dan jenis kelamin.');
  const id = Utilities.getUuid();
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Members')
    .appendRow([id,data.familyId,data.name,data.nik||'',data.birthDate,data.sex,data.relation||'',new Date()]);
  return {ok:true, memberId:id};
}

function saveVisit(data) {
  setupSheets_();
  if (!data.familyId || !data.memberId || !data.visitDate) throw new Error('Pilih anggota dan tanggal pemeriksaan.');
  const member = readObjects_(SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Members')).find(m => m.memberId === data.memberId);
  if (!member) throw new Error('Anggota keluarga tidak ditemukan.');
  const ageMonths = monthsBetween_(new Date(member.birthDate), new Date(data.visitDate));
  let z = {waz:'',haz:'',whz:'',baz:'',nutritionStatus:'Tidak dihitung'};
  if (ageMonths <= 60 && ageMonths >= 0 && data.bb && data.tb && member.sex) {
    z = calculateChildZ_(member.sex, ageMonths, Number(data.bb), Number(data.tb), data.measurementType || (ageMonths < 24 ? 'length' : 'height'));
  }
  const bp = bloodPressureStatus_(data.systolic, data.diastolic, ageMonths);
  const glucose = glucoseStatus_(data.gda, data.gdaCondition);
  const chol = cholesterolStatus_(data.cholesterol);
  const uric = uricStatus_(data.uricAcid, member.sex);
  const id = Utilities.getUuid();
  const row = [
    id,data.familyId,data.memberId,data.visitDate,data.bb||'',data.tb||'',data.measurementType||'',data.lp||'',
    data.systolic||'',data.diastolic||'',data.gda||'',data.gdaCondition||'',data.cholesterol||'',data.uricAcid||'',
    z.waz,z.haz,z.whz,z.baz,z.nutritionStatus,bp,glucose,chol,uric,data.notes||'',new Date()
  ];
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Visits').appendRow(row);
  return {ok:true, visitId:id, statuses:{...z,bpStatus:bp,glucoseStatus:glucose,cholStatus:chol,uricStatus:uric}, ageMonths};
}

function calculateChildZ_(sex, ageMonths, weight, height, measurementType) {
  // WHO LMS tables must be imported into WHO_LMS with indicator, sex, x, L, M, S.
  // Uses age in completed months for WAZ/HAZ/BAZ and length/height cm for WHZ.
  const isMale = String(sex).toUpperCase().startsWith('L') || String(sex) === '1';
  const s = isMale ? 'M' : 'F';
  let h = height;
  if (ageMonths < 24 && measurementType === 'height') h += 0.7;
  if (ageMonths >= 24 && measurementType === 'length') h -= 0.7;
  const bmi = weight / Math.pow(h/100,2);
  const waz = zFromLms_('WFA',s,ageMonths,weight);
  const haz = zFromLms_('HFA',s,ageMonths,h);
  const whz = zFromLms_('WFH',s,h,weight);
  const baz = zFromLms_('BFA',s,ageMonths,bmi);
  const status = [];
  if (haz !== null) status.push(haz < -3 ? 'Sangat pendek' : haz < -2 ? 'Pendek' : 'Normal');
  if (whz !== null) status.push(whz < -3 ? 'Gizi buruk (sangat kurus)' : whz < -2 ? 'Gizi kurang (kurus)' : whz > 3 ? 'Obesitas' : whz > 2 ? 'Gizi lebih' : 'Normal');
  if ([waz,haz,whz,baz].every(v => v === null)) status.push('WHO LMS belum tersedia');
  return {waz:fmtZ_(waz),haz:fmtZ_(haz),whz:fmtZ_(whz),baz:fmtZ_(baz),nutritionStatus:status.join('; ')};
}

function zFromLms_(indicator, sex, x, value) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('WHO_LMS');
  const data = sh.getDataRange().getValues();
  const rows = data.slice(1).filter(r => String(r[0]).toUpperCase() === indicator && String(r[1]).toUpperCase() === sex && r[2] !== '');
  if (!rows.length) return null;
  rows.sort((a,b)=>Number(a[2])-Number(b[2]));
  let a=rows[0], b=rows[rows.length-1];
  if (x < Number(a[2]) || x > Number(b[2])) return null;
  for (let i=0;i<rows.length;i++) {
    if (Number(rows[i][2]) === Number(x)) { a=b=rows[i]; break; }
    if (Number(rows[i][2]) < x && i+1<rows.length && Number(rows[i+1][2]) > x) {a=rows[i];b=rows[i+1];break;}
  }
  const t = Number(a[2]) === Number(b[2]) ? 0 : (x-Number(a[2]))/(Number(b[2])-Number(a[2]));
  const L=Number(a[3])+(Number(b[3])-Number(a[3]))*t;
  const M=Number(a[4])+(Number(b[4])-Number(a[4]))*t;
  const S=Number(a[5])+(Number(b[5])-Number(a[5]))*t;
  if (!M || !S || value <= 0) return null;
  const z = Math.abs(L)<1e-8 ? Math.log(value/M)/S : (Math.pow(value/M,L)-1)/(L*S);
  return Math.max(-9,Math.min(9,z));
}
function fmtZ_(v){return v===null?'':Number(v).toFixed(2)}
function monthsBetween_(birth, visit){return (visit.getFullYear()-birth.getFullYear())*12 + visit.getMonth()-birth.getMonth() - (visit.getDate()<birth.getDate()?1:0)}
function bloodPressureStatus_(s,d,ageMonths) {
  if (!s || !d) return 'Belum diukur';
  if (ageMonths < 216) return 'Perlu interpretasi sesuai usia/tinggi oleh tenaga kesehatan';
  s=Number(s);d=Number(d);
  if (s<90 || d<60) return 'Rendah';
  if (s>=140 || d>=90) return 'Tinggi';
  if (s>=120 || d>=80) return 'Meningkat';
  return 'Normal';
}
function glucoseStatus_(v,condition) {
  if (!v) return 'Belum diukur'; v=Number(v);
  if (v<70) return 'Rendah';
  if (condition==='puasa') return v<100?'Dalam rentang normal':v<126?'Di atas normal (perlu evaluasi)':'Tinggi (perlu konfirmasi klinis)';
  return v<140?'Dalam rentang umum':v<200?'Perlu evaluasi':'Tinggi (perlu konfirmasi klinis)';
}
function cholesterolStatus_(v) {
  if (!v) return 'Belum diukur'; v=Number(v);
  return v<200?'Diinginkan':v<240?'Batas tinggi':'Tinggi';
}
function uricStatus_(v,sex) {
  if (!v) return 'Belum diukur'; v=Number(v);
  const female=String(sex).toUpperCase().startsWith('P') || String(sex)==='2';
  const lo=female?2.4:3.4, hi=female?6:7;
  return v<lo?'Di bawah rentang rujukan':v<=hi?'Dalam rentang rujukan':'Di atas rentang rujukan';
}
function readObjects_(sh) {
  const values=sh.getDataRange().getValues(); if(values.length<2)return [];
  const headers=values[0];
  return values.slice(1).map((r,i)=>{const o={_row:i+2};headers.forEach((h,j)=>o[h]=r[j] instanceof Date?Utilities.formatDate(r[j],Session.getScriptTimeZone(),'yyyy-MM-dd'):r[j]);return o;}).filter(o=>Object.values(o).some(v=>v!==''&&v!==null));
}
