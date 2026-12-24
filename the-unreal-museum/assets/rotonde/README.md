# Rotonde Pilote — cartes de lumière précalculée

Quatre images, aucune source tierce : elles sont **calculées** à partir de la salle elle-même.

| Fichier | Contenu |
| --- | --- |
| `lumiere-ciel-2k.webp`, `lumiere-ciel-1k.webp` | Part de la lumière du jour (ciel vu par l’oculus, rebonds compris) reçue par le sol, la voûte et les huit murs. |
| `lumiere-lampes-2k.webp`, `lumiere-lampes-1k.webp` | Lumière des lampes d’œuvre, des lampes de socle et de la rampe de corniche, rebonds compris. |

- **Outil** : Blender 5.3 (moteur Cycles, processeur), script `blender/bake_rotonde.py`.
- **Entrées** : la géométrie de la salle exportée depuis la page (matière neutre, albédo 0,75) et la fiche
  `lightmapSpec()` de `rotonde-lumiere.mjs` (emprises, murs, emplacement des lampes).
- **Atlas** 2048 × 2048 : sol 1024² en haut à gauche, voûte 1024² en haut à droite, bande des huit murs dessous.
  La version 1K (téléphone) est la même image réduite.
- **Usage** : `rotonde-reel.js`. La carte du ciel module l’éclairage de la salle (ombres douces) ; la carte
  des lampes ajoute leur lumière, surtout la nuit. `?lumiere=non` revient au rendu sans cartes.
- **Dernier calcul** : 24 décembre 2026, après le lot « portail et galerie » (portail de 4 m sur son emmarchement, claveaux assemblés, néon sous la clé). Les cadres libres en sont exclus : leur taille change avec l’image du visiteur. La galerie, autre salle de la même scène, n’entre pas dans ce calcul : sa lumière est peinte (`rotonde-galerie.js`).
- **À refaire** quand l’architecture, les socles ou l’accrochage changent de place.
- **Licence** : mêmes conditions que le reste du projet (œuvre dérivée de la seule géométrie du dépôt).
