(() => {
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const dateFr = d => String(d || '').slice(0, 10).split('-').reverse().join('/');
const borne = (v, min, max) => Math.min(max, Math.max(min, v));

/* ---------- Styles ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
#photoPreviewWrap,#photoInfo{display:none!important}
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
header button{min-height:32px;padding:3px 9px;font-size:.8rem}
.etiquette{background:var(--card);border:1px solid var(--lup);border-radius:6px 18px;padding:12px;margin-bottom:14px}
.etq-btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;margin:0 0 8px}
.etq-row{display:flex;gap:8px}.etq-row button{flex:1;min-height:44px}
.etq-strip{display:flex;gap:8px;overflow-x:auto;margin-top:10px;padding:2px}
.vign{position:relative;flex:none;width:68px;height:68px;border-radius:8px;overflow:hidden;border:2px solid transparent;padding:0;background:var(--field);min-height:0}
.vign img{width:100%;height:100%;object-fit:cover;display:block}
.vign.sel{border-color:#d9e06a}
.vign .x{position:absolute;top:2px;right:2px;width:22px;height:22px;border-radius:50%;background:#000a;color:#fff;padding:0;min-height:0;font-size:13px;line-height:22px}
.crop{position:relative;width:fit-content;max-width:100%;margin:10px auto 0;overflow:hidden}
.crop img{display:block;max-width:100%;max-height:50dvh}
.cadre{position:absolute;border:2px solid #d9e06a;box-shadow:0 0 0 999px #0009;touch-action:none}
.cadre i{position:absolute;width:30px;height:30px;border:0 solid #fff}
.cadre [data-c=nw]{left:0;top:0;border-width:5px 0 0 5px}.cadre [data-c=ne]{right:0;top:0;border-width:5px 5px 0 0}
.cadre [data-c=sw]{left:0;bottom:0;border-width:0 0 5px 5px}.cadre [data-c=se]{right:0;bottom:0;border-width:0 5px 5px 0}
.etq-boutons{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.etq-boutons button{flex:1 1 40%;min-height:44px}
.etq-bandeau{border:1px solid #e0b04a;border-radius:8px;padding:10px;margin-top:10px;font-size:.9rem}
.etq-etat{font-size:.85rem;color:var(--muted);margin-top:8px}
#camera video{width:100%;max-height:65dvh;background:#000;border-radius:12px}
#fiche,#profil{overflow-y:auto}
.fiche-photos{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;margin:4px 0 10px}
.fiche-photos .ph{position:relative;flex:none;scroll-snap-align:start}
.fiche-photos img{height:220px;max-width:78vw;object-fit:contain;border-radius:8px;background:var(--field);display:block}
.fiche-photos .x{position:absolute;top:4px;right:4px;width:26px;height:26px;border-radius:50%;background:#000a;color:#fff;padding:0;min-height:0}
.fiche-titre{font-family:Bitter,Georgia,serif;font-size:1.3rem;font-weight:800;margin:0}
.fiche-sous{color:var(--muted);margin:2px 0 8px}
.fav-info{font-size:.9rem;color:var(--muted);margin:8px 0}
.bloc{margin-top:12px}
.avis{border-bottom:1px solid var(--border);padding:10px 0}
.avis p{margin:6px 0 0;white-space:pre-wrap}
</style>`);

/* ---------- Données annexes : pseudos, photos, favoris ---------- */
let pseudos = {}, photosBy = {}, favs = [], ficheId = null, voirTout = false, pseudoDemande = false;
let photos = [], courant = -1;
const pseudo = uid => pseudos[uid] || 'Membre';
const monFav = id => favs.find(f => f.biere_id === id && f.user_id === currentUser?.id);

async function chargerExtras() {
  const [p, ph, f] = await Promise.all([
    sb.from('profils').select('user_id, pseudo'),
    sb.from('photos_bieres').select('*').order('created_at'),
    sb.from('liste_courses').select('*').order('created_at')
  ]);
  pseudos = Object.fromEntries((p.data || []).map(x => [x.user_id, x.pseudo]));
  photosBy = {};
  (ph.data || []).forEach(x => (photosBy[x.biere_id] ||= []).push(x));
  favs = f.data || [];
}
function postRender() { renderBeers(); renderTastings(); }

/* ---------- Formulaire : libellés, ordre, notes admin ---------- */
const form = $('#tabForm form'), actions = form.querySelector('.actions');
const fs = [...form.querySelectorAll(':scope > fieldset')];
const trouve = t => fs.find(f => f.querySelector('legend').textContent === t);
trouve('Son terroir').querySelector('legend').textContent = 'Origine';
trouve('Dans le verre').querySelector('legend').textContent = 'Caractéristiques';
['La bière', 'Caractéristiques', 'Origine', 'Photo et codes-barres'].forEach(t => form.insertBefore(trouve(t), actions));
const notes = $('#adminNotesWrap');
[...notes.querySelector('label').childNodes].find(n => n.nodeType === 3 && n.textContent.trim()).textContent = 'Notes admin ';
form.insertBefore(notes, actions);
$('#bEphemere').parentElement.lastChild.textContent = ' Bière de saison';
$('#bPays').value = '';
[...form.querySelectorAll('button')].filter(b => b.textContent.startsWith('Analyser')).forEach(b => b.remove());
form.querySelectorAll('.bandeau').forEach(b => b.remove());
const pf = $('#bPhotoFile');
pf.removeAttribute('onchange');
pf.onchange = () => { const f = pf.files[0]; pf.value = ''; if (f) ajouterPhoto(f); };

/* ---------- Encadré photos de l'étiquette ---------- */
const box = document.createElement('div');
box.className = 'etiquette';
box.innerHTML = `
  <button type="button" class="etq-btn">Photographier l’étiquette</button>
  <div class="etq-row"><button type="button" class="secondary etq-galerie">Ajouter depuis la galerie</button></div>
  <input type="file" accept="image/*" class="hidden">
  <div class="etq-strip"></div>
  <div class="etq-apercu hidden">
    <div class="crop"><img alt="Aperçu de l’étiquette"><div class="cadre"><i data-c="nw"></i><i data-c="ne"></i><i data-c="sw"></i><i data-c="se"></i></div></div>
    <div class="etq-boutons">
      <button type="button" class="secondary etq-recadrer">Appliquer le recadrage</button>
      <button type="button" class="secondary etq-origine">Photo d’origine</button>
      <button type="button" class="etq-analyser">Analyser les photos</button>
    </div>
  </div>
  <div class="etq-etat"></div>
  <div class="etq-bandeau hidden"></div>`;
form.prepend(box);
const q = s => box.querySelector(s);
const galerie = q('input'), strip = q('.etq-strip'), apercu = q('.etq-apercu'), img = apercu.querySelector('img');
const cadre = q('.cadre'), etat = q('.etq-etat'), bandeau = q('.etq-bandeau'), analyserBtn = q('.etq-analyser');
const plein = () => ({ x: 0, y: 0, w: 1, h: 1 });

async function ajouterPhoto(fichier) {
  etat.textContent = 'Préparation de la photo…';
  try {
    const orig = await compressImage(fichier, 2000, 0.9);
    photos.push({ source: orig, orig, blob: await compressImage(orig), r: plein(), thumb: null });
    selectionner(photos.length - 1);
    etat.textContent = 'Recadrez si besoin, puis analysez. Toutes les photos seront conservées sur la fiche.';
  } catch { etat.textContent = 'Photo illisible, reprenez-la.'; }
}
function selectionner(i) {
  courant = i;
  img.src = URL.createObjectURL(photos[i].orig);
  apercu.classList.remove('hidden');
  bandeau.classList.add('hidden');
  rendreStrip();
}
img.onload = () => dessiner();
function rendreStrip() {
  strip.replaceChildren(...photos.map((p, i) => {
    const v = document.createElement('button');
    v.type = 'button';
    v.className = 'vign' + (i === courant ? ' sel' : '');
    v.innerHTML = '<img alt="">';
    v.querySelector('img').src = p.thumb ||= URL.createObjectURL(p.blob);
    v.onclick = () => selectionner(i);
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'x'; x.textContent = '×';
    x.onclick = e => {
      e.stopPropagation();
      photos.splice(i, 1);
      if (!photos.length) { courant = -1; apercu.classList.add('hidden'); rendreStrip(); }
      else selectionner(Math.min(i, photos.length - 1));
    };
    v.append(x);
    return v;
  }));
}
async function majPhoto(p, orig) {
  p.orig = orig;
  p.blob = await compressImage(orig);
  p.r = plein();
  p.thumb = null;
  selectionner(courant);
}

/* Appareil photo dans l'appli */
document.body.insertAdjacentHTML('beforeend', `<dialog id="camera"><video playsinline muted></video>
<div class="sheet-end"><button type="button" class="secondary" id="cFermer">Fermer</button><button type="button" id="cPrendre">Prendre la photo</button></div></dialog>`);
const cam = $('#camera'), video = cam.querySelector('video');
let flux = null;
const couper = () => { flux?.getTracks().forEach(t => t.stop()); flux = null; };
cam.addEventListener('close', couper);
$('#cFermer').onclick = () => cam.close();
document.addEventListener('visibilitychange', () => { if (document.hidden && cam.open) cam.close(); });
$('#cPrendre').onclick = async () => {
  if (!video.videoWidth) return;
  const c = Object.assign(document.createElement('canvas'), { width: video.videoWidth, height: video.videoHeight });
  c.getContext('2d').drawImage(video, 0, 0);
  const jpg = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92));
  cam.close();
  ajouterPhoto(jpg);
};
q('.etq-btn').onclick = async () => {
  cam.showModal();
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
    if (!cam.open) return s.getTracks().forEach(t => t.stop());
    couper();
    flux = s;
    video.srcObject = s;
    await video.play();
  } catch {
    cam.close();
    etat.textContent = 'Caméra indisponible : autorisez-la ou ajoutez une photo depuis la galerie.';
  }
};
q('.etq-galerie').onclick = () => galerie.click();
galerie.onchange = () => { const f = galerie.files[0]; galerie.value = ''; if (f) ajouterPhoto(f); };

