# Refonte de décembre 2026

Ce document dit ce qui a changé, pourquoi, et ce qui reste à faire avant la mise en ligne. Le fonctionnement actuel est décrit dans [ARCHITECTURE.md](ARCHITECTURE.md) et [INTERFACE.md](INTERFACE.md).

## Avant de mettre en ligne

1. **Mettre un nouveau secret EirbConnect.** Le demander aux administrateurs, puis l'écrire dans `EIRB_CLIENT_SECRET` sur Portainer. Sans cette variable, la connexion échoue.
2. **Sauvegarder la base de production.** Le schéma s'applique tout seul au démarrage. Il ne fait qu'ajouter des colonnes et une table, et l'essai sur une copie de l'ancien schéma a gardé toutes les lignes. Une sauvegarde reste le minimum.
3. **Plafonner les API Google.** Fixer un quota journalier sur Places, Geocoding et Routes dans la console. L'application limite déjà chaque compte, pas l'ensemble.
4. **Autoriser le retour de déconnexion.** Demander aux administrateurs EirbConnect d'accepter `https://mobilit.eirb.fr/` comme adresse de retour après déconnexion.
5. **Se connecter avec un vrai compte.** Le parcours est testé avec le compte de démonstration et des jetons simulés, pas avec le vrai EirbConnect.

## Ce qui a changé pour l'étudiant

| Avant | Maintenant |
|---|---|
| Créer une mobilité, puis un trajet, puis des étapes, avant de voir un chiffre | Un départ et une arrivée suffisent : les transports s'affichent avec leur poids, l'aller et le retour sont créés |
| Choisir un transport, puis découvrir son poids | Tous les transports comparés avant de choisir |
| Un calcul impossible bloquait l'étape | L'étape est gardée avec sa raison, et la distance peut se saisir à la main |
| Une synthèse à lire | Une synthèse qui propose des remplacements, appliqués en un clic et annulables |
| Un globe qui se rechargeait sur chaque page | Un seul globe, qui suit ce qu'on fait |
| Toute mobilité publique dès sa création | Privée par défaut. Partage et anonymat sont deux choix séparés |
| Recherche ouverte à tous | « Explorer » demande d'être connecté |

## Ce qui a changé dans le code

**Sécurité**

- La signature des jetons est vérifiée à chaque requête.
- Les droits sont vérifiés dans chaque requête, et une mobilité privée répond comme si elle n'existait pas.
- La clé Google n'est plus dans la configuration publique du site : seul le serveur la connaît.
- Le CSV neutralise les cellules qui commencent comme une formule de tableur.
- Un compte ne peut pas appeler Google en boucle.
- nginx n'autorise que les fichiers du site : ni script, ni police, ni image venus d'ailleurs.

**Backend**

- Six fichiers de routes courts remplacent les contrôleurs, et `lib/mobility.js` décrit une mobilité d'une seule façon.
- `lib/modes.js` est le seul catalogue des transports côté serveur.
- La table `places` garde les coordonnées déjà cherchées.
- 16 tests couvrent les droits, les calculs, les erreurs et les exports : `make test`.

**Frontend**

- Une disposition commune (`layouts/app.vue`) et 14 composants dans `components/app/`.
- Tous les appels passent par `utils/api.js`.
- Une panne passagère d'EirbConnect ne déconnecte plus : la page le dit et propose de réessayer.

## Les données existantes

- Les anciennes mobilités restent publiques ou privées comme elles l'étaient, avec leur CO₂ de l'époque.
- Modifier le lieu ou le transport d'une étape la recalcule avec les règles actuelles.
- Les plus anciennes étapes rangeaient leur durée dans `metadata` : elle est encore lue.
- `steps.point_start` et `steps.point_end` ne servent plus. Elles restent en base, parce que les supprimer demande une vraie migration.

## Ce qui a été retiré

| Retiré | Raison |
|---|---|
| Les anciens composants (`dashboard/`, `mobilite/`, `popup/`, `recherche/`) et leurs styles | Remplacés par `components/app/` |
| `seed-append.js`, `seed-students.js` | Remplacés par un seul `seed.js`, limité aux comptes `demo` |
| Les anciens guides | Ils décrivent l'ancien code. Ils sont dans [archive/](archive/README.md) |

## Les choix discutables

- **Le nom.** Sillage est une proposition. Pour revenir à Mobilit'Eirb, une ligne suffit dans `frontend/utils/brand.js`.
- **Explorer derrière la connexion.** Les mobilités partagées citent des étudiants : elles restent dans l'école.
- **Le train n'est pas distingué.** Google ne sait pas séparer TGV et TER. On vérifie que l'itinéraire prend un train, et le facteur ADEME fait la différence.
- **La limite d'appels est en mémoire.** Elle suffit avec un seul backend. Avec plusieurs, il faudra la partager.

## Pas encore testé

- La connexion avec un vrai compte de l'école.
- Un vrai téléphone : les écrans ont été vérifiés à 390px dans Chrome.
- Le déploiement par Portainer.
