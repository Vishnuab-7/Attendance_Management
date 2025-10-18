/* =========================================
   Student Attendance Viewer (View-Only Mode)
   ========================================= */

const STATUS_LABELS = {
  na:'N/A', present:'Present', absent:'Absent', leave:'Leave', holiday:'Holiday',
  dutyleave:'Duty Leave', onduty:'On Duty', suspension:'Suspension', specialleave:'Special Leave'
};

const PRESENT_SET = new Set(['present','onduty','dutyleave']);
const EXCLUDED_SET = new Set(['na','holiday']);

/* ===== Default subjects ===== */
const DEFAULT_SUBJECTS = [
  "CST301 - Formal Languages & Automata Theory",
  "CST303 - Microprocessor & Microcontrollers",
  "CST305 - System Software",
  "CST307 - Management of Software Systems",
  "CST309 - Software Engineering",
  "MCN301 - Disaster Management",
  "CSL331 - System Software Lab",
  "CSL333 - Microprocessor Lab"
];

/* ===== Elements ===== */
const monthSelect = document.getElementById('monthSelect');
const yearSelect  = document.getElementById('yearSelect');
const semesterSelect = document.getElementById('semesterSelect');
const semStart = document.getElementById('semStart');
const semEnd = document.getElementById('semEnd');
const attendanceTbody = document.querySelector('#attendanceTable tbody');
const monthPct = document.getElementById('monthPct');
const semesterPct = document.getElementById('semesterPct');
const subjectTableBody = document.querySelector('#subjectTable tbody');

const exportMonthCSVBtn = document.getElementById('exportMonthCSV');
const exportSubjectCSVBtn = document.getElementById('exportSubjectCSV');
const printReportBtn = document.getElementById('printReport');

/* ===== Helpers ===== */
function daysInMonth(month1Indexed, year){ return new Date(year, month1Indexed, 0).getDate(); }
function nth(d){ if(d%10==1 && d!=11) return 'st'; if(d%10==2 && d!=12) return 'nd'; if(d%10==3 && d!=13) return 'rd'; return 'th'; }
function storageKey(){ return `attendance_${semesterSelect.value.replace(/\s+/g,'_')}_${yearSelect.value}`; }

function getSubjects(){
  let s = localStorage.getItem(storageKey() + '_subjects');
  if(!s){ s = DEFAULT_SUBJECTS.join(','); localStorage.setItem(storageKey() + '_subjects', s); }
  return s.split(',').map(x=>x.trim()).filter(Boolean);
}
function getAttendanceStore(){ return JSON.parse(localStorage.getItem(storageKey()) || '{}'); }

/* ===== Render month table ===== */
function renderTable(){
  const year = Number(yearSelect.value), month = Number(monthSelect.value);
  const store = getAttendanceStore();
  const monthObj = store[`${year}-${month}`] || {};
  const periodAssign = JSON.parse(localStorage.getItem(storageKey() + '_periodAssign') || '{}');
  const mdays = daysInMonth(month+1, year);

  attendanceTbody.innerHTML = '';
  for(let d=1; d<=mdays; d++){
    const tr = document.createElement('tr');
    const tdDate = document.createElement('td');
    tdDate.className = 'date-col';
    tdDate.innerHTML = `<strong>${d}${nth(d)}</strong>`;
    tr.appendChild(tdDate);

    for(let p=1; p<=7; p++){
      const td = document.createElement('td');
      const st = (monthObj[d] && monthObj[d]['p'+p]) || 'na';
      td.dataset.status = st;
      const spanSub = document.createElement('span');
      spanSub.className = 'cell-subject';
      spanSub.textContent = periodAssign['p'+p] ? periodAssign['p'+p] : '';
      const spanStat = document.createElement('span');
      spanStat.className = 'cell-status status-' + st;
      spanStat.textContent = STATUS_LABELS[st] || st;
      td.appendChild(spanSub);
      td.appendChild(spanStat);
      tr.appendChild(td);
    }
    attendanceTbody.appendChild(tr);
  }
  computeAnalysis();
  renderSubjectTable();
}

