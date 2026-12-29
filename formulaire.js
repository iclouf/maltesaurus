(() => {
const $ = s => document.querySelector(s);
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const form = $('#tabForm form'), actions = form.querySelector('.actions');

/* Styles de l'encadré étiquette */
document.head.insertAdjacentHTML('beforeend', `<style>
.etiquette{background:var(--card);border:1px solid var(--lup);border-radius:6px 18px;padding:12px;margin-bottom:14px}
.etq-btn{display:flex;align-items:center;justify-content:center;gap:8px;position:relative;min-height:48px;border-radius:8px;background:var(--accent);color:#fffaf0;font-weight:600;cursor:pointer;margin:0}
.etq-apercu img{width:100%;max-height:260px;object-fit:contain;background:var(--field);border-radius:8px;margin-top:10px}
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
  <label class="etq-btn">📷 Photographier l’étiquette
    <input type="file" accept="image/*" capture="environment" style="position:absolute;width:1px;height:1px;opacity:0">
  </label>
  <div class="etq-apercu hidden">
    <img alt="Aperçu de l’étiquette">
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

input.onchange = async e => {
  const f = e.target.files[0];
  input.value = '';
  if (!f) return;
  bandeau.classList.add('hidden');
  etat.textContent = 'Préparation de la photo…';
  await previewCompressedPhoto({ target: { files: [f] } });
  if (!compressedBlob) { etat.textContent = 'Photo illisible, reprenez-la.'; return; }
  img.src = URL.createObjectURL(compressedBlob);
  apercu.classList.remove('hidden');
  etat.textContent = 'Vérifiez que l’étiquette est nette, puis lancez l’analyse. La photo sera conservée sur la fiche.';
};
box.querySelector('.etq-reprendre').onclick = () => {
  compressedBlob = null;
  apercu.classList.add('hidden');
  bandeau.classList.add('hidden');
  etat.textContent = '';
  $('#photoPreviewWrap').classList.add('hidden');
  $('#photoInfo').textContent = '';
};

/* 4. Analyse et préremplissage */
const champs = { nom: 'bNom', brasserie: 'bBrasserie', ville: 'bVille', departement: 'bDepartement', pays: 'bPays', style: 'bStyle', fermentation: 'bFermentation', alcool_pct: 'bAlcool', ibu: 'bIbu', ebc: 'bEbc', moelleux_pct: 'bMoelleux' };

analyserBtn.onclick = async () => {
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
  apercu.classList.add('hidden');
  bandeau.classList.add('hidden');
  etat.textContent = '';
};
})();
