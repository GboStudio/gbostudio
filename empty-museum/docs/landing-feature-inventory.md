# Inventaire de l’accueil — avant / après les corrections du 14 novembre 2026

Mesuré sur la branche `proposal/landing-blanche-nolimit` avant et après les points d’audit 1, 2, 4 à 13. Le fichier `AUDIT.md` joint à la demande n’était pas dans l’espace de travail : l’inventaire est celui de la page elle-même (titres, liens, dialogues, grilles, marque). Les points 3, 14 et 15 ne sont pas appliqués. Le point 16 (minification) est écarté : Pages sert les sources sans build.

| Fonction | Avant | Après |
| --- | --- | --- |
| Titre « The Unreal Museum — l’irréel a trouvé son musée » | présent | présent |
| Image héro | ancienne cible recadrée | master 4K validé, dérivés AVIF/WebP/JPEG |
| Légende « Image de direction artistique · la visite 3D évolue vers cet univers » | le complément était masqué sur mobile | entière, y compris sur mobile |
| Marque ™ dans la visite (`THE UNREAL MUSEUM` + TM) | présente | présente |
| Bandeau « VERSION DÉMONSTRATION · Œuvres d’exemple fictives · Ajouts visibles uniquement sur votre appareil · Aucun paiement » | présent | présent, plus compact |
| Quatre liens de visite (`?visit=immersive`) | « Entrer », « Entrer → », « Démarrer la visite → », « Visiter le musée → » | les quatre boutons restent ; libellé unifié « Entrer dans le musée » |
| Bouton d’en-tête mobile à côté du menu | masqué | visible |
| Navigation Exposer / L’offre / Le parcours, menu mobile | présente | présente |
| Sections : exposer, quatre types d’œuvres, parcours, offre, cadres, allée 3D, plafond, démonstration, final | présentes | présentes |
| Grille cadres, 5 lignes, prix inchangés | présente | présente ; colonne « Par module » visible sur mobile |
| Grille allée, 6 portées, 18 tarifs | présente | présente ; 4 colonnes lisibles sur mobile |
| Plafond C01–C03 sans prix | présent | présent |
| Offre Mur total | absente | absente |
| Filtres Tout, Image, 3D, Design, Fabriqué, Mots, Insolite | présents (hauteur 40 px) | présents, cible 44 px |
| Boutons « Découvrir au hasard » et « Revenir au début » | présents | présents, cible 44 px |
| Dialogues sol, œuvre, exposition, partage | présents | présents |
| Mot-marque vers le haut de page | `#top` (sous l’en-tête) | `#page-top`, défilement à 0 |
| Moteur 3D au premier affichage | chargé tout de suite | seulement au clic ou à l’URL `?visit=immersive` (et ancres de visite) ; la visite s’ouvre comme avant |
| CSS de visite `walk.css` | dans le premier rendu | chargée avec le moteur |

## Inventaire AUDIT.md — avant `7c84105` / après « on ne parle pas de taille »

Contrôle des entrées de la section « Inventaire des fonctionnalités actuelles » de `AUDIT.md` (sélecteurs, boutons, tableaux, dialogues, visite). Le chiffre du hero qui parlait de longueur reste un chiffre : « 2 / Visites, libre et guidée ». Aucune entrée de l’inventaire n’a été retirée.

| Contrôle | Avant `7c84105` | Après |
| --- | --- | --- |
| Sections, ancres, navigation, menus, tableaux, formulaires, modales, filtres, mentions DÉMO, visite | présentes | présentes |
| Chiffre « 7,5 M / Longueur simulée » | présent | remplacé par « 2 / Visites, libre et guidée » (`#metersHero` conservé) |
| Grille 15–75 m et cinq formats de cadres | présents | présents, prix inchangés |
| Manquants | 0 | 0 |
| Cassés | 0 | 0 |

## Avant / après Hero plein cadre — 5 décembre 2026

Contrôle de l’inventaire du cahier « Hero plein cadre » sur la production (`https://gbostudio.fr/empty-museum/`, `main` `f9d1296`, feuille `entree-premium.css?v=20261122cadre`) puis sur la branche (`entree-premium.css?v=20261205hero`). Même texte du DOM, mêmes liens, mêmes grilles. Seuls le cadre de l’image, le style de la légende et le passage du bandeau DÉMO de trois à deux lignes sur mobile changent. Le texte « 114 PLACES LIBRES » n’est pas dans l’accueil ; il reste dans le moteur 3D, non modifié.

| Fonction | Avant (prod / main) | Après (branche) |
| --- | --- | --- |
| Navigation Exposer / L’offre / Le parcours | présente | présente |
| Mot-marque vers `#page-top` | présent | présent |
| Bouton d’en-tête « Entrer dans le musée » (`./?visit=immersive`) | présent | présent |
| Menu mobile (burger, dialogue `#um-menu`) | présent | présent |
| Bandeau « VERSION DÉMONSTRATION · Œuvres d’exemple fictives · Ajouts visibles uniquement sur votre appareil · Aucun paiement » | présent, trois lignes sur mobile | présent, texte inchangé, deux lignes sur mobile |
| Image hero AVIF / WebP / JPEG (`hero-*.avif` en `srcset`) | présente, bande 360 px | présente, même source, plus haute |
| Légende « Image de direction artistique · la visite 3D évolue vers cet univers » | présente, encart clair | présente, texte entier, style sombre |
| Kicker, `h1`, chapeau | présents | présents, libellés inchangés |
| Boutons « Entrer dans le musée » et « Exposer une création » | présents | présents |
| Lien « Comment exposer ? » (`a[href="#how"].editorial-help-link`) | présent | présent |
| Chiffres `006` / `2` / `116` / `4` (`#countHero`, `#metersHero`) | présents | présents |
| Manifeste et trois matières (marbre, ciel, or) | présents | présents |
| Exposer, quatre types d’œuvres | présents | présents |
| Parcours, quatre étapes, boutons `data-open` et `data-plan="floor"` | présents | présents |
| Offre, trois piliers | présents | présents |
| Tableau cadres `#wall-price-table`, 5 lignes | présent, prix du simulateur | présent, mêmes montants |
| Tableau allée `#aisle-price-table`, 6 lignes, 15–75 m, 1 / 7 / 30 jours | présent, prix du simulateur | présent, mêmes montants |
| Plafond C01–C03, sans prix | présent | présent |
| Démonstration `#wall`, filtres, « Découvrir au hasard », « Revenir au début » | présente | présente |
| Final et pied de page (mentions légales, confidentialité, contact) | présents | présents |
| Dialogues sol, œuvre, exposition, partage, et leurs formulaires | présents | présents |
| Ancres `#how` `#pricing` `#parcours` `#wall` `#visite` `#visit` `#tour` `#walk` `#visite-3d` | présentes | présentes |
| Quatre liens `?visit=immersive` | présents | présents |
| Marque ™ (`THE UNREAL MUSEUM` + `TM`) | présente | présente |
| Mention de longueur du lieu | absente | absente |
| Manquants | 0 | 0 |
| Cassés | 0 | 0 |
