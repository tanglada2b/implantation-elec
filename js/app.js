import { SYMBOLES, CATEGORIES, symboleParId, svgIcone } from './symbols.js';
import { FAMILLES_GAINE, TYPES_GAINE, PARAMETRES_DEFAUT, FAMILLE_FIL, SECTIONS_FIL, COULEURS_FIL, PREFILAGES } from './catalog.js';
import * as store from './store.js';
import { ouvrirEditeur, chargerPerso, fusionnerPerso, symbolesPerso } from './editeur.js';

// ---------------------------------------------------------------- état
const $ = (s) => document.querySelector(s);
const svg = $('#plan');
const gVue = $('#vue');

let projet;            // données du projet (sans les images)
let images = {};       // id -> dataURL des plans de fond
let vue = { x: 0, y: 0, k: 1 };
let outil = 'select';
let symboleActif = null;
let selection = null;  // id d'objet
let enCours = null;    // tracé en cours : { type, pts }
let souris = null;     // dernière position plan
let glisse = null;     // opération de glisser en cours
let espace = false;
const historique = { passe: [], futur: [] };

const uid = () => Math.random().toString(36).slice(2, 10);
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf = (n, d = 2) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

function nouveauProjet() {
  return {
    format: 'implantation', version: 1,
    nom: 'Nouveau projet', client: '', adresse: '',
    parametres: { ...PARAMETRES_DEFAUT },
    etages: [], etageActif: null,
  };
}

const etage = () => projet.etages.find(e => e.id === projet.etageActif) || null;
const objet = (id) => etage()?.objets.find(o => o.id === id) || null;
const echelle = (e = etage()) => (e && e.echelle) || 0.01; // mètres par pixel du plan

// ---------------------------------------------------------------- historique & sauvegarde
function memoriser() {
  historique.passe.push(JSON.stringify(projet));
  if (historique.passe.length > 100) historique.passe.shift();
  historique.futur = [];
  sauverAuto();
}
function annuler() {
  if (!historique.passe.length) return;
  historique.futur.push(JSON.stringify(projet));
  projet = JSON.parse(historique.passe.pop());
  selection = null; toutRafraichir(); sauverAuto();
}
function retablir() {
  if (!historique.futur.length) return;
  historique.passe.push(JSON.stringify(projet));
  projet = JSON.parse(historique.futur.pop());
  selection = null; toutRafraichir(); sauverAuto();
}

let minuterie = null;
function sauverAuto() {
  clearTimeout(minuterie);
  minuterie = setTimeout(() => {
    store.ecrire('courant', { projet, images }).catch(e => console.warn('Sauvegarde auto impossible', e));
  }, 600);
}

// ---------------------------------------------------------------- géométrie
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function longueurPx(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]); return l; }
function longueurGaine(g, e = etage()) {
  const L = g.courbe ? longueurChemin(segmentsCourbe(g.pts, g.courbure ?? COURBURE, g.arcs)) : longueurPx(g.pts);
  return L * echelle(e) + (Number(g.supplement) || 0);
}

// ---- tracés bombés (comme les gaines courbes de Sage)
const COURBURE = 0.35;
// Renvoie une liste de segments de Bézier cubiques [p0, c1, c2, p1]
function segmentsCourbe(pts, c = COURBURE, arcs = false) {
  if (pts.length < 2) return [];
  if (arcs && pts.length > 2) return pts.slice(1).flatMap((b, i) => segmentsCourbe([pts[i], b], c));
  if (pts.length === 2) {
    const [a, b] = pts, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
    const q = [mx - dy * c, my + dx * c];
    // quadratique convertie en cubique
    return [[a, [a[0] + (q[0] - a[0]) * 2 / 3, a[1] + (q[1] - a[1]) * 2 / 3], [b[0] + (q[0] - b[0]) * 2 / 3, b[1] + (q[1] - b[1]) * 2 / 3], b]];
  }
  // courbe lisse passant par tous les points (Catmull-Rom)
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || pts[i + 1];
    segs.push([p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2]);
  }
  return segs;
}
function cheminSegments(segs) {
  if (!segs.length) return '';
  return `M${segs[0][0].join(' ')}` + segs.map(([, c1, c2, p]) => ` C${c1.join(' ')} ${c2.join(' ')} ${p.join(' ')}`).join('');
}
function longueurChemin(segs) {
  let L = 0;
  for (const [p0, c1, c2, p1] of segs) {
    let prev = p0;
    for (let i = 1; i <= 24; i++) {
      const t = i / 24, u = 1 - t;
      const pt = [0, 1].map(k => u * u * u * p0[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * p1[k]);
      L += dist(prev, pt); prev = pt;
    }
  }
  return L;
}
function cheminGaine(g) {
  return g.courbe ? cheminSegments(segmentsCourbe(g.pts, g.courbure ?? COURBURE, g.arcs)) : 'M' + g.pts.map(p => p.join(' ')).join(' L');
}

function versPlan(ev) {
  const r = svg.getBoundingClientRect();
  return [(ev.clientX - r.left - vue.x) / vue.k, (ev.clientY - r.top - vue.y) / vue.k];
}
function tailleSymbolePx(o) { return (projet.parametres.tailleSymbole / echelle()) * (o?.taille || 1); }

// Accroche aux symboles et aux extrémités de gaines
function accrocher(p, ignorerId) {
  const seuil = 12 / vue.k;
  let best = null, bd = seuil;
  for (const o of etage().objets) {
    if (o.id === ignorerId) continue;
    const cands = o.type === 'symbole' ? [[o.x, o.y]] : o.type === 'gaine' ? [o.pts[0], o.pts[o.pts.length - 1]] : [];
    for (const c of cands) { const d = dist(p, c); if (d < bd) { bd = d; best = c; } }
  }
  return best ? [...best] : p;
}
function orthogonal(prev, p) {
  const dx = p[0] - prev[0], dy = p[1] - prev[1];
  return Math.abs(dx) > Math.abs(dy) ? [p[0], prev[1]] : [prev[0], p[1]];
}

// ---------------------------------------------------------------- dessin
function dessinerObjets(e, pourImpression = false) {
  const m = e.echelle || 0.01;
  const ep = Math.max(0.025 / m, 1.5);
  let html = '';
  // gaines d'abord, symboles par-dessus
  for (const o of e.objets.filter(o => o.type === 'gaine')) {
    const t = TYPES_GAINE[o.pose] || TYPES_GAINE.haute;
    const d = cheminGaine(o);
    const dash = t.dash ? t.dash.split(' ').map(v => v * ep / 2).join(' ') : '';
    html += `<g data-id="${o.id}" class="${o.id === selection && !pourImpression ? 'selectionne' : ''}">` +
      `<path class="gaine-trait" d="${d}" fill="none" stroke="${t.couleur}" stroke-width="${ep}" stroke-linecap="round" stroke-linejoin="round" ${dash ? `stroke-dasharray="${dash}"` : ''}/>` +
      (pourImpression ? '' : `<path class="gaine-touche" d="${d}" stroke-width="${Math.max(ep * 4, 14 / vue.k)}"/>`) + '</g>';
  }
  for (const o of e.objets.filter(o => o.type === 'cote')) {
    const L = dist(o.a, o.b) * m;
    const mx = (o.a[0] + o.b[0]) / 2, my = (o.a[1] + o.b[1]) / 2;
    let ang = Math.atan2(o.b[1] - o.a[1], o.b[0] - o.a[0]) * 180 / Math.PI;
    if (ang > 90 || ang < -90) ang += 180;
    const fs = 0.22 / m;
    html += `<g data-id="${o.id}" class="${o.id === selection && !pourImpression ? 'selectionne' : ''}" style="cursor:move">` +
      `<line x1="${o.a[0]}" y1="${o.a[1]}" x2="${o.b[0]}" y2="${o.b[1]}" stroke="#c0392b" stroke-width="${ep * 0.6}" marker-start="url(#fleche)" marker-end="url(#fleche)"/>` +
      `<line x1="${o.a[0]}" y1="${o.a[1]}" x2="${o.b[0]}" y2="${o.b[1]}" stroke="transparent" stroke-width="${14 / vue.k}"/>` +
      `<text x="${mx}" y="${my}" dy="${-fs * 0.3}" transform="rotate(${ang} ${mx} ${my})" text-anchor="middle" font-size="${fs}" fill="#c0392b" font-family="Arial">${nf(L)} m</text></g>`;
  }
  const parId = Object.fromEntries(e.objets.map(o => [o.id, o]));
  for (const o of e.objets.filter(o => o.type === 'liaison')) {
    const a = parId[o.a], b = o.pb ? { x: o.pb[0], y: o.pb[1] } : parId[o.b]; if (!a || !b) continue;
    const d = cheminLiaison([a.x, a.y], [b.x, b.y], o.courbure ?? COURBURE);
    html += `<g data-id="${o.id}" class="${o.id === selection && !pourImpression ? 'selectionne' : ''}">` +
      `<path class="gaine-trait" d="${d}" fill="none" stroke="${o.couleur || COULEUR_LIAISON}" stroke-width="${ep * 0.8}" stroke-dasharray="${ep * 3} ${ep * 2}" stroke-linecap="round"/>` +
      (pourImpression ? '' : `<path class="gaine-touche" d="${d}" stroke-width="${Math.max(ep * 4, 12 / vue.k)}"/>`) + '</g>';
  }
  for (const o of e.objets.filter(o => o.type === 'symbole')) {
    const s = symboleParId[o.sym]; if (!s) continue;
    const t = (projet.parametres.tailleSymbole / m) * (o.taille || 1);
    const k = t / 100;
    html += `<g data-id="${o.id}" class="symbole ${o.id === selection && !pourImpression ? 'selectionne' : ''}" transform="translate(${o.x} ${o.y}) rotate(${o.rot || 0}) scale(${k})" style="color:${o.couleur || s.couleur || '#111'}">` +
      `<rect x="-50" y="-50" width="100" height="100" fill="#fff" fill-opacity="${pourImpression ? 0 : 0.01}"/>` + s.svg +
      `<rect class="contour-sel" x="-56" y="-56" width="112" height="112" stroke-width="${2 / (vue.k * k)}"/></g>`;
    if (o.repere) {
      const fs = 0.18 / m;
      html += `<text x="${o.x + t * 0.55}" y="${o.y - t * 0.45}" font-size="${fs}" font-family="Arial" fill="#111" pointer-events="none">${esc(o.repere)}</text>`;
    }
  }
  for (const o of e.objets.filter(o => o.type === 'legende')) html += dessinerLegende(e, o, pourImpression);
  for (const o of e.objets.filter(o => o.type === 'texte')) {
    const fs = (o.taille || 0.25) / m;
    const lignes = String(o.texte).split('\n');
    html += `<text data-id="${o.id}" class="texte-plan" x="${o.x}" y="${o.y}" font-size="${fs}" fill="${o.couleur || '#111'}" ${o.id === selection && !pourImpression ? 'style="outline:1px dashed #1e88e5"' : ''}>` +
      lignes.map((l, i) => `<tspan x="${o.x}" dy="${i ? '1.2em' : 0}">${esc(l)}</tspan>`).join('') + '</text>';
  }
  return html;
}

const COULEUR_LIAISON = '#b0308f';
function cheminLiaison(a, b, c) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  return `M${a[0]} ${a[1]} Q${mx - dy * c} ${my + dx * c} ${b[0]} ${b[1]}`;
}

