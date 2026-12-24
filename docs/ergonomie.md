# Revue d'ergonomie (décembre 2026)

Ce que demandent les références du métier, ce qui n'allait pas dans le jeu, ce qui a changé.
Il s'agit d'une revue faite d'après ces textes et sur captures d'écran, **pas d'un test avec de vrais joueurs** :
le test fermé du Play Store (12 personnes, 14 jours) est le bon moment pour ça.

| Référence | Ce qu'elle demande | Avant | Maintenant |
|---|---|---|---|
| [Apple, WWDC 2017 « Love at First Launch »](https://developer.apple.com/videos/play/wwdc2017/811) | Apprendre peu à peu, en jouant | Une page d'aide à lire, 10 s avant la première vague | Tutoriel en 3 gestes sur la vraie carte (flèche sur un toit), 60 s de préparation la première fois, on peut le passer |
| [Nielsen Norman Group, heuristiques appliquées aux jeux](https://www.nngroup.com/articles/usability-heuristics-applied-video-games/) | Montrer l'état du système | Crédits doublés sans rappel ; les succès n'existaient pas | Étiquette du bonus en cours, bandeau de succès, sons et vibrations, « Nouveau record » |
| Idem | Éviter les erreurs | « Recommencer » et une nouvelle partie effaçaient la partie en cours d'un seul appui | Deuxième appui demandé pour ce qui fait perdre une partie |
| Idem | Laisser le contrôle au joueur | Vagues enchaînées sans répit | Pause de 15 s toutes les 5 vagues ; jeu arrêté pendant le choix d'un bonus |
| [Android, accessibilité](https://developer.android.com/guide/topics/ui/accessibility/apps) et [taille des cibles](https://support.google.com/accessibility/android/answer/7101858) | Cibles de 48 dp, contraste 4,5:1 | Plusieurs textes gris, boutons et prix sous 4,5:1 ; textes de 11 px | Couleurs revues et contrôlées par un test automatique ; 12 px au minimum |
| Idem | Réduire les animations, lecteurs d'écran | Non géré | Réglage « réduire les animations » du téléphone respecté ; dialogues annoncés |
| [Google AdMob, règles des annonces avec récompense](https://support.google.com/admob/answer/7313578) | Choix libre, action et récompense annoncées avant | Un seul bouton court | Écran « Bonus » : chaque récompense chiffrée, étiquette « pub », sortie sans pub aussi visible |
| [AdMob, interstitiels](https://support.google.com/admob/answer/2936217) | Aux pauses naturelles, sans excès | Déjà le cas | Plus aucun interstitiel après une partie où le joueur a regardé une vidéo |
| [Google Play Jeux, qualité](https://developer.android.com/games/pgs/quality) | 10 succès au moins, 4 dès la première heure, noms uniques, succès progressifs | Aucun succès | 36 succès avec barre de progression, dont plusieurs dès la première partie |

## Où voir des publicités

| Publicité | Quand | Récompense |
|---|---|---|
| Bonus : crédits doublés | Entre deux vagues | ×2 sur les robots de la vague suivante |
| Bonus : ravitaillement | Entre deux vagues, toutes les 5 vagues | 60 + 12 crédits par vague déjà lancée |
| Bonus : réparation | Entre deux vagues, 2 fois par partie | +5 PV pour la base |
| Continuer | Après une défaite, 1 fois par partie | Base à 10 PV |
| Doubler les gemmes | Fin de partie, 1 fois | ×2 |
| Gemmes du jour | Accueil, 3 fois par jour | +5 gemmes |
| Interstitiel | Retour à l'accueil, au plus toutes les 3 minutes | — |
| Bannière | Accueil seulement | — |

**Jamais de publicité pendant une vague.**

## Reste à vérifier

- Confort sur un vrai téléphone, surtout les petits toits sans zoom.
- Compréhension du tutoriel par quelqu'un qui n'a jamais joué à un tower defense.
- Difficulté ressentie : la simulation donne la vague 14 à un joueur moyen, mais ce n'est qu'un robot.
