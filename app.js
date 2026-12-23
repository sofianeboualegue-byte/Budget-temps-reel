const EUR_TO_SAR_RATE = 4.29;

const FIXED_CHARGE_CATEGORIES = ['Loyer', 'Électricité/eau/gaz', 'Téléphonie/Internet'];

const DEFAULT_CATEGORIES = {
  expense: ['Alimentation','Loyer','Transports','Électricité/eau/gaz','Téléphonie/Internet','Ecole enfants','Loisirs','Restaurants','Dépenses personnelles','Achat materiel sport','Autres','Cadeaux','Santé/médecine','Habitation','Assurances','Abonnements','Animaux de compagnie','Voyage'],
  income: ['Consultations','Immobilier','Autres revenus'],
  savings: ['Épargne long terme','Investissement','Projet familial','Autre'],
  debt: ['Prêt immobilier','Prêt personnel','Carte de crédit','Autre']
};

const TYPE_LABELS = {
  expense: 'la dépense',
  income: 'le revenu',
  savings: "l'épargne",
  debt: 'le remboursement'
};

const DEBT_CREDITORS_SEED = [
  {id:'toufik', name:'Toufik', order:1, initialEUR:3500},
  {id:'investisseurs-boucherie', name:'Investisseurs boucherie', order:2, initialEUR:16000},
  {id:'nabil', name:'Nabil', order:3, initialEUR:25000},
  {id:'ex-epouse', name:'Ex-épouse', order:4, initialEUR:25000},
  {id:'parents', name:'Parents', order:5, initialEUR:50000}
];

function eurToSar(eur){ return Math.round(eur * EUR_TO_SAR_RATE); }
function sarToEur(sar){ return sar / EUR_TO_SAR_RATE; }

function defaultDebtSettings(){
  return {
    creditors: DEBT_CREDITORS_SEED.map(c=>({
      id: c.id, name: c.name, order: c.order,
      initialSAR: eurToSar(c.initialEUR),
      remainingSAR: eurToSar(c.initialEUR),
      status: 'actif'
    })),
    targetMonths: 24,
    capMinEUR: 2000,
    capMaxEUR: 4000,
    capTargetEUR: 4000,
    startDate: new Date().toISOString()
  };
}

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
  date:new Date(t.date).toISOString(),
  necessity: FIXED_CHARGE_CATEGORIES.includes(t.category) ? 'besoin' : 'besoin'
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
    thresholdLow:500,
    thresholdHigh:3000,
    startingBalance:5000,
    household:['Sofiane','Épouse'],
    categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
    debt: defaultDebtSettings(),
    _categoriesMigratedV2: true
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
let currentCreditorId = null;
let currentNecessity = 'besoin';
let currentView = 'dashboard';

function fmt(n){
  return Math.round(n).toLocaleString('fr-FR') + ' SAR';
}
function fmtEur(n){
  return Math.round(n).toLocaleString('fr-FR') + ' €';
}

function mergeDefaultCategories(existing){
  Object.keys(DEFAULT_CATEGORIES).forEach(type=>{
    if(!existing[type]) existing[type] = [];
    DEFAULT_CATEGORIES[type].forEach(cat=>{
      if(!existing[type].includes(cat)) existing[type].push(cat);
    });
  });
  return existing;
}

function loadState(){
  state = window.BudgetStorage.loadState(DEFAULT_STATE);
  if(!state.settings) state.settings = JSON.parse(JSON.stringify(DEFAULT_STATE.settings));
  const s = state.settings;
  if(!s.allocationPercent) s.allocationPercent = {patrimoine:25, dette:25};
  if(!s.household) s.household = ['Sofiane','Épouse'];
  if(!s.categories) s.categories = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES));
  if(!s._categoriesMigratedV2){
    mergeDefaultCategories(s.categories);
    s._categoriesMigratedV2 = true;
  }
  if(!s.debt) s.debt = defaultDebtSettings();
  if(s.debt.capMinEUR === undefined) s.debt.capMinEUR = 2000;
  if(s.debt.capMaxEUR === undefined) s.debt.capMaxEUR = 4000;
  if(s.debt.capTargetEUR === undefined) s.debt.capTargetEUR = 4000;
  delete s.debtTarget;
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

