# Marbre Marble005

Texture PBR utilisée par l’essai visuel de la pièce d’origine (`origin-room-look.js`).

- Identifiant : Marble005
- Source : https://ambientcg.com/view?id=Marble005
- Auteur : ambientCG (Lennart Demes)
- Licence : CC0 1.0 — https://creativecommons.org/publicdomain/zero/1.0/
- Fichiers : albédo, normale OpenGL et rugosité, JPEG 2048 (bureau) et 1024 (mobile, réduit depuis le 2K)
- Choix : blanc froid, veines grises plus longues que le mouchetis de Marble019. Marble012 est trop gris. Marble021 tire vers le beige.
- j38 : Marble004 (ambientCG, CC0) a été regardé. Ses veines sont des nuages doux, pas de longs filets de Carrare. Poly Haven `marble_01` est un carrelage.
- j39 : `carrara-slabs.jpg` est une texture originale cuite par `tools/build_carrara_slabs.py`. Deux dalles, fond crème, veines grises longues. Le téléphone garde Marble005.
- j40 : la même texture est refaite. Huit dalles, bruit multi-octaves déformé, veines longues qui s’interrompent, gris secondaire léger. Pas une onde sinusoïdale. Le téléphone garde Marble005. La photo de comparaison est [Carrara marble CD](https://commons.wikimedia.org/wiki/File:Carrara_marble_CD.jpg), Siim Sepp, CC BY-SA 4.0. Elle n’est pas chargée par la visite.
- j41 : les murs du bureau lisent `carrara-photo.jpg`, huit cadrages de la photo [Marble Kymi Euboea Greece](https://commons.wikimedia.org/wiki/File:Marble_Kymi_Euboea_Greece.jpg). Auteur : Jebulon. Licence : CC0 1.0 — https://creativecommons.org/publicdomain/zero/1.0/ . Marbre blanc du port de Kymi, Eubée, Grèce. Le fichier n’est pas payant. Le téléphone garde Marble005. La photo de Siim Sepp est en CC BY-SA 4.0, elle ne sert pas de texture.

Le kit d’architecture (`empty-museum/assets/kit/origin-kit.glb`) n’est pas une ressource tierce : il est produit par `empty-museum/tools/build_kit.py`. Les cloisons et le plafond à caissons (`origin-partitions.glb`) sont produits par `empty-museum/tools/build_partitions.py` et reçoivent ce même marbre au chargement. Aucune texture payante.
