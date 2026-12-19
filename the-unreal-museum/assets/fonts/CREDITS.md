# Lettres en relief

Les enseignes devant les statues utilisent **Dream Orphans Regular**, une police de Ray Larabie (Typodermic Fonts).

- Fichier : `DreamOrphans-Regular.otf`
- Contours utilisés à l’écran : `dream-orphans.js` (extraits de ce fichier, millième d’em)
- Source : [Typodermic public-domain fonts](https://typodermicfonts.com/public-domain/)
- Archive de la police : https://typodermicfonts.com/assets/downloads/cc0-fonts/dream-orphans.zip
- Licence : CC0 1.0 Universal. La page de l’auteur et le fichier `read-this.html` de l’archive indiquent : « This Typodermic font has been released under CC0 1.0 Universal ». https://creativecommons.org/publicdomain/zero/1.0/

Le texte se change dans `MUSEUM_MESSAGES`, au début de `empty-museum/museum-objects.js`. Un saut de ligne `\n` passe à la ligne suivante. `museum-glyphs.js` construit le relief à partir de cette police.

Cormorant Garamond et Inter, dans ce même dossier, sont sous SIL Open Font License. Ils ne servent pas aux lettres en relief.