/* Recadrage manuel */
const dessiner = () => {
  const r = photos[courant]?.r;
  if (!r) return;
  Object.assign(cadre.style, { left: r.x * 100 + '%', top: r.y * 100 + '%', width: r.w * 100 + '%', height: r.h * 100 + '%' });
};
let geste = null;
cadre.onpointerdown = e => {
  const p = photos[courant];
  if (!p) return;
  cadre.setPointerCapture(e.pointerId);
  geste = { coin: e.target.dataset.c, x: e.clientX, y: e.clientY, d: { ...p.r } };
};
cadre.onpointermove = e => {
  const p = photos[courant];
  if (!geste || !p) return;
  const r = p.r, d = geste.d, c = geste.coin;
  const dx = (e.clientX - geste.x) / img.clientWidth, dy = (e.clientY - geste.y) / img.clientHeight;
  if (!c) { r.x = borne(d.x + dx, 0, 1 - d.w); r.y = borne(d.y + dy, 0, 1 - d.h); }
  else {
    if (c.includes('w')) { r.x = borne(d.x + dx, 0, d.x + d.w - 0.15); r.w = d.x + d.w - r.x; }
    else r.w = borne(d.w + dx, 0.15, 1 - d.x);
    if (c.includes('n')) { r.y = borne(d.y + dy, 0, d.y + d.h - 0.15); r.h = d.y + d.h - r.y; }
    else r.h = borne(d.h + dy, 0.15, 1 - d.y);
  }
  dessiner();
};
cadre.onpointerup = cadre.onpointercancel = () => { geste = null; };

