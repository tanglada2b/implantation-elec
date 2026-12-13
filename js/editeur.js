// Éditeur de symboles : créer, modifier, dupliquer, masquer un symbole.
// Les symboles perso sont gardés dans le navigateur et copiés dans les fichiers .implantation.
import { SYMBOLES, CATEGORIES, symboleParId } from './symbols.js';
import * as store from './store.js';

const NS = 'http://www.w3.org/2000/svg';
const CAT_PERSO = 'Mes symboles';
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------------------------------------------------------- symboles perso
// perso[id] = { id, libelle, cat, svg, masque?, maj }
let perso = {};
const originaux = {}; // copie des symboles d'origine modifiés, pour « Rétablir »

export function symbolesPerso() { return perso; }

function appliquer(s) {
  if (!CATEGORIES.includes(s.cat)) CATEGORIES.push(s.cat);
  const exist = SYMBOLES.find(x => x.id === s.id);
  if (exist) {
    if (!originaux[s.id] && !exist.perso) originaux[s.id] = { ...exist };
    Object.assign(exist, { libelle: s.libelle, cat: s.cat, svg: s.svg, masque: !!s.masque });
  } else {
    SYMBOLES.push({ id: s.id, libelle: s.libelle, cat: s.cat, svg: s.svg, masque: !!s.masque, perso: true });
  }
  symboleParId[s.id] = SYMBOLES.find(x => x.id === s.id);
}

export async function chargerPerso() {
  try { perso = (await store.lire('symbolesPerso')) || {}; } catch { perso = {}; }
  Object.values(perso).forEach(appliquer);
}

// Symboles perso contenus dans un fichier ouvert : on ajoute ceux qu'on n'a pas (ou plus récents)
export function fusionnerPerso(depuisFichier) {
  if (!depuisFichier) return false;
  let change = false;
  for (const s of Object.values(depuisFichier)) {
    if (!perso[s.id] || (s.maj || 0) > (perso[s.id].maj || 0)) { perso[s.id] = s; appliquer(s); change = true; }
  }
  if (change) store.ecrire('symbolesPerso', perso);
  return change;
}

async function enregistrerPerso(s) {
  s.maj = Date.now();
  perso[s.id] = s; appliquer(s);
  await store.ecrire('symbolesPerso', perso);
}

async function retablirOriginal(id) {
  delete perso[id];
  const o = originaux[id];
  if (o) { Object.assign(symboleParId[id], o, { masque: false }); delete originaux[id]; }
  await store.ecrire('symbolesPerso', perso);
}

// ---------------------------------------------------------------- éditeur
let surFin = () => { };
let symId = null;          // symbole en cours de modification (null = nouveau)
let outil = 'select';
let sel = null;            // élément SVG sélectionné
let trace = null;          // forme en cours de tracé
let glisse = null;
const pile = [];           // annuler

const H = `
<div class="ed-fenetre">
  <div class="ed-tete"><b id="ed-titre">Symbole</b><button id="ed-fermer" title="Fermer sans enregistrer">✕</button></div>
  <div class="ed-corps">
    <div class="ed-outils">
      <button data-o="select" title="Choisir et déplacer un élément">Sélection</button>
      <button data-o="ligne">Trait</button>
      <button data-o="rect">Rectangle</button>
      <button data-o="ellipse">Cercle</button>
      <button data-o="point">Point plein</button>
      <button data-o="texte">Texte</button>
      <hr>
      <label>Trait <input id="ed-c-trait" type="color" value="#000000"></label>
      <label>Remplissage <input id="ed-c-fond" type="color" value="#ffffff"></label>
      <label class="ed-case"><input id="ed-sans-fond" type="checkbox" checked> sans remplissage</label>
      <label>Épaisseur <input id="ed-ep" type="number" min="1" max="12" step="1" value="4"></label>
      <label>Texte <input id="ed-texte" value="PC"></label>
      <label>Taille texte <input id="ed-taille-texte" type="number" min="4" max="80" value="20"></label>
      <hr>
      <button id="ed-suppr" title="Supprimer l'élément sélectionné (Suppr)">Supprimer l'élément</button>
      <button id="ed-annuler" title="Ctrl+Z">Annuler</button>
      <button id="ed-vider">Tout effacer</button>
    </div>
    <div class="ed-dessin">
      <svg id="ed-svg" viewBox="-55 -55 110 110" xmlns="${NS}">
        <g id="ed-grille"></g><g id="ed-formes"></g><g id="ed-marques" pointer-events="none"></g>
      </svg>
      <p class="petit">Le centre de la croix est le point d'accroche du symbole sur le plan. Maj = trait droit, ou ovale au lieu d'un cercle. Flèches = déplacer l'élément choisi.</p>
    </div>
    <div class="ed-infos">
      <label>Nom<input id="ed-nom"></label>
      <label>Famille<input id="ed-cat" list="ed-cats"></label><datalist id="ed-cats"></datalist>
      <div class="ed-apercu"><span class="petit">Aperçu</span><svg id="ed-apercu1" width="24" height="24" viewBox="-55 -55 110 110"></svg><svg id="ed-apercu2" width="56" height="56" viewBox="-55 -55 110 110"></svg></div>
      <button id="ed-enregistrer" class="ed-principal">Enregistrer</button>
      <button id="ed-copie">Enregistrer comme nouveau symbole</button>
      <button id="ed-retablir">Rétablir le dessin d'origine</button>
      <button id="ed-masquer">Masquer ce symbole de la liste</button>
    </div>
  </div>
</div>`;

