const DEFAULT_CATEGORIES = {
  expense: ['Alimentation','Transports','Ecole enfants','Achat materiel sport','Électricité/eau/gaz','Loisirs','Dépenses personnelles','Autres','Cadeaux','Santé/médecine','Habitation','Animaux de compagnie','Voyage'],
  income: ['Consultations','Immobilier','Autres revenus'],
  savings: ['Épargne long terme','Investissement','Projet familial','Autre'],
  debt: ['Prêt immobilier','Prêt personnel','Carte de crédit','Autre']
};

const TYPE_LABELS = {
  expense: 'la dépense',
  income: 'le revenu',
  savings: "l'épargne",
  debt: 'le remboursement de dette'
};

const SEED_TRANSACTIONS = [
  {amount:320, category:'Alimentation', note:'Petit dej mild', date:'2026-07-01'},
  {amount:100, category:'Transports', note:'Carburant', date:'2026-07-01'},
  {amount:194, category:'Alimentation', note:'Danube', date:'2026-07-01'},
  {amount:12, category:'Alimentation', note:'Eau', date:'2026-07-01'},
  {amount:350, category:'Ecole enfants', note:'École soussou', date:'2026-07-01'},
  {amount:200, category:'Achat materiel sport', note:'Vélo appartement 1ère mensualité', date:'2026-07-01'},
  {amount:30, category:'Alimentation', note:'HungerStation', date:'2026-07-02'},
  {amount:10, category:'Alimentation', note:'Eau coriandre persil', date:'2026-07-02'},
  {amount:35, category:'Autres', note:'Coiffeur', date:'2026-07-02'},
  {amount:330, category:'Alimentation', note:'Restaurant Riyadh bosphorus', date:'2026-07-10'},
  {amount:90, category:'Transports', note:'Bolt Riyadh', date:'2026-07-10'},
  {amount:300, category:'Transports', note:'Carburant Riyadh', date:'2026-07-10'},
  {amount:1070, category:'Électricité/eau/gaz', note:'Électricité maison', date:'2026-07-07'},
  {amount:115, category:'Dépenses personnelles', note:'Telephone rawda', date:'2026-07-14'},
  {amount:30, category:'Autres', note:'Piles', date:'2026-07-14'},
  {amount:509, category:'Achat materiel sport', note:'Raquette squash', date:'2026-07-14'},
  {amount:1800, category:'Ecole enfants', note:'École été enfants', date:'2026-07-15'},
  {amount:1000, category:'Alimentation', note:'Courses pour 2 semaines', date:'2026-07-15'},
  {amount:140, category:'Transports', note:'Carburant', date:'2026-07-15'},
  {amount:630, category:'Transports', note:'Avion', date:'2026-07-15'},
  {amount:200, category:'Loisirs', note:'Jujitsu', date:'2026-07-15'},
  {amount:110, category:'Autres', note:'Filtres eau', date:'2026-07-15'},
  {amount:110, category:'Électricité/eau/gaz', note:'Filtres eau', date:'2026-07-17'},
  {amount:46, category:'Alimentation', note:'Courses atelier rawda', date:'2026-07-17'},
  {amount:25, category:'Alimentation', note:'Eau', date:'2026-07-17'},
  {amount:126, category:'Alimentation', note:'Courses baqala', date:'2026-07-17'},
  {amount:40, category:'Alimentation', note:'Fruits et légumes', date:'2026-07-17'},
  {amount:56, category:'Alimentation', note:'Level', date:'2026-07-18'},
  {amount:46, category:'Alimentation', note:'Vitamin', date:'2026-07-18'}
].map((t,i)=>({
  id:'seed'+i,
  type:'expense',
  amount:t.amount,
  category:t.category,
  note:t.note,
  enteredBy:'Sofiane',
  date:new Date(t.date).toISOString()
})).concat([{
  id:'seed-income-0',
  type:'income',
  amount:5000,
  category:'Consultations',
  note:'Repris de ton ancien tableau, à corriger si la catégorie ne convient pas',
  enteredBy:'Sofiane',
  date:new Date('2026-07-01').toISOString(),
  allocation:{patrimoine:0, dette:0, disponible:5000}
}]);

