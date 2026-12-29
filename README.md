# NOVA CITY

Jeu 3D dans le navigateur : ville ouverte et île entière à explorer (montagnes enneigées, lac perché, forêt, village de chalets, observatoire, phare, plage, jetée, parc éolien), voitures, piétons, police, contrats, rallye et 12 fragments cachés.
Fait avec Three.js et Vite. Aucun asset externe : tout est généré par le code.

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
| 1 / 2 / 3 | Changer d'arme |
| R | Recharger |
| Échap | Pause, qualité, commandes |
| Entrée (dans un véhicule) | Démarrer le contrat suivant |

## Où modifier le jeu

| Fichier | Contenu |
| --- | --- |
| `index.html` | Structure des menus, du HUD et des commandes tactiles |
| `src/style.css` | Apparence des menus et du HUD |
| `src/main.js` | Règles du jeu : armes (`WEAPONS`, ligne 132), contrats et missions, police, HUD, minimap, sauvegarde, argent de départ (500, ligne 2203), API de test `window.__nova` |
| `src/city.js` | Ville : grille et taille des blocs (`GRID`, ligne 10), parcs, quartiers, heure, qualité |
| `src/vehicles.js` | Voitures : statistiques (`CAR_TYPES`, ligne 11), conduite, trafic, collisions |
| `src/characters.js` | Personnages : piétons, policiers, tenues |
| `src/effects.js` | Effets : particules, impacts, explosions |
| `src/audio.js` | Sons générés avec Web Audio |
| `src/textures.js` | Textures procédurales (routes, façades, enseignes, grain du terrain) |
| `src/terrain.js` | Relief de l'île, lacs, côtes, routes de campagne, points de contrôle du rallye (calcul pur, sans Three.js) |
| `src/nature.js` | Décor de l'île : terrain coloré, routes, lac, village, observatoire, phare, éoliennes, plage, jetée, forêt, oiseaux, feux de camp |

La sauvegarde est stockée dans le navigateur sous la clé `novacity-save-v1` (argent, progression, qualité, fragments, record du rallye).

## Qualité et fluidité

Le jeu démarre en qualité « Fluide » : pas de bloom, 3 lumières, ombres rapides.
Dans la pause (Échap), le bouton de qualité passe de « Fluide » à « Élevée » (bloom, ombres douces, lampes dynamiques).

La résolution s'adapte toute seule : si les images deviennent lentes, le jeu baisse la résolution de rendu (jusqu'à 50 %).
En qualité Élevée, si le jeu reste lent, il repasse tout seul en qualité Fluide.

Pour tester les performances dans la console du navigateur : `window.__nova.bench()` et `window.__nova.perf`.
