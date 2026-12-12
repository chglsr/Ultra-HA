# Checklist de vérification sur une vraie Freebox Delta

Le code est validé par les tests et l'import Home Assistant, mais 5 points
dépendent du comportement réel de votre box. Voici quoi tester et quoi me
remonter si un point coince — je corrige ensuite ciblé.

## 0. Pré-requis (une fois)
1. Copier `custom_components/freebox_delta_player/` dans `config/custom_components/`,
   redémarrer Home Assistant.
2. **Paramètres → Appareils et services → Ajouter → « Freebox Delta Player »**.
3. Valider la demande sur l'**écran de la Freebox** (flèche droite →).
4. Dans **Freebox OS → Paramètres → Gestion des accès → Applications**, accorder
   à « Freebox Delta Player (HA) » le droit **« Player »** (et « Contrôle du
   Player » s'il est listé à part).
   - ✅ Attendu : l'appareil apparaît, pas d'alerte « Réparation ».
   - ❌ Si l'alerte « Réparation » reste : le droit n'est pas pris en compte →
     me le dire.

## 1. Retour d'état (le plus important)
- Allumez la TV, zappez à la main.
- ✅ Attendu dans HA : `media_player` passe à *En lecture*, `sensor` **chaîne en
  cours** affiche le bon nom, `binary_sensor` **TV allumée** = on.
- ❌ À remonter : nom de chaîne vide ou faux, état qui ne bouge pas.

## 2. Volume absolu + muet (à confirmer sur Delta)
- Bougez le **curseur de volume** du `media_player`, puis le bouton **muet**.
- ✅ Attendu : le volume de la box change, l'état muet se reflète.
- ❌ Si le curseur ne fait rien (PUT non supporté) : me le dire — on bascule
  le volume sur les touches +/− uniquement. (Les touches +/− doivent, elles,
  marcher dès que le code télécommande est renseigné.)

## 3. Lancement d'apps = entrées HomeKit (à confirmer)
- Dans le `media_player`, choisissez une **source** : Netflix, Molotov, YouTube…
- ✅ Attendu : l'appli s'ouvre sur la TV ; dans HomeKit elles apparaissent comme
  « entrées ».
- ❌ À remonter : **la liste exacte des apps installées sur votre Player** et
  lesquelles ne se lancent pas → je corrige les noms de packages du catalogue.

## 4. Zapping par numéro / nom
- Service `media_player.play_media`, `media_content_type: channel`,
  `media_content_id: "6"` (puis essayez un **nom**, ex. `M6`).
- ✅ Attendu : la box zappe sur la chaîne.
- ❌ Si le **numéro** marche mais pas le **nom** : le mapping nom→numéro n'a pas
  été récupéré → me le dire (on ajustera la source de la liste des chaînes).

## 5. Logo de chaîne (cosmétique)
- Regardez la vignette (artwork) du `media_player` sur une chaîne.
- ✅ Attendu : le logo de la chaîne s'affiche.
- ❌ Si pas d'image : me donner l'URL testée (visible dans les attributs /
  diagnostics) → j'ajuste le chemin du logo.

## 6. Code télécommande (confort)
- Essayez les **boutons** (Accueil, OK, flèches) et le **power**.
- ✅ Attendu : ça pilote la box.
- ❌ Si ça ne marche **que** quand vous renseignez le code télécommande : normal.
  Si ça marche **sans** code sur Delta : dites-le, on rendra le code
  totalement facultatif.

---

### Ce qui m'aide le plus à corriger
- Le fichier **« Télécharger les diagnostics »** (bouton sur la page de
  l'appareil) — tokens et code y sont masqués.
- Pour le point 3 : la **liste des apps** réellement installées sur le Player.
