# Crédits — THE UNREAL MUSEUM

Les crédits détaillés des textures, modèles, ciel, marbre et polices restent dans `assets/*/CREDITS.md`.

## Œuvres de démonstration originales

Cinq visuels originaux, créés pour THE UNREAL MUSEUM. Ils ne viennent d’aucune banque d’images tierce.

| Fichier | Œuvre | Auteur de démo | Emplacement |
| --- | --- | --- | --- |
| `assets/demo-artworks/after-the-rain.webp` | After the Rain | Maya | `M005-very_large-1` |
| `assets/demo-artworks/chair-04.webp` | Chair 04 | Niko | `M011-large-1` |
| `assets/demo-artworks/ocean-interface.webp` | Ocean Interface | Sami | `M017-medium-1` |
| `assets/demo-artworks/fold-lamp.webp` | Fold Lamp | Ana | `M015-normal-1` |
| `assets/demo-artworks/wrong-fruit.webp` | Wrong Fruit | Pablo | `M018-normal-1` |
| `assets/demo-artworks/napouleonne.webp` | Napouléonne | GBO Studio | image fournie par le propriétaire le 26 décembre 2026 (698 × 964, recadrée sur la peinture : son cadre peint et sa plaque sont retirés) |

Fichiers WebP 960 × 720, faits pour le musée, canaux source plafonnés. Le rendu 3D recadre en `cover` et reclôt les canaux à 250.

`Nocturne` (Léa, `M009-very_large-1`) reste une composition typographique faite maison, sans image tierce.

## Rotonde Pilote

La salle `?scene=rotonde` réutilise les cinq WebP ci-dessus, le marbre Marble005 (`assets/marble/CREDITS.md`) et trois GLB CC0 Poly Haven (`assets/models/CREDITS.md` : buste, cheval, vase). Aucun fichier tiers nouveau.

Depuis le 24 décembre 2026, son ciel réutilise deux autres fichiers déjà présents dans le dépôt, sans en ajouter :

- la photo de ciel `assets/sky/kloofendal-38d-2k.jpg` (ordinateur) et `-1k.jpg` (téléphone), Kloofendal 38d Partly Cloudy, Poly Haven, CC0 selon le registre du projet. Seule la moitié haute est montrée, au-dessus d’une brume ; elle tourne avec l’heure. **À compléter :** `assets/sky/CREDITS.md` ne porte plus la ligne d’auteur de ce fichier ;
- le scan de roche `assets/rocks/ph-b` (rock_09, Poly Haven, CC0, `assets/rocks/CREDITS.md`), instancié au-dessus de la voûte et autour du parvis.

Depuis la passe « réel » du 24 décembre 2026, la salle réutilise aussi deux scans déjà présents, sans en ajouter :

- le noyer `assets/finishes/smoked-walnut-*` (Smoked Walnut Veneer, Poly Haven, CC0, `assets/finishes/CREDITS.md`) sur les socles ;
- le plâtre `assets/pbr/white-plaster-02-*` (White Plaster 02, Poly Haven, CC0, `assets/pbr/CREDITS.md`) sur les cimaises.

Les cartes de lumière `assets/rotonde/lumiere-*.webp` ne viennent d’aucune source tierce : elles sont calculées à partir de la géométrie de la salle (`assets/rotonde/README.md`, `blender/bake_rotonde.py`).

Depuis le lot « salle » du 24 décembre 2026 :

- le néon de l’anneau s’écrit avec dix polices à trait unique, converties depuis le paquet npm `hersheytext` 2.0.0 : sept dérivés EMS sous SIL Open Font License 1.1 et trois polices Hershey (usage libre avec mention). Origine de chaque style, mention exigée et texte de la licence : `assets/fonts/neon/CREDITS.md` et `assets/fonts/neon/OFL.txt`. Le onzième style, « contour », réutilise la police CC0 déjà présente (`assets/fonts/dream-orphans.js`) ;
- le marbre, le plâtre et les roches du ciel sont lus dans des versions allégées des fichiers déjà crédités (`assets/marble/CREDITS.md`, `assets/pbr/CREDITS.md`, `assets/rocks/CREDITS.md`) ;
- l’appareil des murs (dalles, joints, soubassement), l’anneau de claveaux, la toile des cadres vides et l’image d’aperçu `assets/og/partage-rotonde.jpg` sont produits par le projet lui-même : aucune source tierce.
- les tableaux de prénoms, la collection du musée et les compositions des murs sur mesure sont peints dans la page par `rotonde-peintre.mjs` ; la tenture, le cadre doré et l’applique de la page du tableau sont dessinés par `rotonde-cimaise.mjs` ; l’image d’aperçu `assets/og/partage-prenom.jpg` est composée avec ces deux modules ; les vues du temple `assets/accueil/temple-nuit-*.{webp,jpg}` sont des captures de l’entrée de la visite elle-même : aucune source tierce.

La planète aux anneaux, les météores, la neige, les pétales, le pollen et les feuilles sont calculés dans le navigateur. Les sons (pas, néon, carillons) sont synthétisés : aucun fichier audio.