const DEFAULT_STATE = {
  settings:{
    allocationPercent:{patrimoine:25, dette:25},
    fixedMonthlyCharges:0,
    bufferTargetMonths:3,
    debtTarget:0,
    thresholdLow:500,
    thresholdHigh:3000,
    startingBalance:5000,
    household:['Sofiane','Épouse'],
    categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES))
  },
  lastReviewed:null,
  transactions: SEED_TRANSACTIONS.slice()
};

let state = null;
let currentType = 'expense';
let currentCat = null;
let currentWhoIndex = 0;
let allocTouched = false;
let settingsCatType = 'expense';

function fmt(n){
  return Math.round(n).toLocaleString('fr-FR') + ' SAR';
}

function loadState(){
  state = window.BudgetStorage.loadState(DEFAULT_STATE);
  if(!state.settings) state.settings = JSON.parse(JSON.stringify(DEFAULT_STATE.settings));
  if(!state.settings.allocationPercent) state.settings.allocationPercent = {patrimoine:25, dette:25};
  if(!state.settings.household) state.settings.household = ['Sofiane','Épouse'];
  if(!state.settings.categories) state.settings.categories = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES));
  if(state.settings.debtTarget === undefined) state.settings.debtTarget = 0;
  if(!state.transactions) state.transactions = [];
  if(state.lastReviewed === undefined) state.lastReviewed = null;
}

function saveState(){
  const ok = window.BudgetStorage.saveState(state);
  flashToast(ok ? 'Enregistré' : 'Erreur de sauvegarde');
}

function flashToast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'), 1400);
}

function monthTransactions(){
  const now = new Date();
  return state.transactions.filter(tx=>{
    const d = new Date(tx.date);
    return d.getMonth()===now.getMonth() && d.getFullYear()===now.getFullYear();
  });
}

function computeTotals(){
  let patrimoine = 0, detteRepaid = 0, netDisponible = 0;
  state.transactions.forEach(tx=>{
    if(tx.type==='income'){
      const alloc = tx.allocation || {patrimoine:0, dette:0, disponible:tx.amount};
      patrimoine += alloc.patrimoine;
      detteRepaid += alloc.dette;
      netDisponible += alloc.disponible;
    } else if(tx.type==='expense'){
      netDisponible -= tx.amount;
    } else if(tx.type==='savings'){
      patrimoine += tx.amount;
      netDisponible -= tx.amount;
    } else if(tx.type==='debt'){
      detteRepaid += tx.amount;
      netDisponible -= tx.amount;
    }
  });
  const available = state.settings.startingBalance + netDisponible;
  return {patrimoine, detteRepaid, available};
}

function needsReview(){
  if(!state.lastReviewed) return true;
  const days = (Date.now() - new Date(state.lastReviewed).getTime()) / 86400000;
  return days >= 7;
}

function topCategoryInsight(){
  const monthTx = monthTransactions().filter(t=>t.type==='expense');
  if(monthTx.length===0) return 'Pas encore de dépense enregistrée ce mois-ci.';
  const totals = {};
  let sum = 0;
  monthTx.forEach(t=>{ totals[t.category]=(totals[t.category]||0)+t.amount; sum+=t.amount; });
  const [topCat, topAmt] = Object.entries(totals).sort((a,b)=>b[1]-a[1])[0];
  const pct = Math.round(topAmt/sum*100);
  return `Ta plus grosse dépense ce mois-ci est ${topCat}, ${Math.round(topAmt).toLocaleString('fr-FR')} SAR, soit ${pct}% de ce que tu as dépensé jusqu'ici. Regarde si ça correspond à ce que tu voulais.`;
}

function renderReviewBanner(){
  const banner = document.getElementById('reviewBanner');
  if(needsReview()){
    banner.style.display = 'block';
    document.getElementById('reviewText').textContent = 'Ton point hebdomadaire. ' + topCategoryInsight();
  } else {
    banner.style.display = 'none';
  }
}