/* ---------- Dette : créanciers (méthode boule de neige) ---------- */

function sortedCreditors(){
  return state.settings.debt.creditors.slice().sort((a,b)=>a.order-b.order);
}

function debtTotals(){
  const creditors = state.settings.debt.creditors;
  const totalInitial = creditors.reduce((s,c)=>s+c.initialSAR,0);
  const totalRemaining = creditors.reduce((s,c)=>s+c.remainingSAR,0);
  return {totalInitial, totalRemaining, totalRepaid: totalInitial-totalRemaining};
}

function applyDebtPayment(creditorId, amt){
  const creditor = state.settings.debt.creditors.find(c=>c.id===creditorId);
  if(!creditor) return;
  creditor.remainingSAR = Math.max(0, creditor.remainingSAR - amt);
  creditor.status = creditor.remainingSAR <= 0 ? 'solde' : 'actif';
}

function reverseDebtPayment(creditorId, amt){
  const creditor = state.settings.debt.creditors.find(c=>c.id===creditorId);
  if(!creditor) return;
  creditor.remainingSAR = Math.min(creditor.initialSAR, creditor.remainingSAR + amt);
  creditor.status = creditor.remainingSAR <= 0 ? 'solde' : 'actif';
}

function monthsSinceDebtStart(){
  const start = new Date(state.settings.debt.startDate);
  const now = new Date();
  return Math.max(0, (now.getFullYear()-start.getFullYear())*12 + (now.getMonth()-start.getMonth()));
}

function debtPaceInfo(){
  const debt = state.settings.debt;
  const {totalInitial, totalRemaining} = debtTotals();
  if(totalRemaining <= 0) return {status:'complete', totalInitial, totalRemaining};

  const now = new Date();
  const windowMonths = 3;
  const cutoff = new Date(now.getFullYear(), now.getMonth()-(windowMonths-1), 1);
  const debtTx = state.transactions.filter(t=>t.type==='debt' && new Date(t.date) >= cutoff);
  const monthsElapsed = monthsSinceDebtStart();
  // Un seul mois de recul ne suffit pas à établir un rythme fiable : on attend
  // qu'au moins un mois complet se soit écoulé depuis le début du suivi avant
  // d'extrapoler une échéance, pour éviter une projection trompeuse à partir
  // d'une seule écriture.
  if(debtTx.length === 0 || monthsElapsed < 1){
    return {status:'no-data', totalInitial, totalRemaining};
  }
  const sumRecent = debtTx.reduce((s,t)=>s+t.amount,0);
  const monthsAvailable = Math.max(1, Math.min(windowMonths, monthsElapsed+1));
  const avgMonthlySAR = sumRecent / monthsAvailable;

  const remainingBudgetMonths = Math.max(0, debt.targetMonths - monthsSinceDebtStart());
  const projectedMonths = avgMonthlySAR > 0 ? totalRemaining/avgMonthlySAR : Infinity;
  const requiredMonthlySAR = remainingBudgetMonths > 0 ? totalRemaining/remainingBudgetMonths : totalRemaining;
  const gapSAR = Math.max(0, requiredMonthlySAR - avgMonthlySAR);
  const onTrack = projectedMonths <= remainingBudgetMonths;

  const projectedDate = new Date(now);
  if(isFinite(projectedMonths)) projectedDate.setMonth(projectedDate.getMonth() + Math.ceil(projectedMonths));

  return {
    status: onTrack ? 'on-track' : 'behind',
    totalInitial, totalRemaining,
    avgMonthlySAR, requiredMonthlySAR, gapSAR,
    projectedMonths, projectedDate, remainingBudgetMonths
  };
}

