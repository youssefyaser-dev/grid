import { Sheet } from './src/sheet.js';
import { numToCol } from './src/formula.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const COLS = 8, ROWS = 14;
const EX = {
  'Monthly budget': { A1: 'Item', B1: 'Planned', C1: 'Actual', D1: 'Over?', A2: 'Rent', B2: 900, C2: 900, A3: 'Groceries', B3: 350, C3: 412.4, A4: 'Transport', B4: 120, C4: 96.5, A5: 'Internet', B5: 45, C5: 45, A6: 'Savings', B6: 400, C6: 400, A8: 'Total', B8: '=SUM(B2:B6)', C8: '=SUM(C2:C6)', D8: '=IF(C8>B8,"Over by "&ROUND(C8-B8,2),"On track")', D2: '=IF(C2>B2,"yes","no")', D3: '=IF(C3>B3,"yes","no")', D4: '=IF(C4>B4,"yes","no")', D5: '=IF(C5>B5,"yes","no")', D6: '=IF(C6>B6,"yes","no")', A10: 'Average spend', C10: '=ROUND(AVERAGE(C2:C6),2)', A11: 'Largest line', C11: '=MAX(C2:C6)' },
  'Grade book': { A1: 'Student', B1: 'Quiz', C1: 'Project', D1: 'Final', E1: 'Grade', A2: 'Salma', B2: 82, C2: 90, D2: 76, A3: 'Omar', B3: 64, C3: 71, D3: 58, A4: 'Nour', B4: 95, C4: 88, D4: 91, E2: '=ROUND(B2*0.2+C2*0.3+D2*0.5,1)', E3: '=ROUND(B3*0.2+C3*0.3+D3*0.5,1)', E4: '=ROUND(B4*0.2+C4*0.3+D4*0.5,1)', A6: 'Class average', E6: '=ROUND(AVERAGE(E2:E4),1)', A7: 'Passing', E7: '=COUNT(E2:E4)-IF(E3<60,1,0)' },
  'Cycle check': { A1: '=B1+1', B1: '=C1*2', C1: '=A1', A3: 5, B3: '=A3*A3' }
};
let sheet, sel = 'A1';
$('ex').innerHTML = Object.keys(EX).map((k) => `<option>${k}</option>`).join('');
const show = (v) => (v === null ? '' : typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : typeof v === 'boolean' ? String(v).toUpperCase() : String(v));

function build() {
  let h = '<tr><th class="rh"></th>' + [...Array(COLS)].map((_, c) => `<th>${numToCol(c + 1)}</th>`).join('') + '</tr>';
  for (let r = 1; r <= ROWS; r++) { h += `<tr><th class="rh">${r}</th>`; for (let c = 1; c <= COLS; c++) h += `<td data-r="${numToCol(c)}${r}"><div></div></td>`; h += '</tr>'; }
  $('t').innerHTML = h;
}
function paint() {
  const dp = new Set(sheet.dependents(sel));
  document.querySelectorAll('td').forEach((td) => {
    const r = td.dataset.r, v = sheet.get(r), raw = sheet.raw.get(r) ?? '';
    td.firstChild.textContent = show(v);
    td.className = (typeof v === 'string' && !v.startsWith('#') ? 't ' : '') + (typeof v === 'string' && v.startsWith('#') ? 'er ' : '') + (raw.startsWith('=') ? 'f ' : '') + (r === sel ? 'sel ' : '') + (dp.has(r) ? 'dp' : '');
  });
  $('name').textContent = sel; $('fx').value = sheet.raw.get(sel) ?? '';
  $('dep').textContent = dp.size ? 'Feeds ' + [...dp].join(', ') : '';
}
function load(name) { sheet = new Sheet(); for (const [k, v] of Object.entries(EX[name])) sheet.set(k, v); sel = 'A1'; paint(); }
$('t').addEventListener('click', (e) => { const td = e.target.closest('td'); if (td) { sel = td.dataset.r; paint(); $('fx').focus(); } });
$('fx').addEventListener('input', () => { sheet.set(sel, $('fx').value); const keep = $('fx').value; paint(); $('fx').value = keep; });
$('ex').onchange = (e) => load(e.target.value);
$('theme').onclick = () => { const d = document.documentElement; d.dataset.theme = d.dataset.theme === 'dark' ? '' : 'dark'; };
build(); load('Monthly budget'); sel = 'D8'; paint(); window.__ready = true;
