(() => {
const $ = s => document.querySelector(s);
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const form = $('#tabForm form'), actions = form.querySelector('.actions');

/* Styles de l'encadré étiquette */
document.head.insertAdjacentHTML('beforeend', `<style>
.etiquette{background:var(--card);border:1px solid var(--lup);border-radius:6px 18px;padding:12px;margin-bottom:14px}
.etq-btn{display:flex;align-items:center;justify-content:center;gap:8px;position:relative;min-height:48px;border-radius:8px;background:var(--accent);color:#fffaf0;font-weight:600;cursor:pointer;margin:0}
.etq-galerie{width:100%;margin-top:8px}
.crop{position:relative;width:fit-content;max-width:100%;margin:10px auto 0;overflow:hidden}
.crop img{display:block;max-width:100%;max-height:55dvh}
.cadre{position:absolute;border:2px solid #d9e06a;box-shadow:0 0 0 999px #0009;touch-action:none}
.cadre i{position:absolute;width:32px;height:32px;border:0 solid #fff}
.cadre [data-c=nw]{left:0;top:0;border-width:5px 0 0 5px}.cadre [data-c=ne]{right:0;top:0;border-width:5px 5px 0 0}
.cadre [data-c=sw]{left:0;bottom:0;border-width:0 0 5px 5px}.cadre [data-c=se]{right:0;bottom:0;border-width:0 5px 5px 0}
#camera video{width:100%;max-height:65dvh;background:#000;border-radius:12px}
header button{min-height:32px;padding:3px 9px;font-size:.8rem}
#beerList .bcard{height:174px}
#beerList .binfo{display:flex;flex-direction:column;padding:10px 0;overflow:hidden}
#beerList .bname,#beerList .bsub{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:none}
#beerList .pills{flex-wrap:nowrap;overflow-x:auto;margin:7px 0;flex:none}
#beerList .pills span{white-space:nowrap}
#beerList .inc{align-self:flex-start;margin:0}
#beerList .liens{flex-wrap:nowrap;margin-top:auto}
#beerList .lien{white-space:nowrap;padding:4px 6px;font-size:.8rem}
#beerList .beer-thumb-wrap{position:relative;width:84px;height:100%;max-height:none}
#beerList .beer-thumb-wrap img{position:absolute;inset:4px;width:calc(100% - 8px);height:calc(100% - 8px);object-fit:contain}
.etq-boutons{display:flex;gap:8px;margin-top:10px}.etq-boutons button{flex:1}
.etq-bandeau{border:1px solid #e0b04a;border-radius:8px;padding:10px;margin-top:10px;font-size:.9rem}
.etq-etat{font-size:.85rem;color:var(--muted);margin-top:8px}
</style>`);

/* 1. Libellés et ordre */
const fs = [...form.querySelectorAll(':scope > fieldset')];
const trouve = t => fs.find(f => f.querySelector('legend').textContent === t);
trouve('Son terroir').querySelector('legend').textContent = 'Origine';
trouve('Dans le verre').querySelector('legend').textContent = 'Caractéristiques';
['La bière', 'Caractéristiques', 'Origine', 'Photo et codes-barres'].forEach(t => form.insertBefore(trouve(t), actions));

const notes = $('#adminNotesWrap');
const texteNotes = [...notes.querySelector('label').childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
texteNotes.textContent = 'Notes admin ';
form.insertBefore(notes, actions);

const eph = $('#bEphemere').parentElement;
eph.lastChild.textContent = ' Bière de saison';

/* 2. Retirer l'ancien bouton d'analyse de scan.js */
[...form.querySelectorAll('button')].filter(b => b.textContent.startsWith('Analyser')).forEach(b => b.remove());
form.querySelectorAll('.bandeau').forEach(b => b.remove());

/* 3. Encadré étiquette en tête du formulaire */
const box = document.createElement('div');
box.className = 'etiquette';
box.innerHTML = `
  <button type="button" class="etq-btn" style="width:100%">Photographier l’étiquette</button>
  <button type="button" class="secondary etq-galerie">Choisir une photo existante</button>
  <input type="file" accept="image/*" class="hidden">
  <div class="etq-apercu hidden">
    <div class="crop"><img alt="Aperçu de l’étiquette"><div class="cadre"><i data-c="nw"></i><i data-c="ne"></i><i data-c="sw"></i><i data-c="se"></i></div></div>
    <div class="etq-boutons">
      <button type="button" class="etq-analyser">Analyser cette photo</button>
      <button type="button" class="secondary etq-reprendre">Reprendre</button>
    </div>
  </div>
  <div class="etq-etat"></div>
  <div class="etq-bandeau hidden"></div>`;
form.prepend(box);
const input = box.querySelector('input'), apercu = box.querySelector('.etq-apercu');
const img = apercu.querySelector('img'), etat = box.querySelector('.etq-etat'), bandeau = box.querySelector('.etq-bandeau');
const analyserBtn = box.querySelector('.etq-analyser');

/* Appareil photo dans l'appli : la page reste au premier plan */
document.body.insertAdjacentHTML('beforeend', `<dialog id="camera"><video playsinline muted></video>
<div class="sheet-end"><button type="button" class="secondary">Fermer</button><button type="button">Prendre la photo</button></div></dialog>`);
const dlg = $('#camera'), video = dlg.querySelector('video');
const [fermer, declencher] = dlg.querySelectorAll('button');
let flux, original, pret, r;
const couper = () => { flux?.getTracks().forEach(t => t.stop()); flux = null; };
dlg.onclose = couper;
fermer.onclick = () => dlg.close();
document.addEventListener('visibilitychange', () => { if (document.hidden && dlg.open) dlg.close(); });
box.querySelector('.etq-btn').onclick = async () => {
  dlg.showModal();
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
    if (!dlg.open) return s.getTracks().forEach(t => t.stop());
    couper();
    video.srcObject = flux = s;
    await video.play();
  } catch {
    dlg.close();
    etat.textContent = 'Caméra indisponible : autorisez-la ou choisissez une photo existante.';
  }
};
const toile = (source, x, y, w, h) => {
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
  c.getContext('2d').drawImage(source, x, y, w, h, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92));
};
declencher.onclick = async () => {
  if (!video.videoWidth) return;
  const photo = await toile(video, 0, 0, video.videoWidth, video.videoHeight);
  dlg.close();
  charger(photo);
};
box.querySelector('.etq-galerie').onclick = () => input.click();
input.onchange = () => {
  const f = input.files[0];
  if (f) charger(f);
  input.value = '';
};

/* Recadrage */
const cadre = box.querySelector('.cadre');
const dessiner = () => Object.assign(cadre.style, { left: r.x * 100 + '%', top: r.y * 100 + '%', width: r.w * 100 + '%', height: r.h * 100 + '%' });
function retenir(blob) {
  compressedBlob = blob;
  $('#photoPreviewImg').src = URL.createObjectURL(blob);
  $('#photoPreviewWrap').classList.remove('hidden');
  $('#photoInfo').textContent = `${Math.round(blob.size / 1024)} Ko (JPEG)`;
}
async function charger(fichier) {
  try {
    original = await compressImage(fichier, 2000, 0.9);
    retenir(await compressImage(original));
  } catch { etat.textContent = 'Photo illisible, reprenez-la.'; return; }
  pret = null;
  r = { x: 0, y: 0, w: 1, h: 1 };
  dessiner();
  img.src = URL.createObjectURL(original);
  apercu.classList.remove('hidden');
  bandeau.classList.add('hidden');
  etat.textContent = 'Tirez les coins pour recadrer. L’image encadrée sera analysée et conservée sur la fiche.';
}
async function appliquer() {
  const source = original, zone = { ...r };
  const b = await createImageBitmap(source);
  const coupe = await toile(b, zone.x * b.width, zone.y * b.height, zone.w * b.width, zone.h * b.height);
  const final = await compressImage(coupe);
  if (source === original) retenir(final);
}
const borne = (v, min, max) => Math.min(max, Math.max(min, v));
let geste;
cadre.onpointerdown = e => {
  cadre.setPointerCapture(e.pointerId);
  geste = { coin: e.target.dataset.c, x: e.clientX, y: e.clientY, r: { ...r } };
};
cadre.onpointermove = e => {
  if (!geste) return;
  const { coin, r: d } = geste;
  const dx = (e.clientX - geste.x) / img.clientWidth, dy = (e.clientY - geste.y) / img.clientHeight;
  if (!coin) { r.x = borne(d.x + dx, 0, 1 - d.w); r.y = borne(d.y + dy, 0, 1 - d.h); }
  else {
    if (coin.includes('w')) { r.x = borne(d.x + dx, 0, d.x + d.w - 0.15); r.w = d.x + d.w - r.x; }
    else r.w = borne(d.w + dx, 0.15, 1 - d.x);
    if (coin.includes('n')) { r.y = borne(d.y + dy, 0, d.y + d.h - 0.15); r.h = d.y + d.h - r.y; }
    else r.h = borne(d.h + dy, 0.15, 1 - d.y);
  }
  dessiner();
};
cadre.onpointerup = cadre.onpointercancel = () => { if (geste) { geste = null; pret = appliquer(); } };
$('#bPhotoFile').addEventListener('change', () => { original = null; apercu.classList.add('hidden'); });
box.querySelector('.etq-reprendre').onclick = () => {
  original = compressedBlob = null;
  apercu.classList.add('hidden');
  bandeau.classList.add('hidden');
  etat.textContent = '';
  $('#photoPreviewWrap').classList.add('hidden');
  $('#photoInfo').textContent = '';
};

/* 4. Analyse et préremplissage */
const champs = { nom: 'bNom', brasserie: 'bBrasserie', ville: 'bVille', departement: 'bDepartement', pays: 'bPays', style: 'bStyle', fermentation: 'bFermentation', alcool_pct: 'bAlcool', ibu: 'bIbu', ebc: 'bEbc', moelleux_pct: 'bMoelleux' };

analyserBtn.onclick = async () => {
  await pret;
  const photo = compressedBlob;
  if (!photo) return;
  analyserBtn.disabled = true;
  etat.textContent = 'Analyse en cours…';
  bandeau.classList.add('hidden');
  try {
    const imageBase64 = await new Promise(ok => {
      const r = new FileReader();
      r.onload = () => ok(r.result.split(',')[1]);
      r.readAsDataURL(photo);
    });
    const { data, error } = await sb.functions.invoke('analyze-label', { body: { imageBase64 } });
    if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
    if (photo === compressedBlob) remplir(data);
    etat.textContent = '';
  } catch (err) {
    etat.textContent = 'Analyse impossible : ' + err.message;
  }
  analyserBtn.disabled = false;
};

function remplir(data) {
  const directs = [], conflits = [];
  for (const [cle, id] of Object.entries(champs)) {
    const el = $('#' + id), v = data[cle];
    if (v == null || v === '' || norm(el.value) === norm(v)) continue;
    const vide = !el.value || (cle === 'pays' && el.value === 'France' && !$('#beerId').value);
    (vide ? directs : conflits).push([el, String(v)]);
  }
  if (conflits.length && confirm('Remplacer votre saisie ?\n' + conflits.map(([el, v]) => `${el.value} → ${v}`).join('\n'))) directs.push(...conflits);
  for (const [el, v] of directs) {
    el.value = v;
    el.classList.add('ia');
    const nc = $('#' + el.id + 'NC');
    if (nc) nc.checked = false;
  }
  if (data.ephemere) $('#bEphemere').checked = true;
  bandeau.textContent = directs.length
    ? 'Prérempli par IA, à vérifier avant d’enregistrer.'
    : 'Rien de nouveau lu sur l’étiquette.';
  const double = beers.find(b => b.id !== $('#beerId').value && norm(b.nom) === norm($('#bNom').value) && norm(b.brasserie) === norm($('#bBrasserie').value));
  if (double) {
    bandeau.append(' Cette bière existe déjà. ');
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'small secondary', textContent: 'Ouvrir sa fiche', onclick: () => editBeer(double.id) });
    bandeau.append(b);
  }
  bandeau.classList.remove('hidden');
}