const $ = (s) => document.querySelector(s);
let fond, formes, marques, svgEd;

function creerFenetre() {
  if ($('#editeur-symbole')) return;
  const d = document.createElement('div');
  d.id = 'editeur-symbole'; d.className = 'cache'; d.innerHTML = H;
  document.body.appendChild(d);
  svgEd = $('#ed-svg'); formes = $('#ed-formes'); marques = $('#ed-marques');
  let g = '';
  for (let v = -50; v <= 50; v += 10) {
    g += `<line x1="${v}" y1="-55" x2="${v}" y2="55" stroke="${v ? '#e3e8ee' : '#9fb3c8'}" stroke-width="${v ? 0.4 : 0.6}"/>`;
    g += `<line x1="-55" y1="${v}" x2="55" y2="${v}" stroke="${v ? '#e3e8ee' : '#9fb3c8'}" stroke-width="${v ? 0.4 : 0.6}"/>`;
  }
  $('#ed-grille').innerHTML = g;
  d.querySelectorAll('.ed-outils button[data-o]').forEach(b => b.onclick = () => choisir(b.dataset.o));
  $('#ed-fermer').onclick = fermer;
  $('#ed-suppr').onclick = supprimerSel;
  $('#ed-annuler').onclick = annuler;
  $('#ed-vider').onclick = () => { if (confirm('Effacer tout le dessin ?')) { memo(); formes.innerHTML = ''; choisirSel(null); } };
  $('#ed-enregistrer').onclick = () => sauver(false);
  $('#ed-copie').onclick = () => sauver(true);
  $('#ed-retablir').onclick = async () => {
    if (!confirm('Revenir au dessin d\'origine de ce symbole ?')) return;
    await retablirOriginal(symId); fermer(true);
  };
  $('#ed-masquer').onclick = async () => {
    const s = symboleParId[symId];
    if (!confirm(`Masquer « ${s.libelle} » de la liste ? Les plans qui l'utilisent l'afficheront toujours.`)) return;
    await enregistrerPerso({ id: s.id, libelle: s.libelle, cat: s.cat, svg: s.svg, masque: true }); fermer(true);
  };
  // couleurs / épaisseur appliquées à l'élément choisi
  $('#ed-c-trait').oninput = (e) => { if (sel && sel.getAttribute('stroke') && sel.getAttribute('stroke') !== 'none') { sel.setAttribute('stroke', e.target.value); } else if (sel?.tagName === 'text') sel.setAttribute('fill', e.target.value); apercu(); };
  $('#ed-c-trait').onclick = () => { if (sel) memo(); };
  $('#ed-c-fond').oninput = (e) => { $('#ed-sans-fond').checked = false; if (sel && sel.tagName !== 'text' && sel.tagName !== 'line') sel.setAttribute('fill', e.target.value); apercu(); };
  $('#ed-c-fond').onclick = () => { if (sel) memo(); };
  $('#ed-sans-fond').onchange = (e) => { if (sel && e.target.checked && sel.tagName !== 'text') { memo(); sel.setAttribute('fill', 'none'); apercu(); } };
  $('#ed-ep').onchange = (e) => { if (sel && sel.tagName !== 'text') { memo(); sel.setAttribute('stroke-width', e.target.value); apercu(); } };
  $('#ed-texte').onchange = (e) => { if (sel?.tagName === 'text') { memo(); sel.textContent = e.target.value; sel.removeAttribute('textLength'); apercu(); } };
  $('#ed-taille-texte').onchange = (e) => { if (sel?.tagName === 'text') { memo(); sel.setAttribute('font-size', e.target.value); sel.removeAttribute('textLength'); apercu(); } };
  svgEd.addEventListener('pointerdown', bas);
  svgEd.addEventListener('pointermove', bouge);
  svgEd.addEventListener('pointerup', haut);
  window.addEventListener('keydown', clavier, true);
}