// Cadre de légende : liste uniquement les symboles utilisés sur l'étage
function symbolesUtilises(e) {
  const ids = [...new Set(e.objets.filter(o => o.type === 'symbole').map(o => symboleParId[o.sym]?.id))].filter(Boolean);
  const ordre = Object.fromEntries(SYMBOLES.map((s, i) => [s.id, i]));
  return ids.sort((a, b) => ordre[a] - ordre[b]).map(id => symboleParId[id]);
}
function lignesLegende(e) {
  const lignes = symbolesUtilises(e).map(sy => ({ sym: sy, libelle: sy.libelle }));
  const poses = Object.keys(TYPES_GAINE).filter(k => e.objets.some(o => o.type === 'gaine' && o.pose === k));
  for (const k of poses) lignes.push({ trait: TYPES_GAINE[k], libelle: TYPES_GAINE[k].libelle });
  if (e.objets.some(o => o.type === 'liaison')) lignes.push({ trait: { couleur: COULEUR_LIAISON, dash: '6 4' }, libelle: 'Liaison' });
  return lignes;
}
function dessinerLegende(e, o, pourImpression) {
  const m = e.echelle || 0.01;
  const t = (projet.parametres.tailleSymbole / m) * (o.taille || 1);
  const lignes = lignesLegende(e);
  const titre = o.titre ?? 'Légende';
  const ligne = t * 1.25, pad = t * 0.5, fs = t * 0.62;
  const hTitre = titre ? ligne : 0;
  const largeur = pad * 2 + t * 1.3 + fs * 0.55 * Math.max(8, titre.length, ...lignes.map(l => l.libelle.length));
  const hauteur = pad * 2 + hTitre + Math.max(1, lignes.length) * ligne;
  let h = `<g data-id="${o.id}" class="symbole ${o.id === selection && !pourImpression ? 'selectionne' : ''}" transform="translate(${o.x} ${o.y})">` +
    `<rect x="0" y="0" width="${largeur}" height="${hauteur}" fill="#fff" stroke="#111" stroke-width="${Math.max(1, t * 0.04)}"/>` +
    `<rect class="contour-sel" x="${-t * 0.2}" y="${-t * 0.2}" width="${largeur + t * 0.4}" height="${hauteur + t * 0.4}" stroke-width="${2 / vue.k}"/>`;
  if (titre) h += `<text x="${largeur / 2}" y="${pad + ligne * 0.65}" text-anchor="middle" font-size="${fs * 1.1}" font-weight="bold" font-family="Arial" fill="#111">${esc(titre)}</text>`;
  if (!lignes.length) h += `<text x="${pad}" y="${pad + hTitre + ligne * 0.65}" font-size="${fs}" font-family="Arial" fill="#888">(vide)</text>`;
  lignes.forEach((l, i) => {
    const cy = pad + hTitre + ligne * i + ligne / 2;
    if (l.sym) h += `<g transform="translate(${pad + t / 2} ${cy}) scale(${t / 110})" style="color:${l.sym.couleur || '#111'}">${l.sym.svg}</g>`;
    else h += `<line x1="${pad}" y1="${cy}" x2="${pad + t}" y2="${cy}" stroke="${l.trait.couleur}" stroke-width="${t * 0.08}" ${l.trait.dash ? `stroke-dasharray="${l.trait.dash.split(' ').map(v => v * t * 0.04).join(' ')}"` : ''}/>`;
    h += `<text x="${pad + t * 1.3}" y="${cy + fs * 0.35}" font-size="${fs}" font-family="Arial" fill="#111">${esc(l.libelle)}</text>`;
  });
  return h + '</g>';
}

// Crée le cadre de légende automatiquement au premier symbole posé sur l'étage (en haut à droite)
function assurerLegende(e) {
  if (!e || !projet.parametres.legendeAuto || e.sansLegendeAuto || e.objets.some(o => o.type === 'legende')) return;
  const t = projet.parametres.tailleSymbole / (e.echelle || 0.01);
  e.objets.push({ id: uid(), type: 'legende', x: Math.max(0, e.largeur - t * 9), y: t * 0.6, titre: 'Légende' });
}

function defsSvg() {
  return `<defs><marker id="fleche" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#c0392b"/></marker></defs>`;
}

function rendu() {
  const e = etage();
  $('#vide').classList.toggle('cache', !!e);
  if (!e) { gVue.innerHTML = ''; return; }
  gVue.setAttribute('transform', `translate(${vue.x} ${vue.y}) scale(${vue.k})`);
  let html = defsSvg();
  html += `<rect x="0" y="0" width="${e.largeur}" height="${e.hauteur}" fill="#fff" stroke="#bbb" stroke-width="${1 / vue.k}"/>`;
  if (e.fond && images[e.fond]) {
    html += `<image href="${images[e.fond]}" x="0" y="0" width="${e.largeur}" height="${e.hauteur}" opacity="${e.opaciteFond ?? 0.8}" pointer-events="none"/>`;
  }
  html += dessinerObjets(e);

  // poignées de l'objet sélectionné
  const o = objet(selection);
  const r = 5 / vue.k;
  if (o && o.type === 'gaine') o.pts.forEach((p, i) => { html += `<circle class="poignee" data-id="${o.id}" data-poignee="${i}" cx="${p[0]}" cy="${p[1]}" r="${r}" stroke-width="${1.5 / vue.k}"/>`; });
  if (o && o.type === 'cote') [o.a, o.b].forEach((p, i) => { html += `<circle class="poignee" data-id="${o.id}" data-poignee="${i}" cx="${p[0]}" cy="${p[1]}" r="${r}" stroke-width="${1.5 / vue.k}"/>`; });

  // tracé en cours
  if (enCours && souris) {
    const pts = [...enCours.pts, enCours.apercu || souris];
    const couleur = enCours.type === 'gaine' ? TYPES_GAINE[$('#sel-type-gaine').value].couleur : enCours.type === 'liaison' ? COULEUR_LIAISON : '#c0392b';
    const courbe = enCours.type === 'liaison' || (enCours.type === 'gaine' && projet.parametres.traceCourbe);
    const dApercu = courbe ? cheminSegments(segmentsCourbe(pts)) : 'M' + pts.map(p => p.join(' ')).join(' L');
    html += `<path d="${dApercu}" fill="none" stroke="${couleur}" stroke-width="${2.5 / vue.k}" stroke-dasharray="${6 / vue.k} ${4 / vue.k}"/>`;
    pts.forEach(p => { html += `<circle cx="${p[0]}" cy="${p[1]}" r="${3 / vue.k}" fill="${couleur}"/>`; });
  }
  // aperçu du symbole à poser
  if (outil === 'symbole' && symboleActif && souris && !glisse) {
    const k = tailleSymbolePx() / 100;
    html += `<g transform="translate(${souris[0]} ${souris[1]}) scale(${k})" style="color:#1e88e5" opacity="0.6" pointer-events="none">${symboleParId[symboleActif].svg}</g>`;
  }
  gVue.innerHTML = html;
}