/* Réinitialiser l'encadré avec le formulaire */
const oldReset = resetForm;
resetForm = () => {
  oldReset();
  original = pret = null;
  $('#bPays').value = '';
  apercu.classList.add('hidden');
  bandeau.classList.add('hidden');
  etat.textContent = '';
};

/* Pays vide par défaut */
$('#bPays').removeAttribute('value');
if (!$('#beerId').value) $('#bPays').value = '';

/* Catalogue : brasserie et pays seulement */
const oldRender = renderBeers;
renderBeers = () => {
  oldRender();
  document.querySelectorAll('#beerList article').forEach(carte => {
    const ajout = carte.querySelector('[data-act=add]');
    const b = beers.find(x => x.id === ajout.dataset.id);
    carte.querySelector('.bsub').textContent = [b.brasserie, b.pays].filter(Boolean).join(', ');
    ajout.textContent = ajout.classList.contains('on') ? '★ Liste' : '☆ Liste';
  });
};

/* Dégustations : nom sans adresse e-mail */
const auteur = a => String(a || '').split('@')[0].split(/[._-]+/).filter(Boolean).map(m => m[0].toUpperCase() + m.slice(1)).join(' ');
renderTastings = () => {
  $('#tastingList').innerHTML = tastings.map(t => {
    const b = beers.find(x => x.id === t.biere_id);
    const meta = [t.date_degustation, t.conditionnement_bu, t.lieu, auteur(t.auteur_nom)].filter(Boolean).join(' · ');
    return `<div class="card"><strong>${escapeHtml(b ? `${b.nom}, ${b.brasserie}` : 'Bière')}</strong> ⭐ ${t.note}/5
      <div class="meta">${escapeHtml(meta)}</div>${t.commentaire ? `<p style="margin:6px 0 0">${escapeHtml(t.commentaire)}</p>` : ''}</div>`;
  }).join('') || '<div class="card meta">Aucune dégustation enregistrée.</div>';
};
if (beers.length) { renderBeers(); renderTastings(); }
})();