q('.etq-recadrer').onclick = async () => {
  const p = photos[courant];
  if (!p) return;
  const { x, y, w, h } = p.r;
  if (w > 0.99 && h > 0.99) return;
  const b = await createImageBitmap(p.orig);
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(w * b.width), height: Math.round(h * b.height) });
  c.getContext('2d').drawImage(b, x * b.width, y * b.height, w * b.width, h * b.height, 0, 0, c.width, c.height);
  majPhoto(p, await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92)));
};
q('.etq-origine').onclick = () => { const p = photos[courant]; if (p) { p.redresse = false; majPhoto(p, p.source); } };

/* Mise à plat automatique : correction de perspective à partir des 4 coins */
function homographie(from, to) {
  const A = [];
  from.forEach(([x, y], i) => {
    const [u, v] = to[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 8; r++) if (r !== c) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  const h = A.map((row, i) => row[8] / row[i]);
  return ([x, y]) => {
    const d = h[6] * x + h[7] * y + 1;
    return [(h[0] * x + h[1] * y + h[2]) / d, (h[3] * x + h[4] * y + h[5]) / d];
  };
}
async function redresser(blob, coins) {
  const b = await createImageBitmap(blob);
  const P = coins.map(p => [p.x * b.width, p.y * b.height]);
  const d = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]);
  const haut = d(P[0], P[1]), bas = d(P[3], P[2]), gauche = d(P[0], P[3]), droite = d(P[1], P[2]);
  const k = Math.min(1, 2000 / Math.max(haut, bas, gauche, droite));
  const W = Math.max(2, Math.round(Math.max(haut, bas) * k)), H = Math.max(2, Math.round(Math.max(gauche, droite) * k));
  const vers = homographie([[0, 0], [W, 0], [W, H], [0, H]], P);
  const src = Object.assign(document.createElement('canvas'), { width: b.width, height: b.height });
  const sctx = src.getContext('2d');
  sctx.drawImage(b, 0, 0);
  const s = sctx.getImageData(0, 0, b.width, b.height).data;
  const out = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const octx = out.getContext('2d');
  const od = octx.createImageData(W, H), o = od.data;
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
    const [x, y] = vers([u, v]);
    const sx = borne(Math.round(x), 0, b.width - 1), sy = borne(Math.round(y), 0, b.height - 1);
    const i = (v * W + u) * 4, j = (sy * b.width + sx) * 4;
    o[i] = s[j]; o[i + 1] = s[j + 1]; o[i + 2] = s[j + 2]; o[i + 3] = 255;
  }
  octx.putImageData(od, 0, 0);
  return new Promise(ok => out.toBlob(ok, 'image/jpeg', 0.92));
}