// ---------------------------------------------------------------- panneaux
function rafraichirOnglets() {
  const c = $('#onglets-etages');
  c.innerHTML = projet.etages.map(e => `<div class="onglet ${e.id === projet.etageActif ? 'actif' : ''}" data-etage="${e.id}" title="Double-clic pour renommer">${esc(e.nom)}</div>`).join('') +
    `<div class="onglet ajout" id="onglet-ajout" title="Ajouter un étage (nouveau plan)">+ Étage</div>`;
}

function rafraichirProjet() {
  $('#p-nom').value = projet.nom || '';
  $('#p-client').value = projet.client || '';
  $('#p-adresse').value = projet.adresse || '';
  document.title = (projet.nom || 'Projet') + ' – Implantation électrique';
}

function rafraichirEtage() {
  const e = etage();
  const c = $('#infos-etage');
  if (!e) { c.innerHTML = '<p class="petit">Aucun étage.</p>'; return; }
  c.innerHTML = `
    <label>Nom de l'étage<input id="e-nom" value="${esc(e.nom)}"></label>
    <p class="petit">${e.echelle ? `Échelle réglée : 1 m = ${nf(1 / e.echelle, 0)} px du plan` : '<b style="color:#b42318">Échelle non réglée</b> : utilisez l\'outil 📏 Échelle sur une longueur connue.'}</p>
    ${e.fond ? `<label>Visibilité du plan de fond<input id="e-opacite" type="range" min="0.1" max="1" step="0.05" value="${e.opaciteFond ?? 0.8}"></label>` : ''}
    <label>Taille des symboles (m)<input id="e-taille" type="number" min="0.05" step="0.05" value="${projet.parametres.tailleSymbole}"></label>
    <button id="e-remplacer">Changer le plan de fond…</button>
    <button id="e-supprimer" class="danger">Supprimer l'étage</button>`;
  $('#e-nom').onchange = (ev) => { memoriser(); e.nom = ev.target.value || 'Étage'; rafraichirOnglets(); };
  const op = $('#e-opacite'); if (op) op.oninput = (ev) => { e.opaciteFond = Number(ev.target.value); rendu(); sauverAuto(); };
  $('#e-taille').onchange = (ev) => { memoriser(); projet.parametres.tailleSymbole = Math.max(0.05, Number(ev.target.value) || 0.45); rendu(); };
  $('#e-remplacer').onclick = () => choisirPlan(e);
  $('#e-supprimer').onclick = () => {
    if (!confirm(`Supprimer l'étage « ${e.nom} » et tout ce qui est dessiné dessus ?`)) return;
    memoriser();
    projet.etages = projet.etages.filter(x => x !== e);
    projet.etageActif = projet.etages[0]?.id || null;
    selection = null; toutRafraichir(); ajusterVue();
  };
}

function optionsSelect(liste, valeur) {
  return liste.map(([v, l]) => `<option value="${esc(v)}" ${v === valeur ? 'selected' : ''}>${esc(l)}</option>`).join('');
}

function rafraichirSelection() {
  const c = $('#infos-selection');
  const o = objet(selection);
  if (!o) { c.innerHTML = '<p class="petit">Rien de sélectionné.</p>'; return; }
  let h = '';
  if (o.type === 'symbole') {
    h = `<label>Symbole<select id="s-sym">${optionsSelect(symbolesTries().filter(s => !s.masque || s.id === symboleParId[o.sym]?.id).map(s => [s.id, s.libelle]), symboleParId[o.sym]?.id || o.sym)}</select></label>
      <label>Repère / note (affiché sur le plan)<input id="s-repere" value="${esc(o.repere || '')}" placeholder="ex. 1.10 m, C3…"></label>
      <label>Rotation (°)<input id="s-rot" type="number" step="15" value="${o.rot || 0}"></label>
      <label>Taille (×)<input id="s-taille" type="number" step="0.1" min="0.2" value="${o.taille || 1}"></label>
      <button id="s-modifier" type="button">Modifier le dessin de ce symbole</button>
      ${symboleParId[o.sym]?.aide ? `<p class="petit">${esc(symboleParId[o.sym].aide)}</p>` : ''}`;
  } else if (o.type === 'gaine') {
    h = `<label>Pose<select id="g-pose">${optionsSelect(Object.entries(TYPES_GAINE).map(([k, t]) => [k, t.libelle]), o.pose)}</select></label>
      <label>Famille<select id="g-famille">${optionsSelect(Object.keys(FAMILLES_GAINE).map(f => [f, f]), o.famille)}</select></label>
      <label>Dimension<select id="g-dim">${optionsSelect((FAMILLES_GAINE[o.famille] || []).map(d => [d, d]), o.dimension)}</select></label>
      <label>Supplément de longueur (m)<input id="g-sup" type="number" step="0.1" min="0" value="${o.supplement || 0}"></label>
      <label>Libellé / circuit<input id="g-lib" value="${esc(o.libelle || '')}"></label>
      <div class="fils"><b class="petit">Fils dans ce gainage</b>
        ${(o.fils || []).map((f, i) => `<div class="fil" data-i="${i}"><span class="pastille" style="background:${COULEURS_FIL[f.couleur] || '#888'}"></span>
          <input class="f-n" type="number" min="1" value="${f.n || 1}" title="Nombre de fils">×
          <select class="f-section">${optionsSelect(SECTIONS_FIL.map(x => [x, x.replace(' mm²', '')]), f.section)}</select>
          <select class="f-couleur">${optionsSelect(Object.keys(COULEURS_FIL).map(x => [x, x]), f.couleur)}</select>
          <button class="f-suppr" type="button" title="Retirer ce fil">✕</button></div>`).join('') || '<p class="petit">Aucun fil (gaine vide).</p>'}
        <div class="fil-actions"><button id="f-ajout" type="button">+ Fil</button>
        <select id="f-prefil"><option value="">Préfilage…</option>${Object.keys(PREFILAGES).map(k => `<option>${esc(k)}</option>`).join('')}</select></div>
        <button id="f-defaut" type="button" class="petit">Utiliser ces fils pour les prochains gainages</button>
      </div>
      <label><input id="g-courbe" type="checkbox" style="display:inline;width:auto" ${o.courbe ? 'checked' : ''}> Tracé bombé (courbe)</label>
      ${o.courbe ? `<label>Courbure${o.pts.length > 2 && !o.arcs ? ' (clic droit sur la gaine pour l\'activer)' : ''}<input id="g-courbure" type="range" min="-0.7" max="0.7" step="0.05" value="${o.courbure ?? COURBURE}"></label>` : ''}
      <p><b>Longueur : ${nf(longueurGaine(o))} m</b></p>`;
  } else if (o.type === 'texte') {
    h = `<label>Texte<textarea id="t-texte" rows="3">${esc(o.texte)}</textarea></label>
      <label>Hauteur du texte (m)<input id="t-taille" type="number" step="0.05" min="0.05" value="${o.taille || 0.25}"></label>
      <label>Couleur<input id="t-couleur" type="color" value="${o.couleur || '#111111'}"></label>`;
  } else if (o.type === 'liaison') {
    h = `<p>Liaison (pointillés) — clic droit dessus pour inverser le sens</p>
      <label>Courbure<input id="l-courbe" type="range" min="-0.6" max="0.6" step="0.05" value="${o.courbure ?? 0.3}"></label>`;
  } else if (o.type === 'legende') {
    h = `<p class="petit">Le cadre de légende se met à jour tout seul : il liste uniquement les symboles, gaines et gainages de cet étage. Glissez-le dans une zone vide du plan.</p>
      <label>Titre<input id="lg-titre" value="${esc(o.titre ?? 'Légende')}"></label>
      <label>Taille (×)<input id="lg-taille" type="number" step="0.1" min="0.3" value="${o.taille || 1}"></label>`;
  } else if (o.type === 'cote') {
    h = `<p><b>Cote : ${nf(dist(o.a, o.b) * echelle())} m</b></p>`;
  }
  h += `<button id="o-dupliquer" title="Ctrl+D">Dupliquer</button><button id="o-supprimer" class="danger" title="Suppr">Supprimer</button>`;
  c.innerHTML = h;

  const lier = (sel, fn, ev = 'change') => { const el = $(sel); if (el) el.addEventListener(ev, (e) => { memoriser(); fn(e.target.value); rendu(); rafraichirComptage(); }); };
  lier('#s-sym', v => o.sym = v);
  const bm = $('#s-modifier'); if (bm) bm.onclick = () => editerSymbole(symboleParId[o.sym]?.id || o.sym);
  lier('#s-repere', v => o.repere = v);
  lier('#s-rot', v => o.rot = Number(v) || 0);
  lier('#s-taille', v => o.taille = Math.max(0.2, Number(v) || 1));
  lier('#g-pose', v => o.pose = v);
  lier('#g-famille', v => { o.famille = v; o.dimension = FAMILLES_GAINE[v][0]; rafraichirSelection(); });
  lier('#g-dim', v => o.dimension = v);
  lier('#g-sup', v => { o.supplement = Math.max(0, Number(v) || 0); rafraichirSelection(); });
  lier('#g-lib', v => o.libelle = v);
  if (o.type === 'gaine') {
    const majFils = (fn) => { memoriser(); fn(); rafraichirSelection(); rafraichirComptage(); sauverAuto(); };
    document.querySelectorAll('#infos-selection .fil').forEach(d => {
      const f = o.fils[Number(d.dataset.i)];
      d.querySelector('.f-n').onchange = (e) => majFils(() => f.n = Math.max(1, Number(e.target.value) || 1));
      d.querySelector('.f-section').onchange = (e) => majFils(() => f.section = e.target.value);
      d.querySelector('.f-couleur').onchange = (e) => majFils(() => f.couleur = e.target.value);
      d.querySelector('.f-suppr').onclick = () => majFils(() => o.fils.splice(Number(d.dataset.i), 1));
    });
    $('#f-ajout').onclick = () => majFils(() => { const der = o.fils?.at(-1); (o.fils ??= []).push({ section: der?.section || '1,5 mm²', couleur: 'Rouge', n: 1 }); });
    $('#f-prefil').onchange = (e) => { const p = PREFILAGES[e.target.value]; if (p) majFils(() => o.fils = p.map(f => ({ ...f }))); };
    $('#f-defaut').onclick = () => { projet.parametres.filsDefaut = (o.fils || []).map(f => ({ ...f })); sauverAuto(); rafraichirEtat(o.fils?.length ? 'Les prochains gainages auront ces fils.' : 'Les prochains gainages seront vides.'); };
  }
  lier('#t-texte', v => o.texte = v);
  lier('#t-taille', v => o.taille = Math.max(0.05, Number(v) || 0.25));
  lier('#t-couleur', v => o.couleur = v);
  lier('#l-courbe', v => o.courbure = Number(v));
  lier('#g-courbure', v => { o.courbure = Number(v); rafraichirSelection(); });
  const gc = $('#g-courbe'); if (gc) gc.onchange = () => { memoriser(); o.courbe = gc.checked; rendu(); rafraichirSelection(); rafraichirComptage(); };
  lier('#lg-titre', v => o.titre = v);
  lier('#lg-taille', v => o.taille = Math.max(0.3, Number(v) || 1));
  $('#o-supprimer').onclick = supprimerSelection;
  $('#o-dupliquer').onclick = dupliquerSelection;
}