/* ===== Analysis ===== */
function computeAnalysis(){
  const store = getAttendanceStore();
  const year = Number(yearSelect.value);
  const selMonth = Number(monthSelect.value);

  const mo = store[`${year}-${selMonth}`] || {};
  let present = 0, total = 0;
  Object.keys(mo).forEach(day=>{
    for(let p=1; p<=7; p++){
      const st = mo[day]['p'+p];
      if(!EXCLUDED_SET.has(st)){
        total++;
        if(PRESENT_SET.has(st)) present++;
      }
    }
  });
  const monthPctVal = total ? Math.round((present/total)*100) : 0;
  monthPct.style.width = monthPctVal + '%';
  monthPct.textContent = monthPctVal + '%';

  const sStart = Number(semStart.value), sEnd = Number(semEnd.value);
  let semPresent = 0, semTotal = 0;
  for(let m = sStart; ; m = (m+1)%12){
    const mm = store[`${year}-${m}`];
    if(mm){
      Object.keys(mm).forEach(day=>{
        for(let p=1; p<=7; p++){
          const st = mm[day]['p'+p];
          if(!EXCLUDED_SET.has(st)){
            semTotal++;
            if(PRESENT_SET.has(st)) semPresent++;
          }
        }
      });
    }
    if(m === sEnd) break;
    if(sStart === sEnd) break;
  }
  const semPctVal = semTotal ? Math.round((semPresent/semTotal)*100) : 0;
  semesterPct.style.width = semPctVal + '%';
  semesterPct.textContent = semPctVal + '%';
}

/* ===== Subject Summary ===== */
function renderSubjectTable(){
  const store = getAttendanceStore();
  const year = Number(yearSelect.value);
  const sStart = Number(semStart.value), sEnd = Number(semEnd.value);
  const periodAssign = JSON.parse(localStorage.getItem(storageKey() + '_periodAssign') || '{}');
  const subjects = getSubjects();
  const subjCounts = {};
  subjects.forEach(s => subjCounts[s] = {present:0,total:0});

  for(let m = sStart; ; m = (m+1)%12){
    const mm = store[`${year}-${m}`];
    if(mm){
      Object.keys(mm).forEach(day=>{
        for(let p=1; p<=7; p++){
          const sub = periodAssign['p'+p];
          if(!sub) continue;
          const st = mm[day]['p'+p];
          if(!EXCLUDED_SET.has(st)){
            subjCounts[sub].total++;
            if(PRESENT_SET.has(st)) subjCounts[sub].present++;
          }
        }
      });
    }
    if(m === sEnd) break;
    if(sStart === sEnd) break;
  }

  subjectTableBody.innerHTML = '';
  let totalPresent=0, totalOverall=0;
  subjects.forEach(sub=>{
    const pr = subjCounts[sub].present;
    const tot = subjCounts[sub].total;
    totalPresent += pr; totalOverall += tot;
    const pct = tot ? Math.round((pr/tot)*100) : 0;
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${sub}</td><td>${pr}/${tot}</td><td>${pct}%</td>`;
    subjectTableBody.appendChild(tr);
  });
  const tr = document.createElement('tr');
  tr.style.fontWeight = '700';
  tr.innerHTML = `<td>Total</td><td>${totalPresent}/${totalOverall}</td><td>${totalOverall?Math.round((totalPresent/totalOverall)*100)+'%':'0%'}</td>`;
  subjectTableBody.appendChild(tr);
}

/* ===== Export & Print ===== */
function downloadCSV(text, filename){
  const blob = new Blob([text], {type: 'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

function exportMonthCSV(){
  const store = getAttendanceStore();
  const year = Number(yearSelect.value), month = Number(monthSelect.value);
  const mo = store[`${year}-${month}`] || {};
  const rows = [];
  rows.push(['Date','P1','P2','P3','P4','P5','P6','P7'].join(','));
  const md = daysInMonth(month+1, year);
  for(let d=1; d<=md; d++){
    const arr = [d];
    for(let p=1; p<=7; p++){
      arr.push((mo[d] && mo[d]['p'+p]) || 'na');
    }
    rows.push(arr.join(','));
  }
  downloadCSV(rows.join('\n'), `attendance_${semesterSelect.value}_${year}_${month+1}.csv`);
}

function exportSubjectCSV(){
  const subjects = getSubjects();
  const rows = [['Subject','Present','Total','Percentage']];
  const store = getAttendanceStore();
  const year = Number(yearSelect.value);
  const sStart = Number(semStart.value), sEnd = Number(semEnd.value);
  const assign = JSON.parse(localStorage.getItem(storageKey() + '_periodAssign') || '{}');
  const subjCounts = {}; subjects.forEach(s => subjCounts[s] = {present:0,total:0});

  for(let m = sStart; ; m = (m+1)%12){
    const mm = store[`${year}-${m}`];
    if(mm){
      Object.keys(mm).forEach(day=>{
        for(let p=1;p<=7;p++){
          const sub = assign['p'+p]; if(!sub) continue;
          const st = mm[day]['p'+p];
          if(!EXCLUDED_SET.has(st)){
            subjCounts[sub].total++;
            if(PRESENT_SET.has(st)) subjCounts[sub].present++;
          }
        }
      });
    }
    if(m === sEnd) break;
    if(sStart === sEnd) break;
  }

  subjects.forEach(s=>{
    const pr = subjCounts[s].present, tot = subjCounts[s].total;
    const pct = tot ? Math.round((pr/tot)*100) : 0;
    rows.push([`"${s.replace(/"/g,'""')}"`, pr, tot, pct+'%']);
  });
  downloadCSV(rows.map(r=>r.join(',')).join('\n'), `subject_summary_${semesterSelect.value}_${year}.csv`);
}

