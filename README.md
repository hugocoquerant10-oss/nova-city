# NOVA CITY

Jeu 3D dans le navigateur : monde ouvert, voitures, piétons, police, missions.
Fait avec Three.js et Vite. Aucun asset externe : tout est généré par le code.

## Les graphismes

- **Étalonnage « film »** : ombres bleutées, hautes lumières chaudes, contraste, saturation, vignette et grain léger (fichier `src/main.js`, section `GradeShader`).
- **Flou de vitesse** : léger flou radial autour de l'écran quand on roule vite en voiture.
- **Textures haute résolution** : routes, trottoirs, béton et herbe en 1024 × 1024, gravier en 512 × 512, façades en 1024 × 1024 et devantures en 2048 × 1024. Toutes sont générées par le code (aucune image externe).
- **Matériaux réalistes** : asphalte, trottoir, béton, pierre, brique, bois, métal, verre et toitures ont leurs propres textures (avec relief `bumpMap`), leurs reflets et leur rugosité. La pluie les assombrit et les rend brillants.
- **Voitures** : peinture vernie (clearcoat), jantes à 5 branches, rebord chromé, lignes de portes, poignées, plaques avant et arrière, antenne, phares et feux arrière propres à chaque modèle.
- **Personnages** : matériaux PBR (ils réagissent au soleil, au ciel et aux néons).
- **Ciel et lumière** : ciel, nuages, étoiles, lune et soleil animés ; le soleil tourne dans la journée, les fenêtres, enseignes et lampadaires s'allument à la nuit ; ombres dynamiques qui suivent le joueur.
- **Profondeur** : le brouillard et le ciel s'adaptent à l'heure et à la météo (vue dégagée par beau temps, brume épaisse sous la pluie ou le brouillard).

## La météo

Le temps change tout seul toutes les 1 à 2 minutes de jeu : **dégagé**, **nuageux**, **pluie**, **orage** ou **brouillard**.

- **Pluie** : 2 100 gouttes animées autour du joueur, vents inclinés, sol mouillé (la chaussée devient sombre et réfléchissante), flaques d'eau sur les routes et les trottoirs qui s'assèchent lentement après l'averse.
- **Nuages** : la couverture nuageuse augmente, le soleil et la lune faiblissent, la lumière devient plus grise.
- **Brouillard** : la visibilité tombe à quelques dizaines de mètres, la ville se fond dans la brume.
- **Vent** : les arbres, palmiers, buissons et herbes hautes se balancent ; plus il vente, plus ils bougent.
- Pour tester : dans la console, `window.__nova.setWeather('rain')` (ou `'clear'`, `'cloudy'`, `'fog'`, `'storm'`).

## La ville, les bâtiments et la végétation

- **213 bâtiments** répartis en plusieurs styles d'architecture : tours de verre bleu, turquoise ou bronze, art déco avec couronne et flèche, béton brut, pierre crème classique, brique rouge ou brune, lofts industriels, enduits méditerranéens, façades contemporaines à terrasses…
- **Identité par quartier** : centre d'affaires avec tours à étages en retrait et héliports ; centre-ville avec hôtels particuliers et toits mansardés ; nord-ouest résidentiel ancien avec toits en pente et cheminées ; sud traditionnel aux toits de tuiles ; est contemporain avec terrasses et panneaux solaires ; zone industrielle avec entrepôts à toits en dents de scie et verrières.
- **Détails** : corniches, chaînages d'angle, auvents colorés et enseignes de boutiques, luminaires de façade, balcons avec garde-corps, lucarnes, cheminées, châteaux d'eau en bois, anténes, panneaux solaires, terrasses aménagées (pergolas, bacs à plantes), tours à étages en retrait.
- **Rues** : 294 lampadaires, bornes d'incendie, poubelles, boîtes aux lettres, panneaux de rue, cônes de chantier, abribus vitrés avec banc et affiche, bancs le long de la mer, jardinières.
- **Arbres** : 5 espèces (chêne, érable, bouleau, pin, cyprès) + palmiers sur la promenade, avec racines, branches, plusieurs étages de feuillage, couleurs variées, et feuillage animé par le vent. Les arbres sont générés par groupes (instances) pour rester rapides.
- **Végétation basse** : buissons, herbes hautes et fleurs colorées dans les parcs et les jardinières.

