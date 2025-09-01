// Simple restaurante Pro - funcional en static GitHub Pages
// Dependencias cargadas: Chart.js, jsPDF, dayjs

// ---- Helpers ----
const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
const id = ()=> Math.random().toString(36).slice(2,9);
const fmt = n => `Bs. ${Number(n||0).toFixed(2)}`;
const nowISO = ()=> dayjs().toISOString();
const toDay = d => dayjs(d).format('DD/MM/YYYY HH:mm');

// ---- State in localStorage ----
let MENU = JSON.parse(localStorage.getItem('rp_menu')) || [
  {id:id(), name:'Sopa del día', price:12, recipe:'arroz:0.1,pollo:0.1', img:''},
  {id:id(), name:'Segundo (pollo)', price:18, recipe:'arroz:0.2,pollo:0.25', img:''},
  {id:id(), name:'Menú completo', price:25, recipe:'arroz:0.25,pollo:0.3,ensalada:0.1', img:''}
];
let STOCK = JSON.parse(localStorage.getItem('rp_stock')) || {arroz:10,pollo:8,ensalada:5};
let RECORDS = JSON.parse(localStorage.getItem('rp_records')) || []; // {id, type, name, qty, price, total, pay, client, date}
let MODE = localStorage.getItem('rp_mode') || 'worker'; // worker|admin

// ---- DOM ----
const saleForm = $('#saleForm'), expenseForm = $('#expenseForm'), menuForm = $('#menuForm'), stockForm = $('#stockForm');
const saleItem = $('#saleItem'), saleQty = $('#saleQty'), salePrice = $('#salePrice'), salePay = $('#salePay'), saleClient = $('#saleClient');
const menuList = $('#menuList'), stockList = $('#stockList'), recordsEl = $('#records');
const kpiToday = $('#kpiToday'), kpiWeek = $('#kpiWeek'), kpiMonth = $('#kpiMonth'), kpiBal = $('#kpiBal');
const filterText = $('#filterText'), filterType = $('#filterType'), fromDate = $('#fromDate'), toDate = $('#toDate');
const clearFilters = $('#clearFilters'), calcBtn = $('#calcBtn'), calcOut = $('#calcOut');
const btnMode = $('#btnMode'), btnDark = $('#btnDark');

// ---- Save/load ----
function saveAll(){ localStorage.setItem('rp_menu', JSON.stringify(MENU)); localStorage.setItem('rp_stock', JSON.stringify(STOCK)); localStorage.setItem('rp_records', JSON.stringify(RECORDS)); localStorage.setItem('rp_mode', MODE); }

// ---- Render UI ----
function renderMenuSelect(){
  saleItem.innerHTML = '';
  MENU.forEach(m => {
    const opt = document.createElement('option'); opt.value = m.id; opt.textContent = `${m.name} — ${fmt(m.price)}`; opt.dataset.price = m.price;
    saleItem.appendChild(opt);
  });
  if(MENU[0]) salePrice.value = MENU[0].price;
}
function renderMenuList(){
  menuList.innerHTML = '';
  MENU.forEach(m=>{
    const li = document.createElement('li');
    li.innerHTML = `<div><strong>${m.name}</strong><div class="small">${fmt(m.price)}</div></div>
      <div>
        <button class="btn ghost" data-id="${m.id}" data-act="edit">Editar</button>
        <button class="btn ghost" data-id="${m.id}" data-act="del">Eliminar</button>
      </div>`;
    menuList.appendChild(li);
  });
}
function renderStock(){
  stockList.innerHTML = '';
  Object.entries(STOCK).forEach(([k,v])=>{
    const li = document.createElement('li');
    const low = v <= 1 ? '<small style="color:#b91c1c"> - STOCK BAJO</small>' : '';
    li.innerHTML = `<div><strong>${k}</strong><div class="small">${v.toFixed(3)} kg ${low}</div></div>
      <div><button class="btn ghost" data-act="add" data-name="${k}">+Ajustar</button></div>`;
    stockList.appendChild(li);
  });
}
function renderRecords(){
  const filtered = applyFilters(RECORDS).slice().reverse();
  recordsEl.innerHTML = '';
  filtered.forEach(r=>{
    const li = document.createElement('li'); li.className='record';
    li.innerHTML = `<div>
      <div><strong>${r.type.toUpperCase()}</strong> · ${r.name} × ${r.qty} · ${fmt(r.price)} c/u</div>
      <div class="small">${toDay(r.date)} · ${r.client||'—'} · ${r.pay}</div>
    </div>
    <div>
      <button class="btn ghost" data-id="${r.id}" data-act="edit">Editar</button>
      <button class="btn ghost" data-id="${r.id}" data-act="del">Eliminar</button>
    </div>`;
    recordsEl.appendChild(li);
  });
}
function applyFilters(arr){
  const txt = (filterText.value||'').toLowerCase();
  const type = filterType.value;
  const from = fromDate.value ? dayjs(fromDate.value) : null;
  const to = toDate.value ? dayjs(toDate.value) : null;
  return arr.filter(r=>{
    if(type!=='all' && r.type !== type) return false;
    if(txt && !(`${r.name} ${r.client||''}`).toLowerCase().includes(txt)) return false;
    if(from && dayjs(r.date).isBefore(from,'day')) return false;
    if(to && dayjs(r.date).isAfter(to,'day')) return false;
    return true;
  });
}