function compter(e) {
  const sym = {}, gaines = {}, fils = {};
  for (const o of e.objets) {
    if (o.type === 'symbole') { const l = symboleParId[o.sym]?.libelle || o.sym; sym[l] = (sym[l] || 0) + 1; }
    if (o.type === 'gaine') {
      const k = `${o.famille} ${o.dimension} (${(TYPES_GAINE[o.pose] || TYPES_GAINE.haute).libelle.replace('Gaine ', '')})`;
      const L = longueurGaine(o, e);
      gaines[k] = (gaines[k] || 0) + L;
      for (const f of o.fils || []) { const kf = `${FAMILLE_FIL} ${f.section} ${f.couleur}`; fils[kf] = (fils[kf] || 0) + L * (f.n || 1); }
    }
  }
  return { sym, gaines, fils };
}

function tableauComptage(c, chute) {
  const s = Object.entries(c.sym).sort((a, b) => a[0].localeCompare(b[0], 'fr'));
  const g = Object.entries(c.gaines).sort((a, b) => a[0].localeCompare(b[0], 'fr'));
  let h = '';
  if (s.length) h += `<tr class="titre"><td colspan="2">Appareillage</td></tr>` + s.map(([l, n]) => `<tr><td>${esc(l)}</td><td class="n">${n}</td></tr>`).join('');
  if (g.length) h += `<tr class="titre"><td colspan="2">Gaines (chute ${chute} % incluse)</td></tr>` + g.map(([l, m]) => `<tr><td>${esc(l)}</td><td class="n">${nf(m * (1 + chute / 100), 1)} m</td></tr>`).join('');
  const fl = Object.entries(c.fils || {}).sort((a, b) => a[0].localeCompare(b[0], 'fr', { numeric: true }));
  if (fl.length) h += `<tr class="titre"><td colspan="2">Fils (chute ${chute} % incluse)</td></tr>` + fl.map(([l, m]) => `<tr><td><span class="pastille" style="background:${COULEURS_FIL[l.split(' ').slice(-1)[0]] || COULEURS_FIL[l.split(' ').pop()] || '#888'}"></span>${esc(l)}</td><td class="n">${nf(m * (1 + chute / 100), 1)} m</td></tr>`).join('');
  return h || '<tr><td class="petit">Rien de dessiné.</td></tr>';
}

function rafraichirComptage() {
  const e = etage();
  const c = $('#comptage');
  if (!e) { c.innerHTML = ''; return; }
  const chute = projet.parametres.chuteGaine;
  const tot = { sym: {}, gaines: {}, fils: {} };
  for (const x of projet.etages) { const r = compter(x); for (const cle of ['sym', 'gaines', 'fils']) for (const [k, v] of Object.entries(r[cle])) tot[cle][k] = (tot[cle][k] || 0) + v; }
  c.innerHTML = `<label>Chute sur les gaines (%)<input id="c-chute" type="number" min="0" step="5" value="${chute}"></label>
    <p class="petit"><b>${esc(e.nom)}</b></p><table class="comptage">${tableauComptage(compter(e), chute)}</table>
    ${projet.etages.length > 1 ? `<p class="petit"><b>Tout le projet</b></p><table class="comptage">${tableauComptage(tot, chute)}</table>` : ''}`;
  $('#c-chute').onchange = (ev) => { memoriser(); projet.parametres.chuteGaine = Math.max(0, Number(ev.target.value) || 0); rafraichirComptage(); };
}

function rafraichirEtat(msg) {
  const e = etage();
  const aides = {
    select: 'Cliquez un élément pour le sélectionner, glissez pour le déplacer. Flèches = déplacer le plan (ou l\'élément sélectionné), + / - ou molette = zoom.',
    gaine: 'Gainage : cliquez pour poser les points. Maj = angle droit. Double-clic ou Entrée pour finir, Échap pour annuler, Retour arrière = dernier point.',
    symbole: `Cliquez sur le plan pour poser « ${symboleParId[symboleActif]?.libelle || ''} » (R pour tourner après la pose). Échap pour arrêter.`,
    texte: 'Cliquez à l\'endroit du texte.',
    cote: 'Cliquez le début puis la fin de la cote.',
    liaison: 'Cliquez la commande puis chaque point lumineux à relier (les clics s\'enchaînent : spot → spot). Double-clic (sur un symbole ou dans le vide) ou Échap pour finir. Clic droit sur une liaison = inverser son sens.',
    legende: 'Cliquez dans une zone vide du plan pour placer le cadre de légende.',
    echelle: 'Cliquez les deux extrémités d\'une longueur connue (ex. un mur coté), puis saisissez sa vraie longueur.',
  };
  const fichier = store.nomFichier();
  $('#etat').textContent = msg || `${aides[outil] || ''}${e && !e.echelle ? '  ⚠ Échelle non réglée.' : ''}${fichier ? `   —   Fichier : ${fichier}` : ''}`;
}

function toutRafraichir() {
  if (!projet.etages.find(e => e.id === projet.etageActif)) projet.etageActif = projet.etages[0]?.id || null;
  rafraichirOnglets(); rafraichirProjet(); rafraichirEtage(); rafraichirSelection(); rafraichirComptage(); rafraichirEtat(); rendu();
}