## Les piétons

- **Environ 100 piétons** dans la ville : centre d'affaires (cadres, employés, étudiants, clients), parcs, promenade du front de mer, quartiers résidentiels, zone industrielle, quartier sud et est.
- **Apparences variées** : 11 styles de tenues (affaires, ouvrier avec gilet fluo, joggeur, touriste, étudiant, ancien, client, infirmier, artiste, punk, décontracté), plusieurs tons de peau, couleurs de cheveux (dont gris/blancs), tailles et largeurs différentes, accessoires : casquettes, bonnets, lunettes de soleil, écharpes, sacs à bandoulière, sacs à main, serviettes, tabliers, jupes, shorts, manches courtes.
- **Comportements** : marcher, courir (jogging), faire les vitrines (s'arrêter devant les boutiques), discuter par deux face à face avec gestes des mains, travailler (balayer, ranger) au bord du trottoir, attendre en regardant autour de soi, se promener en couple face à la mer.
- En cas de danger (tir, voiture, agression), tous prennent la fuite, puis retournent à leur activité.
- Les piétons trop loin du joueur sont déplacés dans d'autres quartiers : la ville reste vivante autour de vous sans tout calculer.

## Les voitures (26 modèles)

Chaque modèle a sa propre carrosserie 3D, ses phares, ses feux, ses jantes et sa couleur préférée (couleur imposée quand le Garage Nova la livre).

| Modèle | Style | Vitesse max (environ) | Particularité |
| --- | --- | --- | --- |
| Cinquecento | Citadine rétro (style Fiat 500) | 101 km/h | toit crème, ailes bombées, phares ronds, chrome |
| Mini Urbaine | Mini citadine | 122 km/h | toit contrasté, phares ronds, chrome |
| GTI Sport | Compacte sportive | 166 km/h | liseré rouge, becquet noir, double sortie |
| Citadine | Compacte | 102 km/h | légère et agile |
| Berline | Familiale | 102 km/h | équilibrée |
| Volt EV | Berline électrique | 173 km/h | bandeau lumineux avant et arrière, sans échappement |
| Étoile CLS | Berline de luxe (style Mercedes) | 173 km/h | étoile chromée, ornement de capot, ligne fluide |
| Grand Coupé | Grand coupé de luxe | 180 km/h | grande calandre chromée, phares ronds, double sortie |
| Coupé M | Coupé sportif (style BMW M) | 187 km/h | double calandre, toit carbone, 4 sorties |
| Roadster 911 | Sportive intemporelle (style Porsche) | 194 km/h | capot arrière à lamelles, phares ronds |
| Gran Turismo | Grand tourisme | 191 km/h | grille basse, ouïes latérales, becquet |
| Fiamma Rossa | Supercar (style Ferrari) | 205 km/h | rouge, écope de capot, écusson jaune, 4 sorties |
| Toro V12 | Supercar (style Lamborghini) | 212 km/h | jaune, lignes anguleuses, aileron carbone, sortie centrale |
| Sprint GT | Voiture de sport | 180 km/h | aileron, jantes larges |
| Muscle V8 | Muscle car | 180 km/h | bandes de course, prise d'air de capot, becquet |
| Hypercar X | Supercar | 209 km/h | très basse, aileron large, diffuseur, double échappement |
| SUV Urbain | 4x4 de ville | 130 km/h | barres de toit |
| SUV Coupé | SUV coupé de luxe | 166 km/h | toit plongeant, 4 sorties, bouclier sport |
| Classe G | 4x4 carré de luxe (style Classe G) | 151 km/h | caisse carrée, galerie, roue de secours centrée, grille à lamelles |
| 4x4 Baroudeur | Tout-terrain | 96 km/h | pare-buffle, rampe de phares, roue de secours, pneus larges |
| Pick-up | Camionnette | 94 km/h | benne arrière |
| Pick-up US | Gros pick-up américain | 144 km/h | calandre chromée massive, barre de benne, marches-pieds |
| Fourgon | Utilitaire | 85 km/h | grand volume |
| Taxi Nova | Taxi jaune | 101 km/h | enseigne sur le toit |
| Limousine | Berline allongée | 100 km/h | très longue, vitres teintées, chrome |
| Police NCPD | Intercepteur | 128 km/h | gyrophares, livrée police |

## Les caméras

- **Touche `C`** (ou bouton `CAM.` sur téléphone) : change de caméra. À pied : 3e personne ↔ 1re personne. En voiture : 3e personne rapprochée → 3e personne éloignée → 1re personne (cockpit, à la place du conducteur, avec le volant).
- **À pied, 1re personne** : la caméra est aux yeux du personnage, qui devient invisible. L'arme tenue est affichée devant la caméra (elle suit le déplacement, le recul, le rechargement et le changement d'arme ; elle disparaît quand on regarde dans la lunette du fusil de précision). La souris (ou le glissement) tourne la tête, et la visée (clic droit) zoome comme d'habitude.
- **En voiture, cockpit** : la souris tourne la tête librement ; après 2 secondes sans mouvement, la vue revient droit devant.
- Touches par défaut : `C` à pied et en voiture. En tactile : bouton `CAM.`.

