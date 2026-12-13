// Sauvegarde automatique dans le navigateur (IndexedDB) + fichiers .implantation

const DB = 'implantation-elec';
const STORE = 'donnees';

function ouvrirBase() {
  return new Promise((ok, ko) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => ok(req.result);
    req.onerror = () => ko(req.error);
  });
}

export async function lire(cle) {
  const db = await ouvrirBase();
  return new Promise((ok, ko) => {
    const req = db.transaction(STORE).objectStore(STORE).get(cle);
    req.onsuccess = () => ok(req.result);
    req.onerror = () => ko(req.error);
  });
}

export async function ecrire(cle, valeur) {
  const db = await ouvrirBase();
  return new Promise((ok, ko) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(valeur, cle);
    tx.oncomplete = () => ok();
    tx.onerror = () => ko(tx.error);
  });
}

const TYPE_FICHIER = {
  description: 'Projet d\'implantation',
  accept: { 'application/json': ['.implantation'] },
};

let poignee = null; // fichier ouvert (File System Access API, Chrome/Edge)

export function oublierFichier() { poignee = null; }
export function nomFichier() { return poignee ? poignee.name : null; }

export async function enregistrerFichier(contenu, nomPropose, sousUnAutreNom = false) {
  const texte = JSON.stringify(contenu);
  if (window.showSaveFilePicker) {
    if (!poignee || sousUnAutreNom) {
      poignee = await window.showSaveFilePicker({ suggestedName: nomPropose, types: [TYPE_FICHIER] });
    }
    const w = await poignee.createWritable();
    await w.write(texte);
    await w.close();
    return poignee.name;
  }
  // Navigateurs sans accès fichiers : téléchargement
  const url = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nomPropose });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return nomPropose;
}

// Choisir un fichier à ouvrir : projet .implantation, ou plan PDF / image
let poigneeChoisie = null;
export async function choisirFichier(inputSecours) {
  poigneeChoisie = null;
  if (window.showOpenFilePicker) {
    const [h] = await window.showOpenFilePicker({
      types: [{ description: 'Projet ou plan (PDF, image)', accept: { 'application/json': ['.implantation'], 'application/pdf': ['.pdf'], 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp'] } }],
      multiple: false,
    });
    poigneeChoisie = h;
    return h.getFile();
  }
  return new Promise((ok, ko) => {
    inputSecours.onchange = () => {
      const f = inputSecours.files[0];
      inputSecours.value = '';
      f ? ok(f) : ko(new Error('annulé'));
    };
    inputSecours.click();
  });
}
// Le fichier choisi était un projet : « Enregistrer » écrira dedans
export function retenirFichier() { if (poigneeChoisie) poignee = poigneeChoisie; }

export async function ouvrirFichier(inputSecours) {
  if (window.showOpenFilePicker) {
    const [h] = await window.showOpenFilePicker({ types: [TYPE_FICHIER], multiple: false });
    const f = await h.getFile();
    poignee = h;
    return JSON.parse(await f.text());
  }
  return new Promise((ok, ko) => {
    inputSecours.onchange = async () => {
      const f = inputSecours.files[0];
      inputSecours.value = '';
      if (!f) return ko(new Error('annulé'));
      try { ok(JSON.parse(await f.text())); } catch (e) { ko(e); }
    };
    inputSecours.click();
  });
}
