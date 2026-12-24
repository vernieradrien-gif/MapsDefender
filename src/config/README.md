# Configuration d'équilibrage — `balance.json`

Toutes les valeurs de jeu sont ici : le code n'en contient aucune.
On peut modifier ce fichier directement depuis GitHub (crayon « Edit ») ; le site est reconstruit automatiquement après fusion dans `main`.
Les tests (`npm test`) vérifient que les valeurs imposées par le cahier des charges sont respectées ; `npm run simulate` montre l'effet d'un réglage sur 20 quartiers types (vague atteinte par un joueur moyen et un bon joueur).

Unités : distances en **mètres** (unités de carte), durées en **secondes**, vitesses en **m/s**.

## `simulation`

| Champ | Rôle |
|---|---|
| `stepsPerSecond` | Mises à jour de la simulation par seconde (pas fixe, 60). |
| `maxFrameSeconds` | Durée maximale d'une image prise en compte (évite un saut après une pause). |
| `maxStepsPerFrame` | Nombre maximal de pas de simulation par image. |
| `speeds` | Vitesses proposées par le bouton de vitesse (×1, ×2, ×3). |

## `base`

| Champ | Rôle |
|---|---|
| `hp` | Points de vie du bâtiment à protéger (20). |

## `economy`

| Champ | Rôle |
|---|---|
| `startMoney` | Argent de départ pour des itinéraires de longueur de référence (200), multiplié par le facteur de carte (voir `mapScaling`) et arrondi à 5. |
| `waveBonusBase`, `waveBonusPerWave` | Bonus de fin de vague = `waveBonusBase + waveBonusPerWave × numéro de vague` (10 + 2 × n). |
| `sellRefund` | Part du total investi (pose + améliorations) rendue à la revente (0,7). |

## `score`

| Champ | Rôle |
|---|---|
| `perWaveCleared` | Points par vague terminée, multipliés par le numéro de la vague. |
| `perBaseHpOnVictory` | Points par PV de base restant en cas de victoire. |

Chaque robot neutralisé rapporte aussi `score × numéro de vague` (voir `enemies`).

## `mapScaling`

Adaptation à la carte : facteur = longueur moyenne des itinéraires / `referenceRouteLength`, borné entre `minFactor` et `maxFactor`. Il multiplie le nombre de robots par vague et l'argent de départ.

| Champ | Rôle |
|---|---|
| `referenceRouteLength` | Longueur moyenne de référence (600 m). |
| `minFactor`, `maxFactor` | Bornes du facteur (0,75 et 1,5). |

## `waves`

| Champ | Rôle |
|---|---|
| `total` | Nombre de vagues pour gagner (30). |
| `prepSeconds` | Préparation avant la vague 1 (10 s). |
| `firstGamePrepSeconds` | Préparation avant la vague 1 pendant le tutoriel de la première partie (60 s). |
| `breakEvery`, `breakSeconds` | Pause toutes les `breakEvery` vagues (5) : la vague suivante attend que le quartier soit vide, puis `breakSeconds` (15 s). C'est le moment des bonus. |
| `interWaveSeconds` | Compte à rebours avant la vague suivante, lancé quand le dernier robot d'une vague est apparu. Le bouton « Vague suivante » l'écourte. |
| `hpGrowth` | PV d'un robot = PV de base × `hpGrowth`^(vague − 1) (1,13), boss compris. |
| `countBase`, `countPerWave` | Nombre de robots = (`countBase + countPerWave × (vague − 1)`) × facteur de carte, arrondi. |
| `spawnIntervalStart`, `spawnIntervalPerWave`, `spawnIntervalMin` | Secondes entre deux apparitions : `start + perWave × (vague − 1)`, jamais sous `min`. |
| `laneOffsetMax` | Décalage latéral aléatoire maximal des robots par rapport à l'axe de la rue (visuel). |
| `bossEvery` | Un boss ferme la marche toutes les `bossEvery` vagues (10). |
| `bosses` | Boss successifs (`colosse`, `reine`, `argos`), puis on recommence. |
| `typesPerWave` | Types de robots différents au plus dans une vague (4), tirés selon la graine de la carte. |
| `composition` | Robots ordinaires : `enemy` (identifiant), `fromWave` (première vague où il apparaît), `weight` (poids dans la répartition). |