function memo() { pile.push(formes.innerHTML); if (pile.length > 100) pile.shift(); }
function annuler() { if (!pile.length) return; formes.innerHTML = pile.pop(); choisirSel(null); apercu(); }

function choisir(o) {
  outil = o; trace = null;
  document.querySelectorAll('#editeur-symbole .ed-outils button[data-o]').forEach(b => b.classList.toggle('actif', b.dataset.o === o));
  svgEd.style.cursor = o === 'select' ? 'default' : 'crosshair';
  if (o !== 'select') choisirSel(null);
}

function choisirSel(el) {
  sel = el; marques.innerHTML = '';
  if (!el) return;
  const b = el.getBBox(); const m = el.getCTM && formes.getCTM() ? formes.getCTM().inverse().multiply(el.getCTM()) : null;
  let pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x + b.width, b.y + b.height], [b.x, b.y + b.height]];
  if (m) pts = pts.map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
  marques.innerHTML = `<polygon points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#1e88e5" stroke-width="0.8" stroke-dasharray="2 1.5"/>`;
  // reprendre les réglages de l'élément
  const st = el.getAttribute('stroke'), fi = el.getAttribute('fill');
  if (el.tagName === 'text') {
    if (fi && fi.startsWith('#')) $('#ed-c-trait').value = fi;
    $('#ed-texte').value = el.textContent; $('#ed-taille-texte').value = Math.round(parseFloat(el.getAttribute('font-size')) || 20);
  } else {
    if (st && st.startsWith('#') && st.length === 7) $('#ed-c-trait').value = st;
    if (fi && fi.startsWith('#') && fi.length === 7) { $('#ed-c-fond').value = fi; $('#ed-sans-fond').checked = false; } else $('#ed-sans-fond').checked = true;
    $('#ed-ep').value = Math.round(parseFloat(el.getAttribute('stroke-width')) || 4);
  }
}

function point(ev) {
  const p = svgEd.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
  const q = p.matrixTransform(formes.getScreenCTM().inverse());
  const r = (v) => Math.round(v * 2) / 2; // aimant 0,5
  return [r(q.x), r(q.y)];
}

function attrsTrait() {
  return { stroke: $('#ed-c-trait').value, 'stroke-width': $('#ed-ep').value, fill: $('#ed-sans-fond').checked ? 'none' : $('#ed-c-fond').value, 'stroke-linecap': 'round' };
}
function el(tag, attrs) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

function bas(ev) {
  const p = point(ev);
  svgEd.setPointerCapture(ev.pointerId);
  if (outil === 'select') {
    const cible = ev.target.closest('#ed-formes > *');
    choisirSel(cible || null);
    if (cible) { memo(); glisse = { p, base: cible.getAttribute('transform') || '', bouge: false }; }
    return;
  }
  if (outil === 'texte') {
    memo();
    const t = el('text', { x: p[0], y: p[1], 'font-family': 'Arial', 'font-size': $('#ed-taille-texte').value, 'text-anchor': 'middle', 'dominant-baseline': 'middle', fill: $('#ed-c-trait').value });
    t.textContent = $('#ed-texte').value || 'Texte';
    formes.appendChild(t); apercu(); return;
  }
  if (outil === 'point') {
    memo();
    formes.appendChild(el('ellipse', { cx: p[0], cy: p[1], rx: 5, ry: 5, fill: $('#ed-c-trait').value, stroke: 'none' }));
    apercu(); return;
  }
  memo();
  const a = attrsTrait();
  if (outil === 'ligne') { delete a.fill; trace = el('path', { ...a, fill: 'none', d: `M${p[0]} ${p[1]} L${p[0]} ${p[1]}` }); }
  if (outil === 'rect') trace = el('rect', { ...a, x: p[0], y: p[1], width: 0, height: 0 });
  if (outil === 'ellipse') trace = el('ellipse', { ...a, cx: p[0], cy: p[1], rx: 0, ry: 0 });
  trace.dataset.depart = p.join(',');
  formes.appendChild(trace);
}