// ---------------------------------------------------------------- palette
function initiale(s) { return s.libelle.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().charAt(0).toUpperCase(); }
function symbolesTries() { return [...SYMBOLES].sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr', { sensitivity: 'base', numeric: true })); }

function construirePalette(filtre = '') {
  const f = filtre.trim().toLowerCase();
  let h = '';
  // liste unique, par ordre alphabétique, avec une lettre en tête de chaque groupe
  const tous = symbolesTries().filter(s => !s.masque && (!f || s.libelle.toLowerCase().includes(f)));
  const groupes = {};
  for (const s of tous) (groupes[initiale(s)] ??= []).push(s);
  for (const [lettre, items] of Object.entries(groupes)) {
    h += `<h4>${lettre}</h4>` + items.map(s => `<div class="symbole-item ${s.id === symboleActif && outil === 'symbole' ? 'actif' : ''}" draggable="true" data-sym="${s.id}" title="${esc(s.libelle)} (double-clic pour modifier le dessin)">${svgIcone(s, 30)}<span>${esc(s.libelle)}</span><button class="modif-sym" data-modif="${s.id}" title="Modifier ce symbole">✎</button></div>`).join('');
  }
  const l = $('#liste-symboles'); const haut = l.scrollTop;
  l.innerHTML = h; l.scrollTop = haut;
}

function editerSymbole(id) {
  ouvrirEditeur(id, (modifie, nouvelId) => {
    if (!modifie) return;
    construirePalette($('#recherche-symbole').value);
    rendu(); rafraichirSelection(); rafraichirComptage(); sauverAuto();
    rafraichirEtat(nouvelId ? 'Symbole enregistré. Il est dans la liste de gauche.' : 'Symbole mis à jour.');
  });
}
$('#btn-nouveau-symbole').onclick = () => editerSymbole(null);
$('#btn-modifier-symbole').onclick = () => {
  const o = objet(selection);
  const id = o?.type === 'symbole' ? (symboleParId[o.sym]?.id || o.sym) : symboleActif;
  if (!id) { alert('Cliquez d\'abord sur un symbole dans la liste (ou sur le plan), puis sur « Modifier ».'); return; }
  editerSymbole(id);
};
$('#liste-symboles').addEventListener('dblclick', (ev) => {
  const it = ev.target.closest('.symbole-item'); if (it) editerSymbole(it.dataset.sym);
});
$('#liste-symboles').addEventListener('click', (ev) => {
  const m = ev.target.closest('.modif-sym'); if (m) { ev.stopPropagation(); editerSymbole(m.dataset.modif); return; }
  const it = ev.target.closest('.symbole-item'); if (!it) return;
  symboleActif = it.dataset.sym; choisirOutil('symbole');
});
$('#liste-symboles').addEventListener('dragstart', (ev) => {
  const it = ev.target.closest('.symbole-item'); if (!it) return;
  ev.dataTransfer.setData('text/plain', it.dataset.sym);
  ev.dataTransfer.effectAllowed = 'copy';
});
// Taper une lettre (souris sur la liste, ou après un clic dans la liste) : aller au symbole suivant qui commence par cette lettre
let survolPalette = false, focusPalette = false;
$('#palette').addEventListener('pointerenter', () => survolPalette = true);
$('#palette').addEventListener('pointerleave', () => survolPalette = false);
$('#palette').addEventListener('pointerdown', () => focusPalette = true);
svg.addEventListener('pointerdown', () => focusPalette = false, true);
window.addEventListener('keydown', (ev) => {
  if (!(survolPalette || focusPalette) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.target.closest && ev.target.closest('input, select, textarea') || document.body.classList.contains('edition-symbole')) return;
  if (!/^[a-z0-9]$/i.test(ev.key)) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  const l = ev.key.toUpperCase();
  const items = [...document.querySelectorAll('#liste-symboles .symbole-item')];
  const lettreDe = (it) => initiale(symboleParId[it.dataset.sym]);
  const iActuel = items.findIndex(it => it.dataset.sym === symboleActif);
  const suivant = items.find((it, i) => i > iActuel && lettreDe(it) === l) || items.find(it => lettreDe(it) === l);
  if (!suivant) return;
  symboleActif = suivant.dataset.sym; choisirOutil('symbole');
  document.querySelector(`#liste-symboles .symbole-item[data-sym="${symboleActif}"]`)?.scrollIntoView({ block: 'center' });
  rafraichirEtat(`Symbole choisi : ${symboleParId[symboleActif].libelle}. Cliquez sur le plan pour le poser.`);
}, true);
$('#recherche-symbole').addEventListener('input', (ev) => construirePalette(ev.target.value));
svg.addEventListener('dragover', (ev) => { if (etage()) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; } });
svg.addEventListener('drop', (ev) => {
  ev.preventDefault();
  const id = ev.dataTransfer.getData('text/plain');
  if (!symboleParId[id] || !etage()) return;
  poserSymbole(id, versPlan(ev));
});

function poserSymbole(id, p) {
  memoriser();
  const o = { id: uid(), type: 'symbole', sym: id, x: p[0], y: p[1], rot: 0 };
  etage().objets.push(o);
  assurerLegende(etage());
  selection = o.id;
  rendu(); rafraichirSelection(); rafraichirComptage();
}

// ---------------------------------------------------------------- outils
function choisirOutil(o) {
  if (enCours) enCours = null;
  outil = o;
  document.querySelectorAll('#outils button').forEach(b => b.classList.toggle('actif', b.dataset.outil === o));
  svg.className.baseVal = 'outil-' + o;
  construirePalette($('#recherche-symbole').value);
  rafraichirEtat(); rendu();
}
document.querySelectorAll('#outils button').forEach(b => b.onclick = () => choisirOutil(b.dataset.outil));

function remplirSelectsGaine() {
  const p = projet.parametres;
  $('#chk-courbe').checked = !!p.traceCourbe;
  $('#sel-type-gaine').innerHTML = optionsSelect(Object.entries(TYPES_GAINE).map(([k, t]) => [k, t.libelle.replace('Gaine ', '')]), p.typeGaine);
  $('#sel-famille').innerHTML = optionsSelect(Object.keys(FAMILLES_GAINE).map(f => [f, f]), p.familleGaine);
  $('#sel-dimension').innerHTML = optionsSelect((FAMILLES_GAINE[p.familleGaine] || []).map(d => [d, d]), p.dimensionGaine);
}
$('#chk-courbe').onchange = (e) => { projet.parametres.traceCourbe = e.target.checked; sauverAuto(); };
$('#sel-type-gaine').onchange = (e) => { projet.parametres.typeGaine = e.target.value; sauverAuto(); };
$('#sel-famille').onchange = (e) => { projet.parametres.familleGaine = e.target.value; projet.parametres.dimensionGaine = FAMILLES_GAINE[e.target.value][0]; remplirSelectsGaine(); sauverAuto(); };
$('#sel-dimension').onchange = (e) => { projet.parametres.dimensionGaine = e.target.value; sauverAuto(); };

function terminerTrace() {
  if (!enCours) return;
  const pts = enCours.pts.filter((p, i, a) => i === 0 || dist(p, a[i - 1]) > 0.5);
  if (enCours.type === 'gaine' && pts.length >= 2) {
    memoriser();
    const p = projet.parametres;
    const o = { id: uid(), type: 'gaine', pts, courbe: !!p.traceCourbe, pose: p.typeGaine, famille: p.familleGaine, dimension: p.dimensionGaine, supplement: p.supplementExtremite, libelle: '', fils: (p.filsDefaut || []).map(f => ({ ...f })) };
    etage().objets.push(o);
    selection = o.id;
  }
  enCours = null;
  rendu(); rafraichirSelection(); rafraichirComptage();
}

function supprimerSelection() {
  const e = etage(); if (!e || !selection) return;
  memoriser();
  if (objet(selection)?.type === 'legende') e.sansLegendeAuto = true;
  e.objets = e.objets.filter(o => o.id !== selection && !(o.type === 'liaison' && (o.a === selection || o.b === selection)));
  selection = null; rendu(); rafraichirSelection(); rafraichirComptage();
}

function dupliquerSelection() {
  const o = objet(selection); if (!o || o.type === 'liaison' || o.type === 'legende') return;
  memoriser();
  const c = JSON.parse(JSON.stringify(o)); c.id = uid();
  deplacer(c, 20 / vue.k, 20 / vue.k);
  etage().objets.push(c); selection = c.id;
  rendu(); rafraichirSelection(); rafraichirComptage();
}

function deplacer(o, dx, dy) {
  if (o.type === 'symbole' || o.type === 'texte' || o.type === 'legende') { o.x += dx; o.y += dy; }
  else if (o.type === 'gaine') o.pts = o.pts.map(p => [p[0] + dx, p[1] + dy]);
  else if (o.type === 'cote') { o.a = [o.a[0] + dx, o.a[1] + dy]; o.b = [o.b[0] + dx, o.b[1] + dy]; }
}