/* ---------- Historique / mois ---------- */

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

/* ---------- Composant : jauge en treillis ---------- */

function latticeMeter(pct, cells){
  cells = cells || 22;
  const clamped = Math.max(0, Math.min(100, pct));
  const lit = Math.round(clamped/100*cells);
  let html = `<div class="lattice-meter" style="--cells:${cells}">`;
  for(let i=0;i<cells;i++){
    html += `<span class="lattice-cell${i<lit?' lit':''}"></span>`;
  }
  html += '</div>';
  return html;
}

/* ---------- Rendu principal ---------- */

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
  const bufferMeter = document.getElementById('bufferMeter');
  if(target > 0){
    const pct = Math.min(100, (patrimoine/target*100));
    bufferMeter.innerHTML = latticeMeter(pct, 18);
    if(patrimoine >= target){
      document.getElementById('bufferTxt').textContent = 'Tampon de sécurité atteint, cette part peut désormais s\'investir plutôt que rester en liquide.';
    } else {
      document.getElementById('bufferTxt').textContent = Math.round(pct)+'% du tampon cible de '+fmt(target);
    }
  } else {
    bufferMeter.innerHTML = latticeMeter(0, 18);
    document.getElementById('bufferTxt').textContent = 'Renseigne tes charges fixes dans les réglages';
  }

  renderWhoToggle();
  renderChips();
  updateNecessityVisibility();
  renderCatBreakdown();
  renderHistory();
  renderDebtSection();
  renderAnalyseView();
}

function renderWhoToggle(){
  const wrap = document.getElementById('whoToggle');
  wrap.innerHTML = '';
  state.settings.household.forEach((name, idx)=>{
    const b = document.createElement('button');
    const active = idx===currentWhoIndex;
    b.textContent = name;
    b.className = 'who-btn' + (active ? ' active' : '');
    b.onclick = ()=>{ currentWhoIndex = idx; renderWhoToggle(); };
    wrap.appendChild(b);
  });
}

function categoriesFor(type){
  return state.settings.categories[type] || [];
}

function renderChips(){
  if(currentType === 'debt'){
    renderCreditorChips();
    return;
  }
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
    b.onclick = ()=>{ currentCat = cat; document.getElementById('moreCatSelect').value=''; renderChips(); updateNecessityVisibility(); };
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

function renderCreditorChips(){
  const row = document.getElementById('chipRow');
  document.getElementById('moreCatSelect').style.display = 'none';
  const creditors = sortedCreditors();
  const active = creditors.filter(c=>c.status==='actif');
  if(!active.find(c=>c.id===currentCreditorId)){
    currentCreditorId = active.length ? active[0].id : (creditors[0] ? creditors[0].id : null);
  }
  row.innerHTML = '';
  if(!creditors.length){
    row.innerHTML = '<div class="empty">Aucun créancier configuré</div>';
    return;
  }
  if(!active.length){
    const msg = document.createElement('div');
    msg.className = 'empty';
    msg.style.width = '100%';
    msg.textContent = 'Toutes les dettes suivies sont remboursées.';
    row.appendChild(msg);
  }
  creditors.forEach(c=>{
    const b = document.createElement('button');
    const solde = c.status === 'solde';
    b.className = 'chip creditor-chip' + (c.id===currentCreditorId ? ' active':'') + (solde ? ' chip-solde' : '');
    b.textContent = solde ? (c.name + ' (soldé)') : c.name;
    b.onclick = ()=>{ currentCreditorId = c.id; currentCat = c.name; renderChips(); };
    row.appendChild(b);
  });
  const chosen = creditors.find(c=>c.id===currentCreditorId);
  currentCat = chosen ? chosen.name : '';
}

function updateNecessityVisibility(){
  const box = document.getElementById('necessityBox');
  const show = currentType === 'expense' && !FIXED_CHARGE_CATEGORIES.includes(currentCat);
  box.style.display = show ? 'flex' : 'none';
  if(!show) currentNecessity = 'besoin';
  document.querySelectorAll('#necessityBox button').forEach(b=>{
    b.classList.toggle('active', b.dataset.necessity===currentNecessity);
  });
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
    const necessityTag = (tx.type==='expense' && tx.necessity==='envie') ? ' · envie' : '';
    row.innerHTML = `
      <div class="tx-left">
        <span class="tx-cat">${tx.category}</span>
        <span class="tx-note">${tx.note ? tx.note+' · ' : ''}${d.toLocaleDateString('fr-FR')}${tx.enteredBy ? ' · '+tx.enteredBy : ''}${necessityTag}</span>
      </div>
      <span class="tx-amt ${tx.type}">${sign}${Math.round(tx.amount).toLocaleString('fr-FR')}</span>
      <button class="tx-del" data-id="${tx.id}">×</button>
    `;
    list.appendChild(row);
  });
  list.querySelectorAll('.tx-del').forEach(btn=>{
    btn.onclick = ()=>{
      const tx = state.transactions.find(t=>t.id===btn.dataset.id);
      if(tx && tx.type==='debt' && tx.creditorId){
        reverseDebtPayment(tx.creditorId, tx.amount);
      }
      state.transactions = state.transactions.filter(t=>t.id !== btn.dataset.id);
      saveState();
      render();
    };
  });
}