// ---- KPIs/Charts ----
let chartVG;
function computeKPIs(){
  const today = dayjs();
  const ventasHoy = RECORDS.filter(r=>r.type==='venta' && dayjs(r.date).isSame(today,'day')).reduce((a,b)=>a+b.total,0);
  const ventasWeek = RECORDS.filter(r=> r.type==='venta' && dayjs(r.date).isoWeek()===today.isoWeek() && dayjs(r.date).year()===today.year()).reduce((a,b)=>a+b.total,0);
  const ventasMonth = RECORDS.filter(r=> r.type==='venta' && dayjs(r.date).month()===today.month() && dayjs(r.date).year()===today.year()).reduce((a,b)=>a+b.total,0);
  const gastosMonth = RECORDS.filter(r=> r.type==='gasto' && dayjs(r.date).month()===today.month() && dayjs(r.date).year()===today.year()).reduce((a,b)=>a+b.total,0);
  kpiToday.textContent = fmt(ventasHoy);
  kpiWeek.textContent = fmt(ventasWeek);
  kpiMonth.textContent = fmt(ventasMonth);
  kpiBal.textContent = fmt(ventasMonth - gastosMonth);
  // update chart last 14 days
  const labels = [...Array(14)].map((_,i)=> dayjs().subtract(13-i,'day').format('DD/MM'));
  const ventas = labels.map(l => RECORDS.filter(r=> r.type==='venta' && dayjs(r.date).format('DD/MM')===l).reduce((a,b)=>a+b.total,0));
  const gastos = labels.map(l => RECORDS.filter(r=> r.type==='gasto' && dayjs(r.date).format('DD/MM')===l).reduce((a,b)=>a+b.total,0));
  if(chartVG) chartVG.destroy();
  const ctx = document.getElementById('chartVG').getContext('2d');
  chartVG = new Chart(ctx,{type:'bar',data:{labels, datasets:[{label:'Ventas',data:ventas,backgroundColor:'rgba(37,99,235,0.7)'},{label:'Gastos',data:gastos,backgroundColor:'rgba(239,68,68,0.7)'}]} , options:{responsive:true,plugins:{legend:{position:'bottom'}}}});
}

// ---- Business logic: stock deduction ----
function parseRecipe(text){
  // returns {ing:qty,...} from "arroz:0.2,pollo:0.1"
  if(!text) return {};
  return text.split(',').map(s=>s.trim()).filter(Boolean).reduce((acc,part)=>{
    const [k,v] = part.split(':').map(x=>x.trim());
    const q = Number(v||0);
    if(k) acc[k] = (acc[k]||0)+q;
    return acc;
  },{});
}
function canConsume(recipe, qty){
  // recipe quantities per unit; multiply by qty and compare to STOCK
  for(const ing in recipe){
    const need = recipe[ing]*qty;
    if((STOCK[ing]||0) < need) return false;
  }
  return true;
}
function consume(recipe, qty){
  for(const ing in recipe){
    const need = recipe[ing]*qty;
    STOCK[ing] = (STOCK[ing]||0) - need;
    if(STOCK[ing] < 0) STOCK[ing] = 0;
  }
}