## `enemies` (les robots)

| Champ | Rôle |
|---|---|
| `id` | Identifiant. Textes dans `src/i18n/fr.json` : `enemy.<id>.name`, `.tip` (conseil), `.lore` (histoire). Dessin : `enemies.<id>` dans `src/render/theme.ts`. **Ne pas le changer** : le bestiaire des joueurs y est rattaché. |
| `hp`, `speed`, `reward`, `baseDamage`, `score` | PV à la vague 1, vitesse (m/s), crédits gagnés, PV retirés à la base, points (× numéro de vague). |
| `boss` | Boss : effets de contrôle réduits (voir `effects.bossResist`). |
| `flying` | Vole : hors d'atteinte des dispositifs `targets: "ground"`. |
| `armor` | Part de chaque coup absorbée (0,35 = 35 %). |
| `shield` | Bouclier, en part des PV ; il se recharge (voir `effects`). |
| `heal` | Répare les robots à `range` m : `rate` × leurs PV par seconde. |
| `stealth` | Visible seulement à cette part de la portée (0,5), sauf avec un Radar. |
| `sprint` | Multiplicateur de vitesse sous la moitié des PV. |
| `slowImmune` | Ne peut pas être ralenti. |
| `spawn` | Fabrique un robot `enemy` toutes les `every` s, `max` au plus. |
| `blink` | Bondit de `distance` m toutes les `every` s. |
| `revive` | Redémarre une fois avec cette part de ses PV. |
| `steal` | Crédits volés s'il atteint la base. |
| `jam` | Ralentit de `rate` la cadence des dispositifs à `range` m. |
| `haste` | Accélère de `factor` les robots à `range` m. |
| `beamResist` | Part des rayons renvoyée. |
| `splitInto`, `splitCount` | Robots libérés quand il est neutralisé. |

## `effects`

| Champ | Rôle |
|---|---|
| `shieldDelay`, `shieldRegen` | Secondes sans coup avant la recharge du bouclier (3), puis part rechargée par seconde (0,25). |
| `stunImmunity` | Répit entre deux immobilisations (2,5 s). |
| `bossResist` | Part des effets de contrôle et des soins ignorée par les boss (0,7). |
| `reviveSeconds` | Temps au sol avant de redémarrer (1,2 s). |

## `towers` (les dispositifs)

| Champ | Rôle |
|---|---|
| `id` | Identifiant. Textes : `tower.<id>.name`, `.role`, `.short` dans `src/i18n/fr.json`. |
| `attack` | `projectile` (tête chercheuse), `beam` (rayon instantané), `field` (champ permanent), `chain` (décharge qui saute), `pulse` (impulsion tout autour) ou `support` (aide ses voisins). |
| `cost`, `range`, `damage`, `fireInterval` | Prix, portée (m) avant bonus, dégâts par tir, secondes entre deux tirs. |
| `projectileSpeed`, `splashRadius` | Vitesse du projectile (m/s) ; rayon de l'explosion (m), 0 = une seule cible. |
| `slow` | Ralentissement dans le champ ; les champs ne se cumulent pas, le plus fort s'applique. |
| `targets` | `ground` ou `air` : seulement les robots au sol, ou en vol. Absent = tous. |
| `priority` | `strong` : vise le robot le plus solide au lieu du plus avancé. |
| `pierce` | Part du blindage ignorée (1 = toute). |
| `stun`, `knockback` | Immobilise (s) ; fait reculer (m). |
| `dot` | Dégâts dans le temps : `factor` × les dégâts du tir, en `seconds` s, malgré blindage et bouclier. |
| `ramp` | Rayon qui monte jusqu'à × `max` en `seconds` s sur la même cible. |
| `shieldBonus` | Multiplicateur des dégâts contre les boucliers. |
| `chain` | `jumps` sauts à `range` m au plus, en gardant `falloff` des dégâts à chaque saut. |
| `support`, `boost` | Aide donnée (`damage`, `range` ou `income`) et sa valeur. Même aide : la plus forte s'applique, sans cumul. |
| `reveal` | Révèle les robots furtifs à portée. |
| `unlock` | Condition pour l'obtenir : statistique `stat` et valeur `goal`. Absent = disponible dès le début. |
| `perLevel` | Gain par niveau : `damage` et `range` en proportion, `fireRate` (intervalle divisé par 1 + `fireRate` × niveau), `slow` et `boost` en points. |