## La conduite

- **Moteur** : la puissance arrive progressivement quand on appuie sur l'accélérateur, puis chute à haute vitesse.
- **Freins** : freinage progressif, frein moteur quand on relâche la pédale, marche arrière limitée.
- **Direction** : l'angle de braquage diminue quand la vitesse augmente ; le volant revient vite au centre.
- **Adhérence** : chaque voiture a sa propre adhérence. Hors route (herbe), les pneus patinent et la vitesse baisse.
- **Dérapage** : le frein à main (Espace) bloque l'essieu arrière. La voiture glisse, de la fumée sort des pneus arrière.
- **Carrosserie** : la voiture penche dans les virages et plonge au freinage.

## Les armes (6 modèles)

Chaque arme a son propre modèle 3D (fichier `src/weapons.js`), sa puissance, sa cadence, sa précision et son recul.

| Arme | Munitions | Style de tir | Prise en main |
| --- | --- | --- | --- |
| Pistolet 9 mm | 12 | semi-auto | précis, recul léger |
| Revolver .44 | 6 | semi-auto | très puissant, gros recul, tir lent |
| SMG Vector | 30 | automatique | rafale rapide, précision moyenne |
| Fusil à pompe | 6 | 9 plombs par tir | dévastateur de près, perd sa puissance avec la distance |
| Carabine d'assaut | 30 | automatique | polyvalente, précise en visée |
| Fusil de précision | 5 | coup par coup | lunette avec cache circulaire (clic droit), très puissant, imprécis à la hanche |

- **Viser** (clic droit) : réduit la dispersion, zoome selon l'arme et affiche la lunette pour le fusil de précision.
- **Recul** : chaque tir fait monter le canon ; l'arme revient lentement en ligne.
- **Précision** : moins bonne en courant, meilleure en visant. Les tirs à la tête font plus de dégâts.
- **Changer d'arme** : touches 1 à 6, molette de la souris, touche X ou T, clic sur le nom de l'arme, ou bouton ARME sur téléphone.

## Le téléphone (NovaPhone)

- **Ouvrir** : touche `P` (ou bouton `TÉL.` sur téléphone). Le jeu continue derrière l'écran.
- **Accueil** : heure, date, et deux applications : **Voitures** et **Contacts**.
- **Voitures** (Garage Nova) : choisissez un des 26 modèles (la liste défile). Après 2 à 3 secondes, la voiture est livrée garée sur la route la plus proche du joueur. Un repère orange « V » apparaît sur la mini-carte.
- **Contacts** :
  - **Garage Nova** : ouvre la liste des voitures.
  - **Taxi Nova** : fait venir un taxi.
  - **Malik** : rappelle le contrat et l'objectif en cours.