/* ---------- Section Dettes ---------- */

function renderDebtSection(){
  const {totalInitial, totalRemaining, totalRepaid} = debtTotals();
  const pct = totalInitial > 0 ? (totalRepaid/totalInitial*100) : 0;
  document.getElementById('debtGlobalMeter').innerHTML = latticeMeter(pct, 30);
  document.getElementById('debtGlobalTxt').textContent =
    `${fmt(totalRepaid)} remboursés sur ${fmt(totalInitial)} (${Math.round(pct)}%) · objectif d'origine ${fmtEur(sarToEur(totalInitial))}`;

  const cardsEl = document.getElementById('creditorCards');
  cardsEl.innerHTML = '';
  sortedCreditors().forEach(c=>{
    const cPct = c.initialSAR>0 ? ((c.initialSAR-c.remainingSAR)/c.initialSAR*100) : 0;
    const card = document.createElement('div');
    card.className = 'creditor-card' + (c.status==='solde' ? ' solde' : '');
    card.innerHTML = `
      <div class="creditor-card-top">
        <span class="creditor-name">${c.order}. ${c.name}</span>
        <span class="creditor-status">${c.status==='solde' ? 'Soldé' : 'Actif'}</span>
      </div>
      <div class="creditor-amounts">${fmt(c.remainingSAR)} restant <span class="creditor-initial">/ ${fmt(c.initialSAR)}</span></div>
      ${latticeMeter(cPct, 16)}
    `;
    cardsEl.appendChild(card);
  });

  const pace = debtPaceInfo();
  const paceEl = document.getElementById('debtPaceCard');
  if(pace.status==='complete'){
    paceEl.className = 'pace-card pace-good';
    paceEl.innerHTML = `<strong>Dette entièrement remboursée.</strong> Bravo — les ${fmt(totalInitial)} initiaux sont soldés.`;
  } else if(pace.status==='no-data'){
    paceEl.className = 'pace-card pace-neutral';
    paceEl.innerHTML = `Pas encore d'historique de remboursement sur les 3 derniers mois — le rythme réel s'affichera dès la première écriture "Dette".`;
  } else if(pace.status==='on-track'){
    paceEl.className = 'pace-card pace-good';
    paceEl.innerHTML = `<strong>Dans les temps.</strong> À ce rythme (~${fmt(pace.avgMonthlySAR)}/mois), la dette restante (${fmt(pace.totalRemaining)}) serait soldée vers <strong>${pace.projectedDate.toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}</strong>, dans l'objectif des ${state.settings.debt.targetMonths} mois.`;
  } else {
    paceEl.className = 'pace-card pace-warn';
    paceEl.innerHTML = `<strong>En retard sur l'objectif.</strong> Au rythme actuel (~${fmt(pace.avgMonthlySAR)}/mois), l'échéance réelle est vers <strong>${pace.projectedDate.toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}</strong> — au-delà des ${state.settings.debt.targetMonths} mois visés. Il faudrait environ <strong>${fmt(pace.gapSAR)} de plus par mois</strong> pour tenir l'objectif.`;
  }
}