## `upgrades`

| Champ | Rôle |
|---|---|
| `maxLevel` | Nombre de niveaux d'amélioration (3). |
| `costGrowth` | Passer au niveau n coûte le prix du dispositif × `costGrowth`^n (1,6). |

## `heightBonus`

| Champ | Rôle |
|---|---|
| `rangePerMeter` | Bonus de portée par mètre de hauteur du toit (0,012 = +1,2 %). Aucun bonus sur un socle. |
| `maxBonus` | Bonus maximal (0,25 = +25 %). |

## `mapRules`

Règles de construction et de validité d'une carte (emplacements de tourelles).

| Champ | Rôle |
|---|---|
| `slotMinDistanceFromPath` | Distance minimale entre un socle et l'axe d'une rue (m). |
| `slotMinSpacing` | Distance minimale entre un socle et un autre emplacement ou la base (m). Les toits n'ont pas d'écart minimal : chaque bâtiment a son emplacement. |
| `padOffsetFromPath` | Distance des socles à l'axe de l'itinéraire (m). |
| `padStep` | Pas entre deux socles candidats le long de l'itinéraire (m). |
| `padCoverageRadius` | Un tronçon d'itinéraire sans emplacement dans ce rayon reçoit un socle (m). |
| `padClearance` | Écart minimal entre un socle et un bâtiment ou un plan d'eau (m). |
| `padElevation` | Hauteur d'un socle (m), pour le rendu. |
| `minSlots` | Emplacements au minimum (25) : des socles sont ajoutés si les toits ne suffisent pas. |
| `maxPads` | Socles au plus (60). Il n'y a pas de maximum pour les toits : chaque bâtiment de la zone a son emplacement. |
| `baseMaxDistanceFromPathEnd` | Écart maximal entre la fin d'un itinéraire et la base (m). |

## `osm`

Construction d'une carte à partir d'OpenStreetMap (`npm run import-map`) ou d'un quartier généré (`npm run simulate`). Changer ces valeurs demande de réimporter la carte (`npm run import-map -- --offline` suffit).

| Champ | Rôle |
|---|---|
| `zoneWidth`, `zoneHeight` | Zone de jeu (m) pour le rayon par défaut (`places.defaultRadius`), centrée sur le lieu (500 × 900, portrait ; le joueur zoome pour voir le détail). Elle suit le rayon choisi. |
| `wideFrom`, `maxAspect` | Écran plus large que `wideFrom` (largeur / hauteur, 0,75) : la zone prend sa forme, à surface égale, jusqu'à `maxAspect` (2,4). En dessous, elle reste verticale. |
| `decorMargin` | Décor dessiné autour de la zone (m). Au moins `entryLead`, pour que l'arrivée des robots soit dessinée. |
| `graphMargin` | Le réseau des rues est construit sur la zone plus cette marge (220 m) : les robots arrivent par les rues qui viennent de l'extérieur. Au moins `entryLead`. |
| `entryLead` | Les robots apparaissent à cette distance avant le bord de la zone, sur la rue qui y entre (60 m). Une entrée est un bout du réseau élargi situé au moins à `entryLead` / 2 hors de la zone. |
| `entryMargin` | Les nœuds du réseau à moins de cette distance du bord de la zone, ou au-delà, ne sont jamais fusionnés ni supprimés par la simplification (m). |
| `streetWidths` | Largeur de chaussée (m) par type de voie OSM. |
| `graphTolerance` | Distance sous laquelle deux extrémités de rues sont raccordées (m). |
| `mergeDistance` | Deux carrefours reliés par un tronçon plus court sont fusionnés (8 m). |
| `minDeadEnd` | Les impasses plus courtes sont supprimées (30 m). |
| `simplifyTolerance` | Douglas-Peucker des itinéraires (3 m). |
| `drawTolerance` | Douglas-Peucker des rues dessinées et des surfaces (m). |
| `footprintTolerance` | Douglas-Peucker des contours de bâtiments (m). |
| `buildingMinArea` | Les bâtiments plus petits sont ignorés (m²). |
| `annexMaxArea`, `houseMaxArea`, `commercialMinArea` | Sans étiquette précise : abri sous `annexMaxArea`, maison sous `houseMaxArea`, immeuble sous `commercialMinArea`, grand bâtiment au-delà (m²). |
| `levelHeight` | Hauteur d'un niveau (3 m). |
| `defaultHeights` | Hauteur des murs (m) par type quand OSM ne donne ni hauteur ni niveaux. Elle donne le bonus de portée. |
| `gableMinRectangularity` | Une maison ou un lieu de culte a un toit à deux pans si son emprise remplit au moins cette part de son rectangle englobant. |
| `baseProximity` | Choix de la base : score = emprise × hauteur / (1 + (distance au centre / `baseProximity`)²). |
| `addressMaxDistance` | Adresse précise (avec numéro) : la base est le bâtiment qui contient le point géocodé, ou le plus proche à moins de cette distance (25 m). |
| `baseMaxStreetDistance` | La base doit être à moins de cette distance d'une rue (m). |
| `paletteCount` | Nombre de variantes de couleurs des bâtiments. |
| `trees` | Arbres décoratifs : tentatives par hectare (`density`, `parkDensity`, `woodDensity`), écart minimal (`spacing`), rayon du feuillage (`radius`), variantes de couleurs (`paletteCount`). |