function printSubjectReport(){
  const subjects = getSubjects();
  const store = getAttendanceStore();
  const year = Number(yearSelect.value);
  const sStart = Number(semStart.value), sEnd = Number(semEnd.value);
  const assign = JSON.parse(localStorage.getItem(storageKey() + '_periodAssign') || '{}');
  const subjCounts = {}; subjects.forEach(s => subjCounts[s] = {present:0,total:0});

  for(let m = sStart; ; m = (m+1)%12){
    const mm = store[`${year}-${m}`];
    if(mm){
      Object.keys(mm).forEach(day=>{
        for(let p=1;p<=7;p++){
          const sub = assign['p'+p]; if(!sub) continue;
          const st = mm[day]['p'+p];
          if(!EXCLUDED_SET.has(st)){
            subjCounts[sub].total++;
            if(PRESENT_SET.has(st)) subjCounts[sub].present++;
          }
        }
      });
    }
    if(m === sEnd) break;
    if(sStart === sEnd) break;
  }

  let html = `
  <html>
  <head>
    <title>Attendance Report</title>
    <style>
      body{font-family:Arial,Helvetica,sans-serif;padding:20px;}
      h2{margin-bottom:0;}
      table{width:100%;border-collapse:collapse;margin-top:12px;}
      th,td{padding:8px;border:1px solid #ccc;text-align:center;}
      th{background:#f3f3f3;}
    </style>
  </head>
  <body>
    <h2>Attendance Report - ${semesterSelect.value} • ${year}</h2>
    <table>
      <thead><tr><th>Subject</th><th>Present</th><th>Total</th><th>%</th></tr></thead>
      <tbody>`;

  subjects.forEach(s=>{
    const pr = subjCounts[s].present, tot = subjCounts[s].total;
    const pct = tot ? Math.round((pr/tot)*100) : 0;
    html += `<tr><td>${s}</td><td>${pr}</td><td>${tot}</td><td>${pct}%</td></tr>`;
  });

  html += `
      </tbody>
    </table>
    <script>window.onload=function(){window.print();}</script>
  </body>
  </html>`;

  const w = window.open('', '_blank');
  w.document.write(html);
  w.document.close();
}

/* ===== Initialize UI ===== */
function populateMonthYear(){
  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  months.forEach((m,i) => {
    const o = document.createElement('option'); o.value = i; o.textContent = m; monthSelect.appendChild(o);
    const a = document.createElement('option'); a.value = i; a.textContent = m; semStart.appendChild(a);
    const b = document.createElement('option'); b.value = i; b.textContent = m; semEnd.appendChild(b);
  });
  const yStart = new Date().getFullYear() - 1;
  for(let y = yStart; y <= yStart + 3; y++){
    const o = document.createElement('option'); o.value=y; o.textContent=y; yearSelect.appendChild(o);
  }
  monthSelect.value = new Date().getMonth();
  yearSelect.value = new Date().getFullYear();
  semStart.value = 6;
  semEnd.value = 11;
}

function initUI(){
  populateMonthYear();
  renderTable();
}

/* ===== Event Bindings ===== */
monthSelect.addEventListener('change', renderTable);
yearSelect.addEventListener('change', renderTable);
semesterSelect.addEventListener('change', renderTable);
semStart.addEventListener('change', ()=>{ computeAnalysis(); renderSubjectTable(); });
semEnd.addEventListener('change', ()=>{ computeAnalysis(); renderSubjectTable(); });
exportMonthCSVBtn.addEventListener('click', exportMonthCSV);
exportSubjectCSVBtn.addEventListener('click', exportSubjectCSV);
printReportBtn.addEventListener('click', printSubjectReport);

/* ===== Start ===== */
initUI();
