(() => {
const $ = s => document.querySelector(s);
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const uniq = k => [...new Set(beers.map(b => String(b[k] || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
let liste = [];

$('meta[name=viewport]').content = 'width=device-width, initial-scale=1, viewport-fit=cover';
$('meta[name=theme-color]').content = '#243b27';
$('header h1').firstChild.textContent = 'Maltésaurus ';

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
    const n = note(b.id);
    const pills = [b.style, b.alcool_pct != null && b.alcool_pct + ' %', b.ibu != null && b.ibu + ' IBU', b.ebc != null && 'EBC ' + b.ebc, b.moelleux_pct != null && b.moelleux_pct + ' %P', b.ephemere && 'Éphémère', n != null && '★ ' + n.toFixed(1), !b.est_complete && 'Fiche à compléter'];
    return `<article class="card bcard"><div class="ebc" style="background:${couleur(b.ebc)}"></div><div class="binfo">
      <div class="bname">${escapeHtml(b.nom)}</div>
      <div class="bsub">${escapeHtml([b.brasserie, b.ville, b.departement, b.pays].filter(Boolean).join(', '))}</div>
      <div class="pills">${pills.filter(Boolean).map(p => `<span>${escapeHtml(p)}</span>`).join('')}</div>
      <div class="actions"><button class="small" data-act="add" data-id="${b.id}">${liste.some(i => i.biere_id === b.id && !i.achete) ? 'Dans ma liste +1' : 'Ajouter à ma liste'}</button>
      <button class="small secondary" data-act="edit" data-id="${b.id}">Modifier</button>
      ${isAdmin ? `<button class="small secondary" data-act="del" data-id="${b.id}">Supprimer</button>` : ''}</div></div>
      ${b.photo_url ? `<div class="beer-thumb-wrap"><img src="${escapeAttr(b.photo_url)}" alt="" loading="lazy"></div>` : ''}</article>`;
  }).join('') || '<div class="card">Aucune bière ne correspond. Retirez un filtre pour élargir.</div>';
};
$('#beerList').onclick = e => {
  const { act, id } = e.target.closest('[data-act]')?.dataset || {};
  if (act === 'edit') editBeer(id);
  if (act === 'del') deleteBeer(id);
  if (act === 'add') { const b = beers.find(x => x.id === id); ajouter(`${b.nom} (${b.brasserie})`, 1, id); }
};

/* Liste de courses, privée pour chaque membre */
$('#appView').insertAdjacentHTML('beforeend', `<section id="tabListe" class="hidden">
<form id="lForm"><fieldset><legend>Ma liste de courses</legend>
<label>Bière ou variété à acheter<input id="lNom" list="lChoix" required placeholder="Une saison, une triple…"></label><datalist id="lChoix"></datalist>
<label>Quantité<input id="lQte" type="number" min="1" value="1" required></label>
<button style="width:100%;margin-top:12px">Ajouter à ma liste</button></fieldset></form>
<div id="lErr" class="err"></div><div id="lItems"></div></section>`);

async function loadList() {
  if (!currentUser) return;
  const { data, error } = await sb.from('liste_courses').select('*').eq('user_id', currentUser.id).order('created_at');
  $('#lErr').textContent = error ? 'Liste indisponible : ' + error.message : '';
  liste = data || [];
  $('#lItems').innerHTML = liste.map(i => `<div class="card item ${i.achete ? 'done' : ''}">
    <input type="checkbox" data-id="${i.id}" ${i.achete ? 'checked' : ''} aria-label="Acheté">
    <span>${i.quantite} × ${escapeHtml(i.libelle)}</span>
    <button class="small secondary" data-del="${i.id}" aria-label="Retirer">✕</button></div>`).join('') || '<div class="card">Votre liste est vide. Ajoutez une variété ici, ou une bière depuis le catalogue.</div>';
  renderBeers();
}
async function ecrire(requete) {
  const { error } = await requete;
  if (error) alert('Liste non enregistrée : ' + error.message);
  await loadList();
  return !error;
}
function ajouter(libelle, quantite, biere_id = null) {
  const deja = biere_id && liste.find(i => i.biere_id === biere_id && !i.achete);
  return ecrire(deja
    ? sb.from('liste_courses').update({ quantite: deja.quantite + quantite }).eq('id', deja.id)
    : sb.from('liste_courses').insert({ libelle, quantite, biere_id }));
}
$('#lForm').onsubmit = async e => {
  e.preventDefault();
  if (await ajouter($('#lNom').value.trim(), +$('#lQte').value)) e.target.reset();
};
$('#lItems').onchange = e => ecrire(sb.from('liste_courses').update({ achete: e.target.checked }).eq('id', e.target.dataset.id));
$('#lItems').onclick = e => {
  const id = e.target.dataset.del;
  if (id) ecrire(sb.from('liste_courses').delete().eq('id', id));
};

/* Navigation */
const nav = $('#bottomNav'), imp = $('#navImportBtn');
imp.classList.remove('tab-btn');
imp.classList.add('small');
imp.textContent = 'Import';
$('#headerActions').prepend(imp);
nav.innerHTML = [['tabCatalogue', 'Bières'], ['tabTastings', 'Dégustations'], ['tabListe', 'Ma liste'], ['tabForm', '+ Ajouter']]
  .map(([id, t]) => `<button data-tab="${id}">${t}</button>`).join('');
switchTab = id => {
  if (id === 'tabImport' && !isAdmin) return;
  ['tabCatalogue', 'tabForm', 'tabTastings', 'tabImport', 'tabListe'].forEach(t => $('#' + t).classList.toggle('hidden', t !== id));
  nav.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
  scrollTo(0, 0);
};
nav.onclick = e => {
  const id = e.target.dataset.tab;
  if (!id) return;
  if (id === 'tabForm') resetForm();
  switchTab(id);
};
switchTab('tabCatalogue');

const oldSync = syncAll;
syncAll = async () => {
  await oldSync();
  for (const k in selects) {
    const s = F.elements[k], v = s.value;
    s.innerHTML = '<option value="">Tous</option>' + uniq(k).map(o => `<option>${escapeHtml(o)}</option>`).join('');
    s.value = v;
  }
  $('#lChoix').innerHTML = uniq('style').map(o => `<option value="${escapeAttr(o)}">`).join('');
  await loadList();
  renderBeers();
};
if (currentUser) syncAll();
})();
