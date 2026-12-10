/**
 * Service worker — Portail EKAYE
 *
 * Son seul rôle : que le portail S'OUVRE sans réseau. Sur un stand sans 4G,
 * l'écran d'accueil du téléphone n'a plus qu'une icône EKAYE : si elle ouvre
 * une page blanche, on a perdu l'accès à « Vendre » et à « Découverte », qui
 * eux fonctionnent hors ligne. Le portail doit donc être aussi solide qu'eux.
 *
 * PRÉCAUTION IMPORTANTE : ce worker peut avoir la portée « / » (site racine),
 * donc couvrir aussi /ekaye-vente-scan/ et /ekaye-decouverte/, qui ont chacun
 * LEUR propre service worker. On n'intercepte donc QUE nos propres fichiers,
 * listés nommément : tout le reste passe sans qu'on y touche, et chaque appli
 * garde la main sur son propre cache.
 *
 * À CHAQUE PUBLICATION D'UNE NOUVELLE VERSION DE LA PAGE, incrémenter VERSION — et la
 * même valeur dans index.html (<span class="version"> après « EKAYE »).
 * Sans cela, les téléphones qui ont déjà installé le portail continueront de
 * servir l'ancienne indéfiniment : c'est le seul piège de ce fichier.
 */

var VERSION = 'v25';  // v25 : tuile « Avancement EKAYE » (tableau de bord claude.ai) après Trello dans « Consulter » (10/12/2026) · v24 : bannière EKAYE en tête, partagée avec Stock Atelier, IK et Gabarits ; date et heure à côté de la version (07/12/2026) · v23 : section « Chez le client », tuile « Fiche d'intervention » (05/12/2026) · v22 : « Recherche de factures » devient la web app Apps Script, en fin de « Consulter », visible sur téléphone (12/11/2026) · v21 : tuile « Recherche de factures » (outil local du PC) en fin de « À l'atelier » (12/11/2026) · v20 : tuile « CRM clients » avant la Carte des clients (12/11/2026) · v18 : tuile « Envoi en dépôt » sous Pointage (09/10/2026)
/* v17 : tuile « Coût de revient — Lampes » ; v16 : tuile « Trajets IK » (06/10/2026).
   Le commentaire était resté sur v16 quand VERSION est passée à v17 — une version qui
   ne se raconte pas ne se vérifie plus. */
                      // v15 : numéro de version affiché après « EKAYE » (même valeur
                      //       dans index.html, <span class="version">)
                      // v14 : tuile « À commander » retirée (les alertes passent
                      //       par Trello et le brief du matin) (05/10/2026)
                      // v13 : tuile « À commander » sous Stock Atelier
                      //       (05/10/2026)
                      // v12 : tuile Stock Atelier remontée sous Pointage
                      //       (05/10/2026)
                      // v11 : tuile Stock Atelier déplacée dans « Consulter »
                      //       (05/10/2026)
                      // v10 : tuile Classeur Stock Atelier, après les deux
                      //       autres classeurs (05/10/2026)
                      // v9 : tuile Stock Atelier en fin de « À l'atelier »
                      //      (05/10/2026)
                      // v8 : tuile Pointage vers la page de scan de
                      //      ekaye-vente-scan (25/09/2026)
                      // v7 : tuile Gabarits vitrail en fin de « À l'atelier »
                      //      (23/09/2026)
                      // v6 : icône = l'emblème EKAYE du logo, ambre sur fond
                      //      sombre, à la place du losange ; la marque du bandeau
                      //      en reprend le bloc central (04/09/2026)
                      // v5 : Étiquettes QR en fin de « À l'atelier » (28/08/2026)
                      // v4 : tuile Pointage, après Inventaire (28/08/2026)
                      // v3 : tuile Trello + le ménage des caches ne touche plus
                      //      qu'aux nôtres (26/08/2026)
                      // v2 : liens Google en nouvel onglet (24/08/2026)
                      // v1 : création du portail (24/08/2026)
var CACHE = 'ekaye-portail-' + VERSION;

var FICHIERS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icone.svg',
  'icone-maskable.svg',
  'apple-touch-icon.png',
  // Bannière d'en-tête : servie aussi, depuis ce cache, à Stock Atelier, IK et Gabarits vitrail
  'banniere.jpg'
];

// Chemins absolus de nos fichiers, calculés une fois : c'est la liste blanche
// des requêtes que ce worker s'autorise à intercepter.
var NOTRES = FICHIERS.map(function (f) {
  return new URL(f, self.location.href).pathname;
});

self.addEventListener('install', function (e) {
  // skipWaiting : la nouvelle version prend la main au prochain chargement plutôt
  // qu'après fermeture de tous les onglets. Sur un téléphone, « tous les onglets »
  // peut vouloir dire jamais.
  e.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(FICHIERS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (noms) {
        return Promise.all(noms.map(function (nom) {
          // Le préfixe n'est pas un détail : `caches` est partagé par TOUTE
          // l'origine. Sans lui, activer une nouvelle version du portail
          // effaçait aussi les caches de la page de vente, de Découverte et du
          // portail LAM — c'est-à-dire exactement ce que ce worker existe pour
          // protéger. Même précaution que dans `lam/sw.js`.
          if (nom !== CACHE && nom.indexOf('ekaye-portail-') === 0) {
            return caches.delete(nom);
          }
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var requete = e.request;

  if (requete.method !== 'GET') return;

  var url = new URL(requete.url);
  if (url.origin !== self.location.origin) return;

  // Un fichier d'une autre appli EKAYE hébergée sur le même domaine : on laisse
  // passer, sans respondWith. Son propre service worker fait son travail.
  if (NOTRES.indexOf(url.pathname) === -1) return;

  // Réseau d'abord, cache en secours : en ligne, on a toujours la dernière
  // version publiée ; hors ligne, le portail s'ouvre quand même.
  e.respondWith(
    fetch(requete)
      .then(function (reponse) {
        if (reponse && reponse.status === 200 && reponse.type === 'basic') {
          var copie = reponse.clone();
          caches.open(CACHE).then(function (cache) { cache.put(requete, copie); });
        }
        return reponse;
      })
      .catch(function () {
        return caches.match(requete).then(function (enCache) {
          if (enCache) return enCache;
          if (requete.mode === 'navigate') return caches.match('index.html');
          return Response.error();
        });
      })
  );
});
