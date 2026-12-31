# NOVA CITY

Jeu 3D dans le navigateur : ville ouverte et île entière à explorer (montagnes enneigées, lac perché, forêt, village de chalets, observatoire, phare, plage, jetée, parc éolien), voitures, piétons, police, contrats, rallye et 12 fragments cachés.
Fait avec Three.js et Vite. Aucun asset externe : tout est généré par le code.

## Nouveautés : Atelier, NOS, style, météo et radars

- **Météo vivante** : éclaircies, ciel nuageux, pluie et orage se succèdent tout seuls (ou avec `T` / le bouton Météo de la pause). La pluie tombe en 3D, les orages éclairent le ciel et grondent, les routes deviennent lisses et réfléchissantes, et l'adhérence baisse sous la pluie.
- **Atelier Nova** : au Garage Nova (blip `A` sur la minimap), approchez une voiture à pied et appuyez sur `E`. Repeignez-la (10 teintes, 350 $), réparez la carrosserie, installez jusqu'à 2 niveaux de Moteur, Nitro et Châssis & freins. Les statistiques et le prix s'affichent en direct.
- **Nitro (NOS)** : maintenez `Maj` en accélérant pour vider la jauge : flammes d'échappement, caméra qui s'élargit, vitesse et accélération en hausse. La jauge se recharge seule au repos ; le niveau Nitro de l'atelier augmente sa taille et sa puissance.
- **Style Nova** : enchaînez les dérapages au frein à main pour marquer des points avec multiplicateur (×1 à ×8). Un combo réussi est banqué en argent ; un choc le brise. Le record est sauvegardé.
- **Radars de vitesse** : six portiques « RADAR NOVA » flashent au-dessus de 86 km/h. Chaque flash rapporte de l'argent et un flash lumineux ; les radars sont visibles sur la minimap.
- **Carabine Nova** : quatrième arme automatique (touche `4` ou molette), avec ses munitions dans les caisses.
- **Voitures garées** : la Zentoro V12 d'exposition près du départ et la Zentoro cyan de l'Atelier sont maintenant conservées pendant toute la partie.

## Écran d'accueil et pause

- **Accueil** : logo et devise, bouton Continuer ou Jouer, confirmation avant d'effacer une sauvegarde, et carte « Votre aventure » avec argent, contrat, fragments, record de style, radars flashés, record du rallye et progression de l'histoire.
- **Actions rapides** : qualité (Élevée / Fluide), commandes, son et plein écran, directement depuis l'accueil.
- **Astuce** : un conseil de jeu tourne automatiquement sur l'accueil (NOS, style, atelier, radars, météo, fragments).
- **Pause** : contexte de la partie (zone, heure, véhicule), six statistiques en direct, raccourcis essentiels, reprise, redémarrage du contrat, carte de l'île, commandes, menu principal et réglages (qualité, météo, son, plein écran).
- **Son** : le bouton Son coupe ou réactive tous les effets, la radio et l'ambiance ; le choix est sauvegardé.
- **Paysage téléphone** : l'accueil et la pause passent en mise en page compacte pour garder tous les boutons visibles.

## Carte, navigation et accès rapides

