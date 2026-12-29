(() => {
const $ = s => document.querySelector(s);
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const bouton = (texte, action) => Object.assign(document.createElement('button'), { type: 'button', className: 'small secondary', textContent: texte, onclick: action });

document.head.insertAdjacentHTML('beforeend', '<style>#scanner video{width:100%;max-height:50dvh;background:#000;border-radius:12px}.ia{outline:2px solid #e0b04a}.bandeau{border:1px solid #e0b04a;border-radius:8px;padding:10px;margin:8px 0}</style>');
document.body.insertAdjacentHTML('beforeend', `<dialog id="scanner">
<video playsinline muted></video><div id="scanMsg" class="bsub"></div>
<label>Photo du code-barres<input id="scanFile" type="file" accept="image/*" capture="environment"></label>
<label>Ou saisie manuelle<input id="scanCode" inputmode="numeric" placeholder="Chiffres sous le code-barres"></label>
<div class="sheet-end"><button type="button" id="scanClose" class="secondary">Fermer</button><button type="button" id="scanOk">Valider</button></div></dialog>`);

/* Scanner */
const dlg = $('#scanner'), video = dlg.querySelector('video'), msg = $('#scanMsg');
let controles, suite, session = 0, lib;
const zxing = () => lib ||= new Promise((ok, ko) => {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js';
  s.onload = () => ok(window.ZXingBrowser);
  s.onerror = () => { lib = null; ko(new Error('Lecteur non chargé')); };
  document.head.append(s);
});
const stop = () => { session++; controles?.stop(); controles = null; };
dlg.onclose = stop;
document.addEventListener('visibilitychange', () => { if (document.hidden && dlg.open) dlg.close(); });
function trouve(code) {
  if (!/^\d{8,14}$/.test(code)) { msg.textContent = 'Code non valide (8 à 14 chiffres).'; return; }
  navigator.vibrate?.(80);
  dlg.close(); stop();
  suite(code);
}
async function scanner(action) {
  suite = action; stop();
  const moi = session;
  $('#scanCode').value = $('#scanFile').value = '';
  msg.textContent = 'Visez le code-barres.';
  dlg.showModal();
  try {
    const Z = await zxing();
    const c = await new Z.BrowserMultiFormatReader().decodeFromConstraints(
      { video: { facingMode: 'environment' } }, video,
      r => { if (r && moi === session && /^\d{8,14}$/.test(r.getText())) trouve(r.getText()); });
    if (moi === session) controles = c; else c.stop();
  } catch { if (moi === session) msg.textContent = 'Caméra indisponible : prenez une photo ou saisissez le code.'; }
}
$('#scanClose').onclick = () => dlg.close();
$('#scanOk').onclick = () => trouve($('#scanCode').value.trim());
$('#scanFile').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  try {
    const Z = await zxing();
    trouve((await new Z.BrowserMultiFormatReader().decodeFromImageUrl(url)).getText());
  } catch { msg.textContent = 'Code illisible sur cette photo.'; }
  URL.revokeObjectURL(url);
};

/* Scan depuis la fiche */
const plus = $('#barcodeRows').parentElement.querySelector('button');
plus.before(bouton('Scanner', () => scanner(ean => {
  const connu = barcodes.find(c => c.ean === ean);
  if (connu && connu.biere_id !== $('#beerId').value) {
    const b = beers.find(x => x.id === connu.biere_id);
    if (b && confirm(`Code déjà enregistré pour « ${b.nom} » (${b.brasserie}). Ouvrir sa fiche ? La saisie en cours sera perdue.`)) editBeer(b.id);
    return;
  }
  if (![...document.querySelectorAll('.ean-input')].some(i => i.value.trim() === ean)) addBarcodeRow(ean, '');
})));

/* Scan depuis la dégustation */
const sel = $('#tBeerId');
sel.form.prepend(bouton('Scanner un code-barres', () => scanner(ean => {
  const b = beers.find(x => x.id === barcodes.find(c => c.ean === ean)?.biere_id);
  if (b) {
    const champ = sel.form.querySelector('input[type=text]');
    sel.value = b.id;
    champ.value = `${b.nom}, ${b.brasserie}`;
    champ.setCustomValidity('');
  } else if (confirm('Bière inconnue. L’ajouter à la base ?')) {
    $('#headerActions .plus').click();
    addBarcodeRow(ean, '');
  }
})));

/* Un code-barres ne doit jamais changer de bière en silence */
const oldSave = saveBeer;
saveBeer = async e => {
  e.preventDefault();
  const id = $('#beerId').value;
  const pris = [...document.querySelectorAll('.ean-input')].map(i => i.value.trim()).find(v => barcodes.some(c => c.ean === v && c.biere_id !== id));
  if (pris) { $('#formError').textContent = `Le code ${pris} appartient déjà à une autre bière.`; return; }
  await oldSave(e);
};

/* Analyse d'étiquette */
const champs = { nom: 'bNom', brasserie: 'bBrasserie', ville: 'bVille', departement: 'bDepartement', pays: 'bPays', style: 'bStyle', fermentation: 'bFermentation', alcool_pct: 'bAlcool', ibu: 'bIbu', ebc: 'bEbc', moelleux_pct: 'bMoelleux' };
const analyser = bouton('Analyser l’étiquette', analyse);
const bandeau = Object.assign(document.createElement('div'), { className: 'bandeau hidden' });
$('#photoPreviewWrap').after(analyser, bandeau);
analyser.disabled = true;

const oldPhoto = previewCompressedPhoto;
previewCompressedPhoto = async e => {
  analyser.disabled = true;
  await oldPhoto(e);
  analyser.disabled = !compressedBlob;
};
const oldReset = resetForm;
resetForm = () => {
  oldReset();
  analyser.disabled = true;
  bandeau.classList.add('hidden');
  document.querySelectorAll('.ia').forEach(x => x.classList.remove('ia'));
};
$('#tabForm form').addEventListener('input', e => e.target.classList.remove('ia'));

async function analyse() {
  const photo = compressedBlob;
  analyser.disabled = true;
  analyser.textContent = 'Analyse en cours…';
  try {
    const imageBase64 = await new Promise(ok => {
      const r = new FileReader();
      r.onload = () => ok(r.result.split(',')[1]);
      r.readAsDataURL(photo);
    });
    const { data, error } = await sb.functions.invoke('analyze-label', { body: { imageBase64 } });
    if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
    if (photo === compressedBlob) remplir(data);
  } catch (err) {
    bandeau.textContent = 'Analyse impossible : ' + err.message;
    bandeau.classList.remove('hidden');
  }
  analyser.textContent = 'Analyser l’étiquette';
  analyser.disabled = !compressedBlob;
}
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
  bandeau.textContent = directs.length ? 'Prérempli par IA, à vérifier avant d’enregistrer. ' : 'Rien de nouveau lu sur l’étiquette. ';
  const double = beers.find(b => b.id !== $('#beerId').value && norm(b.nom) === norm($('#bNom').value) && norm(b.brasserie) === norm($('#bBrasserie').value));
  if (double) bandeau.append('Cette bière existe déjà. ', bouton('Ouvrir sa fiche', () => editBeer(double.id)));
  bandeau.classList.remove('hidden');
}
})();