## `places`

Cartes créées dans l'appli à partir d'une adresse, d'un lieu ou de la position du joueur (écran « Choisir un lieu »).

| Champ | Rôle |
|---|---|
| `radii` | Rayons proposés au joueur (300, 400, 500 m). La zone de jeu vaut `osm.zoneWidth` × `osm.zoneHeight` multipliée par rayon / `defaultRadius`. |
| `defaultRadius` | Rayon choisi au départ (400 m), un des `radii`. |
| `maxRadius`, `radiusStep` | Lieu sans carte jouable : le rayon est agrandi de `radiusStep` (100 m) jusqu'à `maxRadius` (600 m), avec une nouvelle requête Overpass à chaque fois ; ensuite, quartier imaginaire. |
| `minAverageRouteLength` | Longueur moyenne minimale des itinéraires (600 m, cahier des charges) ; en dessous, la zone est agrandie. |
| `geocodeResults` | Résultats demandés à Nominatim (5), doublons retirés. |
| `nominatimInterval` | Écart minimal entre deux requêtes Nominatim (1,1 s ; règle d'usage : une par seconde). |
| `overpassTimeout` | Temps de calcul accordé au serveur Overpass (40 s) ; au-delà, il renvoie une réponse incomplète, comptée comme un échec. |
| `requestTimeout` | Attente maximale de la réponse d'un serveur (60 s). Les serveurs publics chargés mettent souvent 20 à 45 s à répondre. |
| `overpassHedgeDelay` | Relais entre serveurs (10 s) : si le serveur interrogé n'a pas répondu après ce délai, le suivant est aussi interrogé, sans abandonner le premier ; la première réponse complète gagne, les autres requêtes sont annulées. Un serveur en erreur passe la main tout de suite. Doit être inférieur à `requestTimeout`. |
| `overpassRounds` | Tours de tous les serveurs avant d'abandonner (2 : un nouvel essai automatique). |
| `overpassRetryPause` | Pause avant ce nouveau tour quand tous les serveurs sont saturés (30 s, règle d'usage du serveur principal). |
| `cacheMaxMaps` | Cartes gardées sur l'appareil (20) ; les moins récemment jouées partent d'abord. |
| `fallbackAttempts` | Graines essayées pour obtenir un quartier imaginaire jouable (8). |

## `progression`

Monnaie permanente (gemmes) et arbre d'améliorations permanentes. L'équilibrage des vagues (`npm run simulate`) se fait sans ces bonus.

| Champ | Rôle |
|---|---|
| `gemFactor` | Gemmes gagnées en fin de partie = ⌊`gemFactor` × √score⌋ (0,18 : 10 000 points → 18 gemmes). |
| `upgrades` | Liste des améliorations : `id`, `maxLevel`, `costs` (prix en gemmes de chaque niveau, un par niveau), `effect` (effet par niveau), `requires` (prérequis `{ id, level }` ou `null`). |

Effet selon l'`id` (les noms affichés sont dans `src/i18n/fr.json`, clés `upgrade.<id>.name`) :

| `id` | Effet par niveau |
|---|---|
| `degats` | Dégâts de tous les dispositifs × (1 + `effect`) (0,05 = +5 %). |
| `portee` | Portée × (1 + `effect`) (0,04 = +4 %). |
| `credits` | `effect` crédits de plus au départ (après l'adaptation à la carte). |
| `offert` | `effect` Impulseur(s) que le joueur pose gratuitement (le prix revient à la normale ensuite). |

| `solidite` | `effect` PV de plus pour la base (2). |

## `difficulties` et `starWaves`

Difficultés d'une carte, de la plus facile à la plus dure ; chacune s'ouvre en gagnant la précédente sur la même carte. Nom affiché : `difficulty.<id>`.

| Champ | Rôle |
|---|---|
| `id` | Identifiant. **Ne jamais le changer** : les étoiles des joueurs y sont rattachées. |
| `hp`, `speed` | Multiplicateurs des PV et de la vitesse des robots. |
| `gems` | Multiplicateur des gemmes du score. |
| `starGems` | Gemmes par nouvelle étoile. |

`starWaves` : vagues à terminer pour chaque étoile (10, 20, 30). La dernière correspond à la victoire.

## `career`

Mode Carrière : le même lieu, de plus en plus grand (`src/geo/career.ts`, `src/game/career.ts`).

| Champ | Rôle |
|---|---|
| `stages` | Étapes : `radius` (m), `waves` (vagues à tenir), `gems` (gemmes en plus à la réussite), `money` (crédits en plus au début de l'étape), `retryMoney` (renfort par échec). Le dernier rayon fixe la taille du téléchargement. |
| `hpGrowth` | Remplace `waves.hpGrowth` (1,09) : les vagues se suivent sur toute la carrière. |
| `bosses` | Boss successifs de la carrière. |
| `retryMax` | Échecs comptés au plus pour le renfort (5). |
| `minRouteLength` | Longueur moyenne minimale des itinéraires d'une étape (150 m) ; sinon elle est sautée. |
| `minStages` | Étapes jouables au minimum (3) ; sinon un quartier imaginaire est proposé. |
| `maxSaved` | Carrières gardées en même temps (3). |

## `ads`

Effets des publicités récompensées et rythme des interstitiels. Jamais de publicité pendant une vague (règle du code, pas un réglage).

| Champ | Rôle |
|---|---|
| `continueHp` | « Continuer » après une défaite (une fois par partie) : PV rendus à la base (10), sans dépasser `base.hp`. |
| `gemsMultiplier` | « Doubler » en fin de partie : multiplicateur des gemmes gagnées (2). |
| `boostMultiplier` | Boost proposé entre deux vagues : multiplicateur des crédits gagnés pendant la vague suivante (2). |
| `interstitialEveryGames` | Parties terminées entre deux interstitiels (5). |
| `interstitialMinSeconds` | Délai minimal entre deux interstitiels (180 s). Jamais après la première partie du jour. |
| `supplyBase`, `supplyPerWave`, `supplyEvery` | Ravitaillement : `supplyBase + supplyPerWave × vagues lancées` crédits (60 + 12 × n), disponible à nouveau `supplyEvery` vagues plus tard (5). |
| `repairHp`, `repairMax` | Réparation : PV rendus à la base (5), au plus `repairMax` fois par partie (2). |
| `dailyGems`, `dailyGemsMax` | Gemmes du jour, sur l'accueil : gemmes par vidéo (5), vidéos par jour (3). |
| `fakeAdSeconds` | Durée de la fausse publicité affichée sur le web (3 s). |

## `achievements`

Les succès (39). L'ordre est celui de la liste à l'écran ; nom : `achievement.<id>.name`, description tirée de la statistique : `achievement.stat.<stat>`, dans `src/i18n/fr.json`.

| Champ | Rôle |
|---|---|
| `id` | Identifiant, unique. **Ne jamais le changer** : les joueurs perdraient ce succès. |
| `stat` | Statistique suivie (liste `STAT_IDS` dans `src/config/index.ts`). |
| `goal` | Valeur à atteindre. |
| `gems` | Gemmes gagnées, une seule fois. |

## `debug`

| Champ | Rôle |
|---|---|
| `startMoney` | Crédits au départ quand l'adresse se termine par `?debug`. |