function render(){
  const monthTx = monthTransactions();
  const monthIncomeTx = monthTx.filter(t=>t.type==='income');
  const monthIncome = monthIncomeTx.reduce((s,t)=>s+t.amount,0);
  const monthPatrimoineCut = monthIncomeTx.reduce((s,t)=>s+(t.allocation?t.allocation.patrimoine:0),0);
  const monthDetteCut = monthIncomeTx.reduce((s,t)=>s+(t.allocation?t.allocation.dette:0),0);

  document.getElementById('monthLabel').textContent = new Date().toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
  document.getElementById('ribbonTotal').textContent = fmt(monthIncome);
  renderReviewBanner();

  if(monthIncome>0){
    document.getElementById('ribbonPatrimoine').style.width = (monthPatrimoineCut/monthIncome*100)+'%';
    document.getElementById('ribbonDette').style.width = (monthDetteCut/monthIncome*100)+'%';
    document.getElementById('ribbonFill').style.width = ((monthIncome-monthPatrimoineCut-monthDetteCut)/monthIncome*100)+'%';
  } else {
    document.getElementById('ribbonPatrimoine').style.width = '0%';
    document.getElementById('ribbonDette').style.width = '0%';
    document.getElementById('ribbonFill').style.width = '0%';
  }

  const {patrimoine, detteRepaid, available} = computeTotals();
  document.getElementById('soldeDispo').textContent = fmt(available);
  document.getElementById('patrimoineVal').textContent = fmt(patrimoine);
  document.getElementById('detteVal').textContent = fmt(detteRepaid);

  const target = state.settings.fixedMonthlyCharges * state.settings.bufferTargetMonths;
  if(target > 0){
    const pct = Math.min(100, (patrimoine/target*100));
    document.getElementById('bufferFill').style.width = pct+'%';
    if(patrimoine >= target){
      document.getElementById('bufferTxt').textContent = 'Tampon de sécurité atteint, cette part peut désormais s\'investir plutôt que rester en liquide.';
    } else {
      document.getElementById('bufferTxt').textContent = Math.round(pct)+'% du tampon cible de '+fmt(target);
    }
  } else {
    document.getElementById('bufferFill').style.width='0%';
    document.getElementById('bufferTxt').textContent = 'Renseigne tes charges fixes dans les réglages';
  }

  const debtTarget = state.settings.debtTarget;
  if(debtTarget > 0){
    const pct = Math.min(100, (detteRepaid/debtTarget*100));
    document.getElementById('bufferFillDebt').style.width = pct+'%';
    if(detteRepaid >= debtTarget){
      document.getElementById('bufferTxtDebt').textContent = 'Objectif de remboursement atteint.';
    } else {
      document.getElementById('bufferTxtDebt').textContent = Math.round(pct)+'% remboursé, reste '+fmt(debtTarget-detteRepaid);
    }
  } else {
    document.getElementById('bufferFillDebt').style.width='0%';
    document.getElementById('bufferTxtDebt').textContent = "Renseigne l'objectif de dette dans les réglages";
  }

  renderWhoToggle();
  renderChips();
  renderCatBreakdown();
  renderHistory();
}

function renderWhoToggle(){
  const wrap = document.getElementById('whoToggle');
  wrap.innerHTML = '';
  state.settings.household.forEach((name, idx)=>{
    const b = document.createElement('button');
    const active = idx===currentWhoIndex;
    b.textContent = name;
    b.style.background = active ? 'var(--teal)' : 'transparent';
    b.style.color = active ? 'white' : 'var(--ink-soft)';
    b.style.border = 'none';
    b.style.borderRadius = '10px';
    b.style.padding = '8px 0';
    b.style.flex = '1';
    b.style.fontWeight = '600';
    b.style.cursor = 'pointer';
    b.style.fontFamily = 'inherit';
    b.onclick = ()=>{ currentWhoIndex = idx; renderWhoToggle(); };
    wrap.appendChild(b);
  });
}

function categoriesFor(type){
  return state.settings.categories[type] || [];
}

function renderChips(){
  const cats = categoriesFor(currentType);
  if(!cats.includes(currentCat)) currentCat = cats[0] || '';
  const primary = cats.slice(0,8);
  const overflow = cats.slice(8);
  const row = document.getElementById('chipRow');
  row.innerHTML = '';
  primary.forEach(cat=>{
    const b = document.createElement('button');
    b.className = 'chip' + (cat===currentCat ? ' active':'');
    b.textContent = cat;
    b.onclick = ()=>{ currentCat = cat; document.getElementById('moreCatSelect').value=''; renderChips(); };
    row.appendChild(b);
  });

  const sel = document.getElementById('moreCatSelect');
  sel.innerHTML = '<option value="">Plus de catégories…</option>';
  overflow.forEach(cat=>{
    const o = document.createElement('option');
    o.value = cat; o.textContent = cat;
    sel.appendChild(o);
  });
  sel.style.display = overflow.length ? 'block' : 'none';
  sel.value = overflow.includes(currentCat) ? currentCat : '';
}