/* ---------- Code-barres lu sur les photos ---------- */
function eanValide(c) {
  if (!/^(\d{8}|\d{12,13})$/.test(c || '')) return false;
  const d = [...c].map(Number), cle = d.pop();
  const somme = d.reverse().reduce((t, n, i) => t + n * (i % 2 ? 1 : 3), 0);
  return (10 - somme % 10) % 10 === cle;
}
let lecteur;
const zxing = () => lecteur ||= new Promise((ok, ko) => {
  const sc = document.createElement('script');
  sc.src = 'https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js';
  sc.onload = () => ok(window.ZXingBrowser);
  sc.onerror = () => { lecteur = null; ko(new Error('Lecteur non chargé')); };
  document.head.append(sc);
});
async function lireCode(blobs) {
  const Z = await zxing();
  for (const blob of blobs) {
    const url = URL.createObjectURL(blob);
    try {
      const code = (await new Z.BrowserMultiFormatReader().decodeFromImageUrl(url)).getText();
      if (eanValide(code)) return code;
    } catch { /* pas de code sur cette photo */ }
    finally { URL.revokeObjectURL(url); }
  }
  return null;
}
function ajouterCode(code) {
  if (!code) return;
  const connu = barcodes.find(c => c.ean === code);
  if (connu && connu.biere_id !== $('#beerId').value) {
    bandeau.append(` Le code ${code} appartient déjà à une bière enregistrée. `);
    bandeau.append(Object.assign(document.createElement('button'), { type: 'button', className: 'small secondary', textContent: 'Ouvrir sa fiche', onclick: () => ouvrirFiche(connu.biere_id) }));
  } else if (!$$('.ean-input').some(i => i.value.trim() === code)) {
    addBarcodeRow(code, '');
    bandeau.append(` Code-barres ajouté : ${code}.`);
  }
}

/* ---------- Analyse ---------- */
const base64 = blob => new Promise(ok => {
  const r = new FileReader();
  r.onload = () => ok(r.result.split(',')[1]);
  r.readAsDataURL(blob);
});
const champs = { nom: 'bNom', brasserie: 'bBrasserie', ville: 'bVille', departement: 'bDepartement', pays: 'bPays', style: 'bStyle', fermentation: 'bFermentation', alcool_pct: 'bAlcool', ibu: 'bIbu', ebc: 'bEbc', moelleux_pct: 'bMoelleux' };