/* ---------- Vue Analyse ---------- */

function setView(view){
  currentView = view;
  document.getElementById('dashboardView').style.display = view==='dashboard' ? 'block' : 'none';
  document.getElementById('analyseView').style.display = view==='analyse' ? 'block' : 'none';
  document.querySelectorAll('.view-toggle button').forEach(b=>{
    b.classList.toggle('active', b.dataset.view===view);
  });
}

function buildCategoryBarChart(){
  const monthTx = monthTransactions().filter(t=>t.type==='expense');
  const totals = {};
  let sum = 0;
  monthTx.forEach(t=>{ totals[t.category]=(totals[t.category]||0)+t.amount; sum+=t.amount; });
  const entries = Object.entries(totals).sort((a,b)=>b[1]-a[1]);
  if(!entries.length || sum===0) return '<div class="empty">Pas encore de dépense ce mois-ci</div>';
  const max = entries[0][1];
  return entries.map(([cat,amt])=>{
    const pct = Math.round(amt/sum*100);
    const widthPct = Math.max(4, Math.round(amt/max*100));
    return `
      <div class="bar-row">
        <div class="bar-row-label"><span>${cat}</span><span>${Math.round(amt).toLocaleString('fr-FR')} SAR · ${pct}%</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${widthPct}%"></div></div>
      </div>`;
  }).join('');
}

function lastNMonths(n){
  const now = new Date();
  const out = [];
  for(let i=n-1;i>=0;i--){
    const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
    out.push({year:d.getFullYear(), month:d.getMonth(), label:d.toLocaleDateString('fr-FR',{month:'short'})});
  }
  return out;
}

function monthlyAggregate(year, month){
  const tx = state.transactions.filter(t=>{
    const d = new Date(t.date);
    return d.getFullYear()===year && d.getMonth()===month;
  });
  const income = tx.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const expense = tx.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  return {income, expense};
}

