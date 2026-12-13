// Catalogues repris de Sage Apibatiment Électriciens (ParamCG.mdb, Pieuvres.mdb, ELECTRICIEN.INI)
export const FAMILLES_GAINE = {
  'Préfilée': ['3x1.5', '3x2.5', '3x6'],
  'ICTA': ['16 mm', '20 mm', '25 mm', '32 mm', '40 mm', '50 mm', '63 mm'],
  'ICA': ['16 mm', '20 mm', '25 mm', '32 mm', '40 mm', '50 mm', '63 mm'],
  'IRL': ['16 mm', '20 mm', '25 mm', '32 mm', '40 mm', '50 mm', '63 mm'],
  'ICTL': ['16 mm', '20 mm', '25 mm', '32 mm', '40 mm', '50 mm', '63 mm'],
  'Goulotte': ['25 x 30 mm', '25 x 40 mm', '40 x 40 mm', '40 x 60 mm', '60 x 40 mm', '60 x 60 mm', '100 x 40 mm'],
  'T PC': ['40 mm', '50 mm', '63 mm', '75 mm', '90 mm'],
};

// Types de pose et couleurs (reprises des préférences Sage de maurice)
export const TYPES_GAINE = {
  haute:   { libelle: 'Gaine haute',   couleur: '#007f00', dash: '' },
  basse:   { libelle: 'Gaine basse',   couleur: '#7f7f7f', dash: '10 6' },
  murale:  { libelle: 'Gaine murale',  couleur: '#7f7f00', dash: '2 4' },
  plinthe: { libelle: 'Gaine plinthe', couleur: '#7f007f', dash: '12 4 2 4' },
};

export const CABLES = ['1,5 mm²', '2,5 mm²', '4 mm²', '6 mm²', '10 mm²', '16 mm²', '25 mm²'];

export const ECHELLES_IMPRESSION = [10, 20, 25, 50, 100];

export const PARAMETRES_DEFAUT = {
  chuteGaine: 30,     // % (Sage : [Chutes] Gaine=30)
  chuteFil: 80,       // % (Sage : [Chutes] Fil=80)
  tailleSymbole: 0.45, // m sur le plan
  supplementExtremite: 0, // m ajoutés à chaque gaine (remontées, boîtes)
  familleGaine: 'ICTA',
  dimensionGaine: '20 mm',
  typeGaine: 'haute',
  legendeAuto: true, // cadre de légende créé au premier symbole
  traceCourbe: true, // gaines bombées comme dans Sage
  entreprise: 'Electricite Batiment Balagne',
};

// Fils (ParamCG.mdb de Sage : famille HO7 V-U, sections et couleurs)
export const FAMILLE_FIL = 'HO7 V-U';
export const SECTIONS_FIL = ['1,5 mm²', '2,5 mm²', '4 mm²', '6 mm²', '10 mm²', '16 mm²', '25 mm²'];
export const COULEURS_FIL = {
  'Rouge': '#ff0000', 'Bleu': '#0000ff', 'Vert/Jaune': '#00c000', 'Noir': '#000000',
  'Orange': '#ff9428', 'Marron': '#994d4d', 'Violet': '#9d009d', 'Gris/Blanc': '#c0c0c0',
};
// Préfilages tout prêts (les deux premiers viennent de Sage)
export const PREFILAGES = {
  'Prise Basse': [{ section: '1,5 mm²', couleur: 'Rouge', n: 1 }, { section: '1,5 mm²', couleur: 'Bleu', n: 1 }, { section: '2,5 mm²', couleur: 'Vert/Jaune', n: 1 }],
  'Interrupteur': [{ section: '1,5 mm²', couleur: 'Rouge', n: 2 }],
  'Prise 16 A (2,5)': [{ section: '2,5 mm²', couleur: 'Rouge', n: 1 }, { section: '2,5 mm²', couleur: 'Bleu', n: 1 }, { section: '2,5 mm²', couleur: 'Vert/Jaune', n: 1 }],
  'Éclairage (1,5)': [{ section: '1,5 mm²', couleur: 'Rouge', n: 1 }, { section: '1,5 mm²', couleur: 'Bleu', n: 1 }, { section: '1,5 mm²', couleur: 'Vert/Jaune', n: 1 }],
  'Plaque / 32 A (6)': [{ section: '6 mm²', couleur: 'Rouge', n: 1 }, { section: '6 mm²', couleur: 'Bleu', n: 1 }, { section: '6 mm²', couleur: 'Vert/Jaune', n: 1 }],
};