- **Carte de l'île** : touche `M`, bouton `CARTE` au-dessus de la mini-carte ou bouton `Carte de l'île` dans la pause. Elle montre l'île entière, la zone actuelle, l'objectif et sa distance, l'Atelier Nova, les radars, le départ du rallye, la police en chasse et les fragments proches (moins de 90 m). Les fragments déjà collectés restent visibles en transparence.
- **Pause à portée de main** : bouton `PAUSE` au-dessus de la mini-carte (pratique au tactile et à la souris) et touche `P` pour mettre en pause ou reprendre.
- **Distance d'objectif** : quand la carte de mission n'affiche pas déjà une barre de progression, une ligne indique l'objectif et sa distance.
- **Fragments sur la mini-carte** : les cristaux non collectés apparaissent sur la mini-carte à moins de 90 m.
- **Fermeture** : `Échap`, `M`, le bouton `Fermer la carte` ou un clic à côté ferment la carte. Si elle a été ouverte en jeu, la partie reprend automatiquement.

## Mode triche secret

- **Code au clavier** : tapez `NOVATRICHE` (sans espace) sur l'accueil, en pause ou en jeu. Les lettres du code n'activent pas les commandes du jeu.
- **Tactile** : touchez 7 fois le logo `N` de l'accueil ou le titre `NOVA CITY` de la pause.
- **Fenêtre Mode triche** : l'interrupteur général active par défaut Argent illimité et Vie illimitée. Chaque option se coche séparément : Argent illimité, Vie illimitée, Munitions illimitées, NOS illimité, Voiture indestructible, Police ignorée, Course éclair, Super saut, Tir rapide.
- **Session seulement** : les triches ne sont pas écrites dans la sauvegarde. L'argent réel reste intact (les achats sont offerts) et un rechargement de la page désactive le mode.
- **Fin** : `Échap` ou `Fermer` referme la fenêtre. Si elle a été ouverte en jeu, la partie reprend automatiquement.

## L'île de Nova

- **Nova City** : la ville d'origine (8 x 8 blocs) au centre-nord de l'île.
- **Mont Nova** : route de 3 km avec 11 lacets en épingle jusqu'au parking (138 m) et à l'observatoire (158 m).
- **Lac Miroir** : lac de montagne, route en boucle, village de chalets, chapelle, débarcadère et barques.
- **Cap du Phare** : phare à faisceau rotatif visible la nuit.
- **Parc éolien** : six éoliennes en mouvement sur la colline de l'Est.
- **Plage de Nova** : sable, parasols, cabanes, palmiers, poste de secours et jetée de 120 m avec kiosque et bateaux.
- **Forêt** : pins, feuillus, palmiers, buissons et rochers générés selon l'altitude et la pente.
- **Rallye du Mont Nova** : en mode libre, lancez la course sous l'arche (sud-est de la ville) : 10 portes, chrono et record sauvegardé.
- **Fragments Nova** : 12 cristaux lumineux cachés sur l'île (+150 $ chacun, +2 000 $ pour les 12).
- **Livraisons** : Malik envoie maintenant livrer dans toute l'île (village, phare, sommet, plage, éoliennes, lac).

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
| 1 / 2 / 3 / 4 | Changer d'arme (pistolet, SMG, fusil à pompe, carabine) |
| Molette | Arme suivante à pied / station radio suivante en voiture |
| Maj (en voiture) | Nitro (NOS) |
| T | Changer la météo (manuel puis auto) |
| E (au Garage Nova) | Ouvrir l'Atelier Nova près d'une voiture |
| R | Recharger / station radio suivante |
| Échap | Pause, qualité, météo, commandes |
| P | Mettre en pause / reprendre |
| M | Ouvrir / fermer la carte de l'île |
| Entrée (dans un véhicule) | Démarrer le contrat suivant |

## Où modifier le jeu

| Fichier | Contenu |
| --- | --- |
| `index.html` | Structure des menus, du HUD et des commandes tactiles |
| `src/style.css` | Apparence des menus et du HUD |
| `src/main.js` | Règles du jeu : armes (`WEAPONS`), contrats et missions, police, HUD, minimap, sauvegarde, Atelier Nova, style de conduite, radars, météo, API de test `window.__nova` |
| `src/city.js` | Ville : grille et taille des blocs (`GRID`), parcs, quartiers, heure, météo (`setWeather`), qualité |
| `src/weather.js` | Météo : pluie 3D, orages, éclairs, séchage des routes, cycle automatique |
| `src/extras.js` | Radars de vitesse : portiques 3D et détection au-delà de 86 km/h |
| `src/vehicles.js` | Voitures : statistiques (`CAR_TYPES`), conduite, NOS, améliorations d'atelier, peinture, pluie, trafic, collisions |
| `src/characters.js` | Personnages : piétons, policiers, tenues |
| `src/effects.js` | Effets : particules, impacts, explosions |
| `src/audio.js` | Sons générés avec Web Audio |
| `src/textures.js` | Textures procédurales (routes, façades, enseignes, grain du terrain) |
| `src/terrain.js` | Relief de l'île, lacs, côtes, routes de campagne, points de contrôle du rallye (calcul pur, sans Three.js) |
| `src/nature.js` | Décor de l'île : terrain coloré, routes, lac, village, observatoire, phare, éoliennes, plage, jetée, forêt, oiseaux, feux de camp |

La sauvegarde est stockée dans le navigateur sous la clé `novacity-save-v1` (argent, progression, qualité, fragments, record du rallye, record de style, nombre de radars flashés, meilleure vitesse flashée et préférence de son).

## Qualité et fluidité

Le jeu démarre en qualité « Fluide » : pas de bloom, 3 lumières, ombres rapides.
Dans la pause (Échap), le bouton de qualité passe de « Fluide » à « Élevée » (bloom, ombres douces, lampes dynamiques).

La résolution s'adapte toute seule : si les images deviennent lentes, le jeu baisse la résolution de rendu (jusqu'à 50 %).
En qualité Élevée, si le jeu reste lent, il repasse tout seul en qualité Fluide.

Pour tester les performances dans la console du navigateur : `window.__nova.bench()` et `window.__nova.perf`.
