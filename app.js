(function(){
"use strict";

/* ---------------------------------------------------------
   DATA LOAD
--------------------------------------------------------- */
const DATA = JSON.parse(document.getElementById('dataset').textContent);
// fields: p (provinsi), k (kabupaten), c (kecamatan), d (desa), lat, lon, br, mg, pc, lv

const fmtInt = n => Math.round(n).toLocaleString('id-ID');
const fmtPct = n => n.toLocaleString('id-ID', {minimumFractionDigits:1, maximumFractionDigits:1});

function pctColor(pc){
  if(pc >= 100) return '#2F6B47';
  if(pc >= 90) return '#7FA654';
  if(pc >= 70) return '#C79A3D';
  return '#B0483C';
}
function pctLabel(pc){
  if(pc >= 100) return 'Optimal (100%)';
  if(pc >= 90) return 'Baik (90–99,9%)';
  if(pc >= 70) return 'Berjalan (70–89,9%)';
  return 'Perlu perhatian (<70%)';
}
const LV_LABEL = {V:'Titik Desa', D:'Estimasi Kec.', C:'Estimasi Kab.'};

/* ---------------------------------------------------------
   STATE
--------------------------------------------------------- */
const state = {
  prov: '', kab: '', kec: '', search: '',
  mapLevel: 'desa', mapMetric: 'br',
  dataPage: 1, dataPageSize: 30,
  dataSort: {key:'br', dir:'desc'},
  kabSort: {key:'br', dir:'desc'},
  kecSort: {key:'br', dir:'desc'},
};

/* ---------------------------------------------------------
   FILTERING
--------------------------------------------------------- */
function filteredData(){
  const s = state.search.trim().toLowerCase();
  return DATA.filter(r=>{
    if(state.prov && r.p !== state.prov) return false;
    if(state.kab && r.k !== state.kab) return false;
    if(state.kec && r.c !== state.kec) return false;
    if(s && !(r.d.toLowerCase().includes(s) || r.c.toLowerCase().includes(s) || r.k.toLowerCase().includes(s))) return false;
    return true;
  });
}

/* ---------------------------------------------------------
   FILTER DROPDOWNS
--------------------------------------------------------- */
function uniqueSorted(arr){ return Array.from(new Set(arr)).sort((a,b)=>a.localeCompare(b,'id')); }

function populateSelect(sel, values, allLabel){
  const cur = sel.value;
  sel.innerHTML = '';
  const optAll = document.createElement('option');
  optAll.value = ''; optAll.textContent = allLabel;
  sel.appendChild(optAll);
  values.forEach(v=>{
    const o = document.createElement('option');
    o.value = v; o.textContent = v;
    sel.appendChild(o);
  });
  if(values.includes(cur)) sel.value = cur; else sel.value = '';
}

function refreshFilterOptions(){
  const provScope = DATA;
  populateSelect(document.getElementById('fProv'), uniqueSorted(provScope.map(r=>r.p)), 'Semua Provinsi');

  const kabScope = state.prov ? DATA.filter(r=>r.p===state.prov) : DATA;
  populateSelect(document.getElementById('fKab'), uniqueSorted(kabScope.map(r=>r.k)), 'Semua Kabupaten/Kota');

  let kecScope = DATA;
  if(state.prov) kecScope = kecScope.filter(r=>r.p===state.prov);
  if(state.kab) kecScope = kecScope.filter(r=>r.k===state.kab);
  populateSelect(document.getElementById('fKec'), uniqueSorted(kecScope.map(r=>r.c)), 'Semua Kecamatan');

  document.getElementById('fProv').value = state.prov;
  document.getElementById('fKab').value = state.kab;
  document.getElementById('fKec').value = state.kec;
}

function updateFilterNote(){
  const n = filteredData().length;
  const parts = [];
  if(state.prov) parts.push(state.prov);
  if(state.kab) parts.push(state.kab);
  if(state.kec) parts.push(state.kec);
  const scope = parts.length ? parts.join(' › ') : 'Seluruh wilayah perbatasan';
  document.getElementById('filterNote').textContent = `${scope} · ${n.toLocaleString('id-ID')} desa`;
}

/* ---------------------------------------------------------
   AGGREGATION HELPERS
--------------------------------------------------------- */
function aggregateBy(rows, keyFn, extra){
  const map = new Map();
  rows.forEach(r=>{
    const key = keyFn(r);
    if(!map.has(key)){
      map.set(key, {key, n:0, br:0, mg:0, pcSum:0, latSum:0, lonSum:0, sample:r});
    }
    const a = map.get(key);
    a.n++; a.br += r.br; a.mg += r.mg; a.pcSum += r.pc;
    a.latSum += r.lat; a.lonSum += r.lon;
  });
  const out = [];
  map.forEach(a=>{
    out.push({
      key:a.key, n:a.n, br:a.br, mg:a.mg,
      pc: a.pcSum / a.n,
      lat: a.latSum / a.n, lon: a.lonSum / a.n,
      sample: a.sample
    });
  });
  return out;
}

/* ---------------------------------------------------------
   RENDER: RINGKASAN
--------------------------------------------------------- */
function renderRingkasan(){
  const rows = filteredData();
  const nDesa = rows.length;
  const nKab = new Set(rows.map(r=>r.p+'|'+r.k)).size;
  const nKec = new Set(rows.map(r=>r.p+'|'+r.k+'|'+r.c)).size;
  const nProv = new Set(rows.map(r=>r.p)).size;
  const totalBr = rows.reduce((s,r)=>s+r.br,0);
  const totalMg = rows.reduce((s,r)=>s+r.mg,0);
  const meanPc = rows.length ? rows.reduce((s,r)=>s+r.pc,0)/rows.length : 0;

  document.getElementById('heroDesaCount').textContent = nDesa.toLocaleString('id-ID');
  document.getElementById('heroPct').innerHTML = fmtPct(meanPc).replace('.',',') + '<small>% rata-rata PBP telah menerima bantuan</small>';

  // silo bar buckets
  const buckets = [
    {label:'100%', color:'#2F6B47', n:0},
    {label:'90–99,9%', color:'#7FA654', n:0},
    {label:'70–89,9%', color:'#C79A3D', n:0},
    {label:'<70%', color:'#B0483C', n:0},
  ];
  rows.forEach(r=>{
    if(r.pc>=100) buckets[0].n++;
    else if(r.pc>=90) buckets[1].n++;
    else if(r.pc>=70) buckets[2].n++;
    else buckets[3].n++;
  });
  const siloBar = document.getElementById('siloBar');
  siloBar.innerHTML = '';
  buckets.forEach(b=>{
    if(b.n===0) return;
    const seg = document.createElement('div');
    seg.className = 'silo-seg';
    seg.style.width = (b.n / (nDesa||1) * 100) + '%';
    seg.style.background = b.color;
    seg.title = `${b.label}: ${b.n} desa`;
    siloBar.appendChild(seg);
  });
  const siloLegend = document.getElementById('siloLegend');
  siloLegend.innerHTML = buckets.map(b=>`<span><span class="dot" style="background:${b.color}"></span>${b.label} &middot; ${b.n.toLocaleString('id-ID')} desa</span>`).join('');

  // KPI cards
  const kpis = [
    {eyebrow:'Desa/Kelurahan Terpetakan', value:nDesa.toLocaleString('id-ID'), unit:'desa', sub:`di ${nKec.toLocaleString('id-ID')} kecamatan`},
    {eyebrow:'Cakupan Wilayah', value:nKab.toLocaleString('id-ID'), unit:'kab/kota', sub:`${nProv.toLocaleString('id-ID')} provinsi perbatasan`},
    {eyebrow:'Realisasi Beras', value:fmtInt(totalBr/1000), unit:'ton', sub:`setara ${totalBr.toLocaleString('id-ID')} kg`},
    {eyebrow:'Realisasi Minyak Goreng', value:fmtInt(totalMg/1000), unit:'ton', sub:`setara ${totalMg.toLocaleString('id-ID')} liter`},
  ];
  document.getElementById('kpiGrid').innerHTML = kpis.map(k=>`
    <div class="kpi-card">
      <div class="kpi-eyebrow">${k.eyebrow}</div>
      <div class="kpi-value">${k.value}<span class="unit">${k.unit}</span></div>
      <div class="kpi-sub">${k.sub}</div>
    </div>`).join('');

  // low performing desa list (top 8)
  const low = rows.filter(r=>r.pc<100).sort((a,b)=>a.pc-b.pc).slice(0,8);
  document.getElementById('lowList').innerHTML = low.length ? low.map(r=>`
    <div class="rank-row">
      <div class="name">${r.d}<span class="sub">${r.c}, ${r.k}</span></div>
      <span class="badge ${r.pc<70?'badge-red':(r.pc<90?'badge-gold':'badge-green')}">${fmtPct(r.pc)}%</span>
    </div>`).join('') : '<div class="rank-row"><div class="name">Seluruh desa pada cakupan ini telah mencapai realisasi 100%.</div></div>';

  // low kab concentration (count of desa <100% per kab)
  const kabLow = new Map();
  rows.forEach(r=>{
    if(r.pc<100){
      const key = r.k+'|'+r.p;
      kabLow.set(key, (kabLow.get(key)||0)+1);
    }
  });
  const kabLowArr = Array.from(kabLow.entries()).map(([key,n])=>({k:key.split('|')[0], p:key.split('|')[1], n})).sort((a,b)=>b.n-a.n).slice(0,8);
  const maxLow = kabLowArr.length ? kabLowArr[0].n : 1;
  document.getElementById('lowKabList').innerHTML = kabLowArr.length ? kabLowArr.map(x=>`
    <div class="rank-row">
      <div class="name">${x.k}<span class="sub">${x.p}</span></div>
      <div class="rank-bar-wrap"><div class="rank-bar" style="width:${x.n/maxLow*100}%; background:var(--red)"></div></div>
      <span class="rank-val">${x.n} desa</span>
    </div>`).join('') : '<div class="rank-row"><div class="name">Tidak ada kabupaten/kota dengan desa di bawah 100% pada cakupan ini.</div></div>';

  // provinsi table
  const byProv = aggregateBy(rows, r=>r.p);
  byProv.sort((a,b)=>b.br-a.br);
  const provKabCount = new Map();
  rows.forEach(r=>{
    const key=r.p;
    if(!provKabCount.has(key)) provKabCount.set(key, new Set());
    provKabCount.get(key).add(r.k);
  });
  document.getElementById('provTable').querySelector('tbody').innerHTML = byProv.map(a=>`
    <tr>
      <td>${a.key}</td>
      <td class="num">${provKabCount.get(a.key).size}</td>
      <td class="num">${a.n.toLocaleString('id-ID')}</td>
      <td class="num">${a.br.toLocaleString('id-ID')}</td>
      <td class="num">${a.mg.toLocaleString('id-ID')}</td>
      <td class="num"><span class="badge ${a.pc>=99.5?'badge-green':(a.pc>=90?'badge-gold':'badge-red')}">${fmtPct(a.pc)}%</span></td>
    </tr>`).join('');
}

/* ---------------------------------------------------------
   RENDER: MAP
--------------------------------------------------------- */
let map, clusterLayer, plainLayer;
function initMap(){
  map = L.map('map', {scrollWheelZoom:true}).setView([-2.5, 118], 5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  clusterLayer = L.markerClusterGroup({maxClusterRadius:45, spiderfyOnMaxZoom:true});
  plainLayer = L.layerGroup();
}

function radiusScale(value, maxValue, minR, maxR){
  if(maxValue<=0) return minR;
  const t = Math.sqrt(Math.max(value,0)/maxValue);
  return minR + t*(maxR-minR);
}

function popupHTML(title, breadcrumb, br, mg, pc, extraRow){
  return `<div class="popup-card">
    <div class="p-title">${title}</div>
    <div class="p-breadcrumb">${breadcrumb}</div>
    <div class="p-row"><span>Realisasi Beras</span><span>${br.toLocaleString('id-ID')} kg</span></div>
    <div class="p-row"><span>Realisasi Migor</span><span>${mg.toLocaleString('id-ID')} L</span></div>
    <div class="p-row"><span>% PBP Penerima</span><span>${fmtPct(pc)}%</span></div>
    ${extraRow||''}
  </div>`;
}

function renderMap(){
  if(!map) initMap();
  clusterLayer.clearLayers();
  plainLayer.clearLayers();
  const rows = filteredData();
  const metricKey = state.mapMetric;
  document.getElementById('mapCount').textContent = '';

  if(state.mapLevel === 'desa'){
    const maxV = rows.reduce((m,r)=>Math.max(m,r[metricKey]),1);
    rows.forEach(r=>{
      if(r.lat==null||r.lon==null) return;
      const radius = radiusScale(r[metricKey], maxV, 4, 15);
      const marker = L.circleMarker([r.lat,r.lon], {
        radius, color:'#fff', weight:1, fillColor:pctColor(r.pc), fillOpacity:.85
      });
      const extra = `<div class="p-row"><span>Sumber titik</span><span class="pill-src pill-${r.lv}">${LV_LABEL[r.lv]}</span></div>`;
      marker.bindPopup(popupHTML(r.d, `${r.c}, ${r.k}, ${r.p}`, r.br, r.mg, r.pc, extra));
      clusterLayer.addLayer(marker);
    });
    if(map.hasLayer(plainLayer)) map.removeLayer(plainLayer);
    if(!map.hasLayer(clusterLayer)) map.addLayer(clusterLayer);
    document.getElementById('mapCount').textContent = `${rows.length.toLocaleString('id-ID')} titik desa/kelurahan`;
  } else {
    const keyFn = state.mapLevel === 'kecamatan' ? (r=>r.p+'|'+r.k+'|'+r.c) : (r=>r.p+'|'+r.k);
    const agg = aggregateBy(rows, keyFn);
    const maxV = agg.reduce((m,a)=>Math.max(m,a[metricKey]),1);
    agg.forEach(a=>{
      const radius = radiusScale(a[metricKey], maxV, 6, 34);
      const marker = L.circleMarker([a.lat,a.lon], {
        radius, color:'#fff', weight:1.4, fillColor:pctColor(a.pc), fillOpacity:.8
      });
      const title = state.mapLevel==='kecamatan' ? a.sample.c : a.sample.k;
      const breadcrumb = state.mapLevel==='kecamatan' ? `${a.sample.k}, ${a.sample.p} · ${a.n} desa` : `${a.sample.p} · ${a.n} desa`;
      marker.bindPopup(popupHTML(title, breadcrumb, a.br, a.mg, a.pc));
      plainLayer.addLayer(marker);
    });
    if(map.hasLayer(clusterLayer)) map.removeLayer(clusterLayer);
    if(!map.hasLayer(plainLayer)) map.addLayer(plainLayer);
    document.getElementById('mapCount').textContent = `${agg.length.toLocaleString('id-ID')} titik ${state.mapLevel}`;
  }
}

/* ---------------------------------------------------------
   RENDER: ANALISIS
--------------------------------------------------------- */
let chartKabBeras, chartKabMigor;
function renderAnalisis(){
  const rows = filteredData();
  const byKab = aggregateBy(rows, r=>r.p+' › '+r.k);
  const byKec = aggregateBy(rows, r=>r.c+' ('+r.k+')');

  // charts: top 15 by beras / migor
  const topBeras = [...byKab].sort((a,b)=>b.br-a.br).slice(0,15);
  const topMigor = [...byKab].sort((a,b)=>b.mg-a.mg).slice(0,15);

  const ctx1 = document.getElementById('chartKabBeras').getContext('2d');
  if(chartKabBeras) chartKabBeras.destroy();
  chartKabBeras = new Chart(ctx1, {
    type:'bar',
    data:{ labels:topBeras.map(a=>a.key), datasets:[{ label:'Beras (kg)', data:topBeras.map(a=>a.br), backgroundColor:'#C79A3D', borderRadius:4 }] },
    options:{ indexAxis:'y', responsive:true, plugins:{legend:{display:false}}, scales:{x:{ticks:{callback:v=>Number(v).toLocaleString('id-ID')}}} }
  });

  const ctx2 = document.getElementById('chartKabMigor').getContext('2d');
  if(chartKabMigor) chartKabMigor.destroy();
  chartKabMigor = new Chart(ctx2, {
    type:'bar',
    data:{ labels:topMigor.map(a=>a.key), datasets:[{ label:'Minyak Goreng (L)', data:topMigor.map(a=>a.mg), backgroundColor:'#2E6E8E', borderRadius:4 }] },
    options:{ indexAxis:'y', responsive:true, plugins:{legend:{display:false}}, scales:{x:{ticks:{callback:v=>Number(v).toLocaleString('id-ID')}}} }
  });

  renderRankTable('kabRankTable', byKab, state.kabSort, 'kabSort');
  renderRankTable('kecRankTable', byKec, state.kecSort, 'kecSort');
}

function renderRankTable(tableId, agg, sort, stateKey){
  const sorted = [...agg].sort((a,b)=>{
    let av, bv;
    if(sort.key==='n'||sort.key==='br'||sort.key==='mg'||sort.key==='pc'){ av=a[sort.key]; bv=b[sort.key]; }
    else { av=a.key; bv=b.key; }
    if(typeof av === 'string') return sort.dir==='asc' ? av.localeCompare(bv,'id') : bv.localeCompare(av,'id');
    return sort.dir==='asc' ? av-bv : bv-av;
  });
  const tbody = document.querySelector('#'+tableId+' tbody');
  tbody.innerHTML = sorted.map(a=>`
    <tr>
      <td>${a.key}</td>
      <td class="num">${a.n.toLocaleString('id-ID')}</td>
      <td class="num">${a.br.toLocaleString('id-ID')}</td>
      <td class="num">${a.mg.toLocaleString('id-ID')}</td>
      <td class="num"><span class="badge ${a.pc>=99.5?'badge-green':(a.pc>=90?'badge-gold':'badge-red')}">${fmtPct(a.pc)}%</span></td>
    </tr>`).join('');

  document.querySelectorAll('#'+tableId+' thead th').forEach(th=>{
    const key = th.getAttribute('data-key');
    th.querySelector('.arrow')?.remove();
    if(key===sort.key){
      const arrow = document.createElement('span');
      arrow.className='arrow';
      arrow.textContent = sort.dir==='asc' ? '▲' : '▼';
      th.appendChild(arrow);
    }
  });
}

/* ---------------------------------------------------------
   RENDER: DATA TABLE
--------------------------------------------------------- */
function renderDataTable(){
  let rows = filteredData();
  const sort = state.dataSort;
  rows = [...rows].sort((a,b)=>{
    let av=a[sort.key], bv=b[sort.key];
    if(typeof av === 'string') return sort.dir==='asc' ? av.localeCompare(bv,'id') : bv.localeCompare(av,'id');
    return sort.dir==='asc' ? av-bv : bv-av;
  });

  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total/state.dataPageSize));
  if(state.dataPage > pageCount) state.dataPage = pageCount;
  const startIdx = (state.dataPage-1)*state.dataPageSize;
  const pageRows = rows.slice(startIdx, startIdx+state.dataPageSize);

  document.querySelector('#dataTable tbody').innerHTML = pageRows.map(r=>`
    <tr>
      <td>${r.p}</td><td>${r.k}</td><td>${r.c}</td><td>${r.d}</td>
      <td class="num">${r.br.toLocaleString('id-ID')}</td>
      <td class="num">${r.mg.toLocaleString('id-ID')}</td>
      <td class="num"><span class="badge ${r.pc>=99.5?'badge-green':(r.pc>=90?'badge-gold':(r.pc>=70?'badge-gold':'badge-red'))}">${fmtPct(r.pc)}%</span></td>
      <td><span class="pill-src pill-${r.lv}">${LV_LABEL[r.lv]}</span></td>
    </tr>`).join('');

  document.getElementById('dataCount').textContent = `${total.toLocaleString('id-ID')} baris pada cakupan saat ini`;
  document.getElementById('pgInfo').textContent = `Menampilkan ${total?startIdx+1:0}–${Math.min(startIdx+state.dataPageSize,total)} dari ${total.toLocaleString('id-ID')}`;

  // pagination controls (compact)
  const pg = document.getElementById('pgControls');
  pg.innerHTML = '';
  const mkBtn = (label, page, disabled, active)=>{
    const b = document.createElement('button');
    b.className = 'pg-btn'+(active?' active':'');
    b.textContent = label;
    b.disabled = !!disabled;
    b.addEventListener('click', ()=>{ state.dataPage = page; renderDataTable(); });
    return b;
  };
  pg.appendChild(mkBtn('‹', Math.max(1,state.dataPage-1), state.dataPage===1));
  const windowSize = 5;
  let startP = Math.max(1, state.dataPage-2);
  let endP = Math.min(pageCount, startP+windowSize-1);
  startP = Math.max(1, endP-windowSize+1);
  for(let p=startP; p<=endP; p++) pg.appendChild(mkBtn(String(p), p, false, p===state.dataPage));
  pg.appendChild(mkBtn('›', Math.min(pageCount,state.dataPage+1), state.dataPage===pageCount));

  document.querySelectorAll('#dataTable thead th').forEach(th=>{
    const key = th.getAttribute('data-key');
    th.querySelector('.arrow')?.remove();
    if(key===sort.key){
      const arrow = document.createElement('span');
      arrow.className='arrow';
      arrow.textContent = sort.dir==='asc' ? '▲' : '▼';
      th.appendChild(arrow);
    }
  });
}

/* ---------------------------------------------------------
   CSV EXPORT
--------------------------------------------------------- */
function toCSV(rows, columns){
  const esc = v => {
    const s = String(v ?? '');
    return /[",;\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s;
  };
  const header = columns.map(c=>esc(c.label)).join(';');
  const body = rows.map(r=>columns.map(c=>esc(c.get(r))).join(';')).join('\n');
  return '\uFEFF'+header+'\n'+body;
}
function downloadCSV(filename, csvString){
  const blob = new Blob([csvString], {type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const DESA_COLS = [
  {label:'Provinsi', get:r=>r.p}, {label:'Kabupaten/Kota', get:r=>r.k},
  {label:'Kecamatan', get:r=>r.c}, {label:'Desa/Kelurahan', get:r=>r.d},
  {label:'Realisasi Beras (kg)', get:r=>r.br}, {label:'Realisasi Migor (liter)', get:r=>r.mg},
  {label:'% PBP Penerima', get:r=>r.pc.toFixed(2)}, {label:'Sumber Titik Koordinat', get:r=>LV_LABEL[r.lv]},
];
const AGG_COLS = [
  {label:'Wilayah', get:a=>a.key}, {label:'Jumlah Desa', get:a=>a.n},
  {label:'Realisasi Beras (kg)', get:a=>a.br}, {label:'Realisasi Migor (liter)', get:a=>a.mg},
  {label:'% PBP Penerima (rata-rata)', get:a=>a.pc.toFixed(2)},
];

/* ---------------------------------------------------------
   RENDER ALL / TAB SWITCH
--------------------------------------------------------- */
function renderAll(){
  refreshFilterOptions();
  updateFilterNote();
  renderRingkasan();
  renderMap();
  renderAnalisis();
  state.dataPage = 1;
  renderDataTable();
}

function renderActiveTabOnly(){
  updateFilterNote();
  const active = document.querySelector('.tab-btn.active').getAttribute('data-tab');
  if(active==='ringkasan') renderRingkasan();
  else if(active==='peta') renderMap();
  else if(active==='analisis') renderAnalisis();
  else if(active==='data'){ state.dataPage=1; renderDataTable(); }
}

/* ---------------------------------------------------------
   EVENTS
--------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', ()=>{

  // methodology stats
  const total = DATA.length;
  const cV = DATA.filter(r=>r.lv==='V').length;
  const cD = DATA.filter(r=>r.lv==='D').length;
  const cC = DATA.filter(r=>r.lv==='C').length;
  document.getElementById('methoStats').textContent =
    `${cV.toLocaleString('id-ID')} desa (${(cV/total*100).toFixed(1)}%) cocok tepat pada level desa, `+
    `${cD.toLocaleString('id-ID')} desa (${(cD/total*100).toFixed(1)}%) pada level kecamatan, dan `+
    `${cC.toLocaleString('id-ID')} desa (${(cC/total*100).toFixed(1)}%) pada level kabupaten/kota.`;

  // tab nav
  document.querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.getAttribute('data-tab');
      document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
      document.getElementById('view-'+tab).classList.add('active');
      document.getElementById('sidebar').classList.remove('open');
      if(tab==='ringkasan'){ renderRingkasan(); }
      else if(tab==='peta'){ setTimeout(()=>{ if(map) map.invalidateSize(); renderMap(); }, 60); }
      else if(tab==='analisis'){ setTimeout(()=>{ renderAnalisis(); }, 60); }
      else if(tab==='data'){ renderDataTable(); }
    });
  });

  // mobile menu
  document.getElementById('menuBtn').addEventListener('click', ()=>{
    document.getElementById('sidebar').classList.toggle('open');
  });

  // filters
  document.getElementById('fProv').addEventListener('change', e=>{
    state.prov = e.target.value; state.kab=''; state.kec='';
    refreshFilterOptions(); renderActiveTabOnly();
  });
  document.getElementById('fKab').addEventListener('change', e=>{
    state.kab = e.target.value; state.kec='';
    refreshFilterOptions(); renderActiveTabOnly();
  });
  document.getElementById('fKec').addEventListener('change', e=>{
    state.kec = e.target.value;
    refreshFilterOptions(); renderActiveTabOnly();
  });
  let searchTimer;
  document.getElementById('fSearch').addEventListener('input', e=>{
    clearTimeout(searchTimer);
    searchTimer = setTimeout(()=>{ state.search = e.target.value; renderActiveTabOnly(); }, 200);
  });
  document.getElementById('resetBtn').addEventListener('click', ()=>{
    state.prov=''; state.kab=''; state.kec=''; state.search='';
    document.getElementById('fSearch').value='';
    refreshFilterOptions(); renderActiveTabOnly();
  });

  // map toolbar
  document.querySelectorAll('#levelSeg .seg-btn').forEach(b=>{
    b.addEventListener('click', ()=>{
      document.querySelectorAll('#levelSeg .seg-btn').forEach(x=>x.classList.remove('active'));
      b.classList.add('active');
      state.mapLevel = b.getAttribute('data-level');
      renderMap();
    });
  });
  document.querySelectorAll('#metricSeg .seg-btn').forEach(b=>{
    b.addEventListener('click', ()=>{
      document.querySelectorAll('#metricSeg .seg-btn').forEach(x=>x.classList.remove('active'));
      b.classList.add('active');
      state.mapMetric = b.getAttribute('data-metric');
      renderMap();
    });
  });

  // rank table sorting
  document.querySelectorAll('#kabRankTable thead th').forEach(th=>{
    th.addEventListener('click', ()=>{
      const key = th.getAttribute('data-key');
      if(state.kabSort.key===key) state.kabSort.dir = state.kabSort.dir==='asc'?'desc':'asc';
      else { state.kabSort.key=key; state.kabSort.dir='desc'; }
      renderAnalisis();
    });
  });
  document.querySelectorAll('#kecRankTable thead th').forEach(th=>{
    th.addEventListener('click', ()=>{
      const key = th.getAttribute('data-key');
      if(state.kecSort.key===key) state.kecSort.dir = state.kecSort.dir==='asc'?'desc':'asc';
      else { state.kecSort.key=key; state.kecSort.dir='desc'; }
      renderAnalisis();
    });
  });

  // data table sorting
  document.querySelectorAll('#dataTable thead th').forEach(th=>{
    th.addEventListener('click', ()=>{
      const key = th.getAttribute('data-key');
      if(state.dataSort.key===key) state.dataSort.dir = state.dataSort.dir==='asc'?'desc':'asc';
      else { state.dataSort.key=key; state.dataSort.dir = (key==='pc'||key==='br'||key==='mg') ? 'desc' : 'asc'; }
      state.dataPage = 1;
      renderDataTable();
    });
  });

  // downloads
  document.getElementById('dlFilteredBtn').addEventListener('click', ()=>{
    downloadCSV('data_desa_terfilter.csv', toCSV(filteredData(), DESA_COLS));
  });
  document.getElementById('dlAllBtn').addEventListener('click', ()=>{
    downloadCSV('data_desa_seluruh.csv', toCSV(DATA, DESA_COLS));
  });
  document.getElementById('dlKabBtn').addEventListener('click', ()=>{
    const agg = aggregateBy(filteredData(), r=>r.p+' › '+r.k);
    downloadCSV('ringkasan_kabupaten.csv', toCSV(agg, AGG_COLS));
  });
  document.getElementById('dlKecBtn').addEventListener('click', ()=>{
    const agg = aggregateBy(filteredData(), r=>r.c+' ('+r.k+')');
    downloadCSV('ringkasan_kecamatan.csv', toCSV(agg, AGG_COLS));
  });

  initMap();
  renderAll();
});

})();
