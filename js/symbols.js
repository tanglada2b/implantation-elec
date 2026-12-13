// Bibliothèque de symboles d'implantation (dessins simples, boîte de -50 à 50)
// Le trait est en currentColor pour pouvoir changer la couleur.

const S = 'fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" stroke="none"';

// Symbole « étiquette » : cercle ou carré avec quelques lettres
function rond(txt, size = 34) {
  return `<circle cx="0" cy="0" r="40" ${S}/>` +
    `<text x="0" y="${size * 0.36}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="${size}" ${F}>${txt}</text>`;
}
function carre(txt, size = 34) {
  return `<rect x="-42" y="-42" width="84" height="84" ${S}/>` +
    `<text x="0" y="${size * 0.36}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="${size}" ${F}>${txt}</text>`;
}

// Prise : demi-cercle tourné vers le bas + barre de terre + tige
const prise = (extra = '') =>
  `<path d="M -36 -8 A 36 36 0 0 0 36 -8" ${S}/>` +
  `<line x1="-36" y1="-8" x2="36" y2="-8" ${S}/>` +
  `<line x1="0" y1="-8" x2="0" y2="-40" ${S}/>` +
  `<line x1="0" y1="28" x2="0" y2="44" ${S}/>` + extra;

// Interrupteur : petit cercle + bras
const inter = (bras) =>
  `<circle cx="0" cy="0" r="14" ${S}/>` + bras;
const bras1 = `<line x1="10" y1="-10" x2="36" y2="-36" ${S}/><line x1="36" y1="-36" x2="46" y2="-26" ${S}/>`;
const bras2 = `<line x1="-10" y1="10" x2="-36" y2="36" ${S}/><line x1="-36" y1="36" x2="-46" y2="26" ${S}/>`;

export const CATEGORIES = [
  'Éclairage', 'Commandes', 'Prises', 'Électroménager', 'Chauffage / VMC', 'Courants faibles', 'Tableau et divers',
];

// Couleurs par défaut, comme sur les plans Sage de maurice
const ROUGE = '#d62828', BLEU = '#1f3fd1', NOIR = '#111111', VERT = '#16903a', ORANGE = '#e06a00';