analyserBtn.onclick = async () => {
  if (!photos.length) return;
  analyserBtn.disabled = true;
  etat.textContent = 'Analyse en cours…';
  bandeau.classList.add('hidden');
  try {
    const lot = photos.slice(0, 4);
    const images = await Promise.all(lot.map(p => base64(p.blob)));
    const [{ data, error }, codeLu] = await Promise.all([
      sb.functions.invoke('analyze-label', { body: { images } }),
      lireCode(photos.map(p => p.source)).catch(() => null)
    ]);
    if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
    let echecs = 0;
    for (const [i, p] of lot.entries()) {
      if (p.redresse) continue;
      const coins = data.cadres?.[i];
      const image = coins ? await redresser(p.orig, coins).catch(() => null) : null;
      if (image) { p.redresse = true; await majPhoto(p, image); }
      else echecs++;
    }
    remplir(data);
    ajouterCode(codeLu || (eanValide(data.ean) ? data.ean : null));
    if (echecs) bandeau.append(` Photos non redressées : ${echecs}. Recadrez à la main si besoin.`);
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
  bandeau.textContent = directs.length ? 'Prérempli par IA, à vérifier avant d’enregistrer.' : 'Rien de nouveau lu sur l’étiquette.';
  const double = beers.find(b => b.id !== $('#beerId').value && norm(b.nom) === norm($('#bNom').value) && norm(b.brasserie) === norm($('#bBrasserie').value));
  if (double) {
    bandeau.append(' Cette bière existe déjà. ');
    bandeau.append(Object.assign(document.createElement('button'), { type: 'button', className: 'small secondary', textContent: 'Ouvrir sa fiche', onclick: () => ouvrirFiche(double.id) }));
  }
  bandeau.classList.remove('hidden');
}

/* ---------- Enregistrement de la bière et de ses photos ---------- */
const sauverAvant = saveBeer;
saveBeer = async e => {
  const nouvelles = photos.map(p => p.blob);
  const avant = new Set(beers.map(b => b.id)), edition = $('#beerId').value;
  compressedBlob = null;
  await sauverAvant(e);
  if ($('#formError').textContent) return;
  const id = edition || beers.find(b => !avant.has(b.id))?.id;
  if (id && nouvelles.length) await envoyerPhotos(id, nouvelles);
};
async function envoyerPhotos(id, blobs) {
  const bucket = sb.storage.from(STORAGE_BUCKET);
  let premiere = true;
  for (const blob of blobs) {
    const path = `${currentUser.id}/${crypto.randomUUID()}.jpg`;
    const up = await bucket.upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (up.error) { alert('Photo non envoyée : ' + up.error.message); break; }
    const url = bucket.getPublicUrl(path).data.publicUrl;
    const ins = await sb.from('photos_bieres').insert({ biere_id: id, photo_url: url, photo_path: path });
    if (ins.error) { alert('Photo non enregistrée : ' + ins.error.message); break; }
    if (premiere && !beers.find(b => b.id === id)?.photo_url) {
      await sb.from('bieres').update({ photo_url: url, photo_path: path }).eq('id', id);
    }
    premiere = false;
  }
  await syncAll();
}

const prevReset = resetForm;
resetForm = () => {
  prevReset();
  $('#bPays').value = '';
  photos = [];
  courant = -1;
  apercu.classList.add('hidden');
  bandeau.classList.add('hidden');
  etat.textContent = '';
  rendreStrip();
  $('#photoPreviewWrap').classList.add('hidden');
};

/* ---------- Dégustations : avis, sans note ---------- */
const tf = $('#tabTastings form');
const tNote = $('#tNote');
tNote.removeAttribute('required');
tNote.closest('label').classList.add('hidden');
[...$('#tCommentaire').closest('label').childNodes].find(n => n.nodeType === 3 && n.textContent.trim()).textContent = 'Avis ';
const favLabel = document.createElement('label');
favLabel.className = 'inline-check';
favLabel.innerHTML = '<input type="checkbox" id="bFav"> Bière aimée, ajouter à mes favoris';
tf.querySelector('button[type=submit]').before(favLabel);

saveTasting = async e => {
  e.preventDefault();
  const biere = $('#tBeerId').value;
  if (!biere) return alert('Choisissez une bière dans la liste.');
  const { error } = await sb.from('degustations').insert({
    biere_id: biere,
    auteur_id: currentUser.id,
    auteur_nom: currentUser.email,
    note: null,
    date_degustation: $('#tDate').value,
    conditionnement_bu: $('#tCond').value || null,
    lieu: $('#tLieu').value.trim() || null,
    commentaire: $('#tCommentaire').value.trim() || null
  });
  if (error) return alert('Dégustation non enregistrée : ' + error.message);
  if ($('#bFav').checked && !favs.some(f => f.biere_id === biere && f.user_id === currentUser.id)) {
    await sb.from('liste_courses').insert({ biere_id: biere, libelle: beers.find(b => b.id === biere).nom });
  }
  e.target.reset();
  $('#tDate').value = new Date().toISOString().slice(0, 10);
  $('#bFav').checked = false;
  await syncAll();
};

function avisHtml(t) {
  const infos = [dateFr(t.date_degustation), t.conditionnement_bu, t.lieu].filter(Boolean).join(' · ');
  return `<div class="avis"><div class="infos"><span class="pseudo">${escapeHtml(pseudo(t.auteur_id))}</span> · ${escapeHtml(infos)}</div>${t.commentaire ? `<p>${escapeHtml(t.commentaire)}</p>` : ''}</div>`;
}
renderTastings = () => {
  $('#tastingList').innerHTML = tastings.map(t => {
    const b = beers.find(x => x.id === t.biere_id);
    return `<div class="card"><button class="lien" style="padding:0;font-weight:700;color:var(--text)" data-fiche="${t.biere_id}">${escapeHtml(b ? `${b.nom}, ${b.brasserie}` : 'Bière')}</button>${avisHtml(t)}</div>`;
  }).join('') || '<div class="card meta">Aucune dégustation enregistrée.</div>';
};
$('#tastingList').onclick = e => {
  const id = e.target.closest('[data-fiche]')?.dataset.fiche;
  if (id) { voirTout = false; ouvrirFiche(id); }
};
function nouvelleDegustation(id) {
  const b = beers.find(x => x.id === id);
  $('#tBeerId').value = id;
  const champ = tf.parentElement.querySelector('#tabTastings form > div input') || tf.firstElementChild.querySelector('input');
  champ.value = `${b.nom}, ${b.brasserie}`;
  champ.setCustomValidity('');
  ouvrirSaisie(true);
  switchTab('tabTastings');
}

/* ---------- Catalogue : carte, favoris, fiche ---------- */
const prevRender = renderBeers;
renderBeers = () => {
  prevRender();
  $$('#beerList article').forEach(carte => {
    const btn = carte.querySelector('[data-act=add]');
    if (!btn) return;
    const b = beers.find(x => x.id === btn.dataset.id);
    carte.querySelector('.bsub').textContent = [b.brasserie, b.pays].filter(Boolean).join(', ');
    carte.querySelectorAll('.pills span').forEach(s => { if (s.textContent.startsWith('★')) s.remove(); });
    const mine = !!monFav(b.id);
    btn.textContent = mine ? '★ Favori' : '☆ Favori';
    btn.classList.toggle('on', mine);
    btn.setAttribute('aria-pressed', mine);
  });
};
$('#beerList').addEventListener('click', e => {
  if (e.target.closest('button')) return;
  const id = e.target.closest('article')?.querySelector('[data-act]')?.dataset.id;
  if (id) { voirTout = false; ouvrirFiche(id); }
});

document.body.insertAdjacentHTML('beforeend', `<dialog id="fiche"><div id="ficheCorps"></div>
<div class="sheet-end"><button type="button" class="secondary" id="ficheFermer">Fermer</button></div></dialog>`);
const fiche = $('#fiche');
$('#ficheFermer').onclick = () => fiche.close();

function ouvrirFiche(id) {
  const b = beers.find(x => x.id === id);
  if (!b) return;
  ficheId = id;
  const ph = photosBy[id]?.length ? photosBy[id] : (b.photo_url ? [{ id: null, photo_url: b.photo_url }] : []);
  const fv = favs.filter(f => f.biere_id === id);
  const mine = !!monFav(id);
  const avis = tastings.filter(t => t.biere_id === id).sort((x, y) => (y.date_degustation || '').localeCompare(x.date_degustation || ''));
  const montre = voirTout ? avis : avis.slice(0, 3);
  const pills = [b.style, b.alcool_pct != null && b.alcool_pct + ' %', b.ibu != null && b.ibu + ' IBU', b.ebc != null && 'EBC ' + b.ebc, b.moelleux_pct != null && b.moelleux_pct + ' %P', b.fermentation, b.ephemere && 'Bière de saison'].filter(Boolean);
  $('#ficheCorps').innerHTML = `
    ${ph.length ? `<div class="fiche-photos">${ph.map(p => `<div class="ph"><img src="${escapeAttr(p.photo_url)}" alt="" loading="lazy">${isAdmin && p.id ? `<button type="button" class="x" data-f="pdel" data-id="${id}" data-p="${p.id}">×</button>` : ''}</div>`).join('')}</div>` : ''}
    <h2 class="fiche-titre">${escapeHtml(b.nom)}</h2>
    <div class="fiche-sous">${escapeHtml([b.brasserie, b.pays].filter(Boolean).join(', '))}</div>
    <div class="pills">${pills.map(p => `<span>${escapeHtml(String(p))}</span>`).join('')}</div>
    ${isAdmin && !b.est_complete ? '<div class="inc">Fiche incomplète</div>' : ''}
    <div class="fav-info">${fv.length ? 'En favori : ' + fv.map(f => `${escapeHtml(pseudo(f.user_id))} le ${dateFr(f.created_at)}`).join(', ') : 'Pas encore en favori.'}</div>
    <div class="actions">
      <button type="button" class="small ${mine ? 'secondary' : ''}" data-f="fav" data-id="${id}">${mine ? '★ Retirer des favoris' : '☆ Ajouter aux favoris'}</button>
      <button type="button" class="small secondary" data-f="edit" data-id="${id}">Modifier</button>
      <button type="button" class="small" data-f="tasting" data-id="${id}">+ Dégustation</button>
      ${isAdmin ? `<button type="button" class="small danger" data-f="del" data-id="${id}">Supprimer</button>` : ''}
    </div>
    <div class="bloc"><strong>Dégustations (${avis.length})</strong>
      ${montre.map(avisHtml).join('') || '<p class="meta">Aucun avis pour l’instant.</p>'}
      ${avis.length > 3 ? `<button type="button" class="lien" data-f="voir" data-id="${id}">${voirTout ? 'Voir moins' : 'Voir plus'}</button>` : ''}
    </div>`;
  if (!fiche.open) fiche.showModal();
}
$('#ficheCorps').onclick = async e => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  const act = b.dataset.f, id = b.dataset.id;
  if (act === 'voir') { voirTout = !voirTout; ouvrirFiche(id); }
  else if (act === 'fav') {
    const mine = monFav(id);
    const r = mine
      ? await sb.from('liste_courses').delete().eq('id', mine.id)
      : await sb.from('liste_courses').insert({ biere_id: id, libelle: beers.find(x => x.id === id).nom });
    if (r.error) return alert('Favori non enregistré : ' + r.error.message);
    await syncAll();
    ouvrirFiche(id);
  }
  else if (act === 'edit') { fiche.close(); editBeer(id); }
  else if (act === 'tasting') { fiche.close(); nouvelleDegustation(id); }
  else if (act === 'del') { fiche.close(); deleteBeer(id); }
  else if (act === 'pdel') {
    if (!confirm('Supprimer cette photo ?')) return;
    await sb.from('photos_bieres').delete().eq('id', b.dataset.p);
    await chargerExtras();
    ouvrirFiche(id);
  }
};

