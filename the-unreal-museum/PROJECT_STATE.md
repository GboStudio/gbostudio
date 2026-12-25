# THE UNREAL MUSEUM — registre central du projet

Mis en place le **9 novembre 2026**. Ce document sert de référence commune entre discussions, agents et modifications GitHub. Il ne constitue pas une preuve de mise en production.

## Source de vérité et principe de version
- Produit : **THE UNREAL MUSEUM** (ancien nom : The Empty Museum).
- Dépôt unique : `GboStudio/gbostudio`, branche `main`, dossier `the-unreal-museum/`.
- Entrée : `/the-unreal-museum/`. Visite immersive : `/the-unreal-museum/?visit=immersive`. `3d.html` renvoie à cette visite. L’ancienne adresse `/empty-museum/` redirige en gardant la requête et l’ancre.
- **Version publiée = commit SHA précis de `main` une fois déployé sur GitHub Pages**, et non « v3 / v4 / v5 » dans les noms de composants.
- Ne jamais fusionner deux branches fonctionnelles en écrasant la plus récente. L'intégration doit passer par vérification de la base commune, conflits et tests.

## Décisions connues par domaine
| Domaine | Décision actée | État / prochaine vérification |
| --- | --- | --- |
| Accueil | Entrée spectaculaire, premium, mobile et desktop | Accueil existant sur `main` non accepté visuellement ; PR #37 fusionnée dans main (accueil révisé, validation visuelle toujours nécessaire) |
| Réalisme 3D | Rendu de musée physique très haut de gamme, sol crédible, éclairage et plaques réalistes | Moteur Three.js + Blender/PBR ; qualité du sol contestée ; PR #35 (salle témoin Cycles isolée) en cours de validation, non livrée au public |
| Navigation mobile | **Joystick gauche = regard, joystick droit = déplacement**, zoom dédié, multi-touch, changement de direction immédiat | PR #34 fusionnée dans main ; vérifier la publication et le comportement sur iPhone réel |
| Visite guidée | Depuis la position réelle, reprise vers l'œuvre la plus proche, priorité aux commandes manuelles | Code dans `engine3d.js`, `tour-journey.js` ; parcours navigateur à maintenir |
| Guide d’exposition grand public | Présenter des exemples concrets de créations murales et d’installations 3D, puis un parcours support → place → import et description → aperçu dans la démo | Ajout de la section `#how`, des CTA vers les éditeurs et des tableaux de démonstration ; **aucune publication publique ni vente réelle** |
| Commercialisation murs | Modules de **3 m** découpés en **1/2/4/8/16** cadres, abonnement mensuel et annuel. Répartition **8 très grands, 12 grands, 9 normaux, 4 moyens, 1 petit** sur 34 baies et 4 baies partenaires (116 cadres). Prix / 2. | Branche `feat/museum-gallery-mix-four-premium-half-prices` (PR à valider) ; catalogue `commerce-model.mjs` + rendu `gallery-mix.js`, `engine3d.js` |
| Objets dans l'allée | **4 places S01-S04**, socles **1,80 × 1,50 m** et hauteur maximale proposée **2,50 m**, à gauche/droite de l'allée, statues/affiches 3D ; portée et tarifs divisés par deux, journée/semaine/mois | Branche d'intégration ci-dessus, **pas de réservation/paiement réels** ; portée et expiration locales désormais appliquées aux installations de démonstration par le moteur 3D (sans vente ni réservation serveur) |
| Sécurité | Ne jamais vendre sans stock serveur fiable, droits, modération, paiement et facturation | Chantier non terminé ; traitements de paiement non actifs |
| Qualité | Tests avant fusion, échec diagnostiqué, contrôle de la version exacte en ligne | Workflows 3D/smoke + contrôle de cohérence du registre |

## Décision du 9 novembre 2026 — architecture d'exposition
- Répartition approuvée proposée par l'assistant, demandée à implémenter avec le nouveau musée : 38 baies physiques espacées de 3,5 m, chacune présentant jusqu'à 3 m de surface commerciale ; 4 réservées aux partenaires, 34 ouvertes aux 116 cadres.
- Les **34 modules commercialisables** sont répartis de façon variée pour maintenir une scénographie muséale (8/12/9/4/1 des formats 1/2/4/8/16).
- **Tous les tarifs de référence divisés par deux**, cadres mensuels et annuels, premium jour/semaine/mois, et anciens prix visibles sur la démo (plafond, sol), sans activer de paiement.
- **Quatre places** pour une sculpture, affiche ou objet 3D dans l'allée : **1,80 × 1,50 m** ; proposition de hauteur maximale **2,50 m**. Implantation latérale pour préserver l'axe de visite.
- **État de livraison** : changements en branche et tests locaux de modèle réalisés, pas encore approuvés/fusionnés/testés sur iPhone ni prouvés déployés.

## Présentation des offres d’exposition — décision du 9 novembre 2026
- Montrer dès l’accueil **ce qu’on peut exposer** : images IA, photos, dessins, affiches, textes, statues, objets et panneaux/enseignes 3D, avec illustrations explicitement signalées comme exemples.
- Expliquer clairement le parcours visiteur : **support → emplacement → import / titre / pseudo / description → aperçu démo**, puis préciser que la publication publique ne fonctionne pas encore.
- Afficher tous les **5 formats muraux** (petit à très grand, 16/8/4/2/1 cadres par module de 3 m) avec tarifs mensuels et annuels du **simulateur `commerce-model.mjs`**. Les prix historiques de `app.js` ne sont pas remplacés ici ; cette contradiction reste ouverte avant tout lancement.
- Pour les installations en allée, distinguer trois niveaux de portée (proximité/galerie/monumental) et afficher les tarifs indicatifs d’**une journée** et de **30 jours** du même simulateur ; l’**année** est une simple **projection visuelle (10 × tarif 30 jours)**, non contractualisée, et doit toujours être signalée comme non réservable. Une vraie durée 365 jours nécessitera modèle, inventaire serveur et parcours de réservation adaptés.
- Les exemples sont fictifs ; les tarifs sont simulés ; absence de paiement, de publication publique et de contrôle serveur : ne jamais présenter ces fonctionnalités comme disponibles avant validation technique et juridique.

## Contradictions à résoudre (pas des fonctions terminées)
1. L'interface classique `index.html` / `app.js` utilise encore certaines durées et certains prix historiques alors que le nouveau configurateur fonctionne en mensuel/annuel. **Unifier l'offre avant de lancer les ventes.** (Corrigé dans la branche proposée `proposal/landing-blanche-nolimit`, non fusionnée : voir la section du 11 novembre.)
2. Le double joystick de PR #34 a été fusionnée ; les contrôles navigateur CI ont été exercés, mais la validation sur iPhone réel et la correspondance du déploiement exact restent nécessaires.
3. Le sol et l'accueil restent insatisfaisants visuellement malgré les tests logiciels ; validation visuelle nécessaire.
4. PR #34 navigation et #37 accueil sont fusionnées ; PR #35 photoréalisme reste ouverte, synchronisée le 9 novembre avec la sécurité #38 sur `main` ; préserver ses six fichiers isolés et vérifier ses CI avant une éventuelle fusion. Le prototype n'est pas encore intégré à la galerie publique.

## Politique de modifications et d'alertes
- Réutiliser le registre avant toute modification ; compléter les décisions utiles après une discussion et lors de la livraison.
- En cas de CI rouge : examiner le **premier échec réel** dans les logs, corriger sa cause, valider à nouveau ; ne pas couper les notifications, ne pas rendre le test facultatif.
- Cause retrouvée le 09/11 : le test du configurateur utilisait le sélecteur ambigu `[data-days="1"]` (1 bouton + 3 champs numériques). Correctif déjà présent sur `main` : cibler `button[data-days="1"]`. Une autre PR subit parfois un timeout de chargement du rendu Cycles ; investiguer/fiabiliser sans ignorer la validation.
- Le contrôle automatique de cohérence GitHub ne lit **pas** les conversations privées ChatGPT. Les nouvelles décisions doivent être réconciliées explicitement par l'agent qui travaille sur le projet.

## Sécurité — PR #38 fusionnée le 9 novembre 2026
- La PR #38 a été **fusionnée dans `main`** (commit `91e5d915`) : neutralisation des champs non fiables affichés en HTML, validation des œuvres mémorisées par le navigateur et limites des images importées.
- Tests de régression sécurité ajoutés aux contrôles CI/quotidiens. Les tests 3D et de cohérence de la branche #38 avaient réussi ; les contrôles post-fusion doivent être consultés pour la révision exacte de `main`.
- **La commercialisation demeure en démonstration.** Aucun compte administrateur, paiement réel ni publication serveur ne doit être activé sans autorisations serveur, modération, vérification des règles RLS effectivement déployées et audit des en-têtes HTTP.
- Référence de sécurité : `empty-museum/docs/SECURITY.md` ; la validation finale exige tests PR puis contrôles de déploiement de la révision exacte.

## Protection des fusions de `main` — 9 novembre 2026

- Décision : un seul statut **`Museum PR quality gate`**, toujours présent sur les PR vers `main`, doit devenir obligatoire dans GitHub.
- Les PR qui modifient le musée exigent à la fois la validation des modules, de la cohérence, de la sécurité, du configurateur et le rendu de navigation desktop/mobile. Les PR sans changement du musée ne sont pas soumises aux tests 3D lourds.
- La PR `feature/museum-required-main-gate-20261109` prépare le contrôle fail-closed et sa documentation. **La protection n'est PAS encore active** tant qu'un administrateur GitHub n'a pas appliqué une règle à `main` exigeant `Museum PR quality gate`.
- Guide d'activation et vérification : `.github/MUSEUM_MAIN_PROTECTION.md`.
- Interdiction de fusionner cette PR avant tous ses checks verts ; ne jamais considérer un simple workflow comme équivalent à une protection de branche.

## Renforcement de la coordination — 9 novembre 2026
- Contrôler les références statiques réellement chargées par l'entrée, le moteur 3D et les styles associés pour détecter les dépendances locales manquantes avant fusion.
- Vérifier le contrat des deux joysticks + zoom, la priorité des commandes manuelles et la présence des tests de sécurité dans les pipelines.
- Exécuter des jeux de tests positifs **et négatifs** du garde-fou : un contrôle qui ne sait pas échouer lors d'une rupture simulée ne fournit aucune garantie.
- Les tests statiques ne prouvent ni la qualité visuelle ni le succès de publication. Utiliser séparément Playwright et la vérification du déploiement GitHub Pages correspondant au SHA exact.

