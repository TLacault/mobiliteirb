# Interface

L'application parle à un étudiant qui prépare un départ. Elle répond à une question à la fois : combien pèse ce voyage, qu'est-ce qui pèse dedans, et que peut-on changer.

## Identité

Le nom, **Sillage**, est écrit à un seul endroit : `frontend/utils/brand.js`. Changer cette ligne change la barre de navigation, le pied de page et les titres d'onglets. Le PDF et la documentation de l'API ont leur propre mention.

Les couleurs, rayons et courbes sont dans `frontend/src/assets/brand.css`.

| Jeton | Valeur | Usage |
|---|---|---|
| `--ink`, `--ink-soft` | `#0c211a`, `#3f584d` | Texte principal, texte secondaire |
| `--leaf` | `#0b6b46` | Seule couleur d'action : boutons, liens, sélection |
| `--mint` | `#7fe8b9` | Lumière : tracés du globe, focus sur fond sombre |
| `--deep` | `#0a2a20` | Fonds sombres |
| `--r-panel`, `--r-inner` | 28px, 16px | Panneaux, éléments à l'intérieur |
| `--ease-out` | `cubic-bezier(.22,1,.36,1)` | Tout ce qui entre ou se déplace |

La police est Onest, hébergée dans `public/fonts`. Aucune ressource ne vient d'un autre domaine.

Les transports sont regroupés en trois familles, toujours dans la même teinte : avion `#0a2a20`, route `#0b6b46`, rail et mobilités douces `#3fae80`. Les barres sont accompagnées d'une légende et d'une icône : la couleur ne porte jamais l'information seule.

## Les écrans

| Écran | Adresse | Ce qu'on y fait |
|---|---|---|
| Accueil | `/` | Comprendre l'idée en comparant deux façons d'aller au même endroit |
| Connexion | `/connexion` | Entrer avec le compte de l'école, ou le compte de démonstration en local |
| Mes mobilités | `/dashboard` | Voir le poids total, créer une mobilité depuis un départ et une arrivée |
| Trajets | `/mobilite/:id/trajets` | Construire la mobilité étape par étape, comparer les transports |
| Synthèse | `/mobilite/:id/synthese` | Voir ce qui pèse, appliquer une alternative plus légère, exporter |
| Explorer | `/recherche` | Chercher les mobilités partagées, en copier une chez soi |

### Le globe

Les trois écrans connectés partagent un seul globe, placé dans `layouts/app.vue`. Il ne se recharge pas quand on change de page.

Une page décrit ce qu'il montre avec `setScene()` (`composables/useScene.js`), et le globe vole vers la nouvelle scène. Il réagit aussi à ce qu'on fait : survoler une carte, une étape ou un transport met son tracé en avant, et choisir un départ et une arrivée trace la route avant même la création.

### Comparer les transports

`ModePicker.vue` est le cœur de l'application. Dès que le départ et l'arrivée sont connus, il liste tous les transports crédibles, du plus léger au plus lourd, avec leur poids et leur durée. La voiture tient sur une ligne : on règle le moteur et le nombre de personnes à côté.

## Les composants de l'application

Tous dans `frontend/components/app/`, utilisés avec le préfixe `App`.

| Composant | Rôle |
|---|---|
| `CreateBar` | Créer une mobilité : départ, arrivée, année |
| `RouteFields`, `PlaceField` | Saisie des lieux avec suggestions, au clavier aussi |
| `ModePicker` | Comparer et choisir un transport |
| `TripPanel`, `StepEditor` | Un trajet et ses étapes |
| `MobilityCard` | Une mobilité dans une liste |
| `ModeBar`, `ModeLegend` | La répartition par famille de transport |
| `Unfold` | Fait glisser un changement de hauteur |
| `Menu`, `ConfirmButton`, `Switch`, `InlineText` | Contrôles de base |

Les styles communs (panneau `.slab`, champ `.field`, bouton `.quiet-btn`, squelette `.skeleton`) sont dans `src/assets/app.css`.

## Règles

**Mouvement**

- Une hauteur qui change glisse, elle ne saute pas : utiliser `Unfold`.
- Un bloc entre une fois, en cascade (`.rise` et `--i`). Rien ne rejoue au défilement.
- Ne jamais animer `opacity` ou `filter` sur le parent d'un élément `.glass` : le flou disparaît pendant l'animation.
- Avec `prefers-reduced-motion`, le contenu est là tout de suite et le globe ne tourne pas seul.

**États**

- Chargement : un squelette de la forme de ce qui arrive. Pas de roue qui tourne.
- Vide : dire quoi faire, avec un exemple à essayer.
- Erreur : la phrase envoyée par l'API, à côté de ce qui a échoué, avec un moyen de réessayer.
- Suppression : confirmation dans le bouton lui-même.

**Accès**

- Tout se fait au clavier, le focus est toujours visible.
- `prefers-reduced-transparency` remplace le verre par un fond plein.
- Aucun défilement horizontal à 390px. Les champs font 16px au minimum, sinon iOS zoome.
- Le survol est réservé aux appareils qui en ont un (`@media (hover: hover)`).

**Textes**

- Des phrases courtes, au vouvoiement. Un bouton dit ce qu'il fait et tient sur une ligne.
- Une estimation est présentée comme une estimation. Aucun chiffre décoratif.

## Ajouter un transport

1. `backend/lib/modes.js` : son identifiant ADEME et le mode de calcul de Google.
2. `frontend/utils/modes.js` : son nom, son icône, sa famille.
3. `make test`.
