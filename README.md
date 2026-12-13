# Implantation électrique

Petite application (PWA) pour dessiner des implantations électriques sur un plan, en remplacement de Sage Apibâtiment « Installateurs - Électriciens ».

## Ce qu'elle fait
- Importer un plan (PDF, JPG, PNG, photo) ou partir d'une feuille blanche, un plan par étage
- Régler l'échelle sur une longueur connue (outil 📏)
- Poser des symboles (prises, commandes, éclairage, chauffage, électroménager, courants faibles, tableau) par clic ou glisser-déposer
- Relier les commandes aux points lumineux en pointillés (outil Liaison ; double-clic dans le vide = finir là ; clic droit dessus = inverser le sens), cadre de légende automatique par étage
- Tracer des gaines (haute, basse, murale, plinthe) avec famille et diamètre ; longueur calculée
- Cotes, textes, repères sur les symboles
- Comptage automatique (appareillage + mètres de gaine avec chute)
- Impression / PDF : un plan par page avec cartouche et légende, puis le comptage
- Enregistrement en fichier `.implantation` (sur le PC ou Google Drive), sauvegarde automatique dans le navigateur
- Installable sur Windows depuis Chrome ou Edge, fonctionne hors ligne

## Raccourcis
Double-clic sur un symbole de la liste = modifier son dessin · Flèches = déplacer le plan (ou la sélection) · + / - zoom · V sélection · G gainage · L liaison · T texte · M cote · E échelle · R tourner un symbole · Suppr effacer · Ctrl+Z / Ctrl+Y · Ctrl+D dupliquer · Ctrl+S enregistrer · Ctrl+P imprimer · molette = zoom · glisser dans le vide (ou clic droit / molette enfoncée) = se déplacer · Maj pendant une gaine = angle droit · Entrée ou double-clic = finir la gaine.

## Technique
HTML/CSS/JavaScript sans compilation. PDF lus avec [pdf.js](https://mozilla.github.io/pdf.js/) (licence Apache 2.0, dans `vendor/`).
Les catalogues de gaines et les couleurs reprennent le paramétrage Sage de l'utilisateur.