## Proposition d’accueil « grand musée » — 10 novembre 2026 (proposée, non fusionnée)
- Branche `proposal/landing-premium` : refonte de `empty-museum/index.html` (typographie Cormorant Garamond + Inter auto-hébergées, menu mobile accessible, emplacements visuels réservés « Visuel de la salle témoin à venir », offre créateurs, parcours en 4 étapes, mentions DÉMO conservées).
- Aucun visuel inventé : seuls les rendus validés de la salle témoin rempliront les emplacements réservés. Le mur d’exemples fictifs de la démo est replié par défaut.
- Corrections incluses : débordement horizontal mobile des tableaux de tarifs, balises og:/twitter:, canonical, favicon, entrée sitemap, nom « Empty Museum » visible retiré (carte d’accueil du studio, nom du fichier téléchargé), libellés anglais traduits, logo unifié, aria-label des tuiles.
- Plafond : les prix 9,95 / 14,95 / 20 € (absents du modèle commercial) sont remplacés par « Tarif à définir » sur l’accueil ; `app.js` conserve ses prix historiques (contradiction n° 1 toujours ouverte). Supplanté le 11 novembre pour C01–C03 : plus aucune mention de tarif (voir la décision du jour sur la PR #52).
- État : **proposé** — ni fusionné, ni déployé ; validation visuelle de Guillaume requise.

## Direction artistique « blanche no limit » — 11 novembre 2026 (proposée, non fusionnée)
- Décision de Guillaume relayée par le coordinateur : « Oui, la version blanche no limit remplace la salle classique pour tout le musée » ; « Oui go » pour aligner la page marketing. Image cible validée : galerie en marbre de Carrare blanc, plafond ouvert sur un ciel lumineux, blocs de marbre en apesanteur, sol miroir, cadres dorés sous spots chauds (grandiose, serein, rien de religieux).
- Branche locale `proposal/landing-blanche-nolimit` (partant de `proposal/landing-premium`, PR brouillon #49) : accueil refondu en blanc / marbre / or. Hero = image cible recadrée (16:7 desktop, 1:1 mobile, WebP + JPEG en `srcset`, `assets/direction/`), signalée « Image de direction artistique · la visite 3D évolue vers cet univers ». Aucun autre visuel généré ; ambiances en CSS (dégradés ciel, veinage léger, filets or). Image de partage `assets/og/partage-salle-blanche.jpg` recadrée de la même image.
- Accroches : « L’irréel a trouvé son musée. », « Ici, rien ne pèse… l’imaginaire n’a plus de limite. », « Ce qui n’existe nulle part a sa place ici. », « L’imaginaire sans limite, des places comptées. », « Entrez dans l’irréel. ».
- Tarifs : grille de `commerce-model.mjs` conservée sans changement de montant (décision de Guillaume). Les prix historiques en dur de `app.js` (4,95 / 9,95 / 15 / 249,50 / 14,95 / 20 €) et de `walk.js` (499 €) sont supprimés : cadres muraux = miroir `gallery-mix.js` vérifié identique au modèle par test ; sol = `floor.js` via `aislePrice()` ; anciens formats = « Tarif à définir ». Le plafond et l’offre de mur entier sont précisés dans la décision suivante. Libellés 3D « € / 12 MOIS » erronés pour un tarif mensuel remplacés par « € / MOIS ». **Contradiction n° 1 résolue dans cette branche uniquement**, tant qu’elle n’est pas fusionnée.
- Limites : l’image source fait 1280 × 720 ; les déclinaisons 2880 × 1260 et 1170 × 1170 sont agrandies (≈ × 2,25 et × 1,6). Un master haute définition de la salle cible est nécessaire avant publication. La visite 3D publique n’a pas encore ce rendu. L’image d’accueil n’est pas régénérée : le master HD attend le rendu réel du moteur 3D.
- État : **proposé** dans la PR brouillon #52 — non fusionné, non déployé ; validation visuelle de Guillaume requise.

## Décision du 11 novembre 2026 — cadres, allée 3D, plafond, pas de mur entier (PR brouillon #52, non fusionnée)
- Décision de Guillaume : « Ils peuvent pas acheter le mur mais les différentes tailles de cadres » ; « Les œuvres 3D aussi à mettre dans l'allée » ; « On vend ça aussi » ; « On vend les œuvres 3 d aussi » ; « Les prix étaient sur la page qui présente les prix ».
- On vend les cinq tailles de cadres et les quatre emplacements 3D S01–S04 dans l’allée. Les cadres gardent la grille du site en ligne. Les spots 3D passent à la grille à six portées validée par Guillaume (15, 25, 35, 45, 55 et 75 m), lue uniquement dans `commerce-model.mjs` et affichée dans `#pricing`. Les identifiants `near`, `gallery` et `landmark` restent ceux de 15, 35 et 75 m. Le site en ligne a encore l’ancienne grille à trois portées.
- Il n’y a plus d’offre « Mur total » sur l’accueil, ni de fonction `wholeWallPrice`. Le site en ligne (`main`) affiche encore cette offre avec « prix sur proposition » ; elle est retirée seulement dans cette PR.
- Plafond C01, C02 et C03 : emplacements conservés, sans prix. Le site en ligne affiche encore 9,95 €, 14,95 € et 20 €, absents du modèle ; cet écart n’est pas recopié ici.
- La marque ™ est conservée. L’image d’accueil n’est pas modifiée ; le master HD attend le rendu réel du moteur 3D.
- État : proposé dans la PR brouillon #52, **non fusionné**, non déployé.

## Corrections d’accueil du 14 novembre 2026 (PR brouillon #52, non fusionnée)
- Décision de Guillaume : « Oui, lance toutes les corrections sauf celles qui attendent la 4K ». Les points 3 et 15 (master 4K) et 14 (hors page marketing) ne sont pas appliqués.
- Le moteur 3D, Three.js, le GLB d’entrée et les textures Polyhaven ne se chargent qu’au clic d’un lien `?visit=immersive`, à l’arrivée sur cette URL, ou sur une ancre de visite. `engine3d.js` et `engine-loader.js` ne sont pas modifiés.
- Les ancres `#visite`, `#visit`, `#tour`, `#walk` et `#visite-3d` réécrivent d’abord l’adresse en `?visit=immersive` (l’ancre est conservée), puis chargent le moteur, pour que la visite s’ouvre. Un clic avec Ctrl, Cmd, Maj, Alt ou le bouton du milieu laisse le navigateur ouvrir un onglet sur `?visit=immersive`.
- Le hero (image, légende complète, deux boutons) tient au-dessus de la ligne de flottaison à 1280×800, 390×844 et 360×740. Le bouton « Entrer dans le musée » reste dans l’en-tête mobile. Les libellés de visite sont alignés, aucun bouton n’est retiré.
- Les colonnes « Par module » et les quatre colonnes de l’allée restent lisibles sur mobile. La légende validée est entière. Le bandeau DÉMO est plus compact, texte inchangé. Les ancres ont un `scroll-margin-top` ; le mot-marque ramène en haut de page.
- Les graisses 500/600 et l’italique sont dans `fonts-extended.css`, chargée après le premier rendu. La minification (point 16) n’est pas faite : GitHub Pages sert les fichiers tels quels, sans chaîne de build.
- Inventaire des fonctions : `empty-museum/docs/landing-feature-inventory.md`.
- État : proposé dans la PR brouillon #52, **non fusionné**, non déployé.

## Master 4K de l’accueil — 22 novembre 2026 (PR brouillon #52, non déployé)
- Guillaume : « La 4K me va : fais-la intégrer sur la page d'accueil (sans mise en ligne) ». Les points 3 et 15 de l’audit sont donc faits ici ; le point 14 (textes du moteur) reste hors de cette PR.
- Le hero lit le master validé 3840×2160, servi en AVIF, WebP et JPEG de repli (640 à 1920). Le JPEG 4K brut n’est pas une ressource de la page. Favicon 16 et 32, apple-touch 180 et image de partage 1200×630 en sont dérivés. `commerce-model.mjs` et les fichiers du moteur 3D ne changent pas.
- Rien n’est publié : la PR reste un brouillon.

## On ne parle pas de taille — 22 novembre 2026 (PR brouillon #52)
- Guillaume : « On ne parle pas de taille ». La statistique « 7,5 M / Longueur simulée de la galerie » devient « 2 / Visites, libre et guidée ». La visite guidée et le mode libre sont bien les deux modes du dock (`museum-v5.js`, non modifié).
- Les distances 15 à 75 m de la grille 3D et les cinq formats de cadres restent. Les mentions de longueur du lieu ont été retirées des textes d’accueil.

## Pièce d’origine, essai marbre en temps réel — 23 novembre 2026 (brouillon, non fusionné, non déployé)
- Demande de Guillaume : améliorer la pièce d’origine avec le look de la direction 4K, en version de test, fonctionnelle et soignée. Pas de panorama 360° (la PR #53 reste abandonnée). Pas de Blender ni de rendu hors ligne.
- La salle procédurale de `engine3d.js` garde la même longueur, le même pas de 3,50 m, les mêmes baies et les mêmes positions d’œuvres le long des murs. Visite libre, visite guidée, cadres, places d’allée, deux joysticks, zoom, secours `walk.js` et commerce en démonstration restent.
- Le rendu d’essai est derrière `enabled` dans `empty-museum/origin-room-look.js`. `false` rend le calcaire et les cadres précédents. Le marbre est un shader procédural (veines en coordonnées monde, sans image répétée). L’or est un PBR métallique (metalness 1, rugosité 0,32) éclairé par l’environnement déjà présent. Le sol miroir est un `Reflector` basse résolution (512 bureau, 256 mobile, un passage sur deux au mobile) fondu avec la distance. Le plafond central s’ouvre sur un ciel procédural. Aucune texture tierce n’est téléchargée.
- Les cadres sont plaqués à 1,5 cm du mur structurel, orientés vers l’allée. Le test `empty-museum/tests/flush-frames.test.mjs` vérifie les 4 baies partenaires et les 116 cadres, ainsi que le dégagement des pilastres.
- La barre de progression ne montre plus la longueur en mètres (`engine3d.js` et `walk.js`). Le curseur de position reste. Exemple attendu avec le stock de démo : « 6 CRÉATIONS · 114 PLACES LIBRES ».
- État : **proposé** dans une PR brouillon. Ni fusionné, ni déployé. La validation visuelle de Guillaume et une mesure sur téléphone réel restent ouvertes. Les prix restent des prix de démonstration.

## Second essai, salle plus construite — 27 novembre 2026 (même PR brouillon #54, non fusionné, non déployé)
- Guillaume : « je veux quelque chose de bien. Une vraie salle » et « que ça fonctionne », y compris le déplacement libre. Toujours un essai, pas une mise en ligne.
- Le déplacement libre (clavier, souris, deux joysticks) glisse contre les murs, les pilastres, les banquettes, les socles d’allée et les cadres. On ne traverse pas ces volumes et on peut revenir dans l’allée. La visite guidée s’arrête à la position courante.
- La coque (murs, plinthes, corniche, rails), les pilastres à base et chapiteau, les banquettes et les cadres vides sont fusionnés ou instanciés. Le miroir planaire (1024 px, environ 36 %) n’est calculé que sur ordinateur. Le mobile utilise l’environnement, ratio de pixels ≤ 1,25.
- Le marbre reste un shader procédural (veines diagonales). Pas de texture payante. Les veines ne sont pas encore un marbre de Carrare ramifié, et le reflet du sol ne renvoie pas les cadres avec la netteté de la référence.
- État : proposé dans la PR brouillon #54. Ni fusionné, ni déployé.

## Marbre CC0, exposition baissée, reflet — 27 novembre 2026 (même PR #54, non fusionné)
- Guillaume : « Go pour la passe visuelle : vrai marbre, moins d'exposition, reflet au sol ». Rien d’autre ne change : déplacement, collisions, joysticks, visite guidée, clic, instanciation.
- Le marbre procédural est remplacé par Marble012 d’ambientCG (CC0), albédo, normale et rugosité, 2K au bureau et 1K au mobile. Crédit : `empty-museum/assets/marble/CREDITS.md`.
- L’exposition ACES de l’essai passe à 0,72. Le miroir du bureau reste un `Reflector` 1024, plus lisible, et s’efface avec la distance. Le mobile garde l’environnement, sans second passage.
- État : proposé, non fusionné, non déployé.

## Ivoire et reflet latéral — 27 novembre 2026 (même PR #54, non fusionné)
- Guillaume : « Oui il faut être plus proche de la cible ». Passe visuelle seulement. Marble012 (CC0) est conservé, ramené vers l’ivoire `#f3eee6`, veines fines. L’exposition de l’essai est 0,86. Le miroir du bureau atténue le ciel et renforce le reflet près des murs. Le mobile ne prend pas de second passage.
- État : proposé, non fusionné, non déployé.

## Chantier 3D, jalon 1 — kit modelé et marbre blanc — 27 novembre 2026 (nouvelle PR brouillon, non fusionnée, non déployée)
- Guillaume : « Lance le chantier 3D avec de vrais éléments pour coller à la 4K ». Seulement le jalon 1 dans cette branche. Les jalons lumière, sol miroir net et ciel restent en attente d’un feu vert.
- Branche partie de `dbd7479` (`cursor/origin-room-marble-look-be39`). Le drapeau `enabled` de `origin-room-look.js` reste le retour arrière : `false` rend le calcaire précédent. Déplacement libre, collisions, joysticks, zoom, visite guidée, clic, commerce démo et `walk.js` ne sont pas retirés. Les boîtes de collision gardent leurs dimensions.
- `empty-museum/tools/build_kit.py` produit un glTF meshopt : pilastre (base et chapiteau), plinthe moulurée, corniche, panneau de mur en creux (deux largeurs réelles, 4,08 m et 0,92 m), banquette. UV0 pour le marbre, UV2 réservé au bake. Le moteur les instance aux positions actuelles.
- Marble012 est remplacé par Marble019 (ambientCG, CC0), le blanc veiné de gris le plus clair du comparatif. 2K bureau, 1K mobile. Crédit : `empty-museum/assets/marble/CREDITS.md`.
- Le shader du miroir atténue le ciel au centre. La tache blanche à l’entrée reste visible sur les captures : le reflet net des cadres et cette tache restent le jalon 3.
- État : proposé, non fusionné, non déployé. La validation visuelle de Guillaume reste ouverte.

## Chantier 3D, jalon 2 — lumière précalculée et halo chaud — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume : « Oui, lance l'étape 2 : éclairage précalculé et lumière chaude sur les œuvres ». Le jalon 3 (reflet net, cadres ouvragés) n’est pas commencé.
- `empty-museum/tools/bake_kit_light.py` refait les pièces du kit et cuit, en quelques échantillons Cycles, une atlas WebP sur UV2 : occlusion de contact au pied des volumes et lumière douce venant du dessus. 1024 au bureau, 512 au mobile. Le drapeau `enabled` reste le retour arrière.
- Un halo chaud instancié éclaire le marbre au-dessus de chaque cadre. Sur mobile, le titre 3D et la ligne d’aide ne se superposent plus au bandeau.
- État : proposé, non fusionné, non déployé. Le jalon 3 suit dans la même PR.

## Chantier 3D, jalon 3 — reflet net et tache d’entrée — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume : « Oui, lance l'étape 3 : reflet net au sol, zone blanche supprimée et titre mobile corrigé ». Le jalon 4 n’est pas commencé.
- Au bureau, le miroir planaire est fort près des murs et s’efface avec la distance. L’ouverture du plafond et le ciel en sont exclus. Le marbre du centre d’allée est un peu plus sombre pour ne plus brûler. Sur mobile, un reflet faux instancié remplace le second passage.
- L’inscription 3D du portail est cachée sur mobile, le bandeau la porte déjà. L’or des cadres est un peu plus chaud, sans appel de dessin en plus.
- État : proposé, non fusionné, non déployé.

## Plus blanc, veines plus fines — 3 décembre 2026 (même PR brouillon #58, non fusionnée, non déployée)
- L’exposition du bureau remonte. Le haut des murs et le dessous de la corniche sont éclairés. Le ciel est tiré vers le blanc et le faisceau descend au centre jusqu’au sol, sans sortir sur les murs. Les veines du marbre sont plus fines et moins contrastées. Le sol du téléphone réfléchit l’environnement, sans second rendu.
- État : proposé, non fusionné, non déployé.

## Lumière laiteuse et pilastres — 3 décembre 2026 (même PR brouillon #58, non fusionnée, non déployée)
- Le ciel Sunflowers est voilé vers le blanc, avec un faisceau doux qui s’arrête au-dessus des murs. Les caissons sombres restent absents. Des pilastres en saillie rythment l’entrée. La grille de joints du marbre est presque effacée. Le miroir du sol est plus fort au bureau.
- État : proposé, non fusionné, non déployé.

## Vers la 4K — 3 décembre 2026 (même PR brouillon #58, non fusionnée, non déployée)
- Les caissons sombres le long de l’ouverture ne sont plus posés : leurs faces vers le bas lisaient comme des barres noires. Les cloisons ont une plinthe de 30 cm et une corniche saillante de 19 cm, avec un trait d’ombre cuit sous chaque moulure. Le téléphone vise R−B 15–18 et une luminance 195–205. Le ciel Sunflowers 2K et l’ouverture dégagée restent.
- État : proposé, non fusionné, non déployé.

## Cloisons lisibles et mobile crème — 28 novembre 2026 (nouvelle PR brouillon, non fusionnée, non déployée)
- Partant de `main` `ba2f460` (PR #57 fusionnée). Les cloisons ont une plinthe de 28 cm, un encadrement en deux ressauts et une corniche saillante de 18 cm. Une ombre cuite dans les couleurs de sommet marque les creux. Le téléphone vise un blanc crème (luminance 190–210, R−B 12–18) et charge le ciel Sunflowers en 2K. L’ouverture reste libre.
- État : proposé, non fusionné, non déployé.

## Mobile allégé et cloisons modélisées — 28 novembre 2026 (PR #57, fusionnée dans main `ba2f460`)
- Partant de `main` `7cc300f` (j21 fusionnée). Le téléphone suit le même rendu que l’ordinateur : ciel Sunflowers, mêmes matériaux, textures 1K, une seule cloison, pas de miroir planaire. Les cloisons et la corniche du plafond viennent de `tools/build_partitions.py` (GLB), marbre Marble019. L’ouverture du ciel est libre : plus de barre blanche en travers. Le plafond plat cuit de l’entrée est masqué. Le filet doré au sol n’est plus posé.
- État : proposé, non fusionné, non déployé.

## Bureau j20, téléphone j16 — 28 novembre 2026 (PR #56, fusionnée dans main `7cc300f`, non redéployée par cet agent)

- Étape 1 seulement. L’ordinateur garde le ciel Sunflowers, les panneaux partenaires discrets, les bandeaux fins, la lumière chaude et les cloisons de 0,50 m. Le téléphone reprend le rendu de `main` `6c6c18c` : Kloofendal 38d, exposition 0,76, cloisons de 0,16 m, lumière et panneaux de j16. La refonte du téléphone et des cloisons n’est pas commencée.
- État : proposé, non fusionné, non déployé.

## Cloisons, ciel et mobile — 28 novembre 2026 (nouvelle PR brouillon, non fusionnée, non déployée)
- Partant de `main` `6c6c18c`. Les murs entre les travées font 0,50 m de marbre Marble019, avec plinthe, encadrement de porte, cordon et corniche en saillie, dans un seul maillage instancié. La collision reprend le débord de la plinthe. Le téléphone vise un blanc chaud (luminance autour de 185–210, R−B autour de 8–18) par la lumière et un léger décalage de l’albédo, sans teinte sable. Le ciel affiché est Sunflowers Pure Sky (CC0, Sergej Majboroda / Jarod Guest), longitude sur les gros cumulus. Les cartes de volume devant la photo sont coupées : elles faisaient une tache. Les bandes de plafond sont plus étroites. Les panneaux partenaires sont plus petits et plus clairs. Rien n’est fusionné ni déployé.
- État : proposé, non fusionné, non déployé.

## Vrais cumulus et mobile plus lumineux — 28 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Le ciel de l’ouverture est Kloofendal 38d (CC0), bleu avec des cumulus, plus des masses blanches à dessous gris-bleu. Le mobile est un peu plus clair et plus chaud (exposition 0,76). Pas de rochers. Le compteur ne change pas.
- État : proposé, non fusionné, non déployé.

## Ouverture moins brûlée, sans rochers — 28 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Les sept instances de Boulder 01 sont retirées, ainsi que le fichier et son crédit. Le plafond cuit de l’entrée, qui formait une bande beige granuleuse en regardant en haut, est un plâtre blanc uni dans cet essai. Le rayon est plus faible pour que le ciel et les nuages restent lisibles. Le mobile est un peu moins exposé (0,72). Le compteur et les panneaux partenaires ne changent pas.
- État : proposé, non fusionné, non déployé.

## Plafond, nuages, tableaux nets, rocher CC0 — 28 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Dernière des trois passes. Le dessous des bandes de plafond, près de l’ouverture, reçoit une lumière d’ambiance venue du ciel : il ne reste pas gris. Les cumulus sont plus denses et plus blancs, et le rayon diffus est plus lisible. Nuages, rayon et rochers restent hors du miroir.
- Les tableaux du domaine public passent à environ 1600 px au bureau et 768 px au mobile, avec mipmaps et filtrage anisotrope. Le compteur et le clic pour exposer ne changent pas. Les panneaux « The Partner Collection » non plus.
- Sept instances d’un seul scan CC0 Poly Haven (`boulder_01`, Rico Cilliers), maillage réduit, au bureau seulement. Le mobile ne le charge pas. Crédit : `assets/rocks/CREDITS.md`.
- Le test de visite guidée attend que la scène soit prête et que la visite soit vraiment lancée, puis exige toujours que la caméra avance de 0,2 m.
- État : proposé, non fusionné, non déployé.

## Huiles plus lisibles, sans rochers — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Deuxième passe. Les cadres libres du hall montrent des huiles plus sombres, sans mapping de tons. Les rochers flottants sont retirés : ils ne lisaient pas comme du marbre. Le téléphone est un peu plus clair. Le plafond autour de l’ouverture aussi. Le compteur et le clic pour exposer ne changent pas.
- État : proposé, non fusionné, non déployé.

## Affichage des cadres libres — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume autorise trois passes. Celle-ci pose une image du domaine public devant les cadres libres du hall, sans changer le compteur « 114 PLACES LIBRES » ni le clic pour exposer. Le mur du fond reprend Marble019. Le plafond est un peu plus large. Les spots chauds sont baissés. Cinq rochers blancs flottent au bureau seulement.
- État : proposé, non fusionné, non déployé.

## Grand hall d'entrée — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume : « Oui, réorganise les emplacements dans les salles suivantes et fais le grand hall d'entrée comme la 4K ». Le hall d'entrée tient trois travées, avec un mur de fond éclairé, une porte sur le côté et un tableau au centre. Douze cadres d'origine y sont répartis (deux ou trois par travée et par côté, plus les deux grands de la première travée). Les autres gardent leur identifiant et continuent dans les salles derrière. Les 120 emplacements et les 12 tableaux ajoutés restent. Le socle S01 passe à gauche du hall pour laisser la porte libre.
- État : proposé, non fusionné, non déployé.

## Marbre réel et tableaux sur les murs du fond — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume : « On pousse encore ». Les dalles du fond prennent le même Marble019 que les murs latéraux, en coordonnées monde, avec des joints clairs. Les douze cadres ajoutés montrent des tableaux du domaine public (crédit `assets/paintings/CREDITS.md`). Les 120 emplacements d’origine ne bougent pas.
- État : proposé, non fusionné, non déployé.

## Mobile, dalles du fond et plafond — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume : « Go : mobile réparé, murs du fond avec dalles et œuvre, plafond lumineux ». L’exposition mobile de l’essai baisse, les ombres mobiles de cet essai sont coupées, et le téléphone ne dessine que le premier mur de l’enfilade. Les 120 cadres du commerce restent. Chaque mur du fond gagne des dalles en relief et un cadre en plus, testé à part. Le dessous du plafond est éclairci.
- État : proposé, non fusionné, non déployé.

## Salles fermées, dalles et sol uniforme — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume : « Go : vraie salle avec mur du fond, murs en grandes dalles de marbre blanc, sol uniforme et nuages corrigés ». Les 120 cadres restent à leur place. La salle est une enfilade : un mur éclairé avec une porte tous les trois travées environ, le premier à 10,85 m (seul intervalle libre avant la sculpture d’allée). Le marbre Marble019 (CC0) est éclairci, veines plus larges, joints de dalles d’environ 1,5 × 3 m. Le sol n’a plus de bande grise ; le reflet est basse résolution. Les nuages sont coupés aux bords de l’ouverture.
- État : proposé, non fusionné, non déployé.

## Nuages en volume — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume : « Pas encore, lance d'abord les nuages en volume 3D ». Devant la photo CC0, des sprites de cumulus (bruit, un seul appel instancié) occupent l’ouverture à plusieurs profondeurs. Le mobile en a moins. Ils sont exclus du miroir, comme le dôme et le rayon.
- État : proposé, non fusionné, non déployé.

## Ciel plus clair et titre 3D retiré — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume : « Oui encore mieux allez ». Même ciel CC0 Kloofendal, éclairci et désaturé pour que l’ouverture soit un cumulus blanc plutôt qu’une bande bleue. Le rayon est plus large et plus diffus. L’inscription 3D « THE UNREAL MUSEUM » (portail et panneau flottant) est cachée dans cet essai, y compris dans le miroir, parce qu’elle se lisait à l’envers. Le titre HTML reste.
- État : proposé, non fusionné, non déployé.

## Ciel CC0 dans l’ouverture — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume : « Avant la mise en ligne, fais le vrai ciel nuageux dans l'ouverture ». Seul le ciel change.
- L’ouverture lit Kloofendal 48d Partly Cloudy (Pure Sky) de Poly Haven, CC0, 2K au bureau et 1K au mobile. Crédit : `empty-museum/assets/sky/CREDITS.md`. Le rayon est quelques cartes additives sous la fente, exclues du miroir du sol avec le dôme.
- État : proposé, non fusionné, non déployé.

## Chantier 3D, jalon 4 — cadres, ciel et bande d’allée — 27 novembre 2026 (même PR brouillon #55, non fusionné, non déployé)
- Guillaume : « Oui, lance l'étape 4 : cadres ornementés, ciel nuageux avec rayon de lumière, bande centrale lissée et titre mobile corrigé ». Dernier jalon de cet essai. Rien n’est fusionné ni déployé.
- `empty-museum/tools/build_frames.py` produit une baguette sculptée et un coin à feuilles, instanciés sur les cadres existants. Le clic sur l’œuvre reste. Le ciel est un cumulus procédural (voir `assets/sky/CREDITS.md`) avec un rayon additif. La jonction entre l’allée mate et le miroir est un dégradé. Sur mobile, le second titre flottant est caché.
- État : proposé, non fusionné, non déployé.

## Chantier 3D, j26 — lumière laiteuse, veines fines, sol du téléphone — 3 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Guillaume, après la j25 : « Yes on continue faut que ce soit identique ». Même branche `cursor/chantier-3d-j23-be39`, même PR brouillon, `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Le compteur reste « 6 CRÉATIONS · 114 PLACES LIBRES ».
- La lumière du haut est un faisceau étroit dans l’ouverture, plus un ciel Sunflowers voilé vers le blanc. Le mur du fond ne doit plus porter le disque blanc. Le marbre Marble019 est répété plus fin (échelle 2,05) et les veines sombres sont ramenées vers un gris clair. Le téléphone pose le tableau du fond et huit cadres proches à plat sur le sol, sans second rendu de la scène. Le miroir planaire du bureau reste.
- État : proposé, non fusionné, non déployé. Les mesures de la capture du dernier commit sont dans les artefacts de la j26, pas une preuve de mise en ligne.

## Chantier 3D, j27 — Carrare, miroir continu, colonne — 3 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Guillaume, après la j26 : le marbre lisait comme du plâtre beige, et les reflets du téléphone étaient des cartes posées dans l’allée. Même branche, par-dessus `bc5ff6a`. `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Le compteur reste « 6 CRÉATIONS · 114 PLACES LIBRES ».
- Le marbre reprend le dessin de Marble019, en diagonale, fond blanc et veines grises. Les cartes au sol sont retirées. Sur téléphone, la salle (coque, kit, pilastres, tableau du fond, cadres instanciés) est dupliquée sous la dalle, qui est semi-transparente. Pas de second rendu. Le bureau garde le miroir planaire. Une colonne laiteuse tient le centre, du sol à l’ouverture.
- État : proposé, non fusionné, non déployé. Les mesures sont dans les artefacts de la j27, pas une preuve de mise en ligne.

## Chantier 3D, j28 — Carrare Marble005, sol poli, halos — 3 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Même branche, par-dessus `c4febae`. `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Le compteur reste « 6 CRÉATIONS · 114 PLACES LIBRES ». Les cadres crème vides restent.
- Le marbre chargé est Marble005 (ambientCG, CC0), blanc à veines grises, à grande échelle. Les pilastres utilisent le même marbre. Le sol du bureau mélange ce marbre, des joints discrets et un reflet d’environ 30 à 44 %, un peu flou. Le carré gris de l’emplacement d’allée vide n’est plus dessiné ; l’emplacement reste cliquable. Les halos sont un dégradé chaud le long du cadre, plus une tache additive. La colonne de lumière reste, plus faible en bas. Le miroir du téléphone reprend la coque, les pilastres, le tableau du fond et les cadres, pas chaque panneau du kit sur toute la longueur.
- État : proposé, non fusionné, non déployé. Les mesures sont dans les artefacts de la j28, pas une preuve de mise en ligne.

## Chantier 3D, j29 — miroir allégé, colonne, veines — 4 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Même branche, par-dessus `d59bd6d`. `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Le compteur reste « 6 CRÉATIONS · 114 PLACES LIBRES ».
- La visite guidée mobile n’avançait pas en CI parce que le miroir copiait la coque entière et que le shader échantillonnait la normale détaillée de Marble005 sous un sol transparent sur toute la longueur. Le miroir du téléphone ne reprend plus que le premier hall. Les copies ne sont pas des obstacles. `tests/origin-kit.test.mjs` n’est pas modifié dans cette passe ; le renommage marble019 → marble005 date de la j28.
- État : proposé, non fusionné, non déployé. Les mesures sont dans les artefacts de la j29, pas une preuve de mise en ligne.

## Chantier 3D, j31 — cônes chauds cuits sur les murs — 4 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Même branche, par-dessus `951ba2a`. `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Le compteur reste « 6 CRÉATIONS · 114 PLACES LIBRES ».
- Seuls les murs du premier hall changent. `tools/bake_hall_walls.py` cuit dans Cycles les cônes des lampes-tableau et l’occlusion douce aux angles haut et bas. La texture est multipliée sur le marbre des murs, pas sur le sol. Les cartes grises des halos sont retirées dans ce hall et restent au-delà de la cloison. Le reflet mobile, la colonne et le sol de la j29 ne sont pas repris.
- L’essai j30 (colonne, sol et reflet cuits ensemble) n’a pas été poussé : le reflet redevient une carte et des raies. Cette passe ne garde que les cônes. Le push de `35b10d4` n’a ouvert aucun workflow ; un commit vide, `d78b870`, non plus.
- État : proposé, non fusionné, non déployé. Les mesures sont dans les artefacts de la j31, pas une preuve de mise en ligne.

## Chantier 3D, j32 — effets lourds seulement au bureau — 4 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Guillaume : les effets lourds sont pour l’ordinateur, le téléphone garde la j31. Même branche, par-dessus `19d0fec`. `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Le compteur reste « 6 CRÉATIONS · 114 PLACES LIBRES ». Aucun test n’est modifié.
- Sur ordinateur : un puits de lumière en plus de la colonne de la j31, des rochers modélisés par `tools/build_float_rocks.py` dans l’ouverture (hors de portée, pas des obstacles), et un miroir planaire plus net (512×256). Le téléphone ne crée pas ces mailles. Le marbre reste celui de la j31 : un filet diagonal de plus allongeait le premier rendu au-delà du délai de la CI, sans produire les longs filets de la cible.
- État : proposé, non fusionné, non déployé. Les mesures sont dans les artefacts de la j32, pas une preuve de mise en ligne.

## Chantier 3D, j33 — vrais rochers et halo au sol, bureau seulement — 4 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Même branche, par-dessus `73469ae`. `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Aucun test n’est modifié. Le téléphone ne construit pas ces mailles.
- Les galets sont remplacés par deux scans CC0 Poly Haven (`boulder_01`, `rock_09`), instanciés en deux mailles, gris clair et texturés, de 1,2 à 3,6 m. Treize rochers, répartis en hauteur dans l’axe de l’allée, hors de portée, sans collision. Ils ne se chargent qu’après le contrôle d’entrée, pour rester dans le délai de la CI. Deux soffites laissent une fente large au centre, le ciel reste dans l’allée. Le halo au sol est plus clair ; le puits additif reste faible pour ne pas saturer. Le miroir de la j32 reste.
- État : proposé, non fusionné, non déployé. Les mesures sont dans les artefacts de la j33, pas une preuve de mise en ligne.

## Chantier 3D, j34 — halo doux, rochers gris dans la fente — 4 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Même branche, par-dessus `9be6256`. `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Aucun test n’est modifié. Le téléphone ne construit pas ces mailles.
- Le disque au sol devient un dégradé sans bord, allongé dans l’axe. Le voile de la colonne est un peu plus présent vers le sol et s’éteint avant le ciel. L’albédo des deux scans est désaturé et refroidi ; normales et rugosité d’origine. Les rochers sont remontés dans la fente, plus loin dans l’axe. Ils apparaissent toujours après le contrôle d’entrée. Le miroir de la j32 reste.
- État : proposé, non fusionné, non déployé. Les mesures sont dans les artefacts de la j34, pas une preuve de mise en ligne.

## Chantier 3D, j35 — nuée de rochers et puits large — 4 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Guillaume : plus de rochers et un grand puits de lumière, plus blanc. Même branche, par-dessus `8d3a06d`. `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Aucun test n’est modifié. Le téléphone ne construit pas ces mailles et garde le ciel de la j34.
- Vingt-quatre rochers, deux mailles instanciées, tailles et hauteurs variées, plusieurs grands près de l’entrée. Les soffites ne couvrent plus que le haut des murs. Le ciel du bureau est un blanc laiteux plafonné. Le faisceau étroit partagé est caché au bureau. Les rochers apparaissent toujours après le contrôle d’entrée. Le miroir de la j32 reste.
- État : proposé, non fusionné, non déployé. Les mesures sont dans les artefacts de la j35, pas une preuve de mise en ligne.

## Chantier 3D, j36 — nuée descendue et flaque au sol — 4 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Guillaume : continuer jusqu’à ce que ce soit proche de la cible. Même branche, par-dessus `0123388`. `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Aucun test n’est modifié. Le téléphone ne construit pas ces mailles.
- Les rochers sont plus bas et plus écartés dans le cadrage d’entrée, toujours au-dessus de la tête, sans collision. Une flaque douce est au sol sous le puits. Une version plus marquée brûlait des pixels : celle qui reste n’en a pas dans le puits ni dans la colonne. Les rochers apparaissent toujours après le contrôle d’entrée. Le miroir de la j32 reste.
- État : proposé, non fusionné, non déployé. Les mesures sont dans les artefacts de la j36, pas une preuve de mise en ligne.

## Chantier 3D, j37 — veines plus grandes, rochers pâles — 4 décembre 2026 (PR brouillon #58, non fusionnée, non déployée)
- Même branche, par-dessus `2540f06`. `enabled` reste le retour arrière. Rien n’est fusionné ni déployé. Aucun test n’est modifié. Le téléphone garde l’échelle de marbre précédente.
- Sur les murs du bureau, Marble005 est posé en une grande dalle. Les rochers sont plus pâles, le brouillard du bureau les éclaircit avec la distance, et quelques-uns sont plus bas, toujours au-dessus de la tête. Le voile de colonne a été retiré : trop faible il ne se lisait pas, un cran au-dessus il brûlait. Le miroir de la j32 reste.
- État : proposé, non fusionné, non déployé. Les mesures sont dans les artefacts de la j37, pas une preuve de mise en ligne.
- 4 décembre 2026 : Guillaume arrête après la j41. `empty-museum` est revenu à la j37 (`46ea1a3`). Rien n’est fusionné ni déployé.

## Éclairage des œuvres — 5 décembre 2026 (brouillon, non fusionné, non déployé)
- Guillaume demande d’enchaîner les améliorations du rendu. Les rochers et le marbre restent ceux de la j37. Base `f9d1296`.
- Au bureau, un cône chaud d’environ 3000 K, texture originale `assets/lights/frame-pool.png`, est instancié une fois pour tous les cadres. Il part du rail au-dessus du cadre, s’adoucit vers le haut et s’éteint avant le bord du quad. Le téléphone garde ses cartes déjà présentes : une maille de plus lui coûterait un appel de dessin.
- La première flaque ovale se lisait à peine depuis l’entrée. Le cône repris est plus chaud et visible ; son sommet est baissé pour ne pas brûler le mur.
- 5 décembre 2026 : le cône seul ne se voyait pas, les murs étant déjà trop clairs. La branche reprend `4372e0d` (hero de l’accueil). Au bureau, le marbre loin des cadres descend d’environ 10 %, un peu plus vers le haut du mur, et le cône chaud reste au-dessus de chaque cadre. Le puits, les rochers et le téléphone ne changent pas. Les requêtes de cache du hero et du moteur sont toutes les deux gardées.
- État : proposé, non fusionné, non déployé. Les captures ne sont pas dans le dépôt.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `8d5f417`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Sol poli — 5 décembre 2026 (brouillon, non fusionné, non déployé)
- Guillaume accepte le hall plus sombre. Le sol du bureau était un miroir trop net. Cette passe part du head d’éclairage qui inclut `e8ba2e5`.
- Au bureau, le reflet du sol suit l’angle : faible sous les pieds, plus présent en regardant le long de la salle, un peu flou, et plus doux au loin. Le marbre du sol est un peu plus bas. Les veines ne changent pas. Le téléphone ne construit pas ce miroir.
- État : proposé, non fusionné, non déployé. Les captures ne sont pas dans le dépôt. Dépend de la PR #60.

## Visite publique — l’overlay avant le moteur — 5 décembre 2026 (fusionné dans main, non redéployé par cette note)
- Le contrôle du site en ligne a échoué au bureau juste après la fusion de la j37 : `#walkOverlay` n’était pas vu en 12 s, sans erreur console, alors que le téléphone passait. L’historique des runs « site health » n’avait pas cet échec avant ce merge.
- `engine-loader.js` affiche l’overlay et la coque de navigation, puis laisse le thread respirer, avant d’évaluer `engine3d.js`. Le rendu final, le téléphone et les tests ne changent pas.
- État : proposé, non fusionné, non déployé.

## Hero plein cadre — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Guillaume a demandé d’améliorer le design de l’accueil et d’enchaîner les mises à jour. Cette passe ne change que le cadrage du hero.
- L’image montre le ciel, les blocs de marbre et le sol miroir : `clamp(440px, 64svh, 620px)` au bureau et à la tablette, `min(46svh, 400px)` sur mobile. La légende est conservée, en texte clair sur un fond sombre. Le bandeau DÉMO, la marque ™ et les textes ne changent pas. Aucun prix, aucun fichier du moteur 3D, aucun test.
- État : **Hero plein cadre, PR brouillon, rien de fusionné/déployé tant que non validé.**
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `4372e0d`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Les trois matières en images — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Guillaume a demandé d’enchaîner les mises à jour de design. Cette passe, la n°2, part de `main` `4372e0d` (hero plein cadre déjà fusionné). Elle ne change que le manifeste des trois matières.
- Chaque `li` de `ul.um-materials` garde son titre et son texte, et reçoit une vignette 4:5 recadrée du master 4K validé : un pan de mur de marbre veiné, le ciel avec les blocs flottants, un cadre doré de près. Fichiers AVIF et WebP en 480 et 960, chacun au plus 40 Ko, plus un JPEG de repli, dans `assets/direction/matiere-marbre|ciel|or.*`. Le JPEG 4K brut n’est pas dans le dépôt.
- Balises `picture`, `loading="lazy"`, `decoding="async"`, largeur et hauteur explicites. Coins doux, fin filet or, ombre légère. Sur mobile, les trois entrées s’empilent. Le bandeau DÉMO, la marque ™, les prix du simulateur et le texte moteur « 114 PLACES LIBRES » ne changent pas. Aucun fichier du moteur 3D, aucun test, aucun paiement.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `e8ba2e5`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Tarifs lisibles sur mobile — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `e8ba2e5` (matières déjà fusionnées). Sous 640 px, chaque ligne de `#wall-price-table` et de `#aisle-price-table` devient une carte : étiquette et montant. Mêmes lignes, mêmes textes, même ordre, mêmes prix du simulateur `commerce-model.mjs`. À partir de 640 px, le tableau ne change pas.
- Le CSS est un bloc à part, après celui des matières, dans `entree-premium.css`. Seul le `?v=` de cette feuille passe à `20261205prix`. Aucun fichier du moteur 3D, aucun test, aucun paiement.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `3d5a9e6`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Typographie et rythme de l’accueil — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `3d5a9e6` (cartes de tarifs déjà fusionnées). Cette passe, la n°4, ne change que la typographie et le rythme vertical de l’accueil.
- Corps de lecture à 16 px au minimum, interligne autour de 1,6, mesure plafonnée entre 60 et 72 caractères quand la colonne le permet. Chapeau mobile à 22 px. Titres sur une échelle fluide. Écarts réguliers entre surtitre, titre, texte et boutons. Espacement de section `clamp(72px, 8vw, 128px)`.
- Le CSS est un bloc à part, après les matières et les cartes de tarifs, dans `entree-premium.css`. Les cartes sous 640 px restent des cartes. Seul le `?v=` de cette feuille passe à `20261205typo`. Aucun texte, aucun prix, aucun fichier du moteur 3D, aucun test, aucun paiement.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `7204102`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Boutons et apparitions — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `7204102` (typographie déjà fusionnée), puis rebasée sur `main` `8d5f417` (éclairage des œuvres). Les deux changements restent. Cette passe, la n°5, ne change que les boutons de l’accueil et une apparition douce des sections.
- Primaire or (`#c6a35a`, texte encre), secondaire en filet. Survol, appui, anneau de focus clavier. Transitions 200 ms. Cible tactile déjà au moins 44 px. Le corps des boutons et les écarts du n°4 restent. Les cartes de tarifs sous 640 px ne sont pas reprises.
- Les sections sous le hero fondent et montent de 12 px au défilement, seulement si JavaScript pose `html.um-reveal` et que le mouvement est accepté. Sans script, ou avec `prefers-reduced-motion: reduce`, le contenu reste visible, sans animation. Le hero n’est pas masqué. Pas de décalage de mise en page.
- Le CSS est un bloc à part, après la typographie, dans `entree-premium.css`. Seul le `?v=` de cette feuille passe à `20261205boutons`. `engine-loader.js?v=20261205shade` reste celui de `main`. Un court script inline dans `index.html`. Aucun texte, aucun prix, aucun fichier du moteur 3D, aucun test, aucun paiement.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `4b23f55`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante. `main` est ensuite à `ed488bd` (sol poli), puis `426cc27` (galerie physique).

## Galerie physique robuste — 5 décembre 2026 (brouillon, non fusionné, non déployé)
- Le contrôle d’architecture au bureau a expiré en attendant `museumArchitecture=physical-v3`. Ce drapeau n’est écrit qu’après `addPhysicalGalleryV3`. Si la fonction lève, l’ancien `catch` ne l’écrivait pas, alors que la visite démarre quand même.
- Au bureau, si le GPU refuse le dessin instancié, les dalles et l’ombre des baies deviennent un seul maillage fusionné. Quand l’instancing fonctionne, les mailles restent les mêmes. Le téléphone ne passe pas par ce contrôle.
- Le premier rendu logiciel bloque le fil assez longtemps pour que le contrôle ne lise pas le drapeau, déjà écrit. La visite laisse donc un court tour de boucle avant cette image.
- État : proposé, non fusionné, non déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `426cc27`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Pages secondaires dans la direction de l’accueil — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Écrite sur `main` `ed488bd`, puis rebasée sur `main` `426cc27`. Série v3, passe n°1 seulement : `commerce-configurator.html` et `3d.html` reprennent le marbre, l’or `#c6a35a`, l’encre et les polices de l’accueil (Cormorant Garamond et Inter, déjà auto-hébergées, SIL OFL).
- Le CSS est un second bloc commenté, après la feuille d’origine, qui n’est pas réécrite. Veinage : le même SVG généré que `entree-premium.css`. Le relais `3d.html` n’ajoute pas d’image, seulement un dégradé CSS. Aucune image tierce.
- Textes, prix, champs, onglets, grilles et le lien `?visit=immersive` restent. Le script de redirection de `3d.html` reste. `commerce-model.mjs` n’est pas modifié. Compteur « 114 PLACES LIBRES », marque ™, labels DÉMO et moteur 3D : inchangés. Les requêtes `engine-loader.js?v=20261205robust` et `engine3d.js?v=20261205robust` restent celles de `main` `426cc27`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `9080184`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

### Inventaire — avant `ed488bd` / après cette passe

| Fonction | Avant | Après |
| --- | --- | --- |
| Accueil `index.html` (navigation, hero, matières, exposer, parcours, offre, tableaux, plafond C01–C03 sans prix, démonstration, final, pied, dialogues, visite, ™, DÉMO) | présent | présent ; cette passe ne le modifie pas. `engine-loader.js?v=20261205robust` reste celui de `main` |
| Compteur moteur « 6 CRÉATIONS · 114 PLACES LIBRES » | dans `engine3d.js` / `walk.js` | inchangé, fichiers non modifiés |
| `3d.html` : titre, phrase, lien `./?visit=immersive`, `location.replace`, canonical | présents | présents |
| Laboratoire : bandeau DÉMONSTRATION LOCALE | présent | présent, même texte |
| Onglets murs / installations 3D / catalogue | présents | présents |
| Découpages 1, 2, 4, 8, 16, grille de cadres, module, mensuel / annuel | présents | présents |
| Prix cadres 4,50 / 9,50 / 19,50 / 34,50 / 59,50 € par mois, annuels du simulateur | présents | présents, mêmes montants |
| Réglages de galerie, enregistrement des tarifs muraux | présents | présents |
| Stations S01–S04, portées 15–75 m, durées 1 jour / 1 semaine / 1 mois, carte, grille premium | présents | présents |
| Export JSON, import JSON, réinitialiser, effacer la démo, réservations locales | présents | présents |
| Modules 1 à 4 non commercialisés | présent | présent |
| Offre mur entier | absente | absente |
| Mention de longueur du lieu hors textes déjà dans le laboratoire et hors distances 15–75 m | absente de l’accueil | aucune mention ajoutée |
| Manquants | 0 | 0 |
| Cassés | 0 | 0 |

### Améliorations proposées, non commencées
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `9080184`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## En-tête mobile lisible — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `9080184` (passe n°1 déjà fusionnée). Série v3, passe n°2 : sous 640 px l’en-tête de l’accueil passe sur deux lignes. Le mot-marque est à 15 px (14 px sous 400 px), le bouton « Entrer dans le musée » à 12 px. Le menu reste. Au-dessus de 640 px, l’en-tête ne change pas.
- Le CSS est un bloc à part, à la fin de `entree-premium.css`. Seul le `?v=` de cette feuille passe à `20261205entete`. `engine-loader.js?v=20261205robust` reste celui de `main`. Aucun texte, aucun prix, aucun fichier du moteur 3D, aucun test.
- Dans le même brouillon, commit à part : la ligne `#wallSelection` (« Normal · module 001 · emplacement 1 ») repasse en Inter 16 px, graisse 600, encre sur le panneau ivoire. Le texte et la logique ne changent pas.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `a9279a4`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Cadres des quatre types d’œuvres — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `a9279a4`. Série v3, passe n°3 : chaque type d’œuvre de la section I reçoit un cadre dessiné en CSS (filet or, marie-louise, motif en dégradés). Création maison, aucune image tierce. Les textes restent : chiffres I à IV, « Sur un mur », « Dans l’allée », les quatre titres et les quatre phrases.
- Le CSS est un bloc à part, à la fin de `entree-premium.css`. Seul le `?v=` de cette feuille passe à `20261205cadres`. `engine-loader.js?v=20261205robust` reste celui de `main`. Aucun prix, aucun fichier du moteur 3D, aucun test.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `054ba98`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Visite guidée et temps réel — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Le contrôle du site sur `main` `054ba98` a échoué au bureau : `tourCameraZ` n’avait pas gagné 0,2 m en 20 s après le départ de la visite guidée. Le musée était prêt, sans erreur. Le téléphone passait.
- La visite n’avance que dans `tick`, et `tick` n’est rappelé qu’après `renderer.render`. Sur SwiftShader cette image bloque le fil plus longtemps que les 20 s. Le délai de 250 ms de la galerie robuste n’est pas en cause : l’échec est 35 s après que le musée est prêt. Il reste en place, drapeau et compteur avant la première image.
- Sur une machine rapide, une image dure moins de 50 ms et la courbe d’approche est inchangée. Après une image de plus d’une seconde, la visite rattrape au plus 0,45 s, par pas qui respectent les murs, et les images suivantes de la visite guidée ne redessinent pas tant que l’approche n’est pas finie, pour que `tourCameraZ` soit lisible. La chaîne du moteur passe à `20261205visite`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `f4ea4f9`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Finitions — 5 décembre 2026 (PR brouillon #69, non fusionnée, non déployée)
- Partant de `main` `ed488bd`, repris ensuite sur `main` `426cc27`, `9080184`, `054ba98` et `f4ea4f9`. Bureau seulement. Les bancs et la plinthe corrigée restent, avec la visite guidée au temps réel.
- La corniche blanche d’origine et son profil restent, avec une ombre de contact douce. La plinthe est une extrusion continue de marbre plus sombre, décalée du mur, avec un seul chanfrein. Les bancs, environ 1,60 × 0,50 × 0,45 m, ont une assise en noyer fumé CC0 et un piétement de marbre. Crédits : `assets/finishes/CREDITS.md`.
- Les bancs sont instanciés avec le repli déjà exporté par `physical-gallery-v3.js`. Le téléphone ne construit pas ces pièces. La chaîne `index.html` → `engine-loader.js` → `engine3d.js` passe à `20261205finitions4`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé. Les captures ne sont pas dans le dépôt.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `2af043c`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Dialogues d’exposition, marbre et or — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `054ba98`. Série v3, passe n°4 : les dialogues `#exhibit`, `#piece`, `#share` et `#floorStudio` sont du HTML de la page. Un bloc CSS en fin de `entree-premium.css` pose le marbre, le filet or, le titre Cormorant et le bouton or. Les scripts, l’ouverture, la fermeture, le focus, Échap et les formulaires ne changent pas.
- Seul le `?v=` de cette feuille passe à `20261205dialogue`. `engine-loader.js?v=20261205finitions4` reste celui de `main`. Prix, compteur « 114 PLACES LIBRES », marque ™ et labels DÉMO restent. Aucun fichier du moteur 3D, aucun test.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `99be5fd`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Piste du mur d’exemples, marbre — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `99be5fd`. Série v3, passe n°5 : une fois le mur d’exemples ouvert, la piste beige (dégradé, quadrillage, bords « Mur d’origine » et « Le mur continue ») reprend le marbre et un filet or. CSS seulement, en fin de `entree-premium.css`. Le veinage est celui déjà défini dans cette feuille.
- Ouverture, défilement, glisser, filtres, focus et textes restent. Seul le `?v=` de cette feuille passe à `20261205nocturne`. `engine-loader.js?v=20261205finitions4` reste celui de `main`. Aucun fichier du moteur 3D, aucun test. Prix, compteur « 114 PLACES LIBRES », marque ™ et labels DÉMO restent.
- Commit à part : la carte « Nocturne » (seule carte texte parmi les six exemples affichés) gardait le poème en Georgia, centré sur le titre, l’auteur et le numéro. Le poème passe en Cormorant, dans le flux, au-dessus du cartouche. Les textes ne changent pas.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `9e40e6e`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Bandeau DÉMO et légende du hero — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `9e40e6e`. Série v3, passe n°6, la dernière : sous 640 px le bandeau « VERSION DÉMONSTRATION » et la légende du hero ne forment plus deux barres serrées. Le bandeau est en marbre, étiquette or, phrase en Inter 16 px. La légende est un encart ivoire à filet or, Inter 15 px. Au-dessus de 640 px, la page ne change pas.
- Textes, menus, liens, prix, marque ™, labels DÉMO et compteur « 114 PLACES LIBRES » restent. Seul le `?v=` de `entree-premium.css` passe à `20261205rythme`. `engine-loader.js?v=20261205finitions4` reste celui de `main`. Aucun fichier du moteur 3D, aucun test.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `d175209`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Série v4 — design et rendu (5 décembre 2026)
Ordre validé, chacune dans sa PR :
1. Grille de cadres du configurateur.
2. Fiche d’œuvre.
5. Bandeau DÉMO au bureau.
4. Plafond.
3. Carte de portée.
Hors série, pour le moteur 3D : le compteur masqué au téléphone, et les cadres vides de la visite.

## Grille de cadres du configurateur — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `d175209`. Série v4, point 1 : dans `commerce-configurator.html`, le plateau `.frame-stage` et les cadres `.slot` quittent le gros filet charbon. Le plateau est ivoire, le filet est or et fin. Le cadre choisi reste plus chaud et plus marqué. Un cadre réservé reste gris.
- Libellés « CADRE N », dimensions, clics, clavier, formats 1, 2, 4, 8 et 16, modules 1 à 4 partenaires, prix et textes ne changent pas. Aucun `?v=` du moteur, aucun test.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `56cc2b8`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Fiche d’œuvre, fond du panneau — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `56cc2b8`. Série v4, point 2 : le panneau `#piece .media` quitte l’aplat beige. Le losange 3D et le texte reposent sur un ivoire au veinage très voilé, avec un filet or. Les images gardent leur propre fond. Taille et cadrage de l’œuvre inchangés.
- Texte, métadonnées, bouton « Partager cette pièce », fermeture et clavier restent. Seul le `?v=` de `entree-premium.css` passe à `20261205fiche`. `engine-loader.js?v=20261205finitions4` reste celui de `main`. `museum-v5.css` et `museum-mobile-v13.css` ne sont pas touchés.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `2854e56`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Bandeau DÉMO au bureau — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `2854e56`. Série v4, point 5 : à partir de 641 px, la phrase du bandeau `.um-demo` quitte l’Arial 12 px. Elle est en Inter 16 px, à côté de l’étiquette « VERSION DÉMONSTRATION » en or, séparées par un filet. Une ligne à 1024, 1280 et 1440. Un second rang seulement en dessous, jamais un troisième.
- Les mots ne changent pas. Sous 640 px, le bandeau de la v3 reste. Seul le `?v=` de `entree-premium.css` passe à `20261205bureau`. `engine-loader.js?v=20261205finitions4` reste celui de `main`. `museum-v5.css` et `museum-mobile-v13.css` ne sont pas touchés.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `8aec5a7`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Compteur visible sur téléphone — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Sur `main` `d175209`, repris ensuite jusqu'à `main` `8aec5a7` (`entree-premium.css?v=20261205bureau`). Sous 760 px, `museum-v5.css` met `.walk-progress strong` en `display:none`. Le texte « 6 CRÉATIONS · 114 PLACES LIBRES » est dans `#walkProgress`, mais invisible.
- Le compteur reprend le traitement de « GALERIE 01 / L’ENTRÉE » : `inline-block`, padding 5 px 9 px, coins de 4 px, fond `rgba(35,35,32,.45)`, texte clair et ombre. 9 px, sur une ligne, dans 180 px. L’en-tête à deux lignes, les joysticks et la pastille de zoom ne changent pas. Au-dessus de 760 px, la feuille ne s’applique pas.
- `museum-mobile-v13.css?v=20261205compteur`. La chaîne `index.html` → `engine-loader.js` → `engine3d.js` passe à `20261205compteur`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé. Les captures ne sont pas dans le dépôt.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `f9605a0`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Fondu d'entrée — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `2af043c`, repris ensuite jusqu'à `main` `f9605a0`. À l’entrée, le bandeau de visite est toujours là tout de suite. La première image part à 22 % de l’exposition réglée. Sur une machine rapide, l’exposition rejoint sa valeur en 0,78 s. Une image lente n’avale pas la rampe : elle n’avance que de 0,12 s. `prefers-reduced-motion: reduce` laisse l’exposition finale dès la première image. Si les images s’arrêtent, l’exposition finale revient, pour que la salle ne reste pas noire.
- Le fondu des rochers, des bandeaux et du miroir est retiré. Ces objets arrivent comme sur `main`. La pastille du compteur de `main` `f9605a0` reste.
- La visite guidée garde le rattrapage de 0,45 s déjà sur `main`. Aucune seconde courbe n’est ajoutée.
- La chaîne `index.html` → `engine-loader.js` → `engine3d.js` passe à `20261205fondu`. `museum-mobile-v13.css?v=20261205compteur`, `origin-room-look.js?v=20261205finitions3` et `entree-premium.css?v=20261205bureau` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé. Les captures ne sont pas dans le dépôt.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `f3ad076`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Plafond C01–C03, cadres — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `8aec5a7`, puis fusion de `main` `f9605a0` et de `main` `f3ad076`. Série v4, point 4 : chaque offre de `.um-ceiling-grid` reçoit un cadre en CSS, filet or et marie-louise ivoire, du même genre que les types d’œuvre I à IV. L’intérieur reste calme. Aucun prix, aucun bouton d’achat, aucun lien. Les textes ne changent pas. La mention « PLAFOND RÉSERVÉ » reste au-dessus. Les trois boutons restent désactivés.
- Retouche : C01 est un portrait 2:3, le plus petit ; C02 et C03 sont des paysages 3:2, C03 le plus grand. Les trois cadres partagent la même base, donc les libellés s’alignent. Sous 900 px, le plus grand cadre reste à 150 px de haut.
- Seul le `?v=` de `entree-premium.css` passe à `20261205plafond`. `engine-loader.js?v=20261205fondu` vient de `main`. `museum-v5.css` et `museum-mobile-v13.css` ne sont pas modifiés par cette passe.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.

## Carte de portée de l’allée — 5 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Même branche que le plafond, partant du `main` fusionné `f3ad076`. Série v4, point 3 : dans `commerce-configurator.html`, onglet installations 3D, `.aisle-map` quitte le rectangle beige. Le fond est ivoire, le filet est or et fin. « Zone incluse » reste le lavis or. « Au-delà du seuil » reste l’ivoire nu.
- Seuils, distances 15 à 75 m, prix, stations, clics et simulation ne changent pas. Le CSS est dans la page : aucun `?v=` de plus. Le seul `?v=` de la PR reste `entree-premium.css?v=20261205plafond`.
- État : proposé dans la même PR brouillon que le plafond. Ni fusionné, ni déployé.
- 5 décembre 2026 : cette PR a été fusionnée dans `main` `22dfe2b`. Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Série v5 — accueil et aperçu (5 décembre 2026, fusionnée dans #84, `8d7a0e3`)
- Partant de `main` `22dfe2b`. Une seule PR. Dans `app.js`, le libellé du plafond devient « CADRES MURAUX OCCUPÉS ». Le calcul, le compteur « 114 PLACES LIBRES », `index.html` (les 116 écrits) et `project-contract.json` ne changent pas.
- Au-dessus de 640 px, la légende du hero reprend l’encart ivoire à filet or, en Inter 16 px. Le texte reste. Entre 1024 et 1180 px, « Le parcours » tient sur une ligne. Sous 640 px, « Découvrir au hasard » et « Revenir au début » tiennent sur une ligne, sans soulignement permanent, en Inter 15 px. L’aperçu du dialogue suit le rapport du format, dans le filet or déjà en place. Prix, dimensions et textes du dialogue ne changent pas.
- `entree-premium.css?v=20261205v5`. `app.js?v=20261205cadres`. `engine-loader.js?v=20261205fondu` reste celui de `main`. `museum-v5.css` et `museum-mobile-v13.css` ne sont pas touchés.
- État : fusionné dans `main` (`8d7a0e3`, #84). Le déploiement public sert cette révision.

## Série v6 — parcours, matières, piliers (5 décembre 2026, fusionnée dans #85, `b06741f`)
- Partant de `main` `8d7a0e3`. Une seule PR. Dans `#parcours`, les chiffres 01 à 04 passent en Cormorant or, les quatre colonnes ont le même retrait, et chaque geste a un cadre ivoire à filet or. Les mots, les deux boutons d’essai et le bloc « En toute transparence » ne changent pas.
- Sous 640 px, les images des trois matières ont un rapport fixe (`11 / 12`) en `object-fit: cover`. L’or seul est un peu plus large (`5 / 6`), calé en bas, pour que le grand cadre montre ses quatre bords. Le cadrage garde les veines du marbre et plusieurs roches dans le ciel. Le 1440 de ces images ne change pas.
- `text-wrap: balance` sur `.um-pillars span`, pour que « S04 » ne reste pas seul sur sa ligne. Mots et chiffres inchangés.
- Seul `entree-premium.css?v=20261205v6` change. `engine-loader.js?v=20261205fondu` et `app.js?v=20261205cadres` restent ceux de `main`. `museum-v5.css` et `museum-mobile-v13.css` ne sont pas touchés.
- État : fusionné dans `main` (`b06741f`, #85). Le déploiement public sert cette révision.

## Série v7 — dialogues, surtitres, bandeau, configurateur (5 décembre 2026)
- Partant de `main` `b06741f`. Une seule PR. `#floorStudio` ne dépasse plus l’écran : filet or, croix en haut à droite. En 390, les deux listes restent côte à côte et les types en 3 colonnes, comme `walk.css` ; au-dessus, cinq colonnes. L’accueil et la visite ont la même mise en page. `#exhibit` est borné à 720 px. Les surtitres I, III et IV redeviennent le sourcil or de 12 px. Le bandeau final reprend l’ivoire, avec la lumière qui vient du haut. Dans le configurateur, le plateau et les cases sont ivoire à filet or.
- Les mots, les clics, les champs, les prix et la ligne « Dimensions estimées » ne changent pas. `walk.css` et son chargement ne sont pas touchés.
- Seul `entree-premium.css?v=20261205v7` change. `engine-loader.js?v=20261205fondu` et `app.js?v=20261205cadres` restent ceux de `main`. `museum-v5.css` et `museum-mobile-v13.css` ne sont pas touchés.
- État : fusionné dans `main` (`b452164`, #86).

## Série v8 — le dialogue de cadre remplit sa largeur (11 décembre 2026, fusionnée dans #87, `0120180`)
- Au-dessus de 640 px, `#exhibit` place l’aperçu à gauche et le texte à droite. Le rapport du format reste celui de `--frame-ratio`. En 390, la pile ne change pas. `entree-premium.css?v=20261205v8`.
- État : fusionné dans `main` (`0120180`, #87).

## Plaques des emplacements libres — 5 décembre 2026 (fusionnée dans #83, `41b2eee`)
- Seules les toiles de décor des cadres libres deviennent la feuille ivoire. Le cartel or des œuvres occupées reste celui d’avant cette passe. Chaîne `20261211plaque4`.
- État : fusionné dans `main` (`41b2eee`, #83).

## Cloisons au plan et cadres dégagés (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `41b2eee`, branche neuve. Le maillage `origin-partitions.glb` est gardé et mis à l’échelle en Z pour mesurer ±0,25 m, comme le plan. Les montants de panneau sont ramenés à la largeur réelle de chaque baie, sur les bords. Les reliefs de baie de l’ancienne scénographie, qui passaient devant les cadres, sont ramenés dans le mur. Les cadres commerciaux sont recalés avec une marge régulière de 0,148 m entre pilastres. Le centre de chaque groupe est à 1,60 m.
- Les collisions des cloisons suivent cette épaisseur. `window.__museumFrameOverlapCheck()` couvre cloison, pilastre, piédroit, montant, plinthe, corniche, bande lumineuse et cartel.
- Chaîne moteur `?v=20261211cloisons`. `entree-premium.css?v=20261205v8` et les autres `?v=` hors chaîne moteur restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 11 décembre 2026 : cette PR a été fusionnée dans `main` (`1980b3b`, #89).

## Moulures, écarts et audit des murs (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `1980b3b`. Décision A + C : la moulure dorée passe de 6,6 cm (profil du kit) à 3,0 cm pour tous les formats. Le relief en profondeur reste. L’écart entre les moulures d’un même groupe est de 3,0 cm, régulier, en largeur et en hauteur. Les toiles, les identifiants, les formats et les prix ne changent pas. Le centre de chaque groupe reste à 1,60 m.
- La marge contre le bord de pilastre du plan passe de 0,148 m à 0,1225 m, juste assez pour loger le groupe à 4 colonnes dans une baie de 3,20 m. La marge mesurée contre le maillage du pilastre (±0,17 m) est au minimum 0,102 m, au-dessus du plancher de 0,06 m. Les 27 groupes tiennent. `__museumFrameOverlapCheck` signale un écart de groupe sous 3 cm, une marge de pilastre sous 6 cm, et tout chevauchement, raycast transparent compris. Mesure de cette branche : 0 chevauchement, écart minimum 0,030 m, marge minimum 0,102 m.
- Audit plinthes, corniches, joints, lumières, profondeur et ombres : aucun défaut assez net pour une correction sûre. Ni le marbre ni la roche ne sont modifiés. Le reflet de l’arête dorée est rabattu (rugosité 0,24, envMapIntensity 1,05, plafond linéaire 0,62) pour qu’aucun pixel de la moulure n’atteigne 255. L’écart de 3 cm montre le mur : il n’y a pas de plan de fond plus large que le cadre.
- Les six œuvres gardent leur identifiant : After the Rain `M005-very_large-1`, Chair 04 `M006-large-1`, Nocturne `M009-very_large-1`, Ocean Interface `M012-medium-1`, Fold Lamp `M015-normal-1`, Wrong Fruit `M018-normal-1`. Identiques sur `41b2eee` et sur `1980b3b`.
- Chaîne moteur `?v=20261211murs`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 11 décembre 2026 : cette PR a été fusionnée dans `main` (`a69dfef`, #90).

## Navigation — fluidité et collisions (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `a69dfef`. Le pas libre accélère et freine avec un temps propre (plus doux au relâchement), et le delta de l’image reste borné à 0,045 s. La glisse contre un mur se fait en pas courts. La visite guidée garde le rattrapage de 0,45 s et reprend à l’œuvre la plus proche, aux positions recalées (M005 et M007 compris).
- Rejoindre une visite « en cours » par une horloge parallèle n’est pas ajouté : le bouton de visite rejoint déjà l’œuvre la plus proche depuis le mode libre, et une seconde horloge entrerait en conflit avec la priorité des commandes manuelles.
- Chaîne moteur `?v=20261211nav`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 11 décembre 2026 : cette PR a été fusionnée dans `main` (`1e14d6e`, #91).

## Éclairage et matériaux (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `1e14d6e`. La cloison `partition-center` devant After the Rain était un voile : matériau du marbre partagé, couleurs de sommet, une seule face. Elle reste en place, en pierre opaque, double face, qui écrit la profondeur.
- La lumière des cadres est un accent chaud (`#d8c4a4`), passé par le tone mapping, pour éviter le point blanc.
- Au téléphone, l’arrêt de visite des grands cadres recule pour que le titre du cartel (After the Rain, Nocturne) tienne en entier au-dessus de la pilule. Le rattrapage de 0,45 s ne change pas. La pilule reste à y 624,6.
- Au téléphone seulement, le sol redevient plus ouvert (opacité 0,38) et le ciel et les lumières d’ambiance baissent. Le bureau ne change pas sur ce point. Le marbre des murs et la roche ne sont pas réécrits.
- Chaîne moteur `?v=20261211lumiere`, y compris `origin-room-look.js` et `origin-room-build.js`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 11 décembre 2026 : cette PR a été fusionnée dans `main` (`6e3a78a`, #92).

## Finition du téléphone — halo et contraste (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `6e3a78a`. Au téléphone seulement. Aux arrêts arrière, le halo chaud (`origin-warm-halos`) passait devant la toile et dépassait le haut de la moulure : voile laiteux et zone claire au-dessus du cadre. Il reste sur le mur, dans la toile, couvert par la peinture. Le cône cuit du hall s’éteint au-dessus de y 2,02–2,42, pour le format moyen du hall. Le bureau ne change pas.
- Chaîne moteur `?v=20261211finition`. `tour-journey.js?v=20261211lumiere` et les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 11 décembre 2026 : cette PR a été fusionnée dans `main` (`e84c98d`, #93).

## Cartels des arrêts au téléphone (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `e84c98d`. Au téléphone seulement, pendant la visite qui tourne, le bas de la toile passait sous la carte de récit (y ≈ 506). Le cadrage des arrêts muraux vise plus bas et se place dans l’allée, de face, pour que le cadre et le cartel tiennent entre y 90 et le haut de la carte. Les six arrêts mesurés passent. Le rattrapage de 0,45 s, la carte de récit et le CSS de la pilule ne changent pas.
- La vue de départ à z 0,85 n’est pas modifiée. Dans ce rendu elle est déjà à 169, comme z 1,6. Ouvrir davantage le sol éclaircit les deux poses ensemble et fait sortir z 1,6 de 155–170. Le 111,5 mesuré en ligne n’est pas reproduit ici.
- Chaîne moteur `?v=20261211cartels`. `origin-room-look.js?v=20261211finition`, `tour-journey.js?v=20261211lumiere` et les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 11 décembre 2026 : cette PR a été fusionnée dans `main` (`ae0daf7`, #94).

## Retour au studio et image de partage (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `63d8157`. Lien discret « GBO Studio » dans l’en-tête et le pied de page, plus Conditions, Support et Confiance. La légende du héros garde son texte et ajoute une ligne sur la salle réelle. L’image de partage devient une capture de la visite. `entree-premium.css?v=20261211d`. Les `?v=` du moteur ne changent pas.
- Le site racine active `@view-transition { navigation: auto }` dans `style.css` et `v6.css`. Le musée souscrit sans animation, pour que le passage vers `/empty-museum/` ne soit plus abandonné. Les transitions entre pages racine ne sont pas modifiées.
- État : fusionné dans `main` (`9b38230`, #97).

## Poids et fondu réduit (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- `entree-premium.css?v=20261211e`. Le fondu de page du navigateur s’arrête quand les animations sont réduites. Les `?v=` du moteur ne changent pas.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.

## Déduplication des tableaux pd-11 et pd-12 (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `4331dc2`. `pd-01.jpg`, `pd-11.jpg` et `pd-12.jpg` ont le même md5 (`6b04d0fca6e897717ef2d2bdd92b32f5`, 691 779 octets). Les versions mobiles aussi (`91820154fa69f37e6836568306a25e7d`). Les deux derniers cadres de l’enfilade chargent l’URL de `pd-01`. Les fichiers restent sur le disque.
- Chaîne moteur `?v=20261211dedup`. Les autres `?v=`, dont `?v=20261128j14` des peintures, restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 11 décembre 2026 : cette PR a été fusionnée dans `main` (`16338f3`, #100).

## Textures PBR hébergées en WebP (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `16338f3`. Les quatre cartes 1K que `pbr-scanned.js` lisait sur `dl.polyhaven.org` (normale et rugosité de white_plaster_02 et marble_01) sont copiées dans `empty-museum/assets/pbr/` en WebP. La résolution reste 1024×1024 sur les deux appareils. Les normales et la rugosité restent linéaires. Le téléphone ne charge toujours pas la rugosité. Les JPEG d’origine ne sont pas dans le dépôt : rien n’est supprimé.
- Chaîne moteur `?v=20261211pbrwebp`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 11 décembre 2026 : cette PR a été fusionnée dans `main` (`edc87ee`, #101).

## Objets du musée sur les bancs (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `edc87ee`. `objects-catalog.mjs` décrit huit objets faits maison (référence, titre, GBO Studio, matière, dimensions, « Prix sur demande », crédit procédural, position, salle). Ils ne passent pas par `getPieces()`. `museum-objects.js` les pose sur huit bancs, en bout de siège, en trois `InstancedMesh` (céramique, grès, bronze). Au bureau le dessus est à 0,595 m ; au téléphone le banc du kit s’arrête à 0,45 m, et l’objet suit. Hauteur sous 0,25 m. Pas d’ombre portée. `userData.catalogId` est prêt pour un clic ultérieur. Les boîtes d’obstacle sont ajoutées dans `refreshVisitorObstacles`, sans changer `origin-room-geometry.mjs`.
- Chaîne moteur `?v=20261211objets`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 11 décembre 2026 : cette PR a été fusionnée dans `main` (`94aac72`, #102).

## Socles, sculptures et vitrines (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `94aac72`. Huit socles de pierre claire, 0,5 × 0,5 m, en x = ±2,6. Quatre portent une sculpture faite maison (nœud torique, monolithe, anneaux, sphère). Les quatre autres restent vides, sans plaque. Deux vitrines, verre peu opaque et arêtes de laiton en un seul mesh, avec une petite coupe en grès. Le catalogue OBJ-009 à OBJ-014 reste hors de `getPieces()`. Les obstacles des socles et des vitrines sont ajoutés dans `refreshVisitorObstacles`.
- Quelques z demandés passaient devant un cadre ou un cartel. Ils sont décalés dans la même salle : 10,2 → 11,7 ; 20,75 → 22,2 (le cadre partenaire large) ; 30,2 → 29,75 ; 40,65 → 40,25 ; 51,1 → 50,75 ; 61,7 → 61,25 ; 72,2 → 71,75 ; 82,7 → 82,25 ; vitrines 93,2 → 96,35 et 103,7 → 106,8.
- `museumObjectObstacles` est déclaré juste après les gardes du module. L'appel à `mountMuseumObjects` est dans un try/catch : un échec laisse la visite se charger. Le verre n'utilise pas la transmission : elle relançait le rendu de la salle et passait le bureau à 209 draw calls. Les deux appareils gardent une faible opacité.
- Chaîne moteur `?v=20261211socles`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 11 décembre 2026 : cette PR a été fusionnée dans `main` (`8b91f59`, #103).

## Fiche objet et réservation (11 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `8b91f59`. `#object` reprend l'or, le papier et la typographie de `#piece`, sans modifier `openPiece` ni `#piece`. `TEM.openObject` lit `objects-catalog.mjs`. Le bouton est un `mailto:contact.gbostudio@gmail.com`. La demande est notée dans `localStorage` sous `tem-object-requests`. Le clic des maillages instanciés passe par `instanceId`. Un glisser ne l'ouvre pas. Un cartel par objet tient dans un seul atlas.
- Chaîne `?v=20261211fiche` pour `object-sheet.mjs`, `museum-objects.js`, `engine3d.js`, `engine-loader.js` et `entree-premium.css`. Les autres `?v=` restent ceux de `main`.
- Le verre des vitrines passe à une opacité de 0,32, teinte claire, sans transmission et sans draw call de plus. Le premier socle (z = 11,7) est ramené en x = 2,3 pour laisser 1,27 m entre sa boîte et le banc. Chaîne `?v=20261211verre`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 17 décembre 2026 : cette PR a été fusionnée dans `main` (`416ae39`, #104).

## Modèles CC0 sur les socles vides (17 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `416ae39`. Quatre GLB Poly Haven (meshopt, WebP), plus petits que la source 1K, se chargent seulement à l’approche. Ils sont au catalogue (OBJ-015 à OBJ-018), prix « Prix sur demande », hors de `getPieces()`. Le clic d’un objet pendant la visite guidée rappelle `v5.manual()`. OBJ-013 s’appelle « Coupe basse », OBJ-014 « Coupe évasée ». Les cartels restent un seul atlas, plus grands et inclinés vers le visiteur.
- Chaîne `?v=20261217cc0`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 17 décembre 2026 : cette PR a été fusionnée dans `main` (`c393028`, #105).

## Import 3D visiteur (17 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `c393028`. Les maillages importés sont fusionnés par matériau. Sur téléphone, au-delà de 8 Mo, 40 000 triangles ou 512 pixels de texture, le modèle est simplifié et un message en français l’explique. Le meshopt est accepté. Un fichier cassé affiche une erreur française sans arrêter le musée. Un import personnel n’ouvre pas la fiche de réservation. Les tailles « Source 1K » des crédits suivent l’API Poly Haven.
- Chaîne `?v=20261217import` pour `models3d.js`, `engine3d.js`, `engine-loader.js`, `floor.js` et `app.js`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 17 décembre 2026 : cette PR a été fusionnée dans `main` (`4e8ee9e`, #106).

## Tableaux WebP et import 3D (17 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `4e8ee9e`. Au bureau, les dix tableaux uniques de l’enfilade sont des WebP 1280 px (`pd-01.webp` … `pd-10.webp`) chargés à l’approche (12 m), plus à l’entrée. Les JPEG d’origine restent sur le disque. Le mobile garde les `-m.jpg`. `pd-01.jpg` reste cité dans `origin-room-look.js`.
- Dans `models3d.js`, une fusion de géométries qui échoue ne supprime plus la géométrie conservée, et chaque partie reste un mesh. Le plafond de 40 000 triangles du téléphone s’applique au total du modèle. Au-delà de 8 Mo, le message dit que le fichier est affiché tel quel quand rien n’a été simplifié.
- Un GLB à plusieurs objets (sphère, cube, cône) est recentré après la mise à l’échelle, et le socle ajoute 0,25 m à la pose au lieu de l’écraser. Les trois objets restent au-dessus du socle. L’aperçu et la fiche ne changent pas de chemin.
- Chaîne `?v=20261217webp` pour `origin-room-look.js`, `models3d.js`, `engine3d.js`, `engine-loader.js` et `floor.js`. `app.js?v=20261217import` et les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 17 décembre 2026 : cette PR a été fusionnée dans `main` (`5cc6823`, #107).

## Murs, plâtre et halos (18 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `5cc6823`. Les cloisons d’enfilade, qui étaient un enduit plat, prennent le normal et la rugosité CC0 déjà hébergés (`white_plaster_02`), en coordonnées monde. Le shader des murs lit enfin ce grain, sans changer les fichiers de marbre ni de roche. Les plinthes et les corniches sont un peu plus satinées que l’enduit. Un assombrissement léger marque le pied du mur et le creux de corniche.
- Le halo autour des cadres n’est plus une découpe courte : la transition s’étale, et le bord de l’atlas lumineux est estompé. Le téléphone ne télécharge toujours pas la rugosité.
- Chaîne `?v=20261218murs` pour `origin-room-look.js`, `origin-room-build.js`, `pbr-scanned.js`, `engine3d.js` et `engine-loader.js`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 17 décembre 2026 : cette PR a été fusionnée dans `main` (`09bc421`, #108).

## Tableaux et cadres (18 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `09bc421`. Le cadre plat de l’enfilade devient la moulure extrudée déjà utilisée par la galerie, en un seul `InstancedMesh`. La toile recule dans la feuillure. Une ombre d’accrochage douce, instanciée, est posée sur le mur derrière l’enfilade et derrière les cadres de galerie. Un halo `frame-pool.png` déjà présent éclaire l’enfilade, partagé avec les cadres du bureau pour ne pas télécharger deux fois.
- L’or des cadres est un peu plus brossé (rugosité 0,38, metalness 0,92) et le reflet reste plafonné. Au bureau les toiles d’enfilade sont un `MeshStandardMaterial` avec une trame très fine. Sur téléphone elles restent un `MeshBasicMaterial`, comme sur `main`, pour ne pas s’assombrir. L’anisotropie est plafonnée à 8, y compris pour une image importée par le visiteur.
- Chaîne `?v=20261218tableaux` pour `origin-room-look.js`, `origin-room-build.js`, `engine3d.js` et `engine-loader.js`. `pbr-scanned.js?v=20261218murs` et les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 17 décembre 2026 : cette PR a été fusionnée dans `main` (`734e8ba`, #109).

## Cap de navigation (18 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `734e8ba`. Le cap positif regardait à gauche parce que la caméra utilisait `Math.PI + yaw`. Il passe à `Math.PI - yaw` : flèche droite, glisser vers la droite et stick regard droit augmentent `yaw` et regardent à droite. `museumCameraMotion` garde son contrat ; l’appel lui passe `-yaw`. La visite guidée vise `atan2(-dx, dz)`. `walk.js` n’est pas modifié : son propre cap tournait déjà du bon côté.
- Le départ est un peu plus souple et le lâcher plus court. Une vitesse qui bute sur un mur est réduite sur cet axe, l’autre axe continue de glisser.
- Chaîne `?v=20261218nav` pour `engine3d.js` et `engine-loader.js`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 18 décembre 2026 : cette PR a été fusionnée dans `main` (`4a19cc6`, #110).

## Éclairage de la salle (18 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `4a19cc6`. La verrière tire vers un ciel un peu plus froid, le sol renvoie un lavis chaud, et les murs passent du chaud en bas au neutre en haut. Les sculptures hébergées et le laiton des vitrines accrochent un peu plus l’environnement, sans lumière dynamique nouvelle et sans transmission.
- `renderer.toneMappingExposure = .91` reste en place. Le téléphone garde la toile d’enfilade en `MeshBasicMaterial`.
- Chaîne `?v=20261218lumiere` pour `origin-room-look.js`, `museum-objects.js`, `engine3d.js` et `engine-loader.js`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 18 décembre 2026 : cette PR a été fusionnée dans `main` (`68087b8`, #111).

## Roche et marbre (18 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `68087b8`. La normale et la rugosité de Marble005, déjà chargées, entrent enfin dans le shader : veines en relief, sol plus poli, murs encore mats. Les rochers du puits, bureau seulement, prennent une échelle de normale plus forte, une rugosité de pierre et une teinte gris clair, pour ne plus lire comme des nuages. Le téléphone ne les charge toujours pas.
- Chaîne `?v=20261218marbre` pour `origin-room-look.js`, `engine3d.js` et `engine-loader.js`. Les autres `?v=` restent ceux de `main`.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé.
- 18 décembre 2026 : cette PR a été fusionnée dans `main` (`1ffc073`, #112).

## Grande salle, cadres et messages (18 décembre 2026, PR brouillon, non fusionnée, non déployée)
- Partant de `main` `1ffc073`. La première pièce (z < 16,55) n’est plus construite : murs, cloison, bancs, socle du nœud torique, cadres. Un mur plein ferme la grande salle à cet endroit. Le visiteur et la visite guidée ne peuvent plus y retourner (plancher à z = 17,2). Les identifiants restent dans l’inventaire pour les tests (116 emplacements, 12 poses, 120 cadres). Le compteur affiché ne compte plus les places disparues. S01 reste libre dans les données, mais n’est plus une place affichée. Deux créations qui y étaient accrochées (baies 5 et 11) sont dessinées dans la grande salle.
- Les cadres vides portent une moulure large en plusieurs ressauts, avec une feuille aux angles et au milieu des côtés. Le kit facetté n’est plus posé.
- Les enseignes sont une romaine faite maison (`museum-glyphs.js`), pas Cormorant ni Inter (OFL). Le texte se change dans `MUSEUM_MESSAGES` de `museum-objects.js`. Les statues restent.
- S01 est dessinée à x = −2,25, z = 34,2. OBJ-009, le nœud torique, est sur un socle à x = 2,6, z = 34,6. Le compteur les compte de nouveau. Les enseignes sont des lettres or clair sur une plaque sombre, collées à la face du socle. Les rochers dont z < 19 ne sont plus posés devant le mur de fermeture. Les cadres ajoutent une rangée de perles et une volute d’angle.
- Les enseignes sont remontées juste sous la statue. La proposition tient sur deux lignes. La bordure des cadres alterne des feuilles de tailles différentes, avec une volute d’angle plus grande.
- Chaîne `?v=20261218fin` pour `origin-room-build.js`, `origin-room-look.js`, `museum-objects.js`, `engine3d.js` et `engine-loader.js`. Les autres `?v=` restent ceux de `main`.
- 18 décembre 2026, même PR #113 : les contours faits maison sont remplacés par Dream Orphans Regular (Ray Larabie, Typodermic, CC0, vérifié sur https://typodermicfonts.com/public-domain/). Le texte se change toujours dans `MUSEUM_MESSAGES`. Les cadres prennent un angle et un tronçon de Fancy Picture Frame 02 (Poly Haven, CC0), répétés sans étirer l’ornement. Les pointes et les grappes de boules ne sont plus posées. `museum-glyphs.js` reste le point d’entrée des lettres.
- Chaîne `?v=20261218cc0` pour `cc0-frame-parts.js`, `dream-orphans.js`, `museum-glyphs.js`, `museum-objects.js`, `origin-room-build.js`, `origin-room-look.js`, `engine3d.js`, `engine-loader.js` et `index.html`.
- Le maillage du cadre est allégé (angle 89 triangles, tronçon 35) et les cadres vides ne clonent plus cette moulure un par un. Sans ça, une image logicielle dépassait 30 s et le test de staging ne pouvait pas mesurer le canevas. Chaîne `?v=20261218cc1` pour `cc0-frame-parts.js`, `origin-room-build.js`, `origin-room-look.js`, `engine3d.js`, `engine-loader.js` et `index.html`.
- 19 décembre 2026, même PR #113 : chaque message est une enseigne 3D sur sa propre stèle, à gauche de l’allée des statues (x = −1,85). Plus de plaque sur le socle, plus de cartel par-dessus les lettres. Le texte se change toujours dans `MUSEUM_MESSAGES`. Chaque emplacement a son cadre, avec du mur visible entre deux cadres. La moulure est un profil à deux gradins ; le feuillage vient des cartes découpées dans l’atlas CC0 de Fancy Picture Frame 02. Les rochers restent seulement à partir de z = 24, pour dégager l’arrivée. Le bouton Quitter n’est plus en blanc pur.
- Chaîne `?v=20261219stele` pour `museum-objects.js`, `origin-room-build.js`, `origin-room-look.js`, `engine3d.js`, `engine-loader.js`, `index.html`, `museum-v5.css` et `museum-mobile-v13.css`.
- 19 décembre 2026, même PR #113 : les mots au-dessus des stèles ont un style (`neon` ou `gold`), une couleur, une forme (`flat`, `arc`, `ring`, `heart`, `halo`), une échelle et une rotation douce. `GBO STUDIO` est un néon cyan dans un anneau. La proposition est un néon rose avec un cœur. Les deux tournent. Chaîne `?v=20261219neon` pour `museum-objects.js`, `engine3d.js`, `engine-loader.js` et `index.html`.
- État : fusionné dans `main` (`9bb031d`, #113). Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Liens néon partageables et mode capture — 19 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `9bb031d`. Étape 1 seulement : moteur 3D. Les balises OG, l’accueil marketing et le chemin `/the-unreal-museum/` restent pour l’étape 2.
- `?msg=`, `?style=`, `?shape=`, `?color=`, `?rotate=` et `?neon=1` ouvrent la visite immersive face à une stèle personnalisable (x = −1,85, z = 28,6). Le texte est limité à 60 caractères et 2 lignes, réduit aux glyphes de Dream Orphans. Sans paramètre, les deux stèles `GBO STUDIO` et `VEUX-TU M’ÉPOUSER,\nLÉA` restent seules.
- Dans la visite, « Mon néon 3D » ouvre un panneau (texte, Néon/Or, Droit/Arc/Anneau/Cœur/Halo, palettes + couleur libre, rotation, Copier le lien / Partager). L’aperçu reconstruit la stèle et libère les anciennes géométries. « Capturer » masque le HUD, laisse la signature `THE UNREAL MUSEUM`, et permet une photo PNG après `renderer.render`. Échap ou un tap hors du déclencheur quitte le mode épuré.
- Chaîne `?v=20261219studio` pour `museum-objects.js`, `museum-glyphs.js`, `neon-share.mjs`, `neon-studio.js`, `neon-studio.css`, `engine3d.js`, `engine-loader.js` et `index.html`. `renderer.toneMappingExposure = .91` et le bloc `ORIGIN_ROOM_LOOK_ENABLED` restent. Compteur, 116 cadres, 12 poses, 120 cadres, S01 et OBJ-009 inchangés.
- 19 décembre 2026, même PR : sur mobile, « Mon néon 3D » et « Capturer » passent côte à côte, centrés, juste sous `VISITE GUIDÉE` / `MODE LIBRE`, sans chevaucher la barre d’aide ni Quitter. Bureau, panneau créateur et mode Studio inchangés. Chaîne `?v=20261219studio2` pour `neon-studio.css`, `neon-studio.js`, `engine3d.js`, `engine-loader.js` et `index.html`.
- État : fusionné dans `main` (`7b92af9`, #114).

## Étape 2 — adresse officielle, néon et partage — 19 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `7b92af9`. Le musée est servi depuis `/the-unreal-museum/`. `/empty-museum/` redirige en gardant la requête et l’ancre. L’accueil propose « Allumer mon néon 3D ». L’image de partage `assets/og/partage-neon.jpg` est une capture de la visite. Les chiffres visibles de l’accueil disent 6 créations et 104 places libres. `entree-premium.css?v=20261219etape2`. La chaîne moteur `?v=20261219studio2` ne change pas.
- État : fusionné dans `main` (`b0c1fa1`, #115). Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Ambiance sonore optionnelle — 20 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `b0c1fa1`. Mission A6 : une ambiance douce, muette par défaut, dans la visite 3D. Aucun fichier audio externe.
- Un bouton haut-parleur, `aria-pressed` et `aria-label`, rejoint « Mon néon 3D » et « Capturer ». Bureau : colonne gauche. Téléphone : même ligne centrée sous `VISITE GUIDÉE` / `MODE LIBRE`. Le mode Capture Studio le masque. `AudioContext` seulement au premier clic. Fondu ~0,45 s à l’allumage, ~0,25 s à la coupure.
- `ambient-sound.js` génère un souffle de galerie (bruit filtré + réverbération procédurale), des nappes harmoniques lentes, et un halo cristallin selon la proximité des stèles, y compris `?msg=`. Pause en arrière-plan et à la sortie de visite ; `dispose()` libère nœuds, listeners et contexte.
- Chaîne `?v=20261220sound1` pour `ambient-sound.js`, `neon-studio.css`, `neon-studio.js`, `engine3d.js`, `engine-loader.js` et `index.html`. Contrats inchangés : 116 cadres, `6 CRÉATIONS · 104 PLACES LIBRES`, S01, OBJ-009, `renderer.toneMappingExposure = .91`, `ORIGIN_ROOM_LOOK_ENABLED`.
- État : fusionné dans `main` (`0a09059`, #116). Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Édition fondateurs et pré-réservation — 20 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `0a09059`. Action A8 et levier 4, accueil seulement. Aucun script ni style du moteur 3D n’est modifié. La chaîne `?v=20261220sound1` reste.
- L’accueil met en avant les 104 places fondatrices numérotées et l’ouverture du plafond une fois les 104 cadres remplis. `#countHero`, `#metersHero` et « 104 places libres » restent alignés sur la visite.
- Section `#prereservation` : e-mail, nom ou marque, format, note optionnelle. Aucun endpoint de formulaire n’existe dans le dépôt. `data-endpoint=""` prépare un branchement ultérieur. Tant qu’il est vide, la page construit un `mailto:` vers `contact.gbostudio@gmail.com` et propose « Copier ma demande ». Le message dit que rien n’a été transmis à un serveur.
- Accès depuis le héros, la section offre (`#pricing`) et le dialogue `+ EXPOSER` (`#reserve`). Aucun élément n’est ajouté au HUD de la visite 3D. `entree-premium.css?v=20261220a8`.
- État : fusionné dans `main` (`b485ddf`, #117). Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Finition des textes du site et de l’accueil du musée — 20 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `b485ddf`. Aucun script ni style du moteur 3D n’est modifié. `app.js` reste intact : il continue d’écrire dans `#countHero` le nombre d’exemples de la visite. `#metersHero` reste présent pour la CI.
- L’accueil public parle de 104 places fondatrices : 100 cadres muraux libres et 4 socles au sol. Il ne cite plus 116 ni 120. Les 2 cadres partenaires sont nommés. Les trois formats suspendus C01 à C03 correspondent au nombre annoncé. Les exemples fictifs ne sont plus présentés comme des créations de visiteurs.
- Une seule mention claire indique que le paiement en ligne n’est pas encore ouvert. `VERSION DÉMONSTRATION` reste dans le pied de page pour le contrat CI. La légende de maquette du héros est retirée.
- `app.js` écrit encore `6 / 116` dans `#ceilingUnlockText`. Cet élément reste dans le DOM pour le script, mais il est masqué. Le texte visible dit que le plafond s’ouvrira lorsque les 104 places fondatrices seront occupées. `entree-premium.css?v=20261220fix`.
- `v9.css` charge la police depuis `/the-unreal-museum/`. Les redirections `empty-museum/` restent en place. `partage-neon.jpg` n’est pas régénéré.
- État : fusionné dans `main` (`310d3fc`, #118). Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Finition 3D — cadres, S01 et sculptures — 20 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `310d3fc` après #118. `galleryPose` ne replace plus les œuvres du hall fermé sur le mur de la grande salle. Chair 04 passe sur `M011-large-1`, Ocean Interface sur `M017-medium-1`. Les quatre cadres `À exposer` de `M007` restent seuls. Le contrôle `frameClearanceReport` / `__museumFrameOverlapCheck` mesure les boîtes réellement dessinées après `galleryPose`.
- S01 est à x = −2,25, z = 34,2 dans `gallery-mix.js`, `origin-room-geometry.mjs` et le moteur. OBJ-009 reste sur son socle à x = 2,6, z = 34,6.
- Les quatre GLB Poly Haven grandissent sur leurs socles de 84 cm. Les sculptures procédurales (monolithe, nœud, anneaux, vases, bols) ont des silhouettes et des grains faits maison. Chair 04 a un visuel de chaise dessiné sur canevas. Les cartels disent « Par ». Le néon `VEUX-TU M’ÉPOUSER, LÉA` ne change pas.
- `gallery.js`, `gallery-fallback.js`, `gallery-v2.js` à `gallery-v5.js`, `gallery.css`, `gallery-v2.css` et `gallery-v3.css` n’étaient plus chargés par l’entrée, le contrat ni la CI : ils sont retirés. `gallery-mix.js`, `gallery-layout-v3.js` et `physical-gallery-v3.js` restent.
- Chaîne `?v=20261220fin3d1` pour les scripts 3D et `app.js` concernés. Les textes marketing de #118 restent. `renderer.toneMappingExposure = .91` et `ORIGIN_ROOM_LOOK_ENABLED` restent. Contrats : 116 cadres, S01, OBJ-009. Les 104 places fondatrices de l’accueil ne changent pas. Le compteur de visite affiche `6 CRÉATIONS · 102 PLACES LIBRES` : Chair 04 et Ocean Interface occupent désormais deux cadres visibles de la grande salle, alors qu’elles étaient auparavant relocalisées depuis le hall fermé.
- État : fusionné dans `main` (`221ccf1`, #119). Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Image de partage néon — 20 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `221ccf1`, après la correction des cadres M007. `assets/og/partage-neon.jpg` est une nouvelle capture 1200×630 de la visite 3D, avec le néon `THE UNREAL MUSEUM` et les cadres séparés. Aucun script ni style du moteur 3D n’est modifié.
- `og:image` et `twitter:image` pointent vers `partage-neon.jpg?v=20261220og`. Les `?v=` des scripts et CSS moteur ne changent pas.
- État : fusionné dans `main` (`8fb7bf0`, #120). Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Direction artistique 3D majeure — 20 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `8fb7bf0` après #120. Une passe visuelle sur la visite 3D : lumière ivoire plus chaude, ciel moins lavé, brume chaude légère, cadres vides en passe-partout de lin, cinq œuvres originales dans `assets/demo-artworks/`, cartels de socle en laiton, HUD plus compact.
- Les textes marketing de `index.html` ne changent pas. Seuls les `?v=` moteur et CSS de visite passent à `20261220da3d`. `renderer.toneMappingExposure = .91` et `ORIGIN_ROOM_LOOK_ENABLED` restent. Le néon `VEUX-TU M’ÉPOUSER, LÉA` reste. Les 116 cadres, `galleryPose` et le contrôle de chevauchement restent.
- Les cinq WebP sont des créations originales du musée, créditées dans `CREDITS.md`. Chair 04 et les autres images se lisent en `cover` dans le cadre 3D, la galerie 2D et la fiche. `Nocturne` garde son texte, avec une composition plus éditoriale.
- État : fusionné dans `main` (`7496fe3`, #121). Le déploiement GitHub Pages de cette révision n’est pas revérifié par la passe suivante.

## Rotonde Pilote — 23 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Partant de `main` `7496fe3` après #121. Salle vitrine séparée, ouverte uniquement par `?scene=rotonde` (exemple : `/the-unreal-museum/?scene=rotonde`). `engine-loader.js` charge `rotonde-pilote.js` à la demande. `?visit=immersive` continue d’ouvrir la visite classique, sans changement de parcours, HUD, cadres ni commerce.
- Les textes marketing de `index.html` ne changent pas. Seul le script d’entrée démarre aussi la visite quand `scene=rotonde`, et `engine-loader.js?v=` passe à `20261223rotonde2`.
- Architecture octogonale, oculus, faisceaux additifs, sol réfléchissant, cinq œuvres de démo, trois sculptures CC0, trois cadres libres et un néon 3D prévisualisable. Clic au sol, ZQSD/WASD, travelling et cartel. Prix et réservations restent en démonstration.
- Finition visuelle du 23 décembre 2026 : faisceaux plus transparents avec fondu haut/bas, travelling reculé pour cadrer tout le cadre biseauté, socle néon décalé hors de l’axe d’entrée avec rail laiton et halo, titre HUD plus lisible. Le champ de prévisualisation néon n’utilise plus de blanc pur.
- État : proposé dans une PR brouillon. Ni fusionné, ni déployé. La validation visuelle de Guillaume reste ouverte.

## Rotonde Pilote, partage et jeu — 23 décembre 2026 (PR brouillon, branche `feat/rotonde-viral-20261223`, non fusionnée, non déployée)
- Guillaume : « Go » après les propositions « site viral » et « design / gameplay ». Partant de `main` `92eccd5`. Seule la Rotonde Pilote (`?scene=rotonde`) change. `engine3d.js`, la visite classique, les textes marketing de `index.html`, `commerce-model.mjs` et les prix ne changent pas.
- Tout reste dans le navigateur. Aucun appel réseau, aucune publication, aucun paiement. Le test `tests/rotonde-viral.test.mjs` le vérifie dans le source.
- Départ : la visite s’ouvre face à une œuvre, entre deux colonnes, le néon au premier plan (`startPose` : x = −2,45, z = 5,92). Le regard descend de l’oculus vers les œuvres en 2,8 s. Pas d’animation avec `prefers-reduced-motion`, ni sur un lien direct.
- Visite à un pouce : `‹` et `Œuvre suivante ›` font le tour des 12 arrêts (5 œuvres, 3 cadres libres, 3 sculptures, néon). Le clic au sol, le glisser et ZQSD/WASD restent.
- Lien direct : `?scene=rotonde&oeuvre=<id>` ouvre la salle devant l’œuvre. Le cartel propose « Copier le lien ». L’image d’aperçu du lien reste celle du musée : GitHub Pages ne peut pas en produire une par œuvre.
- Jour et nuit : jour de 7 h à 19 h à l’heure de l’appareil, nuit sinon. `?heure=jour|nuit` force l’un ou l’autre, le bouton ☾ / ☀ bascule. La nuit : ciel étoilé, faisceau froid, œuvres sous leurs spots chauds, néon plus vif, plaques et toiles vides auto-éclairées.
- Cadres libres : plaque `N° 01 · LIBRE` à `N° 03`, lueur pulsée. « Choisir mon image » accroche l’image sur place (JPG, PNG, WebP, 15 Mo au plus, sur l’appareil seulement). Le cartel propose ensuite la vidéo et un lien vers `#prereservation`.
- Photo verticale 1080×1920 signée `THE UNREAL MUSEUM`. Vidéo verticale 720×1280 de 8 s : arc autour du banc, regard fixé sur l’œuvre, signature à la fin. MP4 si le navigateur le permet, WebM sinon. Partage natif des fichiers quand il existe, téléchargement toujours.
- Chasse : cinq éclats d’or, ramassés de près (3,4 m). L’état est gardé dans `localStorage` (`tum.rotonde.eclats.v1`), nettoyé à la lecture. Les cinq débloquent le néon d’or sur l’appareil.
- Néon éphémère : « Partager · 24 h » crée `?scene=rotonde&msg=…&fin=<échéance>`. Seules les personnes qui ouvrent le lien voient ce néon. Une échéance absente, illisible ou plus lointaine que 24 h n’allume rien. L’échéance est dans le lien, donc modifiable par qui le veut : c’est un jeu, pas un droit d’affichage.
- Chaîne `?v=20261223viral1` pour `rotonde-pilote.js`, `rotonde-pilote.css`, `rotonde-layout.mjs`, `rotonde-viral.mjs`, `engine-loader.js` et l’appel dans `index.html`.
- Vérifié en local, Chrome sans carte graphique, bureau 1280×800 et mobile 390×844 : chargement sans erreur console, tour, lien direct, chasse complète, néon par lien et néon expiré, photo, vidéo MP4 de 7,5 s, zéro pixel blanc pur de jour et de nuit. 77 tests unitaires et le contrôle de cohérence passent.
- Non vérifié : iPhone et Android réels (fluidité, partage natif de la vidéo, `MediaRecorder` de Safari), validation visuelle de Guillaume. Les tests de la rotonde ne sont pas encore lancés par la CI.
- Reporté, car il faut un serveur, une modération et les garde-fous de `docs/SECURITY.md` : visiteurs en direct, regards laissés sur les œuvres, néon visible par tous, envoi direct de la pré-réservation, compteur de places et prix progressif.
- État : **proposé** dans une PR brouillon. Ni fusionné, ni déployé. La validation visuelle de Guillaume reste ouverte.

## Rotonde Pilote, passe visuelle — 23 décembre 2026 (même PR brouillon #123, non fusionnée, non déployée)
- Guillaume : « on peut encore pousser davantage les visuels », puis « Go » sur les huit points proposés. Seule la Rotonde Pilote change. Les fonctions de partage et de jeu de la section précédente restent.
- Voûte à huit pans et à caissons de la corniche à un oculus de 3,05 m de rayon (`DOME` dans `rotonde-layout.mjs`). Le ciel n’entre plus que par l’oculus. Huit blocs de marbre taillé flottent dans le faisceau, de 4,5 m jusqu’au-dessus de l’oculus, avec de la poussière dans la lumière.
- Murs : œuvres en grand format (After the Rain passe à 2,50 m de large), cadres dorés moulurés à trois ressauts avec rosettes et applique, panneau de cimaise ceint de laiton, halo chaud sur le mur. Les cadres sont à 1,5 cm du panneau. Le recul devant une œuvre se calcule pour qu’elle tienne entière, y compris sur un téléphone tenu droit (`fitDistance`).
- Centre : le banc laisse place à une rosace incrustée, un socle bas et un grand anneau de marbre qui tourne lentement. L’emprise au sol reste celle du banc (`benchRadius`), les collisions ne changent pas.
- Colonnes cannelées avec base, chapiteau et dé. Ombres de contact sous les volumes. Jour plus contrasté : moins de lumière ambiante, soleil plus chaud. Néon plus grand avec halo, socle au dessus sombre (la tache brûlée disparaît), reflet coloré au sol.
- Sol : le shader du `Reflector` de Three.js écrit une opacité de 1, donc le réglage `opacity` posé jusque-là n’avait aucun effet et le sol était un miroir plein. Le shader est patché à l’exécution (0,5 au bureau, 0,36 au téléphone) pour laisser voir le marbre et la rosace. Si la ligne change dans une future version de Three.js, le miroir redevient plein et `data-rotonde-mirror` vaut `full`.
- Passe finale : vignettage léger et flou doux hors du centre une fois arrêté devant une œuvre. Ce n’est pas une profondeur de champ calculée. Le flou est coupé pour la photo et la vidéo.
- Nouveau fichier `rotonde-decor.js` : géométries et textures construites dans le navigateur, sans téléchargement. Chaîne `?v=20261223decor1` pour tous les fichiers de la rotonde, `engine-loader.js` et l’appel dans `index.html`.
- Vérifié en local, Chrome sans carte graphique, bureau et mobile, jour et nuit : aucune erreur console, zéro pixel blanc pur, tour, lien direct, chasse, néon par lien, photo et vidéo. 78 tests unitaires et le contrôle de cohérence passent. Appels de dessin mesurés : 127 au téléphone, 201 au bureau (94 et 137 avant le chantier).
- Non vérifié : fluidité sur iPhone et Android réels avec la charge ajoutée, validation visuelle de Guillaume. Aucune carte graphique sur la machine de test : les images par seconde mesurées ne disent rien d’un vrai appareil.
- État : **proposé** dans la PR brouillon #123. Ni fusionné, ni déployé.

## Rotonde Pilote, qualité adaptée à l’appareil — 23 décembre 2026 (même PR brouillon #123, non fusionnée, non déployée)
- Guillaume : « On continue ». La passe visuelle alourdit la scène et la fluidité sur téléphone réel n’est pas vérifiée : la rotonde s’adapte donc seule.
- Trois niveaux : `haute` (ordinateur), `moyenne` (téléphone), `legere`. En `legere` : pas de miroir au sol, pas de halo de bloom, pas de projecteurs ni d’ombres portées, pas de poussière, pas de flou, rendu à la densité 1. Les halos peints, la voûte, les blocs, les cadres et la rosace restent. Mesuré en local au format téléphone : 49 appels de dessin contre 126 en `moyenne`.
- Descente automatique : deux mesures de 2 s de suite sous 24 images par seconde font descendre d’un niveau. La rotonde ne remonte jamais seule, pour ne pas osciller. Un onglet masqué ou une longue pause ne comptent pas. Rien n’est mesuré pendant l’enregistrement d’une vidéo.
- `?qualite=haute|moyenne|legere` impose un niveau et coupe la descente automatique. Le niveau courant est dans `data-rotonde-qualite`.
- Vérifié en local, sans carte graphique : descente `haute` → `moyenne` → `legere` sans erreur, vidéo et zéro pixel blanc pur en `legere`. 79 tests unitaires et le contrôle de cohérence passent.
- Non vérifié : le niveau réellement atteint sur iPhone et Android. Le seuil de 24 images par seconde est un choix, à ajuster après essai.
- État : **proposé** dans la PR brouillon #123. Ni fusionné, ni déployé.

## Rotonde Pilote, néons et décor, seconde passe — 23 décembre 2026 (même PR brouillon #123, non fusionnée, non déployée)
- Guillaume : « pour l’instant on continue à optimiser les designs, les décors, les néons ». Le volet serveur (Supabase, pré-réservation directe, visiteurs en direct) est mis de côté sur sa décision : rien n’a été créé.
- Néon refait en tubes : chaque contour de lettre de la police CC0 devient un tube de verre, sur une plaque d’acrylique fumé tenue par deux entretoises de laiton. L’enseigne ne tourne plus sur elle-même : elle fait face à l’endroit où l’on s’arrête et se balance légèrement. À l’allumage, le tube hésite une seconde (pas avec `prefers-reduced-motion`).
- Six couleurs de tube : rose, bleu glacier, blanc chaud, ambre, menthe et or. L’or reste verrouillé tant que les cinq éclats ne sont pas réunis. Le lien de partage porte la couleur (`c=`), l’or garde `or=1`. `c=or` seul ne débloque rien.
- Décor : frise gravée « THE UNREAL MUSEUM » sous la corniche, rampe lumineuse de corniche et voile chaud à la base de la voûte (marqué la nuit), bandeau de marbre sombre au sol entre colonnes et murs, tache de lumière sous l’oculus, lune dans le ciel de nuit, sculptures agrandies d’un tiers.
- Chaîne `?v=20261223decor2`.
- Vérifié en local, sans carte graphique, bureau et mobile, jour et nuit : aucune erreur console, zéro pixel blanc pur, tour, lien direct, chasse, néon par lien, photo et vidéo. 80 tests unitaires et le contrôle de cohérence passent. Appels de dessin mesurés : 112 à 150 au téléphone en `moyenne`, 215 à 225 au bureau.
- Non vérifié : rendu et fluidité sur appareils réels, validation visuelle de Guillaume. La lune n’a pas été contrôlée à l’image.
- État : **proposé** dans la PR brouillon #123. Ni fusionné, ni déployé.

## Rotonde Pilote, entrée, accrochage et interface marbre et laiton — 24 décembre 2026 (même PR brouillon #123, non fusionnée, non déployée)
- Décisions de Guillaume, 23 décembre au soir : « 1-2-3 ok », puis « go tout » sur les seize propositions (accrochage animé, portail d’entrée, interface marbre et laiton, zoom, plan cliquable, soleil à l’heure réelle, saisons par l’oculus, socle libre 3D, visite guidée, défi chronométré, luciole, sons, apprentissage en trois gestes, gyroscope, anglais, pré-réservation dans la salle). À 23 h 59 : « Oui on fait ça (tout) » pour le build réalisme (lumière précalculée, matières scannées, ciel HDR, sculptures et chapiteaux scannés, panoramas 360°) et demande d’un ciel irréel mais d’un rendu photoréaliste (météores, planète, roches en orbite). Ces deux derniers chantiers sont **approuvés, pas encore construits**.
- Toujours exclus sans serveur ni modération : visiteurs en direct, « regards » sur les œuvres, néon visible de tous, envoi direct de pré-réservation, compteur de places, prix progressifs. Aucun projet Supabase créé ni modifié.
- Ce lot livre, dans la seule Rotonde Pilote :
  - **Entrée par un portail** (`rotonde-entree.js`) : parvis de marbre dans le ciel, fronton, quatre colonnes cannelées, portes de bronze à caissons qui s’ouvrent sur la lumière, braseros, blocs de marbre en apesanteur. La caméra avance, monte le perron et traverse la lumière ; la salle apparaît quand le voile se lève. Jouée une fois par session, jamais sur un lien direct vers une œuvre ou un néon, ni avec `prefers-reduced-motion` ; on la passe d’un toucher, d’une touche ou du bouton « Passer l’entrée ». `?entree=non` la coupe, `?entree=oui` la rejoue. Le parvis est construit dans le navigateur, sans téléchargement, sans lumière ajoutée, puis libéré.
  - **Accrochage** : l’image choisie garde ses proportions (plus de déformation), apparaît sous une pluie d’or pendant que le cadre s’embrase, la plaque passe de « LIBRE » à « ESSAI ». Bouton « Revoir l’accrochage ». Dans la vidéo de 8 s, le cadre est filmé vide puis l’image y apparaît.
  - **Interface marbre et laiton** : cartes ivoire à filets de laiton le jour, bronze sombre la nuit, pictogrammes au trait (`rotonde-icons.mjs`) à la place des caractères, cartel avec « 4 / 12 », carte d’aide, voile de chargement. Un seul `innerHTML` (gabarit fixe, textes traduits et échappés, vérifié par test).
  - **Cadrage à objectif décentré** : devant une œuvre la caméra reste à l’horizontale et de face ; c’est le cadre de l’image qui se déplace vers la zone laissée libre par le cartel. Un tableau reste un rectangle, au téléphone comme à l’ordinateur. Le recul tient compte de la largeur, de la hauteur et de la place du cartel, et reste dans l’axe de l’œuvre.
  - **Zoom** : second toucher sur l’œuvre, pincement ou molette, jusqu’à ×4 ; l’image glisse sous le doigt sans se déformer, l’interface se retire, « Quitter le zoom ».
  - **Plan cliquable** : on y lit sa position et son regard ; toucher une œuvre y mène, toucher le sol y fait marcher.
  - **Visite guidée automatique** : bouton lecture/pause, 5 s par arrêt ; tout geste la suspend.
  - **Trois gestes** appris à la première visite (regarder, avancer, aller vers une œuvre), une fois par appareil.
  - **Chasse du jour** : treize cachettes, cinq tirées chaque jour (le même tirage pour tous), chrono du premier au cinquième éclat, meilleur temps du jour, « Rejouer », carte de score verticale à partager. L’or reste acquis ; une ancienne chasse terminée le donne aussi.
  - **Regard au gyroscope** au téléphone, sur demande (autorisation iOS demandée au toucher).
  - **Anglais** (`rotonde-i18n.mjs`) : toute la visite de la Rotonde, choisie par `?lang=`, puis le choix gardé, puis la langue du navigateur. La page d’accueil du musée reste en français : sa traduction n’est pas faite et reste à valider.
  - Photo verticale recadrée sur l’œuvre devant soi ; fin de vidéo ou annulation : on se retrouve devant l’œuvre, à côté de son cartel.
- Correctif trouvé au banc d’essai : une première image horodatée avant le démarrage donnait une durée négative (regard qui remontait, interface estompée). La durée est maintenant bornée à zéro.
- Chaîne `?v=20261223entree1`. Le contrôle de cohérence suit en plus `rotonde-entree.js`, `rotonde-decor.js`, `rotonde-viral.mjs` et `rotonde-layout.mjs`.
- Vérifié en local, sans carte graphique, bureau 1280 × 800 et mobile 390 × 844, jour et nuit : aucune erreur console, zéro pixel blanc pur ; entrée image par image puis arrivée dans la salle ; trois gestes faits à la souris et au doigt ; accrochage d’une image en hauteur et d’une image en largeur ; recadrage ; zoom ; vidéo MP4 avec apparition de l’image ; photo ; visite guidée (deux arrêts, arrêt au geste) ; plan (œuvre et sol) ; chasse complète, or débloqué, carte de score, rejouer ; anglais et bascule de langue. 93 tests unitaires et le contrôle de cohérence (20 points) passent.
- Non vérifié : appareils réels (fluidité de l’entrée, gyroscope, pincement, partage natif de la vidéo, enregistrement sous Safari), validation visuelle de Guillaume, relecture de l’anglais par une personne anglophone.
- Restent à venir dans cette PR : soleil à l’heure réelle et saisons, luciole, sons, socle libre 3D, pré-réservation dans la salle. Les textes de ces modules sont déjà traduits ; un test refuse qu’ils restent sans usage une fois le module présent.
- État : **proposé** dans la PR brouillon #123. Ni fusionné, ni déployé.

## Rotonde Pilote, ciel irréel, soleil à l’heure, saisons, luciole et sons — 24 décembre 2026 (même PR brouillon #123, non fusionnée, non déployée)
- Demande de Guillaume (23 décembre, 23 h 59) : « un ciel avec météorite ou des choses qui paraissent irréelles, pour être dans le thème, mais que tout fasse ultra réaliste ». Ce lot y répond pour le ciel ; le réalisme des matières et de la lumière de la salle reste à faire (approuvé, pas construit).
- **Ciel** (`rotonde-ciel.js`, logique dans `rotonde-astres.mjs`) :
  - Photo de ciel CC0 déjà présente dans le dépôt (Kloofendal 38d) sur la moitié haute de la voûte céleste, brume à l’horizon. La nuit : étoiles de trois tailles, voie lactée, nuages à peine éclairés.
  - **Planète aux anneaux** : une vraie sphère éclairée de côté. Bandes d’une géante gazeuse, terminateur, ombre des anneaux sur le globe, ombre du globe sur les anneaux, anneaux cachés derrière le globe. Le jour sa lumière s’ajoute au ciel (comme la lune en plein midi) et les nuages passent devant ; la nuit elle masque les étoiles. Elle emplit l’oculus vue depuis l’entrée de la salle, et se lève à côté du fronton sur le parvis (au-dessus, écran tenu en hauteur). Choix assumé : elle n’est pas éclairée par le soleil de la salle, trop proche d’elle dans le ciel ; elle ne serait qu’un fil.
  - **Roches scannées** (rock_09, Poly Haven, CC0, déjà dans le dépôt) en apesanteur au-dessus de la voûte et autour du parvis. Pas chargées en qualité « légère ».
  - **Météores** de jour (pâles) comme de nuit, un sur sept en bolide. Aucun avec `prefers-reduced-motion`.
  - **Soleil à l’heure du visiteur** : l’azimut suit l’horloge (est à 6 h, sud à midi, ouest à 18 h), la hauteur est stylisée entre 40° et 62° pour que le rayon reste dans la salle. Le projecteur de l’oculus, le faisceau, la poussière et la flaque de lumière se déplacent : haut sur les murs le matin et le soir, au sol à midi. La nuit, la lune suit la même course. `?soleil=14h30` montre une autre heure.
  - **Saisons** par l’oculus : neige (décembre à février), pétales, pollen doré qui monte, feuilles. `?saison=hiver|printemps|ete|automne`.
- **Luciole** (`rotonde-luciole.js`) : une lueur dorée vole devant le visiteur vers l’arrêt suivant ; si cet arrêt est hors du champ, elle se tient au bord de l’écran du côté où tourner. Chasse en cours et rien trouvé depuis 25 s : elle va tourner autour de l’éclat le plus proche. Elle s’efface devant une œuvre.
- **Sons** (`rotonde-sons.js`) : pas sur le marbre, bourdonnement du néon quand on s’en approche, carillon des éclats, souffle de l’accrochage. Tout est synthétisé, aucun fichier audio. Muet tant que le bouton son n’est pas activé.
- Aucun fichier tiers nouveau. Un test vérifie qu’aucun module de la Rotonde ne nomme un autre hôte que le musée. Chaîne `?v=20261224ciel1`.
- Vérifié en local, sans carte graphique, bureau et mobile, jour et nuit : aucune erreur console, zéro pixel blanc pur ; parvis et oculus avec la planète (de jour à 10 h et 15 h, de nuit) ; rayon de l’oculus déplacé selon l’heure ; neige ; luciole en guide, en indice puis cachée devant une œuvre ; contexte audio actif après le clic, pas comptés en marchant, carillon à l’éclat, bourdonnement qui monte près du néon. 98 tests unitaires et le contrôle de cohérence passent.
- Non vérifié : écoute réelle des sons (le banc d’essai n’a pas de haut-parleur), fluidité du ciel sur téléphone réel, validation visuelle de Guillaume. Les météores ont été comptés, pas vus à l’image.
- Point ouvert : `assets/sky/CREDITS.md` ne porte plus la ligne d’auteur de Kloofendal 38d (le registre le dit CC0 Poly Haven). À compléter avant fusion.
- État : **proposé** dans la PR brouillon #123. Ni fusionné, ni déployé.

## Rotonde Pilote, socle libre 3D et pré-réservation dans la salle — 24 décembre 2026 (même PR brouillon #123, non fusionnée, non déployée)
- Derniers des seize points approuvés par Guillaume le 23 décembre (« go tout »).
- **Socle libre** (`rotonde-socle.js`) : un treizième arrêt, au fond à droite. Le visiteur y pose un modèle `.glb` ou `.stl` (20 Mo et 400 000 triangles au plus) : il est ramené à la taille du socle, tourne lentement, reçoit une pluie d’or, se filme et se photographie. La plaque passe de « LIBRE » à « ESSAI ». Le fichier est lu dans le navigateur et n’est envoyé nulle part.
  - Sécurité : un modèle ne lit que ce qu’il contient (`blob:` ou `data:`), toute autre adresse est remplacée par une adresse vide ; lumières et caméras embarquées sont retirées ; aucun décodeur n’est téléchargé (Draco et KTX2 refusés avec un message clair, meshopt accepté). Les normales des STL sont toujours recalculées : un fichier à normales nulles rendait l’image entière blanche.
- **Pré-réservation sans quitter la salle** (`rotonde-reserve.js`, logique dans `rotonde-demande.mjs`) : la fiche reprend le formulaire de l’accueil — mêmes champs, mêmes formats, même résumé, même adresse, même objet — et y ajoute « Essai fait dans la Rotonde : … ». Elle prépare un e-mail et un texte à copier. Le résumé reste en français même si la visite est en anglais. Étiquette **VERSION DÉMONSTRATION · aucun paiement** en tête ; rien n’est transmis à un serveur ; pas de stock, pas de compteur de places. Un test compare ses lignes fixes à celles de `prereservation.js` et ses formats à ceux de `index.html`.
- Le lien « Pré-réserver une place » des cartels ouvre désormais cette fiche au lieu de renvoyer à l’accueil.
- Chaîne `?v=20261224socle1`. Le contrôle de cohérence suit les trois nouveaux modules.
- Vérifié en local, bureau et mobile, jour et nuit : aucune erreur console, zéro pixel blanc pur ; fichier refusé, GLB posé (ordinateur), STL posé (téléphone), cartel mis à jour, vidéo MP4 du socle ; fiche ouverte depuis le cartel, erreurs de saisie, demande prête, lien `mailto` complet, fermeture à la touche Échap. 100 tests unitaires et le contrôle de cohérence passent.
- Non vérifié : ouverture réelle de l’application de courrier et copie sur téléphone, modèles lourds ou exotiques, appareils réels.
- État : **proposé** dans la PR brouillon #123. Ni fusionné, ni déployé. Les seize points sont maintenant tous proposés dans cette PR.

## Rotonde Pilote, écran simplifié — 24 décembre 2026 (même PR brouillon #123, non fusionnée, non déployée)
- Consigne de Guillaume (24 décembre, 1 h 12) : « surtout quelque chose de beau, de simple, et qui sera viral ».
- L’écran de la salle ne montre plus que trois commandes en haut — les éclats, la photo, un menu — et un seul gros bouton en bas, « Œuvre suivante » (avec la flèche de retour). Jour/nuit, son, plan, visite guidée, aide, gyroscope, langue et « Musée classique » sont rangés dans le menu, en huit pastilles légendées. Rien n’a été retiré : tout reste à un toucher du menu.
- Toucher la salle referme le volet ouvert. Le cadrage des œuvres au téléphone tient compte de la barre du haut, devenue plus basse.
- Le chemin de partage reste : portail → premier arrêt = un cadre libre → « Choisir mon image » → « Vidéo 8 s » → partage.
- Préparation du précalcul de la lumière (pas encore branché) : les surfaces de la salle sont nommées et la scène est accessible à l’outil d’export.
- Chaîne `?v=20261224simple1`. Vérifié en local, bureau et mobile, jour et nuit : menu, bascule jour/nuit, son, plan, fermeture au toucher, « Œuvre suivante » ; aucune erreur console, zéro pixel blanc pur ; 100 tests et le contrôle de cohérence passent.
- État : **proposé** dans la PR brouillon #123. Ni fusionné, ni déployé.

## Rotonde Pilote, lumière précalculée et matières scannées — 24 décembre 2026 (même PR brouillon #123, non fusionnée, non déployée)
- Demande de Guillaume (23 décembre, 23 h 59) : « que tout fasse ultra réaliste », accord sur les cinq pistes proposées (lumière précalculée, matières scannées, ciel HDR, sculptures scannées, panoramas 360°). Deux sont livrées ici, trois ne le sont pas (voir plus bas).
- **Lumière précalculée** (`rotonde-reel.js`, `rotonde-lumiere.mjs`, `blender/bake_rotonde.py`, `assets/rotonde/`). La géométrie de la salle est exportée depuis la page, éclairée dans Blender 5.3 (Cycles) — d’abord par le ciel de l’oculus, puis par les lampes d’œuvre, les lampes de socle et la rampe de corniche —, et le résultat revient en deux cartes pour le sol, les huit murs et la voûte.
  - **Carte du ciel** : elle donne les ombres douces calculées (pied des colonnes, tour des cadres sur leur cimaise, dessous de corniche, sol près des volumes). Elle module l’éclairage de la salle ; une surface à découvert garde exactement son éclat d’avant.
  - **Carte des lampes** : lumière chaude ajoutée, rebonds compris. Discrète le jour, elle dessine la salle la nuit : nappe sous chaque applique, base de la voûte éclairée par la rampe.
  - Poids : 45 Ko pour un téléphone (cartes 1K), 114 Ko pour un ordinateur (cartes 2K). Aucun bouton ajouté.
  - `?lumiere=non` revient au rendu sans cartes, pour comparer. Carte manquante ou moteur 3D de forme inattendue : la salle garde son rendu d’avant (`data-rotonde-lumiere="absente"`).
  - Les ombres peintes sous les volumes sont gardées, atténuées (60 %).
- **Décision de réglage** : un premier essai remplaçait l’éclairage d’ambiance par la lumière calculée. La salle, blanche et éclairée par un grand oculus, devenait plus plate et plus froide qu’avant : essai écarté. Le modèle retenu garde la direction artistique et n’ajoute que ce que le calcul apporte de vrai (ombres douces, lumière des lampes).
- **Matières scannées** déjà présentes au dépôt (CC0) : relief et rugosité du plâtre sur les cimaises (sauf en qualité légère), veinage du noyer sur les socles, teinte moyenne d’avant conservée. Le marbre était déjà un scan.
- **Non fait**, à dire tel quel :
  - Ciel HDR et sonde de reflets : aucun fichier HDR au dépôt, et l’atelier de travail ne peut pas en télécharger. Les reflets gardent l’environnement de studio neutre.
  - Chapiteaux et sculptures scannés : aucune source CC0 atteignable depuis l’atelier.
  - Panoramas 360° précalculés : non commencés (il faut refaire toutes les matières dans Blender).
  - Occlusion d’écran (GTAO) : non branchée, coût sur téléphone non mesurable sans appareil réel.
- Les cartes sont liées à la géométrie : à refaire (`blender/bake_rotonde.py`, une dizaine de minutes par carte sur deux cœurs) dès que l’architecture, les socles ou l’accrochage changent de place. La carte du ciel est calculée à 64 échantillons, celle des lampes à 32, avec débruitage.
- Chaîne `?v=20261224reel1`. Le contrôle de cohérence suit les deux nouveaux modules ; 103 tests passent (repérage de chaque surface dans l’atlas, règle d’ombrage, force des lampes jour/nuit, fiche lue par le script, présence et poids des cartes).
- Vérifié en local, sans carte graphique, ordinateur et téléphone, jour et nuit, qualité haute, moyenne et légère : aucune erreur console, zéro pixel blanc pur, comparaison avant/après aux mêmes points de vue, repérage des quatre pièces murales contrôlé triangle par triangle (aucun écart).
- Non vérifié : appareils réels (coût des deux cartes sur un téléphone d’entrée de gamme), validation visuelle de Guillaume.
- État : **proposé** dans la PR brouillon #123. Ni fusionné, ni déployé.

## Crédit de la photo de ciel de la Rotonde — 24 décembre 2026 (PR brouillon #123)
- Guillaume : « Oui mets la ligne ». `assets/sky/CREDITS.md` porte maintenant l’entrée Kloofendal 38d Partly Cloudy : Greg Zaal, Poly Haven, CC0, relue sur la fiche source ce jour. Le point ouvert noté plus haut est levé.
- État : **proposé** dans la PR brouillon #123. Ni fusionné, ni déployé.

## Rotonde Pilote, décision de mise en ligne — 24 décembre 2026
- Guillaume, 9 h 56 : « En ligne directement ». Il choisit de fusionner la PR #123 dans `main` plutôt que de passer par une copie d’essai : il regardera le résultat sur le site en ligne.
- Fusion décidée **sans** essai sur appareil réel. Restent non vérifiés au moment de la décision : fluidité sur téléphone, gyroscope, pincement, partage natif, vidéo sous Safari, ouverture du courrier, écoute des sons, relecture de l’anglais.
- Prix et pré-réservation restent en DÉMO ; rien de serveur n’est ajouté.
- État : **approuvé pour fusion** par Guillaume. La fusion et le déploiement se constatent dans l’historique de `main` et sur le site, pas dans cette note.
## Rotonde Pilote, lot « salle » — 24 décembre 2026 (PR brouillon, non fusionnée, non déployée)
- Retours de Guillaume après la mise en ligne (10 h 21 à 10 h 31) : « on peut mieux faire sur les murs », néons « trop gadget », structure centrale « trop fake », « Reprendre la visite » plus visible, plus de polices pour les néons, titre et petite description pour les images, vérifier que rien n’est injurieux, cadre qui s’adapte à la taille de l’image. Il demande aussi une revue : six points ajoutés (anneau et néon réunis, cadres vides, bouton Partager unique, écran de fin, ouverture plus légère, image d’aperçu). **« Go. Pour l’instant pas Supabase. »**
- **Décisions**
  - Le néon quitte son socle : il est suspendu au milieu de l’anneau, qui devient l’image signature de la salle. L’ancien socle du néon disparaît.
  - Vues et « j’aime » : **non faits**, sur décision de Guillaume (pas de serveur pour l’instant). Aucun projet Supabase créé ni touché.
  - Visite par défaut de l’accueil : **inchangée** (Guillaume n’a pas répondu à la question). « Entrer dans le musée » ouvre toujours la visite classique ; la Rotonde reste à `?scene=rotonde`.
  - Demande suivante, notée et **non commencée** (10 h 40) : « faire la salle et la relier à la rotonde ». À préciser avec lui avant tout travail.
- **Livré dans la PR**
  1. **Murs** (`rotonde-murs.js`) : chaque pan est appareillé — soubassement plus sombre coiffé d’une cimaise de pierre et d’un filet de laiton, grandes dalles en quinconce, veinage et teinte propres à chaque dalle, joints creusés et mats. Dessiné dans le navigateur à partir du marbre scanné, sans fichier de plus.
  2. **Anneau** (`rotonde-anneau.js`) : 24 claveaux de marbre à joints vifs, agrafes et filet de laiton, deux claveaux en apesanteur au-dessus de leur place, socle rond à deux degrés et berceau, verre fumé dans l’ouverture. L’anneau ne tourne plus : il regarde l’entrée.
  3. **Néon** : vrais tubes à trait unique, bord de verre plus sombre et cœur clair qui garde la teinte, suspendu au claveau du sommet par une tige et une barre de laiton, taille adaptée au texte (deux lignes au besoin), lueur sur le marbre de l’anneau. Cœur et étoile acceptés.
  4. **Onze styles de néon** (`rotonde-polices.mjs`, `assets/fonts/neon/`) : dix polices à trait unique chargées au premier choix, plus le style « contour ». Le style voyage dans le lien partagé (`p=`).
  5. **Filtre de mots** (`rotonde-mots.mjs`) : injures, propos haineux, menaces, adresses, courriels et numéros de téléphone refusés, en français et en anglais, y compris écrits lettre à lettre, étirés ou avec des chiffres. Appliqué au néon tapé, au néon reçu par lien (il ne s’allume pas), au lien de partage, au titre et à la description. Limite assumée : il tourne dans le navigateur, il se contourne, et il ne voit pas les images.
  6. **Titre et description** d’une image accrochée : deux champs, posés sur le cartel et sur la plaque sous le cadre, repris sur la photo et la vidéo. Sur l’appareil seulement.
  7. **Cadre adaptatif** : le cadre libre prend les proportions de l’image (portrait, paysage, carré), dans les limites de sa cimaise ; moulure, applique, plaque et cadrage suivent.
  8. **Cadres vides** : toile de lin, « Votre image ici », un « + » de laiton.
  9. **Interface** : « Reprendre la visite » devient un vrai bouton ; un seul bouton « Partager » par œuvre (le lien, une photo, une vidéo) ; « Partager » la salle dans le menu ; écran de fin de visite quand les 13 arrêts ont été vus.
  10. **Ouverture plus légère** : premier chargement sur téléphone de 4,5 Mo à 2,35 Mo (mesure locale, hors moteur 3D) — roches du ciel, plâtre et marbre en versions allégées, police d’origine du néon chargée seulement si on la choisit.
  11. **Image d’aperçu des liens** : `assets/og/partage-rotonde.jpg` (1200 × 630) remplace l’ancienne galerie dans les balises `og:image` et `twitter:image` de `index.html` ; seul changement fait à l’accueil.
  12. **Lumière précalculée refaite** pour la salle modifiée (les cadres libres, dont la taille change, en sont exclus).
- **Invariants modifiés, tests mis à jour** : le néon est le dernier arrêt du tour ; `NEON_PLINTH` devient `NEON_SIGN` ; `benchRadius` 1,72 ; trois cachettes d’éclats déplacées autour de l’anneau ; le lien de néon porte le style. Le contrôle de cohérence suit quatre nouveaux modules. Chaîne `?v=20261224salle1`.
- **Lumière** : cartes recalculées (`blender/bake_rotonde.py`, 48 échantillons par état, rampe de corniche à 40 W). Les valeurs « à découvert » relevées sur la nouvelle carte du ciel (sol 0,77, murs 0,68, voûte 0,58) sont celles déjà inscrites dans `rotonde-lumiere.mjs`.
- **Tests** : 113 tests passent (`node --test the-unreal-museum/tests/*.test.mjs the-unreal-museum/*.test.mjs`), dont dix nouveaux : anneau et place du néon, texte de néon, onze styles avec leurs accents et leur licence, filtre de mots (innocents acceptés, injures refusées, liens refusés, néon reçu par lien), titre et description, cadre adaptatif dans sa cimaise, appareil des murs, écran de fin et lien de la salle, poids des fichiers, image d’aperçu. Cohérence : 20 contrôles, 0 erreur.
- **Vérifié en local**, sans carte graphique, ordinateur (1280 × 800) et téléphone simulé (390 × 844), jour et nuit : aucune erreur console, zéro pixel blanc pur. Parcours complet joué sur les deux : cadre vide, accrochage d’une image en paysage (cadre passé à 1,80 × 1,08 m), titre injurieux refusé puis titre accepté, bouton Partager, onze styles listés, style « futur » et « cursive » chargés à la demande, texte de néon injurieux refusé (la salle garde « Rotonde »), écran de fin.
- **Non vérifié** : appareils réels (fluidité avec l’anneau, les murs et le verre fumé ; clavier du téléphone dans les champs ; partage natif ; vidéo sous Safari), relecture de l’anglais, validation visuelle de Guillaume.
- **Limites dites à Guillaume** : le filtre de mots se contourne et ne voit pas les images ; vu de dos, le néon se lit à l’envers, comme une vraie enseigne ; les polices à trait unique n’ont pas de graisse (un texte long donne des tubes fins).
- État : **proposé** dans une PR brouillon. Ni fusionné, ni déployé.

## Rotonde Pilote, lot « portail et galerie » — 24 décembre 2026 (même PR brouillon #124, non fusionnée, non déployée)
- Retour de Guillaume sur le lot « salle » (11 h 47) : « Super le portail bonne idée bravo ». Il demande que les blocs viennent du haut et s’assemblent en temps réel sur le portail, puis qu’un bloc parte et qu’un autre arrive, et se demande s’il ne faudrait pas traverser le portail pour aller dans la pièce. Proposition en trois points ; **GO** à 11 h 51.
- **Décisions**
  - L’anneau central devient un **portail** : on le traverse pour passer de la Rotonde à la galerie, et son jumeau ramène à la Rotonde.
  - La galerie est une **première version** (architecture, lumière peinte, cadres où essayer une image). Elle reprend la grille existante sans rien y changer : suite des formats de `gallery-mix.js`, découpage et tarifs de `commerce-model.mjs`. Tarifs toujours en **DÉMO**, aucune réservation ni aucun paiement depuis la salle.
  - Accueil : **inchangé**. « Entrer dans le musée » ouvre toujours la visite classique ; la Rotonde et sa galerie restent à `?scene=rotonde`.
  - Vues et « j’aime » : toujours **non faits** (pas de serveur pour l’instant, décision du matin).
- **Livré dans la PR**
  1. **Claveaux vivants** (`rotonde-claveaux.mjs`, `rotonde-anneau.js`) : à l’arrivée du visiteur, six claveaux manquent ; ils descendent de l’oculus et se calent un par un (16 s). Ensuite, sans fin, un claveau sort de sa place comme un tiroir, s’élève en tournant et disparaît par l’oculus, puis revient s’y enfoncer (un relais toutes les 12,5 s, chaque pierre mobile à son tour, jamais deux fois la même de suite). La clé, qui porte le néon, et les pierres prises dans les marches ne bougent jamais. Un choc de pierre accompagne chaque pose. Tout est immobile si le visiteur demande moins d’animations.
  2. **Portail à traverser** : l’anneau passe de 3,2 m à 4 m de diamètre et descend dans un emmarchement de deux marches (seuil de laiton, ouverture de 2,95 m sous la clé). Le néon monte sous la clé : on passe dessous. Dans l’ouverture, un **voile de lumière** (dense contre la pierre, presque clair au milieu) remplace les deux pierres en apesanteur ; le verre fumé reste, plus léger, pour la lecture du néon.
  3. **Traversée** (`rotonde-passage.js`) : bouton « Traverser le portail » en tête du volet du néon, sur l’écran de fin de visite, et en bouton flottant quand on arrive à pied devant un portail ; une seconde touche sur le portail quand on est devant le traverse aussi. Le visiteur est mené devant le portail (en contournant les marches et les socles, d’où qu’il vienne), monte les deux marches, franchit le voile et ressort par le portail jumeau. Sans animation demandée : simple voile de lumière. Pendant la traversée, les gestes sont ignorés et l’interface se retire.
  4. **Galerie** (`rotonde-galerie.mjs`, `rotonde-galerie.js`) : nef de 10 × 70 m dans la même pierre, à plus de 200 m de la Rotonde dans la même scène (aucun fichier de plus à charger). Voûte surbaissée à arcs doubleaux, verrière ouverte sur le ciel irréel, fenêtre ronde au fond, allée de travertin, soubassement et cimaise de la Rotonde. Aux murs, les **38 modules de 3 m** : 4 modules partenaires près du portail et 34 modules à réserver portant **116 cadres** (8 très grands, 12 grands, 9 normaux, 4 moyens, 1 petit, soit 8 + 24 + 36 + 32 + 16 cadres), numérotés d’un mur à l’autre dans le sens de la marche, chacun avec sa plaque. Toiles de lin « Votre image ici ».
  5. **Arrêt devant un mur** : cartel « Mur 05 · Très grand format », nombre de cadres, dimensions et tarif mensuel et annuel **de démonstration** lus dans le modèle commercial ; « Essayer mon image » pose l’image entière dans le premier cadre (mêmes contrôles que pour un cadre libre, rien ne quitte l’appareil) ; « Partager » (lien, photo, vidéo) ; « Pré-réserver une place » ouvre le volet existant. Les modules partenaires n’ont pas d’action.
  6. **Lumière de la galerie** : la nef est fermée, le soleil de la Rotonde n’y entre pas. Ses matières ignorent la lumière directe du soleil et reçoivent une lumière peinte (sol, murs, voûte) qui passe du jour de la verrière à une gorge lumineuse la nuit ; ses reflets sont ceux d’une nef claire, pas des lampes de la Rotonde. Pas de lumière précalculée dans la galerie pour cette version.
  7. **Visite et liens** : chaque salle a son tour (« Œuvre suivante » ne change jamais de salle) ; le plan devient celui de la galerie quand on y est ; le titre en haut de l’écran dit « Rotonde » ou « Galerie » ; un lien `?scene=rotonde&oeuvre=mur-12` ouvre la galerie devant ce mur. On ne peut pas toucher par erreur une œuvre de l’autre salle à travers les murs. La luciole suit d’une salle à l’autre ; ses indices d’éclats restent dans la Rotonde. Les météores passent au zénith quand on est sous la verrière.
  8. **Trajets** : dans la Rotonde, un trajet guidé qui couperait l’emmarchement le contourne. La vidéo verticale d’un mur de la galerie est un travelling le long de la nef (celle de la Rotonde tourne toujours autour du centre).
  9. **Cartel du portail** : devant le portail, un cartel simple propose « Traverser le portail », « Écrire mon néon » et la pré-réservation ; l’atelier du néon (texte, couleurs, styles, partage, vidéo) ne s’ouvre qu’à la demande, pour laisser voir le portail, surtout sur téléphone. Les plaques des deux portails disent où ils mènent (« Galerie », « Rotonde »).
  10. **Néon** : un texte très large rapetisse (hauteur de lettre minimale 5 cm) plutôt que de toucher la pierre ; sa barre de suspension s’arrête avant l’anneau ; sa lueur rose sur la pierre est plus discrète.
  11. **Lumière précalculée de la Rotonde refaite** pour le portail et son emmarchement (claveaux assemblés) ; **image d’aperçu des liens** refaite avec le portail.
- **Invariants modifiés, tests mis à jour** : `RING` (rayons 1,6 et 2 m, `platform`, plus de `lifted`) ; `benchRadius` 2,5 (le centre de la salle est pris par les marches sur 3,02 m de rayon pour le visiteur) ; `NEON_SIGN` sous la clé (largeur 1,9 m, `cap`, `minCap`) ; trois cachettes d’éclats déplacées autour du portail ; `tourOrder(salle)`, `tourStep(…, salle)`, `roomOfStop`, `knownStopIds` (Rotonde et galerie) ; `GALLERY`, `roomAt`, règles de marche par salle. Le contrôle de cohérence suit quatre nouveaux modules. Chaîne `?v=20261224portail1`.
- **Non modifié** : accueil (hors image d’aperçu), moteur classique, textes commerciaux, tarifs, `gallery-mix.js`, `commerce-model.mjs`, `project-contract.json` (la galerie les lit, elle n’y écrit rien).
- **Lumière** : cartes de la Rotonde recalculées (`blender/bake_rotonde.py`, 48 échantillons par état, rampe de corniche à 40 W) avec le portail assemblé et son emmarchement. Valeurs « à découvert » relevées sur la nouvelle carte du ciel et inscrites dans `rotonde-lumiere.mjs` : sol 0,77, murs 0,70, voûte 0,59. La galerie n’a pas de carte précalculée.
- **Tests** : 123 tests passent (`node --test the-unreal-museum/tests/*.test.mjs the-unreal-museum/*.test.mjs`), dont dix nouveaux dans `tests/rotonde-galerie.test.mjs` : pierres fixes et mobiles, assemblage puis relais (une seule pierre en vol, chacune à son tour, mouvement continu), règles de marche des deux salles, grille de la galerie comparée à `project-contract.json`, `gallery-mix.js` et `commerce-model.mjs` (38 modules, 34 à réserver, 116 cadres, mêmes identifiants, aucun recouvrement), tarifs lus dans le modèle et marqués démonstration, tour par salle et liens directs, marche d’approche des portails simulée depuis toute la salle, prêt de la caméra par le moteur, vidéo d’un mur filmée dans la galerie. Deux tests existants réécrits pour le portail (marches, passage sous le néon dans les onze styles, néon jamais au contact de la pierre). Contrôle de cohérence : 20 vérifications, 0 erreur. ESLint : 0 erreur. **Les tests propres à la Rotonde ne sont toujours pas lancés par la CI** : ils sont lancés à la main.
- **Vérifié en local**, sans carte graphique, ordinateur (1280 × 800) et téléphone simulé (390 × 844), jour et nuit : aucune erreur console, zéro pixel blanc pur. Parcours complet joué sur les deux : cartel du portail, traversée (approche, marches, voile, arrivée dans la galerie avec son message), arrêt devant le mur 05 (cartel, tarif de démonstration), image d’essai posée dans le premier cadre, « Œuvre suivante » qui reste dans la galerie, retour par le portail jumeau. Vérifiés aussi : atelier du néon ouvert à la demande (texte, style, refus d’une injure), bouton flottant devant le portail, écran de fin avec « Voir la galerie », lien direct `oeuvre=mur-12` en anglais et en qualité légère, plan de la galerie, traversée sans animation, partage d’un mur en photo et en vidéo (image en portrait posée entière dans le cadre). Premier chargement sur téléphone : 2,43 Mo (2,35 Mo avant ; mesure locale, hors moteur 3D).
- **Non vérifié** : appareils réels (fluidité de la galerie et du portail, préparation des matières à la première entrée dans la galerie, clavier du téléphone, partage natif, vidéo sous Safari), sons écoutés (choc de pierre, souffle de la traversée), relecture de l’anglais, validation visuelle de Guillaume.
- **Limites dites à Guillaume** : la galerie est une première version (lumière peinte, pas d’ombres portées, cadres simples, pas de mobilier) ; l’image essayée ne va que dans le premier cadre d’un mur et n’est gardée que le temps de la visite ; on ne monte pas à pied sur les marches, la traversée est menée ; les deux salles sont dans la même scène, le plan de la galerie est étroit ; le filtre de mots et les prix restent ceux d’avant (navigateur, démonstration).
- État : **proposé** dans la PR brouillon #124. Ni fusionné, ni déployé.
## Rotonde Pilote, décision de mise en ligne du lot « salle », du portail et de la galerie — 24 décembre 2026
- Compte rendu du lot « portail et galerie » remis à Guillaume avec deux planches d’images, suivi de la question : mettre en ligne la PR #124 (lot « salle » du matin, portail vivant et galerie) ? Guillaume, 14 h 11 : « Oui go ».
- Fusion décidée **sans** essai sur appareil réel. Restent non vérifiés au moment de la décision : fluidité sur téléphone (portail, galerie, première entrée dans la galerie), sons écoutés, relecture de l’anglais, clavier du téléphone, partage natif, vidéo sous Safari.
- Ce qui part en ligne avec cette fusion : les deux lots de la PR #124 (murs, néon, cadres, filtre de mots, interface ; portail vivant, traversée, galerie) et la nouvelle image d’aperçu des liens. L’accueil garde sa visite par défaut : « Entrer dans le musée » ouvre toujours la visite classique, la Rotonde et sa galerie restent à `?scene=rotonde`.
- Prix et pré-réservation restent en DÉMO ; rien de serveur n’est ajouté ; vues et « j’aime » toujours non faits.
- État : **approuvé pour fusion** par Guillaume. La fusion et le déploiement se constatent dans l’historique de `main` et sur le site, pas dans cette note.
## Rotonde Pilote, mise en ligne du 24 décembre 2026 (14 h 24) et consigne de travail en passes
- La PR #124 a été fusionnée dans `main` (commit de fusion `996f3ce`) après l’accord de Guillaume ; déploiement GitHub Pages réussi sur cette révision, contrôle de santé du site public vert, accueil public servi avec la nouvelle image d’aperçu. La visite 3D publique n’a pas été ouverte dans un navigateur par l’agent.
- **Consigne de Guillaume (14 h 14 et 14 h 27)** : rendre la galerie « vraiment bien », être « prêt à faire de la pub », travailler **en passes** jusqu’à ce qu’il ne reste plus qu’à brancher Supabase. À chaque passe : relecture critique selon **simplicité, vitalité, beauté, réalité**, puis mise en ligne. « Tu peux mettre en ligne sans me demander et faire autant de passes qu’il faut. »
- Portée de cette autorisation, telle que comprise et confirmée par lui : les passes d’amélioration de la Rotonde et de sa galerie (`?scene=rotonde`), chacune sur sa branche, avec PR, contrôles au vert, fusion, vérification du déploiement et compte rendu. Elle ne couvre pas : un serveur ou Supabase, les prix, les textes commerciaux, le moteur classique, la visite par défaut de l’accueil (question toujours ouverte).
## Rotonde Pilote, galerie, passe 1 — 24 décembre 2026
- **Relecture critique de la galerie mise en ligne à 14 h 24** : nef plate et pâle, cadres en simples baguettes jaunes, aucune œuvre aux murs, aucune ombre, aucun reflet, rien qui bouge ; cartel dense, 38 arrêts sans raccourci.
- **Livré**
  1. **Réalité et beauté** : sol poli qui reflète les murs, les cadres et la verrière (même réglage que la Rotonde, éteint en qualité légère) ; cadres à **vraie moulure dorée** (filet, gorge, baguette, onglets) ; ombre portée sous chaque cadre ; or plus profond ; deux **bancs** de marbre dans l’axe de la nef (on les contourne).
  2. **Vitalité** : neuf **tableaux d’exemple** du domaine public déjà présents dans le dépôt (`assets/paintings/`, versions réduites), accrochés dans neuf cadres sur les deux murs et chargés à la première entrée dans la galerie ; le cartel du mur le dit (« Exemple accroché : …, domaine public »). Ils ne changent rien à la grille : le cadre reste à réserver, l’image essayée par le visiteur prend la place de l’exemple, et le premier mur à réserver reste vide pour montrer l’offre. **Soleil par la verrière** : une bande de lumière rayée par les petits bois suit l’heure du visiteur (au sol à midi, sur le mur ouest le matin, sur le mur est le soir ; clair de lune la nuit). Le **portail jumeau** vit lui aussi : ses claveaux se relaient.
  3. **Simplicité** : à l’arrivée dans la galerie, **choix du format** en cinq boutons avec leur prix mensuel (« Tarifs de démonstration »), qui mène au mur le plus proche de ce format ; cartel d’un mur en lignes courtes, **le prix d’abord** ; prix ronds sans centimes ; flèches « Mur suivant » dans la galerie ; plus de message d’arrivée, le choix du format en tient lieu.
- **Invariants et tests** : `GALLERY.benches` et règles de marche autour des bancs ; `GALLERY_EXAMPLES` (fichiers du dépôt crédités, un par mur, premier cadre laissé libre) ; `galleryWallOfFormat` ; `skylightPatch` (la lumière reste dans la nef à toute heure). 127 tests passent, dont quatre nouveaux. Chaîne `?v=20261224galerie2`.
- **Vérifié en local** (sans carte graphique, ordinateur et téléphone simulé, jour, nuit, matin) : aucune erreur console, zéro pixel blanc pur ; parcours complet rejoué sur les deux (choix du format, mur avec exemple, image d’essai, mur suivant, retour).
- **Non vérifié** : appareils réels — surtout le coût du sol réfléchissant de la galerie sur téléphone —, relecture de l’anglais, validation visuelle de Guillaume.
- **Relecture critique après la passe** : *réalité* — toujours pas d’ombres portées par l’architecture, lumière encore peinte ; *beauté* — voûte et panneaux encore nus, bancs sommaires ; *vitalité* — rien ne bouge dans l’air (pas de poussière ni de rayons) ; *simplicité* — le plan de la galerie reste étroit, et l’accueil ouvre toujours la visite classique.
- État : construit sur la branche `feat/galerie-passe1-20261224` ; fusion et déploiement à constater dans l’historique de `main`.

## Rotonde Pilote, galerie, passe 2 — 24 décembre 2026
- **Cadre de travail** : consigne de Guillaume du 24 décembre (14 h 14 et 14 h 27) — travailler en passes, relire chaque livraison sur quatre critères (simplicité, vitalité, beauté, réalité), mettre en ligne sans redemander, jusqu’à ce qu’il ne reste qu’à brancher le serveur. La passe ne touche ni l’accueil, ni les prix, ni les textes commerciaux, ni le moteur classique.
- **Livré**
  1. **Simplicité — choisir un cadre précis** : devant un mur à plusieurs cadres, toucher un cadre le choisit (quatre équerres de lumière à ses angles, cartel « Cadre n sur total ») ; « Essayer mon image » pose l’image dans ce cadre-là et non plus dans le premier ; « Pré-réserver ce cadre » ouvre le volet de pré-réservation de la Rotonde avec la référence du cadre (mur, numéro du cadre, identifiant de la grille, prix mensuel **de démonstration**) et le format « cadre mural ». Un seul message d’aide, la première fois : « Touchez un cadre pour le choisir ». Si le cadre choisi porte un tableau d’exemple, l’exemple s’efface devant l’image du visiteur et le cartel ne l’annonce plus. Le titre du cartel d’un mur tient sur une ligne.
  2. **Beauté et réalité** : **voûte à caissons** (panneaux en creux peints, rosette de laiton, calés sur les arcs doubleaux) ; bancs à **coussin de cuir** et pieds de laiton.
  3. **Vitalité** : **poussière dans la lumière** de la nef (140 grains, 70 sur téléphone ; éteinte en qualité légère, immobile si l’appareil demande moins de mouvement).
- **Rien n’est transmis** : le volet de pré-réservation prépare toujours un e-mail ; aucune réservation réelle, aucun stock, aucun paiement. Les prix restent ceux de `commerce-model.mjs`, marqués démonstration.
- **Invariants et tests** : `gallerySlotAt` (le point touché désigne un cadre, ou aucun) ; `reservationFormatFor("wall") === "frame"` ; la ligne « ce que j’ai choisi » tient dans la limite de la demande pour les 116 cadres, dans les deux langues, porte l’identifiant du cadre et le mot « démonstration » ; le moteur transmet le point touché aux œuvres qui le demandent (`lastHit`, `pick`, `aim`, `pickAlways`). 128 tests passent, dont un nouveau. Chaîne `?v=20261224galerie3`.
- **Vérifié en local** (sans carte graphique, ordinateur et téléphone simulé, jour et nuit) : aucune erreur console, zéro pixel blanc pur ; choix d’un cadre, essai d’image dans ce cadre, exemple remplacé, volet de pré-réservation nommant le cadre ; parcours complet rejoué sur les deux (portail, traversée, format, mur, essai, mur suivant, retour) ; lien direct en anglais, qualité légère, plan, traversée sans animation.
- **Non vérifié** : appareils réels, relecture de l’anglais, validation visuelle de Guillaume.
- **Relecture critique après la passe** : *réalité* — lumière toujours peinte, pas d’ombres portées par l’architecture ; 107 cadres sur 116 restent vides (le dépôt ne contient que neuf tableaux du domaine public utilisables) ; *beauté* — sol un peu trop clair sur les côtés en plein jour, mur du fond sans point de mire ; *vitalité* — la poussière est discrète, rien d’autre ne bouge dans la nef ; *simplicité* — la pré-réservation reste un e-mail à envoyer soi-même, et l’accueil ouvre toujours la visite classique (question posée à Guillaume, sans réponse à ce jour).
- État : construit sur la branche `feat/galerie-passe2-20261224` ; fusion et déploiement à constater dans l’historique de `main`.

## Rotonde Pilote, galerie, passe 3 — 24 décembre 2026
- **Mise en ligne de la passe 2** : PR #126 fusionnée (`main` `7ed7828`), déploiement GitHub Pages constaté sur cette révision à 15 h 56 (heure de Paris), contrôle de santé du site public réussi.
- **Livré**
  1. **Réalité — ombres de l’architecture** : bandes d’ombre peintes sous la corniche, sous la cimaise, au pied des murs et de part et d’autre de chaque pilastre ; sol moins éblouissant en plein jour (lumière peinte du sol et reflets baissés).
  2. **Beauté — un point de mire au fond de la nef** : dans la galerie, la planète aux anneaux se lève dans l’axe de la nef, derrière la fenêtre ronde du mur du fond. Du seuil, la fenêtre n’en montre qu’un éclat ; près du second banc elle l’emplit ; plus près, ses anneaux apparaissent. De retour dans la Rotonde, elle reprend sa place dans l’oculus. De jour elle reste pâle, comme une lune en plein midi ; de nuit elle est franche et se reflète dans le sol.
- **Invariants et tests** : `planetDirection("galerie")`, `planetRadius`, `galleryVantage` — dans l’axe de la nef, globe entier au-dessus de l’horizon, centré dans la fenêtre depuis le second banc, visible par la fenêtre depuis tout l’axe de la nef ; la Rotonde et le parvis gardent leurs réglages. 129 tests passent, dont un nouveau. Chaîne `?v=20261224galerie4`.
- **Vérifié en local** (sans carte graphique, ordinateur et téléphone simulé, jour et nuit) : aucune erreur console, zéro pixel blanc pur ; parcours complet rejoué sur téléphone simulé.
- **Non vérifié** : appareils réels, relecture de l’anglais, validation visuelle de Guillaume.
- **Relecture critique après la passe** : *réalité* — les ombres sont peintes et ne suivent pas le soleil ; 107 cadres sur 116 restent vides, faute d’images libres de droits ou fournies par Guillaume ; *beauté* — de jour la planète du fond est pâle ; *vitalité* — peu de mouvement dans la nef hors poussière, soleil et ciel ; *simplicité* — pré-réservation par e-mail, accueil sur la visite classique (question toujours ouverte).
- État : construit sur la branche `feat/galerie-passe3-20261224` ; fusion et déploiement à constater dans l’historique de `main`.

## Rotonde Pilote, galerie, passe 4 — 24 décembre 2026
- **Mise en ligne de la passe 3** : PR #127 fusionnée (`main` `58e5c66`), déploiement GitHub Pages constaté sur cette révision à 16 h 28 (heure de Paris), contrôle de santé du site public réussi.
- **Livré**
  1. **Vitalité — les nuages passent** : de jour, la bande de soleil qui tombe de la verrière pâlit puis revient, et la lumière de toute la nef baisse un peu avec elle (`cloudPassing` : lent, continu, plein soleil la plupart du temps). Rien ne bouge si l’appareil demande moins de mouvement, ni la nuit.
  2. **Beauté — vitre de la fenêtre ronde** : un verre à peine bleuté retient l’éclat du ciel bas ; en plein jour, les bandes de la planète se lisent enfin.
  3. **Anglais** : « Space » au lieu de « Place » pour un emplacement.
- **Invariants et tests** : `cloudPassing` (bornes, absence d’à-coup, plein soleil plus de la moitié du temps, respect du mouvement réduit). 130 tests passent, dont un nouveau. Chaîne `?v=20261224galerie5`.
- **Vérifié en local** (sans carte graphique, ordinateur et téléphone simulé, jour et nuit) : aucune erreur console, zéro pixel blanc pur ; parcours complet rejoué sur ordinateur ; lien direct en anglais, qualité légère, plan, traversée sans animation.
- **Non vérifié** : appareils réels, relecture de l’anglais par un anglophone, validation visuelle de Guillaume.
- **Ce qui reste hors de portée des passes** (décisions de Guillaume) : images à accrocher dans les cadres (107 sur 116 sont vides) ; ouverture de la Rotonde depuis l’accueil ; essai sur appareils réels ; mesure d’audience ; puis le serveur (réservations réelles, stock, modération, paiement).
- État : construit sur la branche `feat/galerie-passe4-20261224` ; fusion et déploiement à constater dans l’historique de `main`.

## Accueil : « Entrer dans le musée » ouvre la Rotonde — 24 décembre 2026
- **Mise en ligne de la passe 4 de la galerie** : PR #128 fusionnée (`main` `ba53d37`), déploiement GitHub Pages constaté sur cette révision à 16 h 54 (heure de Paris) ; contrôle de santé du site public, cohérence et contrôles 3D réussis.
- **Décision de Guillaume (24 décembre, 17 h 49)** : « Oui dans la rotonde » — le bouton « Entrer dans le musée » de la page d’accueil ouvre la Rotonde au lieu de la visite classique. La question était ouverte depuis la passe 1.
- **Livré** : les quatre liens « Entrer dans le musée » de `index.html` (en-tête, menu, haut de page, bas de page) pointent vers `./?visit=immersive&scene=rotonde`. Le clic reste intercepté sans recharger la page ; le chargeur choisit la Rotonde d’après `scene=rotonde`.
- **Inchangé** : la visite classique reste joignable par `?visit=immersive` seul (liens déjà partagés, ancres `#visite`, `#visit`, `#tour`, `#walk`, `#visite-3d`, page `3d.html`, liens `?msg=` et `?neon=1`) et depuis le menu de la Rotonde. Les autres boutons de l’accueil (« Allumer mon néon 3D », « Exposer une création », « Pré-réserver une place ») gardent leurs parcours. Ni texte, ni prix, ni moteur classique modifiés.
- **Invariants et tests** : contrat `landingEntryScene: "rotonde"` (`visitQuery` inchangé) ; contrôle de cohérence « Landing entry opens the Rotonde » ; test de bout en bout `tem-visit-entry.mjs` (clic normal, Ctrl-clic et clic du milieu ouvrent la Rotonde) ; test unitaire de la Rotonde. 131 tests passent, cohérence : 21 contrôles, 0 erreur.
- **Vérifié en local** (téléphone simulé, sans carte graphique) : clic sur le bouton principal de l’accueil → Rotonde prête sans rechargement de la page, adresse `?visit=immersive&scene=rotonde`, aucune erreur console.
- **Constat ouvert** : le bouton Retour du navigateur ne referme pas la visite — l’adresse revient à l’accueil mais la visite reste affichée. C’était déjà le cas avec la visite classique.
- État : construit sur la branche `feat/accueil-rotonde-20261224` ; fusion et déploiement à constater dans l’historique de `main`.

## Lot « interne » — 24 décembre 2026
- **Mise en ligne de l’accueil vers la Rotonde** : PR #129 fusionnée (`main` `a690ca6`), déploiement GitHub Pages constaté sur cette révision à 18 h 08 (heure de Paris). Le contrôle de santé du site public a échoué une fois sur le parcours classique sur ordinateur (échec aléatoire déjà vu le même jour, sans erreur de page ni de requête), puis a réussi à la relance.
- **Audit du 24 décembre** (objectif fixé par Guillaume : un million de passages) : trois verrous avant toute publicité — l’hébergement (GitHub Pages : 100 Go par mois en limite souple, pas d’activité commerciale), l’absence de mesure d’audience, le parcours dans les navigateurs internes des applis (TikTok, Instagram) jamais vérifié. Mesures : accueil 23 fichiers et environ 0,23 Mo ; entrée dans la Rotonde 74 fichiers et environ 2,2 Mo.
- **Décision de Guillaume (24 décembre, 18 h 41)** : « On fait tout en interne pour le moment » — ni prestataire ni outil extérieur ; le lot proposé après l’audit est lancé en un seul build. Conséquences : l’hébergement reste GitHub Pages et son plafond ; aucune mesure d’audience tant qu’il n’y a pas de serveur.
- **Livré**
  1. **Moteur 3D servi par le site** : three.js 0.186.1 (licence MIT) copié dans `lib/three-0.186.1/` — le cœur et les seuls modules annexes importés par les deux visites, 21 fichiers compactés tels quels avec esbuild (`LISEZMOI.md` dans le dossier). La table d’import de `index.html` pointe vers cette copie ; plus aucun fichier n’est pris sur un réseau tiers. Environ 236 Ko compressés, contre environ 476 Ko auparavant.
  2. **Un seul bouton en haut de l’accueil** : « Entrer dans le musée ». « Allumer mon néon 3D », « Exposer une création » et « Pré-réserver une place » deviennent trois liens discrets sous le bouton, avec les mêmes destinations.
  3. **Bouton Retour du navigateur** : quitter l’adresse de la visite recharge l’accueil ; le bouton Avancer rouvre la visite.
  4. **Secours de partage** : `inAppBrowser` reconnaît le navigateur interne d’une appli (TikTok, Instagram, Facebook, Snapchat, LinkedIn, Pinterest, Line, vue web Android). Quand le partage natif d’un fichier n’y est pas possible, le volet de partage remplace « Télécharger » par une consigne claire et par « Copier le lien du musée ».
- **Invariants et tests** : `tests/rotonde-interne.test.mjs` (quatre tests : moteur local et modules publiés, bouton unique, bouton Retour, navigateurs internes) ; contrôle de cohérence « 3D engine served by the site itself » ; `tem-visit-entry.mjs` vérifie que Retour ramène à l’accueil. 135 tests passent, cohérence : 22 contrôles, 0 erreur. Chaîne `?v=20261224interne1` ; `entree-premium.css?v=20261224interne`.
- **Vérifié en local** (sans carte graphique) : accueil sur ordinateur et téléphone simulé ; entrée dans la Rotonde avec 19 fichiers du moteur local et aucune requête vers un tiers ; Retour vers l’accueil, Avancer vers la Rotonde ; visite classique prête avec le moteur local ; volet de partage sous la signature du navigateur interne de TikTok.
- **Non vérifié** : vrais appareils et vraies applis. Le secours repose sur la signature annoncée par le navigateur ; l’appui long sur l’image n’a pas été essayé dans TikTok ni Instagram.
- **Effet sur l’hébergement** : GitHub sert environ 0,23 Mo de plus par passage (le visiteur, lui, télécharge moins au total) ; le plafond de 100 Go par mois correspond à environ 46 000 passages.
- **Constats ouverts** : « Allumer mon néon 3D » et « Exposer une création » mènent toujours aux parcours de la visite classique ; pas de mesure d’audience ; murs de la galerie presque vides.
- État : construit sur la branche `feat/lot-interne-20261224` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 1 » — 24 décembre 2026 (soir)
- **Demande de Guillaume (21 h 09 et 21 h 21)** : « pas assez réaliste » ; viser quelque chose de plus réaliste, simple, grandiose, qui fasse parler ; en faire « la galerie du futur » pour ceux qui veulent être exposés et ne le peuvent pas, et pour les demandes particulières ; objectif un million de passages. Méthode fixée par lui : un agent critique juge l’ensemble, on corrige, et l’on recommence une dizaine de fois.
- **Critique n° 1** (agent séparé, sur une copie figée, 154 captures) : réalisme 5/10, simplicité 4, grandiose 6, envie de partager 4, parcours de l’artiste 3, demandes particulières 2. Dix défauts classés ; les plus graves : 107 cadres sur 116 affichaient « Votre image ici » ; la photo de « mon œuvre » la montrait sur 3 % de l’image ; l’accueil mène encore à l’ancien musée par deux liens ; la pré-réservation finissait en cul-de-sac ; le parvis, meilleure image du site, ne durait que 4,6 s ; sol miroir, cadres orange et plats, rayons en lames, disque laiteux dans le portail.
- **Livré dans cette passe**
  1. **Tenture** : les panneaux d’accrochage des deux salles portent une soie damassée bleu nuit, dessinée dans la page (`damaskTexture`, `rotonde-decor.js`). Plus de plâtre crème sur marbre crème ; les deux textures de plâtre réduites ne servent plus et sont retirées.
  2. **Cadres** : dorure à l’eau (filet bruni, gorge à feuilles, rang de perles, usure) à la place de l’or orange uni. **Le cadre prend la forme de l’image** (`galleryFrameFit`) : une image verticale remplit un cadre vertical. Un cadre libre est un cadre vide : on voit la tenture au travers, dans la nef comme dans la Rotonde. Plus aucune toile « Votre image ici ».
  3. **Lumière** : une applique de laiton par colonne de cadres, allumée seulement si la colonne porte une œuvre ; la lumière multiplie ce qu’elle éclaire (elle ne jaunit plus un fond sombre). De nuit : zone d’accrochage baignée doucement, voûte dans l’ombre, filet lumineux à la corniche. De jour : bande de soleil et rayons par la verrière. Tableaux et images essayées suivent la lumière de la salle au lieu de briller d’eux-mêmes. Étalonnage (contraste, teinte, grain) dans la passe finale. Une ligne oubliée écrasait la couleur du soleil et rayait les murs la nuit : retirée.
  4. **Sol** : reflet pris dans une image réduite et étiré vers le visiteur (`polishFloor`, quatrième réglage : le flou), plus fort seulement en vue rasante ; pavage à cabochons dans la nef.
  5. **Rotonde** : rayons de l’oculus à bords fondus et moins denses, lampe de l’oculus plus douce de jour, voile du portail réduit à une pellicule de lumière (on voit au travers), brume plus légère.
  6. **Entrée** : le plan large du temple tient d’abord (environ 1,8 s, lente avancée), puis la marche ; la séquence passe de 4,6 s à 6,4 s et le voile blanc est plus court. L’interface de la visite classique ne paraît plus un instant avant la Rotonde (`engine-loader.js` pose la classe et la règle avant de charger le module).
  7. **Parcours de l’artiste** : « Signer mon œuvre » (titre, nom d’artiste, sur l’appareil seulement), puis **affiche d’avant-première** verticale (1080 × 1920) cadrée de face sur l’œuvre, sans repère d’interface. Le mot « avant-première » est voulu : rien n’affirme que l’œuvre est exposée publiquement.
  8. **Pré-réservation en un geste** : un seul bouton « Envoyer ma demande » ouvre la messagerie du visiteur avec la demande écrite ; « Et ensuite ? » en trois lignes, sans délai promis ; la fiche montre « Votre choix : mur, cadre, prix (tarif de démonstration) » sans référence interne (elle reste dans la demande). La demande dit « Emplacement choisi » pour un cadre de la galerie.
  9. **Demandes particulières** : bouton « Sur mesure » dans la barre des formats ; les quatre murs partenaires ont un bouton « Proposer un projet » ; fiche « Votre demande particulière ».
  10. **Simplicité** : barre des formats du moins cher au plus cher, titre « Exposez dès 4,50 € par mois » (tarif de démonstration, mention conservée) ; la visite de la nef commence devant un mur à cadres, les murs sur mesure viennent en dernier ; bandeau « The Unreal Museum » à la place de « Salle vitrine pilote ».
- **Invariants conservés** : aucun appel réseau, aucun stockage dans la galerie, un seul `innerHTML` dans le moteur, tarifs toujours marqués « démonstration », aucune affirmation d’exposition publique. `gallery-mix.js`, `commerce-model.mjs`, le moteur classique, les textes et les prix de l’accueil ne sont pas modifiés.
- **Tests** : `tests/rotonde-reel.test.mjs` (sept tests : cadre à la forme de l’image, cadre vide et applique, tenture, sol, voile et rayons, ordre de visite et de prix, pré-réservation). 142 tests passent.
- **Vérifié en local** (sans carte graphique, ordinateur et téléphone simulé, jour et nuit) : nef et Rotonde, accrochage d’une image verticale, signature, affiche, fiche de pré-réservation et demande envoyée, anglais, qualité légère, mouvement réduit, entrée figée à six instants. Aucun pixel blanc pur, aucune erreur de console.
- **Non vérifié** : vrais appareils, coût des nouveaux effets sur un téléphone modeste, vraies messageries (l’ouverture du lien `mailto:` dépend de l’appareil), relecture de l’anglais par un natif.
- **Ma critique** : la nef de nuit ne porte encore que neuf tableaux, le haut des murs est nu, les colonnes de la Rotonde ne portent rien, la façade du parvis reste maigre, la vue de repos sur téléphone rogne le portail, et les deux liens de l’accueil mènent toujours à l’ancien musée. Prochaine passe : un tableau né d’un prénom (visible par quiconque ouvre le lien, sans serveur), une collection d’ouverture pour peupler les cadres, puis l’architecture.
- État : construit sur la branche `feat/reel-r1-20261224` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 2 » : le tableau de prénom — 24 décembre 2026 (nuit)
- **Mise en ligne de la passe « réel 1 »** : PR #131 fusionnée (`main` `429e2f8`), déploiement GitHub Pages constaté sur cette révision à 23 h 03 (heure de Paris) ; contrôle de santé du site public, cohérence et contrôles 3D réussis du premier coup.
- **Critique n° 2** (agent séparé, copie figée `p2`, 45 captures, rapport gardé hors dépôt) : réalisme 6/10 (+1), simplicité 5 (+1), grandiose 6,5 (+0,5), envie de partager 6 (+2), parcours de l’artiste 5 (+2), demandes particulières 4 (+2). Défauts les plus graves : l’adresse du musée ouvre encore la page d’accueil d’avant ; deux secondes de blanc à la fin de l’entrée, puis une arrivée qui ne promet rien ; chaque visite commence devant un cadre vide ; le fleuron de la tenture se lit comme une feuille de chanvre ; colonnes coiffées d’un cube, rochers à facettes, Rotonde de nuit trop claire ; l’ami qui ouvre un lien ne voit pas l’œuvre ; la demande ne part pas seule ; les demandes particulières sont au fond du couloir.
- **Séance interrompue vers 23 h 20** ; le travail en cours a été retrouvé intact sur le disque et repris tel quel.
- **Livré dans cette passe**
  1. **Le tableau de prénom** (`rotonde-peintre.mjs`, `rotonde-prenom.js`) : à l’arrivée, une carte demande « Quel tableau porte votre prénom ? ». Le musée peint sous les yeux du visiteur un « ciel irréel » né de ce mot (astre, anneaux, horizon ; sept palettes, quatre reliefs, trois touches) et l’accroche dans le premier cadre libre de la Rotonde. **Le même prénom donne le même tableau chez tout le monde** : le lien `?scene=rotonde&tableau=Léa` le montre accroché à quiconque l’ouvre, sans serveur ni stockage — le mot voyage dans le lien, le tableau se repeint à l’arrivée. L’invité lit « Voici le tableau de Léa. Et le vôtre ? » et son premier bouton est « Peindre mon prénom ». Affiche verticale « Tableau de prénom · et le tien ? ».
  2. **Tenture** : le fleuron à cinq lobes est remplacé par une rosace à huit pétales dans sa mandorle.
  3. **Cartel sur téléphone** : deux actions visibles, puis « Plus » pour les autres ; l’œuvre reste visible derrière.
- **Invariants conservés** : rien n’est enregistré ni envoyé ; le mot passe par le même filtre que le néon et les titres, à l’écriture comme à la lecture d’un lien ; un lien refusé ne garde rien du mot ; le peintre ne touche ni à la page ni au réseau ; un seul `innerHTML` dans le moteur.
- **Tests** : `tests/rotonde-prenom.test.mjs` (cinq tests : nettoyage et clé du mot, même mot même tableau, touches rejouées à l’identique, lien, branchement). 147 tests passent ; cohérence : 22 contrôles, 0 erreur. Chaîne `?v=20261224reel2`.
- **Vérifié en local** (sans carte graphique) : carte, peinture, cartel, affiche et lien reçu, sur téléphone simulé et sur ordinateur, de nuit ; planche de douze prénoms peints (55 à 105 ms chacun sur la machine d’essai). Aucune erreur de console.
- **Non vérifié** : vrais appareils (temps de peinture sur un téléphone modeste), version anglaise à l’écran, vraies messageries.
- **Ma critique** : certains tableaux ont une moitié basse presque noire ; l’arrivée ne dit toujours pas qu’on peut aussi accrocher sa propre image ; la nef reste vide à 107 cadres sur 116 ; l’accueil n’a pas bougé. Suite de la boucle : collection d’ouverture peinte par le musée pour peupler la nef, visites qui commencent devant une œuvre, demandes particulières visibles partout, puis l’accueil.
- État : construit sur la branche `feat/reel-r2-20261224` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 3 » : la nef habitée, le sur-mesure visible — 25 décembre 2026
- **Mise en ligne de la passe « réel 2 »** : PR #132 fusionnée (`main` `3a43631`), déploiement GitHub Pages constaté sur cette révision le 24 décembre à 23 h 44 (heure de Paris) ; contrôle de santé du site public, cohérence et contrôles 3D réussis du premier coup.
- **Critique n° 3** (agent séparé, copie figée `p3` = état de la passe 2, 45 captures, rapport gardé hors dépôt) : réalisme 6/10 (=), simplicité 5,5 (+0,5), grandiose 6,5 (=), envie de partager 7 (+1), parcours de l’artiste 4,5 (−0,5), demandes particulières 4 (=). Les huit défauts retenus : l’ami qui ouvre un lien de tableau attend plus de dix secondes et charge environ 2,3 Mo (plafond d’hébergement vers 43 000 passages par mois) ; le partage fuit (l’affiche imprime l’adresse nue, l’aperçu du lien est hors sujet, l’adresse de la page ne suit pas le prénom) ; un tableau sur deux a le bas sombre et tous montrent le même sujet ; l’affiche est sombre et à plat ; l’arrivée oublie l’artiste et la demande particulière ; l’adresse nue ouvre la page d’accueil d’avant ; **le cartel replié du téléphone montrait un prix sans le mot « démonstration »** ; le décor n’avait pas bougé. À faire en premier selon elle : une page légère pour le prénom, puis l’image qu’on publie.
- **Écart à une règle du projet, corrigé ici** : la passe 2 repliait le cartel sur téléphone à deux lignes ; la mention « tarif de démonstration », placée en fin de deuxième ligne, pouvait être coupée, et masquée une fois l’œuvre signée. En ligne du 24 décembre 23 h 44 jusqu’à la mise en ligne de cette passe. Désormais le mot **ouvre** la ligne du prix (« Démonstration : 9,50 € / mois · 95 € / an ») : il reste visible dès qu’une partie du prix l’est.
- **Livré dans cette passe**
  1. **Collection d’ouverture** (`GALLERY_COLLECTION`, `rotonde-galerie.mjs`) : 34 tableaux peints dans la page par le peintre du musée, accrochés dans de vrais cadres de la nef, plus denses près du portail. Plus de la moitié des 116 cadres restent vides, chaque mur à plusieurs cadres garde au moins un cadre vide, et quatre très grands formats restent libres. **Aucun de ces cadres n’est pris** : l’image du visiteur remplace le tableau, et le cartel dit « Collection du musée : « mot », peint par le musée. Ce cadre reste libre. ». Un mur propose d’abord un cadre réellement vide (`galleryFirstFree`). Le musée peint à petites touches (5 à 7 ms par image, jusqu’à 24 ms sur un appareil lent), **dès l’arrivée dans la Rotonde** et jamais pendant l’entrée : la nef est prête au passage du portail.
  2. **Murs sur mesure** (`GALLERY_BESPOKE`) : les quatre baies réservées, voisines du portail, s’appellent « Mur n · Sur mesure » et montrent ce qu’une demande particulière peut devenir — un triptyque, cinq toiles en arche, un diptyque, un panorama. Chaque mur porte une seule image du musée répartie sur ses toiles ; le cartel dit « Exemple accroché : … peint par le musée » et son seul bouton ouvre la demande. Le modèle commercial ne change pas : ces baies n’ont toujours aucun cadre à réserver (`gallerySlots` vide, contrat inchangé), et aucun tableau du domaine public n’y est accroché.
  3. **Demande particulière** : sa propre fiche (exemples à toucher — très grand format, salle privée, événement, marque, œuvre en volume —, nom, projet, date souhaitée, e-mail facultatif), son propre objet et son propre résumé « sur devis », toujours envoyés depuis la messagerie du visiteur. On y accède de partout : pastille « Sur mesure » dans l’en-tête de la barre des formats (visible même quand les formats débordent), tuile « Sur mesure » du menu, porte sous la carte d’arrivée, murs sur mesure.
  4. **Arrivée** : sous la carte du prénom, deux portes — « Accrocher mon image » et « Demande sur mesure ». La carte ne revient plus d’elle-même après un premier arrêt ; le menu garde une tuile « Mon prénom ».
  5. **Cartel sur téléphone** : après l’essai d’une image, « Mon affiche » et « Pré-réserver ce cadre » restent les deux gestes visibles ; « Plus » tient sur leur ligne. Un mur sur mesure ne porte plus de rang de visite.
  6. **Peintre** : une terre n’est plus jamais un aplat noir (clarté plancher sur la crête, le pied et le premier plan, brume entre deux plans) ; sur un format panoramique, l’astre et le temple se règlent sur la hauteur. Les toiles claires du musée reçoivent moins de lumière de salle qu’une huile ancienne, pour que leur applique ne les brûle pas.
  7. **Menu** : « Musée classique » quitte la grille ; l’ancienne visite reste joignable par son adresse et par un bouton « Ancienne visite » dans l’aide.
- **Correction au registre** : le peintre compte douze palettes (la passe 2 en annonçait sept).
- **Invariants conservés** : aucun appel réseau, aucun stockage dans la galerie, un seul `innerHTML` dans le moteur, tarifs toujours marqués « démonstration », aucune affirmation d’exposition publique, rien d’envoyé à un serveur. `gallery-mix.js`, `commerce-model.mjs`, le moteur classique, les textes et les prix de l’accueil ne sont pas modifiés.
- **Tests** : `tests/rotonde-collection.test.mjs` (six tests) et `tests/rotonde-surmesure.test.mjs` (dix tests : demande nettoyée, erreurs, résumé et objet, libellés, accès de partout, baies réservées, compositions, peintre panoramique, branchement, mention « démonstration »). 163 tests passent ; cohérence : 22 contrôles, 0 erreur. Chaîne `?v=20261225reel3`.
- **Vérifié en local** (sans carte graphique) : sur ordinateur, de nuit, la nef entière et les quatre murs sur mesure ; sur téléphone simulé, de nuit, la carte d’arrivée et ses portes, le menu, la fiche de demande et le texte qu’elle prépare, le cartel d’un mur sur mesure, le cartel d’un mur à huit cadres avant et après l’essai d’une image. Aucun pixel blanc pur, aucune erreur de console. Une erreur trouvée en chemin (le cartel d’un mur sur mesure rafraîchi après la pose d’un tableau) est corrigée.
- **Non vérifié** : vrais appareils (coût de la peinture de fond sur un téléphone modeste), version anglaise à l’écran, vraies messageries.
- **Ma critique** : les 34 tableaux sont des variations d’un même sujet (un astre sur un horizon) — la critique a raison, il faut d’autres sujets avant d’en accrocher davantage ; le lien d’un tableau charge toujours toute la visite ; l’affiche reste sombre ; l’accueil n’a pas bougé ; la fiche de pré-réservation d’un cadre garde son champ e-mail obligatoire et son adresse Gmail. Suite de la boucle : la page légère du prénom et l’accueil, puis l’affiche et les sujets du peintre.
- État : construit sur la branche `feat/reel-r3-20261224` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 4 » : la page du tableau et l’accueil — 25 décembre 2026
- **Mise en ligne de la passe « réel 3 »** : PR #133 fusionnée (`main` `dbd20ec`), déploiement GitHub Pages constaté sur cette révision le 25 décembre à 0 h 45 (heure de Paris) ; contrôle de santé du site public et cohérence réussis du premier coup.
- **Ce que cette passe traite** : les deux premières priorités de la critique n° 3 — l’ami qui ouvre un lien de tableau chargeait toute la visite (environ 2,3 Mo, plus de dix secondes), et l’adresse du musée ouvrait encore la page d’accueil d’avant.
- **Livré dans cette passe**
  1. **La page du tableau** (`tableau/index.html`, `accueil-prenom.js`, `accueil-prenom.css`, `rotonde-cimaise.mjs`, `rotonde-tableau.mjs`) : une page très légère où le tableau se peint en deux dimensions, accroché dans un cadre doré sous son applique, sur la tenture bleu nuit. **Neuf fichiers, 53 Ko compressés** (mesuré sur le banc d’essai), tableau visible en une seconde environ. « Voici le tableau de Léa. » pour l’invité, puis le champ « Votre prénom » ; « Envoyer mon tableau », « Mon affiche » et « Le voir accroché au musée » pour celui qui a peint le sien.
  2. **Le prénom voyage après « # »** : le lien d’un tableau est `…/the-unreal-museum/tableau/#tableau=Léa`. Cette partie d’une adresse n’est jamais envoyée à l’hébergeur. Les liens d’avant (`?scene=rotonde&tableau=Léa`) restent lus. Après chaque peinture, l’adresse de la page et son titre suivent le prénom.
  3. **L’accueil** : la première section est ce même tableau — « Quel tableau porte votre prénom ? », le champ, le cadre. Dessous, **le temple de nuit** (vue réelle de l’entrée de la visite, `assets/accueil/`) avec « Un musée pour celles et ceux qu’on n’expose nulle part. », le bouton « Entrer dans le musée » et trois chemins : « Accrocher mon image » (devant le mur 07 de la galerie), « Demande sur mesure » (devant le mur 01), « Pré-réserver une place ». Plus de lien vers l’ancien musée dans cette section. L’image de l’ancien haut de page n’est plus chargée.
  4. **Aperçu des liens partagés** : titre « Quel tableau porte votre prénom ? » et nouvelle image (`assets/og/partage-prenom.jpg`, trois tableaux de prénoms dessinés par la page elle-même).
  5. **Affiche du tableau de prénom** : composée en deux dimensions (lampe allumée, cadre doré, plaque lisible, haut et bas calmes), la même sur la page du tableau et dans la visite. Elle imprime l’adresse du musée.
  6. **Dans la visite** : un lien de tableau mène droit devant lui, sans rejouer l’entrée ; le cartel du tableau ne porte plus de rang de visite.
  7. **Peintre** : la lueur de l’astre descend sur la terre, le bord de l’astre et le temple sont posés à la touche (plus de trait fin ni de pictogramme), un astre clair ressort sur un ciel clair, plus de trame quadrillée sur les petites toiles.
- **Décisions prises ici, à confirmer par Guillaume**
  - Les chiffres du haut de l’accueil (« 006 exemples, 2 cadres partenaires, 104 places fondatrices, 4 socles ») décrivent l’offre de l’ancienne visite, alors que l’entrée est désormais la Rotonde (116 cadres, 4 murs sur mesure). Ils sont **gardés dans la page mais masqués** en haut de l’accueil ; la section de pré-réservation, plus bas, parle toujours de 104 places. **Contradiction ouverte** : quels chiffres le musée annonce-t-il ?
  - Le bouton « Exposer une création » du haut de page (boîte de dialogue de l’ancienne visite) est remplacé par « Accrocher mon image », qui mène à la galerie de la Rotonde. La boîte de dialogue reste accessible depuis la section de l’offre.
- **Contrôles partagés mis à jour** (l’invariant « l’accueil ouvre la Rotonde » est conservé et précisé) : `museum-coherence.mjs` accepte, en plus des liens vers l’entrée, des liens directs vers un mur de la galerie (`&oeuvre=mur-NN`) ; `tem-v3-preview.mjs` vérifie que le second chemin du haut de page mène à un mur de la galerie de la Rotonde, au lieu d’ouvrir la boîte de dialogue de l’ancienne visite (qui reste contrôlée par le bouton de l’offre).
- **Invariants conservés** : la page du tableau et l’accueil n’envoient rien, n’enregistrent rien, ne construisent aucun HTML à partir du texte du visiteur ; même filtre des mots à l’écriture et à la lecture d’un lien ; aucun appel réseau dans les modules de la Rotonde ; tarifs marqués « démonstration ». `gallery-mix.js`, `commerce-model.mjs`, `app.js`, le moteur classique et les prix ne sont pas modifiés.
- **Tests** : `tests/rotonde-accueil.test.mjs` (six tests : mise en place du cadre, ordre du dessin, affiche, câblage de l’accueil, rien d’envoyé ni d’enregistré, poids inférieur à 30 Ko pour les modules de la page). 169 tests passent ; cohérence : 22 contrôles, 0 erreur. Chaîne `?v=20261225reel4`.
- **Vérifié en local** (sans carte graphique) : la page du tableau et l’accueil, sur téléphone simulé et sur ordinateur — exemple, mot refusé, prénom peint, adresse et titre qui suivent, affiche, lien reçu, passage à la visite sans l’entrée ; le tableau de prénom dans la visite (carte, cartel, affiche, lien d’avant). Les deux contrôles de navigateur de l’intégration continue qui touchent l’accueil (`tem-v3-preview.mjs`, `tem-visit-entry.mjs`) rejoués en local : réussis. Aucune erreur de console.
- **Non vérifié** : vrais téléphones et navigateurs internes (TikTok, Instagram), partage natif et enregistrement de l’affiche sur un vrai appareil, aperçu du lien dans de vraies messageries, version anglaise (la page du tableau et l’accueil sont en français seulement).
- **Ma critique** : l’accueil pèse encore environ 300 Ko (polices et scripts de l’ancienne visite) — seule la page du tableau est vraiment légère ; les tableaux montrent toujours le même sujet ; les cadres de la Rotonde (bronze, boules aux angles) sont moins beaux que ceux de la galerie ; rien n’est gardé d’une visite à l’autre ; pas d’anglais sur la page du tableau. Suite de la boucle : sujets du peintre, « offrir un tableau », peinture filmée, architecture.
- État : construit sur la branche `feat/reel-r4-20261225` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 5 » : murs monumentaux, tableau à deux prénoms, parcours sur téléphone — 25 décembre 2026
- **Mise en ligne de la passe « réel 4 »** : PR #134 fusionnée (`main` `5fed321`), déploiement GitHub Pages constaté sur cette révision le 25 décembre à 1 h 11 (heure de Paris) ; les quatre contrôles de `main` (déploiement, cohérence, santé du site public, contrôles 3D) réussis sur cette révision.
- **Ce que cette passe traite** : la critique n° 4 (état de la passe 3), d’abord ses trois points « sans attendre », puis ses deux premières priorités (la porte d’arrivée qui ne menait pas au cadre, les murs sur mesure trop petits et sans essai), et ses remarques sur le téléphone.
- **Corrigé sans attendre**
  1. **Prix de l’accueil** : chaque endroit où un montant s’affiche dit désormais « démonstration » — légende et note des deux grilles, fiche « Sol S01 », fiches de l’ancienne visite (« TARIF DE DÉMONSTRATION » à la place de « TARIF INDICATIF »). Aucun montant, ni `app.js`, ni `commerce-model.mjs`, ni `gallery-mix.js` ne sont modifiés : seuls des textes fixes de `index.html` changent.
  2. **Cartel d’un mur** : son texte est lu au moment où il s’affiche (il suit ce qui est accroché) ; le mur 05 dit dès le premier arrêt que son cadre reste libre.
  3. **Pastille « Sur mesure »** : sa règle de style ne perd plus contre celle des boutons de format.
- **Livré dans cette passe**
  1. **Murs sur mesure monumentaux** : les quatre compositions montent jusqu’à 3,70 m (zone d’accrochage de 4,2 m, tenture comprise), au lieu de tenir dans les 2,4 m des murs à cadres. Triptyque « Légende » (un lancement), cinq toiles en arche « Éternité » (un hommage), diptyque « Toi & Moi » (un mariage : deux toiles, deux astres), toile monumentale « Bienvenue » (une naissance) — elle remplace le panorama. Le cartel dit la taille, l’exemple et son usage, puis « Sur devis : format, durée et mise en scène se décident avec vous. » Aucun prix sur ces murs.
  2. **« Essayer mon image » sur un mur sur mesure** : l’image du visiteur couvre toute la composition (recadrée, jamais déformée), chaque toile en montre sa part. Puis « Demander ce mur » ouvre la demande, qui porte le mur essayé ; « Revoir l’exemple » rend l’exemple du musée. L’image reste sur l’appareil ; rien ne dit qu’elle est exposée.
  3. **La porte « Accrocher mon image » de la carte d’arrivée** mène au cadre, ouvre son cartel, et l’accrochage se joue à l’arrivée (avec un garde-fou si le trajet est interrompu).
  4. **Tableau à deux prénoms** : « Léa & Tom », « Tom et Léa » ou « Léa + Tom » donnent le même tableau, dans les deux sens — deux astres de taille voisine, côte à côte, entiers dans le ciel à tous les formats, sans nuage ni lune devant eux. L’accueil et la page du tableau y invitent ; affiche « Tableau à deux prénoms » ; textes au pluriel dans la visite. Longueur maximale d’un prénom portée de 24 à 32 signes.
  5. **Peintre** : six sujets (astre, deux astres, croissant, comète, aurore, arche de pierre) tirés d’une suite à part ; la toile naît sous les yeux (toile apprêtée, dessin au fusain, passes de peinture), se revoit en la touchant ; palette « azur » refaite (ciel franc, astre doré) parce que l’astre blanc s’y perdait dans les nuages.
  6. **Demande sur mesure** : bandeau « SUR DEVIS · rien à payer ici », son propre « Et ensuite ? », un champ facultatif pour un lien vers des images ou un site, l’adresse de destination écrite en clair, un seul nom partout (« Demande sur mesure »). Le texte d’un projet ne se retrouve plus dans la note d’une pré-réservation.
  7. **Pré-réservation dans la salle** : l’e-mail devient facultatif (la demande part de la messagerie du visiteur, qui porte déjà son adresse). Le formulaire de l’accueil, lui, ne change pas.
  8. **Téléphone** : arrivée dans la galerie de trois quarts, face au premier grand mur (dans l’axe, la nef n’était qu’une bande étroite) ; la traversée du portail glisse vers cette pose ; barre des formats repliée en deux lignes (« Exposez dès … par mois » / « Démonstration · voir les formats »), dépliable ; cartel replié dès que son texte dépasse deux lignes ; recul plus grand devant un mur monumental (il tient entier au-dessus du cartel) ; menu qui commence par « Mon prénom », « Sur mesure », « Partager ».
  9. **Collection du musée** : chaque tableau apparaît en une seconde au lieu de surgir ; quatre mots changés (plus de prénoms parmi eux, plus deux orangés sur le mur 07).
  10. **Image d’aperçu des liens** refaite avec le peintre actuel (« Léa », « Tom », « Inès »), pour que l’aperçu montre les tableaux que ces prénoms donnent vraiment.
- **Décisions prises ici, à confirmer par Guillaume**
  - Les quatre usages nommés sur les murs sur mesure (lancement, hommage, mariage, naissance) et la phrase « Sur devis : format, durée et mise en scène se décident avec vous. » : c’est une proposition de formulation, l’offre réelle reste à définir par lui.
  - E-mail facultatif dans la pré-réservation de la salle.
  - **Le peintre change encore** (sujets, palette « azur », deux prénoms) : le tableau d’un prénom n’est donc pas encore définitif. Il faudra le figer (ou le versionner) avant toute publicité, sans quoi un tableau déjà partagé changerait.
  - Le plafond de poids des modules de la page du tableau passe de 30 à 33 Ko compressés (le peintre a grossi de 3 Ko) ; la page entière pèse 58 Ko compressés sur le banc d’essai (53 auparavant).
- **Invariants conservés** : aucun appel réseau dans les modules de la Rotonde ni dans la page du tableau, aucun stockage dans la galerie, le prénom et la page légère ; un seul `innerHTML` dans le moteur ; texte du visiteur posé par `textContent`, `value` ou dessin ; même filtre des mots, appliqué aux deux prénoms d’un couple ; tarifs marqués « démonstration », y compris barre des formats repliée et cartel replié ; rien ne dit qu’une image essayée est exposée. Moteur classique, `app.js`, `gallery-mix.js`, `commerce-model.mjs` et prix non modifiés.
- **Tests** : 178 tests passent (neuf de plus : deux prénoms, recadrage sur un mur sur mesure, prix de l’accueil, porte d’arrivée, cartel, pastille et menu, e-mail facultatif, arrivée sur téléphone) ; cohérence : 22 contrôles, 0 erreur ; analyse statique : 0 erreur. Chaîne `?v=20261225reel5`.
- **Vérifié en local** (sans carte graphique) : parcours complet sur téléphone simulé et sur ordinateur — porte d’arrivée, menu, mur 05, mur sur mesure (cartel, essai d’une image en portrait et en paysage, demande préparée, retour à l’exemple), pré-réservation sans e-mail ; arrivée dans la galerie par le portail, de jour et de nuit ; page du tableau avec deux prénoms, lien reçu dans l’autre sens, passage à la visite ; tableau de prénom dans la visite. Les deux contrôles de navigateur de l’intégration continue qui touchent l’accueil rejoués en local : réussis. Aucune erreur de console.
- **Non vérifié** : vrais téléphones et navigateurs internes (TikTok, Instagram), choix d’une image depuis une vraie photothèque, ouverture réelle de la messagerie, version anglaise relue par un anglophone ; la page publique n’a pas pu être ouverte depuis l’atelier (le déploiement est constaté par GitHub).
- **Ma critique** : sur ordinateur, le premier vers du cartel d’un mur sur mesure passe encore à la ligne ; la composition en arche garde un bas sombre ; les tableaux du musée restent d’une seule « main » ; la Rotonde (cadres de bronze, colonnes coiffées d’un cube, rochers à facettes) est en retard sur la galerie ; rien n’est gardé d’une visite à l’autre ; pas d’anglais sur la page du tableau. Suite de la boucle : critique n° 5 par l’agent, puis l’architecture de la Rotonde.
- État : construit sur la branche `feat/reel-r5-20261225` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 6 » : la Rotonde (vraie nuit, colonnes, blocs, dorure) — 25 décembre 2026
- **Mise en ligne de la passe « réel 5 »** : PR #135 fusionnée (`main` `1d029a9`), déploiement GitHub Pages constaté sur cette révision le 25 décembre à 2 h 26 (heure de Paris) ; les quatre contrôles de `main` réussis sur cette révision.
- **Interruption** : vers 3 h 30, la limite d’utilisation du forfait a arrêté le travail et l’agent critique n° 5 ; reprise à 6 h 35, rien n’a été perdu. Demande de Guillaume à la reprise : viser 10/10 sur les six notes de la critique.
- **Ce que cette passe traite** : les défauts d’architecture de la Rotonde relevés depuis la critique n° 1 et jamais traités (colonnes « coiffées d’un cube », rochers à facettes, Rotonde pâle la nuit, cadres moins beaux que ceux de la galerie, fondu clair trop long à la fin de l’entrée), et le bandeau clair du haut de l’accueil.
- **Livré dans cette passe**
  1. **Vraie nuit dans la Rotonde** : les murs tombent dans la pénombre ; la rampe de la corniche, les appliques, le néon et le rayon de lune font la salle (`PHASES.nuit` : moins de ciel, de reflets et d’exposition ; lampes précalculées à 1,15 la nuit, part de jour presque inchangée). Le jour ne change pas.
  2. **Colonnes** : dans la Rotonde, chaque colonne porte un entablement en ressaut (une poutre de marbre coiffée de la corniche) qui rejoint l’angle des murs, à la place du dé isolé. Marbre propre aux colonnes : teinte par sommet, reste de clarté chaude la nuit. Les colonnes du temple de l’entrée ne changent pas.
  3. **Blocs de marbre flottants** (Rotonde et parvis) : de vrais blocs de carrière — six faces sciées bien planes, arêtes abattues, deux à quatre coins partis — au lieu de pavés à petites facettes. La forme se calcule sans WebGL et se vérifie dans les tests (solide fermé).
  4. **Dorure commune aux deux salles** : le profil de moulure et la feuille d’or sculptée (feuilles, perles) de la galerie passent dans `rotonde-decor.js` ; les cadres de la Rotonde sont refaits avec, coupés d’onglet, et gardent leur applique. Les cadres de la galerie sont inchangés.
  5. **Sculptures** : projecteur venu du haut et de face (il modèle la pierre), reste de clarté la nuit.
  6. **Entrée** : l’écran clair dure environ 0,9 s au lieu de 1,2 s ; les portes sont toujours franchies dans la lumière (le test d’origine est conservé tel quel).
  7. **Accueil** : le bandeau « Les créations ajoutées restent sur votre appareil. » passe sous le tableau ; le haut de la page commence par la question, et le tableau d’exemple tient entier dans le premier écran d’un téléphone.
  8. **Cartel des murs sur ordinateur** : un peu plus large, la ligne du prix ou de la taille tient sur une ligne.
- **Invariants conservés** : aucun appel réseau, aucun stockage ajouté ; un seul `innerHTML` dans le moteur ; tarifs marqués « démonstration ». La lumière précalculée (cartes de lumière) n’est pas recalculée : seuls ses dosages à l’affichage changent ; l’entablement des colonnes n’y figure donc pas (il est éclairé comme les fûts). Moteur classique, `app.js`, `gallery-mix.js`, `commerce-model.mjs` et prix non modifiés.
- **Tests** : 184 tests passent (six de plus, dans `tests/rotonde-salle.test.mjs`, qui chargent la bibliothèque 3D du dépôt pour vérifier les géométries) ; cohérence : 22 contrôles, 0 erreur ; analyse statique : 0 erreur. Chaîne `?v=20261225reel6`.
- **Vérifié en local** (sans carte graphique) : Rotonde de nuit et de jour sur ordinateur et sur téléphone simulé (arrivée, cadre libre, sculpture, œuvre, colonne vue de côté) ; entrée image par image ; nef et cadres de la galerie inchangés ; haut de l’accueil sur téléphone et ordinateur ; les deux contrôles de navigateur de l’intégration continue qui touchent l’accueil et l’entrée rejoués en local : réussis. Aucune erreur de console.
- **Non vérifié** : vrais téléphones, fluidité réelle (le banc d’essai n’a pas de carte graphique), navigateurs internes.
- **Ma critique** : l’entablement des colonnes ne projette pas d’ombre précalculée sur les murs ; de face, la poutre reste massive ; la nuit, la voûte reste très éclairée par rapport aux murs ; le portail vu de la nef n’est pas retouché. Suite : critique n° 5 (reprise après l’interruption), puis ce qu’elle demande pour 10/10.
- État : construit sur la branche `feat/reel-r6-20261225` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 7 » : le film du tableau, le mur peint aux mots du visiteur, le cartel de téléphone — 25 décembre 2026
- **Mise en ligne de la passe « réel 6 »** : PR #136 fusionnée (`main` `cb2799a`), cinq contrôles réussis sur `98d422a` avant fusion ; déploiement GitHub Pages constaté sur `cb2799a` le 25 décembre à 6 h 59 (heure de Paris) ; les quatre contrôles de `main` réussis sur cette révision.
- **Critique n° 5** (agent indépendant, sur l’état de la passe 5) : réalisme 7, simplicité 6,5, grandiose 7,5, envie de partager 8, parcours de l’artiste 6, demandes particulières 7. À la demande de Guillaume (« 10/10 sur tout »), elle dit ce qui manque et où le dix s’arrête : réalisme 8,5 atteignable (un navigateur de téléphone calcule la lumière en direct, sans image ajoutée) ; simplicité 10 à portée mais à constater sur de vrais téléphones ; grandiose 9 ; partage 9 (sans serveur : ni compteur, ni œuvres des autres, ni aperçu de lien au prénom) ; artiste 8 à 8,5 (sans serveur, personne d’autre ne voit l’œuvre : un essai, un objet à publier et une demande, pas une exposition) ; sur mesure 9 (la demande finit dans une messagerie). Ces plafonds sont à dire au propriétaire tels quels.
- **Livré dans cette passe**
  1. **« Filmer la peinture »** (accueil et page du tableau) : un film vertical de sept secondes (720 × 1280, 30 images par seconde) — la toile apprêtée, le tracé, le tableau qui naît, le tableau fini avec son cadre, sa plaque, l’adresse et « et le vôtre ? ». La page dessine chaque image et le navigateur enregistre sa propre toile (MP4 là où il sait, WebM sinon) ; rien ne part sur le réseau, rien n’est gardé. Le bouton n’existe que là où le navigateur sait enregistrer. Le film se regarde, s’enregistre (`tableau-lea.mp4`) ou se partage (feuille de partage du téléphone quand elle accepte un fichier). Tout l’atelier du film vit dans `accueil-film.mjs`, chargé au premier toucher : la page du tableau garde son poids d’ouverture.
  2. **Le mur sur mesure peint aux mots du visiteur** : sur chaque mur sur mesure, un troisième chemin passe devant l’image et la demande — « Écrire nos prénoms » (mariage), « Écrire son prénom » (naissance), « Écrire un nom » (lancement, hommage). Le visiteur écrit un nom et, s’il veut, une date ou une dédicace ; le musée peint toute la composition sous ses yeux en cinq secondes et demie, sur son appareil (deux prénoms : deux astres). La plaque de laiton du mur est regravée à ses mots (« Léa & Tom · 14 juin 2027 ») ; « Demander ce mur » emporte le mur, la composition et les mots ; « Revoir l’exemple » rend le mur au musée. Même filtre de mots que partout (la fiche du cartel sert à écrire) ; champ vide : retour à l’exemple.
  3. **Plaques** : toutes les plaques sont posées sur la tenture, sous les cadres (la cimaise du soubassement les cachait à moitié) ; celles des murs sur mesure sont deux fois plus grandes et disent l’usage (« N° 01 · Sur mesure · Lancement »).
  4. **Cartel de téléphone** : la deuxième ligne, celle qui reste visible replié, dit l’essentiel — « Cadre libre 2 sur 3 · … » (ou « Votre image, à l’essai · … ») sur un mur à cadres, « Pour un mariage · se demande sur devis » sur un mur sur mesure. Pendant que le musée peint, seul le texte du cartel suit : les boutons et « Plus » ne sont plus refaits sous le doigt. Repliés, les boutons portent un libellé d’un ou deux mots avec leur icône (« Mon image », « Réserver », « Demander », « Nos prénoms ») ; dépliés, le libellé entier ; un lecteur d’écran lit toujours le libellé entier.
  5. **Le message du haut** prend, sur téléphone, la place du titre de la salle (à gauche des boutons) : il ne couvre plus la lampe ni le haut du cadre.
  6. **« 0/5 »** : le compteur de la chasse n’apparaît qu’au premier éclat trouvé.
  7. **L’auteur est reconnu dans la visite** : depuis la page du tableau, « Le voir accroché au musée » porte le signe `#mon-tableau=` pour celui qui vient de peindre son prénom ; la visite lui dit « votre tableau », puis remet l’adresse sous la forme ordinaire `#tableau=` (un lien recopié ne transmet pas le signe ; il ne change que des mots et l’ordre des boutons).
  8. **L’affiche et le film d’un prénom impriment l’adresse de la page du tableau** (`gbostudio.fr/the-unreal-museum/tableau`, 58 Ko à l’ouverture) et non plus celle de l’accueil (311 Ko) : celui qui recopie l’adresse arrive sur la page la plus légère.
  9. **Fichiers** : les accents sont ramenés à leur lettre dans les noms de fichier (`tableau-lea-tom.jpg`).
  10. **Accueil, téléphone** : chaque carte de prix porte « Tarif de démonstration ».
  11. **Affiche de l’artiste** : « À l’essai au musée » et « essayez votre image » remplacent « Avant-première » et « entrée libre » ; son volet ne dit plus « telle qu’elle sera accrochée ».
  12. **Arche** : les nappes de lumière des appliques ne débordent plus sur la toile voisine (deux nappes superposées brûlaient le haut des toiles).
- **Décisions prises par l’agent, à confirmer par le propriétaire** : (a) l’adresse imprimée sur l’affiche et le film est celle de la page du tableau, plus longue mais cinq fois plus légère ; (b) le compteur de la chasse est caché avant le premier éclat ; (c) les plaques sont posées sur la tenture ; (d) les mots de l’affiche de l’artiste.
- **Invariants conservés** : aucun appel réseau, aucun stockage ; un seul `innerHTML` dans le moteur ; texte du visiteur posé par `textContent`, `value` ou dessin sur toile ; même filtre de mots ; rien ne dit qu’une œuvre ou un mur est exposé au public (« Vous seul le voyez : rien n’est envoyé ») ; prix marqués « démonstration », cartel replié compris. Moteur classique, `app.js`, `gallery-mix.js`, `commerce-model.mjs` et les prix : non touchés. Poids de la page du tableau : 33 427 octets compressés pour un plafond de 33 792 (plafond inchangé) ; le module du film, 3 276 octets, n’est chargé qu’au toucher.
- **Tests** : 201 tests passent, dont les 6 des scripts de contrôle (11 de plus : `tests/rotonde-film.test.mjs` — durée et étapes du film, choix du format, image du film, prise complète avec un enregistreur de banc, atelier du film, noms de fichier, mur peint, cartel, auteur reconnu, adresse imprimée) ; tests des actions des murs sur mesure et des textes mis à jour pour les trois chemins et les libellés courts ; cohérence : 22 contrôles, 0 erreur ; analyse statique : 0 erreur. Chaîne `?v=20261225reel7`.
- **Vérifié en local** (sans carte graphique) : film enregistré sur le banc téléphone (MP4 h264, 720 × 1280, 7,2 s, environ 1 Mo, images extraites et regardées) ; mur peint sur téléphone et ordinateur simulés (mariage, naissance, lancement, hommage), plaque gravée lue de près, retour à l’exemple, demande préremplie ; cartel replié ; cartes de prix de l’accueil ; lien de l’auteur de la page du tableau à la visite ; aucune erreur de console.
- **Non vérifié** : l’enregistrement du film sur de vrais téléphones (Safari d’iPhone, navigateurs internes de TikTok et d’Instagram, où l’enregistrement d’une toile peut manquer : le bouton ne s’affiche alors pas) ; la feuille de partage avec un fichier vidéo ; fluidité réelle.
- **Ma critique** : le peintre n’a toujours que six sujets et une seule main (prochaine passe, puis il faudra le figer) ; l’accueil pèse toujours 311 Ko et garde son en-tête à bouton ; l’affiche de l’artiste reste une capture de la salle, sombre — à recomposer en 2D comme celle du prénom ; la fiche de demande garde cinq types qui ne sont pas les usages des murs ; aucune silhouette ne donne l’échelle.
- État : construit sur la branche `feat/reel-r7-20261225` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 8 » : l’affiche de l’artiste composée en 2D, la fiche de demande, l’accueil allégé — 25 décembre 2026
- **Mise en ligne de la passe « réel 7 »** : PR #137 fusionnée (`main` `8f6b4a2`), cinq contrôles réussis sur `cda108b` avant fusion ; déploiement GitHub Pages constaté sur `8f6b4a2` le 25 décembre à 7 h 41 (heure de Paris) ; les quatre contrôles de `main` réussis sur cette révision. Une copie figée de la passe 7 a été remise à l’agent critique n° 6 (rapport attendu).
- **Ce que cette passe traite** : les deux actions « à faire en premier » de la critique n° 5 qui restaient — l’affiche de l’artiste et le poids de l’accueil — et la fiche de demande sur mesure.
- **Livré dans cette passe**
  1. **L’affiche d’une œuvre essayée est composée en deux dimensions**, comme celle du tableau de prénom : l’image du visiteur, nette, dans un cadre doré à sa forme, sous une applique allumée, sur la tenture ; son nom en grand, le titre sur la plaque, le musée et son adresse (`rotonde-affiche.mjs`, sans DOM ni réseau). Avant : une capture de la salle, sombre, le nom posé sur une lampe éteinte. La salle n’est plus photographiée que si l’image n’est pas lisible.
  2. **La même affiche depuis les trois endroits, premier geste après l’essai** : cadre libre de la Rotonde (« Mon affiche », puis « Partager »), cadre de la nef, mur sur mesure. Sur un mur sur mesure, l’affiche montre la composition entière : chaque toile, dans son cadre et sous son applique, porte sa part de l’image. Un mur peint aux mots du visiteur a aussi son affiche (« Un mur peint pour · Léa & Tom », plaque « Léa & Tom · 14 juin 2027 ») : les mots suffisent, rien à signer.
  3. **Signer son œuvre : un seul vocabulaire.** Dans la Rotonde comme dans la nef, la fiche demande le titre de l’œuvre et le nom de l’artiste (avant, dans la Rotonde : « Titre », « Petite description ») ; le cartel dit « Œuvre de … ». Sur un mur sur mesure, écrire le mot à peindre et signer son image sont deux questions distinctes de la même fiche (`openCaption(exhibit, ask)`) : le mot ne signe rien, la signature ne repeint rien ; le filtre commun passe avant l’une comme l’autre.
  4. **Fiche de demande sur mesure** : ses types sont les usages des murs — mariage, naissance, hommage, lancement ou marque — plus « autre projet » ; venue d’un mur, la demande arrive avec l’usage de ce mur coché (« Type de projet : Mariage » dans le message). La pré-réservation d’un cadre déjà choisi ne redemande plus le format ; « facultatif » partout.
  5. **Appliques de la Rotonde** : une fente de lumière sous la rampe, franche la nuit ; un cadre libre l’allume quand une image y est posée ; la nuit, l’or des cadres prend cette lumière au lieu de s’éteindre avec la salle.
  6. **Accueil plus léger** : un seul fichier de Cormorant droit (le 500, celui de la page du tableau, sert de 400 à 600) et un seul italique ; cinq polices au lieu de sept, 46 Ko de moins à l’ouverture.
  7. **En-tête de l’accueil sur téléphone** : une ligne (la marque et le menu), 56 points au lieu de 96 ; le bouton doré « Entrer dans le musée » n’y est plus (il reste dans le menu, sous le tableau et dans l’en-tête sur ordinateur). Le tableau d’exemple tient entier, avec son lien, dans le premier écran.
  8. **Cartel sur téléphone** : le rang d’un arrêt (« 8 / 38 ») ne s’affiche plus ; il reste sur ordinateur.
- **Décisions prises par l’agent, à confirmer par le propriétaire** : (a) l’en-tête d’une ligne sans bouton sur téléphone (il revient sur une décision de mise en page du 5 décembre : « deux lignes, la marque et le bouton restent ») ; (b) les types de la fiche de demande ; (c) le Cormorant 500 pour tout l’accueil (les textes en 400 sont un peu plus gras) ; (d) dans la Rotonde, « Signer mon œuvre » remplace « Titre et description ».
- **Invariants conservés** : aucun appel réseau, aucun stockage ; un seul `innerHTML` dans le moteur ; texte du visiteur posé par `textContent`, `value` ou dessin sur toile ; même filtre de mots (signature et mot à peindre) ; l’affiche dit « À l’essai au musée », jamais que l’œuvre est exposée ; prix marqués « démonstration ». Moteur classique, `app.js`, `gallery-mix.js`, `commerce-model.mjs` et les prix : non touchés. Poids de la page du tableau : inchangé (l’affiche de l’artiste ne s’y charge pas).
- **Tests** : 207 tests passent, dont les 6 des scripts de contrôle (6 de plus : `tests/rotonde-affiche.test.mjs` — taille d’une image, affiche d’un cadre pour six formes d’image, mise à plat d’un mur, part d’image de chaque toile sans déformation, dessin de l’affiche d’un mur, branchement dans les trois endroits et mots de l’affiche) ; tests de la fiche du cartel, des actions et de la demande mis à jour ; cohérence : 22 contrôles, 0 erreur ; analyse statique : 0 erreur. Chaîne `?v=20261225reel8`.
- **Vérifié en local** (sans carte graphique) : les quatre affiches (cadre de la Rotonde en largeur, cadre de la nef en hauteur, arche avec une image, diptyque peint à deux prénoms) enregistrées depuis le banc téléphone et regardées ; signature dans la Rotonde ; demande venue du mur du mariage (usage coché, message relu) ; pré-réservation d’un cadre choisi ; appliques allumées de nuit, sur ordinateur et téléphone ; haut de l’accueil sur téléphone (en-tête de 56 points, tableau entier dans l’écran) et sur ordinateur ; polices chargées par l’accueil relevées (cinq) ; les deux contrôles de navigateur de l’intégration continue rejoués : code 0.
- **Non vérifié** : vrais téléphones ; la feuille de partage du téléphone avec l’affiche ; le rendu du Cormorant 500 sur les longs textes de l’accueil, jugé seulement sur capture.
- **Ma critique** : l’accueil pèse encore environ 265 Ko (la vraie réponse serait une page d’entrée légère, le reste derrière : elle touche les contrôles de l’intégration continue, à faire à part) ; la visite pèse toujours 2,3 Mo ; le peintre n’a toujours que six sujets et une main ; aucune silhouette ne donne l’échelle ; la demande n’a ni délai de réponse ni trace (délai : au propriétaire).
- État : construit sur la branche `feat/reel-r8-20261225` ; fusion et déploiement à constater dans l’historique de `main`.

## Correctif : les quatre murs sur mesure montraient la même toile — 25 décembre 2026
- **Mise en ligne de la passe « réel 8 »** : PR #138 fusionnée (`main` `25b14ed`), cinq contrôles réussis sur `1fe22e1` avant fusion.
- **Régression relevée par la critique n° 6** (premier de ses huit défauts), introduite par la passe « réel 7 » et en ligne de 7 h 41 à ce correctif : l’état d’un mur sur mesure contenait un champ `word` vide, prévu pour le mot du visiteur, qui écrasait le mot de l’exemple du musée. Les quatre murs étaient donc peints à partir du même mot vide : une seule et même toile violette, alors que le cartel annonçait quatre exemples différents. Mes captures de la passe 7 la montraient ; je ne l’ai pas vue.
- **Correction** : le mot que le visiteur fait peindre a son propre champ (`said`) ; le mot de l’exemple n’est plus jamais écrasé. Un test le vérifie désormais (`tests/rotonde-surmesure.test.mjs` : l’état d’un mur ne redéfinit pas `word`, quatre mots donnent quatre plans différents).
- **Vérifié en local** : les quatre murs, sur téléphone simulé, montrent quatre exemples différents ; 208 tests passent ; cohérence : 22 contrôles, 0 erreur. Chaîne `?v=20261225reel8b`.
- **Leçon** : regarder chaque capture des murs d’exemple après toute modification de leur état, et ne pas se fier au seul texte du cartel.
- État : branche `fix/murs-sur-mesure-exemples` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 9 » : le peintre refait puis figé, le mot écrit dans les étoiles, la demande qui se remplit seule — 25 décembre 2026
- **Mise en ligne de la passe « réel 8 »** : déploiement GitHub Pages constaté sur `25b14ed` le 25 décembre à 8 h 19 (heure de Paris) ; les quatre contrôles de `main` au vert.
- **Mise en ligne du correctif des murs sur mesure** : PR #139 fusionnée (`main` `81f6e7b`), cinq contrôles réussis sur `461e99c` avant fusion ; déploiement constaté sur `81f6e7b` à 8 h 43. Sur `main`, le contrôle « Museum 3D checks » a d’abord échoué (délai de 30 s dépassé dans `tem-e2e.mjs`, le test du musée classique, sur un contenu identique à celui qui avait réussi avant la fusion) ; relancé une fois, il a réussi. Aucun fichier du musée classique n’avait changé, hors numéro de version.
- **Critique n° 6** (agent indépendant, sur la copie figée de la passe 7) : réalisme 7,5, simplicité 7, grandiose 7,5, envie de partager 8,5, parcours de l’artiste 6,5, demandes particulières 7,5. Ses huit défauts : (1) les quatre murs sur mesure montraient la même toile (corrigé ci-dessus) ; (2) le film est une affiche qui se remplit, muette, son adresse sous la légende de TikTok ; (3) le peintre inchangé : six sujets, une main, un temple en pictogramme, le mot nulle part dans l’image ; (4) rien n’a maigri, et le cadre du visiteur est le plus sombre du musée ; (5) l’artiste : mêmes images, meilleurs mots ; (6) la fiche de demande ignore ce que le mur sait ; (7) sur téléphone, le cadrage se dérègle après « Plus », « le tableau de Inès » ; (8) le décor : entablement sombre, porte blanche, portail devant un mur nu, aucune échelle. Rapport : `critique/p7/critique.md` (hors dépôt).
- **Ce que cette passe traite** : les défauts 3, 6 et 7, et l’idée n° 2 de la critique (« le nom dans l’image »). Les défauts 5 et une partie du 6 l’étaient déjà par la passe 8 (que la critique n’a pas vue). Restent pour la suite : 2 (le film), 4 (le poids), 8 (le décor).
- **Livré dans cette passe**
  1. **Le peintre a huit sujets et cinq mains.** Trois sujets sans astre s’ajoutent — une marine (un cap, son phare, une voile), un sous-bois, une ville la nuit au bord de l’eau — aux cinq ciels (astre, deux astres, croissant, comète, aurore). Deux mains s’ajoutent aux trois façons de poser l’huile : les aplats cernés d’un trait sombre et le lavis, où le papier reste visible. L’horizon varie de la moitié aux trois quarts de la toile. Les marques de machine sont retirées : l’arc de pierre, **le temple en pictogramme** (plus aucun tableau ne le porte), les lunes en billes (posées à la touche), l’aurore en barres (en voiles), le bord net des astres.
  2. **Le mot est écrit dans les étoiles de son tableau.** Chaque lettre est une petite constellation (ses étoiles reliées d’un trait fin, de grandeurs inégales) ; le mot se place dans le ciel sombre, à côté des astres, sur deux lignes s’il est long ; sur un ciel clair (un lavis, un horizon), les étoiles se posent à l’encre. Deux tableaux de même sujet et de même palette ne se ressemblent donc plus. Un mot d’un autre alphabet n’est pas écrit (jamais à moitié). La fiche du tableau le dit : « Dans son ciel, les étoiles écrivent Inès. »
  3. **Sur un mur en plusieurs toiles, le mot se répartit sur les toiles** sans qu’une lettre soit coupée : « COL · LECT · ION » sur le triptyque, « MOI » et « & TOI » au-dessus de chacun des deux astres du diptyque, les cinq lettres de « MERCI » qui montent et redescendent avec l’arche. Une marque ou un couple voit son nom en grand dans l’image, et plus seulement sur la plaque.
  4. **La fiche du tableau** (accueil et page du tableau) : ce que le musée a peint, sa palette, sa main, et sa rareté (« Une marine de cette couleur : un prénom sur 100 ») ; le message d’envoi dit le sujet et les étoiles.
  5. **Le peintre est figé** : un test garde l’empreinte du plan de trente-quatre tableaux et le nombre de touches de cinq d’entre eux. Un prénom déjà envoyé garde son tableau ; changer le peintre demande désormais une décision écrite ici.
  6. **Les quatre murs sur mesure ont quatre exemples choisis à l’œil** : une ville (« Collection », lancement), une marine d’or (« Merci », hommage), deux astres (« Toi & Moi », mariage), un astre à anneaux dans l’aube (« Alba », naissance). Un mur entier n’est jamais peint sous 384 points, même sur un appareil lent.
  7. **La demande reprend ce que le mur sait** : la phrase du projet arrive écrite (« Un diptyque pour notre mariage, peint pour « Léa & Tom ». »), la date vient de la dédicace quand elle se lit comme une date, l’usage est coché ; ce que le visiteur écrit lui-même n’est jamais remplacé. « Envoyer ma demande » reste visible au bas de la fiche. Sur un mur sur mesure, « Demander » est le deuxième bouton sur téléphone (l’image passe derrière « Plus »).
  8. **« Le tableau d’Inès »** : « de » s’élide devant une voyelle, un y suivi d’une consonne et les prénoms courants à h muet (« d’Hugo », mais « de Hamza », « de Yanis »), dans la page du tableau (titre, onglet, message) et dans tous les textes français de la visite.
  9. **Le cadrage revient** : déplier puis replier le cartel ramène la vue, même si l’on replie aussitôt ; un cartel refait (une image posée, un mur peint) recadre l’œuvre ; aucun déplacement inutile si la vue est déjà en place. Libellés courts : « Prénoms », « Prénom », « Réécrire ».
- **Décisions prises par l’agent, à confirmer par le propriétaire** : (a) le peintre a changé une dernière fois (les tableaux de prénom déjà partagés avant cette passe ne sont plus les mêmes) et il est maintenant figé ; (b) le temple n’apparaît plus dans les tableaux ; (c) les quatre mots d’exemple des murs sur mesure ; (d) le budget de poids de la page du tableau passe de 33 à 44 Ko compressés : ses modules pèsent 42,2 Ko au lieu de 32,6 (le peintre, 23,4 Ko au lieu de 14,7) ; c’est le prix des trois sujets, des deux mains et du mot dans les étoiles ; (e) « Demander » avant « Mon image » sur un mur sur mesure ; (f) la liste des prénoms à h muet.
- **Piste notée, non faite** : les commentaires du peintre pèsent environ 7 Ko compressés ; les retirer à la mise en ligne demanderait une étape de fabrication (le site est servi tel quel).
- **Invariants conservés** : aucun appel réseau, aucun stockage ; un seul `innerHTML` dans le moteur ; texte du visiteur posé par `textContent`, `value` ou dessin sur toile ; même filtre de mots partout (les mots peints sur un mur passent par la fiche du cartel et son filtre) ; rien n’affirme qu’une œuvre ou un mur est exposé ; prix inchangés, toujours « de démonstration » ; moteur classique, `gallery-mix.js`, `commerce-model.mjs` et `app.js` non modifiés. Le peintre ne relit jamais la toile qu’il vient de peindre.
- **Tests** : 217 tests passent, dont les 6 des scripts de contrôle. Nouveaux : `tests/rotonde-peintre.test.mjs` (6 tests : les mains et leurs parts, chaque sujet peint jusqu’au bout à trois formats, la fiche, la collection et les quatre murs, le mot dans les étoiles, le gel), l’élision, la demande préremplie, le recadrage, la non-régression des quatre exemples. Tests mis à jour pour des choix délibérés (chacun avec un commentaire daté) : ordre des boutons d’un mur sur mesure, appel de la demande, budget de poids, plancher de 384 points. Cohérence : 22 contrôles, 0 erreur. ESLint : 0 erreur, 19 avertissements (les mêmes qu’avant). Relectures locales des tests de bout en bout de l’intégration continue : 6 et 9 réussites.
- **Vérifié en local** (sans carte graphique) : planches du peintre (24 prénoms, puis 12 avec le mot dans les étoiles, puis les candidats des murs) ; page du tableau sur téléphone simulé avec « Inès » et « Léa & Tom » (titre, onglet, fiche, constellation) ; les quatre murs d’exemple ; le mur du mariage peint pour « Léa & Tom · 14 juin 2027 », puis la demande (usage coché, projet et date écrits, texte du visiteur conservé, e-mail complet, bouton d’envoi visible) ; le cadrage après « Plus », replié aussitôt, puis après une image posée ; le film (MP4, 720 × 1280, 7,2 s, 1 Mo) avec la constellation dans sa dernière image ; la nef de nuit sur ordinateur.
- **Non vérifié** : vrais téléphones ; la lisibilité de la constellation sur un petit écran réel (jugée sur des captures de 390 points de large) ; le film ailleurs que sur le banc ; l’anglais par un lecteur natif.
- **Ma critique** : le film n’a pas bougé (cadre fixe, muet, première image vide, adresse en bas) : c’est la prochaine passe, et le premier levier du partage. L’accueil pèse toujours environ 265 Ko et la page du tableau a pris 9,6 Ko (dont 3,5 pour le mot dans les étoiles). Le décor (entablement, voûte de nuit, portail vu de la nef, luciole dans la nef, silhouettes d’échelle) n’est pas traité. Sur l’arche, un mot long se découpe mal (« PO · URT · OU · JOU · RS ») : cinq lettres, une par toile, est le cas heureux. Près d’un grand astre, un mot long s’écrit petit. Sur un mur, la constellation est répartie par largeur de toile, pas par syllabe.
- État : construit sur la branche `feat/reel-r9-20261225` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 10 » : le film qui accroche, sa musique, et la zone sûre des affiches — 25 décembre 2026
- **Mise en ligne de la passe « réel 9 »** : PR #140 fusionnée (`main` `8a68f98`), cinq contrôles réussis sur `6260f0b` avant fusion ; déploiement GitHub Pages constaté sur `8a68f98` le 25 décembre à 9 h 20 (heure de Paris).
- **Ce que cette passe traite** : le défaut n° 2 de la critique n° 6 (« le film : une affiche qui se remplit, et son adresse est sous la légende ») et sa première idée (« le film qui accroche ») — pour elle, le premier levier du partage.
- **Livré dans cette passe**
  1. **Le film dure huit secondes et se déroule en cinq temps** : le tableau fini d’abord (une demi-seconde : c’est l’image que montre une vignette, au lieu d’une toile vide) ; la toile se vide ; le tableau renaît touche après touche pendant que l’objectif s’avance (le cadre grandit de 10 %, le prénom reste entier en haut) ; ses étoiles s’allument de gauche à droite et écrivent le prénom ; puis l’invitation.
  2. **L’invitation est écrite en grand au milieu de l’image** : « Et le tien ? », « Écris ton prénom sur », le nom du musée, l’adresse de la page. Tout tient entre 38 et 60 % de la hauteur et dans 72 % de la largeur : ni la légende d’une application (en bas), ni ses boutons (à droite) ne la couvrent. Le cadre du film pend plus haut ; le cinquième bas de l’image reste au mur.
  3. **Le film a sa musique, fabriquée dans la page** (aucun fichier, rien sur le réseau) : une note seule sur le tableau fini, une nappe douce et le frottement de la brosse pendant la peinture, cinq notes qui montent quand les étoiles s’allument, la note et sa quinte sur l’invitation. Chaque prénom a sa note (ré, mi, fa, sol ou la). Le son part dans le film et, doucement, dans le haut-parleur pendant la prise ; l’aperçu reste muet tant qu’on ne le touche pas.
  4. **Le son ne met jamais le film en danger** : il n’est enregistré qu’en MP4 H.264 + AAC (le seul que lisent tous les téléphones et toutes les applications) ; un navigateur qui sait le MP4 mais pas l’AAC garde un film muet ; une prise avec le son qui échoue est refaite une fois sans lui ; un son que le navigateur n’a pas réveillé n’est pas enregistré (il serait décalé).
  5. **Là où une vidéo ne se garde pas** (le navigateur interne de TikTok, d’Instagram, de Facebook… ou un navigateur qui ne sait pas enregistrer) : pas de bouton « Filmer » ; « Faire l’affiche » reste le second geste, et son volet propose « La peinture en plein écran » — le film rejoué sur fond noir, avec sa musique, pour qui filme son écran ; un toucher le referme. La détection du navigateur interne est celle de la visite, déplacée dans le module léger du tableau.
  6. **Deux gestes sous le tableau** : « Envoyer ce tableau » et « Filmer la peinture ». « Faire l’affiche » passe dans le volet du film (elle revient sous le tableau si le film est impossible ou échoue). L’écran du film ne dépasse plus la moitié de la hauteur de la page : « Enregistrer la vidéo » reste visible dessous. Filmer referme l’affiche ouverte.
  7. **Zone sûre des affiches** (prénom, œuvre essayée, mur entier) : le cadre prend au plus la moitié de la hauteur et pend plus haut ; le musée, l’adresse et l’invitation se serrent sous la plaque et finissent à 86 % de la hauteur (96 % avant) ; le bas de l’image reste au mur. La page et la visite demandent leur mise en place à la même fonction.
  8. **Sur un mur, le nom se place mieux** : un nom court (« Nike », « Alba ») s’écrit d’un seul tenant sur la toile du milieu — ou, sur deux toiles, sur celle que l’astre laisse libre ; deux prénoms prennent chacun leur côté, le « & » au milieu d’un triptyque (« LÉA · & · TOM ») ; une espace reste visible à l’intérieur d’une toile. Cette règle vit dans le module de la galerie : la page du tableau, qui n’a qu’une toile, ne la charge pas.
- **Décisions prises par l’agent, à confirmer par le propriétaire** : (a) le film a une musique, jouée aussi pendant la prise ; (b) « Faire l’affiche » dans le volet du film ; (c) pas de film à enregistrer dans les navigateurs internes ; (d) le tableau est plus petit sur les affiches (68 % de la largeur au lieu de 80 %), pour que les textes tiennent hors du bas de l’image ; (e) le module du film pèse 8,4 Ko compressés (3,2 avant) — il n’est chargé qu’au toucher ; la page du tableau passe à 43,5 Ko (la détection du navigateur interne et le branchement du son y entrent), pour un budget de 44.
- **Reste au propriétaire** : une adresse courte (un nom de domaine propre au musée) rendrait la fin du film bien plus efficace — « gbostudio.fr/the-unreal-museum/tableau » fait 38 caractères.
- **Invariants conservés** : aucun appel réseau, aucun stockage ; le module du film ne contient ni `innerHTML` ni adresse ; texte du visiteur posé par `textContent` ou dessin sur toile ; même filtre de mots ; rien n’affirme qu’une œuvre est exposée ; prix inchangés ; moteur classique, `gallery-mix.js`, `commerce-model.mjs` et `app.js` non modifiés ; le peintre figé n’a pas changé d’image (il rend seulement la position des étoiles du mot, pour que le film les allume — le test du gel passe sans modification).
- **Tests** : 222 tests passent, dont les 6 des scripts de contrôle. Les six tests du film sont réécrits d’après son nouveau déroulé (les mêmes intentions : court, en hauteur, MP4 d’abord, une seule prise rendue, chargé au toucher, sans réseau) et trois s’ajoutent : l’invitation dans la zone sûre, la musique (notes, durées, aucun clic, silence aux deux bouts), la lecture en plein écran. Un test de zone sûre couvre onze affiches (prénom, six formats d’œuvre, quatre murs). Tests mis à jour pour des choix délibérés, avec un commentaire daté : taille du cadre sur l’affiche, budget du module du film. Cohérence : 22 contrôles, 0 erreur. ESLint : 0 erreur, 19 avertissements (les mêmes).
- **Vérifié en local** (sans carte graphique) : le film enregistré par la page sur téléphone simulé, depuis la page du tableau et depuis l’accueil (MP4 H.264, 720 × 1280, 8,0 s, 2,3 à 2,4 Mo) ; ses images à neuf instants (couverture, toile qui se vide, peinture et avancée, étoiles, invitation) ; la musique rendue hors ligne (crête −6 dB, aucun clic, silence au début et à la fin) et son calage (le carillon tombe quand les étoiles s’allument, la cloche quand l’invitation paraît) ; le film avec son enregistré par le module (l’Opus à la place de l’AAC, que le banc ne sait pas encoder) ; le navigateur interne simulé d’Instagram (ni bouton « Filmer », l’affiche, la peinture en plein écran, fermeture, relance) ; l’affiche du prénom, celle d’une œuvre dans la nef et celle d’un mur peint à deux prénoms (les prénoms s’y lisent dans les étoiles).
- **Non vérifié** : la musique à l’oreille (je ne peux pas l’écouter : niveaux, spectre et calage seulement) ; l’enregistrement du son en AAC par un vrai navigateur (Android, iPhone) ; le film sur un vrai téléphone, sa sauvegarde et son envoi ; le comportement réel dans TikTok et Instagram ; les zones exactes que couvrent ces applications (repères connus, pas des mesures).
- **Ma critique** : tout le chemin du son repose sur des navigateurs que je n’ai pas : sur un téléphone où il échouerait, le film resterait muet (c’est prévu) mais je ne le saurai que par un essai réel. Le film pèse 2,4 Mo au lieu de 1 (l’image bouge à chaque instant). L’invitation finit sur une adresse trop longue pour être recopiée. L’accueil (265 Ko), la visite (2,3 Mo) et le décor n’ont pas bougé. La page du tableau est à 0,5 Ko de son budget : la prochaine hausse devra être compensée ailleurs. Un nom de marque en deux mots se coupe encore mal sur un triptyque (« MAI · SON L · UNE »).
- État : construit sur la branche `feat/reel-r10-20261225` ; fusion et déploiement à constater dans l’historique de `main`.

## Passe « réel 11 » : le décor (colonnes, voûte de nuit, niche du portail, or des cadres, Rotonde de jour) — 25 décembre 2026
- **Mise en ligne de la passe « réel 10 »** : PR #141 fusionnée (`main` `6c70ba6`), cinq contrôles réussis sur `4a4026a` avant fusion ; déploiement GitHub Pages constaté sur `6c70ba6` le 25 décembre à 9 h 56 (heure de Paris) ; les quatre contrôles de `main` (cohérence, 3D, santé du site, Pages) réussis sur ce commit.
- **Ce que cette passe traite** : le défaut n° 8 de la critique n° 6 (« la Rotonde, l’entrée et le portail de la nef n’ont pas bougé » : « des enclumes sombres sur les colonnes », « une voûte de plein jour sur des murs de nuit », « un portail devant un mur nu », « la luciole dans la nef », « de jour, son côté gauche est brûlé ») et sa remarque sur le cadre du tableau du visiteur, brun la nuit.
- **Livré dans cette passe**
  1. **Colonnes** : chaque entablement porte deux filets de laiton, aux lignes de la frise des murs ; il a sa propre matière, qui garde la nuit la clarté de la frise (lueur 0,23, contre 0,16 pour les fûts) : plus de blocs sombres posés sur les chapiteaux.
  2. **Voûte de nuit** : elle s’assombrit avec les murs (teinte 0,4) et la rampe de la corniche se fait liseré (0,17 au lieu de 0,3). Mesure sur la capture d’ensemble de nuit : bas de la voûte (58, 48, 35) contre (109, 92, 68) avant.
  3. **Portail de la nef** : il s’adosse à une niche en plein cintre, tendue du même damas que les murs, cernée de pierre et d’un filet de laiton ; la nuit, une lueur chaude s’y pose. Vu en revenant de la nef, l’anneau se détache sur un fond au lieu d’un mur nu.
  4. **Luciole** : compagne de la Rotonde, elle s’efface dans la nef.
  5. **Or des cadres de la Rotonde** : sa lueur propre suit le relief de la dorure (reflets clairs, creux sombres) au lieu d’une teinte ambrée uniforme ; la nuit, le cadre du tableau du visiteur se lit doré, plus brun.
  6. **Plaques** : lisibles le jour (sous le cadre, elles sont dans l’ombre) comme la nuit (lueur de 0,2 à 0,46, contre 0 à 0,14).
  7. **Rotonde de jour** : le halo des lumières vives se fait discret le jour (force 0,08 sur ordinateur et 0,06 sur téléphone, contre 0,18 et 0,12 ; seuil 0,92 contre 0,82) ; la nuit, il est inchangé. Le pan de mur clair ne voile plus de blanc tout un côté de la salle : la frise et les joints du marbre s’y lisent.
- **Diagnostic consigné (pour ne pas le refaire)** : le « côté gauche brûlé » n’est ni le soleil, ni le projecteur de l’oculus, ni les lampes peintes, ni le faisceau (chacun coupé seul sur une copie de travail : aucun effet sur la zone). C’est un pan de mur clair, éclairé par la lumière d’ambiance (le décor d’ambiance du moteur n’éclaire pas tous les pans également) et par la carte du ciel, qui dépassait le seuil du halo. Deux essais retirés faute d’effet mesurable : le faisceau qui s’efface de près, la force du projecteur réglée sur la distance du mur.
- **Décisions prises par l’agent, à confirmer par le propriétaire** : (a) la voûte de la Rotonde est sombre la nuit ; (b) le halo est discret le jour (le néon rayonne un peu moins en plein jour) ; (c) la niche derrière le portail de la nef ; (d) les filets de laiton sur les entablements.
- **Invariants conservés** : aucun appel réseau, aucun stockage ajouté ; aucun nouveau `innerHTML` ; aucun texte de visiteur touché ; prix inchangés ; moteur classique, `gallery-mix.js`, `commerce-model.mjs` et `app.js` non modifiés ; le peintre figé n’a pas bougé (le test du gel passe sans modification) ; aucun fichier ajouté (la niche et les filets sont de la géométrie, leurs matières sont celles de la salle).
- **Tests** : 223 tests passent, dont les 6 des scripts de contrôle. Un test s’ajoute (« la salle est finie ») : filets et matière des entablements, valeurs de nuit de la voûte et de la rampe, halo de jour et de nuit, or des cadres, plaque, luciole hors de la nef, niche (plus large que l’anneau, dans le mur du fond, sous sa corniche). Aucun test existant modifié.
- **Vérifié en local** (sans carte graphique) : la Rotonde de nuit et de jour sur ordinateur (ensemble, mur, colonne, voûte) ; les huit pans de mur de jour, vus du centre ; la nef de nuit et de jour (retour vers le portail, entrée) ; le tableau du visiteur accroché, sur téléphone, de nuit et de jour (cadre doré, plaque lisible) ; cohérence 22 contrôles, 0 erreur ; ESLint 0 erreur (19 avertissements déjà présents) ; les deux parcours de bout en bout rejoués en local.
- **Non vérifié** : un vrai téléphone ; une vraie carte graphique (le banc rend par logiciel) ; la navigation publique (le déploiement est constaté par l’API de GitHub, pas par un navigateur) ; le halo de jour dans la nef au soleil rasant.
- **Ma critique** : les pans de mur de la Rotonde ne reçoivent toujours pas la même lumière le jour (haut de mur mesuré de 59 à 130 selon le pan) : c’est l’éclairage d’ambiance qu’il faudrait refaire, et je n’y ai pas touché pour ne pas défaire la nuit, validée. Les blocs en apesanteur restent des caisses sombres la nuit. L’entrée (la porte blanche, le voile crème) n’a pas bougé. Le poids de l’accueil et de la visite non plus.
- État : construit sur la branche `feat/reel-r11-20261225` ; fusion et déploiement à constater dans l’historique de `main`.

## Critique n° 7 et passe « réel 12 » : la page du tableau au pouce, le chemin du visiteur de TikTok et d’Instagram — 25 décembre 2026
- **Mise en ligne de la passe « réel 11 »** : PR #142 fusionnée (`main` `c9ba933`), cinq contrôles réussis sur `e644fb0` avant fusion ; déploiement GitHub Pages constaté sur `c9ba933` le 25 décembre à 12 h 46 (heure de Paris).
- **Critique n° 7** (agent indépendant, sur la copie figée de la passe 10 ; rapport gardé hors dépôt). Notes sur 10, avec l’écart depuis la critique n° 6 : réalisme 7,5 (0) ; simplicité 7,5 (+0,5) ; grandiose 8 (+0,5) ; envie de partager 8,5 (0) ; parcours de l’artiste 7,5 (+1) ; demandes particulières 8 (+0,5). Ses plafonds sans serveur : 8,5 / 8,5 (10 seulement constaté sur de vrais téléphones) / 9 / 9,5 / 8,5 / 9. Ses huit défauts, du plus coûteux sur téléphone : (1) dans TikTok ou Instagram, pas de film, aucune consigne, et le film n’est jamais sorti d’un vrai téléphone ; (2) à 650 points de haut, les deux boutons du tableau sont sous le bord ; (3) le peintre (un gabarit par sujet, le cerne, le lavis, des marques de machine) ; (4) le mot dans les étoiles (faible pour un prénom sur dix, sans accent, haché sur le triptyque et l’arche) ; (5) le film (première seconde sans accroche, prénom trop haut, musique jamais écoutée) ; (6) le poids (accueil 279 Ko, visite 2 286 Ko) ; (7) la visite sur téléphone (la fiche cache le mur, écran chargé) ; (8) le décor — traité par la passe « réel 11 », que cette critique n’a pas vue.
- **Ce que cette passe traite** : les défauts n° 1 et n° 2, et ses corrections « sans attendre ».
- **Livré dans cette passe**
  1. **Les deux boutons restent sous le pouce.** Sous le tableau viennent d’abord « Envoyer ce tableau » et « Filmer la peinture », puis la fiche. Une fois le tableau peint, la ligne d’état tient en une ligne (« Envoyez-le, ou peignez celui d’un proche. ») ; « À deux ? Écrivez « Léa & Tom » » attend sous le lien de la visite. Sur un petit écran, le tableau ne prend pas plus de 57 % de la hauteur visible. Mesuré sur le banc à 390 × 650 : boutons de 496 à 542 (644 à 690 avant, hors écran), fiche de 548 à 622 ; à 390 × 844 : boutons de 656 à 702. Même résultat sur l’accueil.
  2. **Dans le navigateur interne d’une application** (TikTok, Instagram, Facebook…), une ligne sous les boutons : « Pour le film de votre tableau, ouvrez cette page dans Safari. » (ou Chrome sur Android), avec « Copier le lien ». Le bouton touché confirme lui-même (« Lien copié ») : la ligne d’état peut être hors de l’écran.
  3. **Le volet de l’affiche** : la consigne d’enregistrement (« Sur téléphone : appuyez longuement sur l’image pour l’enregistrer. ») est écrite sous l’image, plus en haut de la page ; l’aperçu ne dépasse pas 30 % de la hauteur de l’écran, ses trois boutons restent visibles à 650 points (« Copier le lien » tient à côté de « Télécharger l’affiche »).
  4. **La peinture en plein écran est propre** : la consigne passe d’abord, seule, trois secondes (« Lancez l’enregistrement de votre écran. La peinture commence dans 3… ») ; puis huit secondes sans un mot sur l’image ; « Touchez l’écran pour fermer » ne vient qu’après. Le vrai plein écran est demandé là où le navigateur l’accorde.
  5. **Dans la visite** : l’affiche d’un mur peint se dit « Aperçu d’un mur peint pour… » ; son fichier porte le nom de ce qu’il montre (« affiche-tom-lea.jpg ») ; « Peindre » tient sur une ligne ; pour un lancement, le nom peint sur le mur arrive dans « Nom ou marque » de la demande (jamais remplacé si le visiteur a écrit le sien).
  6. **La fiche du tableau** dit « Ses étoiles écrivent Camille » (un sous-bois n’a pas de ciel).
  7. **Poids** : les règles de style propres à l’accueil quittent la feuille de la page du tableau (elles vont dans celle de l’accueil) ; l’habit du plein écran voyage avec le module du film, chargé au toucher. La page du tableau reste sous son budget de 44 Ko malgré les ajouts (43,8 Ko, mesuré par le test : il reste 0,2 Ko) ; le module du film pèse 9,3 Ko (budget 9,5). La prochaine reprise du peintre devra faire de la place ou décider d’une hausse.
- **Décisions prises par l’agent, à confirmer par le propriétaire** : (a) le tableau est plus petit sur les petits écrans (299 points de large au lieu de 343 à 650 points de haut), pour que ses boutons restent visibles ; (b) la ligne d’état d’une ligne, « À deux ? » déplacé en bas ; (c) le mot « Aperçu » sur l’affiche d’un mur peint.
- **Invariants conservés** : aucun appel réseau, aucun stockage ; texte du visiteur posé par `textContent` ; même filtre de mots ; aucun `innerHTML` ajouté (la feuille de style du plein écran est posée par `textContent`) ; prix inchangés ; moteur classique, `gallery-mix.js`, `commerce-model.mjs` et `app.js` non modifiés ; le peintre figé n’a pas bougé.
- **Tests** : 224 tests passent, dont les 6 des scripts de contrôle. Un test s’ajoute (petit écran et navigateur interne : ordre des blocs, lignes d’état courtes, note de l’application, navigateur nommé, consigne de l’affiche, taille du tableau) ; le test de la peinture en plein écran est réécrit d’après son nouveau déroulé (consigne, image propre, plein écran, fermeture pendant la consigne). Tests mis à jour pour des choix délibérés, avec un commentaire daté : le libellé des étoiles, la demande qui reprend la marque, la détection de l’application gardée dans une variable.
- **Vérifié en local** (sans carte graphique) : la page du tableau et l’accueil à 390 × 650 et 390 × 844 (positions mesurées) ; un navigateur interne simulé à 650 points (note, copie du lien, affiche, consigne, peinture propre, plein écran accordé par le banc, fermeture) ; un mur de lancement peint « Maison Lune » puis sa demande (« Nom ou marque » rempli, texte du visiteur gardé) ; cohérence 22 contrôles, 0 erreur ; ESLint 0 erreur ; les deux parcours de bout en bout rejoués en local.
- **Non vérifié** : tout ce qui demande un vrai téléphone — les barres de Safari (la hauteur visible réelle), le plein écran dans une application (un iPhone ne l’accorde pas aux pages), l’appui long sur l’affiche, la copie du lien dans TikTok et Instagram, et toujours la sortie du film et son.
- **Ma critique** : la consigne « ouvrez dans Safari » dit où aller, pas comment (le menu change d’une application à l’autre) ; le film reste hors de portée dans les applications, et sa preuve sur un vrai téléphone manque toujours — c’est le propriétaire qui peut la faire, en un quart d’heure. Le peintre, le mot dans les étoiles, le film, le poids et la visite sur téléphone (défauts n° 3 à 7) restent à traiter.
- État : construit sur la branche `feat/reel-r12-20261225` ; fusion et déploiement à constater dans l’historique de `main`.