function renderCatBreakdown(){
  const monthTx = monthTransactions();
  const el = document.getElementById('catBreakdown');
  if(monthTx.length===0){ el.innerHTML = '<div class="empty">Rien encore ce mois-ci</div>'; return; }

  function groupBy(list){
    const m = {};
    list.forEach(t=>{ m[t.category] = (m[t.category]||0) + t.amount; });
    return Object.entries(m).sort((a,b)=>b[1]-a[1]);
  }
  const groups = [
    {label:'Dépenses', color:'var(--coral)', cls:'expense', data:groupBy(monthTx.filter(t=>t.type==='expense'))},
    {label:'Revenus', color:'var(--teal)', cls:'income', data:groupBy(monthTx.filter(t=>t.type==='income'))},
    {label:'Épargne', color:'var(--gold)', cls:'savings', data:groupBy(monthTx.filter(t=>t.type==='savings'))},
    {label:'Dette', color:'var(--sage)', cls:'debt', data:groupBy(monthTx.filter(t=>t.type==='debt'))}
  ];

  let html = '';
  groups.forEach(g=>{
    if(!g.data.length) return;
    html += `<div class="tx-cat" style="margin:10px 0 4px;color:${g.color}">${g.label}</div>`;
    g.data.forEach(([cat,total])=>{
      html += `<div class="tx-row"><div class="tx-left"><span class="tx-cat">${cat}</span></div><span class="tx-amt ${g.cls}">${Math.round(total).toLocaleString('fr-FR')}</span></div>`;
    });
  });
  el.innerHTML = html || '<div class="empty">Rien encore ce mois-ci</div>';
}

function renderHistory(){
  const list = document.getElementById('txList');
  const recent = state.transactions.slice(-8).reverse();
  if(recent.length===0){
    list.innerHTML = '<div class="empty">Rien encore ce mois-ci</div>';
    return;
  }
  list.innerHTML = '';
  recent.forEach(tx=>{
    const row = document.createElement('div');
    row.className = 'tx-row';
    const d = new Date(tx.date);
    const sign = tx.type==='expense' ? '-' : (tx.type==='income' ? '+' : '→');
    row.innerHTML = `
      <div class="tx-left">
        <span class="tx-cat">${tx.category}</span>
        <span class="tx-note">${tx.note ? tx.note+' · ' : ''}${d.toLocaleDateString('fr-FR')}${tx.enteredBy ? ' · '+tx.enteredBy : ''}</span>
      </div>
      <span class="tx-amt ${tx.type}">${sign}${Math.round(tx.amount).toLocaleString('fr-FR')}</span>
      <button class="tx-del" data-id="${tx.id}">×</button>
    `;
    list.appendChild(row);
  });
  list.querySelectorAll('.tx-del').forEach(btn=>{
    btn.onclick = ()=>{
      state.transactions = state.transactions.filter(t=>t.id !== btn.dataset.id);
      saveState();
      render();
    };
  });
}

function updateNudges(){
  const amt = parseFloat(document.getElementById('amountInput').value) || 0;
  const {thresholdLow, thresholdHigh} = state.settings;
  document.getElementById('nudgeMid').style.display = (currentType==='expense' && amt>=thresholdLow && amt<thresholdHigh) ? 'block':'none';
  document.getElementById('nudgeHigh').style.display = (currentType==='expense' && amt>=thresholdHigh) ? 'block':'none';
}

function updateAllocation(){
  const amt = parseFloat(document.getElementById('amountInput').value) || 0;
  const patrimoineInput = document.getElementById('allocPatrimoine');
  const detteInput = document.getElementById('allocDette');

  if(!allocTouched){
    const pctP = state.settings.allocationPercent.patrimoine;
    const pctD = state.settings.allocationPercent.dette;
    patrimoineInput.value = amt>0 ? Math.round(amt*pctP/100) : '';
    detteInput.value = amt>0 ? Math.round(amt*pctD/100) : '';
  }

  let p = parseFloat(patrimoineInput.value) || 0;
  let d = parseFloat(detteInput.value) || 0;
  if(p+d > amt && amt>=0){
    d = Math.max(0, amt-p);
    detteInput.value = d;
  }
  const dispo = Math.max(0, amt - p - d);
  document.getElementById('allocDispoOut').textContent = fmt(dispo);
}