/* ---------- Pseudo ---------- */
document.body.insertAdjacentHTML('beforeend', `<dialog id="profil"><form id="pForm">
<label>Pseudo affiché sur vos dégustations et favoris<input id="pInput" maxlength="30" required autocomplete="nickname"></label>
<div class="sheet-end"><button type="button" class="secondary" id="pPlus">Plus tard</button><button>Enregistrer</button></div></form></dialog>`);
$('#headerActions').prepend(Object.assign(document.createElement('button'), { type: 'button', className: 'small secondary', id: 'btnProfil', textContent: 'Profil' }));
$('#btnProfil').onclick = () => { $('#pInput').value = pseudos[currentUser.id] || ''; $('#profil').showModal(); };
$('#pPlus').onclick = () => $('#profil').close();
$('#pForm').onsubmit = async e => {
  e.preventDefault();
  const r = await sb.from('profils').upsert({ user_id: currentUser.id, pseudo: $('#pInput').value.trim() });
  if (r.error) return alert('Pseudo non enregistré : ' + r.error.message);
  $('#profil').close();
  await chargerExtras();
  postRender();
};

/* ---------- Navigation et recherche ---------- */
$('#bottomNav [data-tab=tabListe]').textContent = 'Favoris';
const fF = $('#fForm');
fF.elements.note.value = '';
fF.elements.note.closest('label').classList.add('hidden');
fF.elements.tri.querySelector('option[value=note]')?.remove();

