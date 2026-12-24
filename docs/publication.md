# Publier StreetDefense sur le Play Store

Le jeu, les images, les textes et le fichier à envoyer sont prêts à être produits. Les étapes ci-dessous
demandent ton identité, ton argent ou tes mots de passe : toi seul peux les faire.

## Le chemin, dans l'ordre

| Étape | À savoir |
|---|---|
| 1. Compte développeur Google Play | Payant, une seule fois, avec vérification d'identité. |
| 2. Compte AdMob | Gratuit. Donne les identifiants des publicités. |
| 3. Clé d'envoi | Une commande, un mot de passe à choisir et à garder. |
| 4. Fiche du jeu | Textes et images prêts (plus bas). |
| 5. Test fermé | Compte personnel créé après le 13 novembre 2023 : **au moins 12 testeurs inscrits pendant 14 jours d'affilée**, puis demande d'accès à la production ([règle de Google](https://support.google.com/googleplay/android-developer/answer/14151465)). |
| 6. Publication | Après l'accord de Google. |

L'étape 5 est la plus longue : trouve les 12 testeurs (famille, amis, collègues) dès maintenant.

## 1. Compte développeur

Sur https://play.google.com/console, crée un compte « personnel », puis l'application :
nom **StreetDefense**, langue **français (France)**, type **jeu**, **gratuit**.

L'identifiant `io.github.vernieradrien.streetdefense` sera **définitif** dès le premier envoi, et il est
visible dans l'adresse de la fiche. S'il ne te convient pas, il faut le changer avant.

## 2. AdMob

1. Sur https://admob.google.com, ajoute une application Android « StreetDefense ».
2. Crée trois blocs d'annonces : une **bannière**, un **interstitiel**, un **avec récompense**.
3. Dans *Confidentialité et messages*, crée le message **RGPD** pour l'Europe. Sans lui, le formulaire de
   consentement ne s'affiche pas et les annonces sont limitées ou absentes en Europe.
4. Copie `.env.release.example` sous le nom `.env.release` et remplis les quatre identifiants.
   Ce fichier est ignoré par git : les vrais identifiants ne vont jamais dans le dépôt.
5. **Ne touche jamais tes propres annonces** : AdMob peut fermer le compte. Pour tes essais, utilise la
   version à annonces de test (étape 3) ou déclare ton téléphone comme appareil de test dans AdMob.

AdMob demandera peut-être un fichier `app-ads.txt` à la racine du site déclaré dans la fiche Play Store. Avec
GitHub Pages, la racine est `https://vernieradrien-gif.github.io/`, donc un autre dépôt, nommé
`vernieradrien-gif.github.io`. AdMob donne la ligne exacte à y mettre.

## 3. Clé d'envoi et fichier à envoyer

Crée la clé une seule fois (le mot de passe est demandé, il ne s'affiche pas) :

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore "$HOME\streetdefense-upload.jks" -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Garde une copie de ce fichier et du mot de passe ailleurs que sur ce PC. Copie ensuite
`android/keystore.properties.example` sous le nom `android/keystore.properties` et remplis-le (ignoré par git).

Puis indique où sont Java et le SDK Android, et construis :

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"; $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
```

```powershell
npm run release -- --test
```

Cette version, avec des annonces de test, convient au test interne et au test fermé. Pour la vraie version :

```powershell
npm run release
```

Le fichier est dans `release/`. La commande refuse de construire s'il manque la clé, si un identifiant est
absent ou de test, ou si les identifiants viennent de comptes différents.

**À chaque nouvel envoi**, augmente `version` dans `package.json` (1.1.0 → 1.1.1) : le numéro interne Android
en est tiré, et Google refuse deux fois le même.

Au premier envoi, accepte la **signature d'application par Google Play** (choix proposé par défaut).

## 4. Fiche du jeu

| Champ | Où le trouver |
|---|---|
| Nom, descriptions | [`store/fiche.md`](../store/fiche.md) |
| Icône 512 × 512 | `store/icone-512.png` |
| Image de présentation 1024 × 500 | `store/banniere-1024x500.png` |
| Captures téléphone (8, numérotées ; ignorer 1-mega-virus, 6-succes et 7-ameliorations, anciennes) | `store/captures/` |
| Catégorie | Jeu → Stratégie |
| Règles de confidentialité | https://vernieradrien-gif.github.io/MapsDefender/confidentialite.html |

Pour refaire les images : `npm run store-assets` et `npm run captures-store`.

### Réponses aux questionnaires (« Contenu de l'application »)

| Question | Réponse |
|---|---|
| Accès à l'application | Tout est accessible sans compte. |
| Annonces | **Oui**, l'application contient des annonces. |
| Identifiant publicitaire | **Oui**, pour la publicité (AdMob). |
| Public cible | **13 ans et plus** seulement. Cocher moins de 13 ans impose les règles « Familles », que cette configuration publicitaire ne respecte pas. |
| Classification du contenu | Jeu. Pas de sang, de violence réaliste, de peur, de sexe, de drogue, de jeu d'argent, de discussion entre joueurs. Les adversaires sont des robots de dessin animé qui s'éteignent. Partage de la position avec d'autres joueurs : non. |
| Application de santé, d'actualités, financière, gouvernementale | Non à tout. |
| Autorisation de position | Seulement quand le joueur touche « Ma position », jamais en arrière-plan. |

### Sécurité des données

Ce tableau est ma lecture du code. Compare la partie AdMob avec
[la page de Google](https://developers.google.com/admob/android/privacy/play-data-disclosure) au moment de remplir : elle fait foi.

| Donnée | Collectée | Partagée | Pourquoi | Obligatoire ? |
|---|---|---|---|---|
| Position exacte et approximative | Oui | Oui (serveurs OpenStreetMap) | Fonctionnement : créer la carte | Facultatif |
| Recherches dans l'appli (adresse tapée) | Oui | Oui (serveurs OpenStreetMap) | Fonctionnement | Facultatif |
| Position approximative (adresse IP) | Oui | Oui (AdMob) | Publicité, analyse, lutte contre la fraude | Obligatoire |
| Interactions avec l'appli | Oui | Oui (AdMob) | idem | Obligatoire |
| Diagnostics | Oui | Oui (AdMob) | idem | Obligatoire |
| Identifiants de l'appareil | Oui | Oui (AdMob) | idem | Obligatoire |

Données chiffrées pendant le transfert : **oui** (HTTPS partout). Suppression : la progression reste sur
l'appareil et s'efface dans Paramètres → Réinitialiser ; il n'y a pas de compte.

## 5. Test fermé puis production

1. *Tests → Tests internes* : envoie l'AAB, installe-le sur **ton** téléphone et suis la liste ci-dessous.
2. *Tests → Tests fermés* : ajoute au moins 12 adresses Gmail et envoie-leur le lien d'inscription. Ils doivent
   rester inscrits 14 jours sans interruption. Demande-leur de jouer vraiment et de t'écrire : Google
   demandera ce que tu as appris du test.
3. *Tableau de bord → Demander l'accès à la production*.
4. *Production* : commence par une diffusion à 20 % pendant quelques jours, puis 100 %.

### À vérifier sur un vrai téléphone

- [ ] Le formulaire de consentement s'affiche au premier lancement.
- [ ] Le tutoriel se suit d'une seule main.
- [ ] Rien n'est caché par l'encoche ou la barre du bas.
- [ ] Un bonus : la vidéo s'ouvre, le jeu attend, la récompense arrive.
- [ ] « Choisir un lieu » avec ton adresse, puis « Ma position ».
- [ ] Son et vibrations, et leurs réglages.
- [ ] Mode avion : la partie démarre, les bonus disent clairement qu'il n'y a pas d'annonce.
- [ ] Appel ou changement d'appli pendant une vague, puis retour.

## 6. Ce qui peut coincer après la sortie

- **Serveurs de cartes.** « Choisir un lieu » dépend de serveurs publics gratuits, sans garantie. Si l'un ferme,
  modifie `public/servers.json` sur GitHub : toutes les applis installées suivent, sans nouvelle version.
  Quelques centaines de cartes par jour passent ; au-delà d'environ 1 000 par jour, il faudra un serveur
  payant ou des cartes préparées, ce qui sort de la règle « 0 € ».
- **Carte du monde.** S'y approcher des rues interroge les mêmes serveurs (une requête à la fois) : cela compte dans ce total.
- **maps.mail.ru** (dernier secours) est hébergé en Russie et reçoit les coordonnées demandées. C'est écrit dans
  la politique de confidentialité ; pour s'en passer, retire sa ligne de `public/servers.json` et de
  `DEFAULT_SERVERS` dans `src/geo/osmClient.ts`.
- **Version d'Android visée.** Google relève l'exigence chaque année
  ([règle actuelle : API 36](https://support.google.com/googleplay/android-developer/answer/11926878)). Le jeu vise 36.