// ---- Actions: add sale/gasto/menu/stock ----
saleItem.addEventListener('change', ()=> {
  const m = MENU.find(x=>x.id===saleItem.value);
  if(m) salePrice.value = m.price;
});
saleForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  const mid = saleItem.value; const qty = Number(saleQty.value) || 1; const price = Number(salePrice.value) || 0; const pay = salePay.value; const client = saleClient.value.trim();
  const m = MENU.find(x=>x.id===mid);
  if(!m){ alert('Selecciona un plato válido'); return; }
  const recipe = parseRecipe(m.recipe);
  if(!canConsume(recipe, qty)){ if(!confirm('Stock insuficiente para la receta. Registrar de todas formas?')) return; }
  // save record
  const rec = {id:id(), type:'venta', name:m.name, qty, price, total: Number((qty*price).toFixed(2)), pay, client, date: nowISO(), img:m.img||''};
  RECORDS.push(rec);
  // deduct stock
  consume(recipe, qty);
  saveAll(); renderAll();
  saleForm.reset(); salePrice.value = m.price;
});

expenseForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  const det = $('#expDetail').value.trim(); const amt = Number($('#expAmount').value);
  if(!det || !amt) return;
  RECORDS.push({id:id(), type:'gasto', name:det, qty:1, price:amt, total:amt, pay:'efectivo', client:'', date: nowISO()});
  saveAll(); renderAll(); expenseForm.reset();
});

menuForm.addEventListener('submit',(e)=>{
  e.preventDefault();
  const name = $('#menuName').value.trim(); const price = Number($('#menuPrice').value); const recipe = $('#menuRecipe').value.trim(); const img = $('#menuImg').value.trim();
  if(!name || Number.isNaN(price)) return;
  MENU.push({id:id(), name, price, recipe, img});
  saveAll(); renderAll(); menuForm.reset();
});

stockForm.addEventListener('submit',(e)=>{
  e.preventDefault();
  const name = $('#stockName').value.trim(); const qty = Number($('#stockQty').value);
  if(!name || Number.isNaN(qty)) return;
  STOCK[name] = (STOCK[name]||0) + qty;
  saveAll(); renderAll(); stockForm.reset();
});

// ---- edit/delete handlers (delegation) ----
menuList.addEventListener('click', (ev)=>{
  const btn = ev.target.closest('button'); if(!btn) return;
  const idd = btn.dataset.id; const act = btn.dataset.act;
  const m = MENU.find(x=>x.id===idd);
  if(!m) return;
  if(act==='del'){ if(confirm('Eliminar plato?')){ MENU = MENU.filter(x=>x.id!==idd); saveAll(); renderAll(); } }
  if(act==='edit'){
    const name = prompt('Nombre', m.name) || m.name;
    const price = Number(prompt('Precio (Bs.)', m.price) || m.price);
    const recipe = prompt('Receta (insumo:qty,... )', m.recipe || '') || m.recipe;
    if(name) { m.name = name; m.price = price; m.recipe = recipe; saveAll(); renderAll(); }
  }
});
stockList.addEventListener('click', (ev)=>{
  const btn = ev.target.closest('button'); if(!btn) return;
  const name = btn.dataset.name;
  const add = Number(prompt('Agregar cantidad (kg)', '1')) || 0;
  STOCK[name] = (STOCK[name]||0) + add; saveAll(); renderAll();
});
recordsEl.addEventListener('click', (ev)=>{
  const btn = ev.target.closest('button'); if(!btn) return;
  const idd = btn.dataset.id; const act = btn.dataset.act;
  const rec = RECORDS.find(r=>r.id===idd);
  if(!rec) return;
  if(act==='del'){ if(confirm('Eliminar registro?')){ RECORDS = RECORDS.filter(r=>r.id!==idd); saveAll(); renderAll(); } }
  if(act==='edit'){
    const qty = Number(prompt('Cantidad', rec.qty) || rec.qty);
    const price = Number(prompt('Precio unitario', rec.price) || rec.price);
    const client = prompt('Cliente', rec.client||'') || rec.client;
    rec.qty = qty; rec.price = price; rec.total = Number((qty*price).toFixed(2)); rec.client = client; saveAll(); renderAll();
  }
});