function buildEvolutionChartSVG(){
  const months = lastNMonths(6);
  const data = months.map(m=>Object.assign({}, m, monthlyAggregate(m.year,m.month)));
  const max = Math.max(1, ...data.map(d=>Math.max(d.income,d.expense)));
  const W = 620, H = 210, padL = 8, padB = 24, padT = 10, padR = 8;
  const chartW = W - padL - padR, chartH = H - padT - padB;
  const groupW = chartW / data.length;
  const barW = Math.min(22, groupW/3);

  let bars = '';
  data.forEach((d,i)=>{
    const gx = padL + i*groupW + groupW/2;
    const incH = (d.income/max)*chartH;
    const expH = (d.expense/max)*chartH;
    const incX = gx - barW - 3;
    const expX = gx + 3;
    bars += `<rect x="${incX.toFixed(1)}" y="${(padT+chartH-incH).toFixed(1)}" width="${barW.toFixed(1)}" height="${incH.toFixed(1)}" fill="var(--teal)" rx="2"/>`;
    bars += `<rect x="${expX.toFixed(1)}" y="${(padT+chartH-expH).toFixed(1)}" width="${barW.toFixed(1)}" height="${expH.toFixed(1)}" fill="var(--coral)" rx="2"/>`;
    bars += `<text x="${gx.toFixed(1)}" y="${H-6}" text-anchor="middle" font-size="10" fill="var(--ink-soft)" font-family="inherit">${d.label}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="evo-chart" preserveAspectRatio="xMidYMid meet">${bars}<line x1="${padL}" y1="${padT+chartH}" x2="${W-padR}" y2="${padT+chartH}" stroke="var(--line)" stroke-width="1"/></svg>`;
}

function necessityBreakdown(){
  const monthTx = monthTransactions().filter(t=>t.type==='expense' && !FIXED_CHARGE_CATEGORIES.includes(t.category));
  let besoin=0, envie=0;
  monthTx.forEach(t=>{
    if(t.necessity==='envie') envie+=t.amount; else besoin+=t.amount;
  });
  const total = besoin+envie;
  const besoinPct = total>0 ? Math.round(besoin/total*100) : 0;
  return {besoin, envie, total, besoinPct, enviePct: total>0 ? 100-besoinPct : 0};
}

function buildNecessityRing(){
  const {total, besoinPct, enviePct} = necessityBreakdown();
  if(total===0) return '<div class="empty">Pas encore de dépense discrétionnaire ce mois-ci</div>';
  const r = 52, C = 2*Math.PI*r;
  const besoinLen = C*besoinPct/100;
  return `
    <svg viewBox="0 0 140 140" class="necessity-ring">
      <circle cx="70" cy="70" r="${r}" fill="none" stroke="var(--gold-soft)" stroke-width="15"/>
      <circle cx="70" cy="70" r="${r}" fill="none" stroke="var(--teal)" stroke-width="15"
        stroke-dasharray="${besoinLen.toFixed(1)} ${(C-besoinLen).toFixed(1)}" stroke-linecap="round" transform="rotate(-90 70 70)"/>
      <text x="70" y="65" text-anchor="middle" font-size="24" font-weight="700" fill="var(--teal-dark)" font-family="Georgia, serif">${besoinPct}%</text>
      <text x="70" y="83" text-anchor="middle" font-size="10" fill="var(--ink-soft)" font-family="inherit">besoins</text>
    </svg>
    <div class="necessity-legend">
      <span><span class="dot" style="background:var(--teal)"></span>Besoins · ${besoinPct}%</span>
      <span><span class="dot" style="background:var(--gold-soft);border:1px solid var(--gold)"></span>Envies · ${enviePct}%</span>
    </div>`;
}

function computeAdvice(){
  const tips = [];
  const thisMonth = monthTransactions();
  const now = new Date();
  const prevDate = new Date(now.getFullYear(), now.getMonth()-1, 1);
  const prevTx = state.transactions.filter(t=>{
    const d = new Date(t.date);
    return d.getFullYear()===prevDate.getFullYear() && d.getMonth()===prevDate.getMonth();
  });

  const thisExpense = thisMonth.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  const prevExpense = prevTx.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  if(prevExpense>0){
    const delta = Math.round((thisExpense-prevExpense)/prevExpense*100);
    if(delta >= 15) tips.push({type:'warn', text:`Tes dépenses sont en hausse de ${delta}% par rapport au mois dernier.`});
    else if(delta <= -15) tips.push({type:'good', text:`Tes dépenses ont baissé de ${Math.abs(delta)}% par rapport au mois dernier, continue comme ça.`});
  }

  function catTotals(list){
    const m={};
    list.filter(t=>t.type==='expense').forEach(t=>{ m[t.category]=(m[t.category]||0)+t.amount; });
    return m;
  }
  const curCat = catTotals(thisMonth), prevCat = catTotals(prevTx);
  let worstCat=null, worstDelta=0;
  Object.keys(curCat).forEach(cat=>{
    const before = prevCat[cat]||0;
    const diff = curCat[cat]-before;
    if(before>50 && diff>worstDelta){ worstDelta=diff; worstCat=cat; }
  });
  if(worstCat) tips.push({type:'info', text:`"${worstCat}" a le plus augmenté ce mois-ci (+${Math.round(worstDelta).toLocaleString('fr-FR')} SAR vs mois dernier).`});

  const necessity = necessityBreakdown();
  if(necessity.total>0 && necessity.enviePct > 40){
    tips.push({type:'warn', text:`Les envies représentent ${necessity.enviePct}% de tes dépenses discrétionnaires ce mois-ci (vise plutôt autour de 30%).`});
  }

  const monthIncomeTx = thisMonth.filter(t=>t.type==='income');
  const monthIncome = monthIncomeTx.reduce((s,t)=>s+t.amount,0);
  const monthPatrimoineCut = monthIncomeTx.reduce((s,t)=>s+(t.allocation?t.allocation.patrimoine:0),0);
  if(monthIncome>0){
    const savingsRate = Math.round(monthPatrimoineCut/monthIncome*100);
    const targetRate = state.settings.allocationPercent.patrimoine;
    if(savingsRate < targetRate - 5){
      tips.push({type:'warn', text:`Ton taux d'épargne réel ce mois-ci (${savingsRate}%) est en dessous de ton objectif (${targetRate}%).`});
    }
  }

  const pace = debtPaceInfo();
  if(pace.status==='behind'){
    tips.push({type:'warn', text:`Rythme de remboursement de dette en retard : il faudrait environ ${fmt(pace.gapSAR)} de plus par mois pour tenir l'objectif de ${state.settings.debt.targetMonths} mois.`});
  } else if(pace.status==='on-track'){
    tips.push({type:'good', text:`Rythme de remboursement de dette dans les temps pour l'objectif de ${state.settings.debt.targetMonths} mois.`});
  }

  if(tips.length===0){
    tips.push({type:'info', text:"Pas encore assez de données pour une analyse détaillée : continue à saisir tes écritures, l'analyse s'affinera avec l'historique."});
  }
  return tips;
}

function renderAnalyseView(){
  document.getElementById('categoryBarChart').innerHTML = buildCategoryBarChart();
  document.getElementById('evolutionChart').innerHTML = buildEvolutionChartSVG();
  document.getElementById('necessityRing').innerHTML = buildNecessityRing();

  const tips = computeAdvice();
  const adviceEl = document.getElementById('adviceList');
  adviceEl.innerHTML = tips.map(t=>`<div class="advice-row advice-${t.type}">${t.text}</div>`).join('');
}

/* ---------- Saisie ---------- */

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
  if(type !== 'debt') currentCat = (categoriesFor(type))[0] || '';
  allocTouched = false;
  document.getElementById('allocBox').style.display = type==='income' ? 'block' : 'none';
  if(type==='income') updateAllocation();
  renderChips();
  updateNecessityVisibility();
  updateNudges();
}

function handleSave(){
  const amt = parseFloat(document.getElementById('amountInput').value);
  if(!amt || amt<=0){ flashToast('Indique un montant'); return; }
  if(currentType==='debt' && !currentCreditorId){ flashToast('Choisis un créancier'); return; }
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
  if(currentType==='expense' && !FIXED_CHARGE_CATEGORIES.includes(currentCat)){
    tx.necessity = currentNecessity;
  } else if(currentType==='expense'){
    tx.necessity = 'besoin';
  }
  if(currentType==='debt'){
    tx.creditorId = currentCreditorId;
    applyDebtPayment(currentCreditorId, amt);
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

/* ---------- Réglages ---------- */

function openSettings(){
  const s = state.settings;
  document.getElementById('setPctPatrimoine').value = s.allocationPercent.patrimoine;
  document.getElementById('setPctDette').value = s.allocationPercent.dette;
  document.getElementById('pctDispoOut').textContent = Math.max(0, 100 - s.allocationPercent.patrimoine - s.allocationPercent.dette) + '%';
  document.getElementById('setFixed').value = s.fixedMonthlyCharges;
  document.getElementById('setBufferMonths').value = s.bufferTargetMonths;
  document.getElementById('setDebtTargetMonths').value = s.debt.targetMonths;
  const {totalInitial, totalRemaining} = debtTotals();
  document.getElementById('debtSettingsInfo').textContent =
    `Dette totale suivie : ${fmt(totalInitial)} (${fmtEur(sarToEur(totalInitial))} au taux fixe ${EUR_TO_SAR_RATE}) · reste ${fmt(totalRemaining)} · capacité visée ${fmtEur(s.debt.capTargetEUR)}/mois`;
  document.getElementById('setLow').value = s.thresholdLow;
  document.getElementById('setHigh').value = s.thresholdHigh;
  document.getElementById('setStart').value = s.startingBalance;
  document.getElementById('setPerson1').value = s.household[0];
  document.getElementById('setPerson2').value = s.household[1];
  settingsCatType = 'expense';
  renderCatTypeToggle();
  renderCatList();
  renderInboxStatus();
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
  s.debt.targetMonths = parseFloat(document.getElementById('setDebtTargetMonths').value)||24;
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
    const s = state.settings;
    if(!s.allocationPercent) s.allocationPercent = {patrimoine:25, dette:25};
    if(!s.household) s.household = ['Sofiane','Épouse'];
    if(!s.categories) s.categories = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES));
    if(!s._categoriesMigratedV2){ mergeDefaultCategories(s.categories); s._categoriesMigratedV2 = true; }
    if(!s.debt) s.debt = defaultDebtSettings();
    saveState();
    openSettings();
    render();
    flashToast('Import réussi');
  }catch(e){
    flashToast('Fichier invalide');
  }
}

