# NOVA CITY

Jeu 3D dans le navigateur : monde ouvert, voitures, piétons, police, missions.
Fait avec Three.js et Vite. Aucun asset externe : tout est généré par le code.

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
| `src/textures.js` | Textures procédurales (routes, façades, enseignes) |

La sauvegarde est stockée dans le navigateur sous la clé `novacity-save-v1` (argent, progression, qualité).

## Qualité et fluidité

Le jeu démarre en qualité « Fluide » : pas de bloom, 3 lumières, ombres rapides.
Dans la pause (Échap), le bouton de qualité passe de « Fluide » à « Élevée » (bloom, ombres douces, lampes dynamiques).

La résolution s'adapte toute seule : si les images deviennent lentes, le jeu baisse la résolution de rendu (jusqu'à 50 %).
En qualité Élevée, si le jeu reste lent, il repasse tout seul en qualité Fluide.

Pour tester les performances dans la console du navigateur : `window.__nova.bench()` et `window.__nova.perf`.
