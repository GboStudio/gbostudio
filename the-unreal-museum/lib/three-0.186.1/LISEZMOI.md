# three.js 0.186.1, copie compacte

Le moteur 3D du musée est servi par le site lui-même, et non plus par un réseau de diffusion tiers.

- **Origine** : paquet npm `three@0.186.1`, sans modification du code.
- **Licence** : MIT, texte dans `LICENSE`. L’en-tête de licence est conservé dans les fichiers.
- **Contenu** : `build/three.module.js`, `build/three.core.js` et les seuls modules annexes que les deux visites importent, avec leurs dépendances (21 fichiers).
- **Préparation** : chaque fichier est compacté tel quel avec esbuild 0.25.12 (`minify`, format `esm`, cible `esnext`), sans regroupement : les chemins d’import sont ceux du paquet.
- **Poids** : 2 382 Ko dans le paquet, 885 Ko compactés, environ 236 Ko une fois compressés à l’envoi.
- **Branchement** : la table d’import de `index.html` fait pointer `three` et `three/addons/` vers ce dossier.

Pour changer de version : refaire la même préparation dans un nouveau dossier `lib/three-<version>/`, puis mettre à jour la table d’import.