// Les noms reprennent ceux des symboles Sage (voir la fiche de conventions)
export const SYMBOLES = [
  // Éclairage
  { id: 'spot', libelle: 'Spot Led', cat: 'Éclairage', couleur: BLEU, svg: `<circle cx="0" cy="0" r="30" ${S}/><line x1="-21" y1="-21" x2="21" y2="21" ${S}/><line x1="21" y1="-21" x2="-21" y2="21" ${S}/>` },
  { id: 'dcl', libelle: 'Pot de centre', cat: 'Éclairage', couleur: NOIR, svg: `<circle cx="0" cy="0" r="36" ${S}/><line x1="-25" y1="-25" x2="25" y2="25" ${S}/><line x1="25" y1="-25" x2="-25" y2="25" ${S}/>` },
  { id: 'app', libelle: 'Applique', cat: 'Éclairage', couleur: BLEU, aide: 'Côté plat contre le mur (R pour tourner)', svg: `<path d="M -36 -36 L -36 36" ${S}/><path d="M -36 -36 A 36 36 0 0 1 -36 36" ${S}/><line x1="-36" y1="0" x2="0" y2="0" ${S}/><line x1="-26" y1="-20" x2="-10" y2="20" ${S}/><line x1="-10" y1="-20" x2="-26" y2="20" ${S}/>` },
  { id: 'reglette', libelle: 'Reglette etanche', cat: 'Éclairage', couleur: BLEU, svg: `<rect x="-46" y="-14" width="92" height="28" ${S}/><line x1="-46" y1="0" x2="46" y2="0" ${S}/>` },
  { id: 'suspension', libelle: 'Suspension', cat: 'Éclairage', couleur: NOIR, svg: `<circle cx="0" cy="0" r="36" ${S}/><line x1="-25" y1="-25" x2="25" y2="25" ${S}/><line x1="25" y1="-25" x2="-25" y2="25" ${S}/><circle cx="0" cy="0" r="8" ${F}/>` },
  { id: 'ruban', libelle: 'Ruban Led', cat: 'Éclairage', couleur: BLEU, svg: carre('LED', 26) },

  // Commandes
  { id: 'vv', libelle: 'Va et Vient', cat: 'Commandes', couleur: BLEU, aide: 'Toujours Va et Vient, un seul par emplacement', svg: inter(bras1 + bras2) },
  { id: 'bp', libelle: 'Bouton Poussoir', cat: 'Commandes', couleur: BLEU, svg: `<circle cx="0" cy="0" r="22" ${S}/><circle cx="0" cy="0" r="8" ${F}/>` },
  { id: 'det', libelle: 'Detecteur de presence', cat: 'Commandes', couleur: NOIR, svg: `<rect x="-30" y="-30" width="60" height="60" rx="14" ${S}/><circle cx="0" cy="0" r="10" ${F}/>` },
  { id: 'cvr', libelle: 'Commande Volet Roulant', cat: 'Commandes', couleur: BLEU, svg: `<rect x="-38" y="-42" width="76" height="84" ${S}/><path d="M -16 -6 L 0 -26 L 16 -6 Z" ${F}/><path d="M -16 6 L 0 26 L 16 6 Z" ${F}/>` },
  { id: 'avr', libelle: 'Alim Vr', cat: 'Commandes', couleur: BLEU, svg: carre('VR', 32) },

  // Prises (PC extérieure = symbole PC posé dehors)
  { id: 'pc', libelle: 'PC', cat: 'Prises', couleur: ROUGE, svg: prise() },
  { id: 'pc2', libelle: 'Pc Double', cat: 'Prises', couleur: ROUGE, svg: prise(`<text x="30" y="-20" font-family="Arial" font-weight="bold" font-size="30" ${F}>2</text>`) },
  { id: 'pcusb', libelle: 'PC + USB', cat: 'Prises', couleur: ROUGE, svg: prise(`<text x="0" y="22" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="20" ${F}>USB</text>`) },
  { id: 'pcrj', libelle: 'PC RJ', cat: 'Prises', couleur: VERT, svg: prise(`<text x="0" y="22" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="20" ${F}>RJ</text>`) },
  { id: 'pcsol', libelle: 'PC Sol', cat: 'Prises', couleur: ROUGE, svg: prise(`<rect x="-46" y="-46" width="92" height="92" fill="none" stroke="currentColor" stroke-width="4"/>`) },
  { id: 'pcpcc', libelle: 'Pc + Pcc', cat: 'Prises', couleur: NOIR, svg: prise(`<text x="0" y="22" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="18" ${F}>Pcc</text>`) },
  { id: 'pc32', libelle: 'PC 32 A', cat: 'Prises', couleur: ROUGE, svg: prise(`<text x="0" y="22" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="20" ${F}>32</text>`) },
  { id: 'pcve', libelle: 'Borne Vehicule Electrique', cat: 'Prises', couleur: ROUGE, svg: carre('VE') },

  // Électroménager (en vert)
  { id: 'plaque', libelle: 'Plaque Electrique', cat: 'Électroménager', couleur: VERT, svg: `<rect x="-42" y="-42" width="84" height="84" ${S}/><circle cx="-18" cy="-18" r="11" ${S}/><circle cx="18" cy="-18" r="11" ${S}/><circle cx="-18" cy="18" r="11" ${S}/><circle cx="18" cy="18" r="11" ${S}/>` },
  { id: 'four', libelle: 'Four', cat: 'Électroménager', couleur: VERT, svg: carre('F', 44) },
  { id: 'lv', libelle: 'Lave Vaiselle', cat: 'Électroménager', couleur: VERT, svg: carre('LV', 34) },
  { id: 'll', libelle: 'Lave Linge', cat: 'Électroménager', couleur: VERT, svg: carre('LL', 34) },
  { id: 'sl', libelle: 'Sèche Linge', cat: 'Électroménager', couleur: VERT, svg: carre('SL', 34) },
  { id: 'frigo', libelle: 'Frigo', cat: 'Électroménager', couleur: VERT, svg: carre('FR', 34) },
  { id: 'hotte', libelle: 'Hotte', cat: 'Électroménager', couleur: VERT, svg: carre('H', 44) },
  { id: 'cumulus', libelle: 'Cumulus', cat: 'Électroménager', couleur: VERT, svg: rond('CU', 32) },

  // Chauffage / VMC
  { id: 'conv', libelle: 'Convecteur', cat: 'Chauffage / VMC', couleur: ROUGE, svg: `<rect x="-24" y="-46" width="48" height="92" ${S}/><path d="M -14 -36 L 14 -24 L -14 -12 L 14 0 L -14 12 L 14 24 L -14 36" ${S}/>` },
  { id: 'thermo', libelle: 'Thermostat', cat: 'Chauffage / VMC', couleur: ROUGE, svg: rond('T', 44) },
  { id: 'vmc', libelle: 'VMC', cat: 'Chauffage / VMC', couleur: ORANGE, svg: rond('VMC', 24) },
  { id: 'clim', libelle: 'Climatisation', cat: 'Chauffage / VMC', couleur: ORANGE, svg: carre('CL', 32) },
  { id: 'pac', libelle: 'Pompe a chaleur', cat: 'Chauffage / VMC', couleur: ORANGE, svg: carre('PAC', 26) },

  // Courants faibles
  { id: 'rj45', libelle: 'RJ45', cat: 'Courants faibles', couleur: VERT, svg: `<rect x="-38" y="-30" width="76" height="60" ${S}/><text x="0" y="10" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="26" ${F}>RJ</text>` },
  { id: 'sat', libelle: 'SAT', cat: 'Courants faibles', couleur: VERT, svg: `<circle cx="0" cy="0" r="40" ${S}/><text x="0" y="10" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="26" ${F}>SAT</text>` },
  { id: 'tv', libelle: 'TV', cat: 'Courants faibles', couleur: VERT, svg: `<circle cx="0" cy="0" r="40" ${S}/><text x="0" y="12" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="32" ${F}>TV</text>` },
  { id: 'sonnette', libelle: 'Sonnette', cat: 'Courants faibles', couleur: NOIR, svg: `<path d="M -36 10 A 36 36 0 0 1 36 10 Z" ${S}/><line x1="0" y1="-26" x2="0" y2="-42" ${S}/>` },
  { id: 'interphone', libelle: 'Visiophone', cat: 'Courants faibles', couleur: NOIR, svg: carre('VI', 32) },
  { id: 'dfumee', libelle: 'Detecteur de fumee', cat: 'Courants faibles', couleur: NOIR, svg: rond('DF', 30) },
  { id: 'alarme', libelle: 'Alarme', cat: 'Courants faibles', couleur: NOIR, svg: rond('AL', 30) },
  { id: 'camera', libelle: 'Camera', cat: 'Courants faibles', couleur: NOIR, svg: `<rect x="-40" y="-20" width="56" height="40" ${S}/><path d="M 16 -10 L 42 -24 L 42 24 L 16 10" ${S}/>` },

  // Tableau et divers
  { id: 'tableau', libelle: 'Tableau', cat: 'Tableau et divers', couleur: NOIR, svg: `<rect x="-46" y="-26" width="92" height="52" ${S}/><path d="M -46 26 L 46 -26 L 46 26 Z" ${F}/>` },
  { id: 'coffret', libelle: 'Coffret de communication', cat: 'Tableau et divers', couleur: NOIR, svg: carre('COM', 24) },
  { id: 'piscine', libelle: 'Alimentation Piscine', cat: 'Tableau et divers', couleur: '#00a6c8', svg: carre('PI', 32) },
  { id: 'boite', libelle: 'Boite de derivation', cat: 'Tableau et divers', couleur: NOIR, svg: `<rect x="-22" y="-22" width="44" height="44" ${S}/><line x1="-22" y1="-22" x2="22" y2="22" ${S}/>` },
  { id: 'terre', libelle: 'Prise de terre', cat: 'Tableau et divers', couleur: NOIR, svg: `<line x1="0" y1="-40" x2="0" y2="0" ${S}/><line x1="-34" y1="0" x2="34" y2="0" ${S}/><line x1="-22" y1="16" x2="22" y2="16" ${S}/><line x1="-10" y1="32" x2="10" y2="32" ${S}/>` },
];

export const symboleParId = Object.fromEntries(SYMBOLES.map(s => [s.id, s]));

export function svgIcone(sym, taille = 36) {
  return `<svg viewBox="-55 -55 110 110" width="${taille}" height="${taille}" style="color:${sym.couleur || '#111'}">${sym.svg}</svg>`;
}
