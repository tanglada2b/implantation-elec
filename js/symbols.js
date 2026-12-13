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
  'Prises', 'Commandes', 'Éclairage', 'Chauffage / VMC', 'Électroménager', 'Courants faibles', 'Tableau et divers',
];

export const SYMBOLES = [
  // Prises
  { id: 'pc', libelle: 'Prise 16 A', cat: 'Prises', svg: prise() },
  { id: 'pc2', libelle: 'Prise double', cat: 'Prises', svg: prise(`<text x="30" y="-20" font-family="Arial" font-weight="bold" font-size="30" ${F}>2</text>`) },
  { id: 'pc3', libelle: 'Prise triple', cat: 'Prises', svg: prise(`<text x="30" y="-20" font-family="Arial" font-weight="bold" font-size="30" ${F}>3</text>`) },
  { id: 'pcusb', libelle: 'Prise + USB', cat: 'Prises', svg: prise(`<text x="0" y="22" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="20" ${F}>USB</text>`) },
  { id: 'pcetanche', libelle: 'Prise étanche', cat: 'Prises', svg: prise(`<text x="0" y="22" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="20" ${F}>IP</text>`) },
  { id: 'pchaute', libelle: 'Prise haute (plan de travail)', cat: 'Prises', svg: prise(`<text x="0" y="22" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="22" ${F}>H</text>`) },
  { id: 'pcsol', libelle: 'Prise de sol', cat: 'Prises', svg: prise(`<rect x="-46" y="-46" width="92" height="92" fill="none" stroke="currentColor" stroke-width="4"/>`) },
  { id: 'pcrj', libelle: 'Prise + RJ45', cat: 'Prises', svg: prise(`<text x="0" y="22" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="20" ${F}>RJ</text>`) },
  { id: 'pc32', libelle: 'Prise 32 A (cuisson)', cat: 'Prises', svg: prise(`<text x="0" y="22" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="20" ${F}>32</text>`) },
  { id: 'pcspe', libelle: 'Prise spécialisée', cat: 'Prises', svg: prise(`<text x="0" y="22" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="22" ${F}>S</text>`) },
  { id: 'pcve', libelle: 'Prise véhicule électrique', cat: 'Prises', svg: carre('VE') },

  // Commandes
  { id: 'inter', libelle: 'Interrupteur simple', cat: 'Commandes', svg: inter(bras1) },
  { id: 'vv', libelle: 'Va-et-vient', cat: 'Commandes', svg: inter(bras1 + bras2) },
  { id: 'dvv', libelle: 'Double va-et-vient', cat: 'Commandes', svg: inter(bras1 + bras2 + `<text x="-46" y="-22" font-family="Arial" font-weight="bold" font-size="28" ${F}>2</text>`) },
  { id: 'bp', libelle: 'Bouton poussoir', cat: 'Commandes', svg: `<circle cx="0" cy="0" r="22" ${S}/><circle cx="0" cy="0" r="8" ${F}/>` },
  { id: 'var', libelle: 'Variateur', cat: 'Commandes', svg: inter(bras1) + `<path d="M -40 30 L 40 30 L 40 10 Z" ${S}/>` },
  { id: 'det', libelle: 'Détecteur de mouvement', cat: 'Commandes', svg: `<path d="M -36 30 A 40 40 0 0 1 36 30 Z" ${S}/><path d="M -18 -10 A 26 26 0 0 1 18 -10" ${S}/><path d="M -6 -30 A 10 10 0 0 1 6 -30" ${S}/>` },
  { id: 'cvr', libelle: 'Commande volet roulant', cat: 'Commandes', svg: `<rect x="-38" y="-42" width="76" height="84" ${S}/><path d="M -16 -6 L 0 -26 L 16 -6 Z" ${F}/><path d="M -16 6 L 0 26 L 16 6 Z" ${F}/>` },
  { id: 'avr', libelle: 'Alimentation volet roulant', cat: 'Commandes', svg: carre('VR', 32) },

  // Éclairage
  { id: 'dcl', libelle: 'Point lumineux (DCL)', cat: 'Éclairage', svg: `<circle cx="0" cy="0" r="34" ${S}/><line x1="-24" y1="-24" x2="24" y2="24" ${S}/><line x1="24" y1="-24" x2="-24" y2="24" ${S}/>` },
  { id: 'app', libelle: 'Applique', cat: 'Éclairage', svg: `<circle cx="0" cy="-6" r="30" ${S}/><line x1="-21" y1="-27" x2="21" y2="15" ${S}/><line x1="21" y1="-27" x2="-21" y2="15" ${S}/><line x1="-40" y1="34" x2="40" y2="34" ${S}/><line x1="0" y1="24" x2="0" y2="34" ${S}/>` },
  { id: 'spot', libelle: 'Spot LED', cat: 'Éclairage', svg: `<circle cx="0" cy="0" r="24" ${S}/><circle cx="0" cy="0" r="9" ${F}/>` },
  { id: 'reglette', libelle: 'Réglette', cat: 'Éclairage', svg: `<rect x="-46" y="-14" width="92" height="28" ${S}/><line x1="-46" y1="0" x2="46" y2="0" ${S}/>` },
  { id: 'hublot', libelle: 'Hublot étanche', cat: 'Éclairage', svg: `<circle cx="0" cy="0" r="34" ${S}/><line x1="-24" y1="-24" x2="24" y2="24" ${S}/><line x1="24" y1="-24" x2="-24" y2="24" ${S}/><text x="22" y="-26" font-family="Arial" font-weight="bold" font-size="24" ${F}>IP</text>` },
  { id: 'ruban', libelle: 'Ruban LED (alim)', cat: 'Éclairage', svg: carre('LED', 26) },
  { id: 'ext', libelle: 'Éclairage extérieur', cat: 'Éclairage', svg: `<circle cx="0" cy="0" r="34" ${S}/><line x1="-24" y1="-24" x2="24" y2="24" ${S}/><line x1="24" y1="-24" x2="-24" y2="24" ${S}/><circle cx="0" cy="0" r="44" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="6 5"/>` },

  // Chauffage / VMC
  { id: 'conv', libelle: 'Convecteur / radiateur', cat: 'Chauffage / VMC', svg: `<rect x="-46" y="-20" width="92" height="40" ${S}/><line x1="-30" y1="20" x2="-10" y2="-20" ${S}/><line x1="-6" y1="20" x2="14" y2="-20" ${S}/><line x1="18" y1="20" x2="38" y2="-20" ${S}/>` },
  { id: 'ssv', libelle: 'Sèche-serviettes', cat: 'Chauffage / VMC', svg: `<rect x="-30" y="-44" width="60" height="88" ${S}/><line x1="-30" y1="-20" x2="30" y2="-20" ${S}/><line x1="-30" y1="0" x2="30" y2="0" ${S}/><line x1="-30" y1="20" x2="30" y2="20" ${S}/>` },
  { id: 'thermo', libelle: 'Thermostat', cat: 'Chauffage / VMC', svg: rond('T', 44) },
  { id: 'ce', libelle: 'Chauffe-eau', cat: 'Chauffage / VMC', svg: rond('CE', 32) },
  { id: 'vmc', libelle: 'VMC', cat: 'Chauffage / VMC', svg: rond('VMC', 24) },
  { id: 'bouche', libelle: 'Bouche VMC', cat: 'Chauffage / VMC', svg: `<circle cx="0" cy="0" r="34" ${S}/><circle cx="0" cy="0" r="16" ${S}/>` },
  { id: 'clim', libelle: 'Climatisation', cat: 'Chauffage / VMC', svg: carre('CL', 32) },
  { id: 'pac', libelle: 'Pompe à chaleur', cat: 'Chauffage / VMC', svg: carre('PAC', 26) },

  // Électroménager
  { id: 'plaque', libelle: 'Plaque de cuisson', cat: 'Électroménager', svg: `<rect x="-42" y="-42" width="84" height="84" ${S}/><circle cx="-18" cy="-18" r="11" ${S}/><circle cx="18" cy="-18" r="11" ${S}/><circle cx="-18" cy="18" r="11" ${S}/><circle cx="18" cy="18" r="11" ${S}/>` },
  { id: 'four', libelle: 'Four', cat: 'Électroménager', svg: carre('F', 44) },
  { id: 'll', libelle: 'Lave-linge', cat: 'Électroménager', svg: carre('LL', 34) },
  { id: 'lv', libelle: 'Lave-vaisselle', cat: 'Électroménager', svg: carre('LV', 34) },
  { id: 'sl', libelle: 'Sèche-linge', cat: 'Électroménager', svg: carre('SL', 34) },
  { id: 'frigo', libelle: 'Réfrigérateur', cat: 'Électroménager', svg: carre('FR', 34) },
  { id: 'hotte', libelle: 'Hotte', cat: 'Électroménager', svg: carre('H', 44) },

  // Courants faibles
  { id: 'rj45', libelle: 'Prise RJ45', cat: 'Courants faibles', svg: `<rect x="-38" y="-30" width="76" height="60" ${S}/><text x="0" y="10" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="26" ${F}>RJ</text>` },
  { id: 'tv', libelle: 'Prise TV', cat: 'Courants faibles', svg: `<circle cx="0" cy="0" r="40" ${S}/><text x="0" y="12" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="32" ${F}>TV</text>` },
  { id: 'tel', libelle: 'Prise téléphone', cat: 'Courants faibles', svg: `<rect x="-38" y="-30" width="76" height="60" ${S}/><text x="0" y="10" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="26" ${F}>T</text>` },
  { id: 'sonnette', libelle: 'Sonnette', cat: 'Courants faibles', svg: `<path d="M -36 10 A 36 36 0 0 1 36 10 Z" ${S}/><line x1="0" y1="-26" x2="0" y2="-42" ${S}/>` },
  { id: 'bpsonnette', libelle: 'Bouton sonnette', cat: 'Courants faibles', svg: `<rect x="-30" y="-30" width="60" height="60" ${S}/><circle cx="0" cy="0" r="10" ${F}/>` },
  { id: 'interphone', libelle: 'Interphone / visiophone', cat: 'Courants faibles', svg: carre('IP', 32) },
  { id: 'dfumee', libelle: 'Détecteur de fumée', cat: 'Courants faibles', svg: rond('DF', 30) },
  { id: 'alarme', libelle: 'Alarme', cat: 'Courants faibles', svg: rond('AL', 30) },
  { id: 'camera', libelle: 'Caméra', cat: 'Courants faibles', svg: `<rect x="-40" y="-20" width="56" height="40" ${S}/><path d="M 16 -10 L 42 -24 L 42 24 L 16 10" ${S}/>` },
  { id: 'wifi', libelle: 'Borne Wi-Fi', cat: 'Courants faibles', svg: `<circle cx="0" cy="22" r="7" ${F}/><path d="M -20 4 A 28 28 0 0 1 20 4" ${S}/><path d="M -36 -12 A 50 50 0 0 1 36 -12" ${S}/>` },

  // Tableau et divers
  { id: 'tableau', libelle: 'Tableau électrique', cat: 'Tableau et divers', svg: `<rect x="-46" y="-26" width="92" height="52" ${S}/><path d="M -46 26 L 46 -26 L 46 26 Z" ${F}/>` },
  { id: 'gtl', libelle: 'GTL', cat: 'Tableau et divers', svg: carre('GTL', 26) },
  { id: 'compteur', libelle: 'Compteur / disjoncteur de branchement', cat: 'Tableau et divers', svg: rond('kWh', 22) },
  { id: 'coffret', libelle: 'Coffret de communication', cat: 'Tableau et divers', svg: carre('COM', 24) },
  { id: 'boite', libelle: 'Boîte de dérivation', cat: 'Tableau et divers', svg: `<rect x="-22" y="-22" width="44" height="44" ${S}/><line x1="-22" y1="-22" x2="22" y2="22" ${S}/>` },
  { id: 'terre', libelle: 'Prise de terre', cat: 'Tableau et divers', svg: `<line x1="0" y1="-40" x2="0" y2="0" ${S}/><line x1="-34" y1="0" x2="34" y2="0" ${S}/><line x1="-22" y1="16" x2="22" y2="16" ${S}/><line x1="-10" y1="32" x2="10" y2="32" ${S}/>` },
  { id: 'jonction', libelle: 'Point de jonction', cat: 'Tableau et divers', svg: `<circle cx="0" cy="0" r="16" ${F}/>` },
];

export const symboleParId = Object.fromEntries(SYMBOLES.map(s => [s.id, s]));

export function svgIcone(sym, taille = 36) {
  return `<svg viewBox="-55 -55 110 110" width="${taille}" height="${taille}" style="color:#111">${sym.svg}</svg>`;
}