// ---------------------------------------------------------------- souris
svg.addEventListener('pointerdown', (ev) => {
  if (!etage()) return;
  const p = versPlan(ev);
  // clic droit sur un gainage ou une gaine : inverser le sens du bombé
  if (ev.button === 2) {
    const o = document.elementsFromPoint(ev.clientX, ev.clientY).map(el => objet(el.closest?.('[data-id]')?.dataset.id)).find(x => x && (x.type === 'liaison' || x.type === 'gaine'));
    if (o) {
      memoriser();
      if (o.type === 'gaine' && o.pts.length > 2 && !(o.courbe && o.arcs)) {
        // gaine à plusieurs points : on passe en arcs (chaque tronçon bombé du même côté), puis on inverse aux clics suivants
        o.courbe = true; o.arcs = true; o.courbure = -(o.courbure ?? COURBURE);
      } else {
        if (o.type === 'gaine') o.courbe = true;
        o.courbure = -(o.courbure ?? COURBURE);
      }
      selection = o.id; rendu(); rafraichirSelection(); sauverAuto();
      rafraichirEtat('Sens du bombé inversé.');
      return;
    }
  }
  if (ev.button === 1 || ev.button === 2 || espace || (ev.button === 0 && outil === 'select' && !ev.target.closest('[data-id]'))) {
    if (ev.button === 0 && outil === 'select' && selection) { selection = null; rafraichirSelection(); rendu(); }
    glisse = { type: 'pan', x0: ev.clientX, y0: ev.clientY, vx: vue.x, vy: vue.y };
    svg.classList.add('panoramique'); svg.setPointerCapture(ev.pointerId); return;
  }
  if (ev.button !== 0) return;

  // Double-clic pendant un tracé de gaine ou de liaison : on termine là.
  // (détecté ici, car le dessin est redessiné entre les deux clics et le navigateur ne voit pas toujours le double-clic)
  const maintenant = performance.now();
  const double = dernierClic && maintenant - dernierClic.t < 450 && Math.hypot(ev.clientX - dernierClic.x, ev.clientY - dernierClic.y) < 8;
  dernierClic = double ? null : { t: maintenant, x: ev.clientX, y: ev.clientY };
  if (double && enCours && (outil === 'gaine' || outil === 'liaison')) { finirParDoubleClic(ev); return; }

  if (outil === 'select') {
    const cible = ev.target.closest('[data-id]');
    const id = cible.dataset.id;
    selection = id;
    const o = objet(id);
    if (cible.dataset.poignee !== undefined) {
      glisse = { type: 'poignee', o, i: Number(cible.dataset.poignee), avant: JSON.stringify(projet), bouge: false };
    } else {
      glisse = { type: 'deplacer', o, depart: p, dernier: p, avant: JSON.stringify(projet), bouge: false };
    }
    svg.setPointerCapture(ev.pointerId);
    rafraichirSelection(); rendu();
    return;
  }
  if (outil === 'symbole' && symboleActif) { poserSymbole(symboleActif, p); return; }
  if (outil === 'liaison') {
    const sym = symboleSous(ev, p);
    if (!sym) return; // clic dans le vide : rien (double-clic = finir la liaison à cet endroit)
    if (enCours?.type === 'liaison' && enCours.depart !== sym.id) {
      memoriser();
      const o = { id: uid(), type: 'liaison', a: enCours.depart, b: sym.id, courbure: COURBURE };
      etage().objets.unshift(o);
    }
    enCours = { type: 'liaison', depart: sym.id, pts: [[sym.x, sym.y]] };
    rendu(); return;
  }
  if (outil === 'legende') {
    memoriser();
    let o = etage().objets.find(x => x.type === 'legende');
    if (o) { o.x = p[0]; o.y = p[1]; } else { o = { id: uid(), type: 'legende', x: p[0], y: p[1], titre: 'Légende' }; etage().objets.push(o); }
    etage().sansLegendeAuto = false;
    selection = o.id; choisirOutil('select'); rafraichirSelection(); return;
  }
  if (outil === 'texte') {
    const t = prompt('Texte à placer :'); if (!t) return;
    memoriser();
    const o = { id: uid(), type: 'texte', x: p[0], y: p[1], texte: t, taille: 0.25 };
    etage().objets.push(o); selection = o.id; rendu(); rafraichirSelection(); return;
  }
  if (outil === 'gaine' || outil === 'cote' || outil === 'echelle') {
    let q = outil === 'gaine' ? accrocher(p) : p;
    if (enCours && ev.shiftKey && enCours.pts.length) q = orthogonal(enCours.pts[enCours.pts.length - 1], q);
    if (!enCours) enCours = { type: outil, pts: [] };
    enCours.pts.push(q);
    if ((outil === 'cote' || outil === 'echelle') && enCours.pts.length === 2) finirDeuxPoints();
    rendu();
  }
});

function symboleSous(ev, p) {
  const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-id]');
  const o = el && objet(el.dataset.id);
  if (o?.type === 'symbole') return o;
  // sinon, le symbole le plus proche (tolérance : taille du symbole)
  let best = null, bd = tailleSymbolePx() * 0.8;
  for (const x of etage().objets) if (x.type === 'symbole') { const d = dist(p, [x.x, x.y]); if (d < bd) { bd = d; best = x; } }
  return best;
}

function finirDeuxPoints() {
  const [a, b] = enCours.pts; const type = enCours.type; enCours = null;
  if (dist(a, b) < 2) return;
  if (type === 'cote') {
    memoriser();
    const o = { id: uid(), type: 'cote', a, b }; etage().objets.push(o); selection = o.id;
    rafraichirSelection();
  } else {
    const actuel = etage().echelle ? nf(dist(a, b) * etage().echelle) : '';
    const v = prompt('Longueur réelle de ce segment, en mètres :', actuel);
    const L = parseFloat(String(v || '').replace(',', '.'));
    if (L > 0) { memoriser(); etage().echelle = L / dist(a, b); rafraichirEtage(); rafraichirComptage(); choisirOutil('select'); rafraichirEtat('Échelle réglée.'); }
  }
  rendu();
}

svg.addEventListener('pointermove', (ev) => {
  if (!etage()) return;
  const p = versPlan(ev);
  souris = p;
  if (glisse?.type === 'pan') {
    vue.x = glisse.vx + ev.clientX - glisse.x0; vue.y = glisse.vy + ev.clientY - glisse.y0; rendu(); return;
  }
  if (glisse?.type === 'deplacer') {
    deplacer(glisse.o, p[0] - glisse.dernier[0], p[1] - glisse.dernier[1]);
    glisse.dernier = p; glisse.bouge = true; rendu(); return;
  }
  if (glisse?.type === 'poignee') {
    let q = glisse.o.type === 'gaine' ? accrocher(p, glisse.o.id) : p;
    if (glisse.o.type === 'gaine') glisse.o.pts[glisse.i] = q; else glisse.o[glisse.i ? 'b' : 'a'] = q;
    glisse.bouge = true; rendu(); return;
  }
  if (enCours) {
    let q = enCours.type === 'gaine' ? accrocher(p) : p;
    if (ev.shiftKey && enCours.pts.length) q = orthogonal(enCours.pts[enCours.pts.length - 1], q);
    enCours.apercu = q;
    if (enCours.pts.length && enCours.type !== 'liaison') {
      const L = (longueurPx([...enCours.pts, q])) * echelle();
      rafraichirEtat(`Longueur : ${nf(L)} m`);
    }
  }
  if (enCours || outil === 'symbole') rendu();
});

svg.addEventListener('pointerup', (ev) => {
  if (!glisse) return;
  if ((glisse.type === 'deplacer' || glisse.type === 'poignee') && glisse.bouge) {
    historique.passe.push(glisse.avant); historique.futur = []; sauverAuto();
    rafraichirSelection(); rafraichirComptage();
  }
  glisse = null; svg.classList.remove('panoramique');
  try { svg.releasePointerCapture(ev.pointerId); } catch { }
  rendu();
});

let dernierClic = null;
function finirParDoubleClic(ev) {
  if (outil === 'gaine') { terminerTrace(); rafraichirEtat('Gainage terminé.'); return; }
  // liaison : double-clic dans le vide = la liaison s'arrête à cet endroit
  if (ev && enCours?.depart && etage()) {
    const p = versPlan(ev);
    if (!symboleSous(ev, p)) {
      memoriser();
      etage().objets.unshift({ id: uid(), type: 'liaison', a: enCours.depart, pb: p, courbure: COURBURE });
    }
  }
  enCours = null; rendu(); rafraichirEtat('Liaison terminée.');
}
svg.addEventListener('dblclick', (ev) => {
  if ((outil === 'gaine' || outil === 'liaison') && enCours) { finirParDoubleClic(); return; }
  if (outil === 'select') {
    const sous = document.elementFromPoint(ev.clientX, ev.clientY);
    const o = objet(sous?.closest('[data-id]')?.dataset.id);
    if (o?.type === 'texte') { const t = prompt('Texte :', o.texte); if (t != null) { memoriser(); o.texte = t; rendu(); rafraichirSelection(); } }
    // double-clic sur une gaine : ajoute un point
    if (o?.type === 'gaine') {
      const p = versPlan(ev); let best = 1, bd = Infinity;
      for (let i = 1; i < o.pts.length; i++) { const d = distSegment(p, o.pts[i - 1], o.pts[i]); if (d < bd) { bd = d; best = i; } }
      memoriser(); o.pts.splice(best, 0, p); rendu();
    }
  }
});
function distSegment(p, a, b) {
  const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2; if (!l2) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2));
  return dist(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
}

svg.addEventListener('contextmenu', (ev) => ev.preventDefault());
svg.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  const r = svg.getBoundingClientRect();
  const sx = ev.clientX - r.left, sy = ev.clientY - r.top;
  const f = Math.exp(-ev.deltaY * 0.0015);
  const k = Math.min(40, Math.max(0.02, vue.k * f));
  vue.x = sx - (sx - vue.x) * (k / vue.k); vue.y = sy - (sy - vue.y) * (k / vue.k); vue.k = k;
  rendu();
}, { passive: false });

function ajusterVue() {
  const e = etage(); if (!e) return;
  const r = svg.getBoundingClientRect();
  const k = Math.min(r.width / e.largeur, r.height / e.hauteur) * 0.95;
  vue = { k, x: (r.width - e.largeur * k) / 2, y: (r.height - e.hauteur * k) / 2 };
  rendu();
}
$('#btn-zoom-ajuster').onclick = ajusterVue;
window.addEventListener('resize', rendu);