// ---- PDF / CSV ----
function genPDF(data, title, filename='reporte.pdf'){
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({unit:'pt', format:'A4'});
  doc.setFontSize(14); doc.text(title, 40, 40);
  let y = 70;
  data.forEach(r=>{
    doc.setFontSize(10);
    doc.text(`${toDay(r.date)} · ${r.type.toUpperCase()} · ${r.name} × ${r.qty} · ${fmt(r.total)} · ${r.pay} ${r.client? '· '+r.client : ''}`, 40, y);
    y += 16; if(y>760){ doc.addPage(); y=40; }
  });
  const totV = data.filter(x=>x.type==='venta').reduce((a,b)=>a+b.total,0);
  const totG = data.filter(x=>x.type==='gasto').reduce((a,b)=>a+b.total,0);
  doc.text(`Total ventas: ${fmt(totV)}`,40,y+10); doc.text(`Total gastos: ${fmt(totG)}`,40,y+28); doc.text(`Saldo: ${fmt(totV - totG)}`,40,y+46);
  doc.save(filename);
}
function exportCSV(data, name='export.csv'){
  const head = 'fecha,tipo,nombre,cantidad,precio,total,pago,cliente\n';
  const rows = data.map(r=>[dayjs(r.date).format('YYYY-MM-DD HH:mm'), r.type, `"${r.name.replaceAll('"','""')}"`, r.qty, r.price, r.total, r.pay, `"${(r.client||'').replaceAll('"','""')}"`].join(',')).join('\n');
  const blob = new Blob([head+rows], {type:'text/csv'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url);
}

// PDF buttons
$('#pdfToday').addEventListener('click', ()=>{ const today = dayjs(); const data = RECORDS.filter(r=> dayjs(r.date).isSame(today,'day')); genPDF(data, 'Reporte - Hoy', 'reporte_hoy.pdf'); });
$('#pdfWeek').addEventListener('click', ()=>{ const w = dayjs(); const data = RECORDS.filter(r=> dayjs(r.date).isoWeek()===w.isoWeek() && dayjs(r.date).year()===w.year()); genPDF(data, 'Reporte - Semana', 'reporte_semana.pdf'); });
$('#pdfMonth').addEventListener('click', ()=>{ const m=dayjs(); const data = RECORDS.filter(r=> dayjs(r.date).month()===m.month() && dayjs(r.date).year()===m.year()); genPDF(data, 'Reporte - Mes', 'reporte_mes.pdf'); });
$('#pdfRange').addEventListener('click', ()=>{ const data = applyFilters(RECORDS); genPDF(data, 'Reporte - Rango', 'reporte_rango.pdf'); });
$('#csvExport').addEventListener('click', ()=> exportCSV(applyFilters(RECORDS), 'registros.csv'));

// ---- Calculadora ----
calcBtn.addEventListener('click', ()=> { const a = Number($('#calcA').value||0); const b = Number($('#calcB').value||0); calcOut.textContent = fmt(a*b); });

// ---- Filters ----
[filterText, filterType, fromDate, toDate].forEach(el => el.addEventListener('input', renderRecords));
clearFilters.addEventListener('click', ()=>{ filterText.value=''; filterType.value='all'; fromDate.value=''; toDate.value=''; renderRecords(); });

// ---- Mode toggle (worker/admin) ----
btnMode.addEventListener('click', ()=>{
  if(MODE === 'worker'){
    const code = prompt('Código administrador:');
    if(code === 'ADMIN123'){ MODE='admin'; btnMode.textContent='Modo: Admin'; alert('Modo admin activado'); }
    else alert('Código inválido');
  } else { MODE='worker'; btnMode.textContent='Modo: Trabajador'; }
  localStorage.setItem('rp_mode', MODE); applyMode();
});
function applyMode(){
  if(MODE==='worker'){
    // hide menu/stock forms to simplify
    $$('.card').forEach(c=>c.style.opacity=1);
    // keep everything visible but you can implement more restrictions (for simplicity, we just change header)
    btnMode.textContent='Modo: Trabajador';
  } else {
    btnMode.textContent='Modo: Admin';
  }
}

// ---- Theme toggle ----
btnDark.addEventListener('click', ()=>{ document.body.classList.toggle('dark'); localStorage.setItem('rp_dark', document.body.classList.contains('dark')); });
if(localStorage.getItem('rp_dark') === 'true') document.body.classList.add('dark');

// ---- Main render ----
function renderAll(){ renderMenuSelect(); renderMenuList(); renderStock(); renderRecords(); computeKPIs(); }
renderAll();
saveAll();