function setType(type){
  currentType = type;
  document.querySelectorAll('#typeToggle button').forEach(b=>{
    b.classList.toggle('active', b.dataset.type===type);
  });
  const saveBtn = document.getElementById('saveBtn');
  saveBtn.className = 'save-btn ' + type;
  const verbs = {expense:'Enregistrer la dépense', income:'Enregistrer le revenu', savings:"Enregistrer l'épargne", debt:'Enregistrer le remboursement'};
  saveBtn.textContent = verbs[type];
  currentCat = (categoriesFor(type))[0] || '';
  allocTouched = false;
  document.getElementById('allocBox').style.display = type==='income' ? 'block' : 'none';
  if(type==='income') updateAllocation();
  renderChips();
  updateNudges();
}

function handleSave(){
  const amt = parseFloat(document.getElementById('amountInput').value);
  if(!amt || amt<=0){ flashToast('Indique un montant'); return; }
  const note = document.getElementById('noteInput').value.trim();
  const tx = {
    id: Date.now().toString(36)+Math.random().toString(36).slice(2,6),
    type: currentType,
    amount: amt,
    category: currentCat,
    note,
    enteredBy: state.settings.household[currentWhoIndex],
    date: new Date().toISOString()
  };
  if(currentType==='income'){
    const p = Math.max(0, parseFloat(document.getElementById('allocPatrimoine').value) || 0);
    const d = Math.max(0, parseFloat(document.getElementById('allocDette').value) || 0);
    const dispo = Math.max(0, amt - p - d);
    tx.allocation = {patrimoine:p, dette:d, disponible:dispo};
  }
  state.transactions.push(tx);
  saveState();
  document.getElementById('amountInput').value='';
  document.getElementById('noteInput').value='';
  allocTouched = false;
  updateNudges();
  if(currentType==='income') updateAllocation();
  render();
}

function openSettings(){
  const s = state.settings;
  document.getElementById('setPctPatrimoine').value = s.allocationPercent.patrimoine;
  document.getElementById('setPctDette').value = s.allocationPercent.dette;
  document.getElementById('pctDispoOut').textContent = Math.max(0, 100 - s.allocationPercent.patrimoine - s.allocationPercent.dette) + '%';
  document.getElementById('setFixed').value = s.fixedMonthlyCharges;
  document.getElementById('setBufferMonths').value = s.bufferTargetMonths;
  document.getElementById('setDebtTarget').value = s.debtTarget;
  document.getElementById('setLow').value = s.thresholdLow;
  document.getElementById('setHigh').value = s.thresholdHigh;
  document.getElementById('setStart').value = s.startingBalance;
  document.getElementById('setPerson1').value = s.household[0];
  document.getElementById('setPerson2').value = s.household[1];
  settingsCatType = 'expense';
  renderCatTypeToggle();
  renderCatList();
  document.getElementById('overlay').classList.add('show');
}

function updatePctReadout(){
  const p = parseFloat(document.getElementById('setPctPatrimoine').value) || 0;
  const d = parseFloat(document.getElementById('setPctDette').value) || 0;
  document.getElementById('pctDispoOut').textContent = Math.max(0, 100-p-d) + '%';
}

function closeSettings(){
  const s = state.settings;
  s.allocationPercent.patrimoine = Math.min(100, Math.max(0, parseFloat(document.getElementById('setPctPatrimoine').value)||0));
  s.allocationPercent.dette = Math.min(100, Math.max(0, parseFloat(document.getElementById('setPctDette').value)||0));
  s.fixedMonthlyCharges = parseFloat(document.getElementById('setFixed').value)||0;
  s.bufferTargetMonths = parseFloat(document.getElementById('setBufferMonths').value)||0;
  s.debtTarget = parseFloat(document.getElementById('setDebtTarget').value)||0;
  s.thresholdLow = parseFloat(document.getElementById('setLow').value)||0;
  s.thresholdHigh = parseFloat(document.getElementById('setHigh').value)||0;
  s.startingBalance = parseFloat(document.getElementById('setStart').value)||0;
  s.household[0] = document.getElementById('setPerson1').value.trim() || 'Personne 1';
  s.household[1] = document.getElementById('setPerson2').value.trim() || 'Personne 2';
  document.getElementById('overlay').classList.remove('show');
  saveState();
  render();
}