/* ---------- Chargement ---------- */
const prevSync = syncAll;
syncAll = async () => {
  await prevSync();
  await chargerExtras();
  postRender();
  if (currentUser && !pseudos[currentUser.id] && !pseudoDemande) {
    pseudoDemande = true;
    $('#pInput').value = '';
    $('#profil').showModal();
  }
};
rendreStrip();

/* ---------- Onglet Dégustations : bouton, puis formulaire ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
.avis .infos{font-size:.85rem;color:var(--muted)}
.avis .pseudo{color:var(--lup)}
.titre-histo{font-family:Bitter,Georgia,serif;font-size:1.05rem;margin:4px 0 10px}
</style>`);
const saisie = tf.parentElement;
saisie.insertAdjacentHTML('beforebegin', '<button type="button" id="btnDegust" class="etq-btn" style="margin-bottom:14px">+ Ajouter une dégustation</button>');
saisie.classList.add('hidden');
$('#tastingList').insertAdjacentHTML('beforebegin', '<h2 class="titre-histo">Dernières dégustations</h2>');
$('#btnDegust').onclick = () => ouvrirSaisie(true);
$('#bottomNav [data-tab=tabTastings]').addEventListener('click', () => ouvrirSaisie(false));
tf.querySelector('button[type=submit]').after(Object.assign(document.createElement('button'), { type: 'button', className: 'secondary', textContent: 'Annuler', style: 'margin:10px 0 0 8px', onclick: () => tf.reset() }));

/* Conditionnements : liste de base, ajouts des membres et « Autre » */
const cond = $('#tCond');
cond.closest('label').insertAdjacentHTML('afterend', '<label class="hidden" id="autreWrap">Précisez le conditionnement<input type="text" id="tAutre" maxlength="40" placeholder="Bouteille 66cl, fût…"></label>');
const base = ['Pression', 'Bouteille 25cl', 'Bouteille 33cl', 'Bouteille 50cl', 'Bouteille 75cl', 'Bouteille 150cl', 'Canette 33cl', 'Canette 44cl', 'Canette 50cl', 'Growler / Crowler'];
function majConditions() {
  const choisi = cond.value, vus = new Map(base.map(v => [norm(v), v]));
  tastings.forEach(t => { const v = t.conditionnement_bu; if (v && !vus.has(norm(v))) vus.set(norm(v), v); });
  cond.replaceChildren(new Option('—', ''), ...[...vus.values()].map(v => new Option(v, v)), new Option('Autre (à ajouter)', '__autre'));
  cond.value = choisi;
}
cond.onchange = () => $('#autreWrap').classList.toggle('hidden', cond.value !== '__autre');
const enregistrer = saveTasting;
saveTasting = async e => {
  e.preventDefault();
  if (cond.value === '__autre') {
    const v = $('#tAutre').value.trim();
    if (!v) return alert('Précisez le conditionnement.');
    cond.add(new Option(v, v));
    cond.value = v;
  }
  await enregistrer(e);
};
tf.addEventListener('reset', () => {
  ouvrirSaisie(false);
  $('#autreWrap').classList.add('hidden');
  setTimeout(() => { $('#tDate').value = new Date().toISOString().slice(0, 10); });
});
const afficher = renderTastings;
renderTastings = () => { afficher(); majConditions(); };
majConditions();

function ouvrirSaisie(ouvert) {
  tf.parentElement.classList.toggle('hidden', !ouvert);
  $('#btnDegust').classList.toggle('hidden', ouvert);
}
})();
