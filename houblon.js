(() => {
const $ = s => document.querySelector(s);
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const uniq = k => [...new Set(beers.map(b => String(b[k] || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
let liste = [];

$('meta[name=viewport]').content = 'width=device-width, initial-scale=1, viewport-fit=cover';
$('meta[name=theme-color]').content = '#0a0f08';
$('header h1').firstChild.textContent = 'Maltésaurus ';
$('header h1').insertAdjacentHTML('afterbegin', `<svg class="logo" viewBox="0 0 64 66" aria-hidden="true"><defs><path id="hp" d="M0 0C8 1 10 10 0 16C-10 10-8 1 0 0"/><g id="gr"><ellipse rx="4" ry="8" fill="#efd489" stroke="#5a3a10" stroke-width="1.2"/><path d="M0-6Q2 0 0 6M0-8V-13" fill="none" stroke="#8a631f" stroke-width="1.1"/></g></defs><g transform="translate(31 0) scale(1.55)" fill="#52682f" stroke="#8b9a4c" stroke-width=".7" opacity=".85"><use href="#hp" y="26"/><use href="#hp" x="-9" y="19"/><use href="#hp" x="9" y="19"/><use href="#hp" y="15"/><use href="#hp" x="-9" y="9"/><use href="#hp" x="9" y="9"/><use href="#hp" y="2"/></g><path d="M43 31h5q7 0 7 7v6q0 7-7 7h-5" fill="none" stroke="#e8d9a8" stroke-width="4"/><path d="M17 24h28v32q0 6-6 6H23q-6 0-6-6Z" fill="#c47a18" stroke="#f0dfae" stroke-width="2"/><path d="M16 26q-5-8 4-10 1-8 10-5 7-6 12 2 9 0 5 11-3 6-7 1-4 5-9 1-5 4-8 0-4 3-7 0Z" fill="#f6efd8"/><use href="#gr" transform="translate(24 47) rotate(-32)"/><use href="#gr" transform="translate(31 44)"/><use href="#gr" transform="translate(38 47) rotate(32)"/></svg>`);

/* Formulaire rangé par catégories */
const form = $('#tabForm form'), actions = form.querySelector('.actions');
const lab = id => $('#' + id).closest('label');
[['La bière', [lab('bNom'), $('#bBrasserie').closest('.suggest-box'), lab('bEphemere')]],
 ['Son terroir', [form.querySelector('.row-3')]],
 ['Dans le verre', [$('#bStyle').closest('.suggest-box'), $('#bFermentation').closest('.inline-field').parentElement, ...form.querySelectorAll('.metrics-row')]],
 ['Photo et codes-barres', [lab('bPhotoFile'), $('#photoInfo'), $('#photoPreviewWrap'), $('#barcodeRows').parentElement]]
].forEach(([titre, els]) => {
  const f = document.createElement('fieldset');
  f.innerHTML = `<legend>${titre}</legend>`;
  f.append(...els);
  form.insertBefore(f, actions);
});
$('#bStyle').removeAttribute('list');

/* Suggestions sans bug sur les apostrophes */
function suggest(input, box, key) {
  const q = norm($(input).value), el = $(box);
  const noms = uniq(key).filter(n => norm(n).includes(q)).slice(0, 8);
  el.replaceChildren(...noms.map(n => {
    const d = document.createElement('div');
    d.className = 'suggest-item';
    d.textContent = n;
    d.onmousedown = () => { $(input).value = n; el.classList.add('hidden'); };
    return d;
  }));
  el.classList.toggle('hidden', !noms.length);
}
showBrewerySuggestions = () => suggest('#bBrasserie', '#brewerySuggestions', 'brasserie');
showStyleSuggestions = () => suggest('#bStyle', '#styleSuggestions', 'style');

const oldRow = addBarcodeRow;
addBarcodeRow = (ean, cond) => {
  oldRow(ean, cond);
  const r = $('#barcodeRows').lastElementChild;
  Object.assign(r.querySelector('.ean-input'), { placeholder: 'Code-barres', inputMode: 'numeric' });
  r.querySelector('.cond-input').placeholder = 'Format';
};

/* Recherche avancée */
const selects = { style: 'Style', pays: 'Pays', departement: 'Département', brasserie: 'Brasserie', fermentation: 'Fermentation' };
const ranges = { alcool_pct: 'Alcool (%)', ibu: 'IBU', ebc: 'EBC', moelleux_pct: 'Moelleux (%P)' };
const search = $('#searchInput');
search.placeholder = 'Nom, brasserie, ville, code-barres';
const tools = document.createElement('div');
tools.className = 'tools';
search.before(tools);
tools.append(search);
tools.insertAdjacentHTML('beforeend', '<button type="button" id="openF">Filtrer</button>');
tools.insertAdjacentHTML('afterend', '<div id="chips" class="pills"></div>');

document.body.insertAdjacentHTML('beforeend', `<dialog id="filtres"><form id="fForm" method="dialog">
<fieldset><legend>Origine et style</legend>${Object.entries(selects).map(([k, t]) => `<label>${t}<select name="${k}"></select></label>`).join('')}</fieldset>
<fieldset><legend>Mesures</legend>${Object.entries(ranges).map(([k, t]) => `<div class="metrics-row">${['min', 'max'].map(m => `<label>${t} ${m}.<input name="${k}_${m}" type="number" step="0.1" min="0" inputmode="decimal"></label>`).join('')}</div>`).join('')}</fieldset>
<fieldset><legend>Préférences</legend>
<label>Note moyenne minimale<select name="note"><option value="">Toutes</option><option>3</option><option>3.5</option><option>4</option><option>4.5</option></select></label>
<label>Saison<select name="saison"><option value="">Toutes</option><option value="1">Éphémères</option><option value="0">Permanentes</option></select></label>
<label>Trier par<select name="tri"><option value="">Brasserie</option><option value="nom">Nom</option><option value="alcool_pct">Alcool croissant</option><option value="ibu">IBU croissant</option><option value="note">Meilleures notes</option></select></label></fieldset>
<div class="sheet-end"><button type="reset" class="secondary">Effacer</button><button id="voir">Voir</button></div></form></dialog>`);
const F = $('#fForm'), val = n => F.elements[n].value;
$('#openF').onclick = () => $('#filtres').showModal();
F.oninput = () => renderBeers();
F.onreset = () => setTimeout(() => renderBeers());

const note = id => {
  const n = tastings.filter(t => t.biere_id === id).map(t => Number(t.note));
  return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null;
};
const couleur = e => e == null ? 'var(--border)' : [[8, '#f3d35a'], [16, '#e3a526'], [30, '#bd6a14'], [50, '#83390e'], [999, '#32180b']].find(c => e <= c[0])?.[1];

renderBeers = () => {
  const q = norm(search.value.trim());
  const res = beers.filter(b => {
    if (currentFilter === 'incomplete' && b.est_complete) return false;
    const codes = barcodes.filter(c => c.biere_id === b.id).map(c => c.ean).join(' ');
    if (q && !norm([b.nom, b.brasserie, b.style, b.ville, b.departement, b.pays, codes].join(' ')).includes(q)) return false;
    if (Object.keys(selects).some(k => val(k) && String(b[k] || '').trim() !== val(k))) return false;
    for (const k in ranges) {
      const min = val(k + '_min'), max = val(k + '_max');
      if ((min || max) && (b[k] == null || (min && b[k] < +min) || (max && b[k] > +max))) return false;
    }
    if (val('note') && !(note(b.id) >= +val('note'))) return false;
    return !val('saison') || Boolean(b.ephemere) === (val('saison') === '1');
  });
  const tri = val('tri');
  if (tri === 'nom') res.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  else if (tri === 'note') res.sort((a, b) => (note(b.id) ?? -1) - (note(a.id) ?? -1));
  else if (tri) res.sort((a, b) => (a[tri] ?? 999) - (b[tri] ?? 999));

  $('#beerCount').textContent = `${res.length} bière(s)`;
  $('#voir').textContent = `Voir ${res.length} bière(s)`;
  $('#chips').replaceChildren(...[...F.elements].filter(e => e.name && e.name !== 'tri' && e.value).map(e => {
    const c = document.createElement('button');
    const [k, m] = e.name.split(/_(min|max)$/);
    c.type = 'button';
    c.className = 'chip secondary';
    c.textContent = `${ranges[k] ? ranges[k] + ' ' + m + '. ' : (selects[k] || k) + ' : '}${e.name === 'saison' ? e.selectedOptions[0].text : e.value} ✕`;
    c.onclick = () => { e.value = ''; renderBeers(); };
    return c;
  }));

  $('#beerList').innerHTML = res.map(b => {
    const n = note(b.id), voulu = liste.some(i => i.biere_id === b.id);
    const pills = [b.style, b.alcool_pct != null && b.alcool_pct + ' %', b.ibu != null && b.ibu + ' IBU', b.ebc != null && 'EBC ' + b.ebc, b.moelleux_pct != null && b.moelleux_pct + ' %P', b.ephemere && 'Éphémère', n != null && '★ ' + n.toFixed(1)];
    return `<article class="card bcard"><div class="ebc" style="background:${couleur(b.ebc)}"></div><div class="binfo">
      <div class="bname">${escapeHtml(b.nom)}</div>
      <div class="bsub">${escapeHtml([b.brasserie, b.ville, b.departement, b.pays].filter(Boolean).join(', '))}</div>
      <div class="pills">${pills.filter(Boolean).map(p => `<span>${escapeHtml(p)}</span>`).join('')}</div>
      ${isAdmin && !b.est_complete ? '<div class="inc">Fiche incomplète</div>' : ''}
      <div class="liens"><button class="lien ${voulu ? 'on' : ''}" data-act="add" data-id="${b.id}" aria-pressed="${voulu}">${voulu ? '★ Dans ma liste' : '☆ Ma liste'}</button>
      <button class="lien" data-act="edit" data-id="${b.id}">Modifier</button>
      ${isAdmin ? `<button class="lien" data-act="del" data-id="${b.id}">Supprimer</button>` : ''}</div></div>
      ${b.photo_url ? `<div class="beer-thumb-wrap"><img src="${escapeAttr(b.photo_url)}" alt="" loading="lazy"></div>` : ''}</article>`;
  }).join('') || '<div class="card">Aucune bière ne correspond.</div>';
};
$('#beerList').onclick = e => {
  const { act, id } = e.target.closest('[data-act]')?.dataset || {};
  if (act === 'edit') editBeer(id);
  if (act === 'del') deleteBeer(id);
  if (act === 'add') basculer(id);
};

/* Recherche d'une bière à la saisie */
function picker(host, { onPick, onNew, requis }) {
  host.innerHTML = '<label>Bière<input type="text" autocomplete="off" placeholder="Tapez son nom ou sa brasserie"></label><div class="results"></div>';
  const input = host.querySelector('input'), box = host.querySelector('.results');
  const invalider = () => input.setCustomValidity(requis ? 'Choisissez une bière dans les résultats' : '');
  input.required = !!requis;
  invalider();
  const item = (texte, action, cls = '') => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'result ' + cls; b.textContent = texte; b.onclick = action;
    return b;
  };
  input.oninput = () => {
    invalider();
    const q = input.value.trim(), mots = norm(q).split(/\s+/);
    if (!q) return box.replaceChildren();
    const trouve = beers.filter(b => mots.every(m => norm(b.nom + ' ' + b.brasserie).includes(m)));
    const items = trouve.slice(0, 8).map(b => item(`${b.nom}, ${b.brasserie}`, () => {
      input.value = `${b.nom}, ${b.brasserie}`; input.setCustomValidity(''); box.replaceChildren(); onPick(b, input);
    }));
    if (!trouve.length) items.push(Object.assign(document.createElement('div'), { className: 'bsub', textContent: 'Aucune bière à ce nom dans la base.' }));
    if (onNew && !trouve.some(b => norm(b.nom) === norm(q))) items.push(item(`+ Ajouter « ${q} » à la base`, () => { box.replaceChildren(); onNew(q); }, 'new'));
    box.replaceChildren(...items);
  };
  return { input, vider: () => { input.value = ''; box.replaceChildren(); invalider(); } };
}

/* Dégustation */
let retour = false;
const sel = $('#tBeerId'), host = document.createElement('div');
sel.required = false;
sel.closest('label').classList.add('hidden');
sel.closest('label').before(host);
const choix = picker(host, {
  requis: true,
  onPick: b => { sel.value = b.id; },
  onNew: nom => { resetForm(); retour = true; $('#bNom').value = nom; switchTab('tabForm'); }
});
sel.form.addEventListener('reset', choix.vider);
const oldSel = renderTastingSelect;
renderTastingSelect = () => { const v = sel.value; oldSel(); sel.value = v; };
const oldSave = saveBeer;
saveBeer = async e => {
  const avant = new Set(beers.map(b => b.id)), r = retour;
  await oldSave(e);
  if (!$('#tabForm').classList.contains('hidden')) return;
  retour = false;
  const neuve = beers.find(b => !avant.has(b.id));
  if (r && neuve) {
    sel.value = neuve.id;
    choix.input.value = `${neuve.nom}, ${neuve.brasserie}`;
    choix.input.setCustomValidity('');
    switchTab('tabTastings');
  }
};

/* Ma liste : souhaits parmi les bières de la base */
$('#appView').insertAdjacentHTML('beforeend', '<section id="tabListe" class="hidden"><div class="card" id="lPick"></div><div id="lErr" class="err"></div><div id="lItems"></div></section>');
const ajout = picker($('#lPick'), { onPick: b => { ajout.vider(); if (!liste.some(i => i.biere_id === b.id)) basculer(b.id); } });

async function loadList() {
  if (!currentUser) return;
  const { data, error } = await sb.from('liste_courses').select('*').eq('user_id', currentUser.id).order('created_at');
  $('#lErr').textContent = error ? 'Liste indisponible : ' + error.message : '';
  liste = data || [];
  const voulues = [...new Set(liste.map(i => i.biere_id))].map(id => beers.find(b => b.id === id)).filter(Boolean);
  $('#lItems').innerHTML = voulues.map(b => `<div class="card bcard"><div class="ebc" style="background:${couleur(b.ebc)}"></div>
    <div class="binfo"><div class="bname">${escapeHtml(b.nom)}</div><div class="bsub">${escapeHtml([b.brasserie, b.style].filter(Boolean).join(', '))}</div></div>
    <button class="lien" data-id="${b.id}" aria-label="Retirer de ma liste">✕</button></div>`).join('') || '<div class="card">Votre liste est vide. Cherchez une bière ci-dessus ou touchez ☆ dans le catalogue.</div>';
  renderBeers();
}
async function basculer(id) {
  const deja = liste.filter(i => i.biere_id === id), table = sb.from('liste_courses');
  const { error } = deja.length
    ? await table.delete().in('id', deja.map(i => i.id))
    : await table.insert({ biere_id: id, libelle: beers.find(b => b.id === id).nom });
  if (error) alert('Liste non enregistrée : ' + error.message);
  await loadList();
}
$('#lItems').onclick = e => { const id = e.target.dataset.id; if (id) basculer(id); };

/* Navigation */
const nav = $('#bottomNav'), imp = $('#navImportBtn');
nav.querySelectorAll('button:not(#navImportBtn)').forEach(b => b.remove());
imp.textContent = 'Import';
imp.dataset.tab = 'tabImport';
imp.removeAttribute('onclick');
imp.insertAdjacentHTML('beforebegin', [['tabTastings', 'Dégustations'], ['tabCatalogue', 'Catalogue'], ['tabListe', 'Ma liste']]
  .map(([id, t]) => `<button data-tab="${id}">${t}</button>`).join(''));
$('#headerActions').insertAdjacentHTML('afterbegin', '<button type="button" class="small plus">+ Bière</button>');
$('#headerActions .plus').onclick = () => { retour = false; resetForm(); switchTab('tabForm'); };
$('#headerActions [onclick="syncAll()"]').textContent = '↻';
switchTab = id => {
  if (id === 'tabImport' && !isAdmin) return;
  ['tabCatalogue', 'tabForm', 'tabTastings', 'tabImport', 'tabListe'].forEach(t => $('#' + t).classList.toggle('hidden', t !== id));
  nav.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
  scrollTo(0, 0);
};
nav.onclick = e => { if (e.target.dataset.tab) switchTab(e.target.dataset.tab); };
switchTab('tabTastings');

const oldSync = syncAll;
syncAll = async () => {
  await oldSync();
  for (const k in selects) {
    const s = F.elements[k], v = s.value;
    s.innerHTML = '<option value="">Tous</option>' + uniq(k).map(o => `<option>${escapeHtml(o)}</option>`).join('');
    s.value = v;
  }
  await loadList();
  renderBeers();
};
if (currentUser) syncAll();
})();
