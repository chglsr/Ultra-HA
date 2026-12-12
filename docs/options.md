# Options — statut & roadmap

## ✅ Livré (v1.x)
- Volume absolu + muet ; apps en **sources** (= entrées favorites HomeKit) ; zapping
  par **numéro ou nom** (`play_media`) ; **média enrichi** (logo de chaîne) ;
  **infos appareil** (MAC/modèle/version).
- **Capteurs** : chaîne en cours, appli en cours, « TV allumée » (binaire) → donne
  les **déclencheurs d'appareil** gratuitement ; **boutons** dédiés (= actions d'appareil).
- **Diagnostics** téléchargeables.
- **Auto-découverte de l'IP** du Player (LAN) + **code optionnel**.
- **Ré-authentification**, **reconfiguration** sans suppression, alerte **Réparation**
  si droit « Player » manquant, **multi-Player** (ajouter l'intégration par box).
- **Recordings** : compteur d'enregistrements (best-effort).

## ⏳ Reste / à affiner
- **Logo de marque Free** : en attente de l'image (voir `brands/`), puis PR vers
  `home-assistant/brands`.
- **Packaging HACS** : `hacs.json` + une *release* `v1.0.0`.
- **EPG** : titre de l'émission en cours (aujourd'hui : nom de chaîne + logo).
- **Lancer un enregistrement** (aujourd'hui : seulement le compteur).
- **Player Ultra (Android TV)** : intégration à part (protocole Android TV Remote v2).
- **Tests d'intégration HA** (config flow + entités) via `pytest-homeassistant-custom-component`.

---

# Options à ajouter — pour / contre (détail)

Liste des évolutions possibles au-delà de la v1 (Player Delta : état + contrôle).
Chaque option indique l'intérêt, le coût/risque, et ma reco de priorité.

Légende priorité : **A** = à faire bientôt (bon rapport valeur/coût) · **B** =
utile, plus tard · **C** = seulement si besoin précis.

---

## 1. Métadonnées HACS (`hacs.json` + release) — priorité **A**
- **Pour** : installation et mises à jour en 1 clic via HACS, versionnage propre.
- **Contre** : quasi aucun ; juste 1 petit fichier + des tags de release à tenir.
- **Reco** : à faire, coût minime, confort immédiat.

## 2. Flux de ré-authentification (reauth) — priorité **A**
- **Pour** : si le `session_token` expire ou si le droit « Player » est retiré,
  HA propose de ré-appairer au lieu de rester cassé. UX nettement meilleure.
- **Contre** : un peu de code de flow en plus ; cas d'erreur à bien mapper.
- **Reco** : à faire ; le point de douleur connu (permission manuelle) le justifie.

## 3. Sélection de chaîne (sources `media_player` / « entrées » HomeKit) — priorité **A/B**
- **Pour** : choisir une chaîne par son nom dans HA et dans l'app Maison
  (les favorites apparaissent comme des inputs sélectionnables sur la TV HomeKit).
- **Contre** : il faut lister les chaînes (`/tv/channels`) et « zapper » en
  envoyant les chiffres de la télécommande (timing multi-chiffres parfois
  fragile) ; mapping numéro → nom à maintenir.
- **Reco** : forte valeur côté HomeKit, mais le zapping par chiffres est le
  maillon fragile — à faire après avoir validé la fiabilité sur votre box.

## 4. Contrôle via l'API Serveur plutôt que `/pub/remote_control` — priorité **B**
- **Pour** : une seule authentification, plus besoin du code télécommande ;
  marche même si la télécommande réseau est désactivée.
- **Contre** : endpoints de contrôle du player moins documentés ; certaines
  commandes (ex. régler le volume absolu) « pas encore dispo / à vérifier » sur
  Delta. Le `/pub/remote_control` est aujourd'hui le plus fiable pour les touches.
- **Reco** : garder l'hybride actuel ; basculer seulement si la télécommande
  réseau pose problème chez vous.

## 5. Volume absolu + état « muet » lu — priorité **B**
- **Pour** : vrai curseur de volume (0–100) et icône muet correcte, au lieu de
  simples +/−.
- **Contre** : nécessite l'endpoint `control/volume` (lecture) et un PUT pour
  régler ; disponibilité du PUT sur Delta à confirmer.
- **Reco** : à tenter une fois la base en place ; dépend de ce que la box expose.

## 6. Programme en cours / EPG (titre + jaquette) — priorité **C**
- **Pour** : affichage riche (nom de l'émission, image) sur le dashboard et dans
  l'app Maison.
- **Contre** : nécessite l'API EPG, de la mise en cache, et gère mal les droits ;
  beaucoup de code pour un confort visuel.
- **Reco** : plus tard, « nice to have ».

## 7. Support du Player **Ultra** (Android TV) — priorité **C** (gros morceau)
- **Pour** : piloter aussi l'Ultra, unifier les deux box.
- **Contre** : protocole totalement différent (**Android TV Remote v2**, TLS +
  appairage via lib `androidtvremote2`) ; le retour « chaîne en cours » y est
  limité (on a l'appli au premier plan, pas le numéro de chaîne). C'est presque
  une 2e intégration.
- **Reco** : à part, quand vous voudrez vraiment l'Ultra ; ne pas mélanger avec
  la v1 Delta.

## 8. Entités « boutons » pour touches fréquentes — priorité **C**
- **Pour** : boutons tout prêts sur le dashboard (Home, OK, Guide…).
- **Contre** : multiplie les entités ; faisable aujourd'hui avec `remote.send_command`
  + scripts, sans nouveau code.
- **Reco** : laisser à l'utilisateur via scripts ; n'ajouter des `button` que si
  demande explicite.

## 9. Découverte automatique (zeroconf) de la Freebox — priorité **C**
- **Pour** : pré-remplit l'hôte, setup plus fluide.
- **Contre** : l'hôte par défaut `mafreebox.freebox.fr` marche déjà ; gain faible.
- **Reco** : optionnel.

## 10. Tests d'intégration HA (config flow + entités) — priorité **B**
- **Pour** : filet anti-régression sur le flow (pending/granted/denied,
  multi-player) et les entités, que les tests unitaires actuels ne couvrent pas.
- **Contre** : ajoute `pytest-homeassistant-custom-component` (dépendance de dev
  lourde, calée sur la version de HA).
- **Reco** : à ajouter quand on itère sérieusement sur le flow.

---

### Ordre conseillé
1. (A) HACS + reauth → robustesse et confort d'install.
2. (A/B) Sélection de chaîne → c'est ce qui rend l'accessoire TV HomeKit vraiment agréable.
3. (B) Volume absolu, tests d'intégration.
4. (C) EPG, boutons, zeroconf.
5. (C, à part) Player Ultra / Android TV.