// ---------------------------------------------------------------- clavier
window.addEventListener('keydown', (ev) => {
  if (document.body.classList.contains('edition-symbole')) return;
  const dansChamp = ev.target.closest('input, textarea, select');
  const ctrl = ev.ctrlKey || ev.metaKey;
  if (ctrl && ev.key.toLowerCase() === 's') { ev.preventDefault(); enregistrer(ev.shiftKey); return; }
  if (ctrl && ev.key.toLowerCase() === 'p') { ev.preventDefault(); imprimer(); return; }
  if (ctrl && ev.key.toLowerCase() === 'o') { ev.preventDefault(); ouvrir(); return; }
  if (dansChamp) return;
  if (ctrl && ev.key.toLowerCase() === 'z') { ev.preventDefault(); annuler(); return; }
  if (ctrl && ev.key.toLowerCase() === 'y') { ev.preventDefault(); retablir(); return; }
  if (ctrl && ev.key.toLowerCase() === 'd') { ev.preventDefault(); dupliquerSelection(); return; }
  if (ev.key === ' ') { espace = true; ev.preventDefault(); return; }
  if (ev.key === 'Escape') {
    if (enCours) { enCours = null; rendu(); rafraichirEtat(); }
    else if (outil === 'select' && selection) { selection = null; rafraichirSelection(); rendu(); }
    else choisirOutil('select');
    return;
  }
  if (ev.key === 'Enter' && enCours?.type === 'gaine') { terminerTrace(); return; }
  if (ev.key === 'Backspace' && enCours) { enCours.pts.pop(); if (!enCours.pts.length) enCours = null; rendu(); return; }
  if (ev.key === 'Delete' || ev.key === 'Backspace') { supprimerSelection(); return; }
  const o = objet(selection);
  // flèches sans sélection : déplacer la vue du plan ; + / - : zoomer
  if (!o && ev.key.startsWith('Arrow') && etage()) {
    ev.preventDefault();
    const pas = ev.shiftKey ? 300 : 80;
    if (ev.key === 'ArrowLeft') vue.x += pas; if (ev.key === 'ArrowRight') vue.x -= pas;
    if (ev.key === 'ArrowUp') vue.y += pas; if (ev.key === 'ArrowDown') vue.y -= pas;
    rendu(); return;
  }
  if ((ev.key === '+' || ev.key === '-' || ev.key === '=') && etage()) {
    const r = svg.getBoundingClientRect(), sx = r.width / 2, sy = r.height / 2;
    const k = Math.min(40, Math.max(0.02, vue.k * (ev.key === '-' ? 1 / 1.25 : 1.25)));
    vue.x = sx - (sx - vue.x) * (k / vue.k); vue.y = sy - (sy - vue.y) * (k / vue.k); vue.k = k;
    rendu(); return;
  }
  if (o && ev.key.startsWith('Arrow')) {
    ev.preventDefault(); memoriser();
    const pas = (ev.shiftKey ? 20 : 2) / vue.k;
    deplacer(o, ev.key === 'ArrowLeft' ? -pas : ev.key === 'ArrowRight' ? pas : 0, ev.key === 'ArrowUp' ? -pas : ev.key === 'ArrowDown' ? pas : 0);
    rendu(); return;
  }
  const k = ev.key.toLowerCase();
  if (k === 'r' && o?.type === 'symbole') { memoriser(); o.rot = ((o.rot || 0) + (ev.shiftKey ? -45 : 45) + 360) % 360; rendu(); rafraichirSelection(); return; }
  const raccourcis = { v: 'select', g: 'gaine', l: 'liaison', t: 'texte', m: 'cote', e: 'echelle' };
  if (raccourcis[k]) choisirOutil(raccourcis[k]);
});
window.addEventListener('keyup', (ev) => { if (ev.key === ' ') espace = false; });

// ---------------------------------------------------------------- étages & plans de fond
async function lireImage(fichier) {
  if (fichier.type === 'application/pdf' || fichier.name.toLowerCase().endsWith('.pdf')) {
    rafraichirEtat('Lecture du PDF…');
    const pdfjs = await import('../vendor/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
    const doc = await pdfjs.getDocument({ data: await fichier.arrayBuffer() }).promise;
    let num = 1;
    if (doc.numPages > 1) {
      num = parseInt(prompt(`Ce PDF a ${doc.numPages} pages. Quelle page utiliser ?`, '1'), 10) || 1;
      num = Math.min(Math.max(1, num), doc.numPages);
    }
    const page = await doc.getPage(num);
    const v1 = page.getViewport({ scale: 1 });
    const scale = Math.min(4, 3500 / Math.max(v1.width, v1.height));
    const vp = page.getViewport({ scale });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return { src: c.toDataURL('image/jpeg', 0.88), w: c.width, h: c.height };
  }
  const src = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(fichier); });
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
  // les très grandes photos sont réduites pour rester fluides
  const max = 4000, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  if (k < 1 || fichier.type === 'image/bmp' || fichier.type === 'image/tiff') {
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
    return { src: c.toDataURL('image/jpeg', 0.88), w: c.width, h: c.height };
  }
  return { src, w: img.naturalWidth, h: img.naturalHeight };
}

function choisirPlan(etageExistant = null) {
  const input = $('#fichier-plan');
  input.onchange = () => {
    const f = input.files[0]; input.value = '';
    if (f) importerPlanFichier(f, etageExistant);
  };
  input.click();
}

const estPlan = (f) => /\.(pdf|png|jpe?g|gif|bmp|webp|tiff?)$/i.test(f.name) || f.type === 'application/pdf' || f.type.startsWith('image/');

async function importerPlanFichier(f, etageExistant = null) {
    try {
      const im = await lireImage(f);
      memoriser();
      const idImg = uid(); images[idImg] = im.src;
      if (etageExistant) {
        // on garde les objets ; on adapte l'échelle si les dimensions changent
        const k = etageExistant.largeur / im.w;
        etageExistant.objets.forEach(o => mettreAEchelle(o, 1 / k));
        if (etageExistant.echelle) etageExistant.echelle *= k;
        etageExistant.fond = idImg; etageExistant.largeur = im.w; etageExistant.hauteur = im.h;
      } else {
        const nom = prompt('Nom de l\'étage :', projet.etages.length ? `Étage ${projet.etages.length}` : 'RDC') || 'Étage';
        const e = { id: uid(), nom, fond: idImg, largeur: im.w, hauteur: im.h, echelle: null, opaciteFond: 0.8, objets: [] };
        projet.etages.push(e); projet.etageActif = e.id;
      }
      nettoyerImages();
      selection = null; toutRafraichir(); ajusterVue();
      if (!etage().echelle) { choisirOutil('echelle'); rafraichirEtat('Plan ajouté. Réglez maintenant l\'échelle : cliquez les deux bouts d\'une longueur connue.'); }
    } catch (e) {
      console.error(e); alert('Impossible de lire ce fichier : ' + e.message);
      rafraichirEtat();
    }
}
function mettreAEchelle(o, k) {
  if (o.type === 'symbole' || o.type === 'texte' || o.type === 'legende') { o.x *= k; o.y *= k; }
  if (o.type === 'gaine') o.pts = o.pts.map(p => [p[0] * k, p[1] * k]);
  if (o.type === 'cote') { o.a = o.a.map(v => v * k); o.b = o.b.map(v => v * k); }
  if (o.type === 'liaison' && o.pb) o.pb = o.pb.map(v => v * k);
}
function nettoyerImages() {
  const utilisees = new Set(projet.etages.map(e => e.fond).filter(Boolean));
  // on garde aussi les images de l'historique récent (pour pouvoir annuler)
  for (const s of historique.passe.slice(-20)) for (const m of s.matchAll(/"fond":"(\w+)"/g)) utilisees.add(m[1]);
  for (const id of Object.keys(images)) if (!utilisees.has(id)) delete images[id];
}

function feuilleBlanche() {
  memoriser();
  const nom = prompt('Nom de l\'étage :', projet.etages.length ? `Étage ${projet.etages.length}` : 'RDC') || 'Étage';
  // 20 m × 14 m à 1 cm par pixel
  const e = { id: uid(), nom, fond: null, largeur: 2000, hauteur: 1400, echelle: 0.01, objets: [] };
  projet.etages.push(e); projet.etageActif = e.id;
  toutRafraichir(); ajusterVue();
}

$('#onglets-etages').addEventListener('click', (ev) => {
  if (ev.target.id === 'onglet-ajout') {
    const blanc = projet.etages.length && confirm('Ajouter un étage à partir d\'un plan (OK) ou d\'une feuille blanche (Annuler) ?') === false;
    return blanc ? feuilleBlanche() : choisirPlan();
  }
  const id = ev.target.dataset.etage; if (!id) return;
  projet.etageActif = id; selection = null; enCours = null; toutRafraichir(); ajusterVue(); sauverAuto();
});
$('#onglets-etages').addEventListener('dblclick', (ev) => {
  const e = projet.etages.find(x => x.id === ev.target.dataset.etage); if (!e) return;
  const n = prompt('Nom de l\'étage :', e.nom); if (n) { memoriser(); e.nom = n; toutRafraichir(); }
});
$('#btn-ajouter-plan-vide').onclick = () => choisirPlan();
$('#btn-feuille-blanche').onclick = feuilleBlanche;

// ---------------------------------------------------------------- projet
['nom', 'client', 'adresse'].forEach(ch => {
  $('#p-' + ch).addEventListener('change', (ev) => { memoriser(); projet[ch] = ev.target.value; rafraichirProjet(); });
});

