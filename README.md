# StreetDefense

Tower defense mobile (portrait, une main) joué dans les rues d'un vrai quartier, avec les données OpenStreetMap.
**Argos**, l'intelligence artificielle qui gérait la ville, s'est retournée contre elle : ses **robots** entrent dans le quartier par toutes les rues qui y mènent. Tu les neutralises avec des **dispositifs** installés sur les toits, pour protéger le **centre de contrôle**.
Cahier des charges complet : [`docs/cahier-des-charges.md`](docs/cahier-des-charges.md).

**État : version 1.2.0, prête pour les tests du Play Store** ([mode d'emploi de la publication](docs/publication.md), [revue d'ergonomie](docs/ergonomie.md)). Mode Carrière, trois difficultés, mode sans fin, 39 succès, bestiaire, tutoriel, bonus contre publicité facultative, sons et vibrations.

 On joue où l'on veut : une adresse, un lieu, sa position ou un point de la **carte du monde** donne une carte construite à partir des vraies rues d'OpenStreetMap (Villagexpo, à Saint-Michel-sur-Orge, reste fournie avec le jeu). 16 dispositifs (2 au départ, 14 à débloquer), 25 robots dont 4 boss, améliorations, revente, boss ; gemmes et améliorations permanentes, sauvegarde, publicités de **test**, application Android.