- **Navigation** : flèches ou `Z` / `S` pour choisir, `Entrée` (ou `E`) pour valider, `Retour arrière` pour revenir, `P` ou `Échap` pour fermer. À la souris ou au doigt : cliquez directement sur un élément, ou sur le `✕` pour fermer.
- Pendant que le téléphone est ouvert, les commandes de déplacement, de tir et de conduite sont bloquées.

## Comment modifier le jeu depuis un téléphone

1. Ouvre ce dépôt dans Freebuff (il est connecté à ton compte GitHub).
2. Demande une modification en français : par exemple « change la couleur des voitures de police » ou « ajoute une mission ».
3. Freebuff modifie les fichiers, puis demande-lui de mettre le dépôt à jour sur GitHub.

Le jeu se lance ensuite sur ton ordinateur avec les commandes ci-dessous.

## Lancer le jeu sur ton PC

Il faut Node.js (version 20 ou plus récente).

```bash
npm install
npm run dev
```

Ouvre ensuite http://localhost:3000 dans ton navigateur.

Pour un build de production :

```bash
npm run build
npm run preview
```

## Commandes dans le jeu

| Touche | Action |
| --- | --- |
| ZQSD ou WASD | Marcher / conduire |
| Souris | Regarder |
| F | Entrer ou sortir d'un véhicule |
| Clic gauche | Tirer |
| E | Parler, interagir, maintenir pour braquer |
| 1 à 6 / molette | Changer d'arme |
| Clic droit | Viser (zoom et lunette) |
| R | Recharger |
| C | Changer de caméra (1re / 3e personne, cockpit en voiture) |
| P | Ouvrir ou fermer le téléphone (livrer une voiture) |
| Échap | Pause, qualité, commandes |
| Entrée (dans un véhicule) | Démarrer le contrat suivant |

## Où modifier le jeu

| Fichier | Contenu |
| --- | --- |
| `index.html` | Structure des menus, du HUD et des commandes tactiles |
| `src/style.css` | Apparence des menus et du HUD |
| `src/main.js` | Règles du jeu : armes (`WEAPONS`, ligne 199), contrats et missions, police, HUD, minimap, sauvegarde, argent de départ, étalonnage couleur (`GradeShader`), API de test `window.__nova` |
| `src/city.js` | Ville : grille et taille des blocs (`GRID`, ligne 10), parcs, quartiers, bâtiments et décors, heure et météo (`setWeather`, `_updateWeather`), qualité, arbres et végétation, lampadaires, mobilier urbain |
| `src/vehicles.js` | Voitures : statistiques (`CAR_TYPES`, ligne 11), modèles 3D par type, physique de conduite, trafic, collisions |
| `src/weapons.js` | Modèles 3D des 6 armes (pistolet, revolver, SMG, fusil à pompe, carabine, fusil de précision) |
| `src/characters.js` | Personnages : piétons, policiers, tenues (`OUTFITS`, `randomCivilOutfit`), activités des civils (marcher, discuter, travailler, etc.) |
| `src/effects.js` | Effets : particules, impacts, explosions |
| `src/audio.js` | Sons générés avec Web Audio |
| `src/textures.js` | Textures procédurales : routes, façades (18 styles), devantures, bois, pierre, brique, métal, toitures, feuilles, enseignes |

La sauvegarde est stockée dans le navigateur sous la clé `novacity-save-v1` (argent, progression, qualité).

## Qualité et fluidité

Le jeu démarre en qualité « Fluide » : pas de bloom, 3 lumières, ombres rapides.
Dans la pause (Échap), le bouton de qualité passe de « Fluide » à « Élevée » (bloom, ombres douces, lampes dynamiques).

La résolution s'adapte toute seule : si les images deviennent lentes, le jeu baisse la résolution de rendu (jusqu'à 50 %).
En qualité Élevée, si le jeu reste lent, il repasse tout seul en qualité Fluide.

Pour tester les performances dans la console du navigateur : `window.__nova.bench()` et `window.__nova.perf`.