function dateCourte(sep = '') {
  const d = new Date(), z = (n) => String(n).padStart(2, '0');
  return [z(d.getDate()), z(d.getMonth() + 1), z(d.getFullYear() % 100)].join(sep);
}
function nomProposeFichier() { return `${projet.client || projet.nom || 'projet'} ${dateCourte()}`.replace(/[\\/:*?"<>|]/g, '-') + '.implantation'; }

async function enregistrer(sousUnAutreNom = false) {
  try {
    const n = await store.enregistrerFichier({ ...projet, images, symbolesPerso: symbolesPerso() }, nomProposeFichier(), sousUnAutreNom);
    rafraichirEtat(`Enregistré : ${n}`);
  } catch (e) { if (e.name !== 'AbortError') alert('Enregistrement impossible : ' + e.message); }
}
async function ouvrir() {
  try {
    const f = await store.choisirFichier($('#fichier-projet'));
    if (estPlan(f)) { await importerPlanFichier(f); return; } // un PDF ou une image : on l'ajoute comme plan
    let d;
    try { d = JSON.parse(await f.text()); } catch { throw new Error('ce fichier n\'est ni un projet d\'implantation, ni un PDF, ni une image'); }
    store.retenirFichier();
    if (d.format !== 'implantation') throw new Error('ce fichier n\'est pas un projet d\'implantation');
    images = d.images || {}; delete d.images;
    if (fusionnerPerso(d.symbolesPerso)) construirePalette(); delete d.symbolesPerso;
    projet = { ...nouveauProjet(), ...d, parametres: { ...PARAMETRES_DEFAUT, ...(d.parametres || {}) } };
    historique.passe = []; historique.futur = []; selection = null;
    remplirSelectsGaine(); toutRafraichir(); ajusterVue(); sauverAuto();
  } catch (e) { if (e.name !== 'AbortError' && e.message !== 'annulé') alert('Ouverture impossible : ' + e.message); }
}
function nouveau() {
  if (projet.etages.length && !confirm('Commencer un nouveau projet ? Pensez à enregistrer le projet en cours avant.')) return;
  projet = nouveauProjet(); images = {}; historique.passe = []; historique.futur = []; selection = null;
  store.oublierFichier(); remplirSelectsGaine(); toutRafraichir(); sauverAuto();
}
$('#btn-nouveau').onclick = nouveau;
$('#btn-ouvrir').onclick = ouvrir;
$('#btn-enregistrer').onclick = () => enregistrer(false);
$('#btn-annuler').onclick = annuler;
$('#btn-retablir').onclick = retablir;

// ---------------------------------------------------------------- impression
// Zone utile d'une image de plan : on retire les grandes marges blanches (calcul sur une version réduite)
const cadrages = {};
async function cadrageImage(idImg) {
  if (cadrages[idImg]) return cadrages[idImg];
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = images[idImg]; });
  const W = img.naturalWidth, Hh = img.naturalHeight, k = Math.min(1, 1000 / Math.max(W, Hh));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(Hh * k));
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4;
    if (d[i] < 225 || d[i + 1] < 225 || d[i + 2] < 225) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const r = x1 < 0 ? null : [x0 / k, y0 / k, (x1 + 1) / k, (y1 + 1) / k];
  return (cadrages[idImg] = r);
}
function boiteObjets(e) {
  const m = e.echelle || 0.01, t0 = projet.parametres.tailleSymbole / m;
  let b = null;
  const ajoute = (x0, y0, x1, y1) => { b = b ? [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)] : [x0, y0, x1, y1]; };
  for (const o of e.objets) {
    if (o.type === 'symbole') { const t = t0 * (o.taille || 1) * 0.6; ajoute(o.x - t, o.y - t, o.x + t, o.y + t); }
    else if (o.pts) o.pts.forEach(p => ajoute(p[0], p[1], p[0], p[1]));
    else if (o.type === 'legende') { const t = t0 * (o.taille || 1); const n = lignesLegende(e).length; const fs = t * 0.62; ajoute(o.x, o.y, o.x + t * 2.3 + fs * 0.55 * Math.max(8, ...lignesLegende(e).map(l => l.libelle.length)), o.y + t * 2.25 + n * t * 1.25); }
    else if (o.type === 'texte') ajoute(o.x, o.y - t0, o.x + t0 * 4, o.y);
    else if (o.a && o.b && Array.isArray(o.a)) { ajoute(...o.a, ...o.a); ajoute(...o.b, ...o.b); }
  }
  return b;
}
async function cadragePage(e) {
  let b = e.fond && images[e.fond] ? await cadrageImage(e.fond).catch(() => null) : null;
  const bo = boiteObjets(e);
  if (bo) b = b ? [Math.min(b[0], bo[0]), Math.min(b[1], bo[1]), Math.max(b[2], bo[2]), Math.max(b[3], bo[3])] : bo;
  if (!b) return [0, 0, e.largeur, e.hauteur];
  const marge = Math.max(b[2] - b[0], b[3] - b[1]) * 0.02;
  return [b[0] - marge, b[1] - marge, b[2] - b[0] + 2 * marge, b[3] - b[1] + 2 * marge];
}

async function imprimer() {
  if (!projet.etages.length) { alert('Rien à imprimer.'); return; }
  rafraichirEtat('Préparation de l\'impression…');
  const cadres = {};
  for (const e of projet.etages) cadres[e.id] = await cadragePage(e);
  const date = dateCourte(' ');
  const selAvant = selection; selection = null;
  let h = '';
  for (const e of projet.etages) {
    const fond = e.fond && images[e.fond] ? `<image href="${images[e.fond]}" x="0" y="0" width="${e.largeur}" height="${e.hauteur}" opacity="${e.opaciteFond ?? 0.8}"/>` : '';
    const [vx, vy, vw, vh] = cadres[e.id];
    // feuille en portrait si le plan est plus haut que large
    h += `<div class="page ${vh > vw * 1.1 ? 'portrait' : ''}"><svg viewBox="${vx} ${vy} ${vw} ${vh}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">${defsSvg()}${fond}${dessinerObjets(e, true)}</svg>
      <div class="cartouche"><div><b>${esc(projet.parametres.entreprise)}</b></div>
      <div>Chantier : <b>${esc(projet.client || projet.nom)}</b>${projet.adresse ? '<br>' + esc(projet.adresse) : ''}</div>
      <div><b>${esc(e.nom)}</b></div><div>Date : ${date}</div></div>
      ${legende(e)}</div>`;
  }
  // page de comptage
  const chute = projet.parametres.chuteGaine;
  h += `<div class="page"><h2>Comptage — ${esc(projet.nom)}</h2>` + projet.etages.map(e => `<h3>${esc(e.nom)}</h3><table>${tableauComptage(compter(e), chute).replace(/class="comptage"/g, '')}</table>`).join('') + '</div>';
  selection = selAvant;
  $('#zone-impression').innerHTML = h;
  rafraichirEtat();
  window.print();
}
function legende(e) {
  const poses = [...new Set(e.objets.filter(o => o.type === 'gaine').map(o => o.pose))];
  if (e.objets.some(o => o.type === 'legende')) return '';
  const syms = symbolesUtilises(e).map(s => s.id);
  if (!poses.length && !syms.length) return '';
  return `<div class="petit" style="display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:3px;align-items:center">` +
    syms.map(id => `<span style="display:inline-flex;align-items:center;gap:3px">${svgIcone(symboleParId[id], 16)} ${esc(symboleParId[id].libelle)}</span>`).join('') + poses.map(p => {
    const t = TYPES_GAINE[p];
    return `<span><svg width="34" height="8"><line x1="0" y1="4" x2="34" y2="4" stroke="${t.couleur}" stroke-width="3" ${t.dash ? `stroke-dasharray="${t.dash}"` : ''}/></svg> ${t.libelle}</span>`;
  }).join('') + '</div>';
}
$('#btn-imprimer').onclick = imprimer;

// ---------------------------------------------------------------- démarrage
(async function demarrer() {
  try {
    const d = await store.lire('courant');
    if (d?.projet) { projet = { ...nouveauProjet(), ...d.projet, parametres: { ...PARAMETRES_DEFAUT, ...(d.projet.parametres || {}) } }; images = d.images || {}; }
  } catch (e) { console.warn(e); }
  if (!projet) projet = nouveauProjet();
  await chargerPerso();
  remplirSelectsGaine();
  construirePalette();
  choisirOutil('select');
  toutRafraichir();
  requestAnimationFrame(ajusterVue);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // Mise à jour automatique : on vérifie souvent s'il y a une nouvelle version,
    // et dès qu'elle est installée on enregistre le plan puis on recharge la page.
    const avaitControleur = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      const verifier = () => reg.update().catch(() => { });
      setInterval(verifier, 5 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) verifier(); });
      window.addEventListener('focus', verifier);
    }).catch(() => { });
    let recharge = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!avaitControleur || recharge) return;
      recharge = true;
      const essayer = () => {
        if (enCours) return setTimeout(essayer, 2000); // attendre la fin du tracé en cours
        store.ecrire('courant', { projet, images }).finally(() => location.reload());
      };
      essayer();
    });
  }
})();

window.addEventListener('beforeunload', () => { store.ecrire('courant', { projet, images }); });