/* ---------- Boîte de réception ---------- */

function renderInboxStatus(){
  document.getElementById('inboxStatus').textContent = window.BudgetInbox.isPaired()
    ? "Cet appareil est relié : les dépenses dictées arrivent à l'ouverture de l'app."
    : 'Saisis le code reçu pour que les dépenses dictées arrivent sur cet appareil.';
}

function applyInbox(entries){
  const added = window.BudgetInbox.merge(state, entries);
  const ok = window.BudgetStorage.saveState(state);
  render();
  if(!ok) flashToast('Erreur de sauvegarde');
  else if(added) flashToast(added===1 ? '1 dépense reçue' : `${added} dépenses reçues`);
  return ok;
}

async function syncInbox(){
  await window.BudgetInbox.sync(applyInbox);
  renderInboxStatus();
}

async function pairInbox(){
  const input = document.getElementById('inboxCode');
  if(!input.value.trim()) return;
  try{
    await window.BudgetInbox.pair(input.value);
    input.value = '';
    flashToast('Appareil relié');
    await syncInbox();
  }catch(e){
    flashToast(e.status===401 ? 'Code invalide ou expiré' : 'Connexion impossible');
  }
}

document.querySelectorAll('#typeToggle button').forEach(b=>{
  b.onclick = ()=>setType(b.dataset.type);
});
document.querySelectorAll('.view-toggle button').forEach(b=>{
  b.onclick = ()=>setView(b.dataset.view);
});
document.querySelectorAll('#necessityBox button').forEach(b=>{
  b.onclick = ()=>{ currentNecessity = b.dataset.necessity; updateNecessityVisibility(); };
});
document.getElementById('amountInput').oninput = ()=>{ updateNudges(); if(currentType==='income') updateAllocation(); };
document.getElementById('allocPatrimoine').oninput = ()=>{ allocTouched = true; updateAllocation(); };
document.getElementById('allocDette').oninput = ()=>{ allocTouched = true; updateAllocation(); };
document.getElementById('moreCatSelect').onchange = (e)=>{
  if(e.target.value){ currentCat = e.target.value; renderChips(); updateNecessityVisibility(); }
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
document.getElementById('inboxPairBtn').onclick = pairInbox;
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) syncInbox(); });
window.addEventListener('online', syncInbox);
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
  setView('dashboard');
  render();
  syncInbox();
})();