function bouge(ev) {
  if (glisse) {
    const p = point(ev); const dx = p[0] - glisse.p[0], dy = p[1] - glisse.p[1];
    if (dx || dy) glisse.bouge = true;
    sel.setAttribute('transform', `translate(${dx} ${dy}) ${glisse.base}`.trim());
    choisirSel(sel); return;
  }
  if (!trace) return;
  let [x0, y0] = trace.dataset.depart.split(',').map(Number); let [x, y] = point(ev);
  if (outil === 'ligne') {
    if (ev.shiftKey) { if (Math.abs(x - x0) > Math.abs(y - y0)) y = y0; else x = x0; }
    trace.setAttribute('d', `M${x0} ${y0} L${x} ${y}`);
  } else if (outil === 'rect') {
    trace.setAttribute('x', Math.min(x0, x)); trace.setAttribute('y', Math.min(y0, y));
    trace.setAttribute('width', Math.abs(x - x0)); trace.setAttribute('height', Math.abs(y - y0));
  } else if (outil === 'ellipse') {
    let rx = Math.abs(x - x0), ry = Math.abs(y - y0);
    if (!ev.shiftKey) { const r = Math.hypot(x - x0, y - y0); rx = ry = r; } // cercle depuis le centre, Maj = ovale
    trace.setAttribute('rx', rx); trace.setAttribute('ry', ry);
  }
}

function haut() {
  if (glisse) { if (!glisse.bouge) pile.pop(); glisse = null; apercu(); return; }
  if (!trace) return;
  const b = trace.getBBox();
  if (b.width < 1 && b.height < 1) { trace.remove(); pile.pop(); }
  delete trace.dataset.depart;
  trace = null; apercu();
}

function supprimerSel() { if (!sel) return; memo(); sel.remove(); choisirSel(null); apercu(); }

function clavier(ev) {
  if ($('#editeur-symbole')?.classList.contains('cache')) return;
  const champ = ev.target.closest && ev.target.closest('input, select, textarea');
  ev.stopPropagation();
  if (champ) return;
  if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); supprimerSel(); }
  else if (ev.key === 'Escape') { if (sel) choisirSel(null); else fermer(); }
  else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); annuler(); }
  else if (sel && ev.key.startsWith('Arrow')) {
    ev.preventDefault(); memo();
    const d = ev.shiftKey ? 5 : 1;
    const dx = ev.key === 'ArrowLeft' ? -d : ev.key === 'ArrowRight' ? d : 0, dy = ev.key === 'ArrowUp' ? -d : ev.key === 'ArrowDown' ? d : 0;
    sel.setAttribute('transform', `translate(${dx} ${dy}) ${sel.getAttribute('transform') || ''}`.trim()); choisirSel(sel); apercu();
  }
}

function dessinActuel() {
  return [...formes.children].map(e => e.outerHTML.replace(/ xmlns="[^"]*"/g, '')).join('');
}
function apercu() {
  const d = dessinActuel();
  $('#ed-apercu1').innerHTML = d; $('#ed-apercu2').innerHTML = d;
}

async function sauver(commeNouveau) {
  const libelle = $('#ed-nom').value.trim();
  if (!libelle) { alert('Donnez un nom au symbole.'); $('#ed-nom').focus(); return; }
  if (!formes.children.length) { alert('Le dessin est vide.'); return; }
  const cat = $('#ed-cat').value.trim() || CAT_PERSO;
  const id = (!symId || commeNouveau) ? 'p' + Date.now().toString(36) : symId;
  await enregistrerPerso({ id, libelle, cat, svg: dessinActuel() });
  fermer(true, id);
}

function fermer(modifie = false, id = null) {
  $('#editeur-symbole').classList.add('cache');
  document.body.classList.remove('edition-symbole');
  surFin(modifie === true, id);
}

// Ouvre l'éditeur. id = symbole à modifier (absent = nouveau). fin(modifie, id) est appelé à la fermeture.
export function ouvrirEditeur(id, fin) {
  creerFenetre();
  surFin = fin || (() => { });
  const s = id ? symboleParId[id] : null;
  symId = s ? s.id : null;
  pile.length = 0; trace = null; glisse = null;
  formes.innerHTML = s ? s.svg : '';
  $('#ed-titre').textContent = s ? `Modifier « ${s.libelle} »` : 'Nouveau symbole';
  $('#ed-nom').value = s ? s.libelle : '';
  $('#ed-cat').value = s ? s.cat : CAT_PERSO;
  $('#ed-cats').innerHTML = [...new Set([...CATEGORIES, CAT_PERSO])].map(c => `<option value="${esc(c)}">`).join('');
  $('#ed-enregistrer').textContent = s ? 'Enregistrer les modifications' : 'Enregistrer';
  $('#ed-copie').classList.toggle('cache', !s);
  $('#ed-retablir').classList.toggle('cache', !(s && perso[s.id] && originaux[s.id]));
  $('#ed-masquer').classList.toggle('cache', !s);
  $('#editeur-symbole').classList.remove('cache');
  document.body.classList.add('edition-symbole');
  choisir(s ? 'select' : 'ligne');
  choisirSel(null); apercu();
}

export { CAT_PERSO };