Données cartographiques **© OpenStreetMap contributors**, sous licence [ODbL](https://www.openstreetmap.org/copyright).

## Tester sur téléphone

👉 **https://vernieradrien-gif.github.io/MapsDefender/**

Le site est publié automatiquement par GitHub Actions à chaque modification de la branche `main`.

- **Mode test** : https://vernieradrien-gif.github.io/MapsDefender/?debug (5 000 crédits au départ, pour atteindre vite la fin de partie).
- **Carte de démonstration** (l'ancienne carte dessinée à la main) : https://vernieradrien-gif.github.io/MapsDefender/?demo
- Sur le web, les publicités sont remplacées par un écran « Publicité de test » de 3 secondes.

### Application Android (APK de test)

👉 **https://github.com/vernieradrien-gif/MapsDefender/releases/download/apk/streetdefense.apk**

Lien direct, sans compte GitHub : sur le téléphone, toucher le lien, ouvrir `streetdefense.apk` et autoriser l'installation depuis cette source. Le lien donne toujours le dernier APK construit par GitHub Actions (workflow « APK Android », à chaque pull request et à chaque modification de `main`) ; la page [Releases](https://github.com/vernieradrien-gif/MapsDefender/releases/tag/apk) indique la branche et le commit. Un nouvel APK s'installe **par-dessus** le précédent : cartes et progression sont gardées.

L'APK reste aussi dans l'onglet **Actions** → workflow **APK Android** → artefact **streetdefense-debug-apk** (zip, connexion à GitHub nécessaire).

L'appli affiche les vraies publicités AdMob **de test** de Google (vidéo récompensée, interstitiel) et, dans l'Union européenne, le formulaire de consentement au premier lancement.

## Comment jouer

- **Accueil** : touche une des cartes récentes (avec ton record), puis **Jouer**. Si une partie est en cours, **Reprendre la partie** la relance à la dernière vague terminée.
- **Choisir un lieu** : tape une adresse, une rue ou un lieu, touche **Chercher**, puis le bon résultat ; ou touche **Ma position**. Choisis le rayon du quartier (300, 400 ou 500 m). Le jeu télécharge les rues et les bâtiments, construit la carte, puis montre l'**aperçu du tracé** (rues, itinéraires des robots, entrées, base) : touche **Jouer ici**. Les cartes créées restent sur l'appareil et se rouvrent sans réseau. **Quartier imaginaire** crée un quartier inventé, même hors connexion.
- Avec une adresse précise (avec un numéro connu d'OpenStreetMap), la base est le bâtiment à cette adresse ; sinon, le bâtiment le plus imposant du quartier. Tu peux en changer au début de la partie.
- **Carte du monde** (écran « Choisir un lieu ») : touche une ville ou zoome jusqu'à ta rue ; **Approcher** avance d'un cran, le cadre vert montre le terrain de jeu, **Jouer ici** crée la carte.
- **Choix de la base** : chaque nouvelle partie commence par là. Touche le bâtiment à protéger, regarde d'où viennent les robots, puis **Commencer ici**.
- À la première partie, un **tutoriel** te guide en trois gestes. Ensuite, tu as 10 s de préparation avant la vague 1.
- **Zoom** : pince avec deux doigts, ou utilise les boutons **+ / −** en bas à droite ; fais glisser un doigt pour déplacer la carte.
- Touche **n'importe quel bâtiment** (ou un **socle** au sol) : un panneau montre les dispositifs débloqués, avec leur image, leur rôle et leur prix. Un dispositif trop cher est grisé. Les ⊕ montrent une sélection de toits bien placés ; en zoomant, chaque toit montre le sien.
- **Prochaine vague** : au-dessus du bouton de vague, les robots qui arrivent et leur nombre ; un boss est annoncé en rouge. Entre deux vagues, des flèches rouges montrent les trajets.
- **Dispositifs** : Impulseur (50) et Mortier (100) au départ. À débloquer en atteignant une vague : Cryo-champ (5), Intercepteur (7), Laser (10), Lance-filet (13), Perceur (17) ; avec des étoiles : Arc électrique (4), Radar (7), Relais (10), Liaison satellite (15) ; autrement : Pirate (800 robots), Onde EMP (2 boss), Prisme (1 victoire), Recycleur et Repousseur (2 et 4 étapes de carrière).
- **Bestiaire** (accueil) : les 25 robots (silhouette tant qu'on ne les a pas rencontrés) avec leurs caractéristiques, leurs particularités et les dispositifs efficaces, et les 16 dispositifs avec ce qu'il reste à faire pour les obtenir.
- **Déplacer la base** : avant la première vague (bouton en bas à gauche) ou depuis la pause (la partie recommence), la carte s'affiche en plein écran ; zoome et touche le bâtiment voulu. Les robots prennent alors de nouveaux chemins.
- Plus le toit est **haut**, plus la portée est grande (+1,2 % par mètre, jusqu'à +25 %) ; un socle ne donne aucun bonus.
- Touche un dispositif posé : sa **portée** s'affiche (et, en pointillés, celle du niveau suivant), avec deux boutons : **Améliorer** (3 niveaux) et **Vendre** (70 % de ce qu'il t'a coûté).
- Les robots arrivent **de l'extérieur de la carte**, par toutes les rues qui entrent dans le quartier (un **cercle rouge** marque chaque entrée), et empruntent toutes les rues jusqu'à la **base** (toit bleu-vert à bouclier blanc, avec sa jauge de PV). Chaque robot qui l'atteint lui retire des PV (selon le robot). La base a 20 PV.
- Les robots : 21 modèles ordinaires qui apparaissent au fil des vagues (volants, blindés, à bouclier, furtifs, réparateurs, fabricants…) et 4 boss : Colosse (vague 10), Reine (vague 20), Argos (vague 30) et Tempête (mode Carrière). Une fiche s'affiche à chaque nouveau robot.
- Chaque robot neutralisé rapporte des crédits ; chaque vague terminée rapporte un bonus de 10 + 2 × numéro de vague.
- **Toutes les 5 vagues**, une pause : la vague suivante attend que le quartier soit vide, puis 15 s.
- **Bonus** (bouton visible quand aucun robot n'est en jeu) : contre une publicité facultative, crédits ×2 pour la vague suivante, ravitaillement en crédits, ou réparation de la base. Le jeu attend pendant ton choix.
- **Difficulté** (accueil) : Normal, Difficile, Expert. La suivante s'ouvre en gagnant sur la même carte. Chaque difficulté a 3 étoiles (vagues 10, 20 et 30) et rapporte plus de gemmes.
- **Sans fin** : après la victoire, « Continuer sans fin » pour battre ton record.
- **Carrière** (accueil) : choisis une adresse ; la carte montre d'abord 200 m autour, puis s'agrandit à chaque étape réussie, jusqu'à 1 000 m. Dispositifs et crédits suivent d'une étape à l'autre.
- **Succès** (accueil) : 39 objectifs avec leur progression ; chacun rapporte des gemmes. **Gemmes du jour** : jusqu'à 3 vidéos facultatives par jour.
- **Vague suivante** lance la prochaine vague sans attendre ; **x1 / x2 / x3** change la vitesse ; **⏸** met en pause (et permet de revenir à l'accueil, la partie est gardée).
- Victoire après la vague 30, défaite si la base n'a plus de PV. En cas de défaite, **Continuer** (une fois par partie, contre une publicité) remet la base à 10 PV.
- En fin de partie, tu gagnes des **gemmes** selon ton score (**Doubler** contre une publicité). Elles s'échangent sur l'écran **Améliorations** contre des bonus permanents.
- **Paramètres** : son, vibrations, code texte pour copier ta progression sur un autre appareil, réinitialisation, politique de confidentialité.
- Sur Android, le bouton **Retour** met en pause ou ferme le menu ouvert ; il quitte l'appli seulement depuis l'accueil.

## Développement

```
npm install        # dépendances
npm run dev        # serveur de développement (http://localhost:5173)
npm test           # tests unitaires (Vitest)
npm run build      # vérification TypeScript (code et scripts) + build de production dans dist/
npm run import-map # réimporte Villagexpo depuis OpenStreetMap (--offline : rejoue la dernière réponse)
npm run import-world # carte du monde : contours Natural Earth, villes OpenStreetMap (--offline : rejoue la dernière réponse)
npm run simulate   # parties automatiques sur 20 quartiers types + Villagexpo (équilibrage)
npm run simulate-career  # équilibrage du mode Carrière
npm run captures   # captures Playwright (Pixel 7) dans docs/captures/ et mesure de fluidité
npm run release    # paquet signé pour le Play Store (voir docs/publication.md)
npm run store-assets   # icônes Android et images de la fiche
npm run captures-store # captures 1080 × 1920 de la fiche (store/captures/)
npm run test-places # essai sur 20 adresses variées (réseau) → docs/essai-adresses.md ; --offline rejoue
npx tsx scripts/check-servers.ts # diagnostic : Nominatim et serveurs Overpass vus d'un navigateur de téléphone sur le site publié
```

Le diagnostic des serveurs tourne aussi sur GitHub : onglet **Actions** → workflow **Diagnostic serveurs OSM** → **Run workflow** ; résultat dans le résumé de l'exécution.

`npm run captures` demande une fois `npx playwright install chromium`.

Application Android (Capacitor), si l'on veut la construire sur son ordinateur (JDK 21 et SDK Android, par exemple ceux d'Android Studio) :

```
npm run build
npx cap sync android                         # copie dist/ dans le projet Android
cd android && ./gradlew assembleDebug        # APK dans android/app/build/outputs/apk/debug/
```

Organisation du code (détails dans [`CLAUDE.md`](CLAUDE.md)) :

```
src/
  game/     simulation pure : Game, vagues, économie, tourelles, ciblage, adaptation à la carte,
            progression permanente (gemmes), instantané de sauvegarde, joueurs automatiques
  geo/      graphe des rues et itinéraires, OSM (projection, simplification, bâtiments), assemblage de carte,
            client Nominatim / Overpass (osmClient, http), génération d'une carte depuis un lieu (placeMap,
            places, mapWorker), carte du monde (world/), carte réelle (maps/villagexpo.json), démonstration, quartiers types
  render/   Canvas 2D pseudo-3D : caméra (zoom), ville, robots, dispositifs, effets
  ui/       HUD, gestes (pincer, glisser), menus radiaux, écrans d'accueil, améliorations, paramètres, fin de partie
  ads/      interface des publicités : AdMob (Android, identifiants de test) ou fausse publicité (web), règles de rythme
  audio/    sons synthétisés et vibrations
  storage/  localStorage protégé, progression versionnée, partie sauvegardée, cartes en cache (IndexedDB)
  config/   balance.json : tout l'équilibrage et les règles de carte (documenté dans src/config/README.md)
  i18n/     textes (fr.json)
public/     confidentialite.html (politique de confidentialité), servers.json (serveurs de cartes, modifiable sans nouvelle version)
store/      fiche Play Store : textes, icône, bannière, captures
android/    projet Android généré par Capacitor
scripts/    import-osm.ts, simulate.ts, captures.ts, test-places.ts (lancés avec tsx)
docs/       cahier des charges, captures d'écran
```

Le jeu reçoit une **carte** (`GameMap` dans `src/game/types.ts`) : itinéraires, entrées, emplacements, base et bâtiment de base, rues, bâtiments, surfaces et arbres. Les fonctions de `src/geo` (projection, découpe, graphe, simplification, bâtiments, assemblage) sont pures ; seuls `osmClient` et `http` touchent au réseau.

## Décisions prises

Choix faits sans validation explicite, à revoir si besoin.

### Publicités : plus de bannière (décembre 2026)

- **Bannière supprimée** à la demande du joueur, trop intrusive. Il reste les vidéos récompensées, toujours au choix du joueur, et un interstitiel occasionnel. Cela remplace les règles des versions précédentes.
- **Interstitiel toutes les 5 parties terminées** (`ads.interstitialEveryGames`), en quittant l'écran de fin, y compris par « Rejouer » ou l'étape suivante d'une carrière (avant, seulement au retour à l'accueil). Les anciennes limites restent : au moins 3 minutes d'écart, jamais à la première partie du jour ni après une partie où une vidéo a été regardée ; dans ces cas, il est reporté à la partie suivante.
- Il est chargé pendant la partie qui le précède. S'il n'est pas prêt 5 s après l'appui, le joueur passe à la suite et la publicité servira à la partie suivante.

### Chasse aux bugs sur un vrai téléphone (décembre 2026)

- **Carte du monde** : la bannière de l'accueil cachait « Approcher » et « Jouer ici » : réglé par sa suppression.
- **Lecteurs d'écran** : les bulles (succès, nouveau robot, messages) restaient lisibles après avoir disparu. Corrigé.
- **Vérifié** (Xiaomi, Android 12) : recherche d'adresse, choix de la base, tutoriel, carrière de 6 étapes à Gordes (victoires forcées), réseau coupé simulé puis rétabli, reprise après avoir quitté puis fermé le jeu. Fluidité : 91 images/s à Paris (rue Mouffetard, 500 m), 52 avec 167 dispositifs, 48 à la dernière étape de carrière.
- **Pas vérifié** : la vidéo récompensée (le réseau de l'essai bloque les serveurs de publicité ; le jeu affiche bien « Pas de publicité disponible »), et « Ma position ».

### Essai sur une vraie tablette (décembre 2026)

- **Fluidité** : POCO Pad (Android 16), partie avec 5 000 crédits de test, vitesse ×3, jusqu'à la défaite à la vague 29. Avec 114 dispositifs et jusqu'à 30 robots : 54 à 61 images/s, pire image 32 ms, aucune erreur. Les 11 à 29 images/s relevées plus tôt venaient donc de l'émulateur.
- **Bannière collée** : après un rechargement de la page (bouton « Recharger » de l'écran d'erreur), la bannière de l'accueil restait affichée et cachait « Commencer ici ». Elle est maintenant retirée au démarrage d'AdMob.
- **Tablette couchée** : Android affiche le jeu en portrait au centre de l'écran. On garde ce comportement (jeu prévu en portrait).

### Essai complet sur émulateur et icône (décembre 2026)

- **Icône** : un robot d'Argos à l'œil rouge derrière le bouclier cyan du quartier. Deux formes seulement, pour rester lisible à 48 px. Tout est dessiné par `scripts/store-assets.ts`.
- **Bruitages** : le Prisme, l'Onde EMP et le Repousseur étaient muets, le vol de crédits aussi ; les tirs étaient presque inaudibles et le boss trop grave pour un haut-parleur de téléphone. Volumes revus, et un compresseur évite la saturation. Un test vérifie que chaque dispositif qui tire a un son. Cryo-champ, Radar, Relais et Recycleur agissent en continu : pas de bruit.
- **Parties jouées en entier** (Villagexpo, Normal, joueur automatique simple) : un débutant avec l'argent normal tombe à la vague 22 ; avec 5 000 crédits de test, il atteint la vague 30 sur l'émulateur Android. Aucune erreur. Un débutant qui n'a que les deux premiers dispositifs va presque aussi loin que celui qui en a cinq (17,1 contre 16,4 vagues en moyenne sur 8 cartes).

### Test fermé sur le Play Store (décembre 2026)

- **Testeurs** : les quatre groupes Google déjà utilisés pour l'application Incognito, et les mêmes 178 pays.
- **Annonces de test** pendant tout le test fermé : les vrais identifiants AdMob ne servent qu'à la production.
- **Clé d'envoi propre au jeu**, créée par `scripts/create-upload-key.ps1` : le mot de passe est tapé par le propriétaire et n'est jamais dans le dépôt.
- **Contact public** : l'adresse d'assistance d'AVApps, sans numéro de téléphone.

### Version 1.2.0, suite : base, carte du monde et nouvelle direction artistique (décembre 2026)

- **Choix de la base** : le jeu la plaçait seul, et le bouton pour la déplacer n'existait que 10 s, jamais pendant le tutoriel. Chaque nouvelle partie (et chaque nouvelle carrière) commence maintenant par une étape « Où installes-tu ta base ? ». Un bâtiment est proposé : on peut commencer tout de suite.
- **Carte du monde** : dessinée par le jeu, sans tuiles ni Google Maps. Les villes viennent d'OpenStreetMap (importées une fois par `npm run import-world`). **Les contours des pays viennent de Natural Earth** (domaine public) : c'est un écart à la règle « OpenStreetMap uniquement », car les frontières OSM pèsent bien trop lourd pour être livrées avec le jeu. Le fichier (450 Ko, environ 190 Ko compressé) n'est chargé qu'à l'ouverture de cette carte.
- **Routes et rues de la carte du monde** : demandées à Overpass quand on s'approche (vue de moins de 160 km). Pour ménager ces serveurs gratuits : une seule requête à la fois, 0,7 s après la fin du geste, au plus une toutes les 2,5 s, et rien pour une zone déjà reçue. Sans réponse du serveur, on peut quand même choisir un point et jouer.
- **Direction artistique** : la ville miniature passe **au crépuscule** (sols bleutés, fenêtres et lampadaires allumés) et les menus deviennent sombres, pour coller à l'histoire d'Argos. Le cyan désigne le joueur, le rouge Argos : yeux, circuits et lueur au sol des robots, entrées. Le cahier des charges demandait un style « coloré, doux et moderne » : la pseudo-3D et les formes rondes restent, l'ambiance est plus sombre.
- **Dispositifs** : 16 silhouettes futuristes sur une plateforme hexagonale lumineuse ; le niveau se lit au nombre d'éclats en orbite.
- **Fluidité** : robots et plateformes sont dessinés une fois par pose puis copiés, et l'image d'un dispositif est refaite 20 fois par seconde. Mesures : 177 robots, 60 images/s et 5,8 ms par image ; cas extrême, 189 robots et 48 dispositifs au niveau maximal en plein tir, 51 images/s et 12,7 ms (Chromium sur PC). **Toujours pas mesuré sur un vrai téléphone.**

### Version 1.2.0 : robots, bestiaire et cartes larges (décembre 2026)

- **Thème** : à la demande du joueur, les virus deviennent des **robots de service pilotés par une IA, Argos**. Cela remplace le thème sanitaire du cahier des charges (§ 1, § 5) et de `CLAUDE.md`, mis à jour sur ces seules lignes. Le ton reste non violent : on « neutralise » des machines, sans arme réaliste ni humain. L'histoire tient en trois phrases avant la première partie et se relit dans l'aide.
- **Agrandissement sur les côtés** : la carte était toujours verticale (500 × 900 m). Elle prend maintenant la forme de l'écran quand il est large (tablette couchée, ordinateur), **à surface égale** : même poids de données, même difficulté. Mesuré à 1600 × 900 : 497 × 226 m, puis 746 × 339, puis 1119 × 509. Une carrière commencée avec d'anciennes cartes verticales est refaite à la bonne forme quand on la rouvre en ligne sur un écran large. **Villagexpo et la carte de démonstration, fournies avec le jeu, restent verticales.**
- **25 robots, 16 dispositifs** : chaque capacité est un champ de `balance.json`, sans code propre à un robot. Les anciens identifiants sont traduits à la lecture (`src/game/legacy.ts`) : progression, parties en cours et codes exportés sont gardés. Les identifiants des succès (`virus-50`…) ne changent pas.
- **Quatre types de robots au plus par vague** (tirés selon la graine), pour que chaque vague reste lisible et que l'aperçu tienne sur une ligne.
- **Déblocages** : ils ne se perdent jamais et ne s'achètent pas. Les conditions varient (vagues, étoiles, boss, carrière) pour donner envie d'essayer chaque mode. Rien n'est lié aux publicités.
- **Clarté** : le menu en cercle, illisible au-delà de six choix, devient un panneau en bas de l'écran ; il passe en haut s'il cache l'emplacement touché. La liste des dispositifs à débloquer quitte Améliorations pour le Bestiaire. Le bouton Jouer indique la carte et la difficulté.
- **Équilibrage** : PV ×1,13 par vague (×1,135 avant), car les capacités rendent les robots plus coriaces. Sur les 20 cartes types, 3 parties par carte : joueur moyen vague 15,1 (cible 12 à 15), bon joueur 26,4 (7 % de victoires, 15 % avant). La carte compte beaucoup : de 8 à 27 pour le joueur moyen.
- **Carrière** : PV ×1,09 par vague (×1,11 avant). Un bon joueur qui a tous les dispositifs finit les 6 étapes ; avec ceux des dix premières vagues seulement, il bute sur la dernière ; un joueur moyen sans amélioration atteint l'étape 4.
- **Fluidité** : 178 robots à l'écran, 60 images/s et 10 ms par image dans Chromium sur PC, avant la nouvelle direction artistique (voir plus haut).

### Version 1.1.0 : progression et mode Carrière (décembre 2026)

- **Difficultés** : elles multiplient les PV des virus (×1, ×1,35, ×1,8), leur vitesse (×1, ×1,05, ×1,1) et les gemmes (×1, ×1,5, ×2,2). Simulation d'un bon joueur avec toutes les améliorations : 83 % de victoires en Normal, 17 % en Difficile, aucune en Expert (vague 27 en moyenne). Expert reste donc un vrai défi.
- **Étoiles** : une par palier (vagues 10, 20, 30), par carte et par difficulté. Une étape de carrière réussie en donne une aussi. Les records de la version 1.0 sont convertis en étoiles « Normal ».
- **Dispositifs** : l'Ioniseur envoie une décharge qui saute de virus en virus ; le Relais n'attaque pas, il renforce ses voisins (les relais ne se cumulent pas). Un dispositif non débloqué n'est pas montré dans le menu de pose, pour ne pas l'encombrer. Un joueur de la version 1.0 garde le Laser et le Purificateur.
- **Mode sans fin** : même partie, mêmes règles, les vagues continuent de durcir. Les étoiles et la victoire sont déjà acquises ; seul le score en plus rapporte des gemmes.
- **Carrière, une seule requête** : les rues sont téléchargées une fois, au plus grand rayon (1 000 m), puis découpées en 6 cartes : 200, 300, 450, 600, 800 et 1 000 m. Les bâtiments gardent leur numéro, donc la base et les dispositifs ne bougent pas. Les cartes restent sur l'appareil ; si elles disparaissent, elles sont refaites au même endroit.
- **Carrière, mesures** (données réelles, décembre 2026, sur PC) :

  | Lieu | Données (compressées) | Téléchargement | Construction des 6 cartes |
  |---|---|---|---|
  | Lyon, place Bellecour | 8,4 Mo (1,2 Mo) | 18 s | 7 s |
  | Villagexpo | 3,4 Mo (0,4 Mo) | 16 s | 4 s |
  | Gordes | 1,7 Mo (0,2 Mo) | 102 s (serveur chargé) | 3 s |

- **Carrière, pourquoi s'arrêter à 1 000 m** : à Lyon, cela fait déjà 4 234 bâtiments et 3 574 emplacements, et les maisons deviennent petites sur un téléphone. Une ville entière demanderait des données bien plus lourdes, que les serveurs publics gratuits n'acceptent pas toujours, et un autre dessin (blocs au lieu de maisons).
- **Carrière, règles** : les vagues se suivent d'une étape à l'autre (42 en tout), avec des PV qui montent moins vite (×1,11 par vague au lieu de ×1,135). Un échec fait reprendre l'étape comme elle avait commencé, avec un renfort de crédits qui grandit à chaque essai. La base ne se déplace pas. Une étape injouable (milieu d'un parc) est sautée ; s'il en reste moins de 3, un quartier imaginaire est proposé. Trois carrières au plus.
- **Carrière, difficulté simulée** : un bon joueur finit les 6 étapes, avec 1 à 6 essais sur la dernière ; un joueur moyen sans amélioration atteint l'étape 4 ou 5 (`npm run simulate-career`).
- **Grandes cartes** : zoom maximal et espacement des repères ⊕ proportionnels à la taille de la carte ; repères dessinés d'avance. Dans le même Chromium sans carte graphique, la carte de 1 000 m coûte moins par image que la scène de référence à 150 virus. Sur un émulateur Android (PC très chargé), elle coûte au contraire 1,4 fois plus (76 ms contre 53 ms). **La fluidité des deux dernières étapes reste donc à vérifier sur un vrai téléphone** ; si elle ne suffit pas, il suffit de retirer la dernière étape de `career.stages`.
- **Carrière sur Android** : essai complet sur émulateur à Lyon, avec téléchargement réel (serveur de secours utilisé), 6 étapes, fermeture de l'appli puis reprise sans réseau. Cet essai a révélé un défaut, corrigé : toucher « Reprendre » avant l'ouverture du cache des cartes les faisait retélécharger.
- **Corrigé au passage** : une page d'erreur HTML envoyée par un serveur Overpass bloquait la création de carte au lieu de passer au serveur suivant ; des lieux réels étaient refusés à tort, à cause de socles posés dans le bâtiment de base ou trop près après arrondi.

### Version 1.0.0 : préparation du Play Store (décembre 2026)

- **Succès internes au jeu**, pas ceux de Google Play Jeux : ils marchent hors ligne, sur le web, sans compte ni service en plus. 28 succès, 482 gemmes au total. Les records déjà faits comptent.
- **Pauses toutes les 5 vagues** : les vagues se chevauchaient, donc les bonus n'étaient presque jamais proposables sans enfreindre « jamais de pub pendant une vague ». Équilibrage revérifié sur les 20 cartes types : joueur moyen vague 14,2 (cible 12 à 15), bon joueur 26,6 (15 % de victoires). Les bonus publicitaires ne sont pas comptés dans la simulation.
- **Gemmes et bonus par publicité limités** (`ads` dans `balance.json`) pour que le jeu reste gagnable sans rien regarder.
- **Identifiants AdMob** : le dépôt, le site et l'APK de test n'utilisent que ceux de **test**. Les vrais viennent d'un fichier local ignoré par git, au moment de `npm run release`, qui refuse un jeu incomplet ou mélangé.
- **Clé d'envoi** : créée et gardée par toi, jamais dans le dépôt.
- **Serveurs de cartes** : overpass-api.de est retiré, car ses règles excluent presque tous les usages commerciaux. Restent OpenStreetMap France, private.coffee et VK Maps (Russie, dernier secours, indiqué dans la politique de confidentialité). La liste est lue dans `public/servers.json` : on peut en changer sans nouvelle version.
- **Public visé : 13 ans et plus**, pour ne pas dépendre des règles « Familles » de Google.
- **Croix bleu-vert ou blanche** partout : la croix rouge sur fond blanc est un emblème protégé par la loi.
- **Vérifié sur un émulateur Android 16** : consentement (y compris refusé), tutoriel, vidéo récompensée de test et récompense, reprise de partie, pause automatique quand le volet des notifications ou une autre fenêtre passe devant. **Pas encore vérifié sur un vrai téléphone.**
- **Pas fait** (jalon 5 du cahier des charges) : lien « Défier un ami », image de score, version web installable. Rien de cela n'est exigé par le Play Store.

### Serveurs de cartes et APK (novembre 2026)

- **Panne constatée** (8/11/2026, retour du joueur : « les serveurs pour la création des cartes ne marchent pas ») : diagnostic depuis un vrai navigateur de téléphone (Chromium, profil Pixel 7) sur le site publié (`scripts/check-servers.ts`, workflow « Diagnostic serveurs OSM »). Nominatim répond ; le serveur Overpass principal (overpass-api.de) est saturé (pas de réponse en 25 s, ou « at capacity, request queue full ») ; private.coffee ne répond pas non plus ; VK Maps (maps.mail.ru) répond, CORS compris, mais en 18 à 21 s. L'appli attendait 45 s chaque serveur l'un après l'autre : jusqu'à 5 minutes avant le message d'erreur, et une réponse de VK Maps proche de la limite de 20 s de calcul.
- **Serveurs en relais** : si le serveur interrogé n'a pas répondu après 10 s (`places.overpassHedgeDelay`), le suivant est aussi interrogé, sans abandonner le premier ; un serveur en erreur passe la main tout de suite ; la première réponse complète gagne et les autres requêtes sont annulées. Au plus une requête par serveur à la fois. Temps de calcul demandé à Overpass : 40 s (au lieu de 20) ; attente d'une réponse : 60 s (au lieu de 45). Toujours deux tours, avec 30 s de pause entre les deux.
- **Serveur d'OpenStreetMap France en tête** : overpass.openstreetmap.fr répond en 1 à 8 s depuis le navigateur (CORS compris) quand les autres mettent 15 à 50 s, et il couvre le monde entier (mêmes rues que le serveur principal à Paris, Bruxelles, New York et Tokyo). Ordre : OpenStreetMap France, serveur principal, VK Maps, private.coffee (dernier recours, muet pendant le diagnostic). Parcours réel du jeu (Villagexpo, navigateur Pixel 7) : carte créée en 4 s, contre 21 à 48 s avec le relais seul et le serveur principal en tête.
- **POST** : la requête Overpass part dans le corps d'un formulaire (méthode recommandée par Overpass) au lieu de l'adresse ; pour le navigateur, cela reste une requête « simple » (pas de pré-vérification CORS).
- **APK en lien direct** : le workflow « APK Android » publie l'APK dans la release `apk` (pré-version), remplacée à chaque construction (`main` ou pull request) : https://github.com/vernieradrien-gif/MapsDefender/releases/download/apk/streetdefense.apk. L'artefact zip reste disponible dans l'onglet Actions.
- **Clé de débogage fixe** (`android/app/debug.keystore`, mot de passe public `android`, versionnée) : sans elle, chaque machine de la CI signait avec une clé différente et Android refusait d'installer un APK par-dessus le précédent (il fallait désinstaller et perdre cartes et progression). Le premier APK signé avec cette clé demande encore de désinstaller l'ancien ; ensuite, les mises à jour s'installent directement. Ce n'est pas la clé de publication (jalon 6).

### Après le jalon 4 : retours du joueur (révision)

- **Une tourelle sur chaque bâtiment** (demande du joueur, écart au § 4 étape 8 du cahier des charges, qui prévoyait un emplacement par bâtiment à moins de 40 m d'un itinéraire, espacés de 25 m, 25 à 60 par carte) : chaque bâtiment de la zone de jeu a son emplacement sur le toit, abris et garages compris, sauf la base. Les socles au sol restent posés là où un tronçon d'itinéraire n'a aucun emplacement proche (60 socles au plus) et quand il manque des emplacements (25 au minimum). Villagexpo passe de 60 à 405 emplacements (389 toits, 16 socles).
- **Lisibilité** : sans zoom, les ⊕ ne montrent qu'une sélection (toits à moins de 40 m d'un itinéraire, espacés d'au moins 28 m, comme avant) ; à partir du zoom ×2, tous les toits visibles. Un toucher sur un bâtiment ouvre toujours son menu, avec ou sans ⊕ ; une tourelle déjà posée passe d'abord (elle est dessinée au-dessus des toits).
- **Équilibrage refait** (plus d'emplacements = meilleures positions) : PV des virus ×1,135 par vague au lieu de ×1,12. Sur les 20 cartes types, le joueur moyen atteint la vague 14,7 (cible 12 à 15), le bon joueur 26,2 (15 % de victoires).
- **Déplacer la base, sans réseau** : la carte est refaite à partir de ses propres rues, bâtiments et surfaces (itinéraires, emplacements, arbres) avec la base sur le bâtiment touché, dans le worker (l'écran ne se fige pas). Comme les rues connues s'arrêtent au bord du décor (90 m autour de la zone), les entrées sont à ce bord ; le reste ne change pas. Un abri, un bâtiment à plus de 60 m d'une rue, ou un choix qui rendrait la carte injouable est refusé avec un message. Possible sur toutes les cartes : lieux enregistrés (la nouvelle version remplace l'ancienne), Villagexpo et la démo (version personnelle gardée dans le cache, sous le même nom).
- **Où** : sur l'aperçu d'un lieu (« Choisir la base »), en partie avant la première vague (bouton « Déplacer la base »), et dans la pause (« Déplacer la base (la partie recommence) »). Le toucher qui ouvre le mode est ignoré (400 ms) ; si le doigt tombe à côté d'une petite maison, la plus proche à moins de 18 px est prise.
- **Numéro inconnu d'OpenStreetMap** : dans beaucoup de rues (par exemple à Saint-Michel-sur-Orge), OpenStreetMap n'a pas les numéros ; Nominatim renvoie la rue seule. Le jeu le dit (résultats et aperçu) et propose « Choisir la base ».
- **Sauvegardes** : une partie sauvegardée garde l'empreinte de sa carte (nombre d'emplacements et d'itinéraires, position de la base) ; sur une carte modifiée depuis (base déplacée, emplacements refaits), elle n'est pas reprise (message, nouvelle partie). Les sauvegardes faites avant cette version ne sont pas reprises non plus. Version du générateur des cartes de lieux passée à 2 : une carte en cache est reconstruite quand on redemande le lieu.
- **Zoom et déplacement** : ils existaient déjà (pincer, glisser un doigt, boutons + et −, molette) ; une astuce s'affiche maintenant une fois, à la première partie.

### Jalon 4 : carte depuis n'importe quel lieu

- **Choisir un lieu** : un champ d'adresse et un bouton **Chercher** (pas d'autocomplétion, au plus une requête Nominatim toutes les 1,1 s). Jusqu'à 5 résultats ; les doublons (même nom, même commune, à moins de 400 m : la place, sa station de métro, ses rues) sont fusionnés. **Ma position** : la position n'est demandée qu'à l'appui ; le nom du lieu vient de Nominatim (recherche inverse), la carte reste centrée sur la position.
- **Rayon** : 300, 400 (par défaut) ou 500 m. La zone de jeu garde la forme portrait de Villagexpo et suit le rayon : 1,25 × 2,25 fois le rayon (375 × 675, 500 × 900, 625 × 1 125 m). Le choix du rayon dure le temps de la session.
- **Une requête Overpass par carte** : les rues sur la zone et 220 m autour (les virus viennent de l'extérieur), mais les bâtiments, parcs et plans d'eau seulement sur la zone et ses 90 m de décor : la réponse est environ 40 % plus légère. Le serveur dispose de 20 s de calcul ; l'appli attend 45 s au plus par serveur (d'abord 25 s, mais l'essai des 20 adresses a montré que les serveurs chargés répondent souvent en 30 à 45 s), puis essaie le suivant : overpass-api.de, puis le serveur public de VK Maps (maps.mail.ru), puis overpass.private.coffee — dans l'ordre où ils ont répondu pendant l'essai des 20 adresses (18, 8 et 1 fois). Au départ, la liste contenait aussi overpass.kumi.systems, mais c'est l'ancien nom de private.coffee (même machine) : il a été remplacé par VK Maps pour avoir deux secours vraiment indépendants. Si tous sont saturés, l'appli attend 30 s (règle d'usage du serveur principal) et refait un tour, une fois, avant d'afficher le message. L'écran de chargement l'indique (« Serveur occupé : essai du serveur de secours 1 », « nouvel essai dans 30 s »). Sur Android, les requêtes passent par le système avec un User-Agent StreetDefense ; sur le web, le navigateur envoie l'adresse du site.
- **Construction dans un worker** : l'écran de chargement reste animé et **Annuler** répond tout de suite. La plantation des arbres utilise maintenant un index spatial : même résultat, 5 fois plus vite (construction de Villagexpo : 850 → 160 ms sur PC).
- **Carte jouable ou message clair** (§ 4 « Cas dégradés ») : la carte doit passer la validation (itinéraires jusqu'à la base, 25 à 60 emplacements) et avoir des itinéraires de **600 m en moyenne**. Sinon le rayon est agrandi de 100 m, jusqu'à 600 m (une nouvelle requête à chaque fois) ; sinon, **quartier imaginaire** avec un message. Si les serveurs ne répondent pas : message, **Réessayer**, et la possibilité de jouer un quartier imaginaire. Adresse introuvable : message.
- **Base** : adresse avec numéro → le bâtiment qui contient le point géocodé, sinon le plus proche à moins de 25 m (s'il est près d'une rue) ; sinon la règle du bâtiment le plus imposant ou central. Les constructions souterraines (parkings, stations : `layer` négatif, `location=underground`…) sont ignorées : à Lyon, le parking sous la place Bellecour devenait la base.
- **Numéro inconnu d'OpenStreetMap** (retour du joueur : « quand je rentre un numéro de rue, la base n'est pas à cet endroit ») : dans beaucoup de rues (par exemple à Saint-Michel-sur-Orge), OpenStreetMap n'a pas les numéros ; Nominatim renvoie alors la rue seule, et rien ne permet de savoir où est le numéro (le cahier des charges impose OpenStreetMap seul, pas la Base Adresse Nationale). Le jeu le signale (dans les résultats et sur l'aperçu) et propose **Choisir la base** : la carte prête s'affiche en plein écran, zoomable ; le joueur touche son bâtiment (le plus proche à moins de 18 px si le doigt tombe à côté d'une petite maison) et la carte est reconstruite avec cette base (mêmes rues et bâtiments, nouveaux itinéraires), puis remplace l'ancienne dans le cache. Un abri ou un bâtiment trop loin d'une rue est refusé avec un message. Une partie sauvegardée sur l'ancienne version de la carte est effacée (ses emplacements ne correspondent plus). Les données Overpass de la carte qui vient d'être créée sont gardées en mémoire pour cela ; pour une carte rouverte depuis le cache, elles sont retéléchargées.
- **Même adresse, même carte** : graine tirée de l'adresse normalisée (minuscules, sans accents ni ponctuation) et du rayon ; pour une position, des coordonnées arrondies. **Cache IndexedDB** : clé = coordonnées arrondies à 4 décimales (environ 10 m) + rayon ; la carte construite y est gardée et se rouvre hors ligne. 20 cartes au plus : les moins récemment jouées sont oubliées, jamais la carte choisie ni celle de la partie sauvegardée. Chaque carte porte la version du générateur : une carte construite par une version plus ancienne est reconstruite quand on redemande le lieu. En navigation privée (IndexedDB indisponible), les cartes ne vivent que le temps de la session (message).
- **Quartier imaginaire** : un des quartiers types de la simulation (grille, diagonales, dense), 2 ou 3 entrées, à la taille du rayon, avec des arbres ; il est enregistré comme les autres cartes pour pouvoir reprendre la partie.
- **Accueil** : les 3 cartes les plus récentes (la carte choisie d'abord) et le bouton **Choisir un lieu**. L'écran du lieu liste toutes les cartes enregistrées.
- **Aperçu du tracé** : vue à plat de la zone (rues, itinéraires en rouge, entrées, base) avec le nombre d'entrées, d'itinéraires, la longueur moyenne et le nombre d'emplacements, et une note si la zone a été agrandie, si la base est à l'adresse, ou si le lieu est remplacé par un quartier imaginaire.
- **Bâtiments publics reconnaissables** (révision 2) : d'après les étiquettes OSM ou le nom, les lieux de culte ont un **clocher avec sa flèche** (à l'extrémité ouest, ou nord) et un toit à deux pans, les mairies un **drapeau tricolore**, les écoles un **toit jaune**. Les autres modèles (maisons à deux pans, hauteur selon `building:levels`) existaient déjà.
- **Android** : permissions de localisation déclarées (demandées seulement à l'appui sur **Ma position**).
- **Version** : 0.4.0.
- **Essai sur 20 adresses** (critère du jalon, `npm run test-places`, détail dans [`docs/essai-adresses.md`](docs/essai-adresses.md)) : **17 cartes réelles jouables**, 2 lieux remplacés par un quartier imaginaire avec un message (aéroport Charles-de-Gaulle : presque que des autoroutes et des voies de service ; Mont-Saint-Michel : ruelles piétonnes, 19 emplacements possibles sur 25 même à 600 m), et un message « adresse introuvable ». Aucune partie injouable. Grandes villes (Paris avec la base à l'adresse, Lyon, Marseille, Toulouse, Bordeaux, Montpellier, Bruxelles), quartier d'affaires (La Défense, zone agrandie à 500 m), centre historique (Carcassonne, Strasbourg agrandi à 500 m), village perché (Gordes), montagne (Chamonix), île (Sein), village rural (Millevaches, agrandi à 500 m). Construction : 0,1 à 1,2 s ; téléchargement : 30 à 230 s ce jour-là, serveurs saturés. « Grand Place, Lille » donne d'abord la Grand Place de Tourcoing : dans l'appli, le joueur choisit parmi les résultats (le script prend toujours le premier).
- **Décidé en version 1.0.0 (voir plus haut) : règles d'usage d'Overpass.** Le serveur principal (overpass-api.de, géré par l'association FOSSGIS) demande d'identifier l'appli (fait : User-Agent sur Android, adresse du site sur le web), de rester sous environ 10 000 requêtes par jour pour l'ensemble des joueurs, et de passer par un serveur à soi ou payant pour un usage commercial ; il déconseille aussi de servir une appli grand public uniquement avec les serveurs publics, et de les appeler depuis des plateformes de déploiement rapide d'applis générées par IA (il cite lovable.app et netlify.app ; le jeu est sur GitHub Pages). Avec des publicités réelles, le jeu deviendrait un usage commercial. Pistes compatibles avec le « 0 € » : cartes de grandes villes précalculées dans le dépôt (prévu par le cahier des charges), cache sur l'appareil (fait), ou une offre gratuite avec clé (NextGIS, Overpass.ch : 10 000 requêtes par mois), qui demande un compte. Pour les tests actuels (quelques requêtes, publicités de test), l'usage reste modeste.
- **Écart : « carte jouable en moins de 8 s sur 4G » n'est pas tenu aujourd'hui.** La construction prend moins d'une seconde (Bruxelles : 0,6 s pour 2,5 Mo de données) et une carte déjà enregistrée s'ouvre tout de suite ; mais le téléchargement dépend des serveurs Overpass publics, surchargés en octobre 2026. Le 25/10 au soir, ils n'ont pas répondu pendant des heures ; le 26/10, chaque carte a demandé de 30 s à près de 4 min. L'écran de chargement montre où on en est et propose Annuler, puis Réessayer ou un quartier imaginaire. Une carte rapide demanderait des cartes précalculées ou un serveur moins chargé (voir le point sur les règles d'usage ci-dessus).

### Jalon 3 : écrans, sauvegarde, publicités, Android

- **Gemmes** : gagnées en fin de partie, ⌊0,18 × √score⌋. Le score grandit beaucoup plus vite que les vagues (points × numéro de vague) : une formule proportionnelle au score donnait des centaines de gemmes par partie. Avec la racine, 10 000 points donnent 18 gemmes et 40 000 points 36 ; une partie du joueur automatique « moyen » sur Villagexpo (vague 26 à 29) en rapporte 70 à 80. L'arbre complet coûte 698 gemmes, soit une dizaine de bonnes parties.
- **Améliorations permanentes** : un arbre à deux rangs.
  - **Désinfectant renforcé** : +5 % de dégâts par niveau, 5 niveaux (8, 16, 30, 50, 80 gemmes).
  - **Budget de départ** : +25 crédits au départ par niveau, 5 niveaux (mêmes prix).
  - **Dispositif offert** : un Pulvérisateur gratuit de plus par niveau, 3 niveaux (25, 50, 90), après Budget de départ niveau 2. C'est ma lecture de « +1 emplacement initial » du cahier des charges : tous les emplacements sont libres dès le départ, donc on offre plutôt le premier dispositif.
  - **Buses longue portée** : +4 % de portée par niveau, 3 niveaux (25, 50, 90), après Désinfectant renforcé niveau 2.
  - L'équilibrage (simulation) se fait sans amélioration permanente, comme le demande le cahier des charges.
- **Sauvegarde** : la partie est enregistrée à chaque fin de vague (cahier des charges), et aussi quand l'appli passe en arrière-plan ou quand on revient à l'accueil depuis la pause. On reprend à l'identique (même tirage aléatoire, mêmes virus en jeu). La sauvegarde est effacée en fin de partie ; une sauvegarde abîmée ou d'une autre carte est ignorée (message).
- **Progression** (`localStorage`, clé `streetdefense:v1:progress`) : JSON versionné avec migration : gemmes, améliorations, records par lieu (meilleure vague, meilleur score, nombre de parties), réglages, compteurs des publicités. Le choix de vitesse du jalon 1 est repris. Les champs abîmés sont réparés un par un plutôt que de tout effacer.
- **Export / import** : code texte `SD1.<données>.<somme de contrôle>` à copier-coller dans Paramètres ; l'import remplace gemmes, améliorations et records, et garde les réglages de l'appareil.
- **Écrans** : accueil (cartes avec record, Jouer ou Reprendre, gemmes, Améliorations, Paramètres, Aide), améliorations, paramètres (progression, confidentialité, choix publicitaires sur Android, à propos), aide, pause (Reprendre, Recommencer, Accueil), fin de partie (score, vague, gemmes, Continuer, Doubler, Rejouer, Accueil, Partager). « Cartes récentes » du cahier des charges : la liste des cartes avec leur record ; elle grandira au jalon 4 avec les adresses. Le choix du lieu par adresse et l'écran de chargement viendront au jalon 4.
- **Partager** : partage natif du téléphone (texte avec le lieu, la vague et le score), sinon copie dans le presse-papiers. Le lien « Défier un ami » et l'image de score viendront au jalon 5.
- **Publicités** (§ 6), toutes avec les identifiants de **test** de Google, et **jamais pendant une vague** :
  - **Continuer** : une fois par partie, base remise à 10 PV, la vague en cours continue.
  - **Doubler les gemmes** : une fois par partie.
  - **Boost ×2 crédits** : proposé seulement quand aucun virus n'est en jeu ; il double les récompenses de la vague suivante.
  - **Interstitiel** : au retour à l'accueil après une partie (pas sur « Rejouer »), au plus toutes les 3 minutes, jamais après la première partie du jour.
  - **Bannière** : seulement sur l'accueil, sur Android.
  - Sur le web, une fausse publicité de 3 s (« Publicité de test ») ; la fermer avant la fin ne donne pas la récompense.
  - Le jeu reste figé tant que la publicité est ouverte, et la récompense n'est donnée qu'à sa fermeture (sur Android, l'appel d'affichage d'AdMob se termine dès la récompense, publicité encore à l'écran).
- **Consentement RGPD** : formulaire UMP de Google au premier lancement (seulement là où il est requis, Espace économique européen). S'il n'a pas pu s'afficher (réseau lent), il est redemandé avant la publicité suivante. Il se rouvre depuis Paramètres → Mes choix publicitaires (Android).
- **Politique de confidentialité** : `public/confidentialite.html`, publiée avec le site (https://vernieradrien-gif.github.io/MapsDefender/confidentialite.html) : stockage sur l'appareil, AdMob et consentement, Nominatim/Overpass (l'adresse saisie leur sera envoyée au jalon 4), GPS seulement à l'appui sur « Ma position », hébergement GitHub Pages.
- **Android** : Capacitor 8, identifiant `io.github.vernieradrien.streetdefense`, portrait. Modules : `@capacitor-community/admob` (publicités et consentement), `@capacitor/app` (bouton Retour). L'identifiant d'application AdMob de test est dans `AndroidManifest.xml`. Le jeu fonctionne sans réseau (la carte est dans l'appli) ; seules les publicités en ont besoin.
- **APK** : APK de test (debug, non signé pour le Play Store) construit par `.github/workflows/android.yml`. La version signée viendra au jalon 6 (publication). Vérifié sur un émulateur Android 15 : jeu, consentement, bannière, vidéo récompensée de test, reprise de la partie, bouton Retour. **Pas encore vérifié sur un vrai téléphone.**
- **Version** : 0.3.0, affichée dans Paramètres.

### Zoom et virus venant de l'extérieur

- **Zoom** de 1× (toute la zone visible) à 4×, centré sous les doigts ; boutons + / − ; molette sur ordinateur. Glisser déplace la carte (un débord de 50 px est permis au bord). Un toucher reste un toucher tant que le doigt bouge de moins de 10 px. Pendant le geste, le décor déjà dessiné est simplement agrandi, puis redessiné net à la fin ; seul ce qui est visible est redessiné.
- **Zone agrandie** à 500 × 900 m (au lieu de 350 × 660), grâce au zoom. La longueur moyenne des itinéraires passe à **775 m** : la cible de 600 m du cahier des charges est atteinte.
- **Virus venant de l'extérieur** : le réseau des rues est construit sur la zone plus 220 m tout autour. Les entrées sont les bouts de ce réseau élargi, hors de la zone ; les virus démarrent 60 m avant le bord de la zone, sur la rue qui y entre, et le cercle rouge marque l'endroit où la rue franchit le bord. Les rues extérieures ne servent qu'à arriver : « toutes les rues sont empruntées » se compte sur les rues de la zone.
- **De tous les côtés** : 10 entrées, au nord (3), à l'est (2) et à l'ouest (5), 23 itinéraires. **Aucune entrée au sud** : au sud du Villagexpo, OpenStreetMap ne montre que la voie ferrée et des champs, sans rue qui traverse. Le test de la carte exige des entrées sur au moins 3 côtés.
- La carte de démonstration et les quartiers générés pour la simulation ont aussi des rues d'entrée qui commencent hors de la carte (100 m).

### Carte réelle : Villagexpo (Saint-Michel-sur-Orge)

- **Import** : `npm run import-map` fait une requête Nominatim (« Villagexpo, Saint-Michel-sur-Orge », qui renvoie le Hall du Villagexpo, 48,6298 N / 2,3249 E) puis une seule requête Overpass sur l'emprise de la zone, de son décor et du réseau extérieur, avec les mêmes serveurs de secours que l'appli (overpass.private.coffee, VK Maps). Les deux réponses sont gardées dans `scripts/.cache/` (non versionné) ; `--offline` les rejoue sans réinterroger les serveurs. Données réelles du 25/10/2026 : 1 451 éléments.
- **Zone de jeu** : un rectangle portrait de **500 × 900 m** centré sur le lieu géocodé, au lieu d'un cercle de 400 m de rayon : à 1×, la carte entière tient sur l'écran d'un téléphone ; le zoom permet de voir le détail. Un décor de 90 m est dessiné autour.
- **Base** : le bâtiment le plus imposant ou central (score = emprise × hauteur / (1 + (distance au centre / 80 m)²), parmi les bâtiments proches d'une rue) : c'est le **Hall du Villagexpo**. Il est relié à la rue la plus proche en coupant le tronçon à l'endroit le plus proche (plutôt qu'au carrefour le plus proche, parfois à plus de 100 m).
- **Toutes les rues sont empruntées… sauf les impasses** : 60 tronçons sur 84 dans la zone (5,2 km sur 6,7 km de réseau). Les autres sont des impasses de plus de 30 m (Villagexpo en compte beaucoup) : on ne peut pas les emprunter sans demi-tour, donc sans repasser par un carrefour. Elles restent dessinées. `coverRoutes` cherche un itinéraire exact (calcul de flot) quand le plus court accès coupe la suite : seules les rues réellement impossibles à emprunter restent de côté (vérifié par un test exhaustif sur 60 quartiers aléatoires).
- **Simplification (§ 4)** : plus grande composante connexe, impasses de moins de 30 m supprimées, Douglas-Peucker à 3 m sur les itinéraires. La fusion des nœuds à moins de 8 m ne fusionne que des carrefours reliés par une rue (deux impasses voisines non reliées ne sont pas raccordées). Les nœuds au bord de la zone et au-delà ne sont jamais déplacés ni supprimés. Les rues dessinées gardent leur tracé fin (0,5 m).
- **Bâtiments réels** : presque tous sont étiquetés `building=yes`, et très peu ont un nombre d'étages. Le type est donc déduit des étiquettes, puis du nom (école, gymnase, hall, église… = bâtiment public ; « Résidence » = immeuble ; « Centre commercial » = commerce), puis de la surface : abri sous 25 m², maison sous 250 m², immeuble sous 1 500 m², grand bâtiment au-delà. Hauteur : `height`, sinon niveaux × 3 m, sinon 6 m (maison), 12 m (immeuble), 9 m (public), 7 m (commerce), 2,6 m (abri). Une maison dont l'emprise remplit au moins 88 % de son rectangle englobant a un toit à deux pans posé sur ce rectangle ; toutes les autres formes gardent leur vraie emprise avec un toit plat. Depuis la révision qui suit le jalon 4, les abris de jardin ont eux aussi un emplacement.
- **Emplacements** : un par bâtiment de la zone (405 : 389 toits et 16 socles, depuis la révision qui suit le jalon 4 ; 60 toits avant), au milieu du toit même pour un bâtiment en L ou en U.
- **Décor** : 530 bâtiments, 83 rues, 20 surfaces ; arbres générés (1 855), pas importés.
- **Fichier** : `src/geo/maps/villagexpo.json`, 249 Ko, coordonnées arrondies à 10 cm, avec la requête, la date des données et la licence. La carte est validée au chargement ; si elle est invalide, la carte de démonstration la remplace (message sur l'accueil). `?demo` force la carte de démonstration.
- **Mention « © OpenStreetMap contributors »** sur l'écran d'accueil, dans Paramètres → À propos et dans ce README.

### Révision 2 : thème sérieux

- **Base** : un bâtiment (toit bleu-vert, croix sanitaire, halo) avec une jauge de PV au-dessus. La carte de démonstration a désormais un bâtiment de base (« Centre de santé ») à la place du gâteau.
- **Dispositifs** : le Laser UV frappe instantanément (rayon) ; le Purificateur est un champ permanent sans dégâts, et plusieurs champs ne se cumulent pas (on garde le plus fort) ; le nuage du Diffuseur éclate à l'impact.
- **Bonus de hauteur** : calculé sur la hauteur des murs du bâtiment (sans le faîtage), seulement pour un toit. Il est affiché sur la fiche de la tourelle.
- **Repères d'entrée** : un cercle rouge pointillé qui pulse, avec une flèche vers l'intérieur, à chaque rue d'entrée. Ils remplacent les chevrons orange. Les itinéraires ne sont plus peints : toutes les rues servent.
- **Visuels** : virus sans visage (sphères à pointes qui tournent), qui se dissolvent en fines particules ; dispositifs blancs à accents bleu-vert ; monnaie appelée « crédits ».
- **Rendu des emprises non convexes** : normales sortantes selon le sens de parcours du polygone, murs dessinés du plus loin au plus proche, ombres = emprise + emprise décalée + un quadrilatère par arête, rebord de toit seulement sur les formes convexes. Le décor des parcs et les reflets de l'eau restent dans leur contour.

### Jalon 2 : contenu et équilibrage

- **Améliorations** : passer au niveau n (1 à 3) coûte coût × 1,6^n (Pulvérisateur : 80, 128, 205). Chaque niveau donne +60 % de dégâts, +15 % de cadence et +6 % de portée ; pour le Purificateur, +10 % de portée et 5 points de ralentissement en plus. **Revente** : 70 % du total investi (pose + améliorations), arrondi à l'inférieur.
- **Boss** : un Méga-virus ferme la marche des vagues 10, 20 et 30. Ses PV suivent la même croissance que les autres virus (×1,135 par vague, ×1,12 avant la révision qui suit le jalon 4). Il retire 5 PV s'il atteint la base. Neutralisé, il se divise en 3 Amas qui repartent de sa position ; la vague n'est soldée qu'une fois les fragments résolus.
- **Adaptation à la carte** : facteur = longueur moyenne des itinéraires / 600 m, borné entre 0,75 et 1,5. Il multiplie le nombre de virus par vague et l'argent de départ (arrondi à 5). Villagexpo (775 m) : facteur 1,29, soit 260 crédits au départ.
- **Menus** : construction par un menu radial en arc (4 boutons, nom sous chacun) ; les rôles et les prix sont rappelés dans l'aide. Menu radial d'une tourelle posée : Améliorer, Vendre, et une fiche (niveau, portée, bonus de hauteur).
- **Simulation** (`npm run simulate`) : 20 quartiers types générés (6 grilles, 5 quartiers denses d'immeubles, 5 zones rurales clairsemées avec socles, 4 grilles à diagonales ; 1 à 4 entrées ; zones de 300 × 560 à 400 × 740 m), plus Villagexpo, 3 parties par carte et par joueur.
  - Joueur **moyen** : il pose dès qu'il peut sur un emplacement pris au hasard parmi les 35 % les mieux placés, alterne les dispositifs selon un cycle fixe, améliore de temps en temps, et n'agit qu'une fois toutes les 2 s.
  - Joueur **bon** : il choisit à chaque fois l'action la plus rentable (couverture des itinéraires × dégâts utiles / coût), quitte à économiser.
- **Réglages issus de la simulation** : récompenses 8 / 7 / 15 / 35 / 40 crédits ; vitesses 35 / 58 / 38 / 21 / 16 m/s ; 6 virus à la vague 1, puis 0,9 de plus par vague. PV ×1,135 par vague (×1,12 jusqu'au jalon 4). Résultat sur les 20 cartes types (simulation refaite après le jalon 4, avec un emplacement sur chaque bâtiment) :

  | Joueur | Vague atteinte (moyenne) | Victoires |
  |---|---|---|
  | moyen | **14,7** (cible 12 à 15) | 0 % |
  | bon | 26,2 | 15 % |

  Écarts notés : la difficulté dépend beaucoup de la carte (une seule entrée : vague 16 à 24 pour le joueur moyen ; 4 entrées : vague 8 à 13). **Sur Villagexpo, le joueur moyen va beaucoup plus loin (vague 25 en moyenne)**, malgré ses 10 entrées : tous les itinéraires se rejoignent autour du Hall, entouré de toits, où quelques dispositifs couvrent tous les virus. Augmenter le nombre de virus ou réduire les emplacements changeait peu le résultat. L'adaptation à la carte ne tient compte que de la longueur des itinéraires, comme le demande le cahier des charges ; un critère d'« entonnoir » près de la base pourrait s'y ajouter au jalon 4, quand les cartes viendront de n'importe quelle adresse. La carte de démonstration est elle aussi très facile (les joueurs automatiques la gagnent) : elle sert de carte de secours et de découverte.
- **Mode test** (`?debug`) : en plus des 5 000 crédits, la page expose `window.streetDefense` (avancer le temps, faire construire le joueur automatique, test de charge, coût d'une image), utilisé par `npm run captures`.
- **Captures et fluidité** : `docs/captures/` (profil Pixel 7 de Playwright : 412 × 839 px visibles). Avec 150 à 177 virus à l'écran, Chromium sans affichage (sur PC) tient **54 à 59 images/s** selon les mesures (54 au jalon 4). Une image coûte 14 ms dans ce Chromium, qui dessine sans carte graphique ; elle coûte environ 2 ms dans un navigateur avec accélération graphique. **Pas encore vérifié sur un vrai téléphone.**

### Révision 1 : ville miniature

Décisions toujours valables : rendu pseudo-3D sur Canvas 2D sans moteur 3D, décor dessiné une seule fois dans un calque, police Fredoka embarquée, socles au sol quand les toits manquent, placement des emplacements (toits à moins de 40 m d'un itinéraire, espacés d'au moins 28 m ; remplacé après le jalon 4 par un emplacement sur chaque bâtiment), ciblage du virus le plus proche de la base. Remplacé par la révision 2 : les noms (Lance-bulles, Gloutons, gâteau…), les confettis, les chevrons sur le chemin unique.

### Jalon 1

- **Dépôt vide au départ** : une branche `main` a été créée avec un commit initial vide.
- **Unités** : tout est en mètres et secondes, comme les cartes OSM.
- **Enchaînement des vagues** : 10 s de préparation. Ensuite, la vague suivante démarre 6 s après l'apparition du dernier virus de la vague en cours, donc les vagues peuvent se chevaucher. « Vague suivante » écourte ce compte à rebours ; le bouton est inactif pendant qu'une vague apparaît.
- **Bonus de fin de vague** : versé quand tous les virus de la vague sont résolus, qu'ils soient neutralisés ou arrivés à la base.
- **Score** : chaque virus neutralisé rapporte ses points × le numéro de vague ; chaque vague terminée, 50 × le numéro de vague ; la victoire, 100 × les PV restants.
- **Interface** : la barre basse contient « Vague suivante » et la vitesse ; la pause est dans la barre haute. Le jeu se met en pause automatiquement quand l'appli passe en arrière-plan.
- **Fluidité** : la simulation tourne à 60 pas/s fixes et l'affichage interpole les positions (écrans 90/120 Hz).
- **Vitesse** : le choix x1/x2/x3 est mémorisé sur l'appareil.
- **Erreurs** : en cas de plantage, le message s'affiche à l'écran.
- **Pas encore de PWA installable** (manifeste, mode hors ligne sur le web) : prévu au jalon 5. L'application Android fonctionne déjà sans réseau (cartes fournies, cartes enregistrées, quartier imaginaire).
- **Outils** : Vite 8, TypeScript 7, Vitest 5, Node 22 ; tsx pour les scripts, Playwright pour les captures, Capacitor 8 pour Android.