function renderCatTypeToggle(){
  const wrap = document.getElementById('catTypeToggle');
  wrap.innerHTML = '';
  const labels = {expense:'Dépense', income:'Revenu', savings:'Épargne', debt:'Dette'};
  Object.keys(labels).forEach(type=>{
    const b = document.createElement('button');
    b.textContent = labels[type];
    b.className = type===settingsCatType ? 'active' : '';
    b.onclick = ()=>{ settingsCatType = type; renderCatTypeToggle(); renderCatList(); };
    wrap.appendChild(b);
  });
}

function renderCatList(){
  const el = document.getElementById('catList');
  const cats = state.settings.categories[settingsCatType];
  el.innerHTML = '';
  cats.forEach((cat, idx)=>{
    const chip = document.createElement('span');
    chip.className = 'cat-chip';
    chip.innerHTML = `<span>${cat}</span>`;
    const del = document.createElement('button');
    del.textContent = '×';
    del.onclick = ()=>{
      cats.splice(idx,1);
      renderCatList();
    };
    chip.appendChild(del);
    el.appendChild(chip);
  });
}

function addCategory(){
  const input = document.getElementById('catAddInput');
  const val = input.value.trim();
  if(!val) return;
  const cats = state.settings.categories[settingsCatType];
  if(!cats.includes(val)) cats.push(val);
  input.value = '';
  renderCatList();
}

function exportData(){
  window.BudgetStorage.exportStateToFile(state);
  flashToast('Export téléchargé');
}

async function importData(file){
  try{
    const imported = await window.BudgetStorage.importStateFromFile(file);
    if(!imported || !imported.settings || !Array.isArray(imported.transactions)){
      throw new Error('Format inattendu');
    }
    const proceed = confirm('Importer ce fichier remplacera toutes les données actuelles. Continuer ?');
    if(!proceed) return;
    state = imported;
    if(!state.settings.allocationPercent) state.settings.allocationPercent = {patrimoine:25, dette:25};
    if(!state.settings.household) state.settings.household = ['Sofiane','Épouse'];
    if(!state.settings.categories) state.settings.categories = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES));
    if(state.settings.debtTarget === undefined) state.settings.debtTarget = 0;
    saveState();
    openSettings();
    render();
    flashToast('Import réussi');
  }catch(e){
    flashToast('Fichier invalide');
  }
}

document.querySelectorAll('#typeToggle button').forEach(b=>{
  b.onclick = ()=>setType(b.dataset.type);
});
document.getElementById('amountInput').oninput = ()=>{ updateNudges(); if(currentType==='income') updateAllocation(); };
document.getElementById('allocPatrimoine').oninput = ()=>{ allocTouched = true; updateAllocation(); };
document.getElementById('allocDette').oninput = ()=>{ allocTouched = true; updateAllocation(); };
document.getElementById('moreCatSelect').onchange = (e)=>{
  if(e.target.value){ currentCat = e.target.value; renderChips(); }
};
document.getElementById('saveBtn').onclick = handleSave;
document.getElementById('gearBtn').onclick = openSettings;
document.getElementById('closePanel').onclick = closeSettings;
document.getElementById('setPctPatrimoine').oninput = updatePctReadout;
document.getElementById('setPctDette').oninput = updatePctReadout;
document.getElementById('catAddBtn').onclick = addCategory;
document.getElementById('catAddInput').addEventListener('keydown', (e)=>{
  if(e.key==='Enter'){ e.preventDefault(); addCategory(); }
});
document.getElementById('exportBtn').onclick = exportData;
document.getElementById('importBtn').onclick = ()=>document.getElementById('importFile').click();
document.getElementById('importFile').onchange = (e)=>{
  const file = e.target.files[0];
  if(file) importData(file);
  e.target.value = '';
};
document.getElementById('reviewDoneBtn').onclick = ()=>{
  state.lastReviewed = new Date().toISOString();
  saveState();
  render();
};

if('serviceWorker' in navigator){
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('service-worker.js').catch(()=>{});
  });
}

(function init(){
  loadState();
  setType('expense');
  render();
})();
